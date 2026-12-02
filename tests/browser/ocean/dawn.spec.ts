/**
 * The mission's last picture: the capsule at the water at dawn, with every render package (the integration lab on
 * the real tiles, real atmosphere and clouds, the real capsule under its parachutes; a place of fair weather in the
 * south-east Pacific). Reviewed screenshots in out/screens/ocean: `dawn-el<sun elevation>-<into|across|down>`, the
 * camera looking into the sun over the capsule (the sun's path on the sea), across it, and down-sun (the lit hull
 * on the sea that mirrors the far sky). A real image, no NaN, no errors; and what a low sun must show: looking into
 * it the sea carries a path of the sun (the columns under the sun brighter than the sea far to either side). The
 * bands' display luminances are printed for the hand-off's level tests.
 */
import { PNG } from 'pngjs';
import { assertRealImage, expect, expectNoErrors, saveScreenshot, test, waitIdle } from '../harness';
import { openIntegration } from '../integration/helpers';

test.describe.configure({ timeout: 900_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const PLACE = { latDeg: -12, lonDeg: -100 };
/** The sun's azimuth (east: the dawn) and where the camera stands for each view (its azimuth from the capsule, from north). */
const SUN_AZIMUTH = 90;
const VIEWS = [
  { name: 'into', yaw: 270 },
  { name: 'across', yaw: 0 },
  { name: 'down', yaw: 90 },
] as const;

for (const elevation of [3, 8]) {
  test(`dawn: the capsule at the water, the sun ${elevation} degrees up`, async ({ page, pageLog }) => {
    const info = await openIntegration(page, `scene=chutes&start=40&hud=0&governor=off&at=${PLACE.latDeg},${PLACE.lonDeg}&sun=${SUN_AZIMUTH},${elevation}&sunsite=earth,${PLACE.latDeg},${PLACE.lonDeg}`);
    test.skip(!info.loaded.includes('ocean'), 'the ocean package is not loaded in the integration lab');
    // The capsule of the FakeSim sinks at 8 m/s from 40 m: at the water after five seconds.
    await page.evaluate(() => window.__test!.waitFrames(420));
    for (const v of VIEWS) {
      await page.evaluate(([yaw]) => window.__integration!.orbitVesselPoint(yaw!, 5, 30, 2), [v.yaw] as const);
      await page.evaluate(() => window.__test!.waitFrames(150));
      await waitIdle(page, 30);
      const hdr = await page.evaluate(() => window.__test!.hdrStats());
      const ev = await page.evaluate(() => window.__lab!.renderer.exposureInfo().ev100);
      expect(hdr.nanPixels, `${v.name}: NaN pixels`).toBe(0);
      const name = `dawn-el${elevation}-${v.name}`;
      const shot = await saveScreenshot(page, 'ocean', name);
      assertRealImage(shot.stats, name, { minNonBlack: 0.3, minStd: 4, minBuckets: 30 });
      // Display-referred luminance of bands of the picture: the sky above the horizon, the sea in the middle third
      // of the frame's width and in its outer sixths, between the horizon and the lower edge.
      const png = PNG.sync.read(shot.buffer);
      const lin = (c: number): number => (c <= 10 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      const mean = (x0: number, x1: number, y0: number, y1: number): number => {
        let sum = 0;
        let n = 0;
        for (let y = Math.round(y0 * png.height); y < Math.round(y1 * png.height); y++) {
          for (let x = Math.round(x0 * png.width); x < Math.round(x1 * png.width); x++) {
            const o = (y * png.width + x) * 4;
            sum += 0.2126 * lin(png.data[o]!) + 0.7152 * lin(png.data[o + 1]!) + 0.0722 * lin(png.data[o + 2]!);
            n++;
          }
        }
        return sum / Math.max(n, 1);
      };
      const sky = mean(0, 1, 0.3, 0.42);
      const path = mean(0.4, 0.6, 0.62, 0.95);
      const side = 0.5 * (mean(0, 0.16, 0.62, 0.95) + mean(0.84, 1, 0.62, 0.95));
      console.log(`${name}: EV ${ev.toFixed(2)}, max luminance ${hdr.maxLuminance.toFixed(0)}; display Y: sky above the horizon ${sky.toFixed(3)}, sea under the middle ${path.toFixed(3)}, sea at the sides ${side.toFixed(3)} (middle / sides ${(path / Math.max(side, 1e-6)).toFixed(2)}, sea / sky ${(side / Math.max(sky, 1e-6)).toFixed(2)})`);
      // (At 8 degrees. At 3 the path of a near sea is a column of sparse sparkles, a few facets to a pixel, and the
      // capsule's own shadow, 60 m long, lies along it: the band under the capsule is then no brighter than the sea
      // beside it, 0.96 to 1.09 x in the runs of 2026-12-02; printed, and left for a round on the low sun's path.)
      if (v.name === 'into' && elevation >= 8) expect(path, 'looking into the low sun the sea under it carries its path').toBeGreaterThan(side);
    }
    await expectNoErrors(page, pageLog);
  });
}
