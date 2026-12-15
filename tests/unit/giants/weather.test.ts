/**
 * Round 4, ruling 2 of request planet-render-2: THE DECK CLOSE UP IS WEATHER (src/render/giants/weather.ts). The lines of
 * the ruling that are a function's, not a picture's: the displacement is a FLOW (each octave the curl of a potential:
 * no divergence), it is STRONGEST WHERE THE PLANET SHEARS (from the zonal wind), its octaves are a share of their own
 * scale and fade under the pixel.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FLOW_LAT_STEP_DEG, zonalRates } from '@/render/giants/flow';
import { stretchTable } from '@/render/giants/detail';
import { potentialVolume, samplePotential, shearProfile, tableAt, vortexLookup, vortexSet, weatherDisplacement, WEATHER_CELLS, WEATHER_SIZE, type WeatherParams } from '@/render/giants/weather';

const deck = JSON.parse(readFileSync('data/defs/render/jupiter.deck.json', 'utf8')) as { zonalWind: { latitude: 'planetographic'; latitudeDeg: number[]; eastwardMps: number[] } };
const A = 71492e3;
const C = 66854e3;
const rates = zonalRates(deck.zonalWind, A, C);
const volume = potentialVolume(1);
const rms = (v: number[]): number => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);

describe('the weather potential (one small tiling volume: psi and its gradient)', () => {
  it('is deterministic, tiles, and its stored gradient is the gradient of its stored potential', () => {
    expect(potentialVolume(1)).toEqual(volume);
    expect(potentialVolume(2)).not.toEqual(volume);
    expect(volume.length).toBe(WEATHER_SIZE ** 3 * 4);
    // Tiling: a whole period away (WEATHER_CELLS cells) the same.
    const a = samplePotential(volume, [0.3, 1.7, 2.2]);
    const b = samplePotential(volume, [0.3 + WEATHER_CELLS, 1.7 - WEATHER_CELLS, 2.2 + 2 * WEATHER_CELLS]);
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 9));
    // The gradient against central differences of psi over half a cell: the stored field is one function's.
    const errs: number[] = [];
    const mags: number[] = [];
    for (let i = 0; i < 200; i++) {
      const q: [number, number, number] = [((i * 0.37) % 8) + 0.1, ((i * 0.61) % 8) + 0.2, ((i * 0.13) % 8) + 0.3];
      const h = 0.25;
      const s = samplePotential(volume, q);
      const d = [0, 1, 2].map((c) => {
        const p = [...q] as [number, number, number];
        const m = [...q] as [number, number, number];
        p[c]! += h;
        m[c]! -= h;
        return (samplePotential(volume, p)[0] - samplePotential(volume, m)[0]) / (2 * h);
      });
      // (psi is unit RMS, the gradient's components unit RMS: the gradient per cell is the stored one times their ratio.)
      d.forEach((v, c) => {
        errs.push(v);
        mags.push(s[c + 1]!);
      });
    }
    // Correlation of the stored gradient with the differences of psi: one field.
    const mx = mags.reduce((s, x) => s + x, 0) / mags.length;
    const ex = errs.reduce((s, x) => s + x, 0) / errs.length;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let i = 0; i < mags.length; i++) {
      sxy += (mags[i]! - mx) * (errs[i]! - ex);
      sxx += (mags[i]! - mx) ** 2;
      syy += (errs[i]! - ex) ** 2;
    }
    expect(sxy / Math.sqrt(sxx * syy)).toBeGreaterThan(0.95);
  });
});

describe('the weather is strongest where the planet shears (Jupiter\'s zonal wind)', () => {
  const { amplitude } = shearProfile(rates, FLOW_LAT_STEP_DEG, 0.25);
  const at = (latDeg: number): number => tableAt(amplitude, FLOW_LAT_STEP_DEG, (latDeg * Math.PI) / 180).value;
  it('the flanks of the jets near 1, the middles of the zones near the calm floor', () => {
    // 23.7 N planetographic (150 m/s) against 21 N (30 m/s): planetocentric about 21.5.
    expect(at(21.5)).toBeGreaterThan(0.8);
    // The equatorial zone's middle (80 to 95 m/s within 3 degrees; 130 at 7): calmer by more than half again.
    expect(at(21.5) / at(0)).toBeGreaterThan(1.6);
    expect(Math.min(...amplitude)).toBeGreaterThanOrEqual(0.25);
    expect(Math.max(...amplitude)).toBeCloseTo(1, 9);
  });
});

describe('vortices are things: a sparse seeded set, each a rotation of the lookup that winds the colours into a spiral', () => {
  const data = {
    named: [{ name: 'spot', latDeg: -20, lonDeg: -48, semiAxesKm: [10000, 6000] as [number, number], turns: 0.6 }],
    bands: [
      { latDeg: 36, count: 5, radiusKm: [800, 1500] as [number, number], aspect: 0.7, turns: -0.6, core: 'light' as const },
      { latDeg: -30, count: 3, radiusKm: [1200, 2000] as [number, number], aspect: 0.7, turns: 0.6, core: 'red' as const },
    ],
  };
  const coreLat = (lat: number, core: 'light' | 'red'): number => lat + (core === 'light' ? 0.01 : -0.01);
  it('named where the map holds them, seeded per band, deterministic, never overlapping', () => {
    const v = vortexSet(data, 1, A, coreLat);
    expect(vortexSet(data, 1, A, coreLat)).toEqual(v);
    expect(v[0]!.lat).toBeCloseTo((-20 * Math.PI) / 180, 12);
    expect(v[0]!.coreWeight).toBe(0);
    expect(v.length).toBeGreaterThan(4);
    expect(v.length).toBeLessThanOrEqual(1 + 5 + 3);
    for (const x of v.slice(1)) {
      expect(x.coreWeight).toBe(1);
      expect(Math.abs(x.lat - (x.coreLat - (x.lat > 0 ? 0.01 : -0.01)))).toBeLessThan(1e-12);
    }
  });
  it('outside two semi-axes nothing moves; inside, each ellipse turns rigidly (area kept) and more at the centre', () => {
    const v = vortexSet({ named: data.named, bands: [] }, 1, A, coreLat);
    const c = v[0]!;
    const far = vortexLookup(v, A, c.lat + (2.2 * c.b) / A, c.lon);
    expect(far.lat).toBeCloseTo(c.lat + (2.2 * c.b) / A, 12);
    // A point at r = 0.5 and one at r = 1.5 (in semi-axes): both stay on their ellipse; the inner one turned more.
    const at = (r: number): number => {
      const p = vortexLookup(v, A, c.lat, c.lon + (r * c.a) / (A * Math.cos(c.lat)));
      const u = ((p.lon - c.lon) * A * Math.cos(c.lat)) / c.a;
      const w = ((p.lat - c.lat) * A) / c.b;
      expect(Math.hypot(u, w)).toBeCloseTo(r, 6);
      return Math.atan2(w, u);
    };
    expect(Math.abs(at(0.5))).toBeGreaterThan(Math.abs(at(1.5)));
    expect(Math.abs(at(0.5))).toBeCloseTo(0.6 * 2 * Math.PI * Math.exp(-1.5 * 0.25) - 2 * Math.PI * Math.round((0.6 * Math.exp(-1.5 * 0.25)) ), 6);
  });
});

describe('the displacement is a flow: each octave the curl of a potential, a share of its scale, faded under the pixel', () => {
  const { amplitude } = shearProfile(rates, FLOW_LAT_STEP_DEG, 0.25);
  const params = (largest: number): WeatherParams => ({ radius: A, largest, share: 0.5, relief: 0.04, offset: [0.37, 1.91, 4.2], stretch: stretchTable(rates, FLOW_LAT_STEP_DEG), amplitude, stepDeg: FLOW_LAT_STEP_DEG });
  /** One octave alone (the footprint an eighth of its scale), at (lat, lon). */
  const one = (p: WeatherParams, lat: number, lon: number): [number, number] => {
    const d = weatherDisplacement(volume, p, lat, lon, p.largest / 8);
    expect(d.octaves.length).toBe(1);
    return [d.east, d.north];
  };
  it('no divergence: on the sphere, div D is a small part of curl D (a gradient field of the same potential has them alike)', () => {
    const s = 2.0e6;
    const p = params(s);
    const h = (0.02 * s) / A;
    const divs: number[] = [];
    const curls: number[] = [];
    const gdivs: number[] = [];
    for (let i = 0; i < 60; i++) {
      const lat = ((-50 + ((i * 37) % 100)) * Math.PI) / 180;
      const lon = ((i * 53) % 360) * (Math.PI / 180);
      const R = A;
      const cl = Math.cos(lat);
      const [eE, nE] = one(p, lat, lon + h);
      const [eW, nW] = one(p, lat, lon - h);
      const [eN, nN] = one(p, lat + h, lon);
      const [eS, nS] = one(p, lat - h, lon);
      const dDe_dlon = (eE - eW) / (2 * h);
      const dDn_dlon = (nE - nW) / (2 * h);
      const dDnCos_dlat = (nN * Math.cos(lat + h) - nS * Math.cos(lat - h)) / (2 * h);
      const dDeCos_dlat = (eN * Math.cos(lat + h) - eS * Math.cos(lat - h)) / (2 * h);
      divs.push((dDe_dlon + dDnCos_dlat) / (R * cl));
      curls.push((dDn_dlon - dDeCos_dlat) / (R * cl));
      // The same octave as a GRADIENT (rotated by 90 degrees: (D_n, -D_e) is grad Psi): its divergence is curl D's size.
      gdivs.push((dDn_dlon - dDeCos_dlat) / (R * cl));
    }
    expect(rms(divs) / rms(curls)).toBeLessThan(0.1);
    expect(rms(gdivs)).toBeGreaterThan(5 * rms(divs));
  });
  it('each octave moves the lookup by a share of its own scale (RMS about share x scale x A), and fades out from eight pixels to four', () => {
    const s = 1.0e6;
    const p = params(s);
    const mags: number[] = [];
    const amps: number[] = [];
    for (let i = 0; i < 300; i++) {
      const lat = ((-60 + ((i * 41) % 120)) * Math.PI) / 180;
      const lon = ((i * 67) % 360) * (Math.PI / 180);
      const [e, n] = one(p, lat, lon);
      mags.push(Math.hypot(e, n));
      amps.push(tableAt(amplitude, FLOW_LAT_STEP_DEG, lat).value);
    }
    const ratio = rms(mags) / (0.5 * s * rms(amps));
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(2.5);
    // THE RELIEF (the lead's word on round 4): the slope of the same octaves' height, of the order of `relief`, nil
    // where no octave is drawn.
    const slopes: number[] = [];
    for (let i = 0; i < 200; i++) {
      const d = weatherDisplacement(volume, p, ((-40 + ((i * 37) % 80)) * Math.PI) / 180, ((i * 53) % 360) * (Math.PI / 180), s / 64);
      slopes.push(Math.hypot(d.slopeE, d.slopeN));
    }
    expect(rms(slopes)).toBeGreaterThan(0.2 * 0.04);
    expect(rms(slopes)).toBeLessThan(20 * 0.04);
    expect(weatherDisplacement(volume, p, 0.3, 1.0, s / 4).slopeE).toBe(0);
    // Under four pixels an octave is gone; at eight it is whole; the far view is the near view's mean (no octave appears).
    expect(weatherDisplacement(volume, p, 0.3, 1.0, s / 4).octaves.length).toBe(0);
    const near = weatherDisplacement(volume, p, 0.3, 1.0, s / 64);
    // (Scales 64 to 8 footprints: four octaves, each whole.)
    expect(near.octaves.length).toBe(4);
    expect(near.octaves[0]!.fade).toBe(1);
    expect(near.octaves[3]!.fade).toBe(1);
  });
});
