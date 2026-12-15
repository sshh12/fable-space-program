#!/usr/bin/env node
/**
 * Machine-wide gate for heavy jobs (lead-owned). Several agents share this machine; on 2026-11-10 it
 * bug-checked under their combined load. Every heavy command goes through this wrapper so that only a few
 * run at once and none starts while physical memory is short.
 *
 *   node tools/dev/heavy.mjs --class=cpu  -- npx vitest run src/terrain
 *   node tools/dev/heavy.mjs --class=gpu  -- npx playwright test tests/browser/ocean --project=functional
 *   node tools/dev/heavy.mjs --class=bake --label=earth-albedo -- data/cache/earth/venv/Scripts/python.exe -I tools/bake/earth/bake.py
 *   node tools/dev/heavy.mjs --class=stack -- node deploy/local/stack.mjs -- npx vitest run tests/net   (npm run stack -- -- <suite>)
 *   node tools/dev/heavy.mjs --status
 *
 * Classes and concurrent slots (override with HEAVY_CAP_CPU / HEAVY_CAP_GPU / HEAVY_CAP_BAKE):
 *   cpu    3  vitest, tsc over many paths, node benchmarks, headless mission runs
 *   gpu    1  Playwright / Chrome with WebGPU, ALONE on the GPU: anything that measures or asserts a time, a
 *             frame interval or a GPU cost (perf specs still take withGpuLock inside), a cold start, a
 *             calibration, and anything that writes files other runs write too (the image gate's
 *             out/screens/baselines unless BASELINE_ACTUAL_DIR names a directory of the run's own)
 *   gpu-shared 2  Chrome with WebGPU for runs that assert NO time and write only into their own directory
 *             (byte proofs, frame-exact comparisons, functional specs): two of them may run side by side,
 *             never beside a `gpu` job. The two GPU classes wait in ONE line (first come, first served), so
 *             a `gpu` job that waits is not overtaken by shared jobs that came after it.
 *   gpu-quiet 1  A TIME OF THE PRODUCT'S OWN LINES, MEASURED ON A QUIET MACHINE: the cold start, a pipeline's
 *             creation time, the legs' frame intervals, a calibration. Alone on the GPU AND with no cpu, bake,
 *             gpu, gpu-shared or (other) stack job beside it: shader compilation is CPU work of the GPU process
 *             and tripled under three vitest runs (the lighting pipeline 12.2 s where it is 3.7 to 4.6 s on a
 *             quiet machine, 2026-12-07). It waits until every such slot is free; a job of another class that
 *             comes AFTER it waits behind it (so it cannot be starved), a job that came before it finishes
 *             first. While ANOTHER stack is up, or a job that has held its slot for more than twenty minutes,
 *             it cannot start and lets later cpu, gpu and bake jobs go; a later stack always waits behind it. It may run INSIDE
 *             its own stack (the stack outside, the quiet job inside). Everything else stands still while it
 *             runs: keep it short (under ten minutes), one at a time.
 *   bake   1  Python or Node data bakes with worker pools (keep each pool at 6 workers or fewer)
 *   stack  1  the local stack (ARCHITECTURE 16.4): host processes with an embedded Postgres, or the docker
 *             compose form. ALWAYS ONE, with no override: the two forms never run together and never twice.
 *
 * The stack slot model. This wrapper frees a slot when the wrapped command exits, so the stack LAUNCHER is
 * the wrapped command: it brings the stack up, runs the suite it was given, brings the stack down and
 * exits, and the slot is held for exactly that long. There is no background mode: a stack left running
 * behind a finished wrapper would hold no slot. A second launcher waits here; a launcher that died leaves
 * a slot whose holder is dead, which is reclaimed like any other; --status shows the holder. A command
 * inside a stack that needs the GPU or many cores is itself wrapped in --class=gpu or --class=cpu.
 *
 * Who holds a slot. The slot file records the wrapper's pid AND the pid of the command it started. The
 * slot is held while EITHER is alive, and after both are gone while anything they started is still alive:
 * a wrapper that is killed (Windows cannot deliver it a signal first) takes its direct child with it, but
 * what that child started lives on (measured: `npx tsx script` behind a killed wrapper ran to its end, and
 * so did a process the command had detached). So before a waiter treats a slot whose two pids are dead as
 * free, it looks ONCE at the process table for live processes whose parent was one of them (ORPHANS), writes
 * them into the slot file, and the slot stays held until they and their own children are gone. That query
 * costs a PowerShell start and runs only in this rare case. It follows parent links, so a process orphaned
 * twice (its parent killed as well) is not seen: a launcher that must never run twice (the local stack)
 * therefore takes its own exclusive lock under its state directory as well.
 * On a signal the wrapper kills the command's whole process tree (on Windows `taskkill /T /F`: killing the
 * shell alone would leave the command behind). A command that starts with `node` is started without a
 * shell, so the recorded pid is the command itself; anything else needs the shell (.cmd shims).
 *
 * A job waits for a free slot of its class AND for free physical memory above HEAVY_MIN_FREE_GB
 * (default 12). After HEAVY_MAX_WAIT_MIN (default 45) of waiting on memory alone it starts anyway and says
 * so. The wrapper passes stdio through and exits with the command's exit code. A slot whose holder died is
 * reclaimed automatically.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// (HEAVY_LOCK_DIR: for trying the gate itself in a directory of its own; every real job uses out/locks.)
const lockDir = process.env.HEAVY_LOCK_DIR ? path.resolve(process.env.HEAVY_LOCK_DIR) : path.join(repoRoot, 'out', 'locks');
const CAPS = {
  cpu: Number(process.env.HEAVY_CAP_CPU ?? 3),
  gpu: Number(process.env.HEAVY_CAP_GPU ?? 1),
  'gpu-shared': Number(process.env.HEAVY_CAP_GPU_SHARED ?? 2),
  'gpu-quiet': 1,
  bake: Number(process.env.HEAVY_CAP_BAKE ?? 1),
  stack: 1,
};
/** Classes that never hold a slot at the same time as the class named (both ways). */
const EXCLUDES = {
  gpu: ['gpu-shared', 'gpu-quiet'],
  'gpu-shared': ['gpu', 'gpu-quiet'],
  cpu: ['gpu-quiet'],
  bake: ['gpu-quiet'],
  stack: ['gpu-quiet'],
  'gpu-quiet': ['gpu', 'gpu-shared', 'cpu', 'bake', 'stack'],
};
/** The class whose waiting job holds back every job of another class that comes after it. */
const QUIET = 'gpu-quiet';
/**
 * The slots this job's ANCESTORS hold (a quiet job inside its own stack; a build a stack's launcher starts):
 * the wrapper hands its command the list in HEAVY_HELD_SLOTS. Such a slot never excludes this job, and a
 * nested job does not wait behind a quiet waiter: its parent holds a slot that waiter is waiting for.
 */
const HELD_BY_ANCESTORS = (process.env.HEAVY_HELD_SLOTS ?? '').split(',').filter((n) => n.length > 0);
/** The waiting line a class stands in: classes that exclude each other share one, so neither overtakes the other. */
const QUEUE_OF = { 'gpu-shared': 'gpu' };
const MIN_FREE_GB = Number(process.env.HEAVY_MIN_FREE_GB ?? 12);
const MAX_WAIT_MIN = Number(process.env.HEAVY_MAX_WAIT_MIN ?? 45);
const GB = 1024 ** 3;

function usage(msg) {
  if (msg) console.error(`heavy: ${msg}`);
  console.error('usage: node tools/dev/heavy.mjs --class=cpu|gpu|gpu-shared|gpu-quiet|bake|stack [--label=text] -- <command> [args...]');
  console.error('       node tools/dev/heavy.mjs --status');
  process.exit(2);
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

/**
 * Live processes whose parent is one of `parents`, as { pid, created (ms since the epoch) }. One look at the
 * process table (Windows: a CIM query through PowerShell; elsewhere `ps`). Empty when the table cannot be read.
 */
function liveChildrenOf(parents) {
  if (parents.length === 0) return [];
  try {
    const rows = [];
    if (process.platform === 'win32') {
      const script = 'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $(([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds())" }';
      const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', windowsHide: true, timeout: 20_000 });
      for (const line of (res.stdout ?? '').split(/\r?\n/)) {
        const m = /^(\d+) (\d+) (\d+)/.exec(line.trim());
        if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), created: Number(m[3]) });
      }
    } else {
      const res = spawnSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8', timeout: 20_000 });
      for (const line of (res.stdout ?? '').split('\n')) {
        const m = /^\s*(\d+)\s+(\d+)/.exec(line);
        if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), created: 0 });
      }
    }
    return rows.filter((r) => parents.includes(r.ppid) && r.pid !== r.ppid && r.pid !== process.pid);
  } catch {
    return [];
  }
}

/**
 * Whether the holder of a slot file still holds it: 'alive' (its wrapper or its command lives), 'orphans'
 * (both are gone, something they started lives; `orphans` in the slot file lists it) or 'dead'.
 */
function holderState(file, h) {
  if ((typeof h.pid === 'number' && alive(h.pid)) || (typeof h.childPid === 'number' && alive(h.childPid))) return 'alive';
  const known = Array.isArray(h.orphans) ? h.orphans.filter((p) => typeof p === 'number') : [];
  if (known.some(alive)) return 'orphans';
  // Both recorded pids, and every orphan found so far, are gone: look once for what they left behind.
  const first = h.deadSeen === undefined;
  const deadSeen = h.deadSeen ?? Date.now();
  const since = Date.parse(h.since ?? '') || 0;
  const parents = [h.pid, h.childPid, ...known].filter((p) => typeof p === 'number');
  // The first look accepts only processes created while the slot was held (a later process that reuses a
  // dead pid and starts children of its own is not ours); later looks follow the orphans' own children.
  const found = liveChildrenOf(parents)
    .filter((r) => !first || r.created === 0 || (r.created >= since - 1000 && r.created <= deadSeen))
    .map((r) => r.pid);
  try {
    const now = readHolder(file);
    if (now && now.pid === h.pid && now.since === h.since) fs.writeFileSync(file, JSON.stringify({ ...now, deadSeen, orphans: [...new Set([...known, ...found])] }));
  } catch {
    /* another waiter is writing the same finding */
  }
  return found.length > 0 ? 'orphans' : 'dead';
}

function readHolder(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function slotFile(cls, i) {
  return path.join(lockDir, `heavy-${cls}-${i}.lock`);
}

/** Try to take one slot of the class; returns the lock file path or null. */
function tryAcquire(cls, label) {
  for (let i = 0; i < CAPS[cls]; i++) {
    const file = slotFile(cls, i);
    try {
      const fd = fs.openSync(file, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, label, since: new Date().toISOString() }));
      fs.closeSync(fd);
      return file;
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      const holder = readHolder(file);
      let stale = false;
      if (holder && typeof holder.pid === 'number') stale = holderState(file, holder) === 'dead';
      else {
        try {
          stale = Date.now() - fs.statSync(file).mtimeMs > 10_000;
        } catch {
          stale = false;
        }
      }
      if (stale) {
        try {
          fs.unlinkSync(file);
        } catch {
          /* another waiter removed it */
        }
        i--;
      }
    }
  }
  return null;
}

/**
 * The slot of an excluding class that is held now (`gpu[0]`), or null. A slot whose holder is dead is not held
 * and is removed here as a waiter of its own class would remove it (a stale file would otherwise be looked at
 * on every poll).
 */
function excludedBy(cls, others = EXCLUDES[cls] ?? []) {
  for (const other of others) {
    for (let i = 0; i < CAPS[other]; i++) {
      const file = slotFile(other, i);
      if (HELD_BY_ANCESTORS.includes(path.basename(file))) continue;
      if (!fs.existsSync(file)) continue;
      const h = readHolder(file);
      if (!h || typeof h.pid !== 'number') {
        // Being written, or unreadable: held unless it has stood so for ten seconds.
        try {
          if (Date.now() - fs.statSync(file).mtimeMs <= 10_000) return `${other}[${i}]`;
          fs.unlinkSync(file);
        } catch {
          /* gone meanwhile */
        }
        continue;
      }
      if (holderState(file, h) !== 'dead') return `${other}[${i}]`;
      try {
        const now = readHolder(file);
        if (now && now.pid === h.pid && now.since === h.since) fs.unlinkSync(file);
      } catch {
        /* another waiter removed it */
      }
    }
  }
  return null;
}

function status() {
  const lines = [`free ${(os.freemem() / GB).toFixed(1)} GB of ${(os.totalmem() / GB).toFixed(1)} GB; floor ${MIN_FREE_GB} GB`];
  for (const cls of Object.keys(CAPS)) {
    for (let i = 0; i < CAPS[cls]; i++) {
      const h = readHolder(slotFile(cls, i));
      const state = h && typeof h.pid === 'number' ? holderState(slotFile(cls, i), h) : 'dead';
      if (state === 'alive') {
        const who = alive(h.pid) ? `pid ${h.pid}` : `pid ${h.childPid} (its wrapper ${h.pid} is gone; the command still runs)`;
        lines.push(`${cls}[${i}] ${who} since ${h.since} ${h.label ?? ''}`);
      } else if (state === 'orphans') {
        const left = (readHolder(slotFile(cls, i))?.orphans ?? []).filter(alive);
        lines.push(`${cls}[${i}] HELD BY ORPHANS pid ${left.join(', ')} (wrapper ${h.pid} and its command are gone; what they started still runs) since ${h.since} ${h.label ?? ''}`);
      }
      else lines.push(`${cls}[${i}] free`);
    }
  }
  return lines.join('\n');
}

function quoteArg(a) {
  if (/^[A-Za-z0-9_\-./:=@,+\\*]+$/.test(a)) return a;
  return `"${a.replace(/"/g, '\\"')}"`;
}

const argv = process.argv.slice(2);
if (argv.includes('--status')) {
  fs.mkdirSync(lockDir, { recursive: true });
  console.log(status());
  process.exit(0);
}
const sep = argv.indexOf('--');
if (sep < 0 || sep === argv.length - 1) usage('missing "-- <command>"');
const opts = Object.fromEntries(
  argv.slice(0, sep).map((a) => {
    const m = /^--([a-z]+)=(.*)$/.exec(a);
    if (!m) usage(`bad option ${a}`);
    return [m[1], m[2]];
  }),
);
const cls = opts.class;
if (!cls || !(cls in CAPS)) usage('--class must be cpu, gpu, gpu-shared, gpu-quiet, bake or stack');
const cmd = argv.slice(sep + 1);
const label = opts.label ?? cmd.join(' ').slice(0, 120);

fs.mkdirSync(lockDir, { recursive: true });
const t0 = Date.now();

// Waiting order: first come, first served within a class. Every waiter keeps a ticket file named by its
// start time and refreshes it on each poll; it tries for a slot only while no OLDER live ticket of its class
// exists. A ticket whose process is gone, or that was not refreshed for TICKET_STALE_MS (a killed waiter, a
// reused pid), is removed by whoever sees it. Taking a slot is still decided by the exclusive creation of the
// slot file alone (tryAcquire), so the order can delay a waiter but can never admit two.
const TICKET_STALE_MS = 30_000;
// (The line's name, not the class's: `gpu` and `gpu-shared` stand in the line `gpu`.)
const queueKey = QUEUE_OF[cls] ?? cls;
const ticketName = `queue-${queueKey}-${String(t0).padStart(15, '0')}-${process.pid}.ticket`;
const ticketFile = path.join(lockDir, ticketName);
/** A slot held longer than this is a long job's: a quiet waiter does not hold the line back for it. */
const LONG_HOLD_MS = Number(process.env.HEAVY_LONG_HOLD_MIN ?? 20) * 60_000;
/** The slot of an excluding class (not an ancestor's) whose live holder has held it for more than LONG_HOLD_MS, or null. */
function longHolder(cls) {
  for (const other of EXCLUDES[cls] ?? []) {
    for (let i = 0; i < CAPS[other]; i++) {
      const file = slotFile(other, i);
      if (HELD_BY_ANCESTORS.includes(path.basename(file)) || !fs.existsSync(file)) continue;
      const h = readHolder(file);
      if (!h || typeof h.pid !== 'number' || typeof h.since !== 'string') continue;
      const age = Date.now() - Date.parse(h.since);
      // (A cpu or bake job held past HUNG_HOLD_MS is taken as hung: the quiet waiter does not yield to it - it
      // holds the line back so that the machine calms, and then starts beside it: quietBlockers.)
      if ((other === 'cpu' || other === 'bake') && age > HUNG_HOLD_MS) continue;
      if (age > LONG_HOLD_MS && holderState(file, h) !== 'dead') return `${other}[${i}]`;
    }
  }
  return null;
}
/**
 * A QUIET JOB DOES NOT WAIT FOR EVER BEHIND A JOB THAT WILL NEVER END (2026-12-08: a test that spun on one core
 * held a cpu slot for hours, its owner could not stop it, and every timing run of the day stood behind it).
 * A cpu or bake slot held for more than HUNG_HOLD_MS is `soft`: the quiet job may start BESIDE it when the
 * machine's own load has been under QUIET_LOAD_MAX for three polls in a row, and it SAYS SO in a line the job's
 * log carries, to be quoted with every number of that job. Everything else that excludes it is `hard` as before:
 * a GPU class always, a stack always, a cpu or bake job younger than the limit.
 */
const HUNG_HOLD_MS = Number(process.env.HEAVY_HUNG_HOLD_MIN ?? 45) * 60_000;
const QUIET_LOAD_MAX = Number(process.env.HEAVY_QUIET_LOAD_MAX ?? 0.08);
/**
 * AND IT DOES NOT HOLD THE WHOLE LINE BACK FOR EVER WAITING FOR A CALM THAT DOES NOT COME (2026-12-15: a probe spun on
 * one core for hours, its owner was refused its stopping, and with the virus scanner on a second core the machine's
 * load stood at 8 to 18 % of 32 cores - never under QUIET_LOAD_MAX: two quiet waiters held ten tickets of every class
 * for forty minutes with two cpu slots and every GPU slot free). A quiet waiter that has stood at the head with
 * nothing but hung jobs in its way for HUNG_CALM_WAIT_MS starts beside them whatever the load is, and its line says
 * the load and that the machine was not calm - to be quoted with every number of that job, as before.
 */
// (Two minutes, not the first form's six: every quiet job that reaches the head beside a hung one costs the whole
// line this wait with the machine idle, and a load that is not the gate's jobs does not fall by waiting longer.)
const HUNG_CALM_WAIT_MS = Number(process.env.HEAVY_HUNG_CALM_WAIT_MIN ?? 2) * 60_000;
function quietBlockers() {
  let hard = null;
  const soft = [];
  for (const other of EXCLUDES[QUIET]) {
    for (let i = 0; i < CAPS[other]; i++) {
      const file = slotFile(other, i);
      if (HELD_BY_ANCESTORS.includes(path.basename(file)) || !fs.existsSync(file)) continue;
      const h = readHolder(file);
      if (!h || typeof h.pid !== 'number') {
        hard ??= `${other}[${i}]`; // being written: held
        continue;
      }
      if (holderState(file, h) === 'dead') continue;
      const old = typeof h.since === 'string' && Date.now() - Date.parse(h.since) > HUNG_HOLD_MS;
      if ((other === 'cpu' || other === 'bake') && old) soft.push(`${other}[${i}]`);
      else hard ??= `${other}[${i}]`;
    }
  }
  return { hard, soft };
}
/** The whole machine's CPU load between this call and the one before it (0..1), or null at the first call. */
let cpuBefore = null;
function machineLoad() {
  const now = os.cpus().map((c) => c.times);
  let idle = 0;
  let total = 0;
  if (cpuBefore && cpuBefore.length === now.length) {
    for (let i = 0; i < now.length; i++) {
      const a = cpuBefore[i];
      const b = now[i];
      idle += b.idle - a.idle;
      total += b.user - a.user + (b.nice - a.nice) + (b.sys - a.sys) + (b.idle - a.idle) + (b.irq - a.irq);
    }
  }
  const had = cpuBefore !== null;
  cpuBefore = now;
  return had && total > 0 ? 1 - idle / total : null;
}
/** Second line of a quiet waiter's ticket while another stack stands in its way (see the waiting loop). */
const YIELDS = 'YIELDS: a stack is up';
/** Second line of a quiet waiter's ticket while a GPU job stands in its way: later CPU jobs alone go (see the loop). */
const YIELDS_CPU = 'YIELDS TO CPU: a gpu job is up';
function touchTicket(note = '') {
  try {
    fs.writeFileSync(ticketFile, note ? `${label}\n${note}` : label);
  } catch {
    /* the order is best effort: without a ticket this waiter simply competes as before */
  }
}
function dropTicket() {
  try {
    fs.unlinkSync(ticketFile);
  } catch {
    /* already gone */
  }
}
/** The moment a ticket's waiter began to wait (its name holds it). */
function ticketTime(name) {
  return Number(/-(\d{15})-\d+\.ticket$/.exec(name)?.[1] ?? Number.NaN);
}
/**
 * Name of an older live ticket of the line named (this waiter's own by default), or null when none stands before
 * this waiter. `holding`: only a ticket that does not say it yields counts.
 */
function olderWaiter(line = queueKey, holding = false) {
  let names;
  try {
    names = fs.readdirSync(lockDir);
  } catch {
    return null;
  }
  const prefix = `queue-${line}-`;
  // (A line's tickets are its prefix and then the time: 'queue-gpu-' is also how the quiet line's names begin.)
  for (const name of names.filter((n) => n.startsWith(prefix) && /^\d{15}-/.test(n.slice(prefix.length)) && n.endsWith('.ticket')).sort()) {
    if (name === ticketName) continue;
    if (!(ticketTime(name) < t0)) break;
    const file = path.join(lockDir, name);
    const pid = Number(/-(\d+)\.ticket$/.exec(name)?.[1]);
    let fresh;
    try {
      fresh = Date.now() - fs.statSync(file).mtimeMs < TICKET_STALE_MS;
    } catch {
      continue; // removed meanwhile
    }
    if (fresh && Number.isInteger(pid) && alive(pid)) {
      if (holding) {
        let text;
        try {
          text = fs.readFileSync(file, 'utf8');
        } catch {
          continue; // removed meanwhile
        }
        if (text.split('\n').includes(YIELDS)) continue;
        if (cls === 'cpu' && text.split('\n').includes(YIELDS_CPU)) continue;
      }
      return name;
    }
    try {
      fs.unlinkSync(file);
    } catch {
      /* another waiter removed it */
    }
  }
  return null;
}
process.on('exit', dropTicket);

let lock = null;
let lastNote = 0;
let calmPolls = 0;
let lastLoad = null;
let softSince = null;
for (;;) {
  const freeGb = os.freemem() / GB;
  const waitedMin = (Date.now() - t0) / 60_000;
  const memoryOk = freeGb >= MIN_FREE_GB || waitedMin >= MAX_WAIT_MIN;
  // A QUIET WAITER YIELDS WHILE ANOTHER STACK IS UP. A stack's run lasts up to half an hour and the quiet job
  // cannot start beside it; holding every later job back for that long stalls the machine for nothing
  // (2026-12-07: five builders' test runs stood behind a quiet job that stood behind a stack). So while a stack
  // that is not its own is up, the quiet waiter's ticket says YIELDS and later cpu, gpu and bake jobs go; from
  // the poll that finds no such stack its ticket holds them back, and it starts when those then running end.
  // A LATER STACK always waits behind a quiet waiter (or the stacks of a series would starve it).
  // THE SAME FOR ANY JOB THAT HAS HELD ITS SLOT FOR MORE THAN TWENTY MINUTES (the rule is that a job lasts less;
  // one that lasts longer ends nobody knows when - the same evening a forty-minute fuzz run stood in front of a
  // quiet job and the whole line behind it). The quiet job itself still starts only when that job has ended.
  // AND IT YIELDS TO CPU JOBS ALONE WHILE A GPU JOB IS UP (2026-12-15: with six GPU builders a quiet ticket stood
  // behind one twenty-minute GPU job after another, and three test runs waited behind it with two cpu slots free
  // all day). It cannot start beside that GPU job anyway: later cpu jobs go; later GPU, bake and stack jobs still
  // wait behind it, so that when the GPU job ends nothing new starts and it runs once the cpu jobs then running end.
  const quietYield =
    cls !== QUIET
      ? ''
      : excludedBy(cls, ['stack']) !== null || longHolder(cls) !== null
        ? YIELDS
        : excludedBy(cls, ['gpu', 'gpu-shared']) !== null
          ? YIELDS_CPU
          : '';
  touchTicket(quietYield);
  // The line: a nested job in the quiet class does not stand in it (its parent holds a slot the others of
  // that line wait for; the slot's exclusive creation still admits one). A job of another class that is not
  // nested waits behind every quiet waiter that came before it and holds.
  const nested = HELD_BY_ANCESTORS.length > 0;
  const inLine = cls === QUIET && nested ? null : olderWaiter();
  const behindQuiet = cls === QUIET || nested ? null : olderWaiter(QUIET, cls !== 'stack');
  // What excludes this waiter now. For the quiet class: nothing hard, and either nothing at all or only jobs
  // taken as hung while the machine has been calm for three polls (see quietBlockers).
  let beside = [];
  let waitedOut = false;
  const clear = () => {
    if (cls !== QUIET) return excludedBy(cls) === null;
    const b = quietBlockers();
    beside = b.soft;
    // How long this waiter has stood with nothing hard in its way and only hung jobs beside it (HUNG_CALM_WAIT_MS).
    if (b.hard !== null || b.soft.length === 0) softSince = null;
    else softSince ??= Date.now();
    waitedOut = softSince !== null && calmPolls < 3 && Date.now() - softSince > HUNG_CALM_WAIT_MS;
    return b.hard === null && (b.soft.length === 0 || calmPolls >= 3 || waitedOut);
  };
  if (cls === QUIET) {
    lastLoad = machineLoad();
    calmPolls = lastLoad !== null && lastLoad < QUIET_LOAD_MAX ? calmPolls + 1 : 0;
  }
  if (memoryOk && inLine === null && behindQuiet === null && clear()) {
    lock = tryAcquire(cls, label);
    if (lock) {
      // The excluding class is looked at AGAIN with the slot in hand: a job of it may have taken its slot in
      // the same instant (the line admits one waiter at a time, so this is the rare case of a waiter without
      // a ticket). Whoever sees both gives its slot back and waits on, ticket kept.
      if (clear()) {
        if (beside.length > 0) {
          const calm = waitedOut ? ` - NOT CALM after ${Math.round(HUNG_CALM_WAIT_MS / 60_000)} min at the head of the line (the load is not the gate's jobs)` : '';
          const line = `heavy: gpu-quiet STARTS BESIDE ${beside.join(', ')} (held for more than ${Math.round(HUNG_HOLD_MS / 60_000)} min: taken as hung), the machine's load ${((lastLoad ?? 0) * 100).toFixed(1)} % over the last polls${calm}. QUOTE THIS LINE WITH EVERY NUMBER OF THIS JOB.`;
          console.log(line);
          console.error(line);
        }
        dropTicket();
        if (freeGb < MIN_FREE_GB) console.error(`heavy: starting below the memory floor after ${waitedMin.toFixed(0)} min (free ${freeGb.toFixed(1)} GB)`);
        break;
      }
      try {
        const h = readHolder(lock);
        if (h && h.pid === process.pid) fs.unlinkSync(lock);
      } catch {
        /* already gone */
      }
      lock = null;
    }
  }
  if (Date.now() - lastNote > 60_000) {
    lastNote = Date.now();
    console.error(`heavy: waiting for a ${cls} slot (free ${freeGb.toFixed(1)} GB, waited ${waitedMin.toFixed(1)} min)\n${status()}`);
  }
  await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1500));
}

let released = false;
function release() {
  if (released) return;
  released = true;
  try {
    const h = readHolder(lock);
    if (h && h.pid === process.pid) fs.unlinkSync(lock);
  } catch {
    /* already gone */
  }
}

// The command is told the slots held above it (this one and its ancestors'): a heavy job it starts is nested.
const childEnv = { ...process.env, HEAVY_GATE: cls, HEAVY_HELD_SLOTS: [...HELD_BY_ANCESTORS, path.basename(lock)].join(',') };
// A `node ...` command is started directly (the recorded pid is the command); anything else through the shell.
const direct = /^node(\.exe)?$/i.test(cmd[0]);
const child = direct
  ? spawn(process.execPath, cmd.slice(1), { stdio: 'inherit', env: childEnv })
  : spawn(cmd.map(quoteArg).join(' '), { stdio: 'inherit', shell: true, env: childEnv });

// Record the command's pid in the slot file: the slot stays held while it lives, even without this wrapper.
if (typeof child.pid === 'number') {
  try {
    const h = readHolder(lock);
    if (h && h.pid === process.pid) fs.writeFileSync(lock, JSON.stringify({ ...h, childPid: child.pid }));
  } catch {
    /* the slot is still held through this wrapper's pid */
  }
}

/** Kill the command and everything it started. */
function killTree() {
  if (typeof child.pid !== 'number' || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  } catch {
    /* already exited */
  }
}

for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
  process.on(sig, () => {
    killTree();
    release();
    process.exit(130);
  });
}
process.on('exit', release);
child.on('error', (e) => {
  console.error(`heavy: failed to start: ${e.message}`);
  release();
  process.exit(127);
});
child.on('exit', (code, signal) => {
  release();
  process.exit(code ?? (signal ? 1 : 0));
});
