/**
 * The menu's camera paths (src/camera/menuRigs.ts): the transit starts at the eye and ends at the chase pose over
 * the pad, its altitude falls monotonically in log space, the hold sits at the hold altitude, the exposure hint
 * reaches the pad's exposure at the end, and the menu eye keeps the sun just behind the limb.
 */
import { describe, expect, it } from 'vitest';
import { belowHoldExposure, holdPointFixed, holdProgress, MENU_EXPOSURE, menuEye, menuExposureHint, padFrameFixed, TRANSIT_DARK_PACE, transitExposure, transitPace, transitPathLength, transitSample, type TransitPlan } from '@/camera/menuRigs';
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

});

describe('what the menu asks of the exposure (RENDER_API 19.4; the values are chosen by looking)', () => {
  const X = MENU_EXPOSURE;
  const dive = { startEv: X.earthEv, padEv: 15, startAltitude: 800_000 };

  it('by day the dive takes on the sunlit prior at once and follows the meter as soon as it reads the sunlit ground', () => {
    // Over the night side the meter reads a long exposure: following it is what left the globe white.
    expect(transitExposure(dive, 700_000, false, -2.6).targetEv100).toBe(15);
    expect(transitExposure(dive, 200_000, false, 11.9).targetEv100).toBe(15);
    // The sunlit ground is in view: the meter leads.
    expect(transitExposure(dive, 14_000, false, 14.6).targetEv100).toBe(14.6);
    expect(transitExposure(dive, 3_000, false, 15.4).targetEv100).toBe(15.4);
    // Fast enough to cross ten stops inside two seconds of a ten-second dive.
    expect(transitExposure(dive, 700_000, false, -2.6).rateEvPerS).toBeGreaterThanOrEqual(5);
  });

  it('by night the dive is exposed as the night screens are, never by a meter that sees a black sea', () => {
    const at = (altitude: number): number => transitExposure(dive, altitude, true, -6).targetEv100;
    expect(at(800_000)).toBeCloseTo(X.earthEv, 6);
    expect(at(150_000)).toBeCloseTo(X.siteNightEv, 6);
    expect(at(3_000)).toBeCloseTo(X.padNightEv, 6);
    expect(at(400)).toBeCloseTo(X.padNightEv, 6);
    // Between the two it moves one way only.
    let last = at(150_000);
    for (let h = 140_000; h >= 3_000; h -= 1_000) {
      expect(at(h)).toBeGreaterThanOrEqual(last - 1e-9);
      last = at(h);
    }
    // A dive that begins low (from the briefing's view of the pad) begins on the pad's exposure.
    expect(transitExposure({ startEv: X.padNightEv, padEv: 5, startAltitude: 135 }, 135, true, -6).targetEv100).toBeCloseTo(X.padNightEv, 6);
    // Below the hold the meter leads to the hand-over, and by night never to a longer exposure than the floodlit pad's.
    expect(belowHoldExposure(11.4, true)).toBe(11.4);
    expect(belowHoldExposure(-6, true)).toBe(X.padNightEv);
    expect(belowHoldExposure(14.6, false)).toBe(14.6);
  });

  it('the dive hurries through the stretch where nothing of its goal is in the picture, by day and by night', () => {
    const plan = { padEv: 15 };
    // By day: dark while the meter still reads the night side under the menu orbit; its own speed once the sunlit side is in the frame.
    expect(transitPace(plan, false, false, -3)).toBe(TRANSIT_DARK_PACE);
    expect(transitPace(plan, false, false, 15 - X.dayFollowEv - 0.01)).toBe(TRANSIT_DARK_PACE);
    expect(transitPace(plan, false, false, 15 - X.dayFollowEv)).toBe(1);
    expect(transitPace(plan, false, true, 14.6)).toBe(1);
    // A pad at dawn reads far under its sunlit prior: once it is in the frame the dive is not hurried.
    expect(transitPace(plan, false, true, 9)).toBe(1);
    // By night the meter never reads the goal (a dark sea): the pad in the frame decides.
    expect(transitPace(plan, true, false, -6)).toBe(TRANSIT_DARK_PACE);
    expect(transitPace(plan, true, false, 14)).toBe(TRANSIT_DARK_PACE);
    expect(transitPace(plan, true, true, -6)).toBe(1);
    expect(TRANSIT_DARK_PACE).toBeGreaterThan(1);
  });

  it('a screen asks for an exposure only where the meter cannot know the subject', () => {
    expect(menuExposureHint({ subject: 'earth', exploded: false }, false, 0.7)).toEqual({ targetEv100: X.earthEv, rateEvPerS: X.rateEvPerS });
    expect(menuExposureHint({ subject: 'site', exploded: false }, false, 15)).toBeNull();
    expect(menuExposureHint({ subject: 'site', exploded: false }, true, -6)?.targetEv100).toBe(X.siteNightEv);
    expect(menuExposureHint({ subject: 'pad', exploded: false }, false, 15)).toBeNull();
    expect(menuExposureHint({ subject: 'pad', exploded: false }, true, -6)?.targetEv100).toBe(X.padNightEv);
    // The craft whole on its floodlit pad is the meter's; its stages lifted above the floodlights are not.
    expect(menuExposureHint({ subject: 'turntable', exploded: false }, true, 11.4)).toBeNull();
    expect(menuExposureHint({ subject: 'turntable', exploded: true }, true, 11.4)?.targetEv100).toBeCloseTo(11.4 + X.stagesNightBiasEv, 6);
    expect(menuExposureHint({ subject: 'turntable', exploded: true }, false, 15)).toBeNull();
    // The flight is never the menu's to expose: with the menu closed, or open over a flight, nothing is asked.
    expect(menuExposureHint({ subject: 'flight', exploded: false }, true, 3)).toBeNull();
    expect(menuExposureHint({ subject: 'flight', exploded: false }, true, 3, X, true)).toBeNull();
  });

  it('while the camera arrives at a hero the exposure is led there fast; a sunlit hero is the meter own again once it has', () => {
    // From the hub's dark orbit to the craft at noon: ten stops. The meter's own stop-down would take six seconds
    // over the last three; the menu leads the exposure to the meter's reading at the dive's rate instead.
    expect(menuExposureHint({ subject: 'turntable', exploded: false }, false, 14.6, X, true)).toEqual({ targetEv100: 14.6, rateEvPerS: X.transitRateEvPerS });
    expect(menuExposureHint({ subject: 'site', exploded: false }, false, 15.1, X, true)).toEqual({ targetEv100: 15.1, rateEvPerS: X.transitRateEvPerS });
    expect(menuExposureHint({ subject: 'pad', exploded: false }, false, 14.9, X, true)).toEqual({ targetEv100: 14.9, rateEvPerS: X.transitRateEvPerS });
    // Arrived: nothing is asked of a sunlit scene.
    expect(menuExposureHint({ subject: 'turntable', exploded: false }, false, 14.6, X, false)).toBeNull();
    // What a screen asks for by itself is taken on as fast while arriving.
    expect(menuExposureHint({ subject: 'earth', exploded: false }, false, 0.7, X, true)).toEqual({ targetEv100: X.earthEv, rateEvPerS: X.transitRateEvPerS });
    expect(menuExposureHint({ subject: 'pad', exploded: false }, true, -6, X, true)).toEqual({ targetEv100: X.padNightEv, rateEvPerS: X.transitRateEvPerS });
    expect(X.transitRateEvPerS).toBeGreaterThan(X.rateEvPerS);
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
