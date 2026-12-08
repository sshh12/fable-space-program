/**
 * A section of a site that no site refers to is seen neither by the definitions' loader nor by the build (fleet-pads,
 * builder 2, the lead's item 6). The layout tool's first form wrote a file a pad, data/defs/sites/<site>.lc-<n>
 * .structures.json; the structures are written into the site files since, and the files were left in a working
 * tree. The loader never read them (it reads a dotted file of sites/ only through a `$ref`), but the build bundled
 * every listed JSON file (tools/server/dataPlugin.ts `defsBundleOf`), and the dev server's index listed them: the
 * list both take (src/core/defs/fsSource.ts `listDefFilesSync`) leaves out a dotted file of sites/ that no `$ref`
 * chain from a site file reaches.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { DefSource } from '@/core/defs/loader';
import { fsDefSource, listDefFilesSync, withoutUnreachedSiteFiles } from '@/core/defs/fsSource';
import { hashLibrary } from '@/core/defs/hash';
import { loadDefs } from '@/core/defs/loader';
import { defsBundleOf } from '../../../tools/server/dataPlugin';

const ROOT = path.resolve(process.cwd(), 'data/defs');

/** Every JSON file under the root as the directory holds it (the old listing). */
function walk(dir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), r));
    else if (e.name.endsWith('.json')) out.push(r);
  }
  return out.sort();
}

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

describe('a section of a site that no site refers to', () => {
  it('the list leaves out exactly the dotted files of sites/ that no $ref chain from a site file reaches', () => {
    const texts: Record<string, string> = {
      'sites/a.json': '{ "id": "a", "location": { "$ref": "a.location.json" } }',
      'sites/a.location.json': '{ "pads": { "$ref": "./a.pads.json" } }',
      'sites/a.pads.json': '{}',
      'sites/a.lc-2.structures.json': '[]',
      'sites/b.json': '{ "id": "b", "survey": { "$ref": "../visuals/sites/b.json" } }',
      'visuals/sites/b.json': '{}',
      'visuals/parts/x.y.json': '{}',
      'parts/p.json': '{ "id": "p" }',
    };
    const files = Object.keys(texts).sort();
    expect(withoutUnreachedSiteFiles(files, (f) => texts[f]!)).toEqual(files.filter((f) => f !== 'sites/a.lc-2.structures.json'));
  });

  it('on this tree: the loader reads the same library whether the list holds them or not, and the build bundles none of them', async () => {
    const all = walk(ROOT);
    const listed = listDefFilesSync(ROOT);
    const left = all.filter((f) => !listed.includes(f));
    // Every file the list leaves out is a dotted file of sites/ that no site file names.
    const siteTexts = all.filter((f) => f.startsWith('sites/')).map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
    for (const f of left) {
      expect(f, f).toMatch(/^sites\/[^/]+\.[^/]+\.json$/);
      expect(siteTexts.includes(`"${f.slice(6)}"`), `${f} is named by a site file`).toBe(false);
    }
    // The sections a site file names stay listed (their locations, LC-1's structures).
    const named = all.filter((g) => g.startsWith('sites/') && siteTexts.includes(`"${g.slice(6)}"`));
    expect(named.length).toBeGreaterThanOrEqual(3);
    for (const f of named) expect(listed, f).toContain(f);
    console.log(`the definitions' list: ${listed.length} files of ${all.length} on disk; left out: ${left.length ? left.join(', ') : 'none'}`);
    // The loader: the same library from the old listing (every file on disk) as from the list.
    const files = fsDefSource();
    const everything: DefSource = { list: async () => all, read: (f) => files.read(f) };
    const fromAll = await loadDefs(everything);
    expect(JSON.stringify(fromAll)).toBe(JSON.stringify(defs));
    expect(hashLibrary(fromAll)).toBe(hashLibrary(defs));
    // The build: its bundle holds the listed files and none of those left out.
    const bundle = defsBundleOf(ROOT);
    expect(bundle.files).toBe(listed.length);
    const bundled = Object.keys((JSON.parse(bundle.text) as { files: Record<string, unknown> }).files);
    expect(bundled).toEqual(listed);
    for (const f of left) expect(bundled, f).not.toContain(f);
  }, 60_000);
});
