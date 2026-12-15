/**
 * THE SHOULDER'S SECOND FORM (round picture-stability 6, item 1; the lead's law of 2026-12-15), look 7, on a measurement
 * page only: look 3 to the bit under the knee (0.7 pre-exposed on the brightest inset channel); above it (a) the knee's
 * colour scaled, all three channels by one factor, by the grey's shoulder put on its brightest display channel - hue and
 * saturation held, never out of the display's gamut; (b) the path to white from 1 pre-exposed, by the stops over it;
 * (c) along OKLab's hue. On the CPU twin of the shader and the shader texts.
 */
import { describe, expect, it } from 'vitest';
import { agxDisplayLinear, CAMERA_GAIN, cameraGrey, DEFAULT_LOOK, displayLinear, HUE_SHOULDER, hueShoulderGrey, SECOND_FORM, secondShoulder, srgbEncode, toOklab, fromOklab, tonemapBaseWgsl, tonemapWgsl } from '@/render/core/post/tonemap';

type Rgb = [number, number, number];
const code = (x: number): number => 255 * srgbEncode(Math.min(Math.max(x, 0), 1));
const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const INSET: Rgb[] = [
  [0.842479062253094, 0.0784335999999992, 0.0792237451477643],
  [0.0423282422610123, 0.878468636469772, 0.0791661274605434],
  [0.0423756549057051, 0.0784336, 0.879142973793104],
];
const insetMax = (c: Rgb): number => Math.max(...INSET.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]));
/** The colour scaled so that its brightest inset channel (the curve's variable) is `k` pre-exposed. */
const atM = (c: Rgb, k: number): Rgb => {
  const m = insetMax(c);
  return [(c[0] * k) / m, (c[1] * k) / m, (c[2] * k) / m];
};
const lch = (d: Rgb): { L: number; C: number; h: number } => {
  const o = toOklab(d);
  return { L: o[0], C: Math.hypot(o[1], o[2]), h: ((Math.atan2(o[2], o[1]) * 180) / Math.PI + 360) % 360 };
};
const hueDistance = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
/** The scene's own colours (round 4's: the sheath, the plume, a sky) and the sunset splashdown's, fitted to round 5's pixels. */
const COLOURS: Record<string, Rgb> = {
  red: [1, 0, 0],
  green: [0, 1, 0],
  blue: [0, 0, 1],
  'plasma orange': [1.0, 0.42, 0.14],
  'plasma pink': [1.0, 0.5, 0.62],
  'plasma violet': [0.86, 0.82, 1.0],
  'plume shear': [1, 0.45, 0.12],
  'plume afterburn': [1, 0.6, 0.26],
  'plume core': [0.5, 0.56, 1],
  'sky blue': [0.3, 0.5, 1.0],
  'sunset sky': [1.0, 0.55, 0.25],
  'canopy orange': [1.765, 0.3, 0.035],
  'canopy yellow': [2.056, 0.905, 0.226],
  'sunset cloud': [1.414, 0.806, 0.396],
};
const randomColours = (n: number, seed0: number): Rgb[] => {
  let seed = seed0;
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return Array.from({ length: n }, () => [random(), random(), random()] as Rgb).filter((c) => Math.max(...c) > 0.02);
};
const s = SECOND_FORM;

describe('the shoulder\'s second form (look 7): look 3 under the knee, hue and saturation held under the display\'s white, the path to white in OKLab', () => {
  it('is look 7 behind the measurement handle; the game\'s look stays 4; its knee and power are look 4\'s, its path to white from 1 over five stops', () => {
    expect(DEFAULT_LOOK).toBe(4);
    expect(SECOND_FORM).toEqual({ knee: 0.7, power: 0.4, whiteFrom: 1, whiteStops: 5, fitSteps: 12 });
    expect(s.knee).toBe(HUE_SHOULDER.knee);
    expect(s.power).toBe(HUE_SHOULDER.power);
  });

  it('under the knee every colour is look 3\'s exactly', () => {
    for (const c of randomColours(5000, 4242)) {
      const k = (0.7 * Math.random()) / insetMax(c);
      const x: Rgb = [c[0] * k, c[1] * k, c[2] * k];
      expect(displayLinear(x, 7)).toEqual(displayLinear(x, 3));
    }
  });

  it('every grey is look 4\'s: 1, 2, 4, 8 and 16 pre-exposed at 233, 242, 246, 248 and 250 of 255; the white card of the incident bound (0.93) where it stands', () => {
    for (let e = -10; e <= 20; e += 0.05) {
      const x = 0.7 * 2 ** e;
      const seven = displayLinear([x, x, x], 7);
      const four = displayLinear([x, x, x], 4);
      // (Within 0.05 of a level - measured 0.042 at most, from 2^-10 to 2^20 times the knee: AgX's outset holds a grey to
      // 2e-4 per channel, and look 4 lifts before it while the second form scales after it.)
      for (let i = 0; i < 3; i++) expect(Math.abs(code(seven[i]!) - code(four[i]!)), `grey ${x}`).toBeLessThan(0.05);
    }
    expect([1, 2, 4, 8, 16].map((x) => Math.round(code(displayLinear([x, x, x], 7)[1])))).toEqual([233, 242, 246, 248, 250]);
    expect(Math.abs(code(displayLinear([0.93, 0.93, 0.93], 7)[1]) - code(displayLinear([0.93, 0.93, 0.93], 4)[1]))).toBeLessThan(0.001);
    expect(Math.round(code(displayLinear([0.93, 0.93, 0.93], 7)[1]))).toBe(231);
  });

  it('(a) from the knee to 1 pre-exposed the display\'s channels keep the knee colour\'s proportions (one factor on all three) and stay in the gamut', () => {
    for (const c of [...Object.values(COLOURS), ...randomColours(2000, 77)]) {
      const knee = agxDisplayLinear(atM(c, s.knee), 7);
      for (let k = 0.71; k <= 1; k += 0.01) {
        const d = agxDisplayLinear(atM(c, k), 7);
        const i = knee.indexOf(Math.max(...knee));
        const factor = d[i]! / knee[i]!;
        expect(factor).toBeGreaterThanOrEqual(1);
        for (let j = 0; j < 3; j++) expect(Math.abs(d[j]! - knee[j]! * factor)).toBeLessThan(1e-12);
        expect(Math.max(...d)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('(b) saturation (OKLab chroma over lightness) is the knee\'s up to 1 pre-exposed, then falls, smoothly; at five stops over the colour is the white', () => {
    for (const [name, c] of Object.entries(COLOURS)) {
      const at = (k: number): number => {
        const o = lch(agxDisplayLinear(atM(c, k), 7));
        return o.C / o.L;
      };
      const knee = at(s.knee);
      for (let k = 0.71; k <= 1; k += 0.01) expect(Math.abs(at(k) - knee), `${name} at ${k.toFixed(2)}`).toBeLessThan(1e-9);
      let last = at(1);
      for (let e = 0.02; e <= 6; e += 0.02) {
        const v = at(2 ** e);
        expect(v, `${name}, ${e.toFixed(2)} stops over 1`).toBeLessThanOrEqual(last + 1e-9);
        last = v;
      }
      // (Just over 1 the saturation has hardly moved: no step at 1.)
      expect(at(2 ** 0.05) / knee, name).toBeGreaterThan(0.995);
      expect(at(32), name).toBeLessThan(1e-6);
    }
  });

  it('(c) the hue: from the knee to white the OKLab hue of the knee\'s colour, within half a degree, for the scene\'s colours, the primaries and 2,000 more', () => {
    for (const c of [...Object.values(COLOURS), ...randomColours(2000, 5)]) {
      const h0 = lch(agxDisplayLinear(atM(c, s.knee), 7));
      if (h0.C < 0.01) continue;
      for (let e = 0; e <= 6; e += 0.05) {
        const o = lch(agxDisplayLinear(atM(c, s.knee * 2 ** e), 7));
        if (o.C < 0.005) continue;
        expect(hueDistance(o.h, h0.h), `colour ${c.map((x) => x.toFixed(3))}, ${e.toFixed(2)} stops over the knee`).toBeLessThan(0.5);
      }
    }
  });

  it('(d) monotone: along every ray the luminance never falls and no channel falls by more than 0.001; C1 at the knee for a grey and at 1 for every colour', () => {
    for (const c of [...Object.values(COLOURS), ...randomColours(2000, 11)]) {
      let last: Rgb | null = null;
      for (let e = -1; e <= 7; e += 0.01) {
        const d = agxDisplayLinear(atM(c, s.knee * 2 ** e), 7);
        if (last) {
          expect(luma(d)).toBeGreaterThanOrEqual(luma(last) - 1e-12);
          for (let j = 0; j < 3; j++) expect(d[j]!).toBeGreaterThan(last[j]! - 1e-3);
        }
        last = d;
      }
      // At 1 the path to white begins with no slope: the luminance's slope is the same on both sides (a step of 1e-4 in
      // the scene; the OKLab round trip's 1e-8 is 1e-4 of slope there, a kink of the mix's weight would be 0.1 and more).
      const h = 1e-4;
      const y = (k: number): number => luma(agxDisplayLinear(atM(c, k), 7));
      const below = (y(1) - y(1 - h)) / h;
      const above = (y(1 + h) - y(1)) / h;
      expect(Math.abs(above - below), `colour ${c.map((x) => x.toFixed(3))}`).toBeLessThan(1e-3);
    }
    // A grey at the knee: the same slope on both sides (look 2's line's, near CAMERA_GAIN through AgX's look and outset).
    const g = (x: number): number => displayLinear([x, x, x], 7)[1];
    const under = (g(0.7) - g(0.7 - 1e-6)) / 1e-6;
    expect(Math.abs((g(0.7 + 1e-6) - g(0.7)) / 1e-6 - under)).toBeLessThan(1e-4);
    expect(Math.abs(under - CAMERA_GAIN)).toBeLessThan(0.01);
  });

  it('the colour\'s own shoulder: the grey\'s form from the brightest display channel at the knee, 1 only at infinity; for a grey it is the grey\'s shoulder', () => {
    const dk = cameraGrey(s.knee);
    for (let e = 0; e <= 12; e += 0.1) {
      const m = s.knee * 2 ** e;
      expect(Math.abs(secondShoulder(dk, (dk * m) / s.knee, s.power) - hueShoulderGrey(m, HUE_SHOULDER))).toBeLessThan(1e-12);
      for (const x0 of [0.7, 0.85, 0.95, 0.999]) expect(secondShoulder(x0, (x0 * m) / s.knee, s.power)).toBeLessThan(1);
    }
    expect(secondShoulder(1, 3, s.power)).toBe(1);
    // OKLab there and back (the published constants are good to 1e-7 or so).
    for (const c of randomColours(200, 3)) fromOklab(toOklab(c)).forEach((x, i) => expect(Math.abs(x - c[i]!)).toBeLessThan(1e-6));
  });

  it('the shader: look 3\'s text with the second form\'s helpers before agx() and its block over the knee only; both shaders of the pass carry it', () => {
    const three = tonemapWgsl(3);
    const text = tonemapWgsl(7);
    const start = text.indexOf('  if (camM > 0.700000000) {');
    expect(start).toBeGreaterThan(0);
    const end = text.indexOf('\n  }\n', start) + '\n  }\n'.length;
    expect(text.slice(start, end)).toContain('return secondForm(lin, camM);');
    const helpersFrom = text.indexOf('/// AgX\'s punchy look and outset');
    const helpersTo = text.indexOf('/// AgX (Troy Sobotka');
    expect(helpersFrom).toBeGreaterThan(0);
    expect(helpersTo).toBeGreaterThan(helpersFrom);
    expect(text.slice(0, helpersFrom) + text.slice(helpersTo, start) + text.slice(end)).toBe(three);
    const helpers = text.slice(helpersFrom, helpersTo);
    expect(helpers).toContain('let k = agxTail(camLook2(lin * (0.700000000 / m)));');
    expect(helpers).toContain(`pow(1.0 + (m - 0.700000000) * ${(CAMERA_GAIN / (s.power * (1 - cameraGrey(0.7)))).toFixed(9)}, -0.400000000)`);
    expect(helpers).toContain('for (var i = 0; i < 12; i++)');
    const curve = (t: string): string => t.slice(t.indexOf('fn agxTail('), t.indexOf('fn displayTransform'));
    expect(curve(tonemapBaseWgsl(7))).toBe(curve(text));
    // The game's look's text does not change with the second form beside it.
    expect(tonemapWgsl(4)).not.toContain('secondForm');
  });
});
