/**
 * planet-render round 3, item 1: the pure pieces of the deck's detail below its map (src/render/giants/detail.ts).
 */
import { describe, expect, it } from 'vitest';
import { detailTint, localContrast, LOCAL_CONTRAST_SCALE, noiseVolume, NOISE_SIZE, prng, stretchTable, DETAIL_SHEAR_STRETCH } from '@/render/giants/detail';
import { FLOW_LAT_ROWS, FLOW_LAT_STEP_DEG, zonalRates } from '@/render/giants/flow';
import { giantDataOf } from '@/render/giants/data';
import type { BodyDef, DefLibrary } from '@/core/contracts/defs';
import { loadDefs, validateLibrary } from '@/core/defs/loader';
import { fsDefSource } from '@/core/defs/fsSource';

describe('the noise volume', () => {
  const v = noiseVolume(1);
  it('is deterministic from its seed and differs between seeds', () => {
    expect(noiseVolume(1)).toEqual(v);
    const w = noiseVolume(2);
    let same = 0;
    for (let i = 0; i < 4096; i++) if (w[i] === v[i]) same++;
    expect(same).toBeLessThan(400);
  });
  it('holds four channels of zero-mean unit-RMS noise (stored as 0.5 + n / 8)', () => {
    expect(v.length).toBe(NOISE_SIZE ** 3 * 4);
    for (let c = 0; c < 4; c++) {
      let s = 0;
      let s2 = 0;
      const n = NOISE_SIZE ** 3;
      for (let i = 0; i < n; i++) {
        const x = (v[i * 4 + c]! / 255 - 0.5) * 8;
        s += x;
        s2 += x * x;
      }
      expect(Math.abs(s / n)).toBeLessThan(0.05);
      expect(Math.sqrt(s2 / n)).toBeGreaterThan(0.95);
      expect(Math.sqrt(s2 / n)).toBeLessThan(1.05);
    }
  });
  it('tiles: the last texel and the first of a row differ as two neighbours do, not more', () => {
    const at = (x: number, y: number, z: number): number => v[((z * NOISE_SIZE + y) * NOISE_SIZE + x) * 4]!;
    let seam = 0;
    let inner = 0;
    for (let y = 0; y < NOISE_SIZE; y++) {
      for (let z = 0; z < NOISE_SIZE; z++) {
        seam += Math.abs(at(NOISE_SIZE - 1, y, z) - at(0, y, z));
        inner += Math.abs(at(31, y, z) - at(32, y, z));
      }
    }
    expect(seam / inner).toBeLessThan(1.3);
    expect(seam / inner).toBeGreaterThan(0.7);
  });
});

describe('the stretched latitude', () => {
  // Jupiter's zonal wind table (data/defs/render/jupiter.deck.json): strong shear at the 23.7 N jet.
  const lat = [-90, -72, -65, -61, -57, -53, -48, -45, -41, -37, -34, -31, -27, -24, -20, -17, -12, -7, -3, 0, 3, 7, 12, 17, 21, 23.7, 26, 29, 31, 33, 35, 38, 40, 43, 46, 48, 52, 56, 60, 65, 72, 90];
  const u = [0, 10, 30, 5, 35, -15, 30, -10, 25, -15, 40, -20, 40, 15, -10, -60, 0, 130, 90, 80, 95, 130, 15, -25, 30, 150, -15, 30, 10, -10, 25, -10, 25, -10, 30, 10, 25, 15, 25, 10, 10, 0];
  const rates = zonalRates({ latitude: 'planetographic', latitudeDeg: lat, eastwardMps: u }, 71492000, 66854000);
  const G = stretchTable(rates, FLOW_LAT_STEP_DEG);
  it('is monotonic, 0 at the equator, odd about it', () => {
    expect(G.length).toBe(FLOW_LAT_ROWS);
    expect(G[(FLOW_LAT_ROWS - 1) / 2]).toBe(0);
    for (let i = 1; i < G.length; i++) expect(G[i]!).toBeGreaterThan(G[i - 1]!);
  });
  it('stretches by at most 1 + DETAIL_SHEAR_STRETCH, and at least 1 (sin(lat) where the wind is even)', () => {
    const d = (FLOW_LAT_STEP_DEG * Math.PI) / 180;
    for (let i = 1; i < G.length; i++) {
      const latMid = ((-90 + (i - 0.5) * FLOW_LAT_STEP_DEG) * Math.PI) / 180;
      const s = (G[i]! - G[i - 1]!) / (Math.cos(latMid) * d);
      if (Math.cos(latMid) < 0.05) continue;
      expect(s).toBeGreaterThan(0.99);
      expect(s).toBeLessThan(1 + DETAIL_SHEAR_STRETCH + 0.05);
    }
  });
  it('a calm planet is the sphere: G = sin(lat)', () => {
    const calm = stretchTable(new Float64Array(FLOW_LAT_ROWS), FLOW_LAT_STEP_DEG);
    for (let i = 0; i < FLOW_LAT_ROWS; i++) expect(calm[i]!).toBeCloseTo(Math.sin(((-90 + i * FLOW_LAT_STEP_DEG) * Math.PI) / 180), 3);
  });
});

describe('the local contrast of a map', () => {
  const w = 256;
  const h = 128;
  it('is 0 on a flat map and grows with the map\'s own contrast at the resolved scale', () => {
    const flat = new Float32Array(w * h).fill(0.4);
    const c0 = localContrast(flat, w, h, 100, 200);
    expect(c0.width).toBe(128);
    expect(c0.height).toBe(64);
    expect(Math.max(...c0.data)).toBe(0);
    const rnd = prng(7);
    // Blobs of 4 texels (400 km, twice the resolved scale), 2 % and 4 % in luminance.
    const blobs = Array.from({ length: (w / 4) * (h / 4) }, () => rnd() - 0.5);
    const map = (amp: number): Float32Array => {
      const m = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = 0.4 * (1 + amp * blobs[(y >> 2) * (w / 4) + (x >> 2)]!);
      return m;
    };
    const mean = (c: { data: Uint8Array }): number => c.data.reduce((a, b) => a + b, 0) / c.data.length / 255 * LOCAL_CONTRAST_SCALE;
    const a = mean(localContrast(map(0.1), w, h, 100, 200));
    const b = mean(localContrast(map(0.2), w, h, 100, 200));
    expect(a).toBeGreaterThan(0.005);
    expect(b / a).toBeGreaterThan(1.8);
    expect(b / a).toBeLessThan(2.2);
  });
});

describe('the detail\'s tint', () => {
  const h = 180;
  // Rows of a banded map: belts (every third band of 10 degrees within 40 degrees of the equator) at 0.5 / 0.4 / 0.3 of
  // the zones' 0.8 / 0.8 / 0.8.
  const rows = new Float64Array(h * 3);
  for (let j = 0; j < h; j++) {
    const lat = 90 - (j + 0.5);
    const belt = Math.abs(lat) < 40 && Math.floor((lat + 90) / 10) % 3 === 0;
    for (let c = 0; c < 3; c++) rows[j * 3 + c] = belt ? 0.8 * [0.5, 0.4, 0.3][c]! : 0.8;
  }
  it('makes the belts\' colour from a darker stroke: e_c = ln r_c / ln r_Y', () => {
    const t = detailTint(rows, h, [1, 1, 1]);
    const rY = 0.2126 * 0.5 + 0.7152 * 0.4 + 0.0722 * 0.3;
    expect(t[0]).toBeCloseTo(Math.log(0.5) / Math.log(rY), 2);
    expect(t[1]).toBeCloseTo(Math.log(0.4) / Math.log(rY), 2);
    expect(t[2]).toBeCloseTo(Math.log(0.3) / Math.log(rY), 2);
  });
  it('is neutral for a map without bands', () => {
    expect(detailTint(new Float64Array(h * 3).fill(0.5), h, [1, 1, 1])).toEqual([1, 1, 1]);
  });
});

describe('the deck\'s detail and the rings\' photometry in the definitions (request lead-27: the loader checks them)', () => {
  it('are required and checked by the loader, naming the body\'s file; the giants read them as they are', async () => {
    const defs = await loadDefs(fsDefSource());
    const jupiter = defs.bodies['jupiter']!;
    expect(giantDataOf(jupiter).deck.detail.resolvedKm).toBeGreaterThan(0);
    expect(giantDataOf(defs.bodies['saturn']!).rings!.photometry.regions.length).toBeGreaterThan(0);
    const withDetail = (detail: unknown): DefLibrary => ({ ...defs, bodies: { ...defs.bodies, jupiter: { ...jupiter, render: { ...jupiter.render, deck: { ...jupiter.render.deck!, detail } } } as BodyDef } });
    expect(() => validateLibrary(withDetail(undefined))).toThrow(/bodies\/jupiter\.json.*render\.deck\.detail/);
    expect(() => validateLibrary(withDetail({ resolvedKm: 0, gain: 1, warp: 0, seed: 1 }))).toThrow(/resolvedKm/);
    expect(() => validateLibrary(withDetail({ resolvedKm: 100, gain: -1, warp: 0, seed: 1 }))).toThrow(/gain/);
    expect(() => validateLibrary(withDetail({ resolvedKm: 100, gain: 1, warp: 2.5, seed: 1 }))).toThrow(/warp/);
    expect(() => validateLibrary(withDetail({ resolvedKm: 100, gain: 1, warp: 0, seed: 1.5 }))).toThrow(/seed/);
    expect(() => validateLibrary(withDetail({ resolvedKm: 100, gain: 1, warp: 0.3, seed: 1 }))).not.toThrow();
    const saturn = defs.bodies['saturn']!;
    const withRings = (photometry: unknown): DefLibrary => ({ ...defs, bodies: { ...defs.bodies, saturn: { ...saturn, render: { ...saturn.render, rings: { ...saturn.render.rings!, photometry } } } as BodyDef } });
    expect(() => validateLibrary(withRings(undefined))).toThrow(/render\.rings\.photometry/);
    expect(() => validateLibrary(withRings({ ...saturn.render.rings!.photometry, tauExponent: 2 }))).toThrow(/tauExponent/);
  });
});
