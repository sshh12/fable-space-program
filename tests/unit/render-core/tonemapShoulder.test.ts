/**
 * LOOK 3, the game's display curve since 2026-12-01 (the lead's decision; until 2026-12-02 the switch's value 6,
 * "3c"): look 2 at and under sunlit white, and above it a long shoulder PER CHANNEL with four tenths of the
 * colour held on its hue. On the CPU twin of the shader (`displayLinear`, `agxDisplayLinear`) and the shader texts:
 *   (i)   at and under the knee (sunlit white, 1.0 pre-exposed) the picture is look 2's, the same numbers;
 *   (ii)  above it a grey rises monotonically and is white only at four stops over sunlit white (16);
 *   (iii) a bright saturated light goes towards white as it gets brighter and keeps part of its hue on the way;
 *   (iv)  the meter is look 2's (renderer.ts hands the meter look 2: not tested here).
 * The candidates it was chosen from (the hue held alone, a lower knee, the shoulder per channel without the
 * held share) are deleted; their sheets are under out/screens/core-support/curve-ab/.
 */
import { describe, expect, it } from 'vitest';
import { agxDisplayLinear, DEFAULT_LOOK, displayLinear, LONG_SHOULDER, longShoulderGrey, srgbEncode, tonemapBaseWgsl, tonemapWgsl, type Look } from '@/render/core/post/tonemap';

type Rgb = [number, number, number];
const code = (x: number): number => 255 * srgbEncode(Math.min(Math.max(x, 0), 1));
const grey = (x: number, look: Look): number => code(displayLinear([x, x, x], look)[1]);
const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
/** Hue angle of a display colour, degrees. */
const hue = (c: readonly number[]): number => {
  const max = Math.max(...c);
  const min = Math.min(...c);
  const [r, g, b] = c as Rgb;
  const h = max === r ? (g - b) / (max - min) : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
  return (60 * h + 360) % 360;
};
const ORANGE: Rgb = [1, 0.55, 0.25];
const BLUE: Rgb = [0.35, 0.55, 1];
const YELLOW: Rgb = [1, 0.85, 0.5];

describe('look 3: look 2 up to sunlit white, the long shoulder per channel above it, four tenths of the hue held', () => {
  it('was the default until look 4 (2026-12-15) and is look 4 under its knee; its knee is at sunlit white (1.0 pre-exposed) and it is white at 16; the switch has the values 1 to 4', () => {
    // (The default is look 11 since round picture-stability 7.)
    expect(DEFAULT_LOOK).toBe(11);
    expect(LONG_SHOULDER).toEqual({ knee: 1, white: 16, power: 2, desaturate: 1.5, hue: 0.4 });
    // A value that is not a look is not compiled: the type has three members and the renderer's switch maps anything else to the default.
    const looks: Look[] = [1, 2, 3];
    for (const look of looks) expect(tonemapWgsl(look).length).toBeGreaterThan(1000);
  });

  it('(i) at and under sunlit white every colour has look 2\'s numbers exactly', () => {
    let seed = 777;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 5000; i++) {
      const c = scaled([random(), random(), random()], 0.99);
      expect(displayLinear(c, 3)).toEqual(displayLinear(c, 2));
    }
    for (const x of [0.001, 0.02, 0.18, 0.5, 0.75, 0.93, 0.99]) expect(grey(x, 3)).toBe(grey(x, 2));
    // (A grey is not exactly neutral on the inset primaries: at the knee itself within a hundredth of a level.)
    expect(Math.abs(grey(1, 3) - grey(1, 2))).toBeLessThan(0.01);
    // Sunlit white paper at sunny 16 (0.93 pre-exposed) stands where look 2 has it.
    expect(grey(0.93, 3)).toBeCloseTo(240.9, 1);
    // No step at the knee: a colour just over it is the colour just under it.
    for (const c of [ORANGE, BLUE, YELLOW, [1, 1, 1] as Rgb, [1, 0.1, 0.1] as Rgb]) {
      const under = agxDisplayLinear(scaled(c, 0.9999), 3).map(code);
      const over = agxDisplayLinear(scaled(c, 1.0001), 3).map(code);
      // (On the inset primaries the brightest channel of a colour stands a little under its brightest sRGB channel.)
      for (let i = 0; i < 3; i++) expect(Math.abs(over[i]! - under[i]!)).toBeLessThan(0.05);
    }
  });

  it('(ii) a grey rises to white only at four stops over sunlit white: ten levels for the four stops', () => {
    const at = [1, 1.3, 2, 4, 8, 16].map((x) => Math.round(10 * grey(x, 3)) / 10);
    expect(at).toEqual([244.9, 246.8, 249.4, 252.5, 254.4, 255]);
    // Look 2 is white from 1.9 (253 at 1.3).
    expect([1.3, 2, 4].map((x) => Math.round(grey(x, 2)))).toEqual([253, 255, 255]);
    let last = 0;
    for (let e = -3; e <= 4.2; e += 0.01) {
      const g = grey(2 ** e, 3);
      expect(g).toBeGreaterThanOrEqual(last - 1e-9);
      // Never a step over a level per hundredth of a stop above the knee.
      if (e > 0) expect(g - last).toBeLessThan(1);
      last = g;
    }
    expect(grey(15, 3)).toBeLessThan(255);
    expect(grey(16, 3)).toBeCloseTo(255, 6);
    expect(grey(40, 3)).toBeCloseTo(255, 6);
    // The CPU twin's grey is the stated curve (a grey's brightest channel on the inset primaries is 0.99986 of it).
    expect(displayLinear([3, 3, 3], 3)[1]).toBeCloseTo(longShoulderGrey(3 * 0.99986), 3);
    expect(longShoulderGrey(0.5)).toBe(longShoulderGrey(0.5, LONG_SHOULDER));
  });

  it('(iii) a bright saturated light goes towards white as it gets brighter and keeps part of its hue: the orange (1, 0.55, 0.25)', () => {
    const at = (k: number): number[] => agxDisplayLinear(scaled(ORANGE, k), 3).map((x) => Math.round(code(x)));
    expect(at(2)).toEqual([255, 235, 176]);
    expect(at(4)).toEqual([255, 240, 221]);
    expect(at(16)).toEqual([255, 254, 252]);
    // Look 2 has it at yellow-white by four times the knee; look 3 keeps it within 10 degrees of the knee's hue up to eight times.
    expect(agxDisplayLinear(scaled(ORANGE, 4), 2).map((x) => Math.round(code(x)))).toEqual([255, 255, 251]);
    for (const k of [3, 4, 8]) expect(Math.abs(hue(agxDisplayLinear(scaled(ORANGE, k), 3)) - hue(agxDisplayLinear(scaled(ORANGE, 1), 3)))).toBeLessThan(10);
    // Along a colour's ray the picture gets brighter all the way (its luminance never falls), and far over the knee it is white.
    for (const c of [ORANGE, BLUE, YELLOW, [1, 0.1, 0.1] as Rgb]) {
      let lastY = -1;
      for (let e = -3; e <= 4.4; e += 0.01) {
        const y = luma(agxDisplayLinear(scaled(c, 2 ** e), 3));
        expect(y).toBeGreaterThanOrEqual(lastY - 1e-9);
        lastY = y;
      }
      for (const x of agxDisplayLinear(scaled(c, 40), 3).map(code)) expect(x).toBeGreaterThan(253);
    }
    // Never brighter than look 2 in any channel of a grey, and never brighter in luminance for a colour.
    for (let e = -3; e <= 4.4; e += 0.05) {
      expect(grey(2 ** e, 3)).toBeLessThanOrEqual(grey(2 ** e, 2) + 1e-9);
      for (const c of [ORANGE, BLUE, YELLOW]) expect(luma(agxDisplayLinear(scaled(c, 2 ** e), 3))).toBeLessThanOrEqual(luma(agxDisplayLinear(scaled(c, 2 ** e), 2)) + 1e-9);
    }
  });

  it('the shader: look 2\'s lines with each channel\'s curve extended, the held share through look 2\'s lines at the knee; nothing else differs', () => {
    const two = tonemapWgsl(2);
    const text = tonemapWgsl(3);
    expect(text).toContain('let camGrey2 = select(');
    expect(text).toContain('let camGrey = select(');
    expect(text).toContain(two.split('\n').find((l) => l.includes('let camMix ='))!);
    expect(text).toContain(two.split('\n').find((l) => l.includes('v = mix(v, pow(max(camGrey'))!);
    expect(text.split('fn displayTransform')[1]).toBe(two.split('fn displayTransform')[1]);
    const curve = (t: string): string => t.slice(t.indexOf('fn agx('), t.indexOf('fn displayTransform'));
    expect(curve(tonemapBaseWgsl(3))).toBe(curve(text));
    expect(text).toContain('fn camLook2(lin: vec3f) -> vec3f {');
    expect(text).toContain('let camAtKnee = camLook2(lin * (1.000000000 / camM));');
    expect(text).toContain('v = mix(v, camLifted, 0.400000000);');
    // Look 2's text has neither, and look 1's is the pass's own text.
    expect(two).not.toContain('camLook2');
    expect(two).not.toContain('camGrey2');
    expect(tonemapWgsl(1)).not.toContain('camU');
  });
});
