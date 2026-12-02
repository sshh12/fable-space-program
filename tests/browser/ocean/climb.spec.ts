/**
 * The sea against its sky at the stations of the climb (the reference checkpoints `ocean-climb-2m`, `-200m` and
 * `-20km`, opened and captured as the image gate does), measured on the scene-linear picture as request core-9
 * measured it: medians of bands of rows, "just over / under the horizon" = 0.8 to 4.5 % of the frame's height from
 * it. The two low stations lie under an overcast: the far sea, a mirror of the low sky at a grazing angle, is no
 * longer a tenth of the sky's band above the horizon (core-9: 0.100 and 0.165), and never brighter than it. The
 * pictures are saved for the hand-off (out/screens/ocean/climb-<checkpoint>.png); the station at 20 km is the one
 * the slick filaments are judged in (item 4 of the round of 2026-12-02: they were concentric hairlines).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { captureDeterministic, expect, expectNoErrors, openCheckpoint, readBaselineManifest, test } from '../harness';

const manifest = readBaselineManifest();
const [width, height] = manifest.viewport;
test.describe.configure({ timeout: 10 * 60_000 });
test.use({ viewport: { width, height }, deviceScaleFactor: 1 });

interface Ratios {
  horizonRow: number;
  skyBand: number;
  skyAll: number;
  farSea: number;
  midSea: number;
  nearSea: number;
  seaAll: number;
}

/** Medians of the pre-exposed linear luminance in core-9's bands (the exposure cancels in every ratio). */
async function ratios(page: Page): Promise<Ratios> {
  return page.evaluate(async () => {
    const ocean = window.__integration!.handles['ocean.createOceanFeature'] as { debug: { readOpaqueDepth(p: [number, number][]): Promise<number[]> } };
    const img = await window.__lab!.renderer.readHdrPixels('hdr');
    const { width: w, height: h, data } = img;
    // The horizon: the first row with opaque geometry (the seabed or the far sheet under the sea) in four columns.
    const cols = [0.1, 0.35, 0.65, 0.9].map((f) => Math.round(f * w));
    const px: [number, number][] = [];
    for (const x of cols) for (let y = 0; y < h; y++) px.push([x, y]);
    const depth = await ocean.debug.readOpaqueDepth(px);
    const rows = cols.map((_, c) => {
      for (let y = 0; y < h; y++) if (depth[c * h + y]! > 0) return y;
      return -1;
    });
    const horizonRow = Math.round(rows.reduce((a, b) => a + b, 0) / rows.length);
    const median = (y0: number, y1: number): number => {
      const v: number[] = [];
      for (let y = Math.max(0, Math.round(y0)); y < Math.min(h, Math.round(y1)); y++) {
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          v.push(0.2126 * data[o]! + 0.7152 * data[o + 1]! + 0.0722 * data[o + 2]!);
        }
      }
      v.sort((a, b) => a - b);
      return v.length > 0 ? v[Math.floor(v.length / 2)]! : Number.NaN;
    };
    return {
      horizonRow,
      skyBand: median(horizonRow - 0.045 * h, horizonRow - 0.008 * h),
      skyAll: median(0, horizonRow - 0.008 * h),
      farSea: median(horizonRow + 0.008 * h, horizonRow + 0.045 * h),
      midSea: median(horizonRow + 0.1 * h, horizonRow + 0.25 * h),
      nearSea: median(0.75 * h, h),
      seaAll: median(horizonRow + 0.008 * h, h),
    };
  });
}

for (const name of ['ocean-climb-2m', 'ocean-climb-200m']) {
  test(`the sea against its overcast sky: ${name}`, async ({ page, pageLog }) => {
    const entry = await openCheckpoint(page, name, { timeoutMs: 300_000 });
    const image = await captureDeterministic(page, entry.frames, 300_000);
    const dir = path.join(process.cwd(), 'out', 'screens', 'ocean');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `climb-${name}.png`), image);
    const r = await ratios(page);
    const ev = await page.evaluate(() => window.__lab!.renderer.exposureInfo().ev100);
    console.log(
      `[climb] ${name}: horizon at row ${r.horizonRow}, EV ${ev.toFixed(2)}; far sea / the sky's band over the horizon ${(r.farSea / r.skyBand).toFixed(3)}; the sea's median / that band ${(r.seaAll / r.skyBand).toFixed(3)}; the sea's median / the sky's median ${(r.seaAll / r.skyAll).toFixed(3)}; near sea / that band ${(r.nearSea / r.skyBand).toFixed(3)}; sea 10-25 % under the horizon / that band ${(r.midSea / r.skyBand).toFixed(3)}; the band / the sky's median ${(r.skyBand / r.skyAll).toFixed(2)}`,
    );
    expect(r.horizonRow, 'the horizon is in the frame').toBeGreaterThan(0.05 * height);
    // A mirror of the low sky seen at a grazing angle: darker than that sky, and no longer a tenth of it.
    expect(r.farSea, 'the far sea against the sky just above the horizon').toBeLessThan(r.skyBand);
    expect(r.farSea / r.skyBand, 'the far sea against the sky just above the horizon (request core-9: it was 0.100 and 0.165)').toBeGreaterThan(0.17);
    // Looked down on, the sea is a few per cent of the sky; never more than the far sea.
    expect(r.nearSea, 'the near sea against the far sea').toBeLessThan(r.farSea);
    await expectNoErrors(page, pageLog);
  });
}

test('the station at 20 km: the picture the slick filaments are judged in', async ({ page, pageLog }) => {
  const entry = await openCheckpoint(page, 'ocean-climb-20km', { timeoutMs: 300_000 });
  const image = await captureDeterministic(page, entry.frames, 300_000);
  const dir = path.join(process.cwd(), 'out', 'screens', 'ocean');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'climb-ocean-climb-20km.png'), image);
  const hdr = await page.evaluate(() => window.__test!.hdrStats());
  expect(hdr.nanPixels).toBe(0);
  await expectNoErrors(page, pageLog);
});
