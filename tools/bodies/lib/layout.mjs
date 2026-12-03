/**
 * The temporary repository layout of a dry run (tools/bodies/activate.mjs): directory links into the real
 * repository (src, node_modules, data/tiles) beside copies of what the run changes, and its removal.
 *
 * THE RULE OF THE REMOVAL (review 1 of solar-system-sim, finding 14): a tree that holds links into the
 * repository is never handed to a recursive delete. Every link is unlinked first (the link itself: a junction
 * on Windows, a symbolic link elsewhere; never what it points to), the tree is then searched for any link
 * that is left, and only a tree without one is deleted. The safety is this code's, not the runtime's.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Link the directory `target` at `at` (a junction on Windows) and note the link in `links`. */
export function linkDir(target, at, links) {
  fs.mkdirSync(path.dirname(at), { recursive: true });
  fs.symlinkSync(target, at, process.platform === 'win32' ? 'junction' : 'dir');
  links.push(at);
}

/** Remove the link at `at`, and only a link: a real directory or file there is an error. Nothing there is fine. */
export function unlinkDir(at) {
  const st = fs.lstatSync(at, { throwIfNoEntry: false });
  if (!st) return;
  if (!st.isSymbolicLink()) throw new Error(`${at} is not a link: it is not removed as one`);
  if (process.platform === 'win32') fs.rmdirSync(at);
  else fs.unlinkSync(at);
}

/** Every link (symbolic link or junction) under `dir`, found without following any. */
export function linksUnder(dir) {
  const out = [];
  const visit = (d) => {
    for (const name of fs.readdirSync(d)) {
      const p = path.join(d, name);
      const st = fs.lstatSync(p);
      if (st.isSymbolicLink()) out.push(p);
      else if (st.isDirectory()) visit(p);
    }
  };
  if (fs.existsSync(dir)) visit(dir);
  return out.sort();
}

/**
 * Export the files of a commit to `<runDir>/tree` and link `linked` (paths relative to the repository: what the
 * copy needs and git does not track) into it. The export goes through an index file of its own under `runDir`
 * (`git read-tree`, `git checkout-index --prefix`): the repository's index, its refs and its working tree are
 * not touched. Returns the tree and its links; remove it with `removeLayout(runDir, linksUnder(runDir))`.
 */
export function exportCommit(repo, sha, runDir, linked) {
  const tree = path.join(runDir, 'tree');
  const slashes = (p) => p.split(path.sep).join('/');
  const git = (argv, env) => {
    const r = spawnSync('git', argv, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...env } });
    if (r.status !== 0) throw new Error(`git ${argv.join(' ')}: ${(r.stderr || r.stdout || '').trim()}`);
  };
  fs.mkdirSync(runDir, { recursive: true });
  const index = path.join(runDir, 'index');
  git(['read-tree', sha], { GIT_INDEX_FILE: index });
  git(['checkout-index', '--all', '--force', `--prefix=${slashes(tree)}/`], { GIT_INDEX_FILE: index });
  fs.rmSync(index, { force: true });
  const links = [];
  for (const rel of linked) {
    const target = path.join(repo, rel);
    if (!fs.statSync(target, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`${rel} is not in the working tree: the copy needs it`);
    linkDir(target, path.join(tree, rel), links);
  }
  return { tree, links };
}

/**
 * Remove a layout: unlink `links`, refuse when the tree still holds a link, then delete the tree with
 * `removeTree` (default: a recursive delete).
 */
export function removeLayout(work, links, removeTree = (p) => fs.rmSync(p, { recursive: true, force: true })) {
  for (const at of links) unlinkDir(at);
  const left = linksUnder(work);
  if (left.length) throw new Error(`refusing to delete ${work}: it still holds links into other trees (${left.join(', ')})`);
  removeTree(work);
}
