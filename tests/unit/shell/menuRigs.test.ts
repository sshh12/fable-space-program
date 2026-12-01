/**
 * The menu's camera paths (src/camera/menuRigs.ts): the transit starts at the eye and ends at the chase pose over
 * the pad, its altitude falls monotonically in log space, the hold sits at the hold altitude, the exposure hint
 * reaches the pad's exposure at the end, and the menu eye keeps the sun just behind the limb.
 */
import { describe, expect, it } from 'vitest';
import { holdPointFixed, holdProgress, menuEye, padFrameFixed, transitPathLength, transitSample, type TransitPlan } from '@/camera/menuRigs';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { DEG } from '@/core/math/scalar';
import { v3 } from '@/core/math/vec3';

const R = 6_371_000;
const plan: TransitPlan = {
  radius: R,
  padLatDeg: 19,
  padLonDeg: -155.6,
  padHeight: 21.6,
  startFixed: v3.scale(latLonToDir(-5 * DEG, -120 * DEG), R + 800_000),
  endOffsetEnu: v3.new(-60, -160, 60),
  holdAltitude: 3000,
  startEv: 13,
  padEv: 5,
  duration: 10,
};

describe('the transit path', () => {
  it('starts at the eye, ends at the chase pose over the pad, and falls monotonically', () => {
    const a = transitSample(plan, 0);
    expect(v3.len(v3.sub(a.positionFixed, plan.startFixed))).toBeLessThan(1);
    const end = transitSample(plan, 1);
    const pad = v3.scale(latLonToDir(plan.padLatDeg * DEG, plan.padLonDeg * DEG), R + plan.padHeight);
    expect(end.altitude).toBeCloseTo(plan.endOffsetEnu.z, 3);
    expect(v3.len(v3.sub(end.positionFixed, pad))).toBeLessThan(v3.len(plan.endOffsetEnu) * 1.05);
    let prev = Infinity;
    for (let i = 0; i <= 200; i++) {
      const s = transitSample(plan, i / 200);
      expect(s.altitude).toBeLessThanOrEqual(prev + 1e-6);
      prev = s.altitude;
    }
  });

  it('holds at the hold altitude and drifts about the pad without changing its height', () => {
    const u = holdProgress(plan);
    const s = transitSample(plan, u);
    expect(s.altitude / plan.holdAltitude).toBeCloseTo(1, 3);
    const turned = transitSample(plan, u, 30 * DEG);
    expect(turned.altitude).toBeCloseTo(s.altitude, 6);
    expect(v3.len(v3.sub(turned.positionFixed, s.positionFixed))).toBeGreaterThan(0);
  });

  it('bounds a frame step by the path length between its two points, and a step off the path exceeds it', () => {
    const hold = holdProgress(plan);
    for (const [u0, u1, a0, a1] of [
      [0, 0.002, 0, 0],
      [0.4, 0.401, 0, 0],
      [hold, hold, 0, 0.01],
      [0.999, 1, 0, 0],
    ] as const) {
      const step = v3.len(v3.sub(transitSample(plan, u1, a1).positionFixed, transitSample(plan, u0, a0).positionFixed));
      const bound = transitPathLength(plan, u0, a0, u1, a1);
      expect(step).toBeLessThanOrEqual(bound + 1e-6);
      // The chord and the arc of a short step agree to well under a per cent: the bound is tight, not a licence.
      if (step > 1e-3) expect(bound / step).toBeLessThan(1.01);
    }
    // A cut to another pose (a jump of 50 m at the end) is outside the bound of the step it was made in.
    const end = transitSample(plan, 1).positionFixed;
    const jumped = v3.add(end, v3.new(50, 0, 0));
    expect(v3.len(v3.sub(jumped, transitSample(plan, 0.9999).positionFixed))).toBeGreaterThan(transitPathLength(plan, 0.9999, 0, 1, 0) + 1);
  });

  it('walks the exposure from the eye to the pad over the lower path and lands on the pad exposure', () => {
    expect(transitSample(plan, 0).exposureHint.targetEv100).toBeCloseTo(plan.startEv, 6);
    expect(transitSample(plan, 1).exposureHint.targetEv100).toBeCloseTo(plan.padEv, 6);
    expect(transitSample(plan, 0.5).exposureHint.rateEvPerS).toBeGreaterThan(0);
  });
});

describe('the hero path (a hold from which the pad is in view; lead decision 5 of the fix round)', () => {
  const hero: TransitPlan = { ...plan, endOffsetEnu: v3.new(-50, -130, 45), holdAltitude: 800, holdRadius: 2600, endLookHeight: 55 };
  const pad = padFrameFixed(R, hero.padLatDeg, hero.padLonDeg, hero.padHeight);
  const horizontal = (p: { x: number; y: number; z: number }): number => v3.len(v3.reject(v3.sub(p, pad.position), pad.u));

  it('is over the pad by 30 km: never a view of the pad sideways through the cloud from far away', () => {
    for (let i = 0; i <= 400; i++) {
      const s = transitSample(hero, i / 400);
      // Below 30 km the camera is within a few kilometres of the pad on the ground; the first path was hundreds away at its hold.
      if (s.altitude <= 30_000) expect(horizontal(s.positionFixed), `at ${Math.round(s.altitude)} m`).toBeLessThan(hero.holdRadius! * 1.05 + 1);
    }
    const first = transitSample(plan, holdProgress(plan));
    expect(horizontal(first.positionFixed)).toBeGreaterThan(100_000);
  });

  it('holds a few kilometres out with the pad below the horizon line of sight, and drifts about it at that radius', () => {
    const u = holdProgress(hero);
    const s = transitSample(hero, u);
    expect(s.altitude / hero.holdAltitude).toBeCloseTo(1, 2);
    expect(horizontal(s.positionFixed) / hero.holdRadius!).toBeCloseTo(1, 2);
    expect(v3.len(v3.sub(s.positionFixed, holdPointFixed(hero)))).toBeLessThan(30);
    // The line of sight to the pad dips under the horizontal: the pad is seen from above, at about 17 degrees.
    const toPad = v3.normalize(v3.sub(pad.position, s.positionFixed));
    const dip = Math.asin(-v3.dot(toPad, pad.u)) / DEG;
    expect(dip).toBeGreaterThan(10);
    expect(dip).toBeLessThan(30);
    const turned = transitSample(hero, u, 40 * DEG);
    expect(horizontal(turned.positionFixed) / hero.holdRadius!).toBeCloseTo(1, 2);
    expect(v3.len(v3.sub(turned.positionFixed, s.positionFixed))).toBeGreaterThan(1000);
    expect(v3.len(v3.sub(turned.positionFixed, holdPointFixed(hero, 40 * DEG)))).toBeLessThan(30);
  });

  it('a path that starts at the hold (the briefing\'s view of the pad) begins where the camera stands, holds there and drifts', () => {
    const low: TransitPlan = { ...hero, startFixed: holdPointFixed(hero) };
    // The hold is at the very start (the start stands half a metre above the hold altitude: the globe curves away).
    const u0 = holdProgress(low);
    expect(u0).toBeLessThan(0.05);
    const a = transitSample(low, 0);
    expect(v3.len(v3.sub(a.positionFixed, low.startFixed))).toBeLessThan(1);
    expect(v3.len(v3.sub(transitSample(low, u0).positionFixed, low.startFixed))).toBeLessThan(5);
    // Held there the drift moves it: a hold is never a stall.
    const drift = transitSample(low, u0, 0.5 * DEG);
    expect(v3.len(v3.sub(drift.positionFixed, transitSample(low, u0).positionFixed))).toBeGreaterThan(10);
    // Released, it comes down to the end pose with no jump: every step is bounded by the path's own length.
    let prev = a.positionFixed;
    for (let i = 1; i <= 300; i++) {
      const s = transitSample(low, i / 300);
      expect(v3.len(v3.sub(s.positionFixed, prev))).toBeLessThanOrEqual(transitPathLength(low, (i - 1) / 300, 0, i / 300, 0) + 1e-6);
      expect(v3.len(v3.sub(s.positionFixed, prev))).toBeLessThan(60);
      prev = s.positionFixed;
    }
    const end = transitSample(low, 1);
    expect(end.altitude).toBeCloseTo(hero.endOffsetEnu.z, 3);
    expect(horizontal(end.positionFixed)).toBeCloseTo(Math.hypot(hero.endOffsetEnu.x, hero.endOffsetEnu.y), 0);
    // It arrives looking at the middle of the stack.
    expect(v3.dot(v3.sub(end.targetFixed, pad.position), pad.u)).toBeCloseTo(hero.endLookHeight!, 3);
  });
});

describe('the menu eye', () => {
  it('stands at its altitude with the sun just behind the limb', () => {
    const body = { rRoot: v3.zero(), sunDir: v3.new(1, 0, 0), spinRoot: v3.new(0, 0, 7.29e-5) };
    const eye = menuEye(body, R, { altitude: 800_000, sunBehindLimbDeg: 2, t: 0, drift: false });
    expect(v3.len(eye.positionRoot)).toBeCloseTo(R + 800_000, 0);
    const up = v3.normalize(eye.positionRoot);
    const dip = Math.acos(R / (R + 800_000));
    const sunElevation = Math.asin(v3.dot(up, body.sunDir));
    expect(sunElevation).toBeLessThan(-dip);
    expect(sunElevation).toBeGreaterThan(-dip - 3 * DEG);
  });
});
