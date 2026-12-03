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
 *   node tools/bodies/activate.mjs --gate        THE GATE OF THE STEP: the activation applied to a scratch copy of
 *                                                HEAD and the whole headless gate run there (tools/bodies/gate.mjs)
 *   options: --keep (keep the dry run's temporary layout and print its path), --skip-start-time (no
 *            findStartTime run: about a minute), --reference-only (write the reference of the library before
 *            the activation, tools/bodies/reference/v1, and stop; the activation itself writes it too)
 *
 * THE DRY RUN PROVES THE FLIGHT AND NOTHING ELSE. The activation itself is REFUSED unless a run of the gate
 * with --record-guard was green on the commit HEAD names (`requireGreenGate` below; the whole of it is proven
 * in a scratch repository by tools/bodies/dry-activation.mjs). On an activated library every file is 'same' and
 * the credits gain nothing: `--dry-run` there makes the checks and the flight again and changes nothing. (The
 * activation itself cannot be repeated on the commit that holds it: that commit has no gate of its own, and
 * the gate's --record-guard is for a library that gains tile sets.)
 *
 * The flight is a heavy command (minutes of one core when the mission completes): it goes through the machine's
 * gate (tools/dev/heavy.mjs, class cpu) unless this tool already runs under it.
 *
 * THE ACTIVATION OF THE 32 BODIES WAS MADE AT a08688f8, AND data/staged HOLDS NO SECOND COPY OF THE LIBRARY ANY
 * MORE (removed on 2026-12-03, review 1 of bodies-activation, findings 4 and 6: 32 test files read it over the
 * live files, and this tool copied whatever stood there uncommitted). WHAT IS KEPT IS WHAT A LATER DATA STEP
 * NEEDS (a render section in the body files, a new body, a re-fitted orbit):
 *   - THE PROOF BEFORE THE COMMIT: `--dry-run` copies the WORKING TREE's data/defs, applies a staged step to the
 *     copy if one stands (below), and makes the checks of the library, findStartTime and the golden flight on it.
 *     A step that edits data/defs in place (the generator, tools/bodies/generate.mjs, writes there) is proven so.
 *   - THE GATE: tools/bodies/gate.mjs on the step's commit, the whole headless gate on a copy of it, and its
 *     --record-guard where the step brings a tile set (the guard's recordings travel with `carryTerrainGuard`).
 *   - A STEP GATED BEFORE IT IS LIVE, where the lead wants one: its files are laid under data/staged in the
 *     layout below and COMMITTED; the gate's copy applies them; this tool, on a green gate of that commit,
 *     copies them into data/defs; the step's commit holds the changed data/defs AND removes data/staged/<dir>
 *     again (`git rm -r`). While a step is staged NOTHING BUT THIS TOOL AND THE GATE'S COPY READS IT: every
 *     loader of the tests and the tools reads data/defs by itself (tests/unit/solar-system/libraryState.test.ts).
 *     In the repository the tool REFUSES when data/staged or data/defs holds anything uncommitted: the gate
 *     ran the commit's files, and what is copied is what the gate ran (finding 6).
 *   - The window between a green gate and the step (tools/bodies/lib/gateWindow.mjs).
 * With nothing staged (the tree between two steps) every run makes the checks and the flight on data/defs as it
 * is and moves no file.
 *
 * What a staged step moves (the same relative layout, so no $ref changes):
 *   data/staged/bodies/<id>.json and radii.json   -> data/defs/bodies/
 *   data/staged/terrain/<id>.terrain.json         -> data/defs/terrain/
 *   data/staged/render/**                         -> data/defs/render/   (the giants' maps, albedo means)
 *   data/staged/credits.json                      -> merged into data/defs/visuals/credits.json (each entry under the
 *                                                    Credits screen's group "Planets and moons"; the planet
 *                                                    bake's own list, tracked: every entry is merged already)
 * Not moved: data/staged/sites (site-bake's resolved pads; the sites live in data/defs/sites, fleet-data's).
 *
 * The checks are TypeScript (tools/bodies/activate-check.ts, tools/sim/findStartTime.ts and tools/bodies/
 * activate-flight.ts) and run through tsx (its CLI from node_modules, run by this node). In a dry run
 * findStartTime and the flight run from a temporary repository layout, because they read the defs beside
 * themselves: the activated defs copy, copies of tools/sim, of the mission harness and of the flight script, and
 * links to src, node_modules and data/tiles. The links are unlinked before the layout is deleted
 * (tools/bodies/lib/layout.mjs).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOWED_SINCE_GATE, commitsSince, decideOnCommitsSince, gateImportClosure, isAncestor, laterRedRun } from './lib/gateWindow.mjs';
import { linkDir, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = new Set(process.argv.slice(2));
if (argv.has('--gate')) {
  // The whole headless gate on a scratch copy of HEAD with the activation applied (tools/bodies/gate.mjs).
  const r = spawnSync(process.execPath, [path.join(repo, 'tools', 'bodies', 'gate.mjs'), ...process.argv.slice(2).filter((a) => a !== '--gate')], { cwd: repo, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
for (const a of argv) if (!['--dry-run', '--keep', '--skip-start-time', '--reference-only', '--apply-only', '--check-gate'].includes(a)) throw new Error(`unknown option ${a}`);
// --apply-only: the files and the checks of the library, no start time and no flight. Only in a copy without
// `.git` (tools/bodies/activated-commit.mjs makes the pages of the activated layout from one): the activation
// of the repository always proves itself by the flight.
if (argv.has('--apply-only') && (argv.has('--dry-run') || fs.existsSync(path.join(repo, '.git')))) throw new Error('--apply-only is for a scratch copy of the repository (no .git), never for the repository itself or a dry run');
const dryRun = argv.has('--dry-run');
const staged = path.join(repo, 'data', 'staged');
const defs = path.join(repo, 'data', 'defs');
/**
 * The body files of the library as it shipped BEFORE the activation (Earth at the root, the Moon, the Sun as a
 * light): kept so that the activated library can be compared with it for ever after (the Sun's direction at the
 * Earth, the Moon's place, the mission's start: tools/bodies/activate-check.ts, tests/unit/solar-system). Written
 * once, from the files the activation replaces, and never overwritten; tools/bodies/lib/v1Library.ts reads it.
 */
const reference = path.join(repo, 'tools', 'bodies', 'reference', 'v1');

const rel = (p) => path.relative(repo, p).split(path.sep).join('/');
const sameBytes = (a, b) => fs.existsSync(b) && Buffer.compare(fs.readFileSync(a), fs.readFileSync(b)) === 0;
function walk(dir) {
  const out = [];
  // No such directory: nothing of that kind is staged (the tree between two data steps).
  if (!fs.existsSync(dir)) return out;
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

/** The group of the Credits screen the staged entries are listed under. */
const STAGED_CREDITS_CATEGORY = 'Planets and moons';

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
  if (base === null) throw new Error(`${rel(to)} does not exist: the staged credits are merged into the library's credits, which the Credits screen reads`);
  const baseList = listOf(base);
  if (!baseList) throw new Error(`${rel(to)}: expected a list of credit entries`);
  // The Credits screen groups by `category` (an entry without one falls under "Other"): the staged entries state
  // none, so they take one here, after the id, where the library's own entries have it.
  const categorised = addList.map((e) => (e.category !== undefined ? e : Object.fromEntries(Object.entries(e).flatMap(([k, v]) => (k === 'id' ? [[k, v], ['category', STAGED_CREDITS_CATEGORY]] : [[k, v]])))));
  const seen = new Set(baseList.map((e) => JSON.stringify(e)));
  const fresh = categorised.filter((e) => !seen.has(JSON.stringify(e)));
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

/**
 * The reference of the library before the activation: every body file of data/defs that the staged library
 * replaces, copied as it stands. Only on a library that is not activated yet (its root is not the star of the
 * staged one), and only when the reference does not exist: a second run changes nothing.
 */
function saveReference() {
  const refBodies = path.join(reference, 'bodies');
  if (fs.existsSync(refBodies)) return `the reference of the library before the activation exists (${rel(reference)}): kept as it is`;
  const live = fs.readdirSync(path.join(defs, 'bodies')).filter((f) => f.endsWith('.json'));
  const stagedBodies = fs.readdirSync(path.join(staged, 'bodies')).filter((f) => f.endsWith('.json') && f !== 'radii.json');
  if (live.filter((f) => f !== 'radii.json').length >= stagedBodies.length)
    throw new Error(`data/defs/bodies already holds ${live.length} files and ${rel(reference)} does not exist: the reference of the library before the activation cannot be made from an activated library`);
  fs.mkdirSync(refBodies, { recursive: true });
  for (const f of live) fs.copyFileSync(path.join(defs, 'bodies', f), path.join(refBodies, f));
  return `the reference of the library before the activation: ${live.length} body files (${live.join(', ')}) copied to ${rel(refBodies)}`;
}

// ------------------------------------------------------------------------------------------------- main
if (argv.has('--reference-only')) {
  console.log(saveReference());
  process.exit(0);
}
const GATE_DIR = path.join(repo, 'out', 'scratch', 'bodies-activation', 'gate');
const GUARD_RECORDINGS = ['terrain-guard.heights.json', 'terrain-guard.tiles.json'];
/**
 * THE ACTIVATION ITSELF IS REFUSED WITHOUT A GREEN GATE ON THE SAME COMMIT (the lead's word of 2026-12-02: the
 * activation of d56ca40f was proven by the mission's flight alone and had to be taken back). In the repository
 * (a tree with `.git`) a run of tools/bodies/gate.mjs must exist for the commit HEAD names that was green and
 * recorded the terrain guard: the whole headless gate was run on a scratch copy of that commit with the
 * activation applied, and no test failed. In such a copy (an export: no `.git`) the activation is what the gate
 * applies, and is not refused.
 *
 * THE STAMP IT STANDS ON is the one gate.mjs keeps by its commit (gate/green/<sha>/stamp.json, beside the
 * guard's two recordings), because gate/stamp.json is only the LAST run's and several builders run the gate in
 * one tree. It is the kept run of HEAD'S OWN COMMIT, or, where there is none, of THE NEAREST ANCESTOR that has
 * one, PROVIDED every commit since that ancestor touches nothing but the trees no suite of the gate imports or
 * walks (tools/bodies/lib/gateWindow.mjs: its list, and the import closure of the gate's test files): the
 * ancestor, every commit since with its paths, and the sentence that it stands on an ancestor's run are
 * printed. Refused: nothing kept for HEAD or an ancestor; one commit since that touches anything else, or a
 * merge; a kept stamp that does not say green with the guard recorded; a LATER run with the guard recorded, of
 * the kept commit or of a commit since, that was red (the last stamp and gate/red/).
 *
 *   node tools/bodies/activate.mjs --check-gate     says what the activation would say of its gate, changes nothing
 */
function requireGreenGate() {
  if (!fs.existsSync(path.join(repo, '.git'))) return { lines: ['a copy without .git (the gate\'s own): the activation is applied'], stamp: null, dir: null };
  // WHAT IS COPIED IS WHAT THE GATE RAN (review 1 of bodies-activation, finding 6): the gate ran the commit's
  // data/staged and data/defs; a file of either that is modified, added or untracked in the working tree was
  // never in a gate, and the step's commit would carry it.
  const dirty = spawnSync('git', ['status', '--porcelain', '--untracked-files=all', '--', 'data/staged', 'data/defs'], { cwd: repo, encoding: 'utf8' });
  const dirtyLines = (dirty.stdout ?? '').split('\n').filter((l) => l.trim() !== '');
  if (dirty.status !== 0) throw new Error(`REFUSED: git status of data/staged and data/defs could not be read: ${(dirty.stderr ?? '').trim()}`);
  if (dirtyLines.length > 0) throw new Error(`REFUSED: ${dirtyLines.length} file(s) of data/staged or data/defs differ from the commit HEAD names (the gate ran the commit's): commit them and run the gate on that commit, or put them back\n${dirtyLines.slice(0, 12).map((l) => `  ${l}`).join('\n')}${dirtyLines.length > 12 ? '\n  ...' : ''}`);
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
  const how = 'run node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard on this commit first';
  const read = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
  const last = read(path.join(GATE_DIR, 'stamp.json'));
  const greenDir = path.join(GATE_DIR, 'green');
  const redDir = path.join(GATE_DIR, 'red');
  // the red runs with the guard recorded that the gate keeps by their commit, and the last stamp
  const reds = [last, ...(fs.existsSync(redDir) ? fs.readdirSync(redDir).filter((f) => f.endsWith('.json')).map((f) => read(path.join(redDir, f))) : [])];
  const notGreen = (s) => `REFUSED: the gate on ${String(s.sha).slice(0, 8)} was not green (${s.failed} test(s) failed, ${s.unexpected} of them not on the list of known failures): the activation waits until no test fails on the activated copy`;
  const noGuard = 'REFUSED: the green gate did not record the terrain guard for the new tile sets (run it with --record-guard, under --class=bake): the guard would be red on the activated library';
  let dir = path.join(greenDir, head);
  let stamp = read(path.join(dir, 'stamp.json'));
  let since = [];
  const lines = [];
  if (stamp !== null) {
    // THE GATE OF HEAD'S OWN COMMIT
    if (stamp.sha !== head) throw new Error(`REFUSED: the gate kept under ${rel(dir)} is of commit ${String(stamp.sha).slice(0, 8)}, not of HEAD ${head.slice(0, 8)}: ${how}`);
    if (stamp.green !== true) throw new Error(notGreen(stamp));
    if (stamp.guardRecorded !== true || !stamp.guardFiles) throw new Error(noGuard);
    lines.push(`the gate on ${head.slice(0, 8)} was green (${stamp.files} files, run ${stamp.at}; kept under ${rel(dir)})`);
  } else {
    // THE GATE OF AN ANCESTOR (tools/bodies/lib/gateWindow.mjs; the lead's word of 2026-12-03): the nearest kept
    // green run whose commit is an ancestor of HEAD, accepted only when every commit since touches nothing but
    // the allowed trees and nothing a suite of the gate imports.
    const ancestors = (fs.existsSync(greenDir) ? fs.readdirSync(greenDir) : [])
      .map((d) => ({ d, s: read(path.join(greenDir, d, 'stamp.json')) }))
      .filter(({ d, s }) => s !== null && s.sha === d && s.green === true && s.guardRecorded === true && s.guardFiles && isAncestor(repo, s.sha, head))
      .map(({ s }) => ({ stamp: s, since: commitsSince(repo, s.sha, head) }))
      .sort((a, b) => a.since.length - b.since.length);
    if (ancestors.length === 0) {
      if (last === null) throw new Error(`REFUSED: no gate was run (${rel(path.join(GATE_DIR, 'stamp.json'))} does not exist): ${how}`);
      if (last.sha !== head) throw new Error(`REFUSED: no green gate of HEAD's commit ${head.slice(0, 8)} or of an ancestor of it is kept (the last gate was of commit ${String(last.sha).slice(0, 8)}): ${how}`);
      if (last.green !== true) throw new Error(notGreen(last));
      throw new Error(noGuard);
    }
    const nearest = ancestors[0];
    // What a suite of the gate imports, derived from the files as they stand: a commit since that touches one
    // of them is refused whatever tree it lies in (the allowed trees are held clear of it by the unit test).
    const gateReads = gateImportClosure(repo);
    const decision = decideOnCommitsSince(nearest.since, gateReads);
    const row = (c) => `  ${c.sha.slice(0, 8)} "${c.subject.slice(0, 90)}": ${c.merge ? 'A MERGE' : c.paths.join(', ') || '(no path)'}${c.ok ? '' : `   <- NOT ALLOWED${c.forbidden.length ? `: ${c.forbidden.join(', ')}` : ''}`}`;
    if (!decision.ok)
      throw new Error(
        `REFUSED: no green gate of HEAD's commit ${head.slice(0, 8)} is kept, and the nearest kept green gate, of ${nearest.stamp.sha.slice(0, 8)}, is ${nearest.since.length} commit(s) before HEAD of which ${decision.refused.length} may not lie between a gate and the activation (allowed: ${ALLOWED_SINCE_GATE.join(', ')}): ${how}\n${decision.commits.map(row).join('\n')}`,
      );
    stamp = nearest.stamp;
    dir = path.join(greenDir, stamp.sha);
    since = nearest.since;
    lines.push(
      `THE ACTIVATION STANDS ON THE GREEN GATE OF AN ANCESTOR OF HEAD, NOT OF HEAD'S OWN COMMIT: the gate on ${stamp.sha.slice(0, 8)} was green (${stamp.files} files, run ${stamp.at}; kept under ${rel(dir)}).`,
      `HEAD ${head.slice(0, 8)} is ${since.length} commit(s) after ${stamp.sha.slice(0, 8)}, and every one of them touches only ${ALLOWED_SINCE_GATE.join(', ')}, and no file among the ${gateReads.size} that the gate's test files import (the static closure, derived now); no suite of the gate walks those trees:`,
      ...decision.commits.map(row),
    );
  }
  const red = laterRedRun(stamp, reds, since.map((c) => c.sha));
  if (red) throw new Error(`REFUSED: a later gate on ${String(red.sha).slice(0, 8)} (${red.at}) was not green (${red.failed} test(s) failed): the green run of ${stamp.at} on ${stamp.sha.slice(0, 8)} does not stand alone`);
  return { lines, stamp, dir };
}

/**
 * THE TERRAIN GUARD'S RECORDINGS OF THE NEW TILE SETS travel with the activation (the lead's word of 2026-12-03):
 * the two files the lead's recorder wrote in the gate's copy of this commit (gate.mjs --record-guard: --new-bodies
 * for the heights; for the summaries --tiles-additions as the audit of the recorded tile sets, then --new-tilesets,
 * the first recording of the never-recorded ones, appended; the gate held the recording's text to the byte in
 * both: every entry, its place, and the text before the appended entries) are copied over the guard's two files.
 * In the repository only, and only from a green gate of the same commit that recorded them: without them the
 * guard is red on the activated library, so a green gate has them.
 */
function carryTerrainGuard(gate, write) {
  if (gate.stamp === null) return null;
  // Both recordings must be there, and be the bytes the stamp names (their SHA-256), before either is carried:
  // a refusal leaves the working tree as it was.
  const bytes = {};
  for (const f of GUARD_RECORDINGS) {
    const from = path.join(gate.dir, f);
    if (!fs.existsSync(from)) throw new Error(`REFUSED: ${rel(from)} is missing: run the gate with --record-guard again`);
    bytes[f] = fs.readFileSync(from);
    const sum = createHash('sha256').update(bytes[f]).digest('hex');
    if (sum !== gate.stamp.guardFiles[f]) throw new Error(`REFUSED: ${rel(from)} is not the recording of the green gate (SHA-256 ${sum.slice(0, 16)}, the stamp says ${String(gate.stamp.guardFiles[f]).slice(0, 16)}): run the gate with --record-guard again`);
  }
  const named = GUARD_RECORDINGS.map((f) => `tests/unit/terrain-core/${f} (${bytes[f].length} B, SHA-256 ${String(gate.stamp.guardFiles[f]).slice(0, 16)})`).join(', ');
  if (!write) return `the terrain guard's recordings of the gate's copy are the ones the stamp names and WOULD BE carried: ${named}`;
  for (const f of GUARD_RECORDINGS) fs.writeFileSync(path.join(repo, 'tests', 'unit', 'terrain-core', f), bytes[f]);
  return `the terrain guard's recordings of the gate's copy are carried into the working tree: ${named} (they belong in the activation's commit)`;
}

if (argv.has('--check-gate')) {
  // What the activation would say of its gate, and nothing else: no file is written.
  const gate = requireGreenGate();
  for (const l of gate.lines) console.log(l);
  const carried = carryTerrainGuard(gate, false);
  if (carried) console.log(carried);
  console.log('--check-gate: the activation would be accepted on this commit; nothing was changed');
  process.exit(0);
}
if (!dryRun) {
  const gate = requireGreenGate();
  for (const l of gate.lines) console.log(l);
  // the recordings are held to the stamp BEFORE anything is written (the reference included)
  carryTerrainGuard(gate, false);
  console.log(saveReference());
  const carried = carryTerrainGuard(gate, true);
  if (carried) console.log(carried);
}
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
console.log(`files: ${moves.length} (${moves.length === 0 ? 'nothing is staged: data/defs is checked and flown as it is' : Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')})`);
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
// The reference: the body files of before the activation over the other files of the library where they are kept
// (always after the activation itself); the untouched data/defs in a dry run of a library that has none yet.
const referenceArgs = fs.existsSync(path.join(reference, 'bodies')) ? ['--v1', reference] : ['--reference', defs];
// The staged credits are held against the library's where the bake's list stands.
const stagedArgs = fs.existsSync(path.join(staged, 'credits.json')) ? ['--staged', staged] : [];
const check = tsx([path.join(repo, 'tools', 'bodies', 'activate-check.ts'), '--defs', targetDefs, ...referenceArgs, '--tiles', path.join(repo, 'data', 'tiles'), ...stagedArgs], repo);
console.log('\nchecks of the activated library (tools/bodies/activate-check.ts):');
console.log(check.out.trim());
if (check.code !== 0) failures.push('activate-check failed');

// 2. findStartTime reproduces start-time.json
if (argv.has('--apply-only')) {
  console.log(failures.length ? `\nFAILED: ${failures.join('; ')}` : '\napplied to this copy: the files and the checks of the library; no start time, no flight (--apply-only)');
  process.exit(failures.length ? 1 : 0);
}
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
  } else if (flight.hash === golden.hash && flight.steps === golden.steps) {
    // The state hash is the flight: equal hash and step count are the golden flight whatever the tile files are called.
    console.log('  THE GOLDEN FLIGHT: the same state hash and step count. The activation moves no bit of the original mission.');
    if (reBaked.length)
      console.log(
        `  NOTICE: the golden's tile-identity lines name other content hashes for ${reBaked.join(', ')} (${reBaked.map((s) => `${s} is ${flight.tiles[s]}, the golden says ${golden.tiles[s]}`).join('; ')}): those tiles were re-baked since the golden was recorded and the flight did not move. The lines are the one red assertion of npm run test:mission and are not this tool's to record.`,
      );
  } else if (reBaked.length) {
    console.log(`  the flight differs from the golden (state hash ${flight.hash}, ${flight.steps} steps) AND the tile sets ${reBaked.join(', ')} were re-baked since the golden was recorded: the comparison cannot say which of the two moved it`);
    failures.push(`the mission on the activated library is not the golden flight, and the golden belongs to other tiles (${reBaked.join(', ')}): fly the library before the activation first (npm run test:mission prints its state hash), then run this again`);
  } else {
    console.log(`  THE MISSION COMPLETES AS ANOTHER FLIGHT: state hash ${flight.hash} and ${flight.steps} steps against the golden's ${golden.hash} and ${golden.steps}`);
    failures.push(`the mission on the activated library is not the golden flight (state hash ${flight.hash}, ${flight.steps} steps; golden ${golden.hash}, ${golden.steps})`);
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
