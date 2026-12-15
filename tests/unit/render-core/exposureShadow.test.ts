/**
 * RULE 12 OF THE METER (round picture-stability 9, item 4; the lead's law for the mission critic's deep-space pictures: a
 * craft alone against black is exposed for its sunlit hull; a hull in shadow with nothing else in frame is not left crushed
 * when the exposure has room to open - and then the stars come out, as they do for an astronaut's eye in shadow).
 * post/exposure.ts `MeterInput.litBodyInView`, `shadowOpens`. On frames made up here: the camera in the sun at the Earth's
 * distance, a hull on a few per cent of the frame against black.
 */
import { describe, expect, it } from 'vitest';
import { EV_DARK_FLOOR, HISTOGRAM_BINS, luminanceBin, meterExposure, sunny16Ev, type MeterInput } from '@/render/core/post/exposure';

const SUN = 128_000;
const N = 100_000;
const CARD = SUN / Math.PI;
function frame(parts: [share: number, luminance: number][], extra: Partial<MeterInput> = {}): MeterInput {
  const histogram = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [share, l] of parts) histogram[luminanceBin(l)] = histogram[luminanceBin(l)]! + share * N;
  return {
    histogram,
    histogramNear: new Array<number>(HISTOGRAM_BINS).fill(0),
    sampleCount: N,
    sunIlluminance: SUN,
    sunVisibility: 1,
    litObjectInView: true,
    kind: 'external',
    exposureCompensation: 0,
    minEv100: null,
    look: 2,
    incidentBound: true,
    sunElevationSin: 0.5,
    ...extra,
  };
}
const ev = (m: MeterInput): number => meterExposure(m).targetEv100;
const on = { litBodyInView: false, shadowOpens: true } as const;

describe('rule 12: with nothing in the sun\'s beam, a hull in its own shadow opens the exposure (round picture-stability 9)', () => {
  it('a hull in its own shadow on 3 % of the frame, lit by a planet\'s shine at 2 cd/m^2: from the daylight exposure to its own (the stars come out)', () => {
    const hull: [number, number][] = [[0.03, 2]];
    const before = ev(frame(hull));
    expect(before).toBeGreaterThan(12.5);
    const after = ev(frame(hull, on));
    // Its own: mean to mid-grey less the compensation (EV 3.2 for 2 cd/m^2), within a tenth.
    expect(after).toBeLessThan(4);
    expect(after).toBeGreaterThan(2.5);
    // Nothing lit at all (under the floor): the dark-adapted floor, the stars and the Milky Way.
    expect(ev(frame([], on))).toBe(EV_DARK_FLOOR);
    expect(ev(frame([]))).toBeCloseTo(sunny16Ev(SUN), 9);
  });

  it('a craft alone against black is exposed for its sunlit hull: a sunlit part of 0.2 % of the frame and more holds the daylight exposure, whatever is in shadow', () => {
    const lit: [number, number][] = [[0.03, 2], [0.004, 0.6 * CARD]];
    expect(ev(frame(lit, on))).toBe(ev(frame(lit)));
    expect(ev(frame(lit, on))).toBeGreaterThan(sunny16Ev(SUN) - 0.5 - 1e-9);
    // A sunlit rim, however thin (0.05 %), is the brightest thing in the frame and what a meter of reflected light exposes
    // for: the lit range (10 EV under the brightest) leaves the hull in shadow out of it, the rule acts on nothing.
    const rim: [number, number][] = [[0.03, 2], [0.0005, 0.6 * CARD]];
    expect(ev(frame(rim, on))).toBe(ev(frame(rim)));
  });

  it('a sunlit body, the disc or a told surface in view, the rule off, a cabin: the meter as it was, to the bit', () => {
    const hull: [number, number][] = [[0.03, 2]];
    expect(meterExposure(frame(hull, { ...on, litBodyInView: true }))).toEqual(meterExposure(frame(hull)));
    expect(meterExposure(frame(hull, { ...on, shadowOpens: false }))).toEqual(meterExposure(frame(hull)));
    expect(meterExposure(frame(hull, { litBodyInView: false }))).toEqual(meterExposure(frame(hull)));
    const cabin = { kind: 'interior' as const, histogramNear: frame(hull).histogram as number[] };
    expect(meterExposure(frame(hull, { ...on, ...cabin }))).toEqual(meterExposure(frame(hull, cabin)));
    // At night (no sun at the camera) the prior is the dark floor already: nothing moves.
    const night = { sunIlluminance: 0, sunVisibility: 0, litObjectInView: false };
    expect(meterExposure(frame(hull, { ...on, ...night }))).toEqual(meterExposure(frame(hull, night)));
  });
});
