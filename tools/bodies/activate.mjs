#!/usr/bin/env node
/**
 * Activation of the Sun-rooted body library (MIGRATION_V2 step 4.4, package bodies-activation; written by
 * solar-system-sim). Moves the staged definitions into data/defs, runs the start-constraint and solstice checks,
 * re-runs tools/sim/findStartTime and checks that it reproduces tools/sim/start-time.json, and then FLIES THE
 * MISSION on the activated library (the headless `lunar-direct` flight of the golden test, tools/bodies/
 * activate-flight.ts) and compares its state hash and step count with tests/mission/golden.json. It passes only
 * when that flight is the golden flight: an activation is proven by the flight, not by a list of what to
 * record again (review 1 of solar-system-sim, finding 2: the dry run used to pass on a library the mission
 * fails on).
 *
 *   node tools/bodies/activate.mjs --dry-run     everything against a temporary copy; data/defs is not touched
 *   node tools/bodies/activate.mjs               the activation itself (data/defs changed), proven the same way
 *   options: --keep (keep the dry run's temporary layout and print its path), --skip-start-time (no
 *            findStartTime run: about a minute)
 *
 * The flight is a heavy command (minutes of one core when the mission completes): it goes through the machine's
 * gate (tools/dev/heavy.mjs, class cpu) unless this tool already runs under it.
 *
 * What moves (the same relative layout, so no $ref changes):
 *   data/staged/bodies/<id>.json and radii.json   -> data/defs/bodies/   (the 32 bodies; earth, moon and sun replaced)
 *   data/staged/terrain/<id>.terrain.json         -> data/defs/terrain/
 *   data/staged/render/**                         -> data/defs/render/   (the giants' maps, albedo means)
 *   data/staged/credits.json                      -> merged into data/defs/visuals/credits.json
 * Not moved: data/staged/sites (the sites live in data/defs/sites, fleet-data's).
 *
 * The checks are TypeScript (tools/bodies/activate-check.ts, tools/sim/findStartTime.ts and tools/bodies/
 * activate-flight.ts) and run through tsx (its CLI from node_modules, run by this node). In a dry run
 * findStartTime and the flight run from a temporary repository layout, because they read the defs beside
 * themselves: the activated defs copy, copies of tools/sim, of the mission harness and of the flight script, and
 * links to src, node_modules and data/tiles. The links are unlinked before the layout is deleted
 * (tools/bodies/lib/layout.mjs).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { linkDir, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = new Set(process.argv.slice(2));
for (const a of argv) if (!['--dry-run', '--keep', '--skip-start-time'].includes(a)) throw new Error(`unknown option ${a}`);
const dryRun = argv.has('--dry-run');
const staged = path.join(repo, 'data', 'staged');
const defs = path.join(repo, 'data', 'defs');

const rel = (p) => path.relative(repo, p).split(path.sep).join('/');
const sameBytes = (a, b) => fs.existsSync(b) && Buffer.compare(fs.readFileSync(a), fs.readFileSync(b)) === 0;
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out.sort();
}

/** The plan: every file copied, with what it does to the target. */
function plan(targetDefs) {
  const moves = [];
  const add = (from, to) => moves.push({ from, to, kind: !fs.existsSync(to) ? 'add' : sameBytes(from, to) ? 'same' : 'replace' });
  for (const f of walk(path.join(staged, 'bodies'))) if (f.endsWith('.json')) add(f, path.join(targetDefs, 'bodies', path.basename(f)));
  for (const f of walk(path.join(staged, 'terrain'))) if (f.endsWith('.json')) add(f, path.join(targetDefs, 'terrain', path.basename(f)));
  for (const f of walk(path.join(staged, 'render'))) add(f, path.join(targetDefs, 'render', path.relative(path.join(staged, 'render'), f)));
  return moves;
}

/** credits.json: the staged entries appended to the live list, an entry already there (same JSON) not twice. */
function mergedCredits(targetDefs) {
  const from = path.join(staged, 'credits.json');
  const to = path.join(targetDefs, 'visuals', 'credits.json');
  if (!fs.existsSync(from)) return null;
  const add = JSON.parse(fs.readFileSync(from, 'utf8'));
  const base = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to, 'utf8')) : null;
  const listOf = (doc) => (Array.isArray(doc) ? doc : Array.isArray(doc?.entries) ? doc.entries : Array.isArray(doc?.credits) ? doc.credits : null);
  const addList = listOf(add);
  if (!addList) throw new Error(`${rel(from)}: expected a list of credit entries (an array, or { entries } / { credits })`);
  if (base === null) return { to, doc: add, added: addList.length };
  const baseList = listOf(base);
  if (!baseList) throw new Error(`${rel(to)}: expected a list of credit entries`);
  const seen = new Set(baseList.map((e) => JSON.stringify(e)));
  const fresh = addList.filter((e) => !seen.has(JSON.stringify(e)));
  const merged = Array.isArray(base) ? [...base, ...fresh] : { ...base, [Array.isArray(base.entries) ? 'entries' : 'credits']: [...baseList, ...fresh] };
  return { to, doc: merged, added: fresh.length };
}

/** Run a TypeScript tool with tsx (its CLI through this node, no shell). */
const TSX = path.join(repo, 'node_modules', 'tsx', 'dist', 'cli.mjs');
function tsx(args, cwd) {
  const r = spawnSync(process.execPath, [TSX, ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? 1, out: (r.stdout ?? '') + (r.stderr ?? '') };
}
/** The same through the machine's gate for heavy jobs, unless this tool already runs under it (the gate marks its command with HEAVY_GATE). */
function tsxGated(args, cwd) {
  if (process.env.HEAVY_GATE) return tsx(args, cwd);
  const r = spawnSync(process.execPath, [path.join(repo, 'tools', 'dev', 'heavy.mjs'), '--class=cpu', '--', 'node', TSX, ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? 1, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

// ------------------------------------------------------------------------------------------------- main
const work = dryRun ? fs.mkdtempSync(path.join(os.tmpdir(), 'fsp-activate-')) : null;
const layout = work ? path.join(work, 'repo') : repo;
const targetDefs = path.join(layout, 'data', 'defs');
/** The links of the dry run's layout into the repository: unlinked before the layout is deleted. */
const links = [];
if (work) {
  fs.cpSync(defs, targetDefs, { recursive: true });
  // The code that reads the defs beside itself, as copies; what it imports and flies on, as links.
  fs.cpSync(path.join(repo, 'tools', 'sim'), path.join(layout, 'tools', 'sim'), { recursive: true });
  fs.mkdirSync(path.join(layout, 'tools', 'bodies'), { recursive: true });
  fs.copyFileSync(path.join(repo, 'tools', 'bodies', 'activate-flight.ts'), path.join(layout, 'tools', 'bodies', 'activate-flight.ts'));
  fs.mkdirSync(path.join(layout, 'tests', 'mission'), { recursive: true });
  fs.copyFileSync(path.join(repo, 'tests', 'mission', 'harness.ts'), path.join(layout, 'tests', 'mission', 'harness.ts'));
  // the module type and the path aliases of the repository, so the copies load as they do in it
  fs.copyFileSync(path.join(repo, 'package.json'), path.join(layout, 'package.json'));
  fs.copyFileSync(path.join(repo, 'tsconfig.json'), path.join(layout, 'tsconfig.json'));
  linkDir(path.join(repo, 'src'), path.join(layout, 'src'), links);
  linkDir(path.join(repo, 'node_modules'), path.join(layout, 'node_modules'), links);
  linkDir(path.join(repo, 'data', 'tiles'), path.join(layout, 'data', 'tiles'), links);
}

const moves = plan(targetDefs);
const credits = mergedCredits(targetDefs);
console.log(`${dryRun ? 'DRY RUN (data/defs is not touched; the activation is applied to a copy)' : 'ACTIVATION'}`);
const counts = moves.reduce((m, x) => ((m[x.kind] = (m[x.kind] ?? 0) + 1), m), {});
console.log(`files: ${moves.length} (${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')})`);
for (const m of moves.filter((x) => x.kind === 'replace')) console.log(`  replace data/defs/${path.relative(targetDefs, m.to).split(path.sep).join('/')}  <- ${rel(m.from)}`);
for (const m of moves) {
  fs.mkdirSync(path.dirname(m.to), { recursive: true });
  fs.copyFileSync(m.from, m.to);
}
if (credits) {
  fs.mkdirSync(path.dirname(credits.to), { recursive: true });
  fs.writeFileSync(credits.to, JSON.stringify(credits.doc, null, 2) + '\n');
  console.log(`credits: ${credits.added} entries merged into data/defs/visuals/credits.json`);
}

const failures = [];
// 1. the library loads, the body system accepts it, start constraints, solstices, Sun direction against the shipped library
const check = tsx([path.join(repo, 'tools', 'bodies', 'activate-check.ts'), '--defs', targetDefs, '--reference', defs], repo);
console.log('\nchecks of the activated library (tools/bodies/activate-check.ts):');
console.log(check.out.trim());
if (check.code !== 0) failures.push('activate-check failed');

// 2. findStartTime reproduces start-time.json
if (!argv.has('--skip-start-time')) {
  const recorded = JSON.parse(fs.readFileSync(path.join(repo, 'tools', 'sim', 'start-time.json'), 'utf8'));
  // findStartTime reads the defs beside itself: in a dry run its copy in the layout, beside the activated defs
  const toolPath = path.join(layout, 'tools', 'sim', 'findStartTime.ts');
  const out = path.join(work ?? os.tmpdir(), `start-time.activated.${process.pid}.json`);
  const c = recorded.constraints;
  const args = [toolPath, '--launch-kind', c.launchKind, '--landing-lat', String(recorded.landing.latDeg), '--landing-lon', String(recorded.landing.lonDeg), '--out', out];
  const fst = tsx(args, layout);
  if (fst.code !== 0 || !fs.existsSync(out)) {
    failures.push('findStartTime failed on the activated library');
    console.log(fst.out.trim().split('\n').slice(-12).join('\n'));
  } else {
    const got = JSON.parse(fs.readFileSync(out, 'utf8'));
    const same = got.startUt === recorded.startUt && got.launch?.opportunityUt !== undefined && Math.abs(got.launch.opportunityUt - recorded.launch.opportunityUt) < 1e-3;
    console.log(`\nfindStartTime on the activated library: startUt ${got.startUt} (recorded ${recorded.startUt}), opportunity ${got.launch?.opportunityUt} (recorded ${recorded.launch?.opportunityUt}): ${same ? 'REPRODUCED' : 'DIFFERS'}`);
    if (!same) failures.push('findStartTime does not reproduce start-time.json: the start is re-derived and the mission re-proven on it (MIGRATION_V2 at 4.4)');
    if (!work) fs.rmSync(out);
  }
}

// 3. the mission is flown on the activated library and is the golden flight
const golden = JSON.parse(fs.readFileSync(path.join(repo, 'tests', 'mission', 'golden.json'), 'utf8'));
const flown = tsxGated([path.join(layout, 'tools', 'bodies', 'activate-flight.ts')], layout);
const flightLine = flown.out.split('\n').find((l) => l.startsWith('ACTIVATE-FLIGHT '));
const flight = flightLine ? JSON.parse(flightLine.slice('ACTIVATE-FLIGHT '.length)) : null;
console.log(`\nthe mission on the activated library (lunar-direct, the scripted pilot, as the golden test flies it; golden ${golden.hash}, ${golden.steps} steps):`);
if (flight === null || flight.error !== undefined) {
  console.log(flight === null ? flown.out.trim().split('\n').slice(-40).join('\n') : flight.error);
  failures.push('the mission flight on the activated library did not run to a result');
} else {
  const minutes = (flight.missionElapsed / 60).toFixed(1);
  console.log(`  library: root ${flight.rootBodyId}, ${flight.bodies} bodies; stopped: ${flight.stop}; ${flight.milestones.length} milestones (last: ${flight.lastMilestone ?? 'none'}); mission time ${flight.missionElapsed.toFixed(1)} s; ${flight.steps} steps; state hash ${flight.hash}; ${flight.wallSeconds.toFixed(0)} s of wall time`);
  const reBaked = Object.entries(golden.tiles ?? {}).filter(([set, hash]) => flight.tiles[set] !== hash).map(([set]) => set);
  if (flight.missionFailed || flight.stop !== 'done') {
    const reason = flight.failureReason ?? flight.failure ?? `stopped: ${flight.stop}`;
    console.log(`  THE MISSION FAILS: ${reason} (after ${minutes} min of mission time, ${flight.milestones.length} milestones)`);
    failures.push(`the mission fails on the activated library: ${reason} at mission time ${flight.missionElapsed.toFixed(0)} s, after ${flight.milestones.length} milestones (last: ${flight.lastMilestone ?? 'none'})`);
  } else if (reBaked.length) {
    console.log(`  the tile sets ${reBaked.join(', ')} were re-baked since the golden was recorded: the comparison says nothing`);
    failures.push(`the golden belongs to other tiles (${reBaked.join(', ')}): record it on the shipped library first, then run this again`);
  } else if (flight.hash !== golden.hash || flight.steps !== golden.steps) {
    console.log(`  THE MISSION COMPLETES AS ANOTHER FLIGHT: state hash ${flight.hash} and ${flight.steps} steps against the golden's ${golden.hash} and ${golden.steps}`);
    failures.push(`the mission on the activated library is not the golden flight (state hash ${flight.hash}, ${flight.steps} steps; golden ${golden.hash}, ${golden.steps})`);
  } else {
    console.log('  THE GOLDEN FLIGHT: the same state hash and step count. The activation moves no bit of the original mission.');
  }
}

if (work) {
  if (argv.has('--keep')) console.log(`\nthe dry run's layout is kept: ${work} (it holds links to src, node_modules and data/tiles: unlink them before deleting it)`);
  else removeLayout(work, links);
}
if (failures.length) {
  console.log(`\nFAILED: ${failures.join('; ')}`);
  process.exit(1);
}
console.log(`\n${dryRun ? 'dry run passed: the activated library loads, keeps the start time and flies the golden mission; nothing was changed' : 'activated: data/defs holds the Sun-rooted library, and the mission on it is the golden flight'}`);
