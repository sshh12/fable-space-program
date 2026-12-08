/**
 * THE HUE-TRUE SHOULDER (round picture-stability 4, item 1; the lead's decision of 2026-12-08), looks 4, 5 and 6 behind
 * the measurement handle until the lead has chosen: look 3 to the bit while the brightest channel of the inset
 * primaries is at or under the knee (0.7 pre-exposed), and above it a shoulder on that channel that is C1 at the knee,
 * monotone and white only at infinity, the colour lifted along its own ray and desaturated towards white by the share
 * of the way from the knee to white. On the CPU twin of the shader and the shader texts.
 */
import { describe, expect, it } from 'vitest';
import { agxDisplayLinear, CAMERA_GAIN, cameraGrey, DEFAULT_LOOK, displayLinear, HUE_SHOULDERS, hueShoulderGrey, srgbEncode, tonemapBaseWgsl, tonemapWgsl, type HueShoulderLook } from '@/render/core/post/tonemap';

type Rgb = [number, number, number];
const code = (x: number): number => 255 * srgbEncode(Math.min(Math.max(x, 0), 1));
const grey = (x: number, look: HueShoulderLook | 3): number => code(displayLinear([x, x, x], look)[1]);
const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
/** OKLab of a display-linear sRGB colour: lightness, hue (deg), chroma. */
const oklab = (c: readonly number[]): { L: number; h: number; C: number } => {
  const [r, g, b] = c as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360, C: Math.hypot(A, B) };
};
const hueDistance = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
/** The scene's own colours (data/defs/visuals/plumes.json: the sheath's three, the plume's shear and afterburn and core) and a sky's. */
const COLOURS: Record<string, Rgb> = {
  'plasma orange': [1.0, 0.42, 0.14],
  'plasma pink': [1.0, 0.5, 0.62],
  'plasma violet': [0.86, 0.82, 1.0],
  'plume shear': [1, 0.45, 0.12],
  'plume afterburn': [1, 0.6, 0.26],
  'plume core': [0.5, 0.56, 1],
  'sky blue': [0.3, 0.5, 1.0],
  'sunset sky': [1.0, 0.55, 0.25],
};
const LOOKS: HueShoulderLook[] = [4, 5, 6];
/** A colour scaled so that its luminance is `y` pre-exposed. */
const atLuminance = (c: Rgb, y: number): Rgb => scaled(c, y / luma(c));

describe('the hue-true shoulder (looks 4, 5, 6): look 3 under the knee to the bit, a C1 shoulder on the brightest channel above it', () => {
  it('stays behind the switch: the default is look 3; the three shoulders share the knee 0.7 and differ in their length', () => {
    expect(DEFAULT_LOOK).toBe(3);
    expect(HUE_SHOULDERS).toEqual({ 4: { knee: 0.7, power: 0.4, desaturate: 2 }, 5: { knee: 0.7, power: 0.7, desaturate: 2 }, 6: { knee: 0.7, power: 0.28, desaturate: 2 } });
    // The knee is on look 2's straight line (its own shoulder begins at 0.758), at 217 of 255 for a grey.
    expect(Math.round(10 * grey(0.7, 4)) / 10).toBe(217);
  });

  it('under the knee every colour is look 3\'s exactly (the brightest inset channel at or under 0.7)', () => {
    let seed = 4242;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 5000; i++) {
      // (The inset's rows sum to under one: an sRGB colour whose channels are at most 0.7 is at most 0.7 on the inset.)
      const c = scaled([random(), random(), random()], 0.7 * random());
      for (const look of LOOKS) expect(displayLinear(c, look)).toEqual(displayLinear(c, 3));
    }
    for (const x of [0.001, 0.02, 0.18, 0.5, 0.65, 0.69]) for (const look of LOOKS) expect(grey(x, look)).toBe(grey(x, 3));
  });

  it('a grey: C1 at the knee, monotone, white only at infinity; the levels at 1, 2, 4, 8 and 16 times sunlit white', () => {
    const levels = (look: HueShoulderLook): number[] => [1, 2, 4, 8, 16].map((x) => Math.round(10 * grey(x, look)) / 10);
    expect(levels(4)).toEqual([232.7, 241.6, 245.7, 248.2, 250]);
    expect(levels(5)).toEqual([235.3, 246, 250.1, 252.1, 253.3]);
    expect(levels(6)).toEqual([230.9, 238.5, 242.3, 244.8, 246.8]);
    for (const look of LOOKS) {
      const s = HUE_SHOULDERS[look];
      // Value and slope at the knee are look 2's line's.
      expect(hueShoulderGrey(s.knee, s)).toBe(cameraGrey(s.knee));
      const h = 1e-6;
      expect((hueShoulderGrey(s.knee + h, s) - hueShoulderGrey(s.knee, s)) / h).toBeCloseTo(CAMERA_GAIN, 4);
      let last = 0;
      for (let e = -4; e <= 20; e += 0.01) {
        const d = hueShoulderGrey(0.7 * 2 ** e, s);
        expect(d).toBeGreaterThan(last);
        expect(d).toBeLessThan(1);
        last = d;
      }
    }
    // Look 3 is within eight levels of white from sunlit white up: 245, 249, 253.
    expect([1, 2, 4].map((x) => Math.round(grey(x, 3)))).toEqual([245, 249, 253]);
  });

  it('the path to white keeps the hue: the scene\'s own colours from the knee to eight stops over it within 7 degrees of OKLab hue, saturation falling, never darker', () => {
    for (const [name, c] of Object.entries(COLOURS)) {
      for (const look of LOOKS) {
        const knee = oklab(agxDisplayLinear(atLuminance(c, 0.7 * luma(c) / Math.max(c[0], c[1], c[2])), look));
        let lastS = Infinity;
        let lastY = -1;
        for (let e = 0; e <= 8; e += 0.05) {
          const d = agxDisplayLinear(atLuminance(c, 2 ** e * 0.7 * luma(c) / Math.max(c[0], c[1], c[2])), look);
          const o = oklab(d);
          expect(hueDistance(o.h, knee.h), `${name}, look ${look}, ${e.toFixed(2)} stops over the knee`).toBeLessThan(7);
          // (Saturation as chroma over lightness: a colour of fixed ratios gains OKLab chroma as it brightens.)
          expect(o.C / o.L).toBeLessThanOrEqual(lastS + 1e-4);
          expect(luma(d)).toBeGreaterThanOrEqual(lastY - 1e-9);
          lastS = o.C / o.L;
          lastY = luma(d);
        }
      }
    }
    // Look 3 turns the sheath's orange yellow (over 25 degrees) and a sky blue cyan (over 15) on the same ramps.
    const twist = (c: Rgb): number => {
      const k = oklab(agxDisplayLinear(atLuminance(c, 0.25), 3)).h;
      return Math.max(...[0.5, 1, 1.5, 2].map((y) => hueDistance(oklab(agxDisplayLinear(atLuminance(c, y), 3)).h, k)));
    };
    expect(twist(COLOURS['plasma orange']!)).toBeGreaterThan(25);
    expect(twist(COLOURS['sky blue']!)).toBeGreaterThan(15);
  });

  it('the primaries go to white through their own hue: red never towards yellow, blue never towards cyan, green within 5 degrees', () => {
    // (OKLab hue: red 28 at luminance 0.1, yellow about 110; blue 280, cyan about 195; green 143.)
    const primaries: Record<string, [Rgb, number]> = { red: [[1, 0, 0], 1], green: [[0, 1, 0], 0], blue: [[0, 0, 1], -1] };
    for (const [name, [c, away]] of Object.entries(primaries)) {
      for (const look of LOOKS) {
        const start = oklab(agxDisplayLinear(atLuminance(c, 0.1), look)).h;
        for (let e = 0; e <= 10; e += 0.1) {
          const o = oklab(agxDisplayLinear(atLuminance(c, 0.1 * 2 ** e), look));
          if (o.C < 0.01) continue;
          expect(hueDistance(o.h, start), `${name}, look ${look}`).toBeLessThan(12);
          // Red's hue may fall (towards magenta, as a red going pink does) but not rise towards yellow; blue's not fall towards cyan.
          if (away > 0) expect(o.h).toBeLessThan(start + 1);
          if (away < 0) expect(o.h).toBeGreaterThan(start - 1);
          if (away === 0) expect(hueDistance(o.h, start)).toBeLessThan(5);
        }
      }
    }
  });

  it('the measure of "nothing under the knee moves": a colour over the knee is shown at 217 or more in its brightest channel by look 3', () => {
    let seed = 99;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let tried = 0;
    for (let i = 0; i < 20000; i++) {
      const c: Rgb = [random(), random(), random()];
      const k = (0.7 + random()) / Math.max(c[0], c[1], c[2]);
      const lin = [0.842479062253094 * c[0] + 0.0784335999999992 * c[1] + 0.0792237451477643 * c[2], 0.0423282422610123 * c[0] + 0.878468636469772 * c[1] + 0.0791661274605434 * c[2], 0.0423756549057051 * c[0] + 0.0784336 * c[1] + 0.879142973793104 * c[2]];
      if (Math.max(...lin) * k <= 0.7) continue;
      tried++;
      expect(Math.max(...displayLinear(scaled(c, k), 3).map(code))).toBeGreaterThan(216.9);
    }
    expect(tried).toBeGreaterThan(5000);
  });

  it('the shader: look 3\'s text with the shoulder\'s block after it, over the knee only; both shaders of the pass carry it', () => {
    const three = tonemapWgsl(3);
    for (const look of LOOKS) {
      const text = tonemapWgsl(look);
      const s = HUE_SHOULDERS[look];
      const start = text.indexOf('  if (camM > 0.700000000) {');
      expect(start).toBeGreaterThan(0);
      const end = text.indexOf('\n  }\n', start) + '\n  }\n'.length;
      expect(text.slice(0, start) + text.slice(end)).toBe(three);
      const block = text.slice(start, end);
      expect(block).toContain(`pow(1.0 + (camM - 0.700000000) * ${(CAMERA_GAIN / (s.power * (1 - cameraGrey(0.7)))).toFixed(9)}, ${(-s.power).toFixed(9)})`);
      expect(block).toContain('camLook2(lin * (0.700000000 / camM))');
      const curve = (t: string): string => t.slice(t.indexOf('fn agx('), t.indexOf('fn displayTransform'));
      expect(curve(tonemapBaseWgsl(look))).toBe(curve(text));
    }
  });
});
