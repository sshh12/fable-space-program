/**
 * The proven terrain bounds on the baked tile sets (review 1 of solar-system-sim, the fix round), per body of
 * the staged library that has a proof record (tools/bodies/sources/terrain-bounds.json, written by
 * tools/bodies/terrain-bounds.ts):
 *  - the record is OF THIS DATA: its content hash is the live manifest's, and the provider's table holds the
 *    same proof under that hash;
 *  - EXHAUSTIVE, independent of the tool's arithmetic: every stored sample of every tile of the finest level,
 *    read from the tile files, lies inside the level's proven extremes (to the tile's own quantum) and inside
 *    the definition's elevation range;
 *  - the definition's top is the proven top: the data's proven maximum and what the amplification can raise by
 *    construction;
 *  - ADVERSARIAL: on the summits of the stable surface and at fixed places, with the full-detail data loaded
 *    there, the ground at a band of 2 m and the collision surface stay inside the range and no higher above the
 *    stable surface than `stableSurfaceBound`.
 * Skipped without the baked tiles.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '../../../src/core/contracts/defs';
import { TerrainNotLoadedError } from '../../../src/core/contracts/terrain';
import { fsDefSource } from '../../../src/core/defs/fsSource';
import { loadDefs } from '../../../src/core/defs/loader';
import { decodeTileFile } from '../../../src/core/geo/tileCodec';
import { createFsTileSource } from '../../../src/terrain/fsTileSource';
import { PROVEN_SURFACES } from '../../../src/terrain/provenSurfaces';
import { AWAY_RESIDENT_LEVEL, createTerrainProvider } from '../../../src/terrain/provider';
import type { SurfaceProof } from '../../../src/terrain/surfaceBounds';
import { REPO_ROOT } from './helpers';

const TILES = path.join(REPO_ROOT, 'data', 'tiles');
interface BodyRecord {
  tileset: string;
  contentHash: string;
  globalMaxLevel: number;
  proof: SurfaceProof;
  dataMin: number;
  dataMax: number;
  amplification: { rise: number; drop: number };
  provenTop: number;
  provenBottom: number;
  stable: Record<string, { band: number; data: number; bound: number }>;
}
const RECORD = (JSON.parse(readFileSync(path.join(REPO_ROOT, 'tools', 'bodies', 'sources', 'terrain-bounds.json'), 'utf8')) as { bodies: Record<string, BodyRecord> }).bodies;
const IDS = Object.keys(RECORD).sort();
const HAS_ALL = IDS.length > 0 && IDS.every((id) => existsSync(path.join(TILES, RECORD[id]!.tileset, 'manifest.json')));

/** mulberry32. */
function generator(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
interface Dir {
  x: number;
  y: number;
  z: number;
}
function lattice(n: number): Dir[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - z * z);
    return { x: r * Math.cos(golden * i), y: r * Math.sin(golden * i), z };
  });
}

describe.skipIf(!HAS_ALL)('the proven terrain bounds on the baked tile sets', () => {
  let staged: DefLibrary;
  const source = createFsTileSource(TILES);
  beforeAll(async () => {
    // The live library, data/defs by itself (the name is of the time the 32 bodies stood under data/staged).
    staged = await loadDefs(fsDefSource(path.join(REPO_ROOT, 'data', 'defs')));
  });

  it('every staged body with terrain outside the launch system has a proof record', () => {
    const away = Object.keys(staged.bodies).filter((id) => staged.bodies[id]!.terrain !== null && id !== 'earth' && id !== 'moon');
    expect(away.sort()).toEqual(IDS);
    expect(IDS.length).toBe(25);
  });

  it.each(IDS)('%s: the record is of the live data, and every sample of the finest level lies inside the proven extremes and the declared range', async (id) => {
    const r = RECORD[id]!;
    const t = staged.bodies[id]!.terrain!;
    const manifest = await source.manifest(r.tileset);
    expect(manifest.contentHash).toBe(r.contentHash);
    expect(manifest.layers['height']!.globalMaxLevel).toBe(r.globalMaxLevel);
    expect(PROVEN_SURFACES[r.contentHash]).toEqual(r.proof);
    const g = r.globalMaxLevel;
    const n = 2 ** g;
    let lo = Infinity;
    let hi = -Infinity;
    let quantum = 0;
    let tiles = 0;
    for (let face = 0; face < 6; face++) {
      for (let x = 0; x < n; x++) {
        for (let y = 0; y < n; y++) {
          const file = await source.tile(r.tileset, 'height', { face: face as 0, level: g, x, y });
          expect(file).not.toBeNull();
          const tile = await decodeTileFile(file!);
          if (tile.kind !== 'height') throw new Error(`${id}: ${g}/${face}/${x}/${y} is no height tile`);
          tiles++;
          quantum = Math.max(quantum, tile.scale);
          const h = tile.heights;
          for (let k = 0; k < h.length; k++) {
            const v = h[k]!;
            if (v < lo) lo = v;
            if (v > hi) hi = v;
          }
        }
      }
    }
    expect(tiles).toBe(6 * n * n);
    // a sample the seams replace at run time is within one quantum of the value that replaces it
    expect(hi).toBeLessThanOrEqual(r.proof.levelMax[g]! + quantum);
    expect(lo).toBeGreaterThanOrEqual(r.proof.levelMin[g]! - quantum);
    // and the proof is no loose box: the level's proven extremes are within the bicubic's overshoot of its samples
    expect(r.proof.levelMax[g]! - hi).toBeLessThan(0.3 * (hi - lo) + 1);
    expect(hi).toBeLessThanOrEqual(t.maxElevation);
    expect(lo).toBeGreaterThanOrEqual(t.minElevation);
    // the definition's top is the proven top: the data's proven maximum and the amplification's rise by construction
    expect(r.provenTop).toBeGreaterThanOrEqual(r.dataMax + r.amplification.rise);
    expect(r.provenBottom).toBeLessThanOrEqual(r.dataMin - r.amplification.drop);
    expect(t.maxElevation).toBeGreaterThanOrEqual(r.provenTop);
    expect(t.maxElevation).toBeLessThan(r.provenTop + 1);
    expect(t.minElevation).toBeLessThanOrEqual(r.provenBottom);
    expect(t.minElevation).toBeGreaterThan(r.provenBottom - 1);
    // and the provider's elevationRange is the definition's, loaded or not
    const tp = await createTerrainProvider(staged, source, { preload: 'launchSystems' });
    expect(tp.elevationRange(id)).toEqual({ min: t.minElevation, max: t.maxElevation });
  }, 240_000);

  it.each(IDS)('%s: on its summits the ground stays under the top and no higher above the stable surface than the proven bound', async (id) => {
    const r = RECORD[id]!;
    const def = staged.bodies[id]!;
    const range = { min: def.terrain!.minElevation, max: def.terrain!.maxElevation };
    const tp = await createTerrainProvider(staged, source, { preload: 'launchSystems' });
    expect(() => tp.stableSurfaceBound(id, 0)).toThrow(TerrainNotLoadedError);
    expect((await tp.loadBody(id, 'body')).ok).toBe(true);
    const R = Math.min(AWAY_RESIDENT_LEVEL, r.globalMaxLevel);
    const bound = tp.stableSurfaceBound(id, 0);
    expect(bound).not.toBeNull();
    // the pinned band's bound is the record's for the resident level in use, to the record's rounding
    expect(Math.abs(bound! - r.stable[String(R)]!.bound)).toBeLessThan(0.05);
    expect(tp.stableSurfaceBound(id, tp.pinnedBand(id))).toBe(bound);
    // a coarser stable surface is bounded too, and no tighter
    expect(tp.stableSurfaceBound(id, 3 * tp.pinnedBand(id))!).toBeGreaterThanOrEqual(bound! - 1e-9);
    const dirs = lattice(3000);
    const byHeight = dirs.map((d) => ({ d, h: tp.stableHeightAt(id, d, 0) })).sort((a, b) => b.h - a.h);
    for (const s of byHeight) {
      expect(s.h).toBeLessThanOrEqual(range.max);
      expect(s.h).toBeGreaterThanOrEqual(range.min);
    }
    const centres = [byHeight[0]!.d, byHeight[1]!.d, byHeight[2]!.d, byHeight[byHeight.length - 1]!.d, dirs[1234]!, dirs[77]!];
    const rand = generator(0x5ca9 + id.length * 131 + id.charCodeAt(0));
    const discRadius = Math.min(1500, 0.2 * def.radius);
    let worst = -Infinity;
    let highest = -Infinity;
    let lowest = Infinity;
    for (let c = 0; c < centres.length; c++) {
      const centre = centres[c]!;
      expect((await tp.loadDisc(id, centre, discRadius, 'scan')).ok).toBe(true);
      for (let k = 0; k < 250; k++) {
        const s = (0.8 * discRadius) / def.radius;
        const q = { x: centre.x + (rand() - 0.5) * s, y: centre.y + (rand() - 0.5) * s, z: centre.z + (rand() - 0.5) * s };
        const l = Math.hypot(q.x, q.y, q.z);
        const p = { x: q.x / l, y: q.y / l, z: q.z / l };
        expect(tp.residency(id, p).complete).toBe(true);
        const stable = tp.stableHeightAt(id, p, 0);
        const fine = tp.heightAt(id, p, 2);
        const ground = k % 5 === 0 ? Math.max(fine, tp.heightAt(id, p)) : fine;
        if (ground > highest) highest = ground;
        if (fine < lowest) lowest = fine;
        if (ground - stable > worst) worst = ground - stable;
      }
    }
    expect(worst).toBeLessThanOrEqual(bound!);
    expect(highest).toBeLessThanOrEqual(range.max);
    expect(lowest).toBeGreaterThanOrEqual(range.min);
  }, 240_000);
});
