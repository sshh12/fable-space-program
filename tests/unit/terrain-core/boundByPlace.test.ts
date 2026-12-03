/**
 * THE BOUND OF THE STABLE SURFACE BY PLACE (`TerrainProvider.stableSurfaceBoundAt`; src/terrain/surfaceField.ts;
 * docs/handoff/solar-system-sim.md R2.10).
 *
 * The field itself (no data): the cells' text decodes to the bytes it was made of; the envelope is at least the
 * value of the cell a point lies in, on a field of random cells with single spikes at the edges and the corners
 * of the cube; it is continuous across the cells, the faces and the corners; its change per metre of ground is
 * within `slopeBound`.
 *
 * On the baked tile sets, for every body with a field (the 25 away bodies of the staged library at the level
 * they are held at, the Earth and the Moon):
 *  (a) THE ENVELOPE DOMINATES, by a scan of this test's own (nothing of the tools' arithmetic): the stored
 *      samples of the height tiles, read from the tile files, against the provider's own stable surface at the
 *      sample's direction. Every tile of the finest global level of an away body; on the home bodies every tile
 *      of level 5, the finest global tiles under the field's greatest cells, 1,500 more of them and 300 of every
 *      sparse level, taken by a seeded generator. In every tile the samples that come nearest the bound are
 *      looked for on a lattice and then asked exactly. And with the full detail loaded about the places that
 *      came nearest: the ground at a band of 2 m and the collision surface.
 *  (b) NO STEP: along great circles through a corner of the cube, across face edges and at random, and at 1 m
 *      steps across an edge and a corner, the bound changes by no more per metre of ground than the record
 *      states for the body.
 * Nothing here pins a value of today's data (the tools are run again after every bake): the properties, and what
 * the design rests on (the lunar site and the splashdown stay under 1,200 m; the launch site does not, and is
 * covered point by point).
 * Skipped without the baked tiles.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '../../../src/core/contracts/defs';
import { TerrainNotLoadedError, type TileManifest } from '../../../src/core/contracts/terrain';
import { fsDefSource } from '../../../src/core/defs/fsSource';
import { loadDefs } from '../../../src/core/defs/loader';
import { faceStToDir, latLonToDir, tileUvToDir, type FaceId } from '../../../src/core/geo/cubeSphere';
import { decodeTileFile } from '../../../src/core/geo/tileCodec';
import type { Vec3 } from '../../../src/core/math/vec3';
import { createFsTileSource } from '../../../src/terrain/fsTileSource';
import { PROVEN_FIELDS } from '../../../src/terrain/provenFields';
import { PROVEN_HOME_FIELDS } from '../../../src/terrain/provenFieldsHome';
import { createTerrainProvider, type TerrainAuthority } from '../../../src/terrain/provider';
import { decodeFieldCells, encodeFieldCells, fieldCode, fieldUnit, FIELD_TOP_CODE, SurfaceField, type SurfaceFieldRecord } from '../../../src/terrain/surfaceField';
import { REPO_ROOT } from './helpers';

const TILES = path.join(REPO_ROOT, 'data', 'tiles');
const DEG = Math.PI / 180;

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
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
/** The point `angle` radians along the great circle from `a` towards `b` (both unit, not opposite). */
function along(a: Vec3, b: Vec3, angle: number): Vec3 {
  const n = unit(cross(a, b));
  const t = cross(n, a);
  return { x: Math.cos(angle) * a.x + Math.sin(angle) * t.x, y: Math.cos(angle) * a.y + Math.sin(angle) * t.y, z: Math.cos(angle) * a.z + Math.sin(angle) * t.z };
}

function syntheticRecord(level: number, values: Float32Array, max: number): SurfaceFieldRecord {
  const u = fieldUnit(max);
  return { stableLevel: 2, topLevel: 5, level, unit: u, max, allowance: 0, coarse: [[0, 1, 2], [1, 0, 1], [2, 1, 0]], slope: [0.1, 0.2, 0.3], cells: encodeFieldCells(values, u) };
}

describe('the field by place and its envelope', () => {
  it('the cells are stored as bytes rounded up, runs coded, and decode to what they were made of', () => {
    const rand = generator(7);
    const values = new Float32Array(6 * 16 * 16);
    for (let k = 0; k < values.length; k++) values[k] = k % 97 < 60 ? 0 : k % 5 === 0 ? 300 : rand() * 5000;
    values[11] = 4070;
    const u = fieldUnit(5000);
    expect(u).toBe(16);
    expect(fieldUnit(99)).toBe(1);
    expect(fieldUnit(255)).toBe(2);
    expect(fieldUnit(1e6)).toBe(16);
    const text = encodeFieldCells(values, u);
    const codes = decodeFieldCells(text, values.length);
    for (let k = 0; k < values.length; k++) {
      expect(codes[k]).toBe(fieldCode(values[k]!, u));
      // rounded UP, and the top code beyond 254 counts
      if (codes[k]! < FIELD_TOP_CODE) expect(codes[k]! * u).toBeGreaterThanOrEqual(values[k]!);
      else expect(values[k]!).toBeGreaterThan(254 * u);
    }
    // the runs of zeros cost next to nothing
    expect(text.length).toBeLessThan(values.length);
    expect(() => decodeFieldCells(text, values.length + 1)).toThrow();
    const field = new SurfaceField(syntheticRecord(4, values, 5000));
    // a cell beyond 254 counts is answered by the body's greatest value
    expect(field.cell(0, 11, 0)).toBe(5000);
    expect(field.top).toBe(5000);
  });

  it('the envelope is at least the cell a point lies in, everywhere, with spikes at the edges and the corners of the cube', () => {
    const level = 3;
    const n = 2 ** level;
    const rand = generator(99);
    const values = new Float32Array(6 * n * n);
    for (let k = 0; k < values.length; k++) values[k] = rand() < 0.5 ? 0 : rand() * 900;
    // spikes: a corner cell of every face, and cells in the middle of an edge
    for (let face = 0; face < 6; face++) {
      values[(face * n + 0) * n + 0] = 3000 + face;
      values[(face * n + (n - 1)) * n + 3] = 2500 + face;
      values[(face * n + 4) * n + (n - 1)] = 2000 + face;
    }
    const field = new SurfaceField(syntheticRecord(level, values, 3005));
    let checked = 0;
    for (let face = 0; face < 6; face++) {
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const cell = field.cell(face, x, y);
          expect(cell).toBeGreaterThanOrEqual(values[(face * n + y) * n + x]!);
          for (let b = 0; b <= 8; b++) {
            for (let a = 0; a <= 8; a++) {
              // the closed cell, its edges and corners included (a hair inside, so that the face is this one)
              const s = -1 + (2 * (x + Math.min(Math.max(a / 8, 1e-9), 1 - 1e-9))) / n;
              const t = -1 + (2 * (y + Math.min(Math.max(b / 8, 1e-9), 1 - 1e-9))) / n;
              expect(field.at(faceStToDir(face as FaceId, s, t))).toBeGreaterThanOrEqual(cell - 1e-6);
              checked++;
            }
          }
        }
      }
    }
    expect(checked).toBe(6 * n * n * 81);
    // a node is the greatest of the cells that touch it, whichever face names it: the three faces of a corner agree
    // (the corner of cell (0, 0) of face 0, where its spike stands: seen from face 0, from face 3 and from face 5)
    const atCorner = field.at({ x: 1, y: -1, z: -1 });
    expect(atCorner).toBeGreaterThanOrEqual(3000);
    expect(Math.abs(field.at({ x: 1 + 1e-9, y: -1, z: -1 }) - atCorner)).toBeLessThan(1e-3);
    expect(Math.abs(field.at({ x: 1, y: -1 - 1e-9, z: -1 }) - atCorner)).toBeLessThan(1e-3);
    expect(Math.abs(field.at({ x: 1, y: -1, z: -1 - 1e-9 }) - atCorner)).toBeLessThan(1e-3);
    // and the middle of an edge: the spike of cell (n - 1, 4) of face 0 stands on the edge it shares with face 2
    const onEdge = faceStToDir(0, 1, -1 + (2 * 4.5) / n);
    const atEdge = field.at(onEdge);
    expect(atEdge).toBeGreaterThanOrEqual(2000);
    expect(Math.abs(field.at({ x: onEdge.x, y: onEdge.y * (1 + 1e-9), z: onEdge.z }) - atEdge)).toBeLessThan(1e-3);
    expect(Math.abs(field.at({ x: onEdge.x * (1 + 1e-9), y: onEdge.y, z: onEdge.z }) - atEdge)).toBeLessThan(1e-3);
  });

  it('the envelope has no step: its change per metre of ground is within slopeBound on tracks across cells, edges and corners', () => {
    const level = 4;
    const n = 2 ** level;
    const rand = generator(1234);
    const values = new Float32Array(6 * n * n);
    for (let k = 0; k < values.length; k++) values[k] = rand() < 0.7 ? rand() * 300 : rand() * 4000;
    const field = new SurfaceField(syntheticRecord(level, values, 4000));
    const radius = 1_000_000;
    const g = field.slopeBound(radius);
    expect(g).toBeGreaterThan(0);
    const starts: Vec3[] = [unit({ x: 1, y: 1, z: 1 }), unit({ x: 1, y: 1, z: 0 }), unit({ x: 1, y: 0.3, z: 1 }), { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }];
    for (let k = 0; k < 12; k++) starts.push(unit({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 }));
    let steepest = 0;
    for (const a of starts) {
      const b = unit({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 });
      const count = 40_000;
      const d = (2 * Math.PI) / count;
      let last = field.at(a);
      for (let k = 1; k <= count; k++) {
        const v = field.at(along(a, b, k * d));
        const per = Math.abs(v - last) / (radius * d);
        if (per > steepest) steepest = per;
        last = v;
      }
    }
    expect(steepest).toBeLessThanOrEqual(g * (1 + 1e-9));
    // and the bound is no empty one: the tracks come within a factor of it
    expect(steepest).toBeGreaterThan(0.1 * g);
  });
});

interface FieldDescription {
  level: number;
  cells: number;
  unit: number;
  encodedBytes: number;
  beyondTheEnvelope: number;
  greatest: number;
  shareOver1200m: number;
  shareOver2000m: number;
  changePerMetreOfGround: number;
}
interface AwayRecord {
  tileset: string;
  contentHash: string;
  globalMaxLevel: number;
  amplification: { rise: number };
  field: FieldDescription & { stableLevel: number };
}
interface HomeRecord {
  tileset: string;
  contentHash: string;
  residentLevel: number;
  seaLevel: number | null;
  seamAllowance: number;
  amplification: { rise: number };
  bound: number;
  field?: FieldDescription;
}
const AWAY = (JSON.parse(readFileSync(path.join(REPO_ROOT, 'tools', 'bodies', 'sources', 'terrain-bounds.json'), 'utf8')) as { bodies: Record<string, AwayRecord> }).bodies;
const HOME = (JSON.parse(readFileSync(path.join(REPO_ROOT, 'tools', 'bodies', 'sources', 'terrain-bounds-home.json'), 'utf8')) as { bodies: Record<string, HomeRecord> }).bodies;
const AWAY_IDS = Object.keys(AWAY).sort();
const HOME_IDS = Object.keys(HOME).sort();
const HAS_ALL = AWAY_IDS.length > 0 && [...AWAY_IDS.map((id) => AWAY[id]!.tileset), ...HOME_IDS.map((id) => HOME[id]!.tileset)].every((set) => existsSync(path.join(TILES, set, 'manifest.json')));

describe.skipIf(!HAS_ALL)('the bound of the stable surface by place, on the baked tile sets', () => {
  let staged: DefLibrary;
  const source = createFsTileSource(TILES);
  beforeAll(async () => {
    // The live library, data/defs by itself (the name is of the time the 32 bodies stood under data/staged).
    staged = await loadDefs(fsDefSource(path.join(REPO_ROOT, 'data', 'defs')));
  });

  interface Near {
    slack: number;
    dir: Vec3;
  }
  /**
   * The samples of one height tile against the stable surface and the bound at their own directions: the `keep`
   * samples that come nearest the bound on a lattice of every 16th sample are asked exactly. Returns the least
   * slack found (bound's data part - (sample - stable surface)) and where; throws where a sample exceeds it.
   */
  async function scanTile(tp: TerrainAuthority, id: string, tileset: string, key: { face: FaceId; level: number; x: number; y: number }, notData: number, seaFloor: number, keep: number): Promise<Near> {
    const file = await source.tile(tileset, 'height', key);
    if (!file) throw new Error(`${id}: height tile ${key.level}/${key.face}/${key.x}/${key.y} is missing`);
    const tile = await decodeTileFile(file);
    if (tile.kind !== 'height') throw new Error(`${id}: no height tile`);
    const h = tile.heights;
    // the lattice: stable surface and bound at every 16th cell corner (17 x 17), interpolated between
    const stableAt = new Float64Array(17 * 17);
    const boundAt = new Float64Array(17 * 17);
    for (let b = 0; b <= 16; b++) {
      for (let a = 0; a <= 16; a++) {
        const dir = tileUvToDir(key, a / 16, b / 16);
        stableAt[b * 17 + a] = tp.stableHeightAt(id, dir, 0);
        boundAt[b * 17 + a] = tp.stableSurfaceBoundAt(id, dir, 0)!;
      }
    }
    const best: { slack: number; i: number; j: number }[] = [];
    for (let j = 0; j <= 256; j++) {
      const fb = j / 16;
      const b0 = Math.min(15, Math.floor(fb));
      const tb = fb - b0;
      for (let i = 0; i <= 256; i++) {
        // sample (i + 1, j + 1) of the stored 259 x 259 stands at the cell corner (i, j) of the tile
        const v = h[(j + 1) * 259 + i + 1]!;
        if (v <= seaFloor) continue;
        const fa = i / 16;
        const a0 = Math.min(15, Math.floor(fa));
        const ta = fa - a0;
        const k = b0 * 17 + a0;
        const lerp = (f: Float64Array): number => (1 - tb) * ((1 - ta) * f[k]! + ta * f[k + 1]!) + tb * ((1 - ta) * f[k + 17]! + ta * f[k + 18]!);
        const slack = lerp(boundAt) - notData - (v - lerp(stableAt));
        if (best.length < keep || slack < best[best.length - 1]!.slack) {
          best.push({ slack, i, j });
          best.sort((p, q) => p.slack - q.slack);
          if (best.length > keep) best.pop();
        }
      }
    }
    let near: Near = { slack: Infinity, dir: tileUvToDir(key, 0.5, 0.5) };
    for (const c of best) {
      const dir = tileUvToDir(key, c.i / 256, c.j / 256);
      const above = h[(c.j + 1) * 259 + c.i + 1]! - tp.stableHeightAt(id, dir, 0);
      const slack = tp.stableSurfaceBoundAt(id, dir, 0)! - notData - above;
      // a sample the seams replace at run time is within one quantum of the value that replaces it
      if (slack < -tile.scale - 0.05) {
        throw new Error(`${id}: the sample of tile ${key.level}/${key.face}/${key.x}/${key.y} at (${c.i}, ${c.j}) stands ${above.toFixed(2)} m above the stable surface, ${(-slack).toFixed(2)} m more than the data part of stableSurfaceBoundAt there`);
      }
      if (slack < near.slack) near = { slack, dir };
    }
    return near;
  }

  /** With the full detail loaded about `centres`: the ground at a band of 2 m and the collision surface stay under the bound at their own place. */
  async function detailAt(tp: TerrainAuthority, id: string, centres: Vec3[], seaLevel: number | null, seed: number): Promise<{ points: number; least: number }> {
    const radius = staged.bodies[id]!.radius;
    const discRadius = Math.min(1500, 0.2 * radius);
    const rand = generator(seed);
    let points = 0;
    let least = Infinity;
    for (const centre of centres) {
      expect((await tp.loadDisc(id, centre, discRadius, 'scan')).ok).toBe(true);
      for (let k = 0; k < 250; k++) {
        const s = (0.8 * discRadius) / radius;
        const p = unit({ x: centre.x + (rand() - 0.5) * s, y: centre.y + (rand() - 0.5) * s, z: centre.z + (rand() - 0.5) * s });
        expect(tp.residency(id, p).complete).toBe(true);
        const stable = tp.stableHeightAt(id, p, 0);
        const fine = tp.heightAt(id, p, 2);
        const ground = k % 5 === 0 ? Math.max(fine, tp.heightAt(id, p)) : fine;
        // under the sea a craft meets the water, not the ground
        if (seaLevel !== null && ground <= seaLevel) continue;
        const slack = tp.stableSurfaceBoundAt(id, p, 0)! - (ground - stable);
        expect(slack, `${id}: the ground stands ${(ground - stable).toFixed(1)} m above the stable surface`).toBeGreaterThanOrEqual(0);
        if (slack < least) least = slack;
        points++;
      }
    }
    tp.release('scan');
    return { points, least };
  }

  /** The bound along great circles and across an edge and a corner at 1 m steps: its greatest change per metre of ground. */
  function steepestOf(tp: TerrainAuthority, id: string, seed: number): number {
    const radius = staged.bodies[id]!.radius;
    const rand = generator(seed);
    let steepest = 0;
    const track = (a: Vec3, b: Vec3, from: number, to: number, count: number): void => {
      const d = (to - from) / count;
      let last = tp.stableSurfaceBoundAt(id, along(a, b, from), 0)!;
      for (let k = 1; k <= count; k++) {
        const v = tp.stableSurfaceBoundAt(id, along(a, b, from + k * d), 0)!;
        const per = Math.abs(v - last) / (radius * d);
        if (per > steepest) steepest = per;
        last = v;
      }
    };
    const corner = unit({ x: 1, y: 1, z: 1 });
    const edge = unit({ x: 1, y: 1, z: 0.37 });
    for (let k = 0; k < 6; k++) {
      const b = unit({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 });
      track(corner, b, 0, 2 * Math.PI, 30_000);
      track(edge, b, 0, 2 * Math.PI, 30_000);
      track(unit({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 }), b, 0, 2 * Math.PI, 30_000);
      // 1 m steps, 2 km either side of the corner and of the edge
      track(corner, b, -2000 / radius, 2000 / radius, 4000);
      track(edge, b, -2000 / radius, 2000 / radius, 4000);
    }
    return steepest;
  }

  /** The bound at the field's greatest node: the body's own bound is the greatest value of the bound by place. */
  function greatestOf(tp: TerrainAuthority, id: string, field: SurfaceField): number {
    // the top code stands for the body's greatest value, and the field reaches it (to its rounding up, and to the
    // centimetre the proofs are rounded outward by: a body whose data never stands above its stable surface has cells of 0)
    expect(field.top).toBeGreaterThanOrEqual(field.record.max - 0.011);
    expect(field.top - field.record.max).toBeLessThan(Math.max(field.record.unit, 0.011));
    for (let face = 0; face < 6; face++) {
      for (let j = 0; j <= field.n; j++) {
        for (let i = 0; i <= field.n; i++) {
          if (field.node(face, i, j) === field.top) return tp.stableSurfaceBoundAt(id, faceStToDir(face as FaceId, -1 + (2 * i) / field.n, -1 + (2 * j) / field.n), 0)!;
        }
      }
    }
    throw new Error('the field has no greatest node');
  }

  it.each(AWAY_IDS)('%s: the envelope dominates every stored sample of the finest level and the full detail where it comes nearest, and has no step', async (id) => {
    const r = AWAY[id]!;
    const manifest: TileManifest = await source.manifest(r.tileset);
    expect(manifest.contentHash).toBe(r.contentHash);
    const record = PROVEN_FIELDS[r.contentHash];
    expect(record, 'the field of the live tile set').toBeDefined();
    expect(record!.level).toBe(r.field.level);
    expect(record!.cells.length).toBe(r.field.encodedBytes);
    const tp = await createTerrainProvider(staged, source, { preload: 'launchSystems' });
    expect(() => tp.stableSurfaceBoundAt(id, { x: 1, y: 0, z: 0 }, 0)).toThrow(TerrainNotLoadedError);
    expect((await tp.loadBody(id, 'body')).ok).toBe(true);
    const whole = tp.stableSurfaceBound(id, 0)!;
    // what the bound holds beyond the data: the amplification's rise and drop and the quad term (the record's sum, rounded up)
    const notData = r.field.beyondTheEnvelope;
    const g = r.globalMaxLevel;
    const n = 2 ** g;
    const nearest: Near[] = [];
    for (let face = 0; face < 6; face++) {
      for (let x = 0; x < n; x++) {
        for (let y = 0; y < n; y++) {
          const near = await scanTile(tp, id, r.tileset, { face: face as FaceId, level: g, x, y }, notData - 0.011, -Infinity, 3);
          nearest.push(near);
          expect(tp.stableSurfaceBoundAt(id, near.dir, 0)!).toBeLessThanOrEqual(whole);
        }
      }
    }
    nearest.sort((a, b) => a.slack - b.slack);
    expect(Math.abs(greatestOf(tp, id, new SurfaceField(record!)) - whole)).toBeLessThan(0.011);
    const detail = await detailAt(tp, id, [nearest[0]!.dir, nearest[1]!.dir, nearest[Math.floor(nearest.length / 2)]!.dir], null, 0xb0b + id.length * 77 + id.charCodeAt(1));
    expect(detail.points).toBe(750);
    const steepest = steepestOf(tp, id, 0x51de + id.charCodeAt(0));
    expect(steepest).toBeLessThanOrEqual(r.field.changePerMetreOfGround * (1 + 1e-9) + 1e-9);
    console.info(`${id}: ${6 * n * n} tiles of level ${g}; least slack of a sample ${nearest[0]!.slack.toFixed(1)} m, of the full detail ${detail.least.toFixed(1)} m; the bound changes by at most ${steepest.toExponential(2)} m per m on the tracks (the record: ${r.field.changePerMetreOfGround})`);
  }, 900_000);

  it.each(HOME_IDS)('%s: the envelope dominates the stored samples (level 5 whole, the finest global and the sparse levels where the field is greatest and at random) and the full detail, and has no step', async (id) => {
    const r = HOME[id]!;
    const manifest: TileManifest = await source.manifest(r.tileset);
    expect(manifest.contentHash).toBe(r.contentHash);
    const record = PROVEN_HOME_FIELDS[r.contentHash];
    expect(record, 'the field of the live tile set').toBeDefined();
    const description = r.field!;
    const tp = await createTerrainProvider(staged, source, { preload: 'launchSystems' });
    const whole = tp.stableSurfaceBound(id, 0)!;
    // the body's own bound is proven now, and is the greatest of the field
    expect(whole).not.toBeNull();
    expect(Math.abs(whole - r.bound)).toBeLessThan(1.5);
    // beyond the data: everything but the seam allowance, which is what a stored sample may differ by
    const notData = description.beyondTheEnvelope - r.seamAllowance;
    // nothing that cannot stand above the sea counts (the record's rise is rounded up to the metre: a metre for that)
    const seaFloor = r.seaLevel === null ? -Infinity : r.seaLevel - r.amplification.rise + 1;
    const hl = manifest.layers['height']!;
    const g = hl.globalMaxLevel;
    const rand = generator(0xface + id.charCodeAt(0));
    const keys: { face: FaceId; level: number; x: number; y: number }[] = [];
    for (let face = 0; face < 6; face++) for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) keys.push({ face: face as FaceId, level: 5, x, y });
    // the finest global tiles under the field's greatest cells
    const field = new SurfaceField(record!);
    const cells: { v: number; face: number; x: number; y: number }[] = [];
    for (let face = 0; face < 6; face++) for (let y = 0; y < field.n; y++) for (let x = 0; x < field.n; x++) cells.push({ v: field.cell(face, x, y), face, x, y });
    cells.sort((a, b) => b.v - a.v);
    const seen = new Set<string>();
    const add = (face: number, level: number, x: number, y: number): void => {
      const name = `${level}/${face}/${x}/${y}`;
      if (seen.has(name)) return;
      seen.add(name);
      keys.push({ face: face as FaceId, level, x, y });
    };
    for (const c of cells.slice(0, 150)) {
      // the tile of the finest global level at the middle of the cell
      const shift = field.level - g;
      if (shift >= 0) add(c.face, g, c.x >> shift, c.y >> shift);
      else for (let a = 0; a < 2 ** -shift; a++) for (let b = 0; b < 2 ** -shift; b++) add(c.face, g, (c.x << -shift) + a, (c.y << -shift) + b);
    }
    for (let k = 0; k < 1500; k++) add(Math.floor(rand() * 6), g, Math.floor(rand() * 2 ** g), Math.floor(rand() * 2 ** g));
    for (const [level, rects] of Object.entries(hl.coverage)) {
      const all: { face: number; x: number; y: number }[] = [];
      for (const rect of rects) for (let x = rect.x0; x <= rect.x1; x++) for (let y = rect.y0; y <= rect.y1; y++) all.push({ face: rect.face, x, y });
      for (let k = 0; k < Math.min(300, all.length); k++) {
        const t = all.length <= 300 ? all[k]! : all[Math.floor(rand() * all.length)]!;
        add(t.face, Number(level), t.x, t.y);
      }
    }
    const nearest: Near[] = [];
    for (const key of keys) nearest.push(await scanTile(tp, id, r.tileset, key, notData - 0.011, seaFloor, 3));
    nearest.sort((a, b) => a.slack - b.slack);
    expect(Math.abs(greatestOf(tp, id, field) - whole)).toBeLessThan(0.011);
    const detail = await detailAt(tp, id, [nearest[0]!.dir, nearest[1]!.dir, nearest[2]!.dir, nearest[Math.floor(nearest.length / 2)]!.dir], r.seaLevel, 0xd00d + id.charCodeAt(0));
    expect(detail.points).toBeGreaterThan(200);
    const steepest = steepestOf(tp, id, 0x51de + id.charCodeAt(0));
    expect(steepest).toBeLessThanOrEqual(description.changePerMetreOfGround * (1 + 1e-9) + 1e-9);
    console.info(`${id}: ${keys.length} tiles; least slack of a sample ${nearest[0]!.slack.toFixed(1)} m, of the full detail ${detail.least.toFixed(1)} m (${detail.points} points); the bound changes by at most ${steepest.toExponential(2)} m per m on the tracks (the record: ${description.changePerMetreOfGround})`);
  }, 1_800_000);

  it('where the original mission flies low: the lunar site and the splashdown stay under 1,200 m (the rules altitude stands there to the bit), the launch site is covered point by point, and real mountains stand far over it', async () => {
    const tp = await createTerrainProvider(staged, source, { preload: 'launchSystems' });
    const disc = (bodyId: string, latDeg: number, lonDeg: number, radiusM: number): number => {
      const c = latLonToDir(latDeg * DEG, lonDeg * DEG);
      const east = unit(cross({ x: 0, y: 0, z: 1 }, c));
      const north = cross(c, east);
      const radius = staged.bodies[bodyId]!.radius;
      let worst = 0;
      for (let ring = 0; ring <= 40; ring++) {
        for (let k = 0; k < 72; k++) {
          const a = ((radiusM / radius) * ring) / 40;
          const p = unit({ x: c.x + a * (Math.cos(k * 5 * DEG) * east.x + Math.sin(k * 5 * DEG) * north.x), y: c.y + a * (Math.cos(k * 5 * DEG) * east.y + Math.sin(k * 5 * DEG) * north.y), z: c.z + a * (Math.cos(k * 5 * DEG) * east.z + Math.sin(k * 5 * DEG) * north.z) });
          worst = Math.max(worst, tp.stableSurfaceBoundAt(bodyId, p, 0)!);
        }
      }
      return worst;
    };
    // (bound + 100 m) / 0.65 <= 2 km: the island's trigger there is the rules' altitude itself
    const pad = disc('earth', 18.987556, -155.603239, 5000);
    const site = disc('moon', 0.661471, 23.435999, 30_000);
    const splash = disc('earth', 15.072, -140.803, 100_000);
    expect(site).toBeLessThan(1150);
    expect(splash).toBeLessThan(1150);
    // The launch site is NOT under 1,200 m: the stable surface dips hundreds of metres under the sea within a kilometre
    // of the pad, the island's hand-over is measured from it, and the amplification's worst case stands on top. What
    // must hold there holds: with the full detail loaded, the ground above the sea is under the bound at its own
    // place everywhere within 10 km of the pad, the pad's disc and its blend ring included (the collision surface too).
    const padDir = latLonToDir(18.987556 * DEG, -155.603239 * DEG);
    await tp.loadDisc('earth', padDir, 11_500, 'pad');
    const rand = generator(0x9ad);
    let padPoints = 0;
    let padLeast = Infinity;
    let padMost = -Infinity;
    for (let k = 0; k < 4000; k++) {
      // a third of the points within 600 m of the pad (its disc and ring), the rest within 10 km
      const reach = (k % 3 === 0 ? 600 : 10_000) / 6371000;
      const p = unit({ x: padDir.x + (rand() - 0.5) * 2 * reach, y: padDir.y + (rand() - 0.5) * 2 * reach, z: padDir.z + (rand() - 0.5) * 2 * reach });
      const stable = tp.stableHeightAt('earth', p, 0);
      const ground = Math.max(tp.heightAt('earth', p, 2), k % 3 === 0 ? tp.heightAt('earth', p) : -Infinity);
      if (ground <= 0) continue;
      const slack = tp.stableSurfaceBoundAt('earth', p, 0)! - (ground - stable);
      expect(slack).toBeGreaterThanOrEqual(0);
      padPoints++;
      if (slack < padLeast) padLeast = slack;
      if (ground - stable > padMost) padMost = ground - stable;
    }
    expect(padPoints).toBeGreaterThan(1000);
    tp.release('pad');
    // K2 and Dhaulagiri (the record's first real mountains): the ground stands more than 2 km above the stable surface there, and the bound says so
    const k2 = disc('earth', 35.88, 76.51, 3000);
    const dhaulagiri = disc('earth', 28.7, 83.49, 3000);
    expect(k2).toBeGreaterThan(2200);
    expect(dhaulagiri).toBeGreaterThan(2100);
    for (const [lat, lon] of [
      [35.88, 76.51],
      [28.7, 83.49],
    ] as const) {
      const d = latLonToDir(lat * DEG, lon * DEG);
      await tp.loadDisc('earth', d, 3000, 'peak');
      let highest = -Infinity;
      for (let i = -20; i <= 20; i++) {
        for (let j = -20; j <= 20; j++) {
          const p = unit({ x: d.x + (i * 100) / 6371000, y: d.y + (j * 100) / 6371000, z: d.z + ((i - j) * 50) / 6371000 });
          const above = tp.heightAt('earth', p, 2) - tp.stableHeightAt('earth', p, 0);
          expect(above).toBeLessThanOrEqual(tp.stableSurfaceBoundAt('earth', p, 0)!);
          highest = Math.max(highest, above);
        }
      }
      // real ground that the rules' 2 km alone would meet inside the stable answer
      expect(highest).toBeGreaterThan(0.65 * 2000);
    }
    console.info(`the bound by place: Ka Lae within 5 km ${pad.toFixed(0)} m (the ground stands up to ${padMost.toFixed(0)} m above the stable surface within 10 km, least slack ${padLeast.toFixed(0)} m over ${padPoints} points), the lunar site within 30 km ${site.toFixed(0)} m, the splashdown within 100 km ${splash.toFixed(0)} m; K2 ${k2.toFixed(0)} m, Dhaulagiri ${dhaulagiri.toFixed(0)} m`);
  }, 600_000);
});
