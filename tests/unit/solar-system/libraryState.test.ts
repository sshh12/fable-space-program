/**
 * THE STATE OF THE BODY LIBRARY, BEFORE AND AFTER THE ACTIVATION (MIGRATION_V2 step 4.4, package
 * bodies-activation; the activation was made at d56ca40f and taken back at 8cf3a12e, and returns on the lead's
 * word). This suite needs no edit when it does: it reads which of the two states data/defs is in BY ROLE (its
 * root is the star, or it is not) and holds the state to be WHOLE.
 *
 *  - NEVER A HALF-MOVED LIBRARY. Not activated: data/defs/bodies is the library of before the activation to the
 *    byte (tools/bodies/reference/v1/bodies), data/defs holds no terrain section of a staged body and no map of
 *    a giant, and visuals/credits.json none of the staged credits. Activated: every staged body, terrain and
 *    render file is in data/defs to the byte, data/defs/bodies holds exactly the staged files, and every staged
 *    credit is in visuals/credits.json field for field under a group of the Credits screen, no id twice.
 *  - THE LIBRARY THE ACTIVATION MAKES LIVE (data/staged laid over data/defs: the same library in both states)
 *    holds the 32 bodies of ARCHITECTURE 8.1, its root is the Sun as star and attractor, every body resolves
 *    through the loader, has a sphere of influence and appears in a body snapshot. Activated, data/defs by
 *    itself is that library.
 *  - The library of before the activation stays available for comparison: three bodies, the Earth at the root.
 *  - The credits name every baked body: as many entries as its tile set's manifest states sources, a giant's
 *    maps beside the table of radii (on the staged credits, which the activation merges).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '../../../src/core/contracts/defs';
import { fsDefSource } from '../../../src/core/defs/fsSource';
import { loadDefs, overlayDefSource } from '../../../src/core/defs/loader';
import { createBodySystem, type BodySystem } from '../../../src/sim/bodies/bodySystem';
import { V1_REFERENCE_ROOT } from '../../../tools/bodies/lib/v1Library';
import { BODY_LIST, loadShipped, repoRoot, utOf } from './fixtures';

const DEFS = path.join(repoRoot, 'data', 'defs');
const STAGED = path.join(repoRoot, 'data', 'staged');
const MOVED_DIRS = ['bodies', 'terrain', 'render'] as const;

interface CreditEntry {
  id: string;
  category?: string;
  title: string;
  bodies: string[];
}
const credits = (file: string): CreditEntry[] => (JSON.parse(readFileSync(file, 'utf8')) as { entries: CreditEntry[] }).entries;
/** An entry without the group of the Credits screen, which the merge adds (tools/bodies/activate.mjs). */
const bare = (e: CreditEntry): string => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'category')));

function filesUnder(dir: string, base = dir): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p, base));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}
const sameBytes = (a: string, b: string): boolean => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));

let live: DefLibrary;
let made: DefLibrary;
let system: BodySystem;
/** The state of data/defs, by role: its root is the star. */
let activated = false;
beforeAll(async () => {
  live = await loadDefs(fsDefSource(DEFS));
  made = await loadDefs(overlayDefSource(fsDefSource(DEFS), fsDefSource(STAGED)));
  system = createBodySystem(made);
  activated = live.bodies[live.rootBodyId]!.emission !== null;
});

describe('data/defs is wholly in one state: never a half-moved library', () => {
  it('not activated: the bodies of before the activation to the byte and nothing staged; activated: every staged file to the byte and exactly the staged bodies', () => {
    const liveBodies = filesUnder(path.join(DEFS, 'bodies'));
    const stagedFiles = MOVED_DIRS.flatMap((dir) => filesUnder(path.join(STAGED, dir)).map((f) => `${dir}/${f}`));
    expect(stagedFiles.length).toBeGreaterThan(60);
    if (activated) {
      expect(stagedFiles.filter((f) => !sameBytes(path.join(DEFS, f), path.join(STAGED, f)))).toEqual([]);
      expect(liveBodies).toEqual(filesUnder(path.join(STAGED, 'bodies')));
      expect(Object.keys(live.bodies).length).toBe(32);
    } else {
      const before = filesUnder(path.join(V1_REFERENCE_ROOT, 'bodies'));
      expect(liveBodies).toEqual(before);
      expect(before.filter((f) => !sameBytes(path.join(DEFS, 'bodies', f), path.join(V1_REFERENCE_ROOT, 'bodies', f)))).toEqual([]);
      // nothing of the staged library is in data/defs but the files both states share to the byte
      expect(stagedFiles.filter((f) => existsSync(path.join(DEFS, f)) && !before.includes(path.basename(f)))).toEqual([]);
      expect(Object.keys(live.bodies).sort()).toEqual(['earth', 'moon', 'sun']);
    }
  });

  it('the credits: none of the staged entries before the activation, every one of them after it, grouped, no id twice', () => {
    const staged = credits(path.join(STAGED, 'credits.json'));
    const mine = credits(path.join(DEFS, 'visuals', 'credits.json'));
    expect(staged.length).toBe(35);
    const ids = mine.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    const have = new Set(mine.map(bare));
    const present = staged.filter((e) => have.has(bare(e))).map((e) => e.id);
    if (activated) {
      expect(present.length).toBe(staged.length);
      expect(mine.filter((e) => e.category === undefined).map((e) => e.id)).toEqual([]);
    } else {
      expect(present).toEqual([]);
      expect(staged.filter((e) => ids.includes(e.id)).map((e) => e.id)).toEqual([]);
    }
  });
});

describe('the library the activation makes live: the Sun-rooted set of 32 bodies', () => {
  it('holds the 32 bodies, its root is the Sun as star and attractor, and data/defs by itself is that library once activated', () => {
    expect(Object.keys(made.bodies).sort()).toEqual([...BODY_LIST].sort());
    expect(made.rootBodyId).toBe('sun');
    expect(system.rootId).toBe('sun');
    expect(system.starId).toBe('sun');
    expect(Object.values(made.bodies).filter((b) => b.terrain !== null).length).toBe(27);
    if (activated) {
      expect(live.rootBodyId).toBe(made.rootBodyId);
      expect(live.bodies).toEqual(made.bodies);
      expect(live.sites).toEqual(made.sites);
    }
  });

  it('every body resolves through the loader, has a sphere of influence and appears in a body snapshot', () => {
    const ut = utOf(2030, 1, 1);
    const snapshot = system.buildBodySnapshots(ut);
    expect(snapshot.map((b) => b.id).sort()).toEqual([...BODY_LIST].sort());
    for (const id of BODY_LIST) {
      const def = made.bodies[id]!;
      expect(def.id, id).toBe(id);
      const info = system.body(id);
      if (id === system.rootId) {
        expect(info.parentId, id).toBeNull();
        continue;
      }
      // outside its own surface, inside its distance from its parent, and inside its parent's sphere
      expect(Number.isFinite(info.soiRadius), id).toBe(true);
      expect(info.soiRadius, id).toBeGreaterThan(def.radius);
      const rel = system.stateRelParent(id, ut).r;
      const distance = Math.hypot(rel.x, rel.y, rel.z);
      expect(info.soiRadius, id).toBeLessThan(distance);
      const parent = system.body(info.parentId!);
      if (parent.id !== system.rootId) expect(distance, id).toBeLessThan(parent.soiRadius!);
      const shown = snapshot.find((b) => b.id === id)!;
      expect([shown.rRoot.x, shown.rRoot.y, shown.rRoot.z, shown.sunDistance].every(Number.isFinite), id).toBe(true);
      expect(shown.soiRadius, id).toBe(info.soiRadius);
    }
  });

  it('the library of before the activation is kept for comparison: three bodies, the Earth at the root, everything else the live library', async () => {
    const before = await loadShipped();
    expect(Object.keys(before.defs.bodies).sort()).toEqual(['earth', 'moon', 'sun']);
    expect(before.defs.rootBodyId).toBe('earth');
    expect(before.defs.sites).toEqual(live.sites);
    expect(Object.keys(before.defs.vehicles)).toEqual(Object.keys(live.vehicles));
    expect(Object.keys(before.defs.scenarios)).toEqual(Object.keys(live.scenarios));
  });

  it('every body that comes with the activation and has baked data is named by the credits of its data', () => {
    const staged = credits(path.join(STAGED, 'credits.json'));
    const before = new Set(['earth', 'moon', 'sun']);
    const withMaps = readdirSync(path.join(STAGED, 'render'))
      .filter((f) => f.endsWith('.maps.json'))
      .map((f) => f.slice(0, -'.maps.json'.length));
    const baked = Object.values(made.bodies).filter((b) => !before.has(b.id) && (b.terrain !== null || withMaps.includes(b.id)));
    expect(baked.length).toBe(29);
    const tiles = path.join(repoRoot, 'data', 'tiles');
    for (const b of baked) {
      const named = staged.filter((e) => e.bodies.includes(b.name));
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
