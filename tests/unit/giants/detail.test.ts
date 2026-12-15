/**
 * planet-render rounds 3 and 4: the pure pieces of the deck's weather below its map that detail.ts keeps (the stretched
 * latitude), and the loader's checks of the deck's weather and photometry and of the rings' photometry.
 */
import { describe, expect, it } from 'vitest';
import { stretchTable } from '@/render/giants/detail';
import { weatherTables, windShear, WEATHER_LAT_ROWS, WEATHER_LAT_STEP_DEG } from '@/render/giants/weather';
import { giantDataOf } from '@/render/giants/data';
import type { BodyDef, DefLibrary } from '@/core/contracts/defs';
import { loadDefs, validateLibrary } from '@/core/defs/loader';
import { fsDefSource } from '@/core/defs/fsSource';

describe('the stretched latitude', () => {
  // Jupiter's zonal wind table (data/defs/render/jupiter.deck.json): strong shear at the 23.7 N jet.
  const lat = [-90, -72, -65, -61, -57, -53, -48, -45, -41, -37, -34, -31, -27, -24, -20, -17, -12, -7, -3, 0, 3, 7, 12, 17, 21, 23.7, 26, 29, 31, 33, 35, 38, 40, 43, 46, 48, 52, 56, 60, 65, 72, 90];
  const u = [0, 10, 30, 5, 35, -15, 30, -10, 25, -15, 40, -20, 40, 15, -10, -60, 0, 130, 90, 80, 95, 130, 15, -25, 30, 150, -15, 30, 10, -10, 25, -10, 25, -10, 30, 10, 25, 15, 25, 10, 10, 0];
  const tables = weatherTables(windShear({ latitude: 'planetographic', latitudeDeg: lat, eastwardMps: u }, 71492000, 66854000), 0.35, 36000);
  const G = tables.stretch;
  it('is monotonic, 0 at the equator, odd about it', () => {
    expect(G.length).toBe(WEATHER_LAT_ROWS);
    expect(G[(WEATHER_LAT_ROWS - 1) / 2]).toBe(0);
    for (let i = 1; i < G.length; i++) expect(G[i]!).toBeGreaterThan(G[i - 1]!);
  });
  it('stretches by the cells\' aspect: at least 1, at most the table\'s largest', () => {
    const d = (WEATHER_LAT_STEP_DEG * Math.PI) / 180;
    const most = Math.max(...tables.aspect);
    expect(most).toBeGreaterThan(1.5);
    for (let i = 1; i < G.length; i++) {
      const latMid = ((-90 + (i - 0.5) * WEATHER_LAT_STEP_DEG) * Math.PI) / 180;
      const s = (G[i]! - G[i - 1]!) / (Math.cos(latMid) * d);
      if (Math.cos(latMid) < 0.05) continue;
      expect(s).toBeGreaterThan(0.99);
      expect(s).toBeLessThan(most + 0.01);
    }
  });
  it('a calm planet is the sphere: G = sin(lat)', () => {
    const calm = stretchTable(new Float64Array(WEATHER_LAT_ROWS).fill(1), WEATHER_LAT_STEP_DEG);
    for (let i = 0; i < WEATHER_LAT_ROWS; i++) expect(calm[i]!).toBeCloseTo(Math.sin(((-90 + i * WEATHER_LAT_STEP_DEG) * Math.PI) / 180), 4);
  });
});

describe('the deck\'s weather and photometry and the rings\' photometry in the definitions (request lead-27: the loader checks them)', () => {
  it('are required and checked by the loader, naming the body\'s file; the giants read them as they are', async () => {
    const defs = await loadDefs(fsDefSource());
    const jupiter = defs.bodies['jupiter']!;
    const deck = jupiter.render.deck!;
    expect(giantDataOf(jupiter).deck.detail.resolvedKm).toBeGreaterThan(0);
    expect(giantDataOf(defs.bodies['saturn']!).rings!.photometry.regions.length).toBeGreaterThan(0);
    const withDetail = (detail: unknown): DefLibrary => ({ ...defs, bodies: { ...defs.bodies, jupiter: { ...jupiter, render: { ...jupiter.render, deck: { ...deck, detail } } } as BodyDef } });
    expect(() => validateLibrary(withDetail(undefined))).toThrow(/bodies\/jupiter\.json.*render\.deck\.detail/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, resolvedKm: 0 }))).toThrow(/resolvedKm/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, largestKm: 0 }))).toThrow(/largestKm/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, share: 2.5 }))).toThrow(/share/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, calm: -0.1 }))).toThrow(/calm/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, turnoverHours: 0 }))).toThrow(/turnoverHours/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, seed: 1.5 }))).toThrow(/seed/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, vortices: { named: [], bands: [{ latDeg: 10, count: 1, radiusKm: [500, 400], aspect: 1, turns: 1, core: 'light' }] } }))).toThrow(/vortices\.bands/);
    expect(() => validateLibrary(withDetail({ ...deck.detail, vortices: { named: [{ name: 'x', latDeg: 95, lonDeg: 0, semiAxesKm: [1, 1], turns: 1 }], bands: [] } }))).toThrow(/vortices\.named/);
    expect(() => validateLibrary(withDetail({ ...deck.detail }))).not.toThrow();
    const withPhotometry = (photometry: unknown): DefLibrary => ({ ...defs, bodies: { ...defs.bodies, jupiter: { ...jupiter, render: { ...jupiter.render, deck: { ...deck, photometry } } } as BodyDef } });
    expect(() => validateLibrary(withPhotometry({ ...deck.photometry, albedoCeiling: 1 }))).toThrow(/albedoCeiling/);
    expect(() => validateLibrary(withPhotometry({ ...deck.photometry, multipleScatteringIF: [0, 0] }))).toThrow(/multipleScatteringIF/);
    expect(() => validateLibrary(withPhotometry({ ...deck.photometry, unprint: { ...deck.photometry.unprint, channels: 'cmy' } }))).toThrow(/channels/);
    expect(() => validateLibrary(withPhotometry({ ...deck.photometry, unprint: { ...deck.photometry.unprint, beltZone: [0.5, 1.2, 0.3] } }))).toThrow(/beltZone/);
    expect(() => validateLibrary(withPhotometry({ ...deck.photometry, unprint: { ...deck.photometry.unprint, whiteClouds: 0.9 } }))).toThrow(/whiteClouds/);
    const saturn = defs.bodies['saturn']!;
    const withRings = (photometry: unknown): DefLibrary => ({ ...defs, bodies: { ...defs.bodies, saturn: { ...saturn, render: { ...saturn.render, rings: { ...saturn.render.rings!, photometry } } } as BodyDef } });
    expect(() => validateLibrary(withRings(undefined))).toThrow(/render\.rings\.photometry/);
    expect(() => validateLibrary(withRings({ ...saturn.render.rings!.photometry, tauExponent: 2 }))).toThrow(/tauExponent/);
  });
});
