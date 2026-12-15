/**
 * RULE 9 OF THE METER: THE CABIN'S BRIGHTEST TENTH IS HELD AT OR UNDER 0.6 PRE-EXPOSED (round picture-stability 5; the
 * lead's decision of 2026-12-15; post/exposure.ts INTERIOR_TENTH_*). On the three cabin checkpoints' recorded inputs
 * (fixtures/cabinRecords.json: round 3's checkpoint record, pages of 5f50fcde) and on cabins made up here: the cabin in
 * the parking orbit stops down to put its tenth at 0.6; the two others keep their exposure to the bit; the rule never
 * opens the camera, is continuous in the counts and smooth at its line, and exterior views do not know it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  binLuminance,
  cabinTenthLift,
  EXPOSURE_K,
  HISTOGRAM_BINS,
  histogramQuantile,
  INTERIOR_TENTH_MAX,
  INTERIOR_TENTH_PERCENTILE,
  INTERIOR_TENTH_SOFT_EV,
  interiorFarGain,
  luminanceBin,
  meterExposure,
  type MeterInput,
} from '@/render/core/post/exposure';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'cabinRecords.json');
const packed = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, { recordedEv100: number; input: Record<string, unknown> }>;
const dense = (pairs: [number, number][] | null | undefined): number[] => {
  const h = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [bin, count] of pairs ?? []) h[bin] = count;
  return h;
};
const record = (name: string, extra: Partial<MeterInput> = {}): MeterInput => {
  const p = packed[name]!.input;
  return { ...p, histogram: dense(p['histogram'] as [number, number][]), histogramNear: dense(p['histogramNear'] as [number, number][]), ...(p['histogramSky'] ? { histogramSky: dense(p['histogramSky'] as [number, number][]) } : {}), ...extra } as MeterInput;
};
const preExposed = (luminance: number, ev100: number): number => luminance / (EXPOSURE_K * 2 ** ev100);
const tenthOf = (m: MeterInput): number => histogramQuantile(m.histogramNear, INTERIOR_TENTH_PERCENTILE);

describe('rule 9: the cabin\'s brightest tenth at or under 0.6 pre-exposed (round picture-stability 5, item 1)', () => {
  it('the cabin in the parking orbit (sweep-cockpit-leo) stops down from EV 3.92 to 4.39: its tenth from 0.835 to 0.6 pre-exposed', () => {
    const without = meterExposure(record('sweep-cockpit-leo')).targetEv100;
    expect(without).toBeCloseTo(packed['sweep-cockpit-leo']!.recordedEv100, 3);
    const m = record('sweep-cockpit-leo', { cabinTenth: true });
    const withRule = meterExposure(m).targetEv100;
    expect(preExposed(tenthOf(m), without)).toBeCloseTo(0.835, 2);
    expect(preExposed(tenthOf(m), withRule)).toBeCloseTo(INTERIOR_TENTH_MAX, 6);
    expect(withRule).toBeCloseTo(4.3945, 3);
    // (Round 4's replay took the tenth at its bin's centre, 0.845: 4.41.)
    expect(meterExposure(record('sweep-cockpit-leo', { cabinTenth: false })).targetEv100).toBe(without);
  });

  it('the app\'s cabin on the pad and the lunar surface from the cabin keep their exposure to the bit, and the world in their windows its level', () => {
    for (const name of ['sweep-app-cockpit', 'lunar-surface-cockpit']) {
      const a = meterExposure(record(name));
      const b = meterExposure(record(name, { cabinTenth: true }));
      expect(b.targetEv100, name).toBe(a.targetEv100);
      expect(a.targetEv100, name).toBeCloseTo(packed[name]!.recordedEv100, 3);
      expect(preExposed(tenthOf(record(name)), b.targetEv100), name).toBeLessThan(0.2);
      // The outside's tenth is shown where it was (INTERIOR_FAR_STOPS over mid-grey).
      expect(b.farWeight, name).toBe(1);
      expect(preExposed(b.farLevel * interiorFarGain(b.farLevel, b.targetEv100, b.farWeight), b.targetEv100), name).toBeCloseTo(0.18 * 8, 6);
    }
  });

  it('never opens the camera; holds every cabin\'s tenth at or under the line; exterior views do not know it', () => {
    // Cabins made up: a lit share of the near histogram at one level, a dark share (displays, recesses) far under it,
    // a sun patch over it; the levels from 1 to 3,000 cd/m^2, the dark share from none to nine tenths.
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 57600;
    for (let k = 0; k < 400; k++) {
      const near = new Array<number>(HISTOGRAM_BINS).fill(0);
      const add = (l: number, n: number): void => {
        const i = luminanceBin(l);
        near[i] = near[i]! + Math.round(n);
      };
      const lit = 10 ** (rnd() * 3.5);
      const dark = rnd() * 0.9;
      const patch = rnd() * 0.08;
      add(lit, (1 - dark - patch) * 0.95 * N);
      add(lit / 2 ** (3 + 6 * rnd()), dark * 0.95 * N);
      add(lit * 2 ** (2 + 6 * rnd()), patch * 0.95 * N);
      const base: MeterInput = { histogram: near, histogramNear: near, sampleCount: N, sunIlluminance: 128000, sunVisibility: rnd() < 0.5 ? 1 : 0, litObjectInView: true, kind: 'interior', exposureCompensation: 0, minEv100: null };
      const a = meterExposure(base).targetEv100;
      const b = meterExposure({ ...base, cabinTenth: true }).targetEv100;
      expect(b).toBeGreaterThanOrEqual(a);
      expect(preExposed(tenthOf(base), b)).toBeLessThanOrEqual(INTERIOR_TENTH_MAX * (1 + 1e-9));
      // Where the tenth stood clear under the line the exposure is the same to the bit.
      if (preExposed(tenthOf(base), a) <= INTERIOR_TENTH_MAX * 2 ** -INTERIOR_TENTH_SOFT_EV) expect(b).toBe(a);
      for (const kind of ['external', 'map'] as const) expect(meterExposure({ ...base, kind, cabinTenth: true }).targetEv100).toBe(meterExposure({ ...base, kind }).targetEv100);
    }
  });

  it('smooth: the floor is C1 at its line, and the tenth moves with the counts, not by the bin\'s eighth of a stop', () => {
    const k = INTERIOR_TENTH_SOFT_EV;
    expect(cabinTenthLift(-k)).toBe(0);
    expect(cabinTenthLift(-2)).toBe(0);
    expect(cabinTenthLift(k)).toBeCloseTo(k, 12);
    expect(cabinTenthLift(0)).toBeCloseTo(k / 4, 12);
    expect(cabinTenthLift(1.3)).toBe(1.3);
    // The slope from 0 to 1 without a step, and the value never under the hard floor max(0, over).
    const h = 1e-6;
    for (const x of [-k, k]) expect(Math.abs((cabinTenthLift(x + h) - cabinTenthLift(x - h)) / (2 * h) - (x > 0 ? 1 : 0))).toBeLessThan(1e-4);
    for (let x = -1; x <= 1; x += 0.01) expect(cabinTenthLift(x)).toBeGreaterThanOrEqual(Math.max(0, x) - 1e-12);
    // The quantile: a count moved from one bin to the next moves it by a little, not by a bin (within an occupied
    // stretch of the histogram; across empty bins a quantile jumps, as the distribution's own does).
    const hist = new Array<number>(HISTOGRAM_BINS).fill(0);
    hist[100] = 900;
    hist[101] = 100;
    const at = histogramQuantile(hist, 0.9);
    expect(at).toBeGreaterThan(binLuminance(99));
    expect(at).toBeLessThanOrEqual(binLuminance(100) * 2 ** (0.5 * (32 / 256)) * (1 + 1e-9));
    hist[100] = 899;
    hist[101] = 101;
    const next = histogramQuantile(hist, 0.9);
    expect(Math.abs(Math.log2(next / at))).toBeLessThan(0.01);
    for (let c = 0; c <= 900; c += 50) {
      hist[100] = 900 - c;
      hist[101] = 100 + c;
      const q = histogramQuantile(hist, 0.9);
      expect(Math.abs(Math.log2(q / at))).toBeLessThanOrEqual((32 / 256) * (1 + 1e-9));
    }
    expect(histogramQuantile(new Array<number>(HISTOGRAM_BINS).fill(0), 0.9)).toBe(0);
  });

  it('acts before the camera\'s own compensation and floor', () => {
    const m = record('sweep-cockpit-leo', { cabinTenth: true });
    const plain = meterExposure(m).targetEv100;
    expect(meterExposure({ ...m, exposureCompensation: 1 }).targetEv100).toBeCloseTo(plain - 1, 9);
    expect(meterExposure({ ...m, minEv100: 6 }).targetEv100).toBe(6);
  });
});
