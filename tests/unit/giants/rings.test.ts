/**
 * The ring strip's mip chain (planet-render round 2, item 2): premultiplied, the opacity averaged (one minus the
 * mean transmittance), and the half floats it is written in.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { loadDefs } from '@/core/defs/loader';
import { fsDefSource } from '@/core/defs/fsSource';
import { halfTexels, litFaceIF, ringColours, ringMipCount, ringMips, ringsHint, toHalf, type RingPhotometry } from '@/render/giants/rings';

describe('the ring strip', () => {
  it('has one level per halving down to a texel, and refuses a width that is not a power of two', () => {
    expect(ringMipCount(2048)).toBe(12);
    expect(() => ringMipCount(2000)).toThrow(/power of two/);
  });

  it('averages the opacity and the premultiplied colour: a gap beside an opaque ring passes half the light', () => {
    // Four texels: an opaque white ring, a gap, a half-opaque grey ring, a gap.
    const rgba = [255, 255, 255, 255, 0, 0, 0, 0, 188, 188, 188, 128, 9, 9, 9, 0];
    const mips = ringMips(rgba, 4);
    expect(mips.length).toBe(3);
    expect(mips[0]![3]).toBe(1);
    expect(mips[0]![0]).toBeCloseTo(1, 6);
    // (The colour of a gap counts for nothing.)
    expect(mips[0]![12]).toBe(0);
    expect(mips[1]![3]).toBeCloseTo(0.5, 6);
    expect(mips[1]![0]).toBeCloseTo(0.5, 6);
    const half = 128 / 255;
    expect(mips[2]![3]).toBeCloseTo((1 + half) / 4, 6);
    // Back to the colour of what is there: (sum of colour x opacity) / (sum of opacity).
    const grey = ((188 / 255 + 0.055) / 1.055) ** 2.4;
    expect(mips[2]![0]! / mips[2]![3]!).toBeCloseTo((1 + grey * half) / (1 + half), 6);
  });

  it('writes half floats exactly where they are representable and rounds to the nearest elsewhere', () => {
    expect(toHalf(0)).toBe(0);
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-2)).toBe(0xc000);
    expect(toHalf(0.5)).toBe(0x3800);
    expect(toHalf(65504)).toBe(0x7bff);
    expect(toHalf(1e6)).toBe(0x7c00);
    // The smallest subnormal and 1 + 2^-10.
    expect(toHalf(2 ** -24)).toBe(1);
    expect(toHalf(1 + 2 ** -10)).toBe(0x3c01);
    expect(Array.from(halfTexels(new Float32Array([1, 0.5])))).toEqual([0x3c00, 0x3800]);
  });
});

describe('RingRenderDef.litIF, the body generator\'s table (request lead-27), against the renderer\'s own ringColours', () => {
  it('is the opaque I/F that ringColours gives on the strip, averaged over each entry', async () => {
    const defs = await loadDefs(fsDefSource());
    const saturn = defs.bodies['saturn']!;
    const rings = saturn.render.rings!;
    const png = PNG.sync.read(fs.readFileSync(path.resolve('data/defs/render/saturn/saturn-rings.png')));
    const alpha = Array.from({ length: png.width }, (_, i) => png.data[i * 4 + 3]! / 255);
    const c = ringColours(alpha, png.width, saturn.rings![0]!.innerRadius / 1000, saturn.rings![0]!.outerRadius / 1000, saturn.rings![0]!.opticalDepthScale, rings.photometry, rings.phase);
    const lit = rings.litIF!;
    expect(lit.length).toBe(rings.opticalDepth.length);
    const per = png.width / lit.length;
    for (let k = 0; k < lit.length; k += 7) {
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let i = k * per; i < (k + 1) * per; i++) s += c[i * 3 + ch]!;
        expect(lit[k]![ch]!).toBeCloseTo(s / per, 3);
      }
    }
  });
});

describe('the rings\' hint to the meter (round 3; request core-17)', () => {
  // A uniform ring (colour 0.5, tau 1) seen face-on from 10 radii over its pole with the Sun behind the eye.
  const width = 16;
  const premult = new Float32Array(width * 4);
  const al = 1 - Math.exp(-1);
  for (let i = 0; i < width; i++) premult.set([0.5 * al, 0.5 * al, 0.5 * al, al], i * 4);
  const D = 100;
  const base = {
    centre: { x: 0, y: 0, z: -D },
    axis: { x: 0, y: 0, z: 1 },
    sunDir: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    forward: { x: 0, y: 0, z: -1 },
    tanX: 0.04,
    tanY: 0.04,
    inner: 1.5,
    outer: 2.5,
    premult,
    tauScale: 1,
    phase: { backwardG: -0.35, forwardG: 0.7, forwardShare: 0.08 },
    sunLux: [1000, 1000, 1000] as [number, number, number],
    sphere: [1, 1, 1] as [number, number, number],
    nx: 128,
    ny: 128,
  };
  it('covers the annulus\' share of the frame and has the law\'s luminance', () => {
    const h = ringsHint(base);
    const frame = (2 * D * 0.04) ** 2;
    expect(h.coverage).toBeCloseTo((Math.PI * (2.5 ** 2 - 1.5 ** 2)) / frame, 2);
    // Lit face at mu = mu0 = 1, phase 0: I/F = 0.5 (1 - exp(-2)), luminance = I/F x E / pi.
    expect(h.luminance).toBeCloseTo((0.5 * (1 - Math.exp(-2)) * 1000) / Math.PI, 0);
  });
  it('counts nothing behind the planet or in its shadow, and nothing when the rings are out of the frame', () => {
    // The Sun on the far side along the axis: the planet's shadow falls on no ring point (face-on), the unlit face.
    expect(ringsHint({ ...base, sunDir: { x: 0, y: 0, z: -1 } }).luminance).toBeGreaterThan(0);
    expect(ringsHint({ ...base, forward: { x: 1, y: 0, z: 0 }, right: { x: 0, y: 1, z: 0 }, up: { x: 0, y: 0, z: 1 } }).coverage).toBe(0);
  });
});

describe('the rings\' sunlit face from published photometry (round 3, item 3)', () => {
  const phase = { backwardG: -0.35, forwardG: 0.7, forwardShare: 0.08 };
  // A strip of 64 texels from 0 to 64 km: a thin region (tau 0.1) and an opaque one with structure (tau 1 to 4).
  const width = 64;
  const alpha = Array.from({ length: width }, (_, i) => (i < 32 ? 1 - Math.exp(-0.1) : 1 - Math.exp(-(1 + 3 * ((i * 7) % 5) / 4))));
  const p: RingPhotometry = {
    phaseDeg: 6,
    elevationsDeg: [20],
    tauExponent: 0.3,
    regions: [
      { name: 'thin', fromKm: 0, toKm: 32, iF: [[0.06, 0.055, 0.05]] },
      { name: 'opaque', fromKm: 32, toKm: 64, iF: [[0.52, 0.45, 0.35]] },
      { name: 'none', fromKm: 64, toKm: 65, scaleOf: { region: 'thin', factor: 2 } },
    ],
  };
  it('gives each region its published I/F at the published geometry, through the rings\' own law', () => {
    const c = ringColours(alpha, width, 0, 64, 1, { ...p, regions: p.regions.slice(0, 2) }, phase);
    const mu = Math.sin((20 * Math.PI) / 180);
    for (const [from, to, want] of [[0, 32, [0.06, 0.055, 0.05]], [32, 64, [0.52, 0.45, 0.35]]] as const) {
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let i = from; i < to; i++) s += c[i * 3 + ch]! * litFaceIF(-Math.log(1 - alpha[i]!), mu, 6, phase);
        expect(s / (to - from)).toBeCloseTo(want[ch]!, 4);
      }
    }
  });
  it('makes the denser ring the brighter within a region, as (tau / mean tau)^tauExponent', () => {
    const c = ringColours(alpha, width, 0, 64, 1, { ...p, regions: p.regions.slice(0, 2) }, phase);
    const tau = (i: number): number => -Math.log(1 - alpha[i]!);
    const i = 33;
    const j = 34;
    expect(c[i * 3]! / c[j * 3]!).toBeCloseTo((tau(i) / tau(j)) ** 0.3, 5);
  });
  it('says when a region has neither photometry nor a region to scale', () => {
    expect(() => ringColours(alpha, width, 0, 64, 1, { ...p, regions: [{ name: 'x', fromKm: 0, toKm: 64, scaleOf: { region: 'y', factor: 1 } }] }, phase)).toThrow(/no photometry/);
  });
});
