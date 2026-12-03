/**
 * The live library after the activation of the Sun-rooted body set (MIGRATION_V2 step 4.4, package
 * bodies-activation): data/defs BY ITSELF, as the game, the server and every tool load it.
 *  - it holds the 32 bodies of ARCHITECTURE 8.1 and its root is the Sun, as star and attractor;
 *  - every body resolves through the loader, has a sphere of influence and appears in a body snapshot;
 *  - it is the staged library: every staged body, terrain and render file is in data/defs byte for byte, and the
 *    library the overlay source makes of data/staged over data/defs is the same library, so every suite that
 *    says "staged" runs on what ships;
 *  - the library of before the activation is still there for comparison (tools/bodies/reference/v1): three
 *    bodies, the Earth at the root;
 *  - the credits list every source of every baked body: every entry of the staged credits is in
 *    visuals/credits.json field for field, no id is there twice, and every body that came with the activation
 *    and has baked data (a tile set, or a giant's maps) is named by an entry of its own data.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '../../../src/core/contracts/defs';
import { fsDefSource } from '../../../src/core/defs/fsSource';
import { loadDefs, overlayDefSource } from '../../../src/core/defs/loader';
import { createBodySystem, type BodySystem } from '../../../src/sim/bodies/bodySystem';
import { BODY_LIST, loadShipped, repoRoot, utOf } from './fixtures';

const DEFS = path.join(repoRoot, 'data', 'defs');
const STAGED = path.join(repoRoot, 'data', 'staged');

interface CreditEntry {
  id: string;
  category?: string;
  title: string;
  bodies: string[];
}

function filesUnder(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p, base));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

let defs: DefLibrary;
let system: BodySystem;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource(DEFS));
  system = createBodySystem(defs);
});

describe('the live library is the Sun-rooted set of 32 bodies', () => {
  it('data/defs by itself holds the 32 bodies and its root is the Sun, as star and attractor', () => {
    expect(Object.keys(defs.bodies).sort()).toEqual([...BODY_LIST].sort());
    expect(defs.rootBodyId).toBe('sun');
    expect(system.rootId).toBe('sun');
    expect(system.starId).toBe('sun');
    expect(system.ids.length).toBe(32);
    expect(Object.values(defs.bodies).filter((b) => b.terrain !== null).length).toBe(27);
  });

  it('every body resolves through the loader, has a sphere of influence and appears in a body snapshot', () => {
    const snapshot = system.buildBodySnapshots(utOf(2030, 1, 1));
    expect(snapshot.map((b) => b.id).sort()).toEqual([...BODY_LIST].sort());
    for (const id of BODY_LIST) {
      const def = defs.bodies[id]!;
      expect(def.id, id).toBe(id);
      const info = system.body(id);
      if (id === system.rootId) {
        expect(info.parentId, id).toBeNull();
        continue;
      }
      // inside its parent's sphere, outside its own surface, and smaller than its distance from the parent
      expect(Number.isFinite(info.soiRadius), id).toBe(true);
      expect(info.soiRadius, id).toBeGreaterThan(def.radius);
      const parent = system.body(info.parentId!);
      const rel = system.stateRelParent(id, utOf(2030, 1, 1)).r;
      const distance = Math.hypot(rel.x, rel.y, rel.z);
      expect(info.soiRadius, id).toBeLessThan(distance);
      if (parent.id !== system.rootId) expect(distance, id).toBeLessThan(parent.soiRadius!);
      const shown = snapshot.find((b) => b.id === id)!;
      expect([shown.rRoot.x, shown.rRoot.y, shown.rRoot.z, shown.sunDistance].every(Number.isFinite), id).toBe(true);
      expect(shown.soiRadius, id).toBe(info.soiRadius);
    }
  });

  it('is the staged library: every staged body, terrain and render file is in data/defs byte for byte, and the overlay of data/staged gives the same library', async () => {
    for (const dir of ['bodies', 'terrain', 'render']) {
      const files = filesUnder(path.join(STAGED, dir));
      expect(files.length, dir).toBeGreaterThan(0);
      for (const f of files) {
        const live = path.join(DEFS, dir, f);
        expect(existsSync(live), `data/defs/${dir}/${f}`).toBe(true);
        expect(readFileSync(live).equals(readFileSync(path.join(STAGED, dir, f))), `data/defs/${dir}/${f} against data/staged`).toBe(true);
      }
    }
    const overlaid = await loadDefs(overlayDefSource(fsDefSource(DEFS), fsDefSource(STAGED)));
    expect(overlaid.rootBodyId).toBe(defs.rootBodyId);
    expect(overlaid.bodies).toEqual(defs.bodies);
    expect(overlaid.sites).toEqual(defs.sites);
  });

  it('the library of before the activation is kept for comparison: three bodies, the Earth at the root', async () => {
    const before = await loadShipped();
    expect(Object.keys(before.defs.bodies).sort()).toEqual(['earth', 'moon', 'sun']);
    expect(before.defs.rootBodyId).toBe('earth');
    // everything but the bodies is the live library's
    expect(before.defs.sites).toEqual(defs.sites);
    expect(Object.keys(before.defs.vehicles)).toEqual(Object.keys(defs.vehicles));
    expect(Object.keys(before.defs.scenarios)).toEqual(Object.keys(defs.scenarios));
  });
});

describe('the credits list every source of every baked body', () => {
  const read = (file: string): { entries: CreditEntry[] } => JSON.parse(readFileSync(file, 'utf8')) as { entries: CreditEntry[] };

  it('every entry of the staged credits is in visuals/credits.json field for field, and no id is there twice', () => {
    const staged = read(path.join(STAGED, 'credits.json')).entries;
    const live = read(path.join(DEFS, 'visuals', 'credits.json')).entries;
    expect(staged.length).toBe(35);
    // field for field but for the group of the Credits screen, which the merge adds (tools/bodies/activate.mjs)
    const bare = (e: CreditEntry): string => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'category')));
    const have = new Set(live.map(bare));
    expect(staged.filter((e) => !have.has(bare(e))).map((e) => e.id)).toEqual([]);
    const ids = live.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    // every entry is in a group of the screen (an entry without one would fall under "Other")
    expect(live.filter((e) => e.category === undefined).map((e) => e.id)).toEqual([]);
  });

  it('every body that came with the activation and has baked data is named by a credit of its own data', () => {
    const live = read(path.join(DEFS, 'visuals', 'credits.json')).entries;
    const before = new Set(['earth', 'moon', 'sun']);
    const withMaps = readdirSync(path.join(DEFS, 'render'))
      .filter((f) => f.endsWith('.maps.json'))
      .map((f) => f.slice(0, -'.maps.json'.length));
    const baked = Object.values(defs.bodies).filter((b) => !before.has(b.id) && (b.terrain !== null || withMaps.includes(b.id)));
    expect(baked.length).toBe(29);
    const tiles = path.join(repoRoot, 'data', 'tiles');
    for (const b of baked) {
      const named = live.filter((e) => e.bodies.includes(b.name));
      // the table of radii and orientations names every body
      expect(named.length, `${b.id}: credits that name ${b.name}`).toBeGreaterThanOrEqual(1);
      // a giant's maps are a source of their own beside it
      if (withMaps.includes(b.id)) expect(named.length, `${b.id}: its maps`).toBeGreaterThanOrEqual(2);
      // a baked tile set states its sources (the manifest's attribution, one line a source): as many credits name the body
      const manifest = b.terrain ? path.join(tiles, b.terrain.tileset, 'manifest.json') : null;
      if (manifest && existsSync(manifest)) {
        const attribution = (JSON.parse(readFileSync(manifest, 'utf8')) as { attribution: string[] }).attribution;
        expect(named.length, `${b.id}: ${attribution.length} sources in its tile set's manifest`).toBeGreaterThanOrEqual(attribution.length);
      }
    }
  });
});
