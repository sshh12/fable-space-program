/**
 * THE METER'S SHARES ARE WEIGHTS, NOT SWITCHES (post/exposure.ts `shareWeight`, `histogramWeightOf`, LIT_FROM,
 * LIT_PRESENT; round picture-stability 2, lead decision of 2026-12-08; B07). At a lunar sunrise from orbit the
 * camera is in the shadow (the prior is the dark floor) while sunlit peaks beyond the terminator stand in the frame
 * at EV 11.6 on 0.42 % of it: under the old threshold of half a per cent they counted for nothing and the frame
 * was white until the mean sphere let the sun up, then the exposure moved 13 EV in a second. The frames below are
 * made like that one: the night ground (under the meter's floor, not in the histogram), the sunlit peaks on a share.
 */
import { describe, expect, it } from 'vitest';
import { EV_DARK_FLOOR, HISTOGRAM_BINS, LIT_FROM, LIT_FULL_BRIGHT, LIT_PRESENT, LIT_PRIOR_ONLY, histogramWeightOf, luminanceBin, meterExposure, shareWeight, sunny16Ev, type MeterInput } from '@/render/core/post/exposure';

const N = 100000;
const SUN = 128000;
/** Sunlit peaks metered at EV 11.6 (their mean at mid-grey there), cd/m^2. */
const PEAKS = 0.18 * 1.2 * 2 ** 11.6;

function frame(parts: [share: number, luminance: number][], extra: Partial<MeterInput> = {}): MeterInput {
  const histogram = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [share, luminance] of parts) histogram[luminanceBin(luminance)] = histogram[luminanceBin(luminance)]! + share * N;
  return {
    histogram,
    histogramNear: new Array<number>(HISTOGRAM_BINS).fill(0),
    sampleCount: N,
    sunIlluminance: SUN,
    sunVisibility: 0,
    litObjectInView: true,
    kind: 'external',
    exposureCompensation: 0,
    minEv100: null,
    skyInAir: 0,
    incidentBound: true,
    ...extra,
  };
}
/** The lunar sunrise's frame: the peaks on `share`, sunlit as the lighting says (the night ground under the floor is not metered). */
const sunrise = (share: number, extra: Partial<MeterInput> = {}): MeterInput => frame([[share, PEAKS]], { sunLitFraction: share, ...extra });

describe('shareWeight: a smoothstep in the logarithm of a share', () => {
  it('is 0 at and under its start, 1 at and over its end, a half at their geometric mean, and rises', () => {
    expect(shareWeight(0, 1e-4, 1e-2)).toBe(0);
    expect(shareWeight(1e-4, 1e-4, 1e-2)).toBe(0);
    expect(shareWeight(1e-2, 1e-4, 1e-2)).toBe(1);
    expect(shareWeight(0.5, 1e-4, 1e-2)).toBe(1);
    expect(shareWeight(1e-3, 1e-4, 1e-2)).toBeCloseTo(0.5, 12);
    let last = 0;
    for (let s = 1e-4; s <= 1e-2; s *= 1.05) {
      const w = shareWeight(s, 1e-4, 1e-2);
      expect(w).toBeGreaterThanOrEqual(last);
      last = w;
    }
  });
});

describe('lit ground brighter than the prior counts in proportion to its share (B07)', () => {
  it('the lunar sunrise in the shadow: the peaks on 0.42 % pull the exposure three fifths of the way from the dark floor to themselves', () => {
    const r = meterExposure(sunrise(0.0042));
    expect(r.evPrior).toBe(EV_DARK_FLOOR);
    expect(r.evHistogram).toBeGreaterThan(10);
    expect(r.histogramWeight).toBeGreaterThan(0.55);
    expect(r.histogramWeight).toBeLessThan(0.65);
    expect(r.targetEv100).toBeGreaterThan(3);
    // (It was the dark floor: the peaks shown at 3,000 times white.)
    expect(histogramWeightOf(0.0042, true, 0, 0.0042)).toBe(r.histogramWeight);
  });

  it('from a twentieth of a per cent up, more lit ground pulls more; under it the prior alone; whole from 2 %', () => {
    expect(meterExposure(sunrise(LIT_FROM)).targetEv100).toBe(EV_DARK_FLOOR);
    expect(meterExposure(sunrise(LIT_FROM / 3)).targetEv100).toBe(EV_DARK_FLOOR);
    let last = EV_DARK_FLOOR;
    for (const share of [0.0007, 0.001, 0.002, 0.0042, 0.008, 0.015]) {
      const t = meterExposure(sunrise(share)).targetEv100;
      expect(t, `${share}`).toBeGreaterThan(last);
      last = t;
    }
    const whole = meterExposure(sunrise(LIT_FULL_BRIGHT));
    expect(whole.histogramWeight).toBe(1);
    expect(whole.targetEv100).toBeCloseTo(whole.evHistogram, 9);
  });

  it('NO SHARE FLIPS THE TARGET: a share one per cent larger moves it by a seventh of a stop at most (a flip was up to 21 stops), from 0.001 % to 20 %, with the sun up or down at the camera and with or without a lit body in view', () => {
    for (const extra of [{}, { sunVisibility: 1 }, { litObjectInView: false }, { litObjectInView: false, sunVisibility: 1 }] as Partial<MeterInput>[]) {
      let last: number | null = null;
      for (let s = 1e-5; s < 0.2; s *= 1.01) {
        const t = meterExposure(sunrise(s, extra)).targetEv100;
        if (last !== null) expect(Math.abs(t - last), `${JSON.stringify(extra)} at ${s}`).toBeLessThan(0.15);
        last = t;
      }
    }
  });

  it('"something lit is in view" is a weight over the decade under LIT_PRESENT: the prior goes from the dark floor to sunny 16 as lit geometry comes from 0.002 % to 0.02 % of the frame', () => {
    const lit = (share: number): MeterInput => frame([[share, 3000]], { litObjectInView: false, sunVisibility: 1, incidentBound: false });
    expect(meterExposure(lit(LIT_PRESENT / 10)).evPrior).toBe(EV_DARK_FLOOR);
    expect(meterExposure(lit(LIT_PRESENT)).evPrior).toBe(sunny16Ev(SUN));
    const mid = meterExposure(lit(LIT_PRESENT / Math.sqrt(10))).evPrior;
    expect(mid).toBeCloseTo(EV_DARK_FLOOR + 0.5 * (sunny16Ev(SUN) - EV_DARK_FLOOR), 6);
  });

  it('ROUND 3: THE LOG WEIGHT IS FOR GEOMETRY THE SUN LIGHTS - the same lit ground with no sunlit share keeps the weight it had before round 2 (linear from half a per cent), and a part of it sunlit counts by that part', () => {
    const before = (share: number): number => {
      const t = Math.max(0, Math.min(1, (share - LIT_PRIOR_ONLY) / (LIT_FULL_BRIGHT - LIT_PRIOR_ONLY)));
      return t * t * (3 - 2 * t);
    };
    for (const share of [0.0003, 0.001, 0.0042, 0.0082, 0.015, 0.03]) {
      // (Lit by something other than the sun: no sunlit share at all, and a meter input that states none.)
      expect(meterExposure(sunrise(share, { sunLitFraction: 0 })).histogramWeight, `${share}`).toBe(before(share));
      expect(meterExposure(frame([[share, PEAKS]])).histogramWeight, `${share}`).toBe(before(share));
      // A part sunlit counts by that part (the log weight of the smaller share), never less than the lit area's own.
      const part = meterExposure(sunrise(share, { sunLitFraction: share / 4 })).histogramWeight;
      expect(part).toBeCloseTo(Math.max(before(share), shareWeight(share / 4, LIT_FROM, LIT_FULL_BRIGHT)), 12);
      expect(part).toBeLessThanOrEqual(meterExposure(sunrise(share)).histogramWeight);
    }
    // A sunlit share stated larger than the lit share counts as the lit share.
    expect(histogramWeightOf(0.0042, true, 0, 0.5)).toBe(histogramWeightOf(0.0042, true, 0, 0.0042));
  });

  it('ROUND 3: the night side from orbit - city lights on 0.82 % of the frame at 0.28 cd/m^2, nothing sunlit, the dark floor the prior - is metered as before round 2 (leo-night: EV -5.06, not 0.75)', () => {
    const night = frame([[0.0082, 0.28]], { litObjectInView: false, sunLitFraction: 0 });
    const r = meterExposure(night);
    expect(r.evPrior).toBe(EV_DARK_FLOOR);
    expect(r.histogramWeight).toBe(histogramWeightOf(0.0082, true, 1));
    expect(r.histogramWeight).toBeLessThan(0.15);
    expect(r.targetEv100).toBeLessThan(-4);
    // (Round 2's weight, the same lit area counted as if the sun lit it: the target five stops up.)
    expect(meterExposure({ ...night, sunLitFraction: 0.0082 }).targetEv100).toBeGreaterThan(r.targetEv100 + 4);
  });

  it('a lit area DIMMER than the prior keeps its linear ramp from half a per cent (request vfx-3): it is shown dark, not washed', () => {
    expect(histogramWeightOf(LIT_PRIOR_ONLY, false)).toBe(0);
    expect(histogramWeightOf(0.004, false)).toBe(0);
    const day = meterExposure(frame([[0.004, 50]], { sunVisibility: 1 }));
    expect(day.evHistogram).toBeLessThan(day.evPrior);
    expect(day.histogramWeight).toBe(0);
    expect(day.targetEv100).toBe(day.evPrior);
  });
});
