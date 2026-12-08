import { describe, expect, it } from 'vitest';
import { HDR_MAX } from '@/core/contracts/render';
import { exposureFromEv100, sunny16Ev } from '@/render/core/post/exposure';
import { BLOOM_CLIP, BLOOM_CLIP_STOPS, BLOOM_FALLOFF, BLOOM_LEVELS, bloomLevelCount, bloomWeights } from '@/render/core/post/postProcess';
import { LONG_SHOULDER } from '@/render/core/post/tonemap';

/** The weights a chain of up passes with these blend factors gives its levels. */
function weightsOf(blend: number[]): number[] {
  const n = blend.length + 1;
  const w = new Array<number>(n).fill(0);
  let share = 1;
  for (let l = 0; l < n - 1; l++) {
    w[l] = share * (1 - blend[l]!);
    share *= blend[l]!;
  }
  w[n - 1] = share;
  return w;
}

describe('bloom as a glare spread function (request atmosphere-clouds-7)', () => {
  it('at the reference height every wider level carries half of the one before, the widest included', () => {
    const { weights, blend } = bloomWeights(720);
    expect(weights).toHaveLength(BLOOM_LEVELS);
    expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    for (let l = 1; l < weights.length; l++) expect(weights[l]! / weights[l - 1]!).toBeCloseTo(BLOOM_FALLOFF, 12);
    // No plateau: the widest level holds under 2 % of the spread energy (it held 9 % with a constant mix of 0.62).
    expect(weights[weights.length - 1]!).toBeLessThan(0.02);
    expect(weights[0]!).toBeGreaterThan(0.5);
    // The blend factors of the up passes reproduce the weights.
    const back = weightsOf(blend);
    for (let l = 0; l < weights.length; l++) expect(back[l]!).toBeCloseTo(weights[l]!, 12);
    for (const k of blend) {
      expect(k).toBeGreaterThan(0);
      expect(k).toBeLessThan(0.5);
    }
  });

  it('is sized relative to the frame: twice the height adds a level and shifts the weights by one', () => {
    expect(bloomLevelCount(720)).toBe(6);
    expect(bloomLevelCount(1080)).toBe(7);
    expect(bloomLevelCount(1440)).toBe(7);
    expect(bloomLevelCount(2160)).toBe(8);
    expect(bloomLevelCount(360)).toBe(5);
    const ref = bloomWeights(720).weights;
    const double = bloomWeights(1440).weights;
    // Level l + 1 of the higher frame is as wide, relative to the frame, as level l of the reference.
    for (let l = 0; l < ref.length; l++) expect(double[l + 1]!).toBeCloseTo(ref[l]!, 12);
    expect(double[0]!).toBeCloseTo(0, 12);
    const four = bloomWeights(2880).weights;
    for (let l = 0; l < ref.length; l++) expect(four[l + 2]!).toBeCloseTo(ref[l]!, 12);
  });

  it('gives a convex chain at every height', () => {
    for (const h of [240, 360, 540, 720, 900, 1080, 1200, 1440, 1600, 2160, 4320]) {
      const { weights, blend } = bloomWeights(h);
      expect(weights).toHaveLength(bloomLevelCount(h));
      expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      for (const w of weights) expect(w).toBeGreaterThanOrEqual(0);
      for (const k of blend) {
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThanOrEqual(1);
      }
      // Wider is fainter, by the falloff, beyond the finest level in use (which takes what is left).
      const finest = weights.findIndex((w) => w > 1e-12);
      for (let l = finest + 2; l < weights.length; l++) expect(weights[l]! / weights[l - 1]!).toBeCloseTo(BLOOM_FALLOFF, 9);
    }
  });
});

describe('what enters the bloom is clipped in exposed units (round picture-stability 2, B13)', () => {
  // The sun at the Earth: 128,000 lux from a disc 0.2666 deg in radius.
  const disc = 128000 / (Math.PI * Math.sin((0.2666 * Math.PI) / 180) ** 2);
  it("at BLOOM_CLIP_STOPS over display white, under the HDR target's top", () => {
    expect(BLOOM_CLIP).toBeCloseTo(LONG_SHOULDER.white * 2 ** BLOOM_CLIP_STOPS, 9);
    expect(BLOOM_CLIP).toBeLessThan(HDR_MAX);
  });
  it("the sun's disc at the daylight exposure (sunny 16) and at any closed one is under it: its glow by day is whole", () => {
    for (const dEv of [0, 0.1, 0.5]) expect(disc * exposureFromEv100(sunny16Ev(128000) + dEv)).toBeLessThan(BLOOM_CLIP);
  });
  it('at a night exposure the disc is far over it (its glow is held at the clip), a lamp head at its metered exposure far under (6.0e5 cd/m^2 at EV 11.5)', () => {
    expect(disc * exposureFromEv100(-3)).toBeGreaterThan(1e5 * BLOOM_CLIP);
    expect(6.0e5 * exposureFromEv100(11.5)).toBeLessThan(BLOOM_CLIP / 100);
  });
});
