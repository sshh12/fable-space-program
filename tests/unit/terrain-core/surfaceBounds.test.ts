/**
 * The arithmetic of the terrain proofs (src/terrain/surfaceBounds.ts), against the run-time interpolation itself:
 *  - the Bezier net of a tile reproduces the bicubic at the cell corners and CONTAINS it everywhere (20,000
 *    random points of a tile of random samples: each inside the 16 control values of its cell);
 *  - the net of a coarser tile on the cells of a finer one is the same surface (corners equal, points contained),
 *    so the difference of two nets contains the difference of two levels;
 *  - `stableBoundFromProof` takes the levels the stable surface and the ground can be made of.
 */
import { describe, expect, it } from 'vitest';
import { HEIGHT_TILE_CELLS, HEIGHT_TILE_STORED } from '../../../src/core/geo/tileCodec';
import { bicubicSample } from '../../../src/terrain/bicubic';
import { bezierNet, NET_SIZE, stableBoundFromProof, type SurfaceProof } from '../../../src/terrain/surfaceBounds';
import type { TileEntry } from '../../../src/terrain/tileStore';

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

function randomTile(seed: number, scale: number, offset: number): { q: Int16Array; scale: number; offset: number } {
  const rand = generator(seed);
  const q = new Int16Array(HEIGHT_TILE_STORED * HEIGHT_TILE_STORED);
  // rough relief with spikes: white noise on a random walk
  let walk = 0;
  for (let i = 0; i < q.length; i++) {
    walk += (rand() - 0.5) * 400;
    walk *= 0.98;
    q[i] = Math.round(walk + (rand() < 0.01 ? (rand() - 0.5) * 20000 : (rand() - 0.5) * 300));
  }
  return { q, scale, offset };
}

const sample = (t: { q: Int16Array; scale: number; offset: number }, u: number, v: number): number => {
  const out = new Float64Array(3);
  bicubicSample(t as unknown as TileEntry, u, v, out, 0);
  return out[0]!;
};

describe('the Bezier net of a height tile', () => {
  const tile = randomTile(0xbe21e7, 0.5, -1234.5);
  const net = new Float64Array(NET_SIZE * NET_SIZE);
  bezierNet(tile.q, tile.scale, tile.offset, 0, 0, 1, net);

  it('equals the bicubic at every cell corner', () => {
    let worst = 0;
    for (let cy = 0; cy <= HEIGHT_TILE_CELLS; cy += 5) {
      for (let cx = 0; cx <= HEIGHT_TILE_CELLS; cx += 3) {
        worst = Math.max(worst, Math.abs(net[3 * cy * NET_SIZE + 3 * cx]! - sample(tile, cx / HEIGHT_TILE_CELLS, cy / HEIGHT_TILE_CELLS)));
      }
    }
    expect(worst).toBeLessThan(1e-8);
  });

  it('contains the bicubic everywhere: 20,000 random points, each inside the 16 control values of its cell', () => {
    const rand = generator(7);
    let outside = 0;
    let tightest = Infinity;
    for (let k = 0; k < 20000; k++) {
      const u = rand();
      const v = rand();
      const cx = Math.min(HEIGHT_TILE_CELLS - 1, Math.floor(u * HEIGHT_TILE_CELLS));
      const cy = Math.min(HEIGHT_TILE_CELLS - 1, Math.floor(v * HEIGHT_TILE_CELLS));
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          const c = net[(3 * cy + j) * NET_SIZE + 3 * cx + i]!;
          if (c < lo) lo = c;
          if (c > hi) hi = c;
        }
      }
      const h = sample(tile, u, v);
      if (h < lo - 1e-9 || h > hi + 1e-9) outside++;
      tightest = Math.min(tightest, hi - h, h - lo);
    }
    expect(outside).toBe(0);
    // and the hull is no loose box: some point comes within a metre of its cell's extreme on relief of kilometres
    expect(tightest).toBeLessThan(1);
  });
});

describe('the net of a coarser tile on the cells of a finer one', () => {
  const coarse = randomTile(0xc0a25e, 1, 250);
  const net = new Float64Array(NET_SIZE * NET_SIZE);

  it.each([
    [2, 0, 128],
    [4, 192, 64],
    [16, 240, 0],
    [256, 255, 255],
    // a footprint HALF a cell wide (a tile nine levels finer), from a cell edge and from the middle of a cell
    [512, 100, 37],
    [512, 127.5, 200.5],
  ])('is the same surface at %i fine cells to a coarse one, from cell (%i, %i)', (per, cell0X, cell0Y) => {
    bezierNet(coarse.q, coarse.scale, coarse.offset, cell0X, cell0Y, per, net);
    const rand = generator(per);
    const at = (fu: number, fv: number): number => sample(coarse, (cell0X + (fu * HEIGHT_TILE_CELLS) / per) / HEIGHT_TILE_CELLS, (cell0Y + (fv * HEIGHT_TILE_CELLS) / per) / HEIGHT_TILE_CELLS);
    let worst = 0;
    for (let cy = 0; cy <= HEIGHT_TILE_CELLS; cy += 17) {
      for (let cx = 0; cx <= HEIGHT_TILE_CELLS; cx += 13) worst = Math.max(worst, Math.abs(net[3 * cy * NET_SIZE + 3 * cx]! - at(cx / HEIGHT_TILE_CELLS, cy / HEIGHT_TILE_CELLS)));
    }
    expect(worst).toBeLessThan(1e-7);
    let outside = 0;
    for (let k = 0; k < 5000; k++) {
      const u = rand();
      const v = rand();
      const cx = Math.min(HEIGHT_TILE_CELLS - 1, Math.floor(u * HEIGHT_TILE_CELLS));
      const cy = Math.min(HEIGHT_TILE_CELLS - 1, Math.floor(v * HEIGHT_TILE_CELLS));
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          const c = net[(3 * cy + j) * NET_SIZE + 3 * cx + i]!;
          if (c < lo) lo = c;
          if (c > hi) hi = c;
        }
      }
      const h = at(u, v);
      if (h < lo - 1e-7 || h > hi + 1e-7) outside++;
    }
    expect(outside).toBe(0);
  });
});

describe('stableBoundFromProof', () => {
  // above[c][L] of a body with levels 0..4
  const proof: SurfaceProof = {
    levelMin: [-10, -20, -30, -40, -50],
    levelMax: [10, 20, 30, 40, 50],
    above: [
      [0, 900, 800, 700, 1000],
      [50, 0, 300, 400, 500],
      [60, 70, 0, 150, 200],
      [80, 90, 30, 0, 100],
    ],
    slope: [0.1, 0.2, 0.3, 0.4],
  };

  it('at the pinned band the stable surface is the resident level alone and the ground is made of the levels from it up', () => {
    expect(stableBoundFromProof(proof, 2, 2, 0, 0)).toBe(200);
    expect(stableBoundFromProof(proof, 3, 3, 0, 0)).toBe(100);
    expect(stableBoundFromProof(proof, 2, 7.5, 0, 0)).toBe(200);
  });

  it('at a coarser band it is a blend of two levels, and the ground may be either of them or finer', () => {
    // band level 1.4 on a resident level of 3: the stable surface blends levels 1 and 2; the ground from level 1 up
    expect(stableBoundFromProof(proof, 3, 1.4, 0, 0)).toBe(500);
    // below level 0: level 0 alone
    expect(stableBoundFromProof(proof, 2, -3, 0, 0)).toBe(1000);
  });

  it('adds what the amplification raises and the slope of the stable surface across a collision quad', () => {
    expect(stableBoundFromProof(proof, 2, 2, 40, 10)).toBeCloseTo(200 + 40 + 0.3 * 10, 12);
  });

  it('has no answer for a resident level the proof does not reach', () => {
    expect(stableBoundFromProof(proof, 4, 4, 0, 0)).toBeNull();
  });
});
