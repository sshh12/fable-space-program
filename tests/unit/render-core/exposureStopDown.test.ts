/**
 * METER2, rule 5: the meter stops down slowly (lead decision of 2026-12-01; exterior and map views with look 2).
 * The law itself (`adaptEv100StoppingDownSlowly`), what it leaves alone (opening up, a frame more than the gap
 * over-exposed, a converged state), and `lightRises`, by which a change of the light itself (a sunrise, an
 * ignition) is followed as it always was. On the recorded dawn splashdown: the splash crown, a quarter of the
 * lit pixels at ten times the sea for a second, took the exposure up by two stops within that second.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ADAPT_UP,
  adaptEv100,
  adaptEv100StoppingDownSlowly,
  HISTOGRAM_BINS,
  lightRises,
  METER2_LIGHT_RISE_EV,
  METER2_LIGHT_TAU,
  METER2_STOP_DOWN_EV_PER_S,
  METER2_STOP_DOWN_GAP_EV,
  meterExposure,
  type MeterInput,
} from '@/render/core/post/exposure';

const DT = 1 / 60;
/** The exposure after `seconds` of a constant target, by a law. */
const follow = (law: (current: number, target: number, dt: number) => number, from: number, target: number, seconds: number): number => {
  let ev = from;
  for (let i = 0; i < Math.round(seconds * 60); i++) ev = law(ev, target, DT);
  return ev;
};

interface Packed {
  input: Omit<MeterInput, 'histogram' | 'histogramNear' | 'histogramSky'> & { histogram: [number, number][]; histogramNear: [number, number][]; histogramSky?: [number, number][] | null };
}
const packed = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'meterRecords.json'), 'utf8')) as Record<string, Packed>;
const dense = (pairs: [number, number][] | null | undefined): number[] => {
  const h = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [bin, count] of pairs ?? []) h[bin] = count;
  return h;
};
const metered = (name: string): ReturnType<typeof meterExposure> => {
  const p = packed[name]!.input;
  return meterExposure({ ...p, histogram: dense(p.histogram), histogramNear: dense(p.histogramNear), ...(p.histogramSky ? { histogramSky: dense(p.histogramSky) } : {}), look: 2 } as MeterInput);
};

describe('METER2 rule 5: the exposure rises by half a stop a second', () => {
  it('half a stop a second, three stops of gap', () => {
    expect(METER2_STOP_DOWN_EV_PER_S).toBe(0.5);
    expect(METER2_STOP_DOWN_GAP_EV).toBe(3);
    expect(ADAPT_UP).toBe(2.5);
  });

  it('a frame two stops brighter for one second: the exposure has risen by half a stop, where it rose by 1.9', () => {
    expect(follow(adaptEv100, 9.55, 11.69, 1) - 9.55).toBeGreaterThan(1.9);
    expect(follow(adaptEv100StoppingDownSlowly, 9.55, 11.69, 1) - 9.55).toBeCloseTo(0.5, 6);
    // And it arrives: 2.14 stops in 4.3 s, exactly on the target, then stays.
    expect(follow(adaptEv100StoppingDownSlowly, 9.55, 11.69, 4.2)).toBeLessThan(11.69);
    expect(follow(adaptEv100StoppingDownSlowly, 9.55, 11.69, 4.4)).toBe(11.69);
    expect(adaptEv100StoppingDownSlowly(11.69, 11.69, DT)).toBe(11.69);
  });

  it('a frame more than three stops over-exposed is brought to three stops over at the present rate, the rest slowly', () => {
    // 4 -> 12.5: the present law is within a twentieth of a stop after two seconds.
    expect(follow(adaptEv100, 4, 12.5, 2)).toBeGreaterThan(12.45);
    // The rule: at 9.5 (three stops under the target) within the first second, then half a stop a second.
    const at = (s: number): number => follow(adaptEv100StoppingDownSlowly, 4, 12.5, s);
    expect(at(1)).toBeGreaterThanOrEqual(9.5);
    expect(at(1)).toBeLessThan(9.9);
    expect(at(3) - at(2)).toBeCloseTo(0.5, 6);
    expect(at(8)).toBe(12.5);
    // It never passes the present law, and never waits behind half a stop a second.
    let fast = 4;
    let slow = 4;
    for (let i = 0; i < 600; i++) {
      const before = slow;
      fast = adaptEv100(fast, 12.5, DT);
      slow = adaptEv100StoppingDownSlowly(slow, 12.5, DT);
      expect(slow).toBeLessThanOrEqual(fast + 1e-12);
      expect(slow - before).toBeGreaterThanOrEqual(Math.min(12.5 - before, METER2_STOP_DOWN_EV_PER_S * DT) - 1e-12);
    }
  });

  it('opening up is the present law, step for step, and so is a step of no time', () => {
    let a = 12;
    let b = 12;
    for (let i = 0; i < 600; i++) {
      a = adaptEv100(a, 3, DT);
      b = adaptEv100StoppingDownSlowly(b, 3, DT);
      expect(b).toBe(a);
    }
    expect(adaptEv100StoppingDownSlowly(-5, -6, DT)).toBe(adaptEv100(-5, -6, DT));
    expect(adaptEv100StoppingDownSlowly(9, 11, 0)).toBe(9);
  });
});

describe('METER2 rule 5: the light itself is followed as it always was (lightRises)', () => {
  /** Whether the light counts as rising after each of the priors, a sixtieth of a second apart. */
  const rising = (priors: number[]): boolean[] => {
    let slow: number | null = null;
    return priors.map((p) => {
      const r = lightRises(slow, p, DT);
      slow = r.slow;
      return r.rising;
    });
  };
  const steps = (seconds: number, f: (t: number) => number): number[] => Array.from({ length: Math.round(seconds * 60) }, (_, i) => f(i / 60));

  it('a prior that stands still never rises, in the first frame neither, and a falling one does not', () => {
    expect(METER2_LIGHT_TAU).toBe(1);
    expect(METER2_LIGHT_RISE_EV).toBe(0.1);
    expect(rising(steps(5, () => 12.2)).some((x) => x)).toBe(false);
    expect(rising(steps(5, (t) => 12.2 - t)).some((x) => x)).toBe(false);
    expect(lightRises(null, 15, DT)).toEqual({ slow: 15, rising: false });
  });

  it('an ignition (the prior half a stop up at once) counts for a second and a half, a lift-off at night for four', () => {
    const dawn = rising(steps(6, (t) => (t < 1 ? 12.2 : 12.7)));
    expect(dawn[59]).toBe(false);
    expect(dawn[60]).toBe(true);
    expect(dawn[60 + 90]).toBe(true);
    expect(dawn[60 + 100]).toBe(false);
    const night = rising(steps(8, (t) => (t < 1 ? -6 : 10)));
    expect(night[60 + 4 * 60]).toBe(true);
    expect(night[60 + 6 * 60]).toBe(false);
  });

  it('a sunrise (the prior rising by a third of a stop a second and more) counts all the way', () => {
    const sunrise = rising(steps(20, (t) => -6 + 0.35 * t));
    expect(sunrise.slice(60).every((x) => x)).toBe(true);
    // A drift of a twentieth of a stop a second (the sun climbing) does not.
    expect(rising(steps(20, (t) => 12 + 0.05 * t)).some((x) => x)).toBe(false);
  });

  it('the splash crown of the dawn splashdown is not the light: the prior stands, the target is 1.4 stops up', () => {
    const before = metered('dawnBefore');
    const crown = metered('dawnCrown');
    expect(crown.targetEv100 - before.targetEv100).toBeGreaterThan(1.4);
    expect(Math.abs(crown.evPrior - before.evPrior)).toBeLessThan(METER2_LIGHT_RISE_EV);
    // The sheath of the night entry is: the prior goes up with the hint.
    expect(metered('entryPeakHeating').evPrior - metered('entryDark').evPrior).toBeGreaterThan(5);
  });
});
