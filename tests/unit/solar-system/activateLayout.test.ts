/**
 * The temporary layout of the activation tool's dry run (tools/bodies/lib/layout.mjs; review 1 of
 * solar-system-sim, finding 14): the tool used to hand a tree that held junctions to src and node_modules to a
 * recursive delete, and only the runtime's handling of links kept the repository. The rule now: every link is
 * unlinked first, a tree that still holds a link is not deleted, and the recursive delete only ever sees a tree
 * without links.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { linkDir, linksUnder, removeLayout, unlinkDir } from '../../../tools/bodies/lib/layout.mjs';

const made: string[] = [];
function scratch(): { outside: string; work: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fsp-layout-test-'));
  made.push(root);
  const outside = path.join(root, 'outside');
  fs.mkdirSync(path.join(outside, 'deep'), { recursive: true });
  fs.writeFileSync(path.join(outside, 'kept.txt'), 'kept');
  fs.writeFileSync(path.join(outside, 'deep', 'kept.txt'), 'kept');
  const work = path.join(root, 'work');
  fs.mkdirSync(path.join(work, 'repo', 'data'), { recursive: true });
  fs.writeFileSync(path.join(work, 'repo', 'data', 'copy.json'), '{}');
  return { outside, work };
}

afterEach(() => {
  for (const root of made.splice(0)) {
    for (const link of linksUnder(root)) unlinkDir(link);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe('the dry run layout of the activation tool', () => {
  it('unlinks every link before the tree is deleted: the delete never sees a link, and what the links pointed to is whole', () => {
    const { outside, work } = scratch();
    const links: string[] = [];
    linkDir(outside, path.join(work, 'repo', 'src'), links);
    linkDir(path.join(outside, 'deep'), path.join(work, 'repo', 'data', 'tiles'), links);
    expect(links).toHaveLength(2);
    // the links work: the outside file is seen through them
    expect(fs.readFileSync(path.join(work, 'repo', 'src', 'kept.txt'), 'utf8')).toBe('kept');
    expect(linksUnder(work)).toEqual([...links].sort());
    let seenAtDelete: string[] | null = null;
    removeLayout(work, links, (dir) => {
      seenAtDelete = linksUnder(dir);
      fs.rmSync(dir, { recursive: true, force: true });
    });
    expect(seenAtDelete).toEqual([]);
    expect(fs.existsSync(work)).toBe(false);
    expect(fs.readFileSync(path.join(outside, 'kept.txt'), 'utf8')).toBe('kept');
    expect(fs.readFileSync(path.join(outside, 'deep', 'kept.txt'), 'utf8')).toBe('kept');
  });

  it('refuses to delete a tree that still holds a link it was not told of, and deletes nothing', () => {
    const { outside, work } = scratch();
    const known: string[] = [];
    linkDir(outside, path.join(work, 'repo', 'src'), known);
    const unknown: string[] = [];
    linkDir(outside, path.join(work, 'repo', 'node_modules'), unknown);
    let deleted = false;
    expect(() => removeLayout(work, known, () => (deleted = true))).toThrow(/still holds links/);
    expect(deleted).toBe(false);
    expect(fs.existsSync(path.join(work, 'repo', 'data', 'copy.json'))).toBe(true);
    expect(fs.readFileSync(path.join(outside, 'kept.txt'), 'utf8')).toBe('kept');
  });

  it('removes a link as a link only: a real directory at the place is an error and stays', () => {
    const { work } = scratch();
    const real = path.join(work, 'repo', 'data');
    expect(() => unlinkDir(real)).toThrow(/is not a link/);
    expect(fs.existsSync(path.join(real, 'copy.json'))).toBe(true);
    // nothing there is fine (a layout whose link was never made)
    unlinkDir(path.join(work, 'repo', 'absent'));
  });
});
