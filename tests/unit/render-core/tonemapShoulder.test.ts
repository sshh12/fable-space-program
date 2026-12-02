/**
 * The candidates "look 2 with a long shoulder" (looks 3 and 4 of the display curve's switch; the lead's order of
 * 2026-12-01; behind the switch, not the default): the criteria of the order on the CPU twin of the shader
 * (`displayLinear`), and the shader texts.
 *   (i)   at and under the knee the picture is look 2's (the same numbers);
 *   (ii)  above it a grey rises monotonically and is white only at four stops over sunlit white (16);
 *   (iii) a colour keeps its hue on the way to white, and no channel is clipped before the others;
 *   (iv)  the meter is look 2's (renderer.ts hands the meter look 2 for both: not tested here).
 */
import { describe, expect, it } from 'vitest';
import { agxDisplayLinear, CAMERA_WHITE, displayLinear, LONG_SHOULDER, longShoulderGrey, srgbEncode, tonemapBaseWgsl, tonemapWgsl, type Look } from '@/render/core/post/tonemap';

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
const CANDIDATES: Look[] = [3, 4];

describe('the candidates with a long shoulder (looks 3 and 4): look 2 up to the knee', () => {
  it('look 3 has its knee at sunlit white (1.0 pre-exposed), look 4 where look 2\'s own shoulder begins; both are white at 16', () => {
    expect(LONG_SHOULDER[3]).toEqual({ knee: 1, white: 16, power: 2, desaturate: 1.5 });
    expect(LONG_SHOULDER[4]!.knee).toBeCloseTo(0.757, 3);
    expect(LONG_SHOULDER[4]!.white).toBe(16);
    expect(LONG_SHOULDER[1]).toBeUndefined();
    expect(LONG_SHOULDER[2]).toBeUndefined();
  });

  it('(i) at and under the knee every colour has look 2\'s numbers exactly', () => {
    let seed = 12345;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 5000; i++) {
      const c: Rgb = [random(), random(), random()];
      // (The inset primaries' brightest channel is under the colour's own brightest: rows sum to 1.)
      expect(displayLinear(scaled(c, 0.99), 3)).toEqual(displayLinear(scaled(c, 0.99), 2));
      expect(displayLinear(scaled(c, 0.75), 4)).toEqual(displayLinear(scaled(c, 0.75), 2));
    }
    for (const x of [0.001, 0.02, 0.18, 0.5, 0.75, 0.93, 0.99]) expect(grey(x, 3)).toBe(grey(x, 2));
    // (A grey of exactly 1.0 stands a hair over the knee on the inset primaries: 0.006 of a level.)
    expect(Math.abs(grey(1, 3) - grey(1, 2))).toBeLessThan(0.01);
    for (const x of [0.001, 0.02, 0.18, 0.5, 0.75]) expect(grey(x, 4)).toBe(grey(x, 2));
    // Sunlit white paper at sunny 16 (0.93): 241 with looks 2 and 3, 229 with look 4 (193 with look 1).
    expect(grey(0.93, 2)).toBeCloseTo(240.9, 1);
    expect(grey(0.93, 3)).toBeCloseTo(240.9, 1);
    expect(grey(0.93, 4)).toBeCloseTo(228.9, 1);
    expect(grey(0.93, 1)).toBeCloseTo(193.4, 1);
  });

  it('no step at the knee: a colour just over it is the colour just under it', () => {
    for (const look of CANDIDATES) {
      const knee = LONG_SHOULDER[look]!.knee;
      for (const c of [ORANGE, BLUE, YELLOW, [1, 0.1, 0.1] as Rgb, [1, 1, 1] as Rgb]) {
        // The colour scaled so that the brightest channel on the inset primaries stands at the knee.
        let lo = 0;
        let hi = 4;
        // (Bisect the scale at which the candidate leaves look 2.)
        for (let k = 0; k < 60; k++) {
          const mid = 0.5 * (lo + hi);
          const same = displayLinear(scaled(c, mid), look).every((x, i) => x === displayLinear(scaled(c, mid), 2)[i]);
          if (same) lo = mid;
          else hi = mid;
        }
        expect(lo).toBeGreaterThan(0.9 * knee);
        const under = displayLinear(scaled(c, lo), look).map(code);
        const over = displayLinear(scaled(c, lo * 1.0005), look).map(code);
        for (let i = 0; i < 3; i++) expect(Math.abs(over[i]! - under[i]!), `look ${look}, ${c.join(',')}`).toBeLessThan(0.1);
      }
    }
  });
});

describe('the candidates with a long shoulder: (ii) a grey rises to white only at four stops over sunlit white', () => {
  it('greys of 255: look 2 is white from 1.9; look 3 has ten levels for the four stops, look 4 twenty-five', () => {
    const at = (look: Look): number[] => [1, 1.3, 2, 4, 8, 12, 16].map((x) => Math.round(10 * grey(x, look)) / 10);
    expect(at(2)).toEqual([244.9, 253, 255, 255, 255, 255, 255]);
    expect(at(3)).toEqual([244.9, 246.8, 249.4, 252.5, 254.4, 254.9, 255]);
    expect(at(4)).toEqual([230.3, 235, 241.5, 249.1, 253.5, 254.8, 255]);
    expect(CAMERA_WHITE).toBe(2.33);
  });

  it('monotone from the knee to white, never a step over a level per hundredth of a stop, white at 16 and not before', () => {
    for (const look of CANDIDATES) {
      const s = LONG_SHOULDER[look]!;
      let last = grey(s.knee * 0.5, look);
      for (let e = Math.log2(s.knee) - 1; e <= 4.2; e += 0.01) {
        const g = grey(2 ** e, look);
        expect(g, `look ${look} at ${2 ** e}`).toBeGreaterThanOrEqual(last - 1e-9);
        expect(g - last, `look ${look} at ${2 ** e}`).toBeLessThan(1);
        last = g;
      }
      expect(grey(15, look)).toBeLessThan(255);
      expect(grey(16, look)).toBeCloseTo(255, 6);
      expect(grey(40, look)).toBeCloseTo(255, 6);
      // The grey of the curve is the curve's own function.
      expect(displayLinear([3, 3, 3], look)[1]).toBeCloseTo(longShoulderGrey(3 * 0.99986, s), 3);
    }
  });
});

describe('the candidates with a long shoulder: (iii) the hue is held on the way to white', () => {
  it('a sunset orange, a sky blue and a plume yellow keep their hue from the knee to white; look 2 turns them', () => {
    for (const [c, name] of [[ORANGE, 'orange'], [BLUE, 'blue'], [YELLOW, 'yellow']] as [Rgb, string][]) {
      // Look 2: by twice the knee's brightness the hue has moved by 14 to 33 degrees (orange to yellow, blue to cyan).
      expect(Math.abs(hue(agxDisplayLinear(scaled(c, 2), 2)) - hue(agxDisplayLinear(scaled(c, 0.5), 2))), name).toBeGreaterThan(14);
      for (const look of CANDIDATES) {
        const at = hue(agxDisplayLinear(scaled(c, 1), look));
        for (const k of [1.25, 1.5, 2, 3, 4, 6, 8, 12]) expect(Math.abs(hue(agxDisplayLinear(scaled(c, k), look)) - at), `${name}, look ${look}, x${k}`).toBeLessThan(6);
      }
    }
  });

  it('no channel is clipped before the others: from one stop over the knee to white no channel stands at 255, and at 16 the colour is white', () => {
    for (const look of CANDIDATES) {
      for (const c of [ORANGE, BLUE, YELLOW, [1, 0.1, 0.1] as Rgb]) {
        for (const k of [2.2, 3, 4, 6, 8, 12]) {
          const d = agxDisplayLinear(scaled(c, k), look).map(code);
          expect(Math.max(...d), `look ${look}, ${c.join(',')} x${k}`).toBeLessThan(254.95);
          // Look 2 has the brightest channel at 255 there.
          expect(Math.max(...agxDisplayLinear(scaled(c, k), 2).map(code))).toBeCloseTo(255, 6);
        }
        const white = agxDisplayLinear(scaled(c, 20), look).map(code);
        for (const x of white) expect(x).toBeGreaterThan(254.9);
      }
    }
  });

  it('along a colour\'s ray the picture gets brighter all the way (its luminance never falls), in steps under a level', () => {
    for (const look of CANDIDATES) {
      for (const c of [ORANGE, BLUE, YELLOW, [1, 0.1, 0.1] as Rgb]) {
        let last = -1;
        let lastCodes = [0, 0, 0];
        for (let e = -3; e <= 4.4; e += 0.01) {
          const d = agxDisplayLinear(scaled(c, 2 ** e), look);
          const y = luma(d);
          expect(y, `look ${look}, ${c.join(',')} at x${2 ** e}`).toBeGreaterThanOrEqual(last - 1e-9);
          const codes = d.map(code);
          if (last >= 0) for (let i = 0; i < 3; i++) expect(Math.abs(codes[i]! - lastCodes[i]!)).toBeLessThan(1.6);
          last = y;
          lastCodes = codes;
        }
      }
    }
  });
});

describe('the candidates with a long shoulder: the shader', () => {
  it('is look 2\'s text with the colour taken at the knee, lifted after look 2\'s lines, and bounded after the outset', () => {
    const two = tonemapWgsl(2);
    for (const look of CANDIDATES) {
      const text = tonemapWgsl(look);
      expect(text).not.toBe(two);
      // Look 2's own lines are in it unchanged (the curve, the mix): a pixel under the knee runs them on the same numbers.
      for (const line of two.split('\n').filter((l) => /let cam(U|Grey|Mix) =|v = mix\(v, pow\(max\(camGrey/.test(l))) expect(text).toContain(line);
      expect(text).toContain(`let lin = camIn * (${LONG_SHOULDER[look]!.knee.toFixed(9)} / max(camM, ${LONG_SHOULDER[look]!.knee.toFixed(9)}));`);
      expect(text).toContain('if (camHue > 0.0) {');
      // Outside agx() nothing differs, and the pass without the scrim has the same curve.
      expect(text.split('fn displayTransform')[1]).toBe(two.split('fn displayTransform')[1]);
      const curve = (t: string): string => t.slice(t.indexOf('fn agx('), t.indexOf('fn displayTransform'));
      expect(curve(tonemapBaseWgsl(look))).toBe(curve(text));
    }
    expect(tonemapWgsl(3)).not.toBe(tonemapWgsl(4));
  });
});

describe('the long shoulder PER CHANNEL (looks 5 and 6; the lead\'s decision of 2026-12-01 on looks 3 and 4)', () => {
  const PER: Look[] = [5, 6];

  it('look 5 is the shoulder per channel, look 6 the same with four tenths of the hue held; both have the knee at sunlit white and are white at 16', () => {
    expect(LONG_SHOULDER[5]).toEqual({ knee: 1, white: 16, power: 2, desaturate: 1.5, perChannel: true, hue: 0 });
    expect(LONG_SHOULDER[6]).toEqual({ knee: 1, white: 16, power: 2, desaturate: 1.5, perChannel: true, hue: 0.4 });
  });

  it('at and under sunlit white every colour has look 2\'s numbers exactly, and a grey has look 3\'s curve above it', () => {
    let seed = 777;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 5000; i++) {
      const c = scaled([random(), random(), random()], 0.99);
      for (const look of PER) expect(displayLinear(c, look)).toEqual(displayLinear(c, 2));
    }
    for (const look of PER) {
      // (Within a hundredth of a level: a grey is not exactly neutral on the inset primaries.)
      for (const x of [1.3, 2, 4, 8, 12, 16, 30]) expect(Math.abs(grey(x, look) - grey(x, 3))).toBeLessThan(0.02);
      let last = 0;
      for (let e = -3; e <= 4.2; e += 0.01) {
        const g = grey(2 ** e, look);
        expect(g).toBeGreaterThanOrEqual(last - 1e-9);
        last = g;
      }
      expect(grey(15, look)).toBeLessThan(255);
    }
  });

  it('look 5: a bright saturated light goes to white as it gets brighter (a white core inside an orange edge), where look 3 kept it orange', () => {
    // The orange at the knee, at four times and at sixteen times: its blue channel of 255.
    const blue = (k: number, look: Look): number => code(agxDisplayLinear(scaled(ORANGE, k), look)[2]);
    expect(blue(1, 5)).toBeCloseTo(blue(1, 2), 6);
    expect(blue(4, 5)).toBeGreaterThan(243);
    expect(blue(4, 3)).toBeLessThan(205);
    expect(blue(16, 5)).toBeGreaterThan(252);
    // Its hue moves on the way (orange to yellow-white), as with look 2; no channel falls by more than four levels
    // (the red one, which look 2's saturation clips at the knee, comes down to its own curve: 255 -> 252).
    expect(Math.abs(hue(agxDisplayLinear(scaled(ORANGE, 2), 5)) - hue(agxDisplayLinear(scaled(ORANGE, 1), 5)))).toBeGreaterThan(20);
    for (const c of [ORANGE, BLUE, YELLOW]) {
      const top = [0, 0, 0];
      let lastY = -1;
      for (let e = -3; e <= 4.4; e += 0.01) {
        const d = agxDisplayLinear(scaled(c, 2 ** e), 5);
        const codes = d.map(code);
        for (let i = 0; i < 3; i++) {
          expect(codes[i]!).toBeGreaterThan(top[i]! - 4);
          top[i] = Math.max(top[i]!, codes[i]!);
        }
        expect(luma(d)).toBeGreaterThanOrEqual(lastY - 1e-9);
        lastY = luma(d);
      }
    }
  });

  it('look 6 stands between: warmer than look 5 and whiter than look 3 above the knee, on the knee\'s hue within 10 degrees, brighter all the way', () => {
    const at = (k: number, look: Look): number[] => agxDisplayLinear(scaled(ORANGE, k), look).map(code);
    expect(at(3, 6)[2]!).toBeLessThan(at(3, 5)[2]! - 15);
    expect(at(3, 6)[2]!).toBeGreaterThan(at(3, 3)[2]! + 10);
    for (const k of [3, 4, 8]) expect(Math.abs(hue(agxDisplayLinear(scaled(ORANGE, k), 6)) - hue(agxDisplayLinear(scaled(ORANGE, 1), 6)))).toBeLessThan(10);
    for (const c of [ORANGE, BLUE, YELLOW, [1, 0.1, 0.1] as Rgb]) {
      let lastY = -1;
      for (let e = -3; e <= 4.4; e += 0.01) {
        const y = luma(agxDisplayLinear(scaled(c, 2 ** e), 6));
        expect(y).toBeGreaterThanOrEqual(lastY - 1e-9);
        lastY = y;
      }
      for (const x of agxDisplayLinear(scaled(c, 40), 6).map(code)) expect(x).toBeGreaterThan(253);
    }
  });

  it('the shader: look 2\'s lines with each channel\'s curve extended; look 6 adds the held share; nothing else differs', () => {
    const two = tonemapWgsl(2);
    for (const look of PER) {
      const text = tonemapWgsl(look);
      expect(text).toContain('let camGrey2 = select(');
      expect(text).toContain('let camGrey = select(');
      expect(text).toContain(two.split('\n').find((l) => l.includes('let camMix ='))!);
      expect(text).toContain(two.split('\n').find((l) => l.includes('v = mix(v, pow(max(camGrey'))!);
      expect(text.split('fn displayTransform')[1]).toBe(two.split('fn displayTransform')[1]);
      const curve = (t: string): string => t.slice(t.indexOf('fn agx('), t.indexOf('fn displayTransform'));
      expect(curve(tonemapBaseWgsl(look))).toBe(curve(text));
    }
    expect(tonemapWgsl(5)).not.toContain('camLook2');
    expect(tonemapWgsl(6)).toContain('fn camLook2(lin: vec3f) -> vec3f {');
    expect(tonemapWgsl(6)).toContain('let camAtKnee = camLook2(lin * (1.000000000 / camM));');
  });
});
