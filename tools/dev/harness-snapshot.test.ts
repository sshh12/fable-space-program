/**
 * The snapshot a browser run's pages are served from (tests/browser/snapshot.ts, lead-owned), on this
 * machine, without a browser and without a server: a repository of its own under the OS temporary directory
 * with a committed state, uncommitted changes on top (a modified, a deleted and an untracked file) and
 * git-ignored directories that stand for node_modules and the baked data. Shown here:
 *  - the snapshot is the commit and not the working tree, and what git ignores is LINKED into it;
 *  - nothing is registered in the repository and its index is not touched;
 *  - a removal takes the links away first, as links, and leaves their targets as they were, also for a
 *    link nobody told it about; it never walks through one;
 *  - a setup that cannot link what it needs fails with the path's name and leaves nothing behind;
 *  - the snapshot of a run that was killed is removed by the next setup, a live run's is kept;
 *  - the header of a run, word for word, for both ways of serving; and which specs refuse the escape.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cleanDeadSnapshots,
  commitInfo,
  findLinks,
  gateRefusal,
  HEADER_FILES_MAX,
  isServedPath,
  LINKED_PATHS,
  makeSnapshot,
  processAlive,
  removeLink,
  removeSnapshot,
  RUN_FILE,
  serveHeader,
  serveMode,
  SNAPSHOT_DIR,
  SNAPSHOT_MAX_AGE_MS,
  SNAPSHOT_UNMARKED_GRACE_MS,
  workingTreeDifferences,
  type CommitInfo,
  type LinkedPath,
  type TreeDifference,
} from '../../tests/browser/snapshot';

let base = '';
let repo = '';
let first: CommitInfo;
let head: CommitInfo;

const LINKS: readonly LinkedPath[] = [
  { path: 'node_modules', why: 'the packages' },
  { path: 'data/tiles', why: 'the tiles' },
  { path: 'out/screens', why: 'the stills', create: true },
];
const BINARY = Buffer.from([0x89, 0x50, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0xff]);
const FIRST_KEEP = 'export const keep = 1;\n';
const SECOND_KEEP = 'export const keep = 2;\n';
const COMMITTED_A = 'export const a = "committed";\n';

/** git in the temporary repository, and nowhere above it. */
function git(...args: string[]): string {
  if (!fs.existsSync(path.join(repo, '.git'))) throw new Error('the temporary repository is not there: no git command is run');
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CEILING_DIRECTORIES: base } });
}
const write = (file: string, content: string | Buffer): void => {
  fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  fs.writeFileSync(path.join(repo, file), content);
};
const read = (root: string, file: string): string => fs.readFileSync(path.join(root, file), 'utf8');
const snapshots = (): string => path.join(repo, SNAPSHOT_DIR);
/** The ignored directories of the working tree, as a list of every file with its content: what a removal must leave alone. */
function ignoredState(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(`${path.relative(repo, p).replaceAll('\\', '/')}=${fs.readFileSync(p, 'utf8')}`);
    }
  };
  for (const dir of ['node_modules', 'data/tiles']) walk(path.join(repo, dir));
  return out.sort();
}

beforeAll(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'fsp-harness-snapshot-'));
  repo = path.join(base, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo, env: { ...process.env, GIT_CEILING_DIRECTORIES: base } });
  git('config', 'user.email', 'harness@example.invalid');
  git('config', 'user.name', 'harness');
  git('config', 'commit.gpgsign', 'false');
  write('.gitattributes', '* text=auto eol=lf\n');
  write('.gitignore', 'node_modules/\ndata/tiles/\nout/\n');
  write('index.html', '<!doctype html><title>committed</title>\n');
  write('src/a.ts', COMMITTED_A);
  write('src/gone.ts', 'export const gone = true;\n');
  write('src/keep.ts', FIRST_KEEP);
  write('labs/x/index.html', '<!doctype html>\n');
  write('public/assets/p.bin', BINARY);
  write('docs/note.md', 'a note\n');
  write('tests/browser/x.spec.ts', 'export {};\n');
  // What git ignores and the server needs at run time.
  write('node_modules/pkg/index.js', 'module.exports = "the package";\n');
  write('data/tiles/earth/manifest.json', '{"contentHash":"abc"}');
  git('add', '.');
  git('commit', '-q', '-m', 'first');
  first = commitInfo(repo);
  write('src/keep.ts', SECOND_KEEP);
  git('add', 'src/keep.ts');
  git('commit', '-q', '-m', 'second: the commit a run serves');
  head = commitInfo(repo);
  // Other builders' work, saved and not committed: a modified, a deleted and an untracked file that pages load, and two that they do not.
  write('src/a.ts', 'export const a = "saved, not committed";\n');
  fs.unlinkSync(path.join(repo, 'src/gone.ts'));
  write('src/new.ts', 'export const fresh = true;\n');
  write('docs/draft.md', 'a draft\n');
  write('tests/browser/x.spec.ts', 'export const changed = true;\n');
});

afterAll(() => {
  if (base === '' || !fs.existsSync(base)) return;
  // Whatever a failed test left: links first, as links. Only then is the temporary directory deleted.
  for (const name of fs.existsSync(snapshots()) ? fs.readdirSync(snapshots()) : []) {
    const dir = path.join(snapshots(), name);
    if (fs.lstatSync(dir).isSymbolicLink()) removeLink(dir);
    else if (fs.lstatSync(dir).isDirectory()) removeSnapshot(dir);
  }
  if (findLinks(base).length > 0) throw new Error(`links are left under ${base}: it is not deleted`);
  fs.rmSync(base, { recursive: true, force: true });
});

describe('commitInfo', () => {
  it('gives the full sha and the subject of HEAD, of any other commit, and fails on no commit', () => {
    expect(head.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(head.subject).toBe('second: the commit a run serves');
    expect(first.subject).toBe('first');
    expect(commitInfo(repo, first.sha.slice(0, 10))).toEqual(first);
    expect(() => commitInfo(repo, 'no-such-branch')).toThrow();
  });
});

describe('the snapshot of a commit', () => {
  it('holds the commit and not the working tree, links what git ignores, and registers nothing in the repository', () => {
    const statusBefore = git('status', '--porcelain');
    const indexBefore = fs.readFileSync(path.join(repo, '.git', 'index'));
    const snap = makeSnapshot({ repoRoot: repo, runId: 'run-a', sha: head.sha, links: LINKS });
    try {
      expect(snap.runDir).toBe(path.join(repo, 'out', 'scratch', 'harness', 'run-a'));
      expect(snap.root).toBe(path.join(snap.runDir, 'tree'));
      // The commit: the committed text of the modified file, the deleted file, no untracked file, bytes untouched.
      expect(read(snap.root, 'src/a.ts')).toBe(COMMITTED_A);
      expect(read(snap.root, 'src/gone.ts')).toBe('export const gone = true;\n');
      expect(read(snap.root, 'src/keep.ts')).toBe(SECOND_KEEP);
      expect(read(snap.root, 'tests/browser/x.spec.ts')).toBe('export {};\n');
      expect(fs.existsSync(path.join(snap.root, 'src/new.ts'))).toBe(false);
      expect(fs.existsSync(path.join(snap.root, 'docs/draft.md'))).toBe(false);
      expect(fs.readFileSync(path.join(snap.root, 'public/assets/p.bin')).equals(BINARY)).toBe(true);
      const tracked = git('ls-tree', '-r', '--name-only', head.sha).trim().split('\n');
      expect(snap.files).toBe(tracked.length);
      for (const f of tracked) expect(fs.lstatSync(path.join(snap.root, f)).isFile(), f).toBe(true);
      // The links: links, to the working tree's directories, and what is behind them is readable through them.
      expect(snap.links.map((l) => l.path)).toEqual(['node_modules', 'data/tiles', 'out/screens']);
      for (const l of snap.links) {
        const st = fs.lstatSync(l.link);
        expect(st.isSymbolicLink(), l.path).toBe(true);
        expect(st.isDirectory(), l.path).toBe(false);
        expect(fs.realpathSync(l.link)).toBe(fs.realpathSync(path.join(repo, l.path)));
      }
      expect(findLinks(snap.runDir)).toEqual(snap.links.map((l) => l.link).sort());
      expect(read(snap.root, 'node_modules/pkg/index.js')).toBe('module.exports = "the package";\n');
      expect(read(snap.root, 'data/tiles/earth/manifest.json')).toBe('{"contentHash":"abc"}');
      // An output directory of the harness's own is made when it is not there yet.
      expect(fs.statSync(path.join(repo, 'out', 'screens')).isDirectory()).toBe(true);
      // The run names itself, for the next run's cleaning.
      const run = JSON.parse(read(snap.runDir, RUN_FILE)) as { pid: number; sha: string; links: string[] };
      expect(run.pid).toBe(process.pid);
      expect(run.sha).toBe(head.sha);
      expect(run.links).toEqual(['node_modules', 'data/tiles', 'out/screens']);
      expect(fs.readdirSync(snap.runDir).sort()).toEqual([RUN_FILE, 'tree']);
      // Nothing of it is in the repository: no worktree, the index as it was, no lock, the same status.
      expect(git('worktree', 'list', '--porcelain').match(/^worktree /gm)).toHaveLength(1);
      expect(fs.existsSync(path.join(repo, '.git', 'worktrees'))).toBe(false);
      expect(fs.readFileSync(path.join(repo, '.git', 'index')).equals(indexBefore)).toBe(true);
      expect(fs.existsSync(path.join(repo, '.git', 'index.lock'))).toBe(false);
      expect(git('status', '--porcelain')).toBe(statusBefore);
      expect(() => makeSnapshot({ repoRoot: repo, runId: 'run-a', sha: head.sha, links: LINKS })).toThrow(/exists already/);
    } finally {
      const ignored = ignoredState();
      const removal = removeSnapshot(snap.runDir);
      // The links went first, each as a link; then the commit's files; the targets are as they were.
      expect(removal.links).toEqual(snap.links.map((l) => l.link).sort());
      expect(removal.files).toBe(snap.files);
      expect(fs.existsSync(snap.runDir)).toBe(false);
      expect(ignoredState()).toEqual(ignored);
      expect(ignored).toEqual(['data/tiles/earth/manifest.json={"contentHash":"abc"}', 'node_modules/pkg/index.js=module.exports = "the package";\n']);
      expect(fs.statSync(path.join(repo, 'out', 'screens')).isDirectory()).toBe(true);
      // The working tree's own uncommitted state was never touched.
      expect(read(repo, 'src/a.ts')).toBe('export const a = "saved, not committed";\n');
      expect(removeSnapshot(snap.runDir)).toEqual({ links: [], files: 0, ms: 0 });
    }
  });

  it('is of the commit that is named, also when that is not HEAD', () => {
    const snap = makeSnapshot({ repoRoot: repo, runId: 'run-first', sha: first.sha, links: LINKS });
    try {
      expect(read(snap.root, 'src/keep.ts')).toBe(FIRST_KEEP);
      expect(snap.sha).toBe(first.sha);
    } finally {
      removeSnapshot(snap.runDir);
    }
    expect(fs.existsSync(snap.runDir)).toBe(false);
  });

  it('a link nobody listed, deep in the snapshot, is removed as a link and never walked through', () => {
    const outside = path.join(base, 'outside');
    fs.mkdirSync(path.join(outside, 'deep'), { recursive: true });
    fs.writeFileSync(path.join(outside, 'deep', 'precious.txt'), 'intact');
    const snap = makeSnapshot({ repoRoot: repo, runId: 'run-planted', sha: head.sha, links: LINKS });
    const planted = path.join(snap.root, 'src', 'planted');
    fs.symlinkSync(outside, planted, 'junction');
    expect(read(planted, 'deep/precious.txt')).toBe('intact');
    const removal = removeSnapshot(snap.runDir);
    expect(removal.links).toContain(planted);
    expect(removal.links).toHaveLength(LINKS.length + 1);
    expect(fs.existsSync(snap.runDir)).toBe(false);
    expect(fs.readFileSync(path.join(outside, 'deep', 'precious.txt'), 'utf8')).toBe('intact');
    // removeLink refuses what is not a link, and leaves it.
    expect(() => removeLink(outside)).toThrow(/is not a link/);
    expect(() => removeLink(path.join(outside, 'deep', 'precious.txt'))).toThrow(/is not a link/);
    expect(fs.readFileSync(path.join(outside, 'deep', 'precious.txt'), 'utf8')).toBe('intact');
    // A snapshot directory that is itself a link is refused, and what it points at is left.
    const asLink = path.join(base, 'a-link-to-outside');
    fs.symlinkSync(outside, asLink, 'junction');
    expect(() => removeSnapshot(asLink)).toThrow(/is not a snapshot directory/);
    removeLink(asLink);
    expect(fs.existsSync(asLink)).toBe(false);
    expect(fs.readFileSync(path.join(outside, 'deep', 'precious.txt'), 'utf8')).toBe('intact');
  });

  it('fails with the path named, and leaves nothing behind, when a path it must link is not in the working tree', () => {
    const ignored = ignoredState();
    expect(() => makeSnapshot({ repoRoot: repo, runId: 'run-missing', sha: head.sha, links: [...LINKS, { path: 'data/sky', why: 'the baked star maps, served at /sky' }] })).toThrow(/data\/sky is not in the working tree .*the page server needs it: the baked star maps, served at \/sky/);
    expect(fs.existsSync(path.join(snapshots(), 'run-missing'))).toBe(false);
    expect(findLinks(snapshots())).toEqual([]);
    expect(ignoredState()).toEqual(ignored);
  });

  it('refuses a commit that tracks files where a link must stand, and leaves nothing behind', () => {
    expect(() => makeSnapshot({ repoRoot: repo, runId: 'run-clash', sha: head.sha, links: [{ path: 'src', why: 'nothing' }] })).toThrow(/tracks files under src/);
    expect(fs.existsSync(path.join(snapshots(), 'run-clash'))).toBe(false);
    expect(read(repo, 'src/a.ts')).toBe('export const a = "saved, not committed";\n');
  });

  it('the real list of links names the directories the page server reads and git ignores', () => {
    expect(LINKED_PATHS.map((l) => l.path)).toEqual(['node_modules', 'data/tiles', 'data/sky', 'out/screens']);
    expect(LINKED_PATHS.filter((l) => l.create).map((l) => l.path)).toEqual(['out/screens']);
    expect(SNAPSHOT_DIR).toBe('out/scratch/harness');
  });
});

describe('a run that was killed', () => {
  it('leaves a snapshot that the next setup removes, links first; the snapshot of a live run is kept', () => {
    const ignored = ignoredState();
    const killed = makeSnapshot({ repoRoot: repo, runId: 'run-killed', sha: head.sha, links: LINKS });
    const live = makeSnapshot({ repoRoot: repo, runId: 'run-live', sha: head.sha, links: LINKS });
    // The killed run's process is gone: a process that has really exited.
    const gone = spawnSync(process.execPath, ['-e', '']).pid;
    expect(processAlive(process.pid)).toBe(true);
    expect(processAlive(gone)).toBe(false);
    fs.writeFileSync(path.join(killed.runDir, RUN_FILE), JSON.stringify({ pid: gone, startedMs: Date.now() - 60_000, sha: head.sha }));
    expect(findLinks(killed.runDir)).toHaveLength(LINKS.length);
    const cleaning = cleanDeadSnapshots(snapshots());
    expect(cleaning).toEqual({ removed: ['run-killed'], kept: ['run-live'], failed: [] });
    expect(fs.existsSync(killed.runDir)).toBe(false);
    expect(findLinks(live.runDir)).toHaveLength(LINKS.length);
    expect(read(live.root, 'node_modules/pkg/index.js')).toBe('module.exports = "the package";\n');
    expect(ignoredState()).toEqual(ignored);
    // A second look finds nothing more to do.
    expect(cleanDeadSnapshots(snapshots())).toEqual({ removed: [], kept: ['run-live'], failed: [] });
    removeSnapshot(live.runDir);
    expect(fs.readdirSync(snapshots())).toEqual([]);
    expect(ignoredState()).toEqual(ignored);
  });

  it('a snapshot older than any run is dead whoever has its pid now; so is one that carries this process\'s pid from before this process', () => {
    const old = makeSnapshot({ repoRoot: repo, runId: 'run-old', sha: head.sha, links: LINKS });
    const now = Date.now();
    expect(cleanDeadSnapshots(snapshots(), { alive: () => true, now })).toEqual({ removed: [], kept: ['run-old'], failed: [] });
    expect(cleanDeadSnapshots(snapshots(), { alive: () => true, now: now + SNAPSHOT_MAX_AGE_MS + 60_000 })).toEqual({ removed: ['run-old'], kept: [], failed: [] });
    const reused = makeSnapshot({ repoRoot: repo, runId: 'run-reused-pid', sha: head.sha, links: LINKS });
    fs.writeFileSync(path.join(reused.runDir, RUN_FILE), JSON.stringify({ pid: process.pid, startedMs: Date.now() - process.uptime() * 1000 - 3_600_000, sha: head.sha }));
    expect(cleanDeadSnapshots(snapshots())).toEqual({ removed: ['run-reused-pid'], kept: [], failed: [] });
    expect(fs.readdirSync(snapshots())).toEqual([]);
  });

  it('a half-made snapshot without run.json is left for a minute and then removed; a file, a link or somebody else\'s directory under the snapshots is never touched', () => {
    const unmarked = path.join(snapshots(), 'run-unmarked');
    fs.mkdirSync(path.join(unmarked, 'tree', 'src'), { recursive: true });
    fs.writeFileSync(path.join(unmarked, 'tree', 'src', 'half.ts'), 'half written');
    fs.symlinkSync(path.join(repo, 'node_modules'), path.join(unmarked, 'tree', 'node_modules'), 'junction');
    const outside = path.join(base, 'outside-2');
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, 'precious.txt'), 'intact');
    fs.writeFileSync(path.join(snapshots(), 'a-note.txt'), 'not a snapshot');
    const foreignLink = path.join(snapshots(), 'a-link');
    fs.symlinkSync(outside, foreignLink, 'junction');
    // A directory that is not a snapshot: no run.json, and something in it that a snapshot never holds.
    const foreign = path.join(snapshots(), 'somebody-elses');
    fs.mkdirSync(path.join(foreign, 'tree'), { recursive: true });
    fs.writeFileSync(path.join(foreign, 'notes.txt'), 'kept');
    const now = Date.now();
    expect(cleanDeadSnapshots(snapshots(), { now })).toEqual({ removed: [], kept: ['run-unmarked'], failed: [] });
    expect(cleanDeadSnapshots(snapshots(), { now: now + SNAPSHOT_UNMARKED_GRACE_MS + 5_000 })).toEqual({ removed: ['run-unmarked'], kept: [], failed: [] });
    expect(cleanDeadSnapshots(snapshots(), { now: now + 10 * SNAPSHOT_MAX_AGE_MS, alive: () => false })).toEqual({ removed: [], kept: [], failed: [] });
    expect(fs.existsSync(unmarked)).toBe(false);
    expect(read(repo, 'node_modules/pkg/index.js')).toBe('module.exports = "the package";\n');
    expect(fs.readdirSync(snapshots()).sort()).toEqual(['a-link', 'a-note.txt', 'somebody-elses']);
    expect(fs.readFileSync(path.join(foreign, 'notes.txt'), 'utf8')).toBe('kept');
    expect(fs.readFileSync(path.join(outside, 'precious.txt'), 'utf8')).toBe('intact');
    removeLink(foreignLink);
    fs.unlinkSync(path.join(snapshots(), 'a-note.txt'));
    fs.unlinkSync(path.join(foreign, 'notes.txt'));
    fs.rmdirSync(path.join(foreign, 'tree'));
    fs.rmdirSync(foreign);
    expect(fs.readFileSync(path.join(outside, 'precious.txt'), 'utf8')).toBe('intact');
  });
});

describe('where the working tree differs from the commit', () => {
  it('names the modified, the deleted and the untracked files, and nothing that git ignores', () => {
    expect(workingTreeDifferences(repo, head.sha)).toEqual<TreeDifference[]>([
      { state: 'untracked', path: 'docs/draft.md' },
      { state: 'modified', path: 'src/a.ts' },
      { state: 'deleted', path: 'src/gone.ts' },
      { state: 'untracked', path: 'src/new.ts' },
      { state: 'modified', path: 'tests/browser/x.spec.ts' },
    ]);
    // Against the first commit, the file the second commit changed differs too.
    expect(workingTreeDifferences(repo, first.sha).map((d) => `${d.state} ${d.path}`)).toContain('modified src/keep.ts');
  });

  it('a file pages load is under the served paths or is a module the pages import; a spec or a unit test is neither', () => {
    for (const f of ['index.html', 'src/render/core/renderer.ts', 'labs/integration/main.ts', 'labs/x/index.html', 'public/assets/ui/cards/cards.json', 'data/defs/vehicles/a.json', 'tests/browser/net/runner.ts', 'tests/unit/net/fixtures/a.bin', 'vite.config.ts', 'tools/server/dataPlugin.ts']) expect(isServedPath(f), f).toBe(true);
    for (const f of ['docs/STATUS.md', 'tests/browser/harness.ts', 'tests/browser/shell/shell.spec.ts', 'src/core/defs/loader.test.ts', 'tools/server/dataPlugin.test.ts', 'tools/dev/heavy.mjs', 'data/staged/bodies/x.json', 'indexXhtml', 'src', 'package.json']) expect(isServedPath(f), f).toBe(false);
    expect(isServedPath('tests/unit/fakes/fakeSim.ts')).toBe(false);
    expect(isServedPath('tests/unit/fakes/fakeSim.ts', new Set(['tests/unit/fakes/fakeSim.ts']))).toBe(true);
  });
});

describe('the header of a run', () => {
  const snapshot = { dir: 'out/scratch/harness/1796232145146-42172/tree', files: 2484, links: ['node_modules', 'data/tiles', 'data/sky', 'out/screens'], ms: 2043 };

  it('for a snapshot of HEAD: the commit served, the specs from the working tree, and the uncommitted files as NOT SERVED', () => {
    const lines = serveHeader({ serve: 'head', commit: head, head, snapshot, differences: workingTreeDifferences(repo, head.sha) });
    expect(lines).toEqual([
      `[harness] PAGES SERVED: commit ${head.sha} "second: the commit a run serves" - a snapshot of HEAD, not the working tree`,
      '[harness] SNAPSHOT: out/scratch/harness/1796232145146-42172/tree (the 2484 files of the commit; linked, not copied: node_modules, data/tiles, data/sky, out/screens), made in 2.0 s, removed when the run ends',
      '[harness] specs from the working tree: the spec files, their helpers and the reference images are read from disk as they are, uncommitted changes included',
      '[harness] NOT SERVED (uncommitted): 3 file(s) that pages load differ between the working tree and the commit. The pages have the commit\'s: a change of yours in this list is NOT in this run until you commit it',
      '[harness] NOT SERVED (uncommitted): modified src/a.ts',
      '[harness] NOT SERVED (uncommitted): deleted src/gone.ts',
      '[harness] NOT SERVED (uncommitted): untracked src/new.ts',
    ]);
  });

  it('for a snapshot of HEAD with nothing uncommitted in what pages load', () => {
    const lines = serveHeader({ serve: 'head', commit: head, head, snapshot, differences: [{ state: 'modified', path: 'docs/STATUS.md' }, { state: 'untracked', path: 'tests/browser/menu/new.spec.ts' }] });
    expect(lines.slice(3)).toEqual(['[harness] NOT SERVED (uncommitted): nothing - no file that pages load differs between the working tree and the commit']);
  });

  it('for the working tree: said in capitals, with the uncommitted files that ARE in the pages', () => {
    const lines = serveHeader({ serve: 'worktree', commit: head, head, snapshot: null, differences: workingTreeDifferences(repo, head.sha) });
    expect(lines).toEqual([
      `[harness] PAGES SERVED: THE WORKING TREE, NOT A COMMIT (HARNESS_SERVE=worktree). HEAD is ${head.sha} "second: the commit a run serves"`,
      "[harness] THE WORKING TREE IS SERVED AS IT STOOD WHEN THIS RUN STARTED, EVERY BUILDER'S UNCOMMITTED WORK INCLUDED. A result of this run says nothing about a commit, and the lead's gates (reference images, custody, budget comparison) refuse it",
      '[harness] specs from the working tree, like the pages',
      '[harness] SERVED UNCOMMITTED: 3 file(s) that pages load differ between the working tree and HEAD, and ARE IN THE PAGES of this run',
      '[harness] SERVED UNCOMMITTED: modified src/a.ts',
      '[harness] SERVED UNCOMMITTED: deleted src/gone.ts',
      '[harness] SERVED UNCOMMITTED: untracked src/new.ts',
    ]);
    expect(serveHeader({ serve: 'worktree', commit: head, head, snapshot: null, differences: [] }).slice(3)).toEqual(['[harness] SERVED UNCOMMITTED: nothing - no file that pages load differs between the working tree and HEAD at this moment']);
  });

  it('a module the pages import is listed wherever it lives; a commit that is not HEAD is said to be so', () => {
    const differences: TreeDifference[] = [{ state: 'modified', path: 'tests/unit/fakes/fakeSim.ts' }];
    expect(serveHeader({ serve: 'head', commit: head, head, snapshot, differences }).slice(3)).toEqual(['[harness] NOT SERVED (uncommitted): nothing - no file that pages load differs between the working tree and the commit']);
    expect(serveHeader({ serve: 'head', commit: head, head, snapshot, differences, modules: new Set(['tests/unit/fakes/fakeSim.ts']) }).slice(4)).toEqual(['[harness] NOT SERVED (uncommitted): modified tests/unit/fakes/fakeSim.ts']);
    const older = serveHeader({ serve: 'head', commit: first, head, snapshot, differences: workingTreeDifferences(repo, first.sha) });
    expect(older[0]).toBe(`[harness] PAGES SERVED: commit ${first.sha} "first" - a snapshot of that commit, WHICH IS NOT HEAD (HEAD is ${head.sha} "second: the commit a run serves"), and not the working tree`);
    expect(older.slice(3)).toEqual([
      '[harness] NOT SERVED (not in the served commit): 4 file(s) that pages load differ between the working tree and the commit. The pages have the commit\'s: a change of yours in this list is NOT in this run',
      '[harness] NOT SERVED (not in the served commit): modified src/a.ts',
      '[harness] NOT SERVED (not in the served commit): deleted src/gone.ts',
      '[harness] NOT SERVED (not in the served commit): modified src/keep.ts',
      '[harness] NOT SERVED (not in the served commit): untracked src/new.ts',
    ]);
  });

  it('a long subject is cut, and beyond the limit the files are counted', () => {
    const long: CommitInfo = { sha: head.sha, subject: 'x'.repeat(500) };
    expect(serveHeader({ serve: 'head', commit: long, head: long, snapshot, differences: [] })[0]).toBe(`[harness] PAGES SERVED: commit ${head.sha} "${'x'.repeat(120)}..." - a snapshot of HEAD, not the working tree`);
    const many: TreeDifference[] = Array.from({ length: HEADER_FILES_MAX + 7 }, (_, i) => ({ state: 'modified', path: `src/f${String(i).padStart(4, '0')}.ts` }));
    const lines = serveHeader({ serve: 'head', commit: head, head, snapshot, differences: many });
    expect(lines).toHaveLength(3 + 1 + HEADER_FILES_MAX + 1);
    expect(lines[lines.length - 1]).toBe('[harness] NOT SERVED (uncommitted): ... and 7 more (git status --short)');
    expect(lines.every((l) => l.startsWith('[harness] '))).toBe(true);
  });
});

describe('the switch and the gates that refuse it', () => {
  it('HARNESS_SERVE is nothing, head or worktree; anything else is refused with both spellings named', () => {
    expect(serveMode(undefined)).toBe('head');
    expect(serveMode('')).toBe('head');
    expect(serveMode('head')).toBe('head');
    expect(serveMode('worktree')).toBe('worktree');
    expect(serveMode(' WorkTree ')).toBe('worktree');
    expect(() => serveMode('tree')).toThrow(/HARNESS_SERVE="tree" is not understood: leave it unset .* or set HARNESS_SERVE=worktree/);
    expect(() => serveMode('1')).toThrow(/not understood/);
  });

  it('the reference images, their custody check and the budget comparison refuse a served working tree; nothing else does', () => {
    const escape = { HARNESS_SERVE: 'worktree' };
    const record = gateRefusal('C:\\dev\\repo\\tests\\browser\\shell\\baselines.record.spec.ts', escape);
    expect(record).toMatch(/^REFUSED: The reference images \(their recording, and the gate that compares every one of them\) is a gate of the lead, and with HARNESS_SERVE=worktree the pages of this run are THE WORKING TREE, not a commit\./);
    expect(record).toMatch(/run it without HARNESS_SERVE, from a committed state/);
    expect(gateRefusal('/repo/tests/browser/shell/baselines.record.spec.ts', { ...escape, BASELINE_RECORD: 'lead, today, why' })).toMatch(/^REFUSED: The reference images/);
    expect(gateRefusal('/repo/tests/browser/shell/baseline-look.spec.ts', { ...escape, BASELINE_EXPECT_LOOK: '3' })).toMatch(/^REFUSED: The custody check/);
    expect(gateRefusal('/repo/tests/browser/integration/budget.perf.spec.ts', { ...escape, BUDGET_COMPARE: '1' })).toMatch(/^REFUSED: The budget table against its baseline \(BUDGET_COMPARE\) and its recording \(BUDGET_RECORD\)/);
    expect(gateRefusal('/repo/tests/browser/integration/budget.perf.spec.ts', { ...escape, BUDGET_RECORD: 'lead, today, why' })).toMatch(/^REFUSED: The budget table/);
    // The budget table without a comparison is a package's own measurement; any other spec is a builder's.
    expect(gateRefusal('/repo/tests/browser/integration/budget.perf.spec.ts', escape)).toBeNull();
    expect(gateRefusal('/repo/tests/browser/integration/budget.perf.spec.ts', { ...escape, BUDGET_COMPARE: '', BUDGET_RECORD: '' })).toBeNull();
    expect(gateRefusal('/repo/tests/browser/shell/harness-freeze.spec.ts', escape)).toBeNull();
    expect(gateRefusal('/repo/tests/browser/ocean/integrated.spec.ts', { ...escape, BUDGET_COMPARE: '1' })).toBeNull();
    // Without the escape nothing is refused.
    for (const env of [{}, { HARNESS_SERVE: '' }, { HARNESS_SERVE: 'head' }]) {
      expect(gateRefusal('/repo/tests/browser/shell/baselines.record.spec.ts', env)).toBeNull();
      expect(gateRefusal('/repo/tests/browser/shell/baseline-look.spec.ts', { ...env, BASELINE_EXPECT_LOOK: '3' })).toBeNull();
      expect(gateRefusal('/repo/tests/browser/integration/budget.perf.spec.ts', { ...env, BUDGET_COMPARE: '1' })).toBeNull();
    }
  });
});
