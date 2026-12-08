/**
 * The pure parts of the giants feature: the flow's phases (a function of the universe time alone, bounded, no
 * step where a phase restarts), the photometric rule of the load normalisation, the sphere space and the limb.
 */
import { describe, expect, it } from 'vitest';
import type { AtmosphereRenderDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3 } from '@/core/math';
import { ceilingFactorOf, deckNormalisation, flowPhases, fullPhaseTerms, limbOutline, planetographicDeg, shellColumns, tentColumn, toSphereSpace, windAt, zonalRates } from '@/render/giants';

const shell = (rayleigh: [number, number, number], H: number, absorb: [number, number, number] = [0, 0, 0], halfWidth = 1): AtmosphereRenderDef => ({
  topAltitude: 11 * H,
  rayleighScattering: rayleigh,
  rayleighScaleHeight: H,
  mieScattering: 0,
  mieAbsorption: 0,
  mieScaleHeight: H,
  miePhaseG: 0.7,
  ozoneAbsorption: absorb,
  ozoneCenterAltitude: 0,
  ozoneHalfWidth: halfWidth,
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

describe('the load normalisation (decision P3)', () => {
  it('without a shell a Lambert deck has the geometric albedo 2/3 of its disc mean', () => {
    const none = shellColumns(shell([0, 0, 0], 27000));
    const terms = fullPhaseTerms(none);
    for (const d of terms.deck) expect(d).toBeCloseTo(2 / 3, 5);
    const n = deckNormalisation(0.52, [0.39, 0.39, 0.39], none, () => Infinity, [0.5, 0.5, 0.5]);
    expect(n.factor).toBeCloseTo(0.52 / ((2 / 3) * 0.39), 6);
    expect(n.modelAlbedo).toBeCloseTo(0.52, 6);
    for (const b of n.balance) expect(b).toBeCloseTo(1, 12);
  });

  it('the colour balance gives the deck the chromaticity of render.meanColor and keeps the luminance', () => {
    const none = shellColumns(shell([0, 0, 0], 27000));
    const n = deckNormalisation(0.41, [0.21, 0.57, 0.54], none, () => Infinity, [0.24, 0.45, 0.57]);
    expect(n.modelAlbedo).toBeCloseTo(0.41, 6);
    const m = [0.24, 0.45, 0.57];
    const lm = 0.2126 * m[0]! + 0.7152 * m[1]! + 0.0722 * m[2]!;
    n.modelColour.forEach((c, i) => expect(c).toBeCloseTo(m[i]! / lm, 6));
  });

  it('a Rayleigh shell darkens the deck it covers and adds its backscatter; the factor makes up the difference', () => {
    const cols = shellColumns(shell([2.0e-6, 4.0e-6, 9.7e-6], 27000));
    expect(cols.scattering[2]).toBeCloseTo(9.7e-6 * 27000, 9);
    expect(cols.backscatterPerSr[0]).toBeCloseTo(1.5 / (4 * Math.PI), 6);
    const n = deckNormalisation(0.52, [0.42, 0.4, 0.37], cols, () => Infinity, [0.42, 0.4, 0.37]);
    expect(n.modelAlbedo).toBeCloseTo(0.52, 6);
    expect(n.factor).toBeGreaterThan(0.52 / ((2 / 3) * 0.4));
    expect(n.shellShare).toBeGreaterThan(0);
    expect(n.modelColour[2]).toBeGreaterThan(0);
  });

  it('the ceiling: the factor stops where the stated share of the map reaches 1, and the body then falls short', () => {
    const hist = new Array<number>(1024).fill(0);
    hist[400] = 0.9;
    hist[800] = 0.1;
    const flat = new Array<number>(1024).fill(0);
    flat[100] = 1;
    // 10 % of the map at 0.78 in the red channel: a factor above 1 / 0.78 would put it over 1.
    const ceiling = ceilingFactorOf([hist, flat, flat], [1, 1, 1], 0.005);
    expect(ceiling).toBeCloseTo(1024 / 801, 5);
    // A balance that doubles the red halves the factor.
    expect(ceilingFactorOf([hist, flat, flat], [2, 1, 1], 0.005)).toBeCloseTo(1024 / 801 / 2, 5);
    const n = deckNormalisation(0.52, [0.4, 0.4, 0.4], shellColumns(shell([0, 0, 0], 1000)), () => ceiling, [0.4, 0.4, 0.4]);
    expect(n.ruleFactor).toBeGreaterThan(ceiling);
    expect(n.factor).toBe(ceiling);
    expect(n.modelAlbedo).toBeLessThan(0.52);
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
