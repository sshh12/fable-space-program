/**
 * PROVEN bounds of a body's ground (review 1 of solar-system-sim; the contract's `elevationRange` and
 * `stableSurfaceBound`). Three facts carry every proof here:
 *
 * 1. THE DATA SURFACE OF A LEVEL LIES INSIDE ITS BEZIER NET. The surface of data level L is the Catmull-Rom
 *    bicubic of its tiles (bicubic.ts): on every cell a bicubic polynomial, which lies in the convex hull of its
 *    16 Bezier control values. `bezierNet` writes those control values for every cell of a tile (a 769 x 769
 *    grid: three per cell and axis, shared along the cell edges), so the largest and the smallest value of the
 *    net bound the surface over the tile from above and below, with no sampling.
 * 2. THE DIFFERENCE OF TWO LEVELS LIES INSIDE THE DIFFERENCE OF THEIR NETS. A cell of a finer level lies in one
 *    cell of a coarser level of the same face (the tile pyramid nests), so over that fine cell the coarser
 *    surface is a bicubic polynomial too; `bezierNet` with `cellsPerCell` > 1 writes its control values ON THE
 *    FINE CELLS (the polynomial's blossom at the sub-interval's ends). The difference of the two nets is then
 *    the net of the difference of the surfaces: its extremes bound (fine - coarse) over the tile.
 * 3. EVERY HEIGHT IS A CONVEX COMBINATION OF LEVEL SURFACES, PLUS THE AMPLIFICATION. The data chain of
 *    evaluator.ts is D = D + c (bicubic_L - D) with 0 <= c <= 1 at every step: the data height at any band is a
 *    convex combination of the level surfaces it reads (levels >= floor(log2(lambda0 / band)), and at full
 *    detail the levels from the global one up). So bounds of single levels and of pairs of levels bound the
 *    data part of every query; `amplificationRise` bounds what the procedural model adds on top.
 *
 * tools/bodies/terrain-bounds.ts runs 1 and 2 over EVERY tile of every level of a body (seams reconciled as at
 * run time) and writes the result as a `SurfaceProof`, keyed by the content hash of the tile set it was proven
 * on (provenSurfaces.ts): a proof belongs to the data, and a re-baked tile set has none until the tool is run
 * again.
 */
import type { BodyDef } from '../core/contracts/defs';
import { HEIGHT_TILE_CELLS, HEIGHT_TILE_STORED } from '../core/geo/tileCodec';
import { lunarCraterParams } from './amplification/lunarRegolith';
import type { AmplificationModel } from './amplification/types';
import { CraterField } from './craters';
import { meanTileSizeAt, smootherstep01 } from './util';

/** Control values per side of a tile's Bezier net: three per cell and the last edge. */
export const NET_SIZE = 3 * HEIGHT_TILE_CELLS + 1;
/** The deepest level a stable surface is proven for (the resident levels in use are 2 and 3). */
export const PROVEN_STABLE_LEVELS = 3;

/**
 * What is proven about the data surfaces of one tile set (every number in metres, rounded outward).
 * Written by tools/bodies/terrain-bounds.ts; `levels` = globalMaxLevel + 1 (a proof exists only for a tile set
 * without sparse levels).
 */
export interface SurfaceProof {
  /** Per data level: the least and the greatest value of the level's bicubic surface anywhere on the body. */
  levelMin: number[];
  levelMax: number[];
  /**
   * `above[c][L]`: the greatest value anywhere on the body of (surface of level L) - (surface of level c), for
   * c = 0 .. min(globalMaxLevel, PROVEN_STABLE_LEVELS) and every level L; 0 for L = c.
   */
  above: number[][];
  /** Per level c of `above`: the greatest slope of the level's surface anywhere, m per m of ground. */
  slope: number[];
}

/** The Catmull-Rom basis as cubics in t (bicubic.ts): rows = the four samples, columns = powers 0..3. */
const CR = [
  [0, -0.5, 1, -0.5],
  [1, 0, -2.5, 1.5],
  [0, 0.5, 2, -1.5],
  [0, 0, -0.5, 0.5],
] as const;

/** Blossom of the cubic with coefficients c at (t1, t2, t3): the polar form whose diagonal is the cubic itself. */
function blossom(c: readonly number[], t1: number, t2: number, t3: number): number {
  return c[0]! + (c[1]! * (t1 + t2 + t3)) / 3 + (c[2]! * (t1 * t2 + t1 * t3 + t2 * t3)) / 3 + c[3]! * t1 * t2 * t3;
}

interface NetAxis {
  /** Per net position: the four weights of the samples of its cell's stencil. */
  w: Float64Array;
  /** Per net position: the cell (0-based, relative to the first cell of the footprint) whose stencil it reads. */
  cell: Int32Array;
}
const axes = new Map<string, NetAxis>();

/**
 * The weights of one axis of a net over a footprint of 256 FINE cells, of which `n` (a power of two) lie in one cell
 * of the tile that is read, the footprint beginning `phase` of a cell into its first cell (0 when the footprint
 * begins on a cell edge; a footprint smaller than a cell, n = 512, begins at 0 or at half a cell). Net position m
 * is control value m mod 3 of fine cell floor(m / 3) (the last position is control value 3 of the last cell), and
 * fine cell k is the sub-interval [a, a + 1 / n] of cell floor(phase + k / n), a its fraction. The control values
 * of a cubic over [a, b] are its blossom at (a,a,a), (a,a,b), (a,b,b), (b,b,b).
 */
function netAxis(n: number, phase: number): NetAxis {
  const key = `${n}:${phase}`;
  let ax = axes.get(key);
  if (ax) return ax;
  if (!(n >= 1 && Number.isInteger(Math.log2(n)) && Number.isInteger(phase * n) && phase >= 0 && phase < 1)) {
    throw new RangeError(`bezierNet: ${n} fine cells to a cell from ${phase} of a cell is no footprint of the tile pyramid`);
  }
  const w = new Float64Array(NET_SIZE * 4);
  const cell = new Int32Array(NET_SIZE);
  for (let m = 0; m < NET_SIZE; m++) {
    const k = Math.min(HEIGHT_TILE_CELLS - 1, Math.floor(m / 3));
    const q = m - 3 * k;
    const c = phase + k / n;
    const a = c - Math.floor(c);
    const b = a + 1 / n;
    const t1 = q === 3 ? b : a;
    const t2 = q >= 2 ? b : a;
    const t3 = q >= 1 ? b : a;
    cell[m] = Math.floor(c);
    for (let s = 0; s < 4; s++) w[4 * m + s] = blossom(CR[s]!, t1, t2, t3);
  }
  ax = { w, cell };
  axes.set(key, ax);
  return ax;
}

const rowScratch = new Float64Array((HEIGHT_TILE_CELLS + 3) * NET_SIZE);

/**
 * The Bezier net of a height tile over a square footprint of 256 x 256 fine cells (module comment, facts 1 and
 * 2), in metres, into out[my * NET_SIZE + mx]. `q`, `scale`, `offset`: the tile's stored samples (259 x 259,
 * value = offset + scale * q; decoded heights with scale 1 and offset 0 serve as well). `cellsPerCell` = 1 with
 * `cell0X` = `cell0Y` = 0 is the tile's own net; for a tile `d` levels coarser than the footprint's,
 * `cellsPerCell` = 2^d and (`cell0X`, `cell0Y`) is the tile's cell at the footprint's low corner:
 * (x mod 2^d) * 256 / 2^d of the fine tile's index, a whole cell for d <= 8 and a half for d = 9, where the
 * footprint is half a cell wide.
 */
export function bezierNet(q: ArrayLike<number>, scale: number, offset: number, cell0X: number, cell0Y: number, cellsPerCell: number, out: Float64Array): void {
  const S = HEIGHT_TILE_STORED;
  const bx = Math.floor(cell0X);
  const by = Math.floor(cell0Y);
  const axX = netAxis(cellsPerCell, cell0X - bx);
  const axY = netAxis(cellsPerCell, cell0Y - by);
  const rows = axY.cell[NET_SIZE - 1]! + 4;
  const tmp = rowScratch;
  for (let r = 0; r < rows; r++) {
    const base = (by + r) * S + bx;
    const to = r * NET_SIZE;
    for (let m = 0; m < NET_SIZE; m++) {
      const i = base + axX.cell[m]!;
      const k = 4 * m;
      tmp[to + m] = axX.w[k]! * q[i]! + axX.w[k + 1]! * q[i + 1]! + axX.w[k + 2]! * q[i + 2]! + axX.w[k + 3]! * q[i + 3]!;
    }
  }
  for (let my = 0; my < NET_SIZE; my++) {
    const r0 = axY.cell[my]! * NET_SIZE;
    const k = 4 * my;
    const w0 = axY.w[k]! * scale;
    const w1 = axY.w[k + 1]! * scale;
    const w2 = axY.w[k + 2]! * scale;
    const w3 = axY.w[k + 3]! * scale;
    const to = my * NET_SIZE;
    for (let mx = 0; mx < NET_SIZE; mx++) {
      out[to + mx] = offset + w0 * tmp[r0 + mx]! + w1 * tmp[r0 + NET_SIZE + mx]! + w2 * tmp[r0 + 2 * NET_SIZE + mx]! + w3 * tmp[r0 + 3 * NET_SIZE + mx]!;
    }
  }
}

/**
 * The shortest ground length one cell of level `level` can have, m: the gnomonic cube's smallest scale is at
 * the face corners, a third of the scale at the face centre along the diagonal.
 */
export function shortestCell(radius: number, level: number): number {
  return (radius * 2) / (3 * HEIGHT_TILE_CELLS * 2 ** level);
}

/**
 * An upper bound of the slope (m per m of ground) of a surface whose net has adjacent control values at most
 * `step` apart: inside a cell each partial derivative per cell is at most 3 x that difference (the control
 * values of a Bezier patch's derivative), and a cell is nowhere shorter than `shortestCell`.
 */
export function slopeBound(step: number, radius: number, level: number): number {
  return (3 * Math.SQRT2 * step) / shortestCell(radius, level);
}

/** What the procedural amplification can add to and take from the data height, m, anywhere on a body. */
export interface AmplificationBound {
  /** The most it raises the ground above the data surface. */
  rise: number;
  /** The most it lowers it. */
  drop: number;
  /** How the two were obtained, for the proof's record. */
  basis: string;
}

/**
 * The bound BY CONSTRUCTION of what the amplification adds (module comment, fact 3), for the cratered models
 * that are built from `CraterField` (lunar-regolith and the two generic models derived from it):
 *  - craters: a point reads the 2 x 2 x 2 block of hash cells of each class (craters.ts), `slots` candidates a
 *    cell, so at most 8 x slots craters of a class reach it; one crater raises the ground by at most its rim
 *    height (the profile is the smooth minimum of the bowl, which is at most the rim height inside the rim, and
 *    of the ejecta, at most the rim height outside it) and lowers it by at most its depth plus a quarter of its
 *    rounding; the rim and the depth are largest for a fresh crater of the class's largest diameter; the class
 *    weight is largest where the effective level is the global one;
 *  - the noise octaves and the rocks: the model's own analytic bound (`amplitudeBound`) less the crater term it
 *    contains (two fresh craters of every class).
 * Every band-limit weight is between 0 and 1, so the bound holds at every band and for the difference between
 * two bands. It is a worst case no body comes near (eight fresh craters of the largest diameter of every class
 * with their rims through one point): proven, and far from tight. For another model the model's own analytic
 * bound is taken, in both directions.
 *
 * `log2Band` (default: none, the full-detail surface): the bound of the amplification AT THAT BAND LIMIT, where
 * a component of length len carries the weight smootherstep(log2 len - log2Band): what a band-limited surface
 * (the stable surface) holds of it. Zero at a band no component reaches.
 */
export function amplificationBound(def: BodyDef, globalMaxLevel: number, model: AmplificationModel, log2Band = -Infinity): AmplificationBound {
  const terrain = def.terrain!;
  const lambda0 = (Math.PI * def.radius) / 256;
  const reaches = model.modulatorCount > 0 && log2Band < model.maxLengthLog2(Math.log2(lambda0) - globalMaxLevel);
  if (!reaches) return { rise: 0, drop: 0, basis: 'no component of the amplification reaches the band' };
  const whole = model.amplitudeBound(log2Band, globalMaxLevel);
  if (!CRATER_FIELD_MODELS.includes(model.name)) return { rise: whole, drop: whole, basis: `the analytic bound of the model "${model.name}"` };
  const a = terrain.amplification;
  const p = lunarCraterParams(a, def.radius, globalMaxLevel, lambda0);
  const field = new CraterField(p);
  const log2MaxD = Math.log2(lambda0) - globalMaxLevel + Math.log2(a.params['craterMaxDiameterInPostings']! / 2);
  const rounding = Math.max(p.rimRoundingFresh, p.rimRoundingDegraded);
  let inModel = 0;
  let rise = 0;
  let drop = 0;
  for (const c of field.classes) {
    if (c.log2DHi <= log2MaxD + 1 && c.log2DLo > log2Band) inModel += 2 * CraterField.reliefBound(p, c.dHi);
    const wE = smootherstep01(log2MaxD - c.log2DHi) * smootherstep01(c.log2DLo - log2Band);
    if (wE === 0) continue;
    const rim = p.rimHeightToDiameter * c.dHi;
    const depth = Math.max(p.freshDepthToDiameter, p.degradedDepthToDiameter) * c.dHi;
    rise += wE * 8 * c.slots * rim;
    drop += wE * 8 * c.slots * (depth + (rounding * (depth + rim)) / 4);
  }
  const rest = whole - inModel;
  if (!(rest >= 0)) throw new Error(`terrain bounds: the analytic bound of "${model.name}" (${whole} m) is below its own crater term (${inModel} m) on body "${def.id}"`);
  return { rise: rise + rest, drop: drop + rest, basis: `craters by construction (8 x slots of every class, fresh, at the largest diameter), noise octaves and rocks by the analytic bound of "${model.name}"` };
}
const CRATER_FIELD_MODELS: readonly string[] = ['lunar-regolith', 'rocky-generic', 'icy-generic'];

/**
 * The longest ground distance between a point and a vertex of the collision quad it lies in, m (a quad of the
 * body's deepest render tiles, 64 to a side; the factor covers the cube's distortion).
 */
export function collisionQuadReach(radius: number, maxRenderLevel: number): number {
  return (1.5 * Math.SQRT2 * meanTileSizeAt(radius, maxRenderLevel)) / 64;
}

/**
 * The proven upper bound of (ground - stable surface) from a proof (the contract's `stableSurfaceBound`).
 * `level` = log2(lambda0 / band) of the stable surface's band, at most `residentLevel`. The stable surface is a
 * convex combination of the surfaces of levels floor(level) and floor(level) + 1 (of `residentLevel` alone at
 * that level, of level 0 alone below it); the ground at any band no coarser is a convex combination of the
 * surfaces from floor(level) up, plus what the amplification raises, and the collision surface is that ground
 * at the vertices of a quad `quadReach` across: at a point p of that quad it is at most the mean over the
 * vertices of (data at the vertex - stable data at the vertex) + (stable data at the vertex - stable data at p)
 * + the amplification at the vertex, less the amplification the stable surface holds at p. So the bound is the
 * levels' difference + the slope of the stable data across the quad + `rise` + `stableDrop`, the most the
 * amplification LOWERS the stable surface (`amplificationBound` at the stable band: zero unless the resident
 * level is the tile set's deepest). Null when the proof does not reach the level.
 */
export function stableBoundFromProof(proof: SurfaceProof, residentLevel: number, level: number, rise: number, quadReach: number, stableDrop = 0): number | null {
  const top = Math.min(residentLevel, proof.above.length - 1);
  if (top < residentLevel) return null;
  const a = level >= residentLevel ? residentLevel : Math.max(0, Math.floor(level));
  const b = Math.min(a + 1, residentLevel);
  let worst = 0;
  let slope = 0;
  for (let c = a; c <= b; c++) {
    const row = proof.above[c]!;
    for (let L = a; L < row.length; L++) if (row[L]! > worst) worst = row[L]!;
    if (proof.slope[c]! > slope) slope = proof.slope[c]!;
  }
  return worst + rise + stableDrop + slope * quadReach;
}
