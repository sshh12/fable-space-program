/**
 * The pure parts of the giants feature: the flow's phases (a function of the universe time alone, bounded, no
 * step where a phase restarts), the photometric rule of the load normalisation, the sphere space and the limb.
 */
import { describe, expect, it } from 'vitest';
import type { AtmosphereRenderDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3 } from '@/core/math';
import { centreTerms, flowPhases, hgForwardShare, limbOutline, planetographicDeg, shellColumns, tentColumn, toSphereSpace, unprintFit, unprintTexel, windAt, zonalRates, type MapHistograms } from '@/render/giants';

const shell = (rayleigh: [number, number, number], H: number, absorb: [number, number, number] = [0, 0, 0], halfWidth = 1): AtmosphereRenderDef => ({
  topAltitude: 11 * H,
  rayleighScattering: rayleigh,
  rayleighScaleHeight: H,
  mieScattering: 0,
  mieAbsorption: 0,
  mieScaleHeight: H,
  miePhaseG: 0.7,
  absorberAbsorption: absorb,
  absorberCenterAltitude: 0,
  absorberHalfWidth: halfWidth,
  groundAlbedo: 0.5,
});

describe('the flow of a deck', () => {
  it('is a function of the time alone: two phases half a period apart, weights summing to 1, 0 where a phase restarts', () => {
    const T = 3600;
    for (const ut of [0, 1, 900, 1800, 3599.9, 9.38240818e8, 4.2e10]) {
      const p = flowPhases(ut, T);
      expect(p.weight[0] + p.weight[1]).toBeCloseTo(1, 12);
      expect(Math.abs(p.shift[0])).toBeLessThanOrEqual(T / 2);
      expect(Math.abs(p.shift[1])).toBeLessThanOrEqual(T / 2);
      expect(Math.abs(Math.abs(p.shift[0] - p.shift[1]) - T / 2)).toBeLessThan(1e-3);
      expect(flowPhases(ut, T)).toEqual(p);
    }
    // Where phase 0 restarts (its shift jumps from +T/2 to -T/2) its weight is 0: the picture is continuous.
    const before = flowPhases(T - 1e-3, T);
    const after = flowPhases(T + 1e-3, T);
    expect(before.weight[0]).toBeLessThan(1e-5);
    expect(after.weight[0]).toBeLessThan(1e-5);
    expect(Math.abs(before.shift[1] - after.shift[1])).toBeLessThan(0.01);
  });

  it('turns the table into angular rates on the spheroid (planetographic latitudes converted)', () => {
    const table = { latitude: 'planetographic' as const, latitudeDeg: [-90, 0, 90], eastwardMps: [0, 100, 0] };
    expect(windAt(table, 0)).toBe(100);
    expect(windAt(table, 45)).toBe(50);
    expect(planetographicDeg(45, 71492e3, 66854e3)).toBeGreaterThan(45);
    const rates = zonalRates(table, 71492e3, 66854e3);
    expect(rates[45]).toBeCloseTo(100 / 71492e3, 12);
    expect(rates[0]).toBe(0);
    expect(rates[90]).toBe(0);
  });
});

describe('the map un-printed (round 4, ruling 1 of request planet-render-2: one transform per channel under the ceiling)', () => {
  type Rgb = [number, number, number];
  const LIN = Float64Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  /** 8-bit sRGB of a linear value. */
  const to8 = (v: number): number => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  /**
   * The worker's histograms of a map whose 180 bands of 1 degree hold, each, `texels(latDeg)` (linear colours, every
   * band the same count): rgb (8-bit bins) or luminance (1024 bins).
   */
  const histOf = (texels: (latDeg: number) => Rgb[], lum = false): MapHistograms => {
    const bands = 180;
    const sources = lum ? 1 : 3;
    const bins = lum ? 1024 : 256;
    const values = new Float64Array(sources * bins);
    for (let s = 0; s < sources; s++) for (let b = 0; b < bins; b++) values[s * bins + b] = lum ? (b + 0.5) / bins : LIN[b]!;
    const counts = new Float64Array(bands * sources * bins);
    const latRad = new Float64Array(bands);
    let perBand = 0;
    for (let j = 0; j < bands; j++) {
      const latDeg = 89.5 - j;
      latRad[j] = (latDeg * Math.PI) / 180;
      const list = texels(latDeg);
      perBand = list.length;
      for (const t of list) {
        if (lum) counts[j * bins + Math.min(bins - 1, Math.floor((0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]) * bins))]! += 1;
        else for (let c = 0; c < 3; c++) counts[(j * 3 + c) * bins + to8(t[c]!)]! += 1;
      }
    }
    return { sources, bins, values, bands, latRad, counts, perBand };
  };
  const none = centreTerms(shellColumns(shell([0, 0, 0], 27000)));
  const spec = (target: Rgb, beltZone: Rgb | null, zoneRedOverGreen: number | null = null, ceiling = 0.97, channels: 'rgb' | 'luminance' = 'rgb', multipleScatteringIF: Rgb = [0, 0, 0]) => ({ discCentreIF: target, albedoCeiling: ceiling, multipleScatteringIF, unprint: { channels, beltZone, zoneRedOverGreen, whiteClouds: null, maxBlueOverRed: null } });
  /** Belts (darker, redder) at 5 to 15 degrees either side of the equator, zones elsewhere. */
  const banded = (lat: number): Rgb[] => (Math.abs(lat) > 5 && Math.abs(lat) < 15 ? [[0.3, 0.2, 0.12]] : [[0.5, 0.5, 0.45]]);
  const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;

  it('without a shell the deck at the disc centre IS the target (a Lambert deck at mu = mu0 = 1); the map\'s own contrast kept without an aim', () => {
    for (let c = 0; c < 3; c++) {
      expect(none.down[c]).toBeCloseTo(1, 12);
      expect(none.shell[c]).toBe(0);
    }
    const f = unprintFit(spec([0.5, 0.45, 0.4], null), histOf(banded), none);
    f.modelIF.forEach((v, c) => expect(v).toBeCloseTo([0.5, 0.45, 0.4][c]!, 3));
    expect(f.gamma).toEqual([1, 1, 1]);
    f.deckRatio.forEach((r, c) => expect(r).toBeCloseTo(f.mapRatio[c]!, 9));
    expect(f.short).toEqual([false, false, false]);
    expect(f.maxAlbedo).toBeLessThanOrEqual(0.97);
  });

  it('the contrast aimed at is met per channel where the ceiling allows, the light kept', () => {
    const f = unprintFit(spec([0.4, 0.38, 0.3], [0.8, 0.7, 0.6]), histOf(banded), none);
    // (The map's own: 0.6 / 0.4 / 0.27 by its 8-bit values.)
    f.deckRatio.forEach((r, c) => expect(r).toBeCloseTo([0.8, 0.7, 0.6][c]!, 2));
    f.modelIF.forEach((v, c) => expect(v).toBeCloseTo([0.4, 0.38, 0.3][c]!, 3));
    expect(f.ceilingBound).toEqual([false, false, false]);
  });

  it('the ceiling holds the contrast short of the aim: the steepest the ceiling allows, no texel over it, the light kept', () => {
    const f = unprintFit(spec([0.75, 0.75, 0.7], [0.3, 0.3, 0.3], null, 0.9), histOf(banded), none);
    expect(f.ceilingBound).toEqual([true, true, true]);
    f.deckRatio.forEach((r) => expect(r).toBeGreaterThan(0.3));
    f.modelIF.forEach((v, c) => expect(v).toBeCloseTo([0.75, 0.75, 0.7][c]!, 3));
    expect(f.maxAlbedo).toBeLessThanOrEqual(0.9);
    // (The zones are the brightest texels here: at the ceiling within the bisection's step.)
    expect(f.zone[1]).toBeGreaterThan(0.89);
  });

  it('the zones\' hue: the brightest row\'s red over green as named, the centre\'s luminance and blue over green the table\'s', () => {
    const target: Rgb = [0.4, 0.42, 0.35];
    const f = unprintFit(spec(target, [0.8, 0.7, 0.6], 1.03), histOf(banded), none);
    expect(f.zone[0] / f.zone[1]).toBeCloseTo(1.03, 3);
    expect(luma(f.modelIF)).toBeCloseTo(luma(target), 4);
    expect(f.modelIF[2] / f.modelIF[1]).toBeCloseTo(target[2] / target[1], 4);
  });

  it('a light no deck carries under the ceiling is said short, and the ceiling holds', () => {
    const f = unprintFit(spec([0.99, 0.99, 0.99], null, null, 0.9), histOf(banded), none);
    expect(f.short).toEqual([true, true, true]);
    expect(f.maxAlbedo).toBeLessThanOrEqual(0.9 + 1e-9);
    f.modelIF.forEach((v) => expect(v).toBeLessThan(0.9));
  });

  it('a false-colour map: only its luminance is the light - one hue wherever the transform\'s powers are equal; a texel over the ceiling keeps its hue', () => {
    // A stain: redder texels in a band that a luminance fit must not show redder.
    const stained = (lat: number): Rgb[] => (Math.abs(lat - 30) < 3 ? [[0.6, 0.3, 0.3]] : [[0.3, 0.45, 0.5]]);
    const f = unprintFit(spec([0.35, 0.6, 0.75], null, null, 0.97, 'luminance'), histOf(stained, true), none);
    expect(f.gamma).toEqual([1, 1, 1]);
    const a = unprintTexel(f, [0.4, 0.4, 0.4]);
    const b = unprintTexel(f, [0.2, 0.2, 0.2]);
    expect(a[0] / a[1]).toBeCloseTo(b[0] / b[1], 9);
    const hot = unprintTexel({ gamma: [1, 1, 1], k: [3, 2, 1], ceiling: 0.9 }, [0.5, 0.5, 0.5]);
    expect(Math.max(...hot)).toBeCloseTo(0.9, 12);
    expect(hot[1] / hot[0]).toBeCloseTo(2 / 3, 12);
    expect(() => unprintFit(spec([0.35, 0.6, 0.75], null, null, 0.97, 'rgb'), histOf(stained, true), none)).toThrow(/source channels/);
  });

  it('a shell darkens the deck it covers and adds its backscatter', () => {
    const cols = shellColumns(shell([2.0e-6, 4.0e-6, 9.7e-6], 27000));
    expect(cols.scattering[2]).toBeCloseTo(9.7e-6 * 27000, 9);
    expect(cols.backscatterPerSr[0]).toBeCloseTo(1.5 / (4 * Math.PI), 6);
    const t = centreTerms(cols);
    for (let c = 0; c < 3; c++) {
      const tau = cols.scattering[c]!;
      // Conservative Rayleigh: the direct beam and half of what it loses go on.
      expect(t.down[c]).toBeCloseTo(Math.exp(-tau) + 0.5 * (1 - Math.exp(-tau)), 12);
      expect(t.shell[c]).toBeGreaterThan(0);
    }
    const f = unprintFit(spec([0.5, 0.5, 0.5], null), histOf(banded), t);
    f.modelIF.forEach((v) => expect(v).toBeCloseTo(0.5, 3));
    f.centreAlbedo.forEach((v, c) => expect(v * t.down[c]! * t.up[c]! + t.shell[c]!).toBeCloseTo(0.5, 3));
    // What the renderer draws beyond the model's single scattering (measured) is the shell's too: the deck is darker by it.
    const extra: Rgb = [0.02, 0.05, 0.1];
    const g = unprintFit(spec([0.5, 0.5, 0.5], null, null, 0.97, 'rgb', extra), histOf(banded), t);
    g.modelIF.forEach((v) => expect(v).toBeCloseTo(0.5, 3));
    g.centreAlbedo.forEach((v, c) => expect(v * t.down[c]! * t.up[c]! + t.shell[c]! + extra[c]!).toBeCloseTo(0.5, 3));
    expect(hgForwardShare(0)).toBeCloseTo(0.5, 9);
    expect(hgForwardShare(0.7)).toBeGreaterThan(0.85);
  });

  it('the absorbing layer: the column of the tent above the deck', () => {
    expect(tentColumn(0, 1000)).toBeCloseTo(500, 9);
    expect(tentColumn(25000, 15000)).toBeCloseTo(15000, 9);
    expect(tentColumn(5000, 10000)).toBeCloseTo(10000 - 25000000 / 20000, 6);
  });
});

describe('the deck as an ellipsoid', () => {
  const s = { a: 71492e3, c: 66854e3, R: 69911e3 };
  const axis = { x: 0, y: 0, z: 1 };
  it('the sphere space maps the ellipsoid onto the sphere of R, and back', () => {
    for (const dir of [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, v3.normalize({ x: 1, y: 2, z: 3 })]) {
      // The ellipsoid's point in the direction dir.
      const k = 1 / Math.sqrt((dir.x ** 2 + dir.y ** 2) / s.a ** 2 + dir.z ** 2 / s.c ** 2);
      const p = v3.scale(dir, k);
      expect(v3.len(toSphereSpace(p, axis, s)) / s.R).toBeCloseTo(1, 12);
      const back = toSphereSpace(toSphereSpace(p, axis, s), axis, s, true);
      expect(v3.dist(back, p)).toBeLessThan(1e-6);
    }
  });

  it('the limb: every outline point lies on the ellipsoid and its line of sight is tangent there', () => {
    const pose = { centerRelCam: { x: 20 * s.R, y: 3e6, z: 4e7 }, qFixedToRoot: quat.fromAxisAngle({ x: 1, y: 0, z: 0 }, 0.3) } as unknown as BodyPose;
    const z = quat.rotate(pose.qFixedToRoot, axis);
    const pts = limbOutline(pose, s, 64);
    expect(pts.length).toBe(64);
    for (const p of pts) {
      const rel = v3.sub(p, pose.centerRelCam);
      const along = v3.dot(rel, z);
      const perp = v3.sub(rel, v3.scale(z, along));
      expect(v3.lenSq(perp) / s.a ** 2 + (along * along) / s.c ** 2).toBeCloseTo(1, 9);
      // The ellipsoid's normal is perpendicular to the line of sight (p is camera-relative: the sight line is p).
      const n = v3.normalize(v3.add(v3.scale(perp, 1 / s.a ** 2), v3.scale(z, along / s.c ** 2)));
      expect(Math.abs(v3.dot(n, v3.normalize(p)))).toBeLessThan(1e-9);
    }
  });
});
