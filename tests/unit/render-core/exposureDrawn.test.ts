/**
 * WHAT IS DRAWN (post/exposure.ts `drawnEmitter`, MeterInput.histogramDrawn; round picture-stability 3, B09 by day): the
 * meter takes an emitter's share of the frame and its level for METER2 rules 4 and 7 from what the frame draws, where
 * that covers more than the emitter's hint says. The frames below are made like the sunlit entry's: a daylight scene
 * (sunlit cloud), the sheath told with the ellipse of the body (3 % of the frame).
 */
import { describe, expect, it } from 'vitest';
import { DRAWN_RANGE_STOPS, HISTOGRAM_BINS, binLuminance, drawnEmitter, luminanceBin, meterExposure, type MeterInput } from '@/render/core/post/exposure';

const N = 100000;
const SUN = 128000;
const SHEATH = 7.2e5;

function day(extra: Partial<MeterInput> = {}): MeterInput {
  const histogram = new Array<number>(HISTOGRAM_BINS).fill(0);
  // Sunlit cloud and ground under the entry: 60 % of the frame about a white card's luminance in that sun.
  histogram[luminanceBin(0.75 * (SUN / Math.PI))] = 0.6 * N;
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
    sunElevationSin: 0.64,
    skyInAir: 0,
    incidentBound: true,
    emissive: [{ luminance: SHEATH / 2, coverage: 0.03 }],
    ...extra,
  };
}
/** What the frame draws: `share` of the frame at `level`, and a faint glow over as much again, six stops under it. */
function drawn(share: number, level: number): number[] {
  const h = new Array<number>(HISTOGRAM_BINS).fill(0);
  h[luminanceBin(level)] = share * N;
  h[luminanceBin(level / 64)] = share * N;
  return h;
}

describe('the drawn emitter', () => {
  it('its level is the luminance-weighted mean of what is drawn, its share what lies within DRAWN_RANGE_STOPS of it', () => {
    const d = drawnEmitter(drawn(0.05, 8e5), N)!;
    const L = binLuminance(luminanceBin(8e5));
    const l = binLuminance(luminanceBin(8e5 / 64));
    expect(d.level).toBeCloseTo((L * L + l * l) / (L + l), 6);
    // (The glow six stops under the level is not the emitter the eye sees.)
    expect(DRAWN_RANGE_STOPS).toBeLessThan(6);
    expect(d.share).toBeCloseTo(0.05, 12);
    expect(drawnEmitter(new Array<number>(HISTOGRAM_BINS).fill(0), N)).toBeNull();
    expect(drawnEmitter(undefined, N)).toBeNull();
  });

  it('B09 BY DAY: the sheath told as 3 % of the frame and drawn over 12 % - rule 7 acts on the drawn share and level (the exposure stops down for it); told alone it does not', () => {
    const told = meterExposure(day());
    const seen = meterExposure(day({ histogramDrawn: drawn(0.12, 8e5) }));
    expect(seen.targetEv100).toBeGreaterThan(told.targetEv100 + 0.5);
    // (Rule 7 is a floor: the emitter's own exposure less a stop, whole from 15 % of the frame.)
    const own = Math.log2(drawnEmitter(drawn(0.12, 8e5), N)!.level / (4 * 0.18 * 1.2)) - 1;
    expect(seen.targetEv100).toBeLessThan(own);
    expect(meterExposure(day({ histogramDrawn: drawn(0.15, 8e5) })).targetEv100).toBeCloseTo(own, 9);
  });

  it('a drawing that covers no more than the hint changes nothing (the same result to the bit); without a hint the drawing is not read', () => {
    expect(meterExposure(day({ histogramDrawn: drawn(0.02, 8e5) }))).toEqual(meterExposure(day()));
    expect(meterExposure(day({ emissive: [], histogramDrawn: drawn(0.2, 8e5) }))).toEqual(meterExposure(day({ emissive: [] })));
  });
});
