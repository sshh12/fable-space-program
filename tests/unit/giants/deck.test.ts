/**
 * The pure parts of the giants feature: the flow's phases (a function of the universe time alone, bounded, no
 * step where a phase restarts), the photometric rule of the load normalisation, the sphere space and the limb.
 */
import { describe, expect, it } from 'vitest';
import type { AtmosphereRenderDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3 } from '@/core/math';
import { ceilingOf, centreTerms, colourBalance, deckNormalisation, flowPhases, hgForwardShare, limbOutline, planetographicDeg, shellColumns, softCeiling, tentColumn, toSphereSpace, windAt, zonalRates } from '@/render/giants';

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

describe('the load normalisation (decision D1 of round 2: the published disc-centre I/F, a physical albedo)', () => {
  type Rgb = [number, number, number];
  /** A map of one balanced colour x everywhere (the worker's histograms by the brightest channel, over 0..2). */
  const uniform = (x: Rgb, balance: Rgb = [1, 1, 1]) => {
    const bins = 2048;
    const area = new Array<number>(bins).fill(0);
    const bin = Math.min(bins - 1, Math.floor((Math.max(...x) / 2) * bins));
    area[bin] = 1;
    const sums = [0, 1, 2].map((c) => area.map((a) => a * x[c]!)) as [number[], number[], number[]];
    return { top: 2, balance, centreArea: area, centreSums: sums, wholeArea: area };
  };
  const grey = (v: number) => uniform([v, v, v]);
  const photometry = (target: Rgb, knee = 0.6, ceiling = 0.9) => ({ discCentreIF: target, albedoKnee: knee, albedoCeiling: ceiling });

  it('without a shell the deck at the disc centre IS the target (a Lambert deck at mu = mu0 = 1), below the knee untouched', () => {
    const none = shellColumns(shell([0, 0, 0], 27000));
    const t = centreTerms(none);
    for (let c = 0; c < 3; c++) {
      expect(t.down[c]).toBeCloseTo(1, 12);
      expect(t.shell[c]).toBe(0);
    }
    const n = deckNormalisation(photometry([0.5, 0.5, 0.5]), grey(0.25), none);
    expect(n.short).toBe(false);
    expect(n.factor).toBeCloseTo(2, 6);
    n.modelIF.forEach((v) => expect(v).toBeCloseTo(0.5, 6));
    expect(n.compressedShare).toBe(0);
  });

  it('the colour balance gives the deck the chromaticity of render.meanColor; the target is met in luminance', () => {
    const m: Rgb = [0.24, 0.45, 0.57];
    const map: Rgb = [0.21, 0.4, 0.44];
    const balance = colourBalance(map, m);
    const lm = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    balance.forEach((b, c) => expect((b * map[c]!) / (0.2126 * map[0] + 0.7152 * map[1] + 0.0722 * map[2])).toBeCloseTo(m[c]! / lm, 9));
    const none = shellColumns(shell([0, 0, 0], 27000));
    const n = deckNormalisation(photometry([0.23, 0.5, 0.6]), uniform([0, 1, 2].map((c) => map[c]! * balance[c]!) as Rgb, balance), none);
    const ly = 0.2126 * n.modelIF[0] + 0.7152 * n.modelIF[1] + 0.0722 * n.modelIF[2];
    expect(ly).toBeCloseTo(0.2126 * 0.23 + 0.7152 * 0.5 + 0.0722 * 0.6, 6);
    // (Below the knee: the model's colour is the balanced map's, meanColor's.)
    n.modelIF.forEach((c, i) => expect(c / ly).toBeCloseTo(m[i]! / lm, 6));
  });

  it('the ceiling compresses a texel by its brightest channel: its hue is kept', () => {
    const x: Rgb = [0.5, 1.0, 1.1];
    const y = ceilingOf(x, 0.6, 0.9);
    expect(Math.max(...y)).toBeLessThan(0.9);
    expect(y[0] / y[2]).toBeCloseTo(x[0] / x[2], 12);
    expect(y[1] / y[2]).toBeCloseTo(x[1] / x[2], 12);
    expect(ceilingOf([0.3, 0.5, 0.55], 0.6, 0.9)).toEqual([0.3, 0.5, 0.55]);
  });

  it('a shell darkens the deck it covers and adds its backscatter; the factor makes up the difference', () => {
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
    const n = deckNormalisation(photometry([0.5, 0.5, 0.5]), grey(0.3), cols);
    expect(n.factor).toBeGreaterThan(0.5 / 0.3);
    expect(n.shellShare).toBeGreaterThan(0);
    expect(hgForwardShare(0)).toBeCloseTo(0.5, 9);
    expect(hgForwardShare(0.7)).toBeGreaterThan(0.85);
  });

  it('the ceiling: no albedo passes it, the top is compressed softly (continuous, slope 1 at the knee), and a target over it is said', () => {
    expect(softCeiling(0.5, 0.6, 0.9)).toBe(0.5);
    expect(softCeiling(0.6 + 1e-6, 0.6, 0.9)).toBeCloseTo(0.6 + 1e-6, 9);
    expect(softCeiling(1.5, 0.6, 0.9)).toBeLessThan(0.9);
    expect(softCeiling(1e6, 0.6, 0.9)).toBeLessThanOrEqual(0.9);
    expect(softCeiling(0.8, 0.6, 0.9)).toBeLessThan(0.8);
    const none = shellColumns(shell([0, 0, 0], 1000));
    // A target the deck reaches only over its knee: met, with the map's top compressed.
    const reach = deckNormalisation(photometry([0.7, 0.7, 0.7]), grey(0.4), none);
    expect(reach.short).toBe(false);
    reach.modelIF.forEach((v) => expect(v).toBeCloseTo(0.7, 6));
    expect(reach.compressedShare).toBeGreaterThan(0);
    expect(reach.maxAlbedo).toBeLessThan(0.9);
    // A target over the ceiling: the rule says it cannot, the albedo stays under the ceiling.
    const over = deckNormalisation(photometry([0.95, 0.95, 0.95]), grey(0.4), none);
    expect(over.short).toBe(true);
    // (The model takes a bin's texels at the bin's centre: within the bin's width of the ceiling.)
    over.centreAlbedo.forEach((v) => expect(v).toBeLessThanOrEqual(0.9 + 1e-3));
    expect(() => deckNormalisation(photometry([0.5, 0.5, 0.5], 0.9, 1.0), grey(0.4), none)).toThrow(/ceiling/);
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
