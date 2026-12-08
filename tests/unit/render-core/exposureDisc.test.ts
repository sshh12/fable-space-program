/**
 * The meter's own test of the solar disc against the frame's depth (post/exposureMeter.ts; round
 * picture-stability, request core-12, B07): the share of the disc the picture shows, from the counts the GPU
 * pass reads back with the histograms. Where no point of the disc is in the frame the depth has nothing to say
 * and the reference spheres decide (`sunVisibilityAt`, exactly).
 */
import { describe, expect, it } from 'vitest';
import { discVisibilityOf, DISC_CYCLE, DISC_NEAR_OCCLUDER, DISC_SAMPLES, sumDiscCounts } from '@/render/core/post/exposureMeter';

describe('the solar disc as the picture shows it', () => {
  it('is the share of its points seen, in the frame by the depth and outside it by the spheres', () => {
    // The whole disc in the frame over a terrain limb that is lower than the mean sphere: the picture shows it all.
    expect(discVisibilityOf({ onScreen: DISC_SAMPLES, onScreenSeen: DISC_SAMPLES, offScreen: 0, offScreenSeen: 0 })).toBe(1);
    // A sliver over the terrain's limb.
    expect(discVisibilityOf({ onScreen: DISC_SAMPLES, onScreenSeen: 5, offScreen: 0, offScreenSeen: 0 })).toBeCloseTo(5 / 64, 12);
    // Half of it beyond the frame's edge: the spheres say for that half.
    expect(discVisibilityOf({ onScreen: 32, onScreenSeen: 32, offScreen: 32, offScreenSeen: 0 })).toBe(0.5);
  });

  it('has nothing to say without a point of the disc in the frame (no star, or the disc outside it)', () => {
    expect(discVisibilityOf(null)).toBeNull();
    expect(discVisibilityOf({ onScreen: 0, onScreenSeen: 0, offScreen: 0, offScreenSeen: 0 })).toBeNull();
    expect(discVisibilityOf({ onScreen: 0, onScreenSeen: 0, offScreen: DISC_SAMPLES, offScreenSeen: DISC_SAMPLES })).toBeNull();
  });

  it('lets what stands near the eye pass: the craft and the pad\'s towers hide the disc from the eye, not the sun from the scene', () => {
    // (The default chase camera stands within the stock 3 km of the craft.)
    expect(DISC_NEAR_OCCLUDER).toBeGreaterThan(3000);
    // A terrain limb seen from a low orbit is hundreds of kilometres away; a horizon on the ground a few.
    expect(DISC_NEAR_OCCLUDER).toBeLessThan(10_000);
  });
});

describe("the disc's share over the jitter's cycle (round picture-stability 2)", () => {
  it("a point that the jitter's phase shows on every other frame gives one steady share, not 1/64 and 0 in turn", () => {
    const frames = Array.from({ length: 4 * DISC_CYCLE }, (_, k) => ({ onScreen: DISC_SAMPLES, onScreenSeen: k % 2, offScreen: 0, offScreenSeen: 0 }));
    const shares: number[] = [];
    for (let k = DISC_CYCLE; k <= frames.length; k++) shares.push(discVisibilityOf(sumDiscCounts(frames.slice(k - DISC_CYCLE, k)))!);
    for (const v of shares) expect(v).toBeCloseTo(0.5 / DISC_SAMPLES, 12);
    expect(sumDiscCounts([])).toBeNull();
  });

  it("a disc that leaves the frame mixes the frames that saw it with those that did not, and is the spheres' when none did", () => {
    const on = { onScreen: DISC_SAMPLES, onScreenSeen: DISC_SAMPLES, offScreen: 0, offScreenSeen: 0 };
    const off = { onScreen: 0, onScreenSeen: 0, offScreen: DISC_SAMPLES, offScreenSeen: 0 };
    expect(discVisibilityOf(sumDiscCounts([on, on, off, off]))).toBeCloseTo(0.5, 12);
    expect(discVisibilityOf(sumDiscCounts([off, off]))).toBeNull();
  });
});
