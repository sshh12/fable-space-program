#!/usr/bin/env node
/**
 * THE ACTIVATED LAYOUT AS A COMMIT OBJECT ON NO BRANCH (package bodies-activation; the lead's word of
 * 2026-12-02): the pages of HEAD-plus-activation, for a browser run BEFORE the activation is committed, without
 * touching the working tree, the shared index or any ref.
 *
 *   node tools/bodies/activated-commit.mjs            prints `ACTIVATED-COMMIT <object> = <HEAD> + activation`
 *
 * What it does: exports the commit HEAD names to a scratch copy (out/scratch/bodies-activation/commit/<id>/tree,
 * through an index file of its own), applies the activation IN THE COPY (the copy's own
 * tools/bodies/activate.mjs --apply-only: the staged library into its data/defs, the merged credits, the checks
 * of the library), writes the copy's data/defs as blobs into the object store, lays them over HEAD's tree in a
 * second index file of its own, and makes a commit of that tree with HEAD as its parent (`git write-tree`,
 * `git commit-tree`). The object is on no branch and no ref names it (`git gc` takes it in time; nothing is
 * pushed). It then holds the object to its word: its parent is HEAD and it differs from HEAD under data/defs
 * only. The copy is removed (links first).
 *
 * THE BROWSER RUN ON IT (tools/bodies/browser/pw.activated.config.ts: the repository's Playwright configuration
 * with the harness's own control-run setup, `serveRun({ serve: 'head', commit })`):
 *
 *   BA_SERVE_COMMIT=<object> node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c tools/bodies/browser/pw.activated.config.ts <specs> --project=functional
 *
 * The specs, their helpers and the reference images are the working tree's, as in every run; the pages are the
 * object's. The run's header says so.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportCommit, linksUnder, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const slashes = (p) => p.split(path.sep).join('/');
const git = (argv, o = {}) => {
  const r = spawnSync('git', argv, { cwd: o.cwd ?? repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, input: o.input, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...(o.env ?? {}) } });
  if (r.status !== 0) throw new Error(`git ${argv.join(' ')}: ${(r.stderr || r.stdout || '').trim()}`);
  return r.stdout;
};
function walk(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base));
    else out.push(slashes(path.relative(base, p)));
  }
  return out.sort();
}

const head = git(['rev-parse', 'HEAD']).trim();
const runDir = path.join(repo, 'out', 'scratch', 'bodies-activation', 'commit', `${head.slice(0, 8)}-${process.pid}`);
let object = null;
try {
  // the copy needs the packages (the checks are TypeScript) and the tiles (the radii against the manifests)
  const { tree } = exportCommit(repo, head, runDir, ['node_modules', 'data/tiles']);
  const a = spawnSync(process.execPath, [path.join(tree, 'tools', 'bodies', 'activate.mjs'), '--apply-only'], { cwd: tree, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (a.status !== 0) throw new Error(`the activation in the copy failed:\n${`${a.stdout ?? ''}${a.stderr ?? ''}`.trim().split('\n').slice(-30).join('\n')}`);
  // the copy's data/defs as blobs, laid over HEAD's tree in an index of this run's own
  const files = walk(path.join(tree, 'data', 'defs')).map((f) => `data/defs/${f}`);
  // (absolute paths: `--stdin-paths` does not read them relative to the directory git was started in)
  const blobs = git(['hash-object', '-w', '--stdin-paths'], { input: `${files.map((f) => slashes(path.join(tree, f))).join('\n')}\n` }).split('\n').filter((l) => l !== '');
  if (blobs.length !== files.length) throw new Error(`${blobs.length} blobs for ${files.length} files`);
  const index = path.join(runDir, 'index');
  git(['read-tree', head], { env: { GIT_INDEX_FILE: index } });
  git(['update-index', '--add', '--index-info'], { env: { GIT_INDEX_FILE: index }, input: files.map((f, i) => `100644 ${blobs[i]}\t${f}\n`).join('') });
  const treeObject = git(['write-tree'], { env: { GIT_INDEX_FILE: index } }).trim();
  fs.rmSync(index, { force: true });
  const identity = { GIT_AUTHOR_NAME: 'bodies-activation', GIT_AUTHOR_EMAIL: 'bodies-activation@localhost', GIT_COMMITTER_NAME: 'bodies-activation', GIT_COMMITTER_EMAIL: 'bodies-activation@localhost' };
  object = git(['commit-tree', treeObject, '-p', head, '-m', `SCRATCH, ON NO BRANCH: ${head.slice(0, 8)} + the activation of the Sun-rooted body set (tools/bodies/activated-commit.mjs), for a browser run before the activation is committed`], { env: identity }).trim();
  // held to its word
  const parent = git(['rev-parse', `${object}^`]).trim();
  const changed = git(['diff', '--name-status', head, object]).split('\n').filter((l) => l !== '');
  const outside = changed.filter((l) => !l.split('\t')[1].startsWith('data/defs/'));
  if (parent !== head || outside.length) throw new Error(`the object is not HEAD + activation: parent ${parent}, ${outside.length} path(s) outside data/defs (${outside.slice(0, 5).join('; ')})`);
  const count = (s) => changed.filter((l) => l.startsWith(s)).length;
  console.log(`the activation in the copy: ${`${a.stdout ?? ''}`.split('\n').find((l) => l.startsWith('files:')) ?? ''}`);
  console.log(`against HEAD: ${changed.length} paths, all under data/defs (${count('A')} added, ${count('M')} changed, ${count('D')} deleted); on no branch, no ref names it`);
  console.log(`ACTIVATED-COMMIT ${object} = ${head} + activation`);
} finally {
  removeLayout(runDir, linksUnder(runDir));
}
process.exit(object ? 0 : 1);
