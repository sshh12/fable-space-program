/**
 * THE WINDOW BETWEEN THE GREEN GATE AND THE ACTIVATION (package bodies-activation; the lead's word of 2026-12-03).
 *
 * The gate of the activation (tools/bodies/gate.mjs --record-guard) takes about twelve minutes and five builders
 * commit in one tree: HEAD moved on during both green runs of 2026-12-03. The activation therefore accepts the
 * KEPT GREEN RUN OF AN ANCESTOR of HEAD when EVERY commit since that ancestor touches ONLY paths that NO SUITE OF
 * THE GATE IMPORTS OR READS. ONE commit since that touches anything else, or a merge, and the activation
 * refuses as before: the gate is then run again on HEAD.
 *
 * WHAT THAT IS, AND HOW IT IS HELD (corrected on 2026-12-03 after review 1 of bodies-activation, finding 5: the
 * first list also named server/, src/net/, src/client/, deploy/ and tests/unit/net/ and said that no suite of
 * the gate imports them; 31 files of src/net, deploy and tests/unit/net are in the static import closure of
 * the gate's test files, and the boundary test, a suite of the gate, reads every file of src/ and server/):
 *   - `ALLOWED_SINCE_GATE`, the trees stated by hand: docs/ and the four trees of the net lab and of the
 *     server's and the client's own tests, which no test file of the gate imports, names or walks;
 *   - `gateImportClosure(repo)`, the static import closure of the gate's test files (`GATE_SUITES`), derived from
 *     the files: a path in it is refused whatever tree it lies in (`decideOnCommitsSince(commits, closure)`,
 *     which the activation calls with it), and the unit test fails when a file of an allowed tree is in it or
 *     when an allowed tree lies under one the boundary test walks (`GATE_WALKS`).
 *
 * The decision is pure (`decideOnCommitsSince`, `laterRedRun`: tools/bodies/lib/gateWindow.test.ts holds it on
 * made-up commit lists); `commitsSince` reads the commits from git, a rename as its two paths.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * THE SUITES OF THE GATE (tools/bodies/gate.mjs runs them in one vitest run on its copy of the commit), as vitest
 * takes them: a directory, or one test file.
 */
export const GATE_SUITES = Object.freeze([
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
]);

/**
 * The trees a commit between the green gate's commit and HEAD may touch (each a directory prefix, compared to
 * the letter): what is CERTAIN to be no input of a suite of the gate. Not among them, each for its reason:
 * server/, src/net/ and src/client/ (the boundary test walks src/ and server/ file by file; src/net is imported
 * by tests/universe), deploy/ (src/terrain/tileSource.test.ts reaches deploy/packs through tools/pack),
 * tests/unit/net/ (tests/universe/messages.test.ts imports its gateway helper); and, as ever, labs/ other than
 * labs/net, the rest of src/ and of tests/unit, tests/mission, tools/, data/ and the root configuration.
 */
export const ALLOWED_SINCE_GATE = Object.freeze(['docs/', 'labs/net/', 'tests/net/', 'tests/unit/server/', 'tests/unit/client/']);

/**
 * The trees a suite of the gate WALKS, reading every source file (tools/dev/boundaries.test.ts `SCAN_ROOTS`; the
 * unit test holds this list to that line): no allowed tree may lie in one.
 */
export const GATE_WALKS = Object.freeze(['src/', 'server/', 'bots/']);

/** Every `*.test.ts` of the gate's suites in a tree (`root`: a repository or an export of a commit), repository-relative, sorted. */
export function gateTestFiles(root, suites = GATE_SUITES) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.test.ts')) out.push(path.relative(root, p).split(path.sep).join('/'));
    }
  };
  for (const s of suites) {
    const p = path.join(root, s);
    if (!fs.existsSync(p)) continue;
    if (fs.statSync(p).isDirectory()) walk(p);
    else out.push(s);
  }
  return out.sort();
}

/**
 * THE STATIC IMPORT CLOSURE of test files: every file of the tree that one of them reaches through `import ...
 * from`, `export ... from`, a side-effect import or an `import()` of a literal, by a relative path or the `@/`
 * alias of src/ (a package of node_modules is no file of the tree). Repository-relative paths, the test files
 * among them. It does not see a file a test reads by a computed path: the trees a suite walks are `GATE_WALKS`.
 */
export function gateImportClosure(root, testFiles = gateTestFiles(root)) {
  const resolve = (from, spec) => {
    let base;
    if (spec.startsWith('@/')) base = path.join(root, 'src', spec.slice(2));
    else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
    else return null;
    for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}.js`, path.join(base, 'index.ts'), base.replace(/\.js$/, '.ts')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    return null;
  };
  const seen = new Set();
  const queue = testFiles.map((t) => path.join(root, t));
  const re = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*['"]([^'"]+)['"]/g;
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.(ts|tsx|mjs|js)$/.test(file)) continue;
    for (const m of fs.readFileSync(file, 'utf8').matchAll(re)) {
      const to = resolve(file, m[1] ?? m[2] ?? m[3]);
      if (to !== null && !seen.has(to)) queue.push(to);
    }
  }
  return new Set([...seen].map((f) => path.relative(root, f).split(path.sep).join('/')));
}

/** Whether a repository path (as git names it: relative, forward slashes) lies in one of the allowed trees. */
export function pathAllowedSinceGate(p) {
  if (typeof p !== 'string' || p === '' || p.includes('\\') || p.startsWith('/') || p.split('/').some((s) => s === '..' || s === '.' || s === '')) return false;
  return ALLOWED_SINCE_GATE.some((prefix) => p.startsWith(prefix) && p.length > prefix.length);
}

/**
 * The entries of `git diff-tree -r --name-status -z`: `{ status, path }`, and `from` for a rename or a copy
 * (status R or C: two paths follow the status). Throws on text that is not of that form.
 */
export function parseNameStatusZ(text) {
  const fields = text.split('\0');
  if (fields[fields.length - 1] === '') fields.pop();
  const out = [];
  for (let i = 0; i < fields.length; ) {
    const status = fields[i++];
    if (!/^[ACDMRTUXB]\d*$/.test(status)) throw new Error(`not a name-status entry: ${JSON.stringify(status)}`);
    const two = status[0] === 'R' || status[0] === 'C';
    const first = fields[i++];
    const second = two ? fields[i++] : undefined;
    if (first === undefined || (two && second === undefined)) throw new Error(`a name-status entry without its path: ${status}`);
    out.push(two ? { status: status[0], from: first, path: second } : { status: status[0], path: first });
  }
  return out;
}

/**
 * THE DECISION. `commits`: every commit after the gate's commit up to HEAD, each `{ sha, subject, parents,
 * changes }` with `changes` the entries of `parseNameStatusZ` (a rename counts with BOTH its paths, whichever
 * way it is told). Allowed: every commit has exactly one parent and touches only allowed paths. A merge (or a
 * commit without a parent) is refused outright, whatever it touches. `gateReads` (the activation passes
 * `gateImportClosure` of the repository): paths a suite of the gate imports; one of them is refused whatever
 * tree it lies in. Returns the verdict, one line a commit for the print, and what is refused with its reason.
 */
export function decideOnCommitsSince(commits, gateReads = new Set()) {
  const rows = commits.map((c) => {
    const paths = [...new Set(c.changes.flatMap((ch) => (ch.from !== undefined ? [ch.from, ch.path] : [ch.path])))];
    const merge = c.parents.length !== 1;
    const forbidden = paths.filter((p) => !pathAllowedSinceGate(p) || gateReads.has(p));
    return { sha: c.sha, subject: c.subject, paths, merge, forbidden, ok: !merge && forbidden.length === 0 };
  });
  const refused = rows.filter((r) => !r.ok).map((r) => ({ sha: r.sha, why: r.merge ? 'a merge (or a commit without a single parent): refused outright' : `touches ${r.forbidden.length} path(s) outside the allowed trees or imported by a suite of the gate: ${r.forbidden.slice(0, 6).join(', ')}${r.forbidden.length > 6 ? ', ...' : ''}` }));
  return { ok: refused.length === 0, commits: rows, refused };
}

/**
 * A run of the gate WITH the guard recorded that was RED, later than the kept green run, on the kept run's
 * commit or on one of the commits since: it takes the green run away. `reds`: stamps `{ sha, at, green,
 * guardRecorded }` (the last stamp and the red runs the gate keeps); returns the one that does, or null.
 */
export function laterRedRun(kept, reds, shasSince) {
  const of = new Set([kept.sha, ...shasSince]);
  return reds.find((r) => r && r.guardRecorded === true && r.green !== true && of.has(r.sha) && String(r.at) > String(kept.at)) ?? null;
}

const git = (repo, argv) => spawnSync('git', argv, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });

/** Whether commit `a` is `b` or an ancestor of it. */
export function isAncestor(repo, a, b) {
  return git(repo, ['merge-base', '--is-ancestor', a, b]).status === 0;
}

/**
 * Every commit reachable from `head` and not from `ancestor`, oldest first, as `decideOnCommitsSince` takes
 * them. A commit with one parent is read against that parent with rename detection off (a rename is a
 * deletion and an addition: both paths are listed); a merge is listed with no changes (it is refused outright).
 */
export function commitsSince(repo, ancestor, head = 'HEAD') {
  const list = git(repo, ['rev-list', '--parents', `${ancestor}..${head}`]);
  if (list.status !== 0) throw new Error(`git rev-list ${ancestor}..${head}: ${(list.stderr || '').trim()}`);
  const commits = [];
  for (const line of list.stdout.split('\n').filter((l) => l.trim() !== '')) {
    const [sha, ...parents] = line.trim().split(' ');
    const subject = git(repo, ['log', '-1', '--format=%s', sha]).stdout.trim();
    let changes = [];
    if (parents.length === 1) {
      const d = git(repo, ['diff-tree', '-r', '--no-commit-id', '--no-renames', '--name-status', '-z', sha]);
      if (d.status !== 0) throw new Error(`git diff-tree ${sha}: ${(d.stderr || '').trim()}`);
      changes = parseNameStatusZ(d.stdout);
    }
    commits.push({ sha, subject, parents, changes });
  }
  return commits.reverse();
}
