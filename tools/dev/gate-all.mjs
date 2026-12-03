#!/usr/bin/env node
/**
 * THE WHOLE-REPOSITORY HEADLESS GATE (the lead's; review 1 of bodies-activation, finding 7: 334 of 563 test
 * files were in no gate, and two were red on the live library unseen).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs            (npm run gate:all runs this line)
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs --fresh    run every group again
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs --only=tests/unit/sky,src/map
 *   node tools/dev/gate-all.mjs --list             the partition of the working tree's test files; nothing runs
 *   options: --commit=<sha> (default HEAD), --no-mission
 *
 * WHAT IT RUNS. EVERY `*.test.ts` of the repository, on AN EXPORT OF THE LATEST COMMIT (tools/dev/at-head.mjs:
 * `git archive` of the commit, the git-ignored data linked in; nobody's uncommitted work is in the run), in
 * vitest, one run per directory (src/<dir>, tools/<dir>, tests/unit/<dir>, tests/<dir>, a top directory
 * otherwise), each file named to vitest explicitly. THE MISSION (tests/mission, `MISSION=1`, what
 * `npm run test:mission` runs) is ITS OWN LINE, printed apart with the flight's state hash and step count.
 * NOT RUN, each stated with its reason and with the command that does run it: `EXCLUDED` below.
 *
 * WHAT MAKES IT FAIL (exit 1): a test that fails or a file that does not load; the mission's line red; AND A TEST
 * FILE THAT IS NEITHER RUN NOR ON THE LIST OF EXCLUSIONS (a `*.test.ts` in a directory vitest does not collect,
 * a file a run did not report). There is no list of expected failures: what is red is printed, file and test.
 *
 * RESUMABLE. The result of each directory is kept under out/scratch/gate-all/<commit>/ of the repository (not
 * of the export); a second run on the same commit runs only the directories that have none (`--fresh` runs
 * all). The table is always of every directory. Another commit starts from nothing.
 *
 * AN EXPORT CAN BE REMOVED UNDER A LONG RUN: at-head keeps the two newest exports and removes the others when
 * it makes a new one, whoever runs in them (seen on 2026-12-03: 162 files "neither run nor excluded" after two
 * other exports were made). The run therefore holds its export to be whole before and after every directory;
 * when it is not, the directory that was running is not kept, the export is made again and the run goes on
 * (up to six times).
 *
 * LANES A SUITE SWITCHES BY AN ENVIRONMENT VARIABLE (the transfer flights of SOLAR_SYSTEM_FLIGHTS, the timing
 * lines of TERRAIN_PERF, the long fuzzer lanes) run as the plain `npx vitest run` runs them: the variables of
 * the caller's environment reach the run, and the header prints the ones that are set. The gate of a data step
 * (tools/bodies/gate.mjs) switches the flights on; this gate does not.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * THE EXCLUSIONS: a directory prefix (ending in `/`) or one file, why it cannot run here, and what runs it.
 * A path that matches is listed in the table and not run; one that is neither run nor here fails the gate.
 */
const EXCLUDED = [
  { path: 'tests/net/', why: 'separate-process multi-client suites: they need a local stack (the ONE stack slot, PACKAGE_RULES 9)', run: 'npm run stack -- [options] -- npm run test:net' },
  { path: 'tests/unit/server/headSnapshot.test.ts', why: 'needs the repository itself: it reads commits through git, and an export has no .git', run: 'npx vitest run tests/unit/server/headSnapshot.test.ts (in the repository)' },
  { path: 'tests/unit/net/transport.test.ts', why: 'needs the repository itself: it starts its proxy with <tree>/node_modules/tsx by path, and an export finds the packages only through its parent directories', run: 'npx vitest run tests/unit/net/transport.test.ts (in the repository)' },
];
/** The exit code of a run whose export was removed under it (the outer call makes the export again). */
const EXPORT_GONE = 75;
/** The mission's files: run as one line of their own (the MISSION switch of vitest.config.ts). */
const MISSION_DIR = 'tests/mission/';
/** The environment switches of the suites that the header names when the caller set them. */
const SWITCHES = ['SOLAR_SYSTEM_FLIGHTS', 'TERRAIN_PERF', 'PLANET_BAKE_REQUIRE', 'VITEST_MAX_WORKERS'];
/** Directories that hold no test of the repository: the packages, the outputs, the baked data (links in an export). */
const NOT_WALKED = new Set(['node_modules', '.git', 'out', 'dist', 'data', 'test-results', 'spikes']);

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
for (const a of argv) if (!/^--(list|fresh|inside|no-mission|only=.+|commit=.+|state=.+)$/.test(a)) fail(`unknown option ${a}`);

function fail(message) {
  console.error(`gate-all: ${message}`);
  process.exit(2);
}

/** Every `*.test.ts` under `root`, repository-relative with forward slashes, sorted. */
function testFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!(dir === root && NOT_WALKED.has(e.name)) && e.name !== 'node_modules') walk(p);
      } else if (e.name.endsWith('.test.ts')) out.push(path.relative(root, p).split(path.sep).join('/'));
    }
  };
  walk(root);
  return out.sort();
}

/** The directory a test file is run and listed with. */
function groupOf(file) {
  const s = file.split('/');
  if (s[0] === 'tests' && s[1] === 'unit' && s.length > 3) return `tests/unit/${s[2]}`;
  if (s[0] === 'tests' && s.length > 2) return `tests/${s[1]}`;
  if ((s[0] === 'src' || s[0] === 'tools') && s.length > 2) return `${s[0]}/${s[1]}`;
  return s.length > 1 ? s[0] : '(root)';
}
const exclusionOf = (file) => EXCLUDED.find((x) => (x.path.endsWith('/') ? file.startsWith(x.path) : file === x.path)) ?? null;

/** The partition of a tree's test files: what is excluded, the mission's, and the groups that are run. */
function partition(root) {
  const all = testFiles(root);
  const excluded = all.filter((f) => exclusionOf(f) !== null);
  const mission = all.filter((f) => exclusionOf(f) === null && f.startsWith(MISSION_DIR));
  const groups = new Map();
  for (const f of all) {
    if (exclusionOf(f) !== null || f.startsWith(MISSION_DIR)) continue;
    const g = groupOf(f);
    groups.set(g, [...(groups.get(g) ?? []), f]);
  }
  return { all, excluded, mission, groups: new Map([...groups].sort(([a], [b]) => (a < b ? -1 : 1))) };
}

const pad = (s, n) => String(s).padEnd(n);
const num = (v, n) => String(v).padStart(n);

function printExclusions(excluded) {
  console.log('\nNOT RUN (the list of exclusions):');
  for (const x of EXCLUDED) {
    const files = excluded.filter((f) => exclusionOf(f) === x);
    console.log(`  ${x.path}  (${files.length} file${files.length === 1 ? '' : 's'}): ${x.why}; run by: ${x.run}`);
  }
  const unused = EXCLUDED.filter((x) => !excluded.some((f) => exclusionOf(f) === x));
  return unused;
}

// ------------------------------------------------------------------------------------------------ --list
if (flag('list')) {
  const p = partition(HERE);
  console.log(`gate-all --list: ${p.all.length} test files (*.test.ts) in ${path.basename(HERE)} as it stands on disk; nothing runs`);
  for (const [g, files] of p.groups) console.log(`  ${pad(g, 30)} ${num(files.length, 4)}`);
  console.log(`  ${pad(MISSION_DIR.slice(0, -1), 30)} ${num(p.mission.length, 4)}   (the mission: its own line)`);
  printExclusions(p.excluded);
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ outside
if (!flag('inside')) {
  if (!process.env.HEAVY_GATE) fail('run it through the machine\'s gate: node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs');
  if (!fs.existsSync(path.join(HERE, '.git'))) fail('run it in the repository (it exports the commit itself)');
  const wanted = opt('commit') ?? 'HEAD';
  const rev = spawnSync('git', ['rev-parse', '--verify', `${wanted}^{commit}`], { cwd: HERE, encoding: 'utf8' });
  if (rev.status !== 0) fail(`${wanted} names no commit`);
  const sha = rev.stdout.trim();
  const state = path.join(HERE, 'out', 'scratch', 'gate-all', sha.slice(0, 12));
  fs.mkdirSync(state, { recursive: true });
  const inner = ['tools/dev/gate-all.mjs', '--inside', `--state=${state}`, ...argv.filter((a) => !a.startsWith('--commit=') && !a.startsWith('--state='))];
  let status = 1;
  for (let attempt = 1; attempt <= 6; attempt++) {
    // `--fresh` is for the first attempt: after it the kept results are this run's own.
    const args = attempt === 1 ? inner : inner.filter((a) => a !== '--fresh');
    const r = spawnSync(process.execPath, [path.join(HERE, 'tools', 'dev', 'at-head.mjs'), `--commit=${sha}`, '--', 'node', ...args], { cwd: HERE, stdio: 'inherit' });
    status = r.status ?? 1;
    if (status !== EXPORT_GONE) break;
    // at-head makes an export only where its package.json is missing: a half-removed one is made whole again.
    fs.rmSync(path.join(HERE, 'out', 'scratch', 'at-head', sha.slice(0, 12), 'tree', 'package.json'), { force: true });
    console.log(`[gate-all] the export is made again and the run goes on with the directories that have no result (attempt ${attempt + 1} of 6)`);
  }
  process.exit(status);
}

// ------------------------------------------------------------------------------------------------ inside the export
const root = process.cwd();
const state = opt('state');
if (!state || !fs.existsSync(state)) fail('--inside is the tool\'s own call from at-head (it needs --state=<directory>)');
if (fs.existsSync(path.join(root, '.git'))) fail('--inside runs in an export of a commit, never in the repository');
const sha = process.env.AT_HEAD_COMMIT ?? 'unknown';
const vitest = path.join(path.dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');
const only = opt('only')?.split(',').map((s) => s.trim().replace(/\/$/, '')) ?? null;
const wantedGroup = (g) => only === null || only.some((o) => g === o || g.startsWith(`${o}/`));
const p = partition(root);
const set = SWITCHES.filter((s) => process.env[s] !== undefined);
console.log(`[gate-all] commit ${sha.slice(0, 12)}: ${p.all.length} test files; ${p.groups.size} directories, the mission (${p.mission.length} files) and ${p.excluded.length} excluded files; results under ${path.relative(HERE, state) || state}`);
console.log(`[gate-all] switches set by the caller: ${set.length ? set.map((s) => `${s}=${process.env[s]}`).join(' ') : 'none (every lane as the plain command runs it)'}`);

const stateFile = (g) => path.join(state, `${g.replace(/[\\/()]/g, '_')}.json`);

/** One vitest run of the files of a group; the summary that is kept. */
function runGroup(g, files, env) {
  const report = path.join(state, `${g.replace(/[\\/()]/g, '_')}.vitest.json`);
  fs.rmSync(report, { force: true });
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [vitest, 'run', ...files, '--reporter=json', `--outputFile.json=${report}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...env } });
  const seconds = (Date.now() - t0) / 1000;
  fs.writeFileSync(path.join(state, `${g.replace(/[\\/()]/g, '_')}.log`), `${r.stdout ?? ''}\n${r.stderr ?? ''}`);
  const summary = { group: g, sha, at: new Date().toISOString(), seconds, exit: r.status ?? 1, files: [] };
  if (fs.existsSync(report)) {
    const doc = JSON.parse(fs.readFileSync(report, 'utf8'));
    for (const t of doc.testResults ?? []) {
      const file = path.relative(root, path.resolve(t.name)).split(path.sep).join('/');
      const a = t.assertionResults ?? [];
      const failures = a.filter((x) => x.status === 'failed').map((x) => ({ test: x.fullName ?? x.title, message: String((x.failureMessages ?? [])[0] ?? '').split('\n')[0].slice(0, 300) }));
      // A file that did not load has no assertion and says so in its message.
      if (t.status === 'failed' && failures.length === 0) failures.push({ test: '(the file did not load)', message: String(t.message ?? '').split('\n')[0].slice(0, 300) });
      summary.files.push({ file, passed: a.filter((x) => x.status === 'passed').length, failed: failures.length, skipped: a.filter((x) => x.status !== 'passed' && x.status !== 'failed').length, failures });
    }
    fs.rmSync(report, { force: true });
  }
  fs.writeFileSync(stateFile(g), `${JSON.stringify(summary, null, 1)}\n`);
  return summary;
}

/** The kept result of a group when it is of this commit and of exactly these files. */
function kept(g, files) {
  if (flag('fresh') || !fs.existsSync(stateFile(g))) return null;
  const s = JSON.parse(fs.readFileSync(stateFile(g), 'utf8'));
  const ran = new Set(s.files.map((f) => f.file));
  return s.sha === sha && files.every((f) => ran.has(f)) ? s : null;
}

/** The export is whole for these files (at-head's pruning of older exports can remove it under the run: the header). */
const exportWhole = (files) => fs.existsSync(path.join(root, 'package.json')) && fs.existsSync(path.join(root, 'vitest.config.ts')) && files.every((f) => fs.existsSync(path.join(root, f)));
/** A run on an export that was removed under it means nothing: its result is not kept and the outer call starts again. */
function runWhole(g, files, env) {
  const gone = () => {
    fs.rmSync(stateFile(g), { force: true });
    console.log(`[gate-all] THE EXPORT WAS REMOVED UNDER THE RUN (at ${g}): tools/dev/at-head.mjs keeps the two newest exports and another run made a third; the result of ${g} is not kept`);
    process.exit(EXPORT_GONE);
  };
  if (!exportWhole(files)) gone();
  const s = runGroup(g, files, env);
  if (!exportWhole(files)) gone();
  return s;
}

const results = new Map();
for (const [g, files] of p.groups) {
  if (!wantedGroup(g)) continue;
  let s = kept(g, files);
  const resumed = s !== null;
  if (s === null) s = runWhole(g, files, {});
  results.set(g, s);
  const failed = s.files.reduce((n, f) => n + f.failed, 0);
  console.log(`[gate-all] ${pad(g, 30)} ${num(s.files.length, 3)} of ${num(files.length, 3)} files, ${num(s.files.reduce((n, f) => n + f.passed, 0), 5)} passed, ${num(failed, 3)} failed  (${s.seconds.toFixed(0)} s${resumed ? ', kept from an earlier run of this commit' : ''})`);
}

// THE MISSION, its own line.
let mission = null;
const missionKey = MISSION_DIR.slice(0, -1);
if (!flag('no-mission') && p.mission.length > 0 && wantedGroup(missionKey)) {
  mission = kept(missionKey, p.mission) ?? runWhole(missionKey, p.mission, { MISSION: '1' });
  const nominal = path.join(root, 'out', 'mission', 'nominal.json');
  if (mission.flight === undefined && fs.existsSync(nominal)) {
    const n = JSON.parse(fs.readFileSync(nominal, 'utf8'));
    mission.flight = { hash: n.hash ?? null, steps: n.stats?.steps ?? null };
    fs.writeFileSync(stateFile(missionKey), `${JSON.stringify(mission, null, 1)}\n`);
  }
}

// ------------------------------------------------------------------------------------------------ the table
console.log(`\nTHE WHOLE-REPOSITORY HEADLESS GATE, commit ${sha.slice(0, 12)}`);
console.log(`${pad('directory', 30)} ${num('files', 6)} ${num('run', 5)} ${num('passed', 7)} ${num('failed', 7)} ${num('skipped', 8)} ${num('s', 6)}`);
const total = { files: 0, run: 0, passed: 0, failed: 0, skipped: 0, seconds: 0 };
const red = [];
const notRun = [];
for (const [g, files] of p.groups) {
  const s = results.get(g);
  const ran = new Set((s?.files ?? []).map((f) => f.file));
  const row = { files: files.length, run: files.filter((f) => ran.has(f)).length, passed: 0, failed: 0, skipped: 0, seconds: s?.seconds ?? 0 };
  for (const f of s?.files ?? []) {
    row.passed += f.passed;
    row.failed += f.failed;
    row.skipped += f.skipped;
    for (const x of f.failures) red.push(`${f.file} > ${x.test}${x.message ? `: ${x.message}` : ''}`);
  }
  if (wantedGroup(g)) for (const f of files) if (!ran.has(f)) notRun.push(f);
  for (const k of Object.keys(total)) total[k] += row[k];
  console.log(`${pad(g, 30)} ${num(row.files, 6)} ${num(wantedGroup(g) ? row.run : '-', 5)} ${num(row.passed, 7)} ${num(row.failed, 7)} ${num(row.skipped, 8)} ${num(row.seconds.toFixed(0), 6)}`);
}
console.log(`${pad('ALL', 30)} ${num(total.files, 6)} ${num(total.run, 5)} ${num(total.passed, 7)} ${num(total.failed, 7)} ${num(total.skipped, 8)} ${num(total.seconds.toFixed(0), 6)}`);

let missionRed = false;
if (mission !== null) {
  const passed = mission.files.reduce((n, f) => n + f.passed, 0);
  const failed = mission.files.reduce((n, f) => n + f.failed, 0);
  const skipped = mission.files.reduce((n, f) => n + f.skipped, 0);
  missionRed = failed > 0 || mission.files.length < p.mission.length;
  console.log(`\nTHE MISSION (tests/mission, MISSION=1; its own line): ${mission.files.length} of ${p.mission.length} files, ${passed} of ${passed + failed} tests passed${skipped ? `, ${skipped} skipped` : ''} (${mission.seconds.toFixed(0)} s)${mission.flight ? `; the flight: state hash ${mission.flight.hash}, ${mission.flight.steps} steps` : ''}`);
  for (const f of mission.files) for (const x of f.failures) console.log(`  RED: ${f.file} > ${x.test}${x.message ? `: ${x.message}` : ''}`);
  const ran = new Set(mission.files.map((f) => f.file));
  for (const f of p.mission) if (!ran.has(f)) notRun.push(f);
} else console.log(`\nTHE MISSION: not run (${flag('no-mission') ? '--no-mission' : only ? '--only names other directories' : 'no file'})`);

const unused = printExclusions(p.excluded);
if (red.length) {
  console.log(`\nRED (${red.length}):`);
  for (const r of red) console.log(`  ${r}`);
}
if (notRun.length) {
  console.log(`\nNEITHER RUN NOR ON THE LIST OF EXCLUSIONS (${notRun.length}): a test file nothing holds`);
  for (const f of notRun) console.log(`  ${f}`);
}
if (unused.length) console.log(`\nAN EXCLUSION THAT MATCHES NO FILE (take it off the list): ${unused.map((x) => x.path).join(', ')}`);
const partial = only !== null || (flag('no-mission') && p.mission.length > 0);
const ok = red.length === 0 && notRun.length === 0 && unused.length === 0 && !missionRed;
console.log(`\n[gate-all] ${ok ? (partial ? 'GREEN FOR WHAT WAS RUN (a partial run: --only or --no-mission)' : 'GREEN: every test file of the commit is run or excluded by name, and nothing is red') : `NOT GREEN: ${[red.length ? `${red.length} red` : '', missionRed ? 'the mission\'s line red' : '', notRun.length ? `${notRun.length} test file(s) neither run nor excluded` : '', unused.length ? 'an exclusion that matches no file' : ''].filter(Boolean).join('; ')}`}`);
process.exit(ok ? 0 : 1);
