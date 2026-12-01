/**
 * The temporary repository layout of a dry run (tools/bodies/activate.mjs): directory links into the real
 * repository (src, node_modules, data/tiles) beside copies of what the run changes, and its removal.
 *
 * THE RULE OF THE REMOVAL (review 1 of solar-system-sim, finding 14): a tree that holds links into the
 * repository is never handed to a recursive delete. Every link is unlinked first (the link itself: a junction
 * on Windows, a symbolic link elsewhere; never what it points to), the tree is then searched for any link
 * that is left, and only a tree without one is deleted. The safety is this code's, not the runtime's.
 */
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
 * Remove a layout: unlink `links`, refuse when the tree still holds a link, then delete the tree with
 * `removeTree` (default: a recursive delete).
 */
export function removeLayout(work, links, removeTree = (p) => fs.rmSync(p, { recursive: true, force: true })) {
  for (const at of links) unlinkDir(at);
  const left = linksUnder(work);
  if (left.length) throw new Error(`refusing to delete ${work}: it still holds links into other trees (${left.join(', ')})`);
  removeTree(work);
}
