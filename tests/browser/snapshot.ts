/**
 * What a browser run's page server is rooted in (lead-owned; used by globalSetup.ts, no browser and no server
 * in here, so that tools/dev/harness-snapshot.test.ts can run all of it in a temporary repository).
 *
 * BY DEFAULT THE PAGES OF A RUN ARE A SNAPSHOT OF THE LATEST COMMIT, NOT THE WORKING TREE (lead decision of
 * 2026-12-02). A dozen builders save files in one working tree; a server rooted in it serves, from the first
 * request on, whatever the others had saved and not committed when the run began (a menu run of 70 minutes
 * was void for a graphics-settings file that was saved and not committed; a batch ran on a half-way state of
 * the render core). "Commit before you run" protects a builder from itself, not from the others. So at
 * global setup the harness exports the commit into `out/scratch/harness/<run id>/tree` and roots the server
 * there; the escape HARNESS_SERVE=worktree serves the working tree as before, says so in capitals, and is
 * refused by the lead's gates (`gateRefusal`).
 *
 * AN EXPORT, NOT A `git worktree`. `git read-tree` into an index file of the run's own and
 * `git checkout-index --prefix` write the commit's files (with the same line-end conversion as a checkout)
 * and touch nothing in `.git`: no worktree is registered, the shared index is neither read for it nor
 * locked, and a run that is killed leaves a plain directory under `out/` and nothing for `git worktree
 * prune` to find. A registered worktree left by a killed run would stand in the repository of every builder
 * until somebody pruned it, and `git worktree remove --force` deletes a tree recursively, links and all.
 * The export costs the same file writes as a worktree's checkout (about 2,500 files, 190 MB).
 *
 * LINKS. What the server reads at run time and git does not track is linked into the snapshot, not copied
 * (`LINKED_PATHS`: directory junctions on Windows, which need no privilege; directory symlinks elsewhere).
 * A link is removed as a link, before anything else and with a call that cannot recurse (`fs.rmdirSync`,
 * or `fs.unlinkSync` for a file link); the tree is then deleted by a walk that uses those two calls only
 * and stops at anything that is a link. Nothing here ever calls a recursive delete: a recursive delete
 * through a junction would empty `node_modules` or the baked tiles of the working tree.
 *
 * A KILLED RUN (the machine has bug-checked under GPU load; agents' runs are cut off) leaves its snapshot
 * behind. Each snapshot holds `run.json` with the pid of its run; the next run's setup removes the
 * snapshots whose run is dead (`cleanDeadSnapshots`), links first.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Where the snapshots of the runs stand, relative to the repository (git-ignored). */
export const SNAPSHOT_DIR = 'out/scratch/harness';
/** The file of a snapshot's directory that names its run: `{ pid, startedMs, sha, repoRoot, links }`. */
export const RUN_FILE = 'run.json';
/** The environment switch that chooses what a run's pages are. */
export const SERVE_SWITCH = 'HARNESS_SERVE';

export type ServeMode = 'head' | 'worktree';

/** What HARNESS_SERVE asks for: nothing or `head` is the snapshot of the latest commit, `worktree` the escape. Anything else is refused. */
export function serveMode(value: string | undefined): ServeMode {
  const v = (value ?? '').trim().toLowerCase();
  if (v === '' || v === 'head') return 'head';
  if (v === 'worktree') return 'worktree';
  throw new Error(`${SERVE_SWITCH}=${JSON.stringify(value)} is not understood: leave it unset (the pages are a snapshot of the latest commit) or set ${SERVE_SWITCH}=worktree (the pages are the working tree, uncommitted work and all; the lead's gates refuse it)`);
}

/**
 * git, read-only towards the shared repository: GIT_OPTIONAL_LOCKS=0 keeps `status` and `diff` from taking
 * the index lock to write back refreshed stat data while a dozen builders commit. Throws with git's own
 * message when the command fails.
 */
function git(repoRoot: string, args: string[], env: Record<string, string> = {}): string {
  // stderr is captured, not passed on: git's line-end warnings about other builders' files are not this run's news; a failure carries it in its message.
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...env } });
}

export interface CommitInfo {
  /** The full object name. */
  sha: string;
  subject: string;
}

/** The commit `rev` names (HEAD by default): its full sha and its subject line. Throws when there is none. */
export function commitInfo(repoRoot: string, rev = 'HEAD'): CommitInfo {
  const sha = git(repoRoot, ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]).trim();
  if (!/^[0-9a-f]{40,64}$/.test(sha)) throw new Error(`"${rev}" names no commit in ${repoRoot}`);
  return { sha, subject: git(repoRoot, ['log', '-1', '--format=%s', sha]).trim() };
}

/** A path of the working tree that git ignores and the page server reads at run time: linked into every snapshot. */
export interface LinkedPath {
  /** Relative to the repository, forward slashes. */
  path: string;
  /** Who reads it (enumerated from the code, not guessed). */
  why: string;
  /** An output directory of the harness itself: made when it does not exist yet, instead of failing the setup. */
  create?: boolean;
}

/**
 * Everything the page server reads from disk that is not a tracked file, found by reading the server's code
 * and every address the specs and the pages ask it for:
 *  - vite.config.ts, tools/server/dataPlugin.ts: /tiles and /sky are data/tiles and data/sky (/defs is
 *    data/defs, tracked: the commit's);
 *  - Vite itself: node_modules (the snapshot's own vite.config.ts and its plugins resolve `vite` and
 *    `rolldown` there, and a package a page imports is resolved there);
 *  - the server answers any path under its root with the file: tests/browser/flight-ui/screens.spec.ts has
 *    a page show stills of earlier runs at /out/screens/... .
 * NOT linked, because the server does not read them: data/packs (served by the local stack's own page, for
 * which the harness starts no server), data/baselines (read by harness.ts from the working tree, never by a
 * page), data/cache, data/stack, data/staged (tracked: the commit's), dist, test-results. The working
 * tree's `.env` files are not linked and so not read by a snapshot's server (they are git-ignored and hold
 * no VITE_ key today): a VITE_ setting reaches the pages through the environment of the run's own command,
 * as VITE_CORE_LOOK does, and never from a file another builder saved.
 */
export const LINKED_PATHS: readonly LinkedPath[] = [
  { path: 'node_modules', why: 'the packages of the server and of its configuration' },
  { path: 'data/tiles', why: 'the baked tile pyramids, served at /tiles (tools/server/dataPlugin.ts)' },
  { path: 'data/sky', why: 'the baked star maps, served at /sky (tools/server/dataPlugin.ts)' },
  { path: 'out/screens', why: 'stills of earlier runs that a page shows (tests/browser/flight-ui/screens.spec.ts)', create: true },
];

export interface SnapshotLink {
  /** As in LINKED_PATHS. */
  path: string;
  /** The link, inside the snapshot. */
  link: string;
  /** What it points at, in the working tree. */
  target: string;
}

export interface Snapshot {
  /** `<repo>/out/scratch/harness/<run id>`: `run.json` and `tree`. */
  runDir: string;
  /** The root the page server is started in: `<runDir>/tree`. */
  root: string;
  sha: string;
  links: SnapshotLink[];
  /** Files of the commit, all of them written. */
  files: number;
  /** What making it took. */
  ms: number;
}

const errorCode = (e: unknown): string => (e as NodeJS.ErrnoException | null)?.code ?? '';
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const slashes = (p: string): string => p.replaceAll('\\', '/');

function lstatOrNull(p: string): fs.Stats | null {
  try {
    return fs.lstatSync(p);
  } catch (e) {
    if (errorCode(e) === 'ENOENT') return null;
    throw e;
  }
}

function namesIn(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch (e) {
    if (errorCode(e) === 'ENOENT') return [];
    throw e;
  }
}

const sleepCell = new Int32Array(new SharedArrayBuffer(4));
/** A blocking pause (teardown and cleaning are synchronous on purpose: they also run from an exit handler). */
function pause(ms: number): void {
  Atomics.wait(sleepCell, 0, 0, ms);
}

/**
 * One non-recursive removal, repeated while Windows says the file is in use (a virus scanner or an indexer
 * that still holds a file the run has just written). Gone already is done.
 */
function removeOne(call: () => void): void {
  for (let attempt = 1; ; attempt++) {
    try {
      call();
      return;
    } catch (e) {
      const code = errorCode(e);
      if (code === 'ENOENT') return;
      if (attempt >= 8 || !['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY'].includes(code)) throw e;
      pause(40 * attempt);
    }
  }
}

/** Every link under `dir` (junctions and symlinks alike), found without ever stepping through one. */
export function findLinks(dir: string): string[] {
  const links: string[] = [];
  const pending = [dir];
  while (pending.length > 0) {
    const at = pending.pop()!;
    for (const name of namesIn(at)) {
      const p = path.join(at, name);
      const st = lstatOrNull(p);
      if (!st) continue;
      if (st.isSymbolicLink()) links.push(p);
      else if (st.isDirectory()) pending.push(p);
    }
  }
  return links.sort();
}

/**
 * Remove a link AS A LINK: it is looked at first and refused when it is anything else; a directory link
 * (a junction) goes with `rmdir`, a file link with `unlink`. Neither call can reach into the target.
 */
export function removeLink(link: string): void {
  const st = lstatOrNull(link);
  if (!st) return;
  if (!st.isSymbolicLink()) throw new Error(`${link} is not a link (it is a real ${st.isDirectory() ? 'directory' : 'file'}): it is not removed as one`);
  try {
    removeOne(() => fs.rmdirSync(link));
  } catch {
    // Not a directory link: a file link is unlinked. `unlink` removes the link itself, whatever it points at.
    removeOne(() => fs.unlinkSync(link));
  }
  if (lstatOrNull(link)) throw new Error(`the link ${link} is still there after its removal`);
}

/** Remove every link under `dir` and return them. The first half of every removal here; alone, what an exit handler does. */
export function removeLinks(dir: string): string[] {
  const links = findLinks(dir);
  for (const link of links) removeLink(link);
  return links;
}

/**
 * Delete the files and directories under `dir`, one non-recursive call each, depth first. It never steps
 * into a link and never deletes one: the links were removed before it is called, and one that stands here
 * all the same stops everything with its name.
 */
function removeFilesUnder(dir: string, keep: string | null, counts: { files: number }): void {
  for (const name of namesIn(dir)) {
    if (name === keep) continue;
    const p = path.join(dir, name);
    const st = lstatOrNull(p);
    if (!st) continue;
    if (st.isSymbolicLink()) throw new Error(`a link stands at ${p} after the links were removed: nothing is deleted through it (take it away with "cmd /c rmdir" and run again)`);
    if (st.isDirectory()) {
      removeFilesUnder(p, null, counts);
      removeOne(() => fs.rmdirSync(p));
    } else {
      removeOne(() => fs.unlinkSync(p));
      counts.files++;
    }
  }
}

export interface Removal {
  /** The links that were removed first, as paths. */
  links: string[];
  /** Files deleted after them. */
  files: number;
  ms: number;
}

/**
 * Remove a snapshot: its links first (each checked to be a link, each removed without recursion), then its
 * files, `run.json` last (a removal that is itself cut off leaves a directory that still names its dead
 * run), then the directory. A directory that is not there is done; one that is itself a link is refused.
 */
export function removeSnapshot(runDir: string): Removal {
  const t0 = Date.now();
  const st = lstatOrNull(runDir);
  if (!st) return { links: [], files: 0, ms: 0 };
  if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`${runDir} is not a snapshot directory (it is a ${st.isSymbolicLink() ? 'link' : 'file'}): it is not removed`);
  const links = removeLinks(runDir);
  const counts = { files: 0 };
  removeFilesUnder(runDir, RUN_FILE, counts);
  removeOne(() => fs.unlinkSync(path.join(runDir, RUN_FILE)));
  removeOne(() => fs.rmdirSync(runDir));
  return { links, files: counts.files, ms: Date.now() - t0 };
}

/**
 * Make the snapshot of commit `sha` for run `runId` under `<repoRoot>/<snapshotDir>`: the commit's files
 * exported into `tree`, and `links` linked into it. FAILS LOUDLY, and leaves nothing behind, when a path
 * that must be linked does not exist in the working tree (a page would otherwise load and then 404 on its
 * tiles), when the commit tracks something where a link must stand, or when the export is not complete.
 */
export function makeSnapshot(o: { repoRoot: string; runId: string; sha: string; snapshotDir?: string; links?: readonly LinkedPath[] }): Snapshot {
  const t0 = Date.now();
  const base = path.join(o.repoRoot, o.snapshotDir ?? SNAPSHOT_DIR);
  const runDir = path.join(base, o.runId);
  const root = path.join(runDir, 'tree');
  if (lstatOrNull(runDir)) throw new Error(`${runDir} exists already: two runs have the same id (E2E_RUN_ID)`);
  fs.mkdirSync(runDir, { recursive: true });
  const run = { pid: process.pid, startedMs: t0, sha: o.sha, repoRoot: o.repoRoot };
  fs.writeFileSync(path.join(runDir, RUN_FILE), JSON.stringify(run));
  try {
    // The export, through an index of this run's own: the repository's index is not touched.
    const index = path.join(runDir, 'index');
    git(o.repoRoot, ['read-tree', o.sha], { GIT_INDEX_FILE: index });
    git(o.repoRoot, ['checkout-index', '--all', '--force', `--prefix=${slashes(root)}/`], { GIT_INDEX_FILE: index });
    removeOne(() => fs.unlinkSync(index));
    const tracked = git(o.repoRoot, ['ls-tree', '-r', '--name-only', '-z', o.sha]).split('\0').filter((f) => f !== '');
    const missing = tracked.filter((f) => !fs.existsSync(path.join(root, f)));
    if (tracked.length === 0 || missing.length > 0) throw new Error(`the export of ${o.sha.slice(0, 8)} is not complete: ${missing.length} of ${tracked.length} files are missing (${missing.slice(0, 5).join(', ')})`);
    const links: SnapshotLink[] = [];
    for (const want of o.links ?? LINKED_PATHS) {
      const target = path.join(o.repoRoot, want.path);
      if (want.create) fs.mkdirSync(target, { recursive: true });
      const there = fs.statSync(target, { throwIfNoEntry: false });
      if (!there?.isDirectory()) throw new Error(`${want.path} is not in the working tree (${target}), and the page server needs it: ${want.why}. Nothing is served without it`);
      const link = path.join(root, want.path);
      if (lstatOrNull(link)) throw new Error(`commit ${o.sha.slice(0, 8)} tracks files under ${want.path}, where the snapshot links the working tree's directory: the harness cannot serve both`);
      fs.mkdirSync(path.dirname(link), { recursive: true });
      fs.symlinkSync(target, link, 'junction');
      const made = lstatOrNull(link);
      if (!made?.isSymbolicLink() || fs.realpathSync(link) !== fs.realpathSync(target)) throw new Error(`the link ${link} to ${target} was not made as a link`);
      links.push({ path: want.path, link, target });
    }
    fs.writeFileSync(path.join(runDir, RUN_FILE), JSON.stringify({ ...run, links: links.map((l) => l.path) }));
    return { runDir, root, sha: o.sha, links, files: tracked.length, ms: Date.now() - t0 };
  } catch (e) {
    try {
      removeSnapshot(runDir);
    } catch (again) {
      throw new Error(`${messageOf(e)}; AND the half-made snapshot ${runDir} could not be removed (${messageOf(again)})`);
    }
    throw e;
  }
}

/** Whether a process with this pid exists. */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return errorCode(e) === 'EPERM';
  }
}

/** No run lasts this long (the mission project's limit is three hours): a snapshot older than this is dead, whoever has its pid now. */
export const SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60_000;
/** A directory without a readable `run.json` is left alone for this long (its run may be writing the file this instant). */
export const SNAPSHOT_UNMARKED_GRACE_MS = 60_000;

export interface Cleaning {
  /** Run ids whose snapshots were removed: their runs are dead. */
  removed: string[];
  /** Run ids left alone: their runs live (a run of the other gate class). */
  kept: string[];
  /** Dead ones that could not be removed, each with the reason. */
  failed: string[];
}

/** What a snapshot's directory holds beside `run.json`: the export, the export's own index while it is made, the server's cache. */
const SNAPSHOT_ENTRIES: readonly string[] = ['tree', 'index', 'index.lock', 'vite-cache'];

/**
 * Remove the snapshots that dead runs left under `base`, links first. A snapshot is dead when the process
 * its `run.json` names is gone, when it is older than SNAPSHOT_MAX_AGE_MS, or when its pid is this very
 * process's and it was made before this process started (a pid given out again). A directory with no
 * readable `run.json` is a snapshot only when it holds nothing but what a snapshot holds (a run killed in
 * its first instant, a removal cut off before its last step), and is dead when it has stood unchanged for
 * SNAPSHOT_UNMARKED_GRACE_MS; any other directory, file or link under `base` is somebody else's and is
 * never touched. Never throws: what cannot be removed is reported and tried again by the next run.
 */
export function cleanDeadSnapshots(base: string, o: { now?: number; alive?: (pid: number) => boolean } = {}): Cleaning {
  const now = o.now ?? Date.now();
  const alive = o.alive ?? processAlive;
  const processStartMs = Date.now() - process.uptime() * 1000;
  const out: Cleaning = { removed: [], kept: [], failed: [] };
  for (const name of namesIn(base).sort()) {
    const dir = path.join(base, name);
    try {
      const st = lstatOrNull(dir);
      // Only real directories are snapshots; anything else under here is not the harness's and is not touched.
      if (!st || st.isSymbolicLink() || !st.isDirectory()) continue;
      let run: { pid?: unknown; startedMs?: unknown } | null = null;
      try {
        run = JSON.parse(fs.readFileSync(path.join(dir, RUN_FILE), 'utf8')) as { pid?: unknown; startedMs?: unknown };
      } catch {
        run = null;
      }
      let dead: boolean;
      if (run && typeof run.pid === 'number' && typeof run.startedMs === 'number') {
        const reused = run.pid === process.pid && run.startedMs < processStartMs - 5000;
        dead = reused || !alive(run.pid) || now - run.startedMs > SNAPSHOT_MAX_AGE_MS;
      } else {
        if (!namesIn(dir).every((entry) => SNAPSHOT_ENTRIES.includes(entry))) continue;
        dead = now - st.mtimeMs > SNAPSHOT_UNMARKED_GRACE_MS;
      }
      if (!dead) {
        out.kept.push(name);
        continue;
      }
      removeSnapshot(dir);
      out.removed.push(name);
    } catch (e) {
      out.failed.push(`${name}: ${messageOf(e)}`);
    }
  }
  return out;
}

export type DifferenceState = 'modified' | 'deleted' | 'untracked' | 'added';

export interface TreeDifference {
  state: DifferenceState;
  /** Relative to the repository, forward slashes. */
  path: string;
}

/**
 * Where the working tree differs from commit `sha`: tracked files that are modified or deleted (staged or
 * not), files added to the index and never committed, and untracked files that git does not ignore. Sorted
 * by path. For HEAD this is what is uncommitted.
 */
export function workingTreeDifferences(repoRoot: string, sha: string): TreeDifference[] {
  const found = new Map<string, DifferenceState>();
  const diff = git(repoRoot, ['diff', '--name-status', '--no-renames', '-z', sha, '--']).split('\0');
  for (let i = 0; i + 1 < diff.length; i += 2) {
    const code = diff[i]!.charAt(0);
    found.set(diff[i + 1]!, code === 'D' ? 'deleted' : code === 'A' ? 'added' : 'modified');
  }
  for (const file of git(repoRoot, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0')) {
    if (file === '') continue;
    // In the commit, taken out of the index and still on disk: it differs or it does not, and it is not served either way.
    found.set(file, found.get(file) === 'deleted' ? 'modified' : 'untracked');
  }
  return [...found].map(([p, state]) => ({ state, path: p })).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/**
 * The paths a page is made of (a trailing slash is a directory): the app's page, the source, the labs, the
 * static assets and the definitions; the one page outside the labs (tests/browser/net/net.spec.ts: its
 * page, its modules and the fixtures it fetches); and what the page server itself is made of. Unit tests
 * and specs that live among them are not page content.
 */
export const SERVED_PATHS: readonly string[] = [
  'index.html',
  'src/',
  'labs/',
  'public/',
  'data/defs/',
  'tests/browser/net/runner.html',
  'tests/browser/net/runner.ts',
  'tests/unit/net/cases/',
  'tests/unit/net/fixtures/',
  'vite.config.ts',
  'tsconfig.json',
  'tools/server/',
  'tools/dev/stackEndpointsPlugin.ts',
];

/** Whether a page can load this file: it is under SERVED_PATHS, or it is one of `modules` (the files of the modules the run's pages import). */
export function isServedPath(file: string, modules: ReadonlySet<string> = new Set()): boolean {
  if (modules.has(file)) return true;
  if (/\.(test|spec)\.ts$/.test(file)) return false;
  return SERVED_PATHS.some((p) => (p.endsWith('/') ? file.startsWith(p) : file === p));
}

/** At most this many files are named in the header; the rest is a count. */
export const HEADER_FILES_MAX = 300;
const SUBJECT_MAX = 120;

const subjectOf = (c: CommitInfo): string => (c.subject.length > SUBJECT_MAX ? `${c.subject.slice(0, SUBJECT_MAX)}...` : c.subject);

export interface ServeHeader {
  serve: ServeMode;
  /** The commit the pages are a snapshot of. With `worktree` there is none and this is HEAD. */
  commit: CommitInfo;
  /** HEAD when the run started. */
  head: CommitInfo;
  /** The snapshot (null with `worktree`): its directory relative to the repository, its file count, what is linked, what making it took. */
  snapshot: { dir: string; files: number; links: readonly string[]; ms: number } | null;
  /** Where the working tree differs from `commit` (workingTreeDifferences). */
  differences: readonly TreeDifference[];
  /** Files of the modules the pages import, relative to the repository (beside SERVED_PATHS). */
  modules?: ReadonlySet<string>;
}

/**
 * THE HEADER OF A RUN: one block of lines, each starting with `[harness] `, printed before the first test.
 * It names the commit the pages are (full sha and subject), says that the specs come from the working tree,
 * and lists, one file a line under one tag, the files that pages load and that differ between the working
 * tree and the commit: `NOT SERVED (uncommitted)` when the pages are the commit (a builder whose own change
 * is missing from the page finds it here), `SERVED UNCOMMITTED` when the working tree is served.
 */
export function serveHeader(h: ServeHeader): string[] {
  const lines: string[] = [];
  const modules = h.modules ?? new Set<string>();
  const differ = h.differences.filter((d) => isServedPath(d.path, modules));
  const list = (tag: string): void => {
    for (const d of differ.slice(0, HEADER_FILES_MAX)) lines.push(`${tag}: ${d.state} ${d.path}`);
    if (differ.length > HEADER_FILES_MAX) lines.push(`${tag}: ... and ${differ.length - HEADER_FILES_MAX} more (git status --short)`);
  };
  if (h.serve === 'head') {
    const isHead = h.commit.sha === h.head.sha;
    lines.push(`PAGES SERVED: commit ${h.commit.sha} "${subjectOf(h.commit)}" - ${isHead ? 'a snapshot of HEAD, not the working tree' : `a snapshot of that commit, WHICH IS NOT HEAD (HEAD is ${h.head.sha} "${subjectOf(h.head)}"), and not the working tree`}`);
    if (h.snapshot) lines.push(`SNAPSHOT: ${h.snapshot.dir} (the ${h.snapshot.files} files of the commit; linked, not copied: ${h.snapshot.links.join(', ')}), made in ${(h.snapshot.ms / 1000).toFixed(1)} s, removed when the run ends`);
    lines.push('specs from the working tree: the spec files, their helpers and the reference images are read from disk as they are, uncommitted changes included');
    const tag = isHead ? 'NOT SERVED (uncommitted)' : 'NOT SERVED (not in the served commit)';
    if (differ.length === 0) lines.push(`${tag}: nothing - no file that pages load differs between the working tree and the commit`);
    else {
      lines.push(`${tag}: ${differ.length} file(s) that pages load differ between the working tree and the commit. The pages have the commit's: a change of yours in this list is NOT in this run${isHead ? ' until you commit it' : ''}`);
      list(tag);
    }
  } else {
    lines.push(`PAGES SERVED: THE WORKING TREE, NOT A COMMIT (${SERVE_SWITCH}=worktree). HEAD is ${h.head.sha} "${subjectOf(h.head)}"`);
    lines.push("THE WORKING TREE IS SERVED AS IT STOOD WHEN THIS RUN STARTED, EVERY BUILDER'S UNCOMMITTED WORK INCLUDED. A result of this run says nothing about a commit, and the lead's gates (reference images, custody, budget comparison) refuse it");
    lines.push('specs from the working tree, like the pages');
    const tag = 'SERVED UNCOMMITTED';
    if (differ.length === 0) lines.push(`${tag}: nothing - no file that pages load differs between the working tree and HEAD at this moment`);
    else {
      lines.push(`${tag}: ${differ.length} file(s) that pages load differ between the working tree and HEAD, and ARE IN THE PAGES of this run`);
      list(tag);
    }
  }
  return lines.map((l) => `[harness] ${l}`);
}

/**
 * THE LEAD'S GATES, which state something about a commit and therefore refuse a run whose pages are the
 * working tree: the reference images (their recording and the gate that compares them, one spec), the
 * custody check of the pages' look, and the budget table when it is compared with its baseline or recorded.
 */
const LEAD_GATES: readonly { spec: string; what: string; when: (env: Readonly<Record<string, string | undefined>>) => boolean }[] = [
  { spec: 'tests/browser/shell/baselines.record.spec.ts', what: 'The reference images (their recording, and the gate that compares every one of them)', when: () => true },
  { spec: 'tests/browser/shell/baseline-look.spec.ts', what: "The custody check of the reference images' pages", when: () => true },
  { spec: 'tests/browser/integration/budget.perf.spec.ts', what: 'The budget table against its baseline (BUDGET_COMPARE) and its recording (BUDGET_RECORD)', when: (env) => Boolean(env['BUDGET_COMPARE']) || Boolean(env['BUDGET_RECORD']) },
];

/**
 * Why the test file `specFile` may not run under this environment, or null when it may: a gate of the lead
 * fails at once, with this message, while HARNESS_SERVE=worktree is set. Called for every test by the
 * `test` of harness.ts, before the test's own first line.
 */
export function gateRefusal(specFile: string, env: Readonly<Record<string, string | undefined>>): string | null {
  let mode: ServeMode;
  try {
    mode = serveMode(env[SERVE_SWITCH]);
  } catch {
    return null; // globalSetup has refused the value already, with its own message
  }
  if (mode !== 'worktree') return null;
  const file = slashes(specFile);
  const gate = LEAD_GATES.find((g) => file.endsWith(g.spec) && g.when(env));
  if (!gate) return null;
  return `REFUSED: ${gate.what} is a gate of the lead, and with ${SERVE_SWITCH}=worktree the pages of this run are THE WORKING TREE, not a commit. A gate, a recording and a custody check state something about a commit: run it without ${SERVE_SWITCH}, from a committed state (the pages are then a snapshot of HEAD; PACKAGE_RULES 14a).`;
}
