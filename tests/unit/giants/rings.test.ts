/**
 * The ring strip's mip chain (planet-render round 2, item 2): premultiplied, the opacity averaged (one minus the
 * mean transmittance), and the half floats it is written in.
 */
import { describe, expect, it } from 'vitest';
import { halfTexels, ringMipCount, ringMips, toHalf } from '@/render/giants/rings';

describe('the ring strip', () => {
  it('has one level per halving down to a texel, and refuses a width that is not a power of two', () => {
    expect(ringMipCount(2048)).toBe(12);
    expect(() => ringMipCount(2000)).toThrow(/power of two/);
  });

  it('averages the opacity and the premultiplied colour: a gap beside an opaque ring passes half the light', () => {
    // Four texels: an opaque white ring, a gap, a half-opaque grey ring, a gap.
    const rgba = [255, 255, 255, 255, 0, 0, 0, 0, 188, 188, 188, 128, 9, 9, 9, 0];
    const mips = ringMips(rgba, 4);
    expect(mips.length).toBe(3);
    expect(mips[0]![3]).toBe(1);
    expect(mips[0]![0]).toBeCloseTo(1, 6);
    // (The colour of a gap counts for nothing.)
    expect(mips[0]![12]).toBe(0);
    expect(mips[1]![3]).toBeCloseTo(0.5, 6);
    expect(mips[1]![0]).toBeCloseTo(0.5, 6);
    const half = 128 / 255;
    expect(mips[2]![3]).toBeCloseTo((1 + half) / 4, 6);
    // Back to the colour of what is there: (sum of colour x opacity) / (sum of opacity).
    const grey = ((188 / 255 + 0.055) / 1.055) ** 2.4;
    expect(mips[2]![0]! / mips[2]![3]!).toBeCloseTo((1 + grey * half) / (1 + half), 6);
  });

  it('writes half floats exactly where they are representable and rounds to the nearest elsewhere', () => {
    expect(toHalf(0)).toBe(0);
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-2)).toBe(0xc000);
    expect(toHalf(0.5)).toBe(0x3800);
    expect(toHalf(65504)).toBe(0x7bff);
    expect(toHalf(1e6)).toBe(0x7c00);
    // The smallest subnormal and 1 + 2^-10.
    expect(toHalf(2 ** -24)).toBe(1);
    expect(toHalf(1 + 2 ** -10)).toBe(0x3c01);
    expect(Array.from(halfTexels(new Float32Array([1, 0.5])))).toEqual([0x3c00, 0x3800]);
  });
});
