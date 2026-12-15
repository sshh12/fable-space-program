/**
 * THE PER-CHANNEL SHOULDER WITH THE HUE PUT BACK (round picture-stability 6, item 1, the lead's design after look 7): look 8
 * (hueKeep 1) and look 9 (hueKeep 0.5), on a measurement page only. Look 3 to the bit while no inset channel is over the
 * knee; above it look 4's grey shoulder on each channel (lightness and saturation), and the OKLab hue of the scene's colour
 * as the display shows it at the knee put back, chroma alone taken where that leaves the gamut. On the CPU twin and the
 * shader texts.
 */
import { describe, expect, it } from 'vitest';
import { agxDisplayLinear, DEFAULT_LOOK, displayLinear, HUE_KEEP, HUE_KEEP_HALF, HUE_SHOULDER, srgbEncode, toOklab, tonemapBaseWgsl, tonemapWgsl } from '@/render/core/post/tonemap';

type Rgb = [number, number, number];
const code = (x: number): number => 255 * srgbEncode(Math.min(Math.max(x, 0), 1));
const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const INSET: Rgb[] = [
  [0.842479062253094, 0.0784335999999992, 0.0792237451477643],
  [0.0423282422610123, 0.878468636469772, 0.0791661274605434],
  [0.0423756549057051, 0.0784336, 0.879142973793104],
];
const insetMax = (c: Rgb): number => Math.max(...INSET.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]));
const atM = (c: Rgb, k: number): Rgb => {
  const m = insetMax(c);
  return [(c[0] * k) / m, (c[1] * k) / m, (c[2] * k) / m];
};
const lch = (d: Rgb): { L: number; C: number; h: number } => {
  const o = toOklab(d);
  return { L: o[0], C: Math.hypot(o[1], o[2]), h: ((Math.atan2(o[2], o[1]) * 180) / Math.PI + 360) % 360 };
};
const hueDistance = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
const COLOURS: Rgb[] = [
  [1, 0, 0], [0, 1, 0], [0, 0, 1], [1.0, 0.42, 0.14], [1.0, 0.5, 0.62], [0.86, 0.82, 1.0], [1, 0.45, 0.12], [1, 0.6, 0.26],
  [0.5, 0.56, 1], [0.3, 0.5, 1.0], [1.0, 0.55, 0.25], [1.765, 0.3, 0.035], [2.056, 0.905, 0.226], [1.414, 0.806, 0.396],
];
const randomColours = (n: number, seed0: number): Rgb[] => {
  let seed = seed0;
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return Array.from({ length: n }, () => [random(), random(), random()] as Rgb).filter((c) => Math.max(...c) > 0.02);
};

describe('the per-channel shoulder with the hue put back (looks 8 and 9)', () => {
  it('is behind the measurement handle (the game\'s look stays 4); knee and power are look 4\'s; look 9 is look 8 at hueKeep 0.5', () => {
    expect(DEFAULT_LOOK).toBe(4);
    expect(HUE_KEEP).toEqual({ knee: 0.7, power: 0.4, hueKeep: 1, fitSteps: 12 });
    expect(HUE_KEEP_HALF).toEqual({ ...HUE_KEEP, hueKeep: 0.5 });
    expect([HUE_KEEP.knee, HUE_KEEP.power]).toEqual([HUE_SHOULDER.knee, HUE_SHOULDER.power]);
  });

  it('while no inset channel is over the knee every colour is look 3\'s exactly', () => {
    for (const c of randomColours(4000, 4242)) {
      const k = (0.7 * Math.random()) / insetMax(c);
      const x: Rgb = [c[0] * k, c[1] * k, c[2] * k];
      for (const look of [8, 9] as const) expect(displayLinear(x, look)).toEqual(displayLinear(x, 3));
    }
  });

  it('every grey is look 4\'s (the white card of the incident bound where it stands)', () => {
    for (let e = -10; e <= 20; e += 0.05) {
      const x = 0.7 * 2 ** e;
      const four = displayLinear([x, x, x], 4);
      for (const look of [8, 9] as const) displayLinear([x, x, x], look).forEach((v, i) => expect(Math.abs(code(v) - code(four[i]!)), `grey ${x}`).toBeLessThan(0.05));
    }
    expect(Math.round(code(displayLinear([0.93, 0.93, 0.93], 8)[1]))).toBe(231);
  });

  it('look 8: the OKLab hue of the scene\'s colour as shown at the knee, from the knee to white, within half a degree (the scene\'s colours and 2,000 more)', () => {
    for (const c of [...COLOURS, ...randomColours(2000, 5)]) {
      const h0 = lch(agxDisplayLinear(atM(c, 0.7), 8));
      if (h0.C < 0.01) continue;
      for (let e = 0; e <= 7; e += 0.05) {
        const o = lch(agxDisplayLinear(atM(c, 0.7 * 2 ** e), 8));
        if (o.C < 0.005) continue;
        expect(hueDistance(o.h, h0.h), `colour ${c.map((x) => x.toFixed(3))}, ${e.toFixed(2)} stops over the knee`).toBeLessThan(0.5);
      }
    }
  });

  it('the lightness and saturation are the per-channel shoulder\'s: OKLab L as without the hue put back; saturation given up as the room runs out (the sunset cloud keeps a gradation)', () => {
    // (Look 8's L is the per-channel result's wherever the gamut did not take chroma; compared with hueKeep 0 via look 9's half.)
    for (const c of COLOURS) {
      for (let e = 0; e <= 6; e += 0.25) {
        const eight = lch(agxDisplayLinear(atM(c, 0.7 * 2 ** e), 8));
        const nine = lch(agxDisplayLinear(atM(c, 0.7 * 2 ** e), 9));
        // (Within 1e-4: the final clamp takes what the gamut's slack let over, 1e-4 of a channel.)
        expect(Math.abs(eight.L - nine.L)).toBeLessThan(1e-4);
      }
    }
    // The sunset cloud of the splashdown from the knee to four stops over it: the display's brightest level rises by more
    // than 10 levels under look 8 (look 7 held it within 13 of white with its saturation).
    const cloud: Rgb = [1.414, 0.806, 0.396];
    const top = (k: number, look: 7 | 8): number => Math.max(...agxDisplayLinear(atM(cloud, k), look).map(code));
    const lumaLevel = (k: number, look: 7 | 8): number => code(luma(agxDisplayLinear(atM(cloud, k), look)));
    expect(lumaLevel(2.8, 8) - lumaLevel(0.7, 8)).toBeGreaterThan(lumaLevel(2.8, 7) - lumaLevel(0.7, 7) + 10);
    expect(top(2.8, 8)).toBeLessThanOrEqual(255);
  });

  it('monotone along every ray (OKLab lightness never falls; luminance within 2e-3); C1 at the knee (the one-sided slopes of the luminance agree)', () => {
    for (const c of [...COLOURS, ...randomColours(1500, 11)]) {
      for (const look of [8, 9] as const) {
        let lastL = -1;
        let lastY = -1;
        for (let e = -1; e <= 7; e += 0.02) {
          const d = agxDisplayLinear(atM(c, 0.7 * 2 ** e), look);
          const L = toOklab(d)[0];
          expect(L).toBeGreaterThanOrEqual(lastL - 1e-6);
          expect(luma(d)).toBeGreaterThanOrEqual(lastY - 2e-3);
          lastL = L;
          lastY = luma(d);
        }
        // C1 on what the look keeps, the OKLab lightness (the hue turned back at that lightness moves the luminance a
        // little: pure sRGB blue's slope steps by 6 %, the scene's colours by under 1 %).
        // A colour on the gamut's edge at the knee (the canopy's orange: red at 255) is fitted to within the gamut's slack
        // and clamped: its lightness jitters by 1e-5 (0.003 of a level) - the floor of this measure, 2 x 2e-5 / h.
        const y = (k: number): number => toOklab(agxDisplayLinear(atM(c, k), look))[0];
        const h = 1e-3;
        const below = (y(0.7) - y(0.7 - h)) / h;
        const above = (y(0.7 + h) - y(0.7)) / h;
        expect(Math.abs(above - below), `colour ${c.map((x) => x.toFixed(3))}, look ${look}`).toBeLessThan(0.01 * Math.max(below, 0.05) + (2 * 2e-5) / h);
      }
    }
  });

  it('the shader: look 3\'s text with the helpers before agx() and the block over the knee; hueKeep 1 and 0.5; both shaders carry it', () => {
    const three = tonemapWgsl(3);
    for (const [look, keep] of [[8, '1.000000000'], [9, '0.500000000']] as const) {
      const text = tonemapWgsl(look);
      const start = text.indexOf('  if (camM > 0.700000000) {');
      const end = text.indexOf('\n  }\n', start) + '\n  }\n'.length;
      expect(text.slice(start, end)).toContain('return hueKeepForm(lin, camM);');
      const from = text.indexOf('/// AgX\'s punchy look and outset');
      const to = text.indexOf('/// AgX (Troy Sobotka');
      expect(text.slice(0, from) + text.slice(to, start) + text.slice(end)).toBe(three);
      expect(text.slice(from, to)).toContain(`let h = hp + d * ${keep};`);
      const curve = (t: string): string => t.slice(t.indexOf('fn agxTail('), t.indexOf('fn displayTransform'));
      expect(curve(tonemapBaseWgsl(look))).toBe(curve(text));
    }
  });
});
