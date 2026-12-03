#!/usr/bin/env node
/**
 * THE HEADLESS GATE OF THE ACTIVATION (package bodies-activation; the lead's word of 2026-12-02 after the
 * activation of d56ca40f had to be taken back at 8cf3a12e: it was proven by the mission's flight alone, and the
 * presentation, the fakes and 36 tests of other suites were broken by it).
 *
 * The activation is applied to a SCRATCH COPY OF HEAD, never to the working tree, and THE WHOLE HEADLESS GATE is
 * run there:
 *
 *   1. the export: the files of the commit HEAD names, under out/scratch/bodies-activation/gate/<id>/tree,
 *      through an index file of this run's own (the repository's index, its refs and its working tree are not
 *      touched), with node_modules and data/tiles linked in (unlinked first when the copy is removed);
 *   2. the activation IN THE COPY, by the copy's own tools/bodies/activate.mjs: the staged library into its
 *      data/defs, the checks, findStartTime, and the mission's flight against the golden;
 *   3. with --record-guard (the lead's word, hand-off section "The terrain guard"): the lead's recorder of the
 *      terrain guard in the copy (--new-bodies; --tiles-additions for its audit of the recorded tile sets;
 *      --new-tilesets), and a report of what it wrote, held against the recording to the byte (nothing is
 *      carried into the working tree here: the activation carries the two files of a green gate);
 *   4. the suites, in the copy, as ONE vitest run: the session's gate command of docs/handoff/session-switch.md
 *      2c (the transfer flights, src/session, src/sim, the session's, the island's, the fakes', the fleet's,
 *      the flight UI's and the pilot's suites, the boundary test), the presentation's headless suites,
 *      tests/universe (since the activation: the lead's word), tests/unit/sim-orbits, tests/unit/terrain-core,
 *      src/terrain, tests/unit/solar-system, tests/unit/reachability (the list is `SUITES` below);
 *   5. a table per file, the failures against tools/bodies/gate-expected.json (the failures that are known and
 *      whose cure is somebody's open work: each with its owner and its reason), the terrain guard's lines apart.
 *
 * EXIT CODE 0 only when the activation in the copy passed and every failure is one the list names. GREEN is
 * stricter: no failure at all. The run writes out/scratch/bodies-activation/gate/stamp.json with the commit and
 * whether it was green (the LAST run's, whoever made it), and a green run that recorded the guard is kept by
 * its commit under gate/green/<sha>/. THE ACTIVATION ITSELF (tools/bodies/activate.mjs on the repository)
 * REFUSES TO RUN unless such a kept run exists for the commit HEAD names, or for an ancestor from which every
 * commit since touches only the server's and the client's own trees and docs/ (tools/bodies/lib/gateWindow.mjs),
 * and no later run with the guard recorded, of that commit or of one since, was red (kept under gate/red/).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs [--keep] [--record-guard] [--no-activation]
 *
 *   --keep            keep the copy (it holds links: remove it with this tool's --remove <dir>, never by hand)
 *   --remove <dir>    remove a kept copy: its links first, as links, then the tree
 *   --no-activation   the same gate on the copy as it is (the library HEAD has): what the suites say today
 *   --record-guard    step 3 (it reads every file of every tile set: run it under --class=bake)
 *   --report          the last run's failures against the list as it is now (no test is run)
 *
 * About fifteen minutes of the machine's CPU slot (the flight, then some 90 test files with the transfer flights).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportCommit, linksUnder, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GATE_DIR = path.join(repo, 'out', 'scratch', 'bodies-activation', 'gate');
/** The stamp of the last gate run with the activation applied (tools/bodies/activate.mjs reads the same path). */
const STAMP_FILE = path.join(GATE_DIR, 'stamp.json');
/** The green runs that recorded the guard, kept by their commit (<sha>/stamp.json and the two recordings): what the activation takes. */
const GREEN_DIR = path.join(GATE_DIR, 'green');
/** The red runs of the activation's gate (the guard recorded), by their commit (<sha>.json: the stamp). */
const RED_DIR = path.join(GATE_DIR, 'red');
/** The terrain guard's two recordings as the recorder wrote them in the copy (the activation's commit carries them). */
const GUARD_RECORDINGS = ['terrain-guard.heights.json', 'terrain-guard.tiles.json'];
const EXPECTED_FILE = path.join(repo, 'tools', 'bodies', 'gate-expected.json');
/**
 * What the copy needs that git does not track, read through links: the packages, the baked tiles, and the baked
 * sky (tests/unit/sky/skyData.test.ts reads data/sky/manifest.json: without the link that file does not load,
 * which the third run of 2026-12-03 showed as a failure that was the copy's, not the library's).
 */
const LINKED = ['node_modules', 'data/tiles', 'data/sky'];
/** The suites of the gate (the module comment), as vitest takes them. */
const SUITES = [
  'tests/unit/solar-system',
  'src/session',
  'src/sim',
  'src/terrain',
  'tests/unit/session',
  'tests/unit/sim-island',
  'tests/unit/fakes',
  'tests/unit/fleet',
  'tests/unit/flight-ui',
  // the presentation's headless suites (docs/handoff/home-by-role.md: where the frame's bodies, the map's lines
  // and the sky's maps are held on both libraries)
  'tests/unit/map-view',
  'tests/unit/render-core',
  'tests/unit/sky',
  'tests/unit/atmosphere',
  'src/map',
  'src/ui',
  'tests/unit/pilot',
  // the universe's rule, fuzz and adversarial suites (the lead's word of 2026-12-03, after the activation of
  // a08688f8: the directory was in neither this list nor the presentation's sweep, its rig took the root of
  // the body tree for the home body, and on the live 32 bodies 161 of its tests flew about the Sun and the
  // island fuzzer never ended: a data step is held to this directory from now on)
  'tests/universe',
  'tests/unit/sim-orbits',
  'tests/unit/terrain-core',
  'tests/unit/reachability',
  'tools/dev/boundaries.test.ts',
];
/** The lead's guard of the baked tiles: its lines are reported apart (new tile sets are recorded by the lead's recorder). */
const TERRAIN_GUARD = 'tests/unit/terrain-core/terrain-guard.test.ts';
const GUARD_RECORDER = 'tests/unit/terrain-core/terrain-guard.record.ts';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const slashes = (p) => p.split(path.sep).join('/');
const git = (argv, env = {}) => {
  const r = spawnSync('git', argv, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...env } });
  if (r.status !== 0) throw new Error(`git ${argv.join(' ')}: ${(r.stderr || r.stdout || '').trim()}`);
  return r.stdout;
};

/** Remove a copy: its links as links, then the tree (tools/bodies/lib/layout.mjs refuses a tree that still holds one). */
function removeCopy(runDir) {
  const tree = path.join(runDir, 'tree');
  removeLayout(runDir, linksUnder(fs.existsSync(tree) ? tree : runDir));
}

if (flag('--remove')) {
  const dir = path.resolve(args[args.indexOf('--remove') + 1] ?? '');
  if (!slashes(dir).startsWith(`${slashes(GATE_DIR)}/`)) throw new Error(`--remove takes a copy under ${slashes(path.relative(repo, GATE_DIR))}`);
  removeCopy(dir);
  console.log(`removed ${slashes(path.relative(repo, dir))}`);
  process.exit(0);
}

/** The list of known failures (tools/bodies/gate-expected.json: groups by file), one entry a test. */
function readExpected() {
  if (!fs.existsSync(EXPECTED_FILE)) return [];
  return JSON.parse(fs.readFileSync(EXPECTED_FILE, 'utf8')).groups.flatMap((g) => g.tests.map((test) => ({ file: g.file, test, owner: g.owner, why: g.why })));
}

if (flag('--report')) {
  // The last run's failures against the list as it is now: no test is run, no stamp is written.
  const last = JSON.parse(fs.readFileSync(path.join(GATE_DIR, 'last', 'gate.json'), 'utf8'));
  const expected = readExpected();
  const k = (f) => `${f.file} > ${f.test}`;
  const want = new Set(expected.map(k));
  const got = new Set(last.failures.map(k));
  const unexpected = last.failures.filter((f) => !want.has(k(f)));
  const cured = expected.filter((e) => !got.has(k(e)));
  console.log(`[gate] the last run: commit ${last.sha}, ${last.at}, activation ${last.activation ? (last.green ? 'applied, GREEN' : 'applied') : 'not applied'}: ${last.files.length} files, ${last.failures.length} failed`);
  console.log(`[gate] against tools/bodies/gate-expected.json (${expected.length} listed): ${last.failures.length - unexpected.length} failed as listed, ${unexpected.length} NOT LISTED, ${cured.length} listed and not failing`);
  for (const f of unexpected) console.log(`[gate]   NOT LISTED: ${k(f)}`);
  for (const f of cured) console.log(`[gate]   listed and not failing: ${k(f)}`);
  process.exit(unexpected.length ? 1 : 0);
}

const sha = git(['rev-parse', 'HEAD']).trim();
const subject = git(['log', '-1', '--format=%s', sha]).trim();
const uncommitted = git(['status', '--porcelain', '--untracked-files=no']).split('\n').filter((l) => l.trim() !== '');
const applyActivation = !flag('--no-activation');
const runDir = path.join(GATE_DIR, `${sha.slice(0, 8)}-${process.pid}`);
const tree = path.join(runDir, 'tree');
const started = Date.now();
console.log(`[gate] THE HEADLESS GATE ${applyActivation ? 'OF THE ACTIVATION' : 'OF THE LIBRARY AS IT IS (--no-activation)'}: commit ${sha} "${subject.slice(0, 100)}"`);
console.log(`[gate] the copy: ${slashes(path.relative(repo, tree))} (an export of that commit; linked, not copied: ${LINKED.join(', ')})`);
console.log(
  uncommitted.length
    ? `[gate] NOT IN THE GATE (uncommitted): ${uncommitted.length} tracked file(s) of the working tree differ from the commit; the gate is of the commit:\n${uncommitted.slice(0, 40).map((l) => `[gate]   ${l}`).join('\n')}`
    : '[gate] the working tree has no uncommitted change in a tracked file',
);

fs.mkdirSync(runDir, { recursive: true });
let code = 1;
try {
  // 1. the export, through an index of this run's own
  exportCommit(repo, sha, runDir, LINKED);
  const run = (label, argv, env = {}) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, argv, { cwd: tree, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, env: { ...process.env, ...env } });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    fs.writeFileSync(path.join(runDir, `${label}.log`), out);
    return { code: r.status ?? 1, out, seconds: (Date.now() - t0) / 1000 };
  };

  // 2. the activation in the copy
  let activation = null;
  if (applyActivation) {
    const a = run('activation', [path.join(tree, 'tools', 'bodies', 'activate.mjs')]);
    const line = (start) => a.out.split('\n').find((l) => l.trim().startsWith(start))?.trim() ?? null;
    activation = { ok: a.code === 0, files: line('files:'), library: line('library:'), verdict: line('THE GOLDEN FLIGHT') ?? line('FAILED') ?? line('THE MISSION') };
    console.log(`\n[gate] the activation in the copy (${a.seconds.toFixed(0)} s): ${activation.ok ? 'PASSED' : 'FAILED'}`);
    for (const l of [activation.files, activation.library, activation.verdict]) if (l) console.log(`[gate]   ${l}`);
    if (!activation.ok) console.log(a.out.trim().split('\n').slice(-25).join('\n'));
  }

  // 3. the terrain guard's recorder, in the copy
  if (flag('--record-guard')) {
    // The lead's recorder (its header; the lead's word after 3ab5348b and 07f9d261): THE FIRST RECORDING OF WHAT
    // THE LIBRARY GAINS, AND NOTHING ELSE. --new-bodies: the heights of the baked terrain bodies that have no
    // entry (every recorded body's entry untouched). --tiles-additions BEFORE the tiles' first recording, for
    // its audit alone: it reads every recorded tile set and holds its directories byte for byte
    // (out/terrain-guard/additions.json); it refuses the sets it has no recording of and writes nothing, which
    // is its expected and ONLY complaint here. --new-tilesets: a first recording of the tile sets that have
    // none, APPENDED (the recorded sets keep their summary and their place in the file). --tiles is never
    // used: it rewrites the file in the library's order. What the recorder wrote is then held against the
    // recording once more, to the byte of the text. Nothing leaves the copy.
    const GUARD_FILES = { heights: ['tests/unit/terrain-core/terrain-guard.heights.json', 'bodies'], tiles: ['tests/unit/terrain-core/terrain-guard.tiles.json', 'tilesets'] };
    const recordedText = Object.fromEntries(Object.entries(GUARD_FILES).map(([k, [file]]) => [k, fs.readFileSync(path.join(tree, file), 'utf8')]));
    const recorded = Object.fromEntries(Object.entries(GUARD_FILES).map(([k, [, member]]) => [k, JSON.parse(recordedText[k])[member]]));
    const tsxCli = path.join(repo, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const report = { steps: [], files: {}, audit: null };
    const record = (mode) => {
      const r = run(`record-guard${mode}`, [tsxCli, path.join(tree, GUARD_RECORDER), mode]);
      report.steps.push({ mode, code: r.code, seconds: Math.round(r.seconds) });
      console.log(`\n[gate] the terrain guard's recorder in the copy, ${mode} (${r.seconds.toFixed(0)} s): exit ${r.code}`);
      console.log(r.out.trim().split('\n').slice(-6).map((l) => `[gate]   ${l.slice(0, 400)}`).join('\n'));
      return r;
    };
    const textOf = (k) => fs.readFileSync(path.join(tree, GUARD_FILES[k][0]), 'utf8');
    if (record('--new-bodies').code !== 0) throw new Error("the terrain guard's --new-bodies failed in the copy: nothing is taken");
    // The audit of the recorded tile sets, directory by directory, BEFORE anything of the tiles is recorded.
    const additions = record('--tiles-additions');
    const auditFile = path.join(tree, 'out', 'terrain-guard', 'additions.json');
    const audit = fs.existsSync(auditFile) ? JSON.parse(fs.readFileSync(auditFile, 'utf8')) : null;
    if (audit) {
      fs.copyFileSync(auditFile, path.join(runDir, 'terrain-guard.additions.json'));
      report.audit = { violations: audit.violations, tilesets: Object.fromEntries(Object.entries(audit.tilesets).map(([id, t]) => [id, { recorded: t.recorded, unchanged: t.unchanged, changed: t.changed.length, added: t.added.length, violations: t.violations.length }])) };
      for (const [id, t] of Object.entries(report.audit.tilesets)) console.log(`[gate]   the audit, ${id}: ${t.recorded} directories recorded, ${t.unchanged} byte-identical, ${t.changed} changed, ${t.added} added, ${t.violations} violations`);
    }
    // In a copy that gains tile sets the additions mode must refuse (exit 1), for the never-recorded sets and
    // for nothing else, with every recorded directory byte-identical, none added, and the tiles file as it was.
    const never = (audit?.violations ?? []).filter((v) => /never recorded/.test(v));
    const recordedWhole = audit !== null && Object.keys(recorded.tiles).every((id) => audit.tilesets[id] !== undefined) && Object.values(report.audit.tilesets).every((t) => t.unchanged === t.recorded && t.changed === 0 && t.added === 0 && t.violations === 0);
    if (additions.code === 0) throw new Error('--tiles-additions found no tile set without a recording and wrote the tiles file: --record-guard is for a copy whose library gains tile sets; nothing is taken');
    if (audit === null || never.length === 0 || never.length !== audit.violations.length || !recordedWhole) throw new Error(`the terrain guard's --tiles-additions failed and not only for tile sets that were never recorded: nothing is taken (${(audit?.violations ?? []).slice(0, 5).join('; ')})`);
    if (textOf('tiles') !== recordedText.tiles) throw new Error('--tiles-additions refused and the tiles file is not the recording any more: nothing is taken');
    report.neverRecordedTilesets = never.length;
    console.log(`[gate]   --tiles-additions REFUSES ${never.length} tile set(s) that were never recorded (its only violations), wrote nothing, and its audit shows every recorded directory byte-identical, none added: their first recording is --new-tilesets`);
    if (record('--new-tilesets').code !== 0) throw new Error("the terrain guard's --new-tilesets failed in the copy: nothing is taken");
    for (const [k, [file, member]] of Object.entries(GUARD_FILES)) {
      const nowText = textOf(k);
      const now = JSON.parse(nowText)[member];
      const kept = Object.keys(recorded[k]).filter((id) => JSON.stringify(now[id]) === JSON.stringify(recorded[k][id]));
      const moved = Object.keys(recorded[k]).filter((id) => !kept.includes(id));
      const added = Object.keys(now).filter((id) => !(id in recorded[k]));
      // the recorded entries keep their place: the file's keys begin with the recording's, in its order
      const placeKept = Object.keys(recorded[k]).every((id, i) => Object.keys(now)[i] === id);
      const lines = (text) => text.split('\n').length - 1;
      report.files[file] = { recordedBefore: Object.keys(recorded[k]), unchangedToTheByte: kept, CHANGED: moved, placeKept, added, linesBefore: lines(recordedText[k]), linesAfter: lines(nowText), bytesBefore: Buffer.byteLength(recordedText[k]), bytesAfter: Buffer.byteLength(nowText) };
      console.log(`[gate]   ${file}: recorded before ${Object.keys(recorded[k]).join(', ')}; unchanged to the byte: ${kept.join(', ') || 'NONE'}; CHANGED: ${moved.join(', ') || 'none'}; added: ${added.length} (${added.join(', ')}); ${report.files[file].linesBefore} lines and ${report.files[file].bytesBefore} bytes before, ${report.files[file].linesAfter} and ${report.files[file].bytesAfter} after`);
      if (moved.length || !placeKept) throw new Error(`${file}: the recorder changed the recorded ${moved.join(', ') || 'entries\' place'}: nothing is taken`);
      if (added.length === 0) throw new Error(`${file}: the recorder added nothing: nothing is taken`);
      let textKept;
      if (k === 'heights') {
        // THE TEXT, the heights (one member a line): every line of the recording before the last recorded
        // body's closing brace is the new file's line of the same number; that brace gains its comma.
        const a = recordedText[k].split('\n');
        const b = nowText.split('\n');
        let same = 0;
        while (same < a.length && same < b.length && a[same] === b[same]) same++;
        // the recording ends: the last body's brace, the brace of `bodies`, the file's brace, the final newline
        textKept = same === a.length - 4 && b[same] === `${a[same]},`;
        report.files[file].firstLinesEqualToTheRecording = same;
        report.files[file].firstDifferingLine = { number: same + 1, recording: a[same]?.slice(0, 60) ?? null, now: (b[same] ?? '').slice(0, 60) };
        console.log(`[gate]   ${path.basename(file)}: its first ${same} lines are the recording's first ${same} of ${a.length - 1} to the byte; line ${same + 1} was "${(a[same] ?? '').slice(0, 40)}" and is "${(b[same] ?? '').slice(0, 40)}": ${textKept ? 'THE RECORDING IS KEPT but for the last recorded body\'s closing brace, which gains its comma' : 'NOT the recording with entries appended'}`);
      } else {
        // THE TEXT, the tiles (one line): the recording without its two closing braces and its newline is a
        // prefix of the new file, which goes on with a comma and the first new tile set.
        const stem = recordedText[k].endsWith('}}\n') ? recordedText[k].slice(0, -3) : null;
        textKept = stem !== null && nowText.startsWith(`${stem},"${added[0]}":`) && nowText.endsWith('}}\n');
        report.files[file].recordingIsAPrefix = textKept;
        report.files[file].prefixBytes = stem === null ? 0 : Buffer.byteLength(stem);
        console.log(`[gate]   ${path.basename(file)}: ${textKept ? `THE RECORDING IS A PREFIX of the new file but for its closing braces: ${report.files[file].prefixBytes} of its ${report.files[file].bytesBefore} bytes, then ',"${added[0]}":'` : 'the recording is NOT a prefix of the new file'}`);
      }
      report.files[file].recordingKeptToTheByte = textKept;
      if (!textKept) throw new Error(`${file}: what the recorder wrote is not the recording's text with the new entries appended: nothing is taken`);
      // the files of the activation's commit, as the recorder wrote them (the suites below run on them)
      fs.copyFileSync(path.join(tree, file), path.join(runDir, path.basename(file)));
    }
    fs.writeFileSync(path.join(runDir, 'record-guard.changed.json'), `${JSON.stringify(report, null, 1)}\n`);
  }

  // 4. the suites, one vitest run in the copy
  const report = path.join(runDir, 'vitest.json');
  const v = run('vitest', [path.join(repo, 'node_modules', 'vitest', 'vitest.mjs'), 'run', ...SUITES, '--reporter=default', '--reporter=json', `--outputFile.json=${report}`], { SOLAR_SYSTEM_FLIGHTS: '1' });
  if (!fs.existsSync(report)) throw new Error(`the suites wrote no report (exit ${v.code}); the log is ${slashes(path.relative(repo, path.join(runDir, 'vitest.log')))}:\n${v.out.trim().split('\n').slice(-30).join('\n')}`);
  const json = JSON.parse(fs.readFileSync(report, 'utf8'));
  const realTree = slashes(fs.realpathSync(tree)).toLowerCase();
  const relOf = (file) => {
    const f = slashes(file);
    const at = f.toLowerCase().indexOf(realTree);
    return at >= 0 ? f.slice(at + realTree.length + 1) : f;
  };
  const files = json.testResults.map((t) => {
    const tests = t.assertionResults ?? [];
    const failed = tests.filter((a) => a.status === 'failed').map((a) => a.fullName.trim());
    // a file that did not load has no test to name
    if (t.status === 'failed' && failed.length === 0) failed.push('(the file did not load)');
    return { file: relOf(t.name), passed: tests.filter((a) => a.status === 'passed').length, skipped: tests.filter((a) => a.status !== 'passed' && a.status !== 'failed').length, failed };
  }).sort((a, b) => (a.file < b.file ? -1 : 1));

  // 5. the table, and the failures against the list
  const expected = readExpected();
  const key = (file, test) => `${file} > ${test}`;
  const expectedKeys = new Map(expected.map((e) => [key(e.file, e.test), e]));
  const failures = files.flatMap((f) => f.failed.map((test) => ({ file: f.file, test })));
  const unexpected = failures.filter((f) => !expectedKeys.has(key(f.file, f.test)));
  const listed = failures.filter((f) => expectedKeys.has(key(f.file, f.test)));
  const cured = applyActivation ? expected.filter((e) => !failures.some((f) => key(f.file, f.test) === key(e.file, e.test))) : [];
  console.log(`\n[gate] the suites (${v.seconds.toFixed(0)} s): ${files.length} files, ${files.reduce((n, f) => n + f.passed, 0)} passed, ${failures.length} failed, ${files.reduce((n, f) => n + f.skipped, 0)} skipped`);
  console.log('\n| File | Passed | Failed | Skipped |');
  console.log('|---|---|---|---|');
  for (const f of files) console.log(`| ${f.file} | ${f.passed} | ${f.failed.length ? `**${f.failed.length}**` : 0} | ${f.skipped} |`);
  const show = (title, list, why) => {
    if (list.length === 0) return;
    console.log(`\n[gate] ${title}: ${list.length}`);
    for (const f of list) console.log(`[gate]   ${f.file} > ${f.test}${why ? ` [${expectedKeys.get(key(f.file, f.test))?.owner ?? ''}: ${expectedKeys.get(key(f.file, f.test))?.why ?? ''}]` : ''}`);
  };
  show('FAILED AND NOT LISTED (tools/bodies/gate-expected.json): the gate fails on these', unexpected.filter((f) => f.file !== TERRAIN_GUARD), false);
  show("THE TERRAIN GUARD (the lead's; reported apart), not listed", unexpected.filter((f) => f.file === TERRAIN_GUARD), false);
  show('failed as the list says (known, open; each is somebody\'s target)', listed, true);
  show('LISTED AND NOT FAILING ANY MORE: take them off the list', cured, false);
  const activationOk = activation === null || activation.ok;
  const green = applyActivation && activationOk && failures.length === 0;
  const passes = activationOk && unexpected.length === 0;
  // the terrain guard's two files as the recorder wrote them in this copy: the activation carries them (activate.mjs)
  const guardRecorded = flag('--record-guard') && GUARD_RECORDINGS.every((f) => fs.existsSync(path.join(runDir, f)));
  // the recordings' SHA-256 go into the stamp: the activation carries those bytes and no others
  const guardFiles = guardRecorded ? Object.fromEntries(GUARD_RECORDINGS.map((f) => [f, createHash('sha256').update(fs.readFileSync(path.join(runDir, f))).digest('hex')])) : null;
  const stamp = { sha, at: new Date().toISOString(), activation: applyActivation, green, guardRecorded, guardFiles, files: files.length, passed: files.reduce((n, f) => n + f.passed, 0), failed: failures.length, unexpected: unexpected.length, listed: listed.length, seconds: Math.round((Date.now() - started) / 1000) };
  if (applyActivation) fs.writeFileSync(STAMP_FILE, `${JSON.stringify(stamp, null, 1)}\n`);
  fs.writeFileSync(path.join(runDir, 'gate.json'), `${JSON.stringify({ ...stamp, activation, files, failures, unexpected, cured }, null, 1)}\n`);
  // A GREEN RUN THAT RECORDED THE GUARD IS KEPT BY ITS COMMIT (gate/green/<sha>/: the stamp, the two recordings,
  // the run's reports): several builders run this gate in one tree, and stamp.json and last/ are the LAST
  // run's, whoever made it. tools/bodies/activate.mjs takes the stamp and the recordings of HEAD's commit from
  // here. The three newest are kept.
  if (green && guardRecorded) {
    const kept = path.join(GREEN_DIR, sha);
    fs.rmSync(kept, { recursive: true, force: true });
    fs.mkdirSync(kept, { recursive: true });
    fs.writeFileSync(path.join(kept, 'stamp.json'), `${JSON.stringify(stamp, null, 1)}\n`);
    for (const f of [...GUARD_RECORDINGS, 'gate.json', 'record-guard.changed.json', 'terrain-guard.additions.json']) if (fs.existsSync(path.join(runDir, f))) fs.copyFileSync(path.join(runDir, f), path.join(kept, f));
    const older = fs.readdirSync(GREEN_DIR).filter((d) => d !== sha && fs.existsSync(path.join(GREEN_DIR, d, 'stamp.json'))).map((d) => ({ d, at: JSON.parse(fs.readFileSync(path.join(GREEN_DIR, d, 'stamp.json'), 'utf8')).at })).sort((a, b) => (a.at < b.at ? 1 : -1));
    for (const o of older.slice(2)) fs.rmSync(path.join(GREEN_DIR, o.d), { recursive: true, force: true });
    console.log(`\n[gate] kept by its commit: ${slashes(path.relative(repo, kept))}/ (the stamp, the guard's two recordings with their SHA-256 in the stamp, the reports)`);
  }
  // A RED run of the activation's gate (the guard recorded) is kept by its commit too (gate/red/<sha>.json: its
  // stamp): the activation may stand on an ancestor's green run across a few commits, and a later red gate on
  // one of them must take that run away even after another run has written the last stamp. The twenty newest stay.
  if (applyActivation && guardRecorded && !green) {
    fs.mkdirSync(RED_DIR, { recursive: true });
    fs.writeFileSync(path.join(RED_DIR, `${sha}.json`), `${JSON.stringify(stamp, null, 1)}\n`);
    const reds = fs.readdirSync(RED_DIR).filter((f) => f.endsWith('.json')).map((f) => ({ f, at: JSON.parse(fs.readFileSync(path.join(RED_DIR, f), 'utf8')).at })).sort((a, b) => (a.at < b.at ? 1 : -1));
    for (const o of reds.slice(20)) fs.rmSync(path.join(RED_DIR, o.f), { force: true });
  }
  fs.mkdirSync(path.join(GATE_DIR, 'last'), { recursive: true });
  // what this run made, and nothing an earlier run left (a recording of another commit must not lie there)
  for (const f of fs.readdirSync(path.join(GATE_DIR, 'last'))) fs.rmSync(path.join(GATE_DIR, 'last', f), { force: true });
  for (const f of fs.readdirSync(runDir)) if (/\.(json|log)$/.test(f) && f !== 'vitest.json') fs.copyFileSync(path.join(runDir, f), path.join(GATE_DIR, 'last', f));
  console.log(
    `\n[gate] ${green ? 'GREEN: the activation in the copy is the golden flight and no test fails. The stamp is written: the activation may be made on this commit.' : passes ? `NOT GREEN, AND AS THE LIST SAYS: ${failures.length} failure(s), every one listed. The activation stays refused until the list is empty.` : `FAILED: ${activationOk ? '' : 'the activation in the copy did not pass; '}${unexpected.length} failure(s) the list does not name.`}${applyActivation ? '' : ' (No activation was applied: no stamp.)'}`,
  );
  console.log(`[gate] the logs of this run: ${slashes(path.relative(repo, path.join(GATE_DIR, 'last')))}/ (gate.json, vitest.log, activation.log)`);
  code = passes ? 0 : 1;
} finally {
  if (flag('--keep')) console.log(`[gate] the copy is kept: ${slashes(path.relative(repo, runDir))} (it holds links: remove it with node tools/bodies/gate.mjs --remove ${slashes(path.relative(repo, runDir))})`);
  else removeCopy(runDir);
}
process.exit(code);
