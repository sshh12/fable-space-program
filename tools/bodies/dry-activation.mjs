#!/usr/bin/env node
/**
 * THE ACTIVATION, END TO END, IN A SCRATCH REPOSITORY (package bodies-activation; the lead's word of 2026-12-03:
 * the acceptance of a green stamp and the carrying of the terrain guard's two files had never executed, because
 * no gate had been green and both are skipped in a copy without `.git`).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/dry-activation.mjs [--keep]
 *   node tools/bodies/dry-activation.mjs --remove <dir>        remove a kept copy (its links first)
 *
 * It needs a GREEN gate that recorded the guard (tools/bodies/gate.mjs --record-guard: the stamp and the two
 * files in out/scratch/bodies-activation/gate/). What it does, and what it holds each step to:
 *
 *   1. THE COPY: the commit of the stamp, exported to out/scratch/bodies-activation/dry/<sha>-<pid>/tree as the
 *      gate exports it (an index of its own; node_modules, data/tiles and data/sky linked), and MADE A
 *      REPOSITORY WHOSE HEAD NAMES THAT COMMIT: `git init` there, the real repository's object store as its
 *      alternate (nothing is copied and nothing is written to the real one), HEAD set to the commit, the index
 *      read from it. `git status` in the copy is then what `git status` in the repository will be.
 *   2. THE REFUSALS, each on a clean copy and each leaving it clean: no stamp; a stamp of another commit; a
 *      stamp that is not green; a green stamp whose gate did not record the guard; a guard file missing.
 *   3. THE ACTIVATION ITSELF, the copy's own `tools/bodies/activate.mjs` with no option, as it will be run on
 *      the repository: the stamp accepted, the guard's two files carried, the library copied, the credits
 *      merged, the checks, findStartTime, the mission's flight against the golden.
 *   4. WHAT CHANGED, by `git status` of the copy against the list of the activation's commit (hand-off section
 *      9): files added under data/defs/bodies, terrain and render; earth.json, sun.json, visuals/credits.json
 *      and the guard's two files modified; NOTHING ELSE. The carried files are the gate's to the byte.
 *   5. ON THE ACTIVATED COPY: the terrain guard (tests/unit/terrain-core/terrain-guard.test.ts) and the suite
 *      that holds the library's state (tests/unit/solar-system/libraryState.test.ts), then `npm run
 *      test:mission` as the copy runs it.
 *
 * Exit 0 only when every step held. The result is out/scratch/bodies-activation/dry/last.json; the logs are
 * beside it (last/). Nothing of the working tree, the index or the refs of the real repository is touched.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportCommit, linksUnder, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GATE_DIR = path.join(repo, 'out', 'scratch', 'bodies-activation', 'gate');
const DRY_DIR = path.join(repo, 'out', 'scratch', 'bodies-activation', 'dry');
const LINKED = ['node_modules', 'data/tiles', 'data/sky'];
const GUARD = ['tests/unit/terrain-core/terrain-guard.heights.json', 'tests/unit/terrain-core/terrain-guard.tiles.json'];
/** The paths of the activation's commit (hand-off section 9, item 4), without the two test files edited by hand. */
const ADDED_UNDER = ['data/defs/bodies/', 'data/defs/terrain/', 'data/defs/render/'];
const MODIFIED = ['data/defs/bodies/earth.json', 'data/defs/bodies/sun.json', 'data/defs/visuals/credits.json', ...GUARD];

const args = process.argv.slice(2);
const slashes = (p) => p.split(path.sep).join('/');
const relRepo = (p) => slashes(path.relative(repo, p));

if (args.includes('--remove')) {
  const dir = path.resolve(args[args.indexOf('--remove') + 1] ?? '');
  if (!slashes(dir).startsWith(`${slashes(DRY_DIR)}/`)) throw new Error(`--remove takes a copy under ${relRepo(DRY_DIR)}`);
  removeLayout(dir, linksUnder(dir));
  console.log(`removed ${relRepo(dir)}`);
  process.exit(0);
}
// The flight and the suites are heavy: this tool runs under the machine's gate, and what it starts inherits the slot.
if (!process.env.HEAVY_GATE) throw new Error('run it through the gate: node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/dry-activation.mjs');

const stampFile = path.join(GATE_DIR, 'stamp.json');
if (!fs.existsSync(stampFile)) throw new Error(`no gate was run (${relRepo(stampFile)}): node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard`);
const stamp = JSON.parse(fs.readFileSync(stampFile, 'utf8'));
if (stamp.green !== true || stamp.guardRecorded !== true) throw new Error(`the last gate (commit ${String(stamp.sha).slice(0, 8)}) was ${stamp.green === true ? 'green but did not record the guard' : 'not green'}: the activation's acceptance can only be proven on a green gate that recorded the guard`);
const sha = stamp.sha;
const runDir = path.join(DRY_DIR, `${sha.slice(0, 8)}-${process.pid}`);
const tree = path.join(runDir, 'tree');
const logs = path.join(DRY_DIR, 'last');
const result = { sha, at: new Date().toISOString(), gate: { at: stamp.at, files: stamp.files }, steps: [], ok: false };
const failures = [];
const say = (line) => console.log(`[dry] ${line}`);
const hold = (ok, what) => {
  result.steps.push({ ok, what });
  say(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
  return ok;
};

fs.mkdirSync(runDir, { recursive: true });
fs.mkdirSync(logs, { recursive: true });
for (const f of fs.readdirSync(logs)) fs.rmSync(path.join(logs, f), { force: true });
const started = Date.now();
try {
  // 1. the copy, made a repository whose HEAD names the gate's commit
  exportCommit(repo, sha, runDir, LINKED);
  const git = (argv) => {
    const r = spawnSync('git', argv, { cwd: tree, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
    if (r.status !== 0) throw new Error(`git ${argv.join(' ')} (in the copy): ${(r.stderr || r.stdout || '').trim()}`);
    return r.stdout;
  };
  git(['init', '-q']);
  if (slashes(fs.realpathSync(git(['rev-parse', '--show-toplevel']).trim())).toLowerCase() !== slashes(fs.realpathSync(tree)).toLowerCase()) throw new Error('the copy did not become a repository of its own');
  fs.mkdirSync(path.join(tree, '.git', 'objects', 'info'), { recursive: true });
  fs.writeFileSync(path.join(tree, '.git', 'objects', 'info', 'alternates'), `${slashes(path.join(repo, '.git', 'objects'))}\n`);
  git(['config', 'core.longpaths', 'true']);
  git(['update-ref', '--no-deref', 'HEAD', sha]);
  git(['read-tree', sha]);
  // the files' stat data into the copy's index, once: a status does not hash every file again
  spawnSync('git', ['update-index', '-q', '--refresh'], { cwd: tree, windowsHide: true });
  /** `git status` of the copy without the links (a junction is not ignored as a directory by every git). */
  const status = () =>
    git(['status', '--porcelain', '--untracked-files=all'])
      .split('\n')
      .filter((l) => l.trim() !== '')
      .map((l) => ({ code: l.slice(0, 2), file: l.slice(3).replace(/^"|"$/g, '') }))
      .filter((s) => !LINKED.some((link) => s.file === link || s.file === `${link}/` || s.file.startsWith(`${link}/`)));
  const head = git(['rev-parse', 'HEAD']).trim();
  hold(head === sha && status().length === 0, `the copy is a repository whose HEAD names the gate's commit ${sha.slice(0, 8)} and whose status is clean (${relRepo(tree)})`);

  const activate = (label) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [path.join(tree, 'tools', 'bodies', 'activate.mjs')], { cwd: tree, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    fs.writeFileSync(path.join(logs, `${label}.log`), out);
    return { code: r.status ?? 1, out, seconds: (Date.now() - t0) / 1000 };
  };
  const copyGate = path.join(tree, 'out', 'scratch', 'bodies-activation', 'gate');
  const layGate = (stampDoc, guardFiles) => {
    fs.rmSync(copyGate, { recursive: true, force: true });
    fs.mkdirSync(path.join(copyGate, 'last'), { recursive: true });
    if (stampDoc !== null) fs.writeFileSync(path.join(copyGate, 'stamp.json'), `${JSON.stringify(stampDoc, null, 1)}\n`);
    for (const f of guardFiles) fs.copyFileSync(path.join(GATE_DIR, 'last', path.basename(f)), path.join(copyGate, 'last', path.basename(f)));
  };

  // 2. the refusals
  const refusals = [
    ['no stamp', null, GUARD, /REFUSED: no gate was run/],
    ['a stamp of another commit', { ...stamp, sha: '0'.repeat(40) }, GUARD, /REFUSED: the last gate was of commit 00000000/],
    ['a stamp that is not green', { ...stamp, green: false, failed: 1, unexpected: 1 }, GUARD, /REFUSED: the gate on [0-9a-f]{8} was not green/],
    ['a green stamp whose gate did not record the guard', { ...stamp, guardRecorded: false }, GUARD, /REFUSED: the green gate did not record the terrain guard/],
    ['a guard file missing', stamp, [GUARD[0]], /REFUSED: .*terrain-guard\.tiles\.json is missing/],
  ];
  for (const [i, [name, doc, guardFiles, message]] of refusals.entries()) {
    layGate(doc, guardFiles);
    const r = activate(`refusal-${i + 1}`);
    const line = r.out.split('\n').find((l) => l.includes('REFUSED')) ?? '(no REFUSED line)';
    const left = status();
    hold(r.code !== 0 && message.test(r.out) && left.length === 0, `refused, ${name}: exit ${r.code}, "${line.trim().slice(0, 150)}"${left.length ? `; ${left.length} FILE(S) CHANGED BY A REFUSED RUN: ${left.map((s) => s.file).join(', ')}` : '; nothing changed'}`);
  }

  // 3. the activation itself
  layGate(stamp, GUARD);
  const a = activate('activation');
  const lineOf = (re) => a.out.split('\n').find((l) => re.test(l))?.trim() ?? null;
  const seen = {
    accepted: lineOf(/^the gate on [0-9a-f]{8} was green/),
    carried: lineOf(/^the terrain guard's recordings of the gate's copy are carried/),
    files: lineOf(/^files: /),
    credits: lineOf(/^credits: /),
    startTime: lineOf(/^findStartTime on the activated library/),
    library: lineOf(/^library: root /),
    golden: lineOf(/THE GOLDEN FLIGHT/),
    last: lineOf(/^activated: /),
  };
  result.activation = { code: a.code, seconds: Math.round(a.seconds), ...seen };
  for (const [k, v] of Object.entries(seen)) say(`     ${k}: ${v === null ? 'NOT PRINTED' : v.slice(0, 260)}`);
  hold(a.code === 0 && Object.values(seen).every((v) => v !== null) && /REPRODUCED/.test(seen.startTime ?? ''), `the activation in the copy: exit ${a.code} in ${a.seconds.toFixed(0)} s; the stamp accepted, the guard's files carried, the library copied, the credits merged, the start time reproduced, the golden flight`);

  // 4. what changed, against the list of the activation's commit
  const changed = status();
  const added = changed.filter((s) => s.code === '??');
  const modified = changed.filter((s) => s.code.trim() === 'M');
  const other = changed.filter((s) => s.code !== '??' && s.code.trim() !== 'M');
  const addedOutside = added.filter((s) => !ADDED_UNDER.some((d) => s.file.startsWith(d)));
  const modifiedSet = modified.map((s) => s.file).sort();
  const byDir = Object.fromEntries(ADDED_UNDER.map((d) => [d, added.filter((s) => s.file.startsWith(d)).length]));
  result.changed = { added: added.length, addedByDirectory: byDir, modified: modifiedSet, other: other.map((s) => `${s.code} ${s.file}`), addedOutside: addedOutside.map((s) => s.file) };
  hold(
    addedOutside.length === 0 && other.length === 0 && JSON.stringify(modifiedSet) === JSON.stringify([...MODIFIED].sort()),
    `git status of the copy after it: ${added.length} files added (${Object.entries(byDir).map(([d, n]) => `${n} under ${d}`).join(', ')}), ${modified.length} modified (${modifiedSet.join(', ')}), ${other.length} of another kind, ${addedOutside.length} added outside those directories`,
  );
  const carriedSame = GUARD.map((f) => Buffer.compare(fs.readFileSync(path.join(tree, f)), fs.readFileSync(path.join(GATE_DIR, 'last', path.basename(f)))) === 0);
  hold(carriedSame.every(Boolean), `the guard's two files in the copy are the gate's recordings to the byte (${GUARD.map((f) => `${path.basename(f)} ${fs.statSync(path.join(tree, f)).size} B`).join(', ')})`);

  // 5. on the activated copy: the guard, the library's state, the mission
  const vitest = (label, argv, env = {}) => {
    const report = path.join(runDir, `${label}.json`);
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [...argv, '--reporter=default', '--reporter=json', `--outputFile.json=${report}`], { cwd: tree, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, env: { ...process.env, ...env } });
    fs.writeFileSync(path.join(logs, `${label}.log`), `${r.stdout ?? ''}${r.stderr ?? ''}`);
    if (!fs.existsSync(report)) return { code: r.status ?? 1, passed: 0, failed: ['(no report)'], files: 0, seconds: (Date.now() - t0) / 1000 };
    const json = JSON.parse(fs.readFileSync(report, 'utf8'));
    const tests = json.testResults.flatMap((t) => (t.assertionResults ?? []).map((x) => ({ ...x, file: t.name })));
    const failed = tests.filter((t) => t.status === 'failed').map((t) => t.fullName.trim());
    for (const t of json.testResults) if (t.status === 'failed' && !(t.assertionResults ?? []).some((x) => x.status === 'failed')) failed.push(`${path.basename(t.name)} (the file did not load)`);
    return { code: r.status ?? 1, passed: tests.filter((t) => t.status === 'passed').length, failed, files: json.testResults.length, seconds: (Date.now() - t0) / 1000 };
  };
  const vitestCli = path.join(repo, 'node_modules', 'vitest', 'vitest.mjs');
  const g = vitest('guard', [vitestCli, 'run', 'tests/unit/terrain-core/terrain-guard.test.ts', 'tests/unit/solar-system/libraryState.test.ts']);
  result.guard = g;
  hold(g.code === 0 && g.failed.length === 0 && g.passed > 0, `the terrain guard and the library's state on the activated copy: ${g.files} files, ${g.passed} passed, ${g.failed.length} failed (${g.seconds.toFixed(0)} s)${g.failed.length ? `: ${g.failed.join('; ')}` : ''}`);

  const golden = JSON.parse(fs.readFileSync(path.join(tree, 'tests', 'mission', 'golden.json'), 'utf8'));
  const m = vitest('mission', [path.join(tree, 'tools', 'dev', 'run-mission.mjs')]);
  const nominalFile = path.join(tree, 'out', 'mission', 'nominal.json');
  const nominal = fs.existsSync(nominalFile) ? JSON.parse(fs.readFileSync(nominalFile, 'utf8')) : null;
  result.mission = { ...m, hash: nominal?.hash ?? null, steps: nominal?.stats?.steps ?? null, railsAdvances: nominal?.stats?.railsAdvances ?? null, milestones: nominal?.milestones?.length ?? null, golden: { hash: golden.hash, steps: golden.steps } };
  say(`     the mission's failures: ${m.failed.length ? m.failed.join('; ') : 'none'}`);
  // The one red that is known and the user's: the golden's tile-identity lines (the tiles were re-baked since
  // the golden was recorded). It is named here by what it is, and anything else red fails this step.
  const onlyTheGoldenTest = m.failed.length <= 1 && m.failed.every((name) => /golden/i.test(name));
  hold(
    nominal !== null && nominal.hash === golden.hash && nominal.stats.steps === golden.steps && onlyTheGoldenTest,
    `npm run test:mission on the activated copy: ${m.passed} of ${m.passed + m.failed.length} (${m.seconds.toFixed(0)} s); state hash ${nominal?.hash} (golden ${golden.hash}), ${nominal?.stats?.steps} steps (golden ${golden.steps}), ${nominal?.stats?.railsAdvances} rails advances, ${nominal?.milestones?.length} milestones`,
  );
  result.ok = failures.length === 0;
} finally {
  result.seconds = Math.round((Date.now() - started) / 1000);
  fs.writeFileSync(path.join(DRY_DIR, 'last.json'), `${JSON.stringify(result, null, 1)}\n`);
  if (args.includes('--keep')) say(`the copy is kept: ${relRepo(runDir)} (it holds links: remove it with node tools/bodies/dry-activation.mjs --remove ${relRepo(runDir)})`);
  else removeLayout(runDir, linksUnder(runDir));
}
say(failures.length ? `FAILED: ${failures.length} step(s) did not hold` : `THE ACTIVATION IS PROVEN END TO END ON A SCRATCH REPOSITORY OF ${sha.slice(0, 8)} (${result.seconds} s): the green stamp accepted, the five refusals, the guard's files carried, the commit's file list, the guard green, the golden flight`);
say(`the result: ${relRepo(path.join(DRY_DIR, 'last.json'))}; the logs: ${relRepo(logs)}/`);
process.exit(failures.length ? 1 : 0);
