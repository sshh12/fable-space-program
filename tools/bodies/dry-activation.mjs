#!/usr/bin/env node
/**
 * THE ACTIVATION, END TO END, IN A SCRATCH REPOSITORY (package bodies-activation; the lead's word of 2026-12-03:
 * the acceptance of a green stamp and the carrying of the terrain guard's two files had never executed, because
 * no gate had been green and both are skipped in a copy without `.git`).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/dry-activation.mjs [--keep]
 *   node tools/bodies/dry-activation.mjs --remove <dir>        remove a kept copy (its links first)
 *
 * It needs a GREEN gate that recorded the guard (tools/bodies/gate.mjs --record-guard keeps such a run by its
 * commit: the stamp and the two recordings in out/scratch/bodies-activation/gate/green/<sha>/); the newest kept
 * run is taken, or the one of --sha=<commit>. What it does, and what it holds each step to:
 *
 *   1. THE COPY: the commit of the stamp, exported to out/scratch/bodies-activation/dry/<sha>-<pid>/tree as the
 *      gate exports it (an index of its own; node_modules, data/tiles and data/sky linked), and MADE A
 *      REPOSITORY WHOSE HEAD NAMES THAT COMMIT: `git init` there, the real repository's object store as its
 *      alternate (nothing is copied and nothing is written to the real one), HEAD set to the commit, the index
 *      read from it. `git status` in the copy is then what `git status` in the repository will be.
 *   2. THE REFUSALS, each on a clean copy and each leaving it clean: no gate at all; nothing kept for the
 *      commit and the last gate another commit's, or red, or without the guard; a kept stamp of another commit,
 *      not green, or without the guard; a green run kept and a LATER recorded run of the commit red; a
 *      recording missing; a recording whose bytes are not the ones the stamp names.
 *   2b. THE WINDOW between the gate and the activation (tools/bodies/lib/gateWindow.mjs; the lead's allow-list):
 *      HEAD of the copy is moved onto MADE-UP commits after the gate's commit (plumbing in an index of their
 *      own: no file of the copy changes) and `activate.mjs --check-gate` is held to its verdict: the gate's
 *      own commit; one docs/ commit since; two commits in every allowed tree; one file of src/sim among
 *      allowed ones (refused); a server file moved into src/sim (refused); a merge that touches docs/ only
 *      (refused); allowed commits and a later RED recorded gate on one of them (refused).
 *   3. THE ACTIVATION ITSELF, the copy's own `tools/bodies/activate.mjs` with no option, as it will be run on
 *      the repository, STANDING ON AN ANCESTOR'S RUN (HEAD of the copy: the made-up docs/ commit; the kept
 *      green run: the gate's commit's; the last stamp: another builder's later run WITHOUT the guard, which is
 *      no gate of the activation and takes nothing away): the ancestor, the commit since and its path printed,
 *      the guard's two files carried, the library copied, the credits merged, the checks, findStartTime, the
 *      mission's flight against the golden.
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

// The green run it stands on: the one kept for --sha=<commit>, else the newest kept (gate/green/<sha>/).
const GREEN_DIR = path.join(GATE_DIR, 'green');
const keptRuns = (fs.existsSync(GREEN_DIR) ? fs.readdirSync(GREEN_DIR) : [])
  .filter((d) => fs.existsSync(path.join(GREEN_DIR, d, 'stamp.json')))
  .map((d) => JSON.parse(fs.readFileSync(path.join(GREEN_DIR, d, 'stamp.json'), 'utf8')))
  .sort((a, b) => (a.at < b.at ? 1 : -1));
const named = args.find((a) => a.startsWith('--sha='))?.slice('--sha='.length);
const stamp = named ? keptRuns.find((s) => s.sha.startsWith(named)) : keptRuns[0];
if (!stamp) throw new Error(`no green gate that recorded the guard is kept${named ? ` for ${named}` : ''} (${relRepo(GREEN_DIR)}): node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard`);
if (stamp.green !== true || stamp.guardRecorded !== true || !stamp.guardFiles) throw new Error(`the kept run of ${String(stamp.sha).slice(0, 8)} does not say green with the guard recorded`);
const sha = stamp.sha;
const keptDir = path.join(GREEN_DIR, sha);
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

  const activate = (label, options = []) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [path.join(tree, 'tools', 'bodies', 'activate.mjs'), ...options], { cwd: tree, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    fs.writeFileSync(path.join(logs, `${label}.log`), out);
    return { code: r.status ?? 1, out, seconds: (Date.now() - t0) / 1000 };
  };
  const copyGate = path.join(tree, 'out', 'scratch', 'bodies-activation', 'gate');
  /**
   * The gate's directory of the copy: `last` is gate/stamp.json (the last run's, whoever made it; null: none),
   * `kept` the run kept for the gate's commit (gate/green/<sha>/: its stamp and which recordings lie beside it,
   * `spoil` naming one whose bytes are not the gate's; null: none kept), `reds` the red runs kept by their
   * commit (gate/red/<sha>.json).
   */
  const layGate = ({ last = null, kept = null, reds = [] }) => {
    fs.rmSync(copyGate, { recursive: true, force: true });
    fs.mkdirSync(copyGate, { recursive: true });
    if (last !== null) fs.writeFileSync(path.join(copyGate, 'stamp.json'), `${JSON.stringify(last, null, 1)}\n`);
    for (const r of reds) {
      fs.mkdirSync(path.join(copyGate, 'red'), { recursive: true });
      fs.writeFileSync(path.join(copyGate, 'red', `${r.sha}.json`), `${JSON.stringify(r, null, 1)}\n`);
    }
    if (kept === null) return;
    const dir = path.join(copyGate, 'green', sha);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'stamp.json'), `${JSON.stringify(kept.stamp, null, 1)}\n`);
    for (const f of kept.files ?? GUARD) {
      fs.copyFileSync(path.join(keptDir, path.basename(f)), path.join(dir, path.basename(f)));
      if (f === kept.spoil) fs.appendFileSync(path.join(dir, path.basename(f)), '\n');
    }
  };
  const later = new Date(Date.parse(stamp.at) + 60_000).toISOString();
  const red = { ...stamp, green: false, failed: 1, unexpected: 1 };
  const unrecorded = { ...stamp, guardRecorded: false, guardFiles: null };

  // 2. the refusals
  const refusals = [
    ['no gate was ever run', {}, /REFUSED: no gate was run/],
    ['nothing kept, and the last gate was of another commit', { last: { ...stamp, sha: '0'.repeat(40) } }, /REFUSED: no green gate of HEAD's commit [0-9a-f]{8} or of an ancestor of it is kept \(the last gate was of commit 00000000\)/],
    ['nothing kept, and the last gate of this commit was not green', { last: red }, /REFUSED: the gate on [0-9a-f]{8} was not green/],
    ['nothing kept, and the last gate of this commit was green without the guard recorded', { last: unrecorded }, /REFUSED: the green gate did not record the terrain guard/],
    ['a kept stamp of another commit under this commit\'s name', { kept: { stamp: { ...stamp, sha: '0'.repeat(40) } } }, /REFUSED: the gate kept under .* is of commit 00000000, not of HEAD/],
    ['a kept stamp that does not say green', { kept: { stamp: red } }, /REFUSED: the gate on [0-9a-f]{8} was not green/],
    ['a kept stamp without the guard recorded', { kept: { stamp: unrecorded } }, /REFUSED: the green gate did not record the terrain guard/],
    ['a green run kept, and a LATER run of this commit with the guard recorded that was red', { last: { ...red, at: later }, kept: { stamp } }, /REFUSED: a later gate on [0-9a-f]{8} .* was not green/],
    ['a recording missing beside the kept stamp', { kept: { stamp, files: [GUARD[0]] } }, /REFUSED: .*terrain-guard\.tiles\.json is missing/],
    ['a recording whose bytes are not the ones the stamp names', { kept: { stamp, spoil: GUARD[0] } }, /REFUSED: .*terrain-guard\.heights\.json is not the recording of the green gate/],
  ];
  for (const [i, [name, gateOf, message]] of refusals.entries()) {
    layGate(gateOf);
    const r = activate(`refusal-${i + 1}`);
    // the error as it was thrown (node prints the throwing source line above it: that line is not the message)
    const line = r.out.split('\n').find((l) => l.startsWith('Error: REFUSED')) ?? '(no "Error: REFUSED" line)';
    const left = status();
    hold(r.code !== 0 && message.test(line) && left.length === 0, `refused, ${name}: exit ${r.code}, "${line.trim().slice(0, 170)}"${left.length ? `; ${left.length} FILE(S) CHANGED BY A REFUSED RUN: ${left.map((s) => s.file).join(', ')}` : '; nothing changed'}`);
  }

  // 2b. THE WINDOW (tools/bodies/lib/gateWindow.mjs): HEAD of the copy is moved onto made-up commits after the
  // gate's commit and `activate.mjs --check-gate` says what the activation would say (it changes nothing). The
  // commits are made with plumbing in an index of their own: the copy's files and its index are not touched,
  // and nothing is written to the real repository (new objects go to the copy's own store).
  const ident = { GIT_AUTHOR_NAME: 'dry-activation', GIT_AUTHOR_EMAIL: 'dry-activation@invalid', GIT_COMMITTER_NAME: 'dry-activation', GIT_COMMITTER_EMAIL: 'dry-activation@invalid' };
  const madeUpIndex = path.join(runDir, 'made-up.index');
  const plumb = (argv, input) => {
    const r = spawnSync('git', argv, { cwd: tree, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, input, env: { ...process.env, ...ident, GIT_OPTIONAL_LOCKS: '0', GIT_INDEX_FILE: madeUpIndex } });
    if (r.status !== 0) throw new Error(`git ${argv.join(' ')} (a made-up commit in the copy): ${(r.stderr || r.stdout || '').trim()}`);
    return r.stdout.trim();
  };
  /** A commit on `parent` whose tree is the parent's with `edits` applied: `{ path, content }`, `{ path, blobOf }` (the blob of another path), `{ remove }`. */
  const madeUp = (parent, subject, edits, otherParents = []) => {
    fs.rmSync(madeUpIndex, { force: true });
    plumb(['read-tree', parent]);
    for (const e of edits) {
      if (e.remove !== undefined) plumb(['update-index', '--force-remove', e.remove]);
      else plumb(['update-index', '--add', '--cacheinfo', `100644,${e.blobOf !== undefined ? plumb(['rev-parse', `${parent}:${e.blobOf}`]) : plumb(['hash-object', '-w', '--stdin'], e.content)},${e.path}`]);
    }
    return plumb(['commit-tree', plumb(['write-tree']), '-p', parent, ...otherParents.flatMap((p) => ['-p', p]), '-m', subject]);
  };
  const setHead = (commit) => git(['update-ref', '--no-deref', 'HEAD', commit]);
  const probe = 'docs/dry-activation-probe.md';
  const probeText = 'A file of the dry activation (tools/bodies/dry-activation.mjs): a made-up commit after the gate\'s commit.\n';
  const serverFile = git(['ls-tree', '-r', '--name-only', sha, '--', 'server']).split('\n').filter((l) => l.trim() !== '')[0];
  if (!serverFile) throw new Error('the gate\'s commit tracks no file under server/: the rename case cannot be made');
  const c1 = madeUp(sha, 'made-up: a hand-off (docs/ only)', [{ path: probe, content: probeText }]);
  const c2 = madeUp(c1, 'made-up: the server and the client in their own trees', ['server/', 'src/net/', 'src/client/', 'deploy/', 'labs/net/', 'tests/net/', 'tests/unit/server/', 'tests/unit/client/', 'tests/unit/net/'].map((d) => ({ path: `${d}dry-activation-probe.txt`, content: `${d}\n` })));
  const cForbidden = madeUp(c2, 'made-up: one file of the simulation among allowed ones', [{ path: 'docs/dry-activation-probe-2.md', content: 'x\n' }, { path: 'src/sim/dry-activation-probe.ts', content: 'export {};\n' }]);
  const cRename = madeUp(c1, 'made-up: a file of the server moved into the simulation', [{ remove: serverFile }, { path: `src/sim/${path.posix.basename(serverFile)}`, blobOf: serverFile }]);
  const cMerge = madeUp(c1, 'made-up: a merge that touches docs/ only', [{ path: 'docs/dry-activation-probe-3.md', content: 'x\n' }], [git(['rev-parse', `${sha}~1`]).trim()]);
  const ancestorLine = /^THE ACTIVATION STANDS ON THE GREEN GATE OF AN ANCESTOR OF HEAD, NOT OF HEAD'S OWN COMMIT: the gate on [0-9a-f]{8} was green/;
  const windowCases = [
    ['HEAD is the gate\'s own commit', sha, { kept: { stamp } }, true, (out) => /^the gate on [0-9a-f]{8} was green/m.test(out) && !/ANCESTOR/.test(out)],
    ['one commit since, docs/ only', c1, { kept: { stamp } }, true, (out) => out.split('\n').some((l) => ancestorLine.test(l)) && out.includes(`${c1.slice(0, 8)} "made-up: a hand-off (docs/ only)": ${probe}`) && /is 1 commit\(s\) after/.test(out)],
    ['two commits since, in every allowed tree', c2, { kept: { stamp } }, true, (out) => out.split('\n').some((l) => ancestorLine.test(l)) && /is 2 commit\(s\) after/.test(out) && out.includes('tests/unit/net/dry-activation-probe.txt') && out.includes('src/client/dry-activation-probe.txt')],
    ['three commits since, ONE of them touching src/sim', cForbidden, { kept: { stamp } }, false, (out) => /^Error: REFUSED: no green gate of HEAD's commit [0-9a-f]{8} is kept, and the nearest kept green gate, of [0-9a-f]{8}, is 3 commit\(s\) before HEAD of which 1 may not lie between a gate and the activation/m.test(out) && out.includes('<- NOT ALLOWED: src/sim/dry-activation-probe.ts')],
    ['a rename across the line (a server file moved into src/sim)', cRename, { kept: { stamp } }, false, (out) => /of which 1 may not lie between a gate and the activation/.test(out) && out.includes(`<- NOT ALLOWED: src/sim/${path.posix.basename(serverFile)}`)],
    ['a merge since, touching docs/ only', cMerge, { kept: { stamp } }, false, (out) => /of which 1 may not lie between a gate and the activation/.test(out) && out.includes('A MERGE   <- NOT ALLOWED')],
    ['allowed commits since, and a LATER red gate with the guard recorded on one of them (kept under gate/red/)', c2, { kept: { stamp }, reds: [{ ...red, sha: c1, at: later }], last: { ...stamp, sha: '0'.repeat(40), at: later } }, false, (out) => new RegExp(`^Error: REFUSED: a later gate on ${c1.slice(0, 8)} .* was not green`, 'm').test(out)],
  ];
  for (const [i, [name, commit, gateOf, accepted, says]] of windowCases.entries()) {
    setHead(commit);
    layGate(gateOf);
    const r = activate(`window-${i + 1}`, ['--check-gate']);
    const verdict = r.out.split('\n').find((l) => l.startsWith('Error: REFUSED') || l.startsWith('--check-gate:') ) ?? '(no verdict line)';
    hold((r.code === 0) === accepted && says(r.out), `the window, ${name}: ${accepted ? 'ACCEPTED' : 'REFUSED'} as it must be (exit ${r.code}); "${verdict.trim().slice(0, 200)}"`);
  }
  setHead(sha);
  hold(status().length === 0, 'after the window\'s cases the copy is at the gate\'s commit again and clean (--check-gate and the made-up commits changed no file)');

  // 3. the activation itself, STANDING ON AN ANCESTOR'S RUN: HEAD of the copy is the made-up docs/ commit (its
  // one file written into the copy, the index read from it), the kept green run is the gate's commit's, and
  // gate/stamp.json is ANOTHER builder's later run of the gate's commit without the guard recorded (red on the
  // guard's "never recorded" lines, as such a run is): no gate of the activation, it takes nothing away
  fs.writeFileSync(path.join(tree, probe), probeText);
  setHead(c1);
  git(['read-tree', c1]);
  spawnSync('git', ['update-index', '-q', '--refresh'], { cwd: tree, windowsHide: true });
  hold(git(['rev-parse', 'HEAD']).trim() === c1 && status().length === 0, `HEAD of the copy is ${c1.slice(0, 8)}, one docs/ commit after the gate's ${sha.slice(0, 8)}, and its status is clean`);
  layGate({ last: { ...red, guardRecorded: false, guardFiles: null, failed: 2, unexpected: 2, at: later }, kept: { stamp } });
  const a = activate('activation');
  const lineOf = (re) => a.out.split('\n').map((l) => l.trim()).find((l) => re.test(l)) ?? null;
  const seen = {
    accepted: lineOf(ancestorLine),
    since: lineOf(new RegExp(`^${c1.slice(0, 8)} "made-up: a hand-off \\(docs/ only\\)": ${probe.replace(/[.]/g, '\\.')}$`)),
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
  hold(a.code === 0 && Object.values(seen).every((v) => v !== null) && /REPRODUCED/.test(seen.startTime ?? ''), `the activation in the copy: exit ${a.code} in ${a.seconds.toFixed(0)} s; the ancestor's green stamp accepted and said so with the commit since and its path, the guard's files carried, the library copied, the credits merged, the start time reproduced, the golden flight`);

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
  const carriedSame = GUARD.map((f) => Buffer.compare(fs.readFileSync(path.join(tree, f)), fs.readFileSync(path.join(keptDir, path.basename(f)))) === 0);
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
say(failures.length ? `FAILED: ${failures.length} step(s) did not hold` : `THE ACTIVATION IS PROVEN END TO END ON A SCRATCH REPOSITORY OF ${sha.slice(0, 8)} (${result.seconds} s): the ten refusals, the window's seven cases, the green stamp of an ancestor accepted, the guard's files carried, the commit's file list, the guard green, the golden flight`);
say(`the result: ${relRepo(path.join(DRY_DIR, 'last.json'))}; the logs: ${relRepo(logs)}/`);
process.exit(failures.length ? 1 : 0);
