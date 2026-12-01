/**
 * The closest-approach scan at the two ends of its window (src/sim/orbit/events.ts `closestApproaches`; review 1
 * of solar-system-sim, finding 6). The review's probe H4: a 26.6-day Earth orbit that passes the Moon outside
 * its sphere; the scan's step is the period / 64 = 9.99 h, and the marker of the pass was present 72, 24, 12, 8
 * and 6 h before it and ABSENT 4 h, 2 h, 1 h and 15 min before it (a minimum within one sample of the start of
 * the window has no earlier sample to show it; the read-out then named the next approach, 300 h later). The
 * same at the end of a window. Probe C3: the first minima of random closed orbits against brute force.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { v3, type Vec3 } from '../../../src/core/math/vec3';
import type { BodySystem } from '../../../src/sim/bodies/bodySystem';
import { closestApproaches } from '../../../src/sim/orbit/events';
import { makeOrbit, propagate, type Orbit } from '../../../src/sim/orbit/kepler';
import { loadShipped, utOf } from './fixtures';

const HOUR = 3600;
const DAY = 86400;
let system: BodySystem;
let mu: number;

const distance = (o: Orbit, t: number): number => v3.len(v3.sub(propagate(o, t).r, system.stateRelParent('moon', t).r));

/** Golden section on a bracket, to `tol` seconds. */
function minimise(f: (t: number) => number, a: number, b: number, tol: number): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let x1 = b - g * (b - a);
  let x2 = a + g * (b - a);
  let f1 = f(x1);
  let f2 = f(x2);
  while (b - a > tol) {
    if (f1 < f2) {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = b - g * (b - a);
      f1 = f(x1);
    } else {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = a + g * (b - a);
      f2 = f(x2);
    }
  }
  return (a + b) / 2;
}

/** Every local minimum of the distance to the Moon in [t0, t1] by brute force: samples every `step` seconds, each minimum refined to 0.01 s. */
function bruteMinima(o: Orbit, t0: number, t1: number, step: number): { t: number; distance: number }[] {
  const out: { t: number; distance: number }[] = [];
  const n = Math.ceil((t1 - t0) / step);
  let a = distance(o, t0);
  let b = distance(o, t0 + (t1 - t0) / n);
  for (let i = 1; i < n; i++) {
    const c = distance(o, t0 + ((t1 - t0) * (i + 1)) / n);
    if (b < a && b <= c) {
      const t = minimise((x) => distance(o, x), t0 + ((t1 - t0) * (i - 1)) / n, t0 + ((t1 - t0) * (i + 1)) / n, 0.01);
      out.push({ t, distance: distance(o, t) });
    }
    a = b;
    b = c;
  }
  return out;
}

/** The orbit of probe H4: 26.6 days about the Earth, 82,590 km outside the Moon's place at `tPass`, moving with it. */
function passingOrbit(tPass: number): Orbit {
  const moon = system.stateRelParent('moon', tPass);
  const up = v3.normalize(moon.r);
  const r = v3.add(moon.r, v3.scale(up, 82.59e6));
  const period = 26.6 * DAY;
  const a = Math.cbrt(mu * (period / (2 * Math.PI)) ** 2);
  const speed = Math.sqrt(mu * (2 / v3.len(r) - 1 / a));
  const along = v3.normalize(v3.reject(moon.v, up));
  return makeOrbit('earth', mu, r, v3.scale(along, speed), tPass);
}

describe('the closest-approach scan sees a minimum within one sample of either end of its window', () => {
  beforeAll(async () => {
    system = (await loadShipped()).system;
    mu = system.body('earth').mu;
  });

  it('probe H4: the pass is found 72 h to 15 min before it, and by a window that ends 15 min to 4 h after it', () => {
    const tPass = utOf(2029, 10, 3);
    const o = passingOrbit(tPass);
    const period = o.period!;
    expect(period / DAY).toBeCloseTo(26.6, 6);
    // the truth: the one minimum near the pass, outside the Moon's sphere
    const near = bruteMinima(o, tPass - 3 * DAY, tPass + 3 * DAY, 60);
    expect(near).toHaveLength(1);
    const truth = near[0]!;
    expect(truth.distance).toBeGreaterThan(system.body('moon').soiRadius!);
    expect(truth.distance).toBeLessThan(120e6);
    // the scan's step over one period is ten hours: the leads below reach well inside it
    expect(period / 64 / HOUR).toBeCloseTo(9.975, 2);
    for (const lead of [72, 24, 12, 8, 6, 4, 2, 1, 0.25]) {
      const from = truth.t - lead * HOUR;
      const found = closestApproaches(system, o, 'moon', from, from + period, 64, 2);
      expect(found.length, `${lead} h before`).toBeGreaterThanOrEqual(1);
      expect(Math.abs(found[0]!.t - truth.t), `${lead} h before`).toBeLessThan(2);
      expect(Math.abs(found[0]!.distance - truth.distance), `${lead} h before`).toBeLessThan(1);
      const r = propagate(o, found[0]!.t).r;
      expect(v3.len(v3.sub(found[0]!.r, r)), `${lead} h before`).toBeLessThan(1e-3);
    }
    for (const lag of [0.25, 1, 2, 4, 6, 12]) {
      const to = truth.t + lag * HOUR;
      const found = closestApproaches(system, o, 'moon', to - period, to, 64, 8);
      const last = found[found.length - 1];
      expect(last, `${lag} h after`).toBeDefined();
      expect(Math.abs(last!.t - truth.t), `${lag} h after`).toBeLessThan(2);
      expect(Math.abs(last!.distance - truth.distance), `${lag} h after`).toBeLessThan(1);
      // in time order
      for (let k = 1; k < found.length; k++) expect(found[k]!.t).toBeGreaterThan(found[k - 1]!.t);
    }
  });

  it('no approach is invented at an end: a window that starts after the pass or ends before it does not name it', () => {
    const tPass = utOf(2029, 10, 3);
    const o = passingOrbit(tPass);
    const truth = bruteMinima(o, tPass - 3 * DAY, tPass + 3 * DAY, 60)[0]!;
    // opening at the start: the pass is behind
    for (const after of [0.25, 1, 4]) {
      const from = truth.t + after * HOUR;
      for (const a of closestApproaches(system, o, 'moon', from, from + 5 * DAY, 64, 8)) expect(a.t - from).toBeGreaterThan(12 * HOUR);
    }
    // closing at the end: the pass is ahead
    for (const before of [0.25, 1, 4]) {
      const to = truth.t - before * HOUR;
      for (const a of closestApproaches(system, o, 'moon', to - 5 * DAY, to, 64, 8)) expect(to - a.t).toBeGreaterThan(12 * HOUR);
    }
  });

  it('probe C3: the first two minima of 150 closed Earth orbits against brute force, whatever the phase of the window', () => {
    // a small deterministic generator (mulberry32)
    let seed = 0x5eed06;
    const rand = (): number => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const t0 = utOf(2029, 9, 24);
    let compared = 0;
    let missed = 0;
    const misses: string[] = [];
    for (let k = 0; k < 150; k++) {
      const rp = 7e6 + rand() * 60e6;
      const ra = rp + rand() * 250e6;
      const a = (rp + ra) / 2;
      const inc = (rand() - 0.5) * 1.2;
      const lan = rand() * 2 * Math.PI;
      const r0: Vec3 = { x: rp * Math.cos(lan), y: rp * Math.sin(lan), z: 0 };
      const speed = Math.sqrt(mu * (2 / rp - 1 / a));
      const v0: Vec3 = { x: -Math.sin(lan) * Math.cos(inc) * speed, y: Math.cos(lan) * Math.cos(inc) * speed, z: Math.sin(inc) * speed };
      const o = makeOrbit('earth', mu, r0, v0, t0);
      const from = t0 + rand() * o.period!;
      const to = from + o.period!;
      const brute = bruteMinima(o, from, to, o.period! / 20000).slice(0, 2);
      const found = closestApproaches(system, o, 'moon', from, to, 64, 4);
      for (const b of brute) {
        compared++;
        if (!found.some((f) => Math.abs(f.t - b.t) < 2 && Math.abs(f.distance - b.distance) < 1)) {
          missed++;
          misses.push(`orbit ${k}: minimum at +${((b.t - from) / o.period!).toFixed(4)} of the window, ${(b.distance / 1e6).toFixed(1)} Mm`);
        }
      }
    }
    expect(misses).toEqual([]);
    expect(missed).toBe(0);
    expect(compared).toBeGreaterThan(100);
  });
});
