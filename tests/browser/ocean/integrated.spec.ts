/**
 * The sea as the player sees it at the end of the flight, with every render package loaded (the integration lab on
 * the real tiles, real atmosphere and clouds, the real capsule under its parachutes): reviewed screenshots in
 * out/screens/ocean (`integrated-*`). The capsule of the FakeSim sinks at 8 m/s from 120 m; the first picture is
 * taken on the way down, the second with the heat shield at the water. A real image, no NaN, no errors.
 */
import { PNG } from 'pngjs';
import { assertDiscreteGpu, assertRealImage, expect, expectNoErrors, saveScreenshot, test, waitIdle } from '../harness';
import { openIntegration } from '../integration/helpers';

test.describe.configure({ timeout: 900_000 });
test.use({ viewport: { width: 2560, height: 1440 } });

test('integrated: the capsule under its main chutes over the open sea, and at the water', async ({ page, pageLog }) => {
  const info = await openIntegration(page, 'scene=chutes&start=120&hud=0');
  await assertDiscreteGpu(page);
  test.skip(!info.loaded.includes('ocean'), 'the ocean package is not loaded in the integration lab');
  const frame = async (yaw: number, pitch: number, distance: number, along: number): Promise<void> => {
    await page.evaluate(
      ([y, p, d, a]) => {
        window.__integration!.orbitVesselPoint(y!, p!, d!, a!);
      },
      [yaw, pitch, distance, along] as const,
    );
  };
  // On the way down: the three canopies and the sea to the horizon.
  await frame(30, 8, 110, 25);
  await page.evaluate(() => window.__test!.waitFrames(120));
  await waitIdle(page, 30);
  const high = await saveScreenshot(page, 'ocean', 'integrated-chutes');
  assertRealImage(high.stats, 'integrated-chutes', { minNonBlack: 0.5, minStd: 6, minBuckets: 40 });
  // At the water: close to the capsule, a little above the swell.
  await page.evaluate(() => window.__test!.waitFrames(700));
  await frame(25, 6, 26, 2);
  await page.evaluate(() => window.__test!.waitFrames(60));
  await waitIdle(page, 30);
  const hdr = await page.evaluate(() => window.__test!.hdrStats());
  expect(hdr.nanPixels).toBe(0);
  const low = await saveScreenshot(page, 'ocean', 'integrated-capsule-at-the-water');
  assertRealImage(low.stats, 'integrated-capsule-at-the-water', { minNonBlack: 0.5, minStd: 6, minBuckets: 40 });
  // The sea against the sky in that picture as a viewer of the PNG measures it (display-referred luminance of the
  // sRGB-decoded pixels; left and right thirds of the frame, the bands of the round-2 critique: the sky just above
  // the horizon, the sea just under it, the near water). Whatever the sky over the recovery zone is at the scene's
  // time, water is not brighter than the sky it lies under (overcast.spec.ts asserts it on the linear image).
  {
    const png = PNG.sync.read(low.buffer);
    const lin = (v: number): number => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const band = (y0: number, y1: number): number => {
      let sum = 0;
      let n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = 0; x < png.width; x++) {
          if (x > 0.3 * png.width && x < 0.7 * png.width) continue;
          const o = (y * png.width + x) * 4;
          sum += 0.2126 * lin(png.data[o]!) + 0.7152 * lin(png.data[o + 1]!) + 0.0722 * lin(png.data[o + 2]!);
          n++;
        }
      }
      return sum / n;
    };
    const s = png.height / 1440;
    const sky = band(Math.round(540 * s), Math.round(580 * s));
    const sea = band(Math.round(600 * s), Math.round(640 * s));
    const near = band(Math.round(1250 * s), Math.round(1400 * s));
    console.log(`integrated-capsule-at-the-water (display-referred): sky above the horizon Y ${sky.toFixed(3)}, sea under it Y ${sea.toFixed(3)} (${(sea / sky).toFixed(2)} x), near water Y ${near.toFixed(3)} (${(near / sky).toFixed(2)} x)`);
    expect(sea, 'the sea under the horizon against the sky above it (display-referred)').toBeLessThan(sky);
    expect(near, 'the near water against the sky above the horizon (display-referred)').toBeLessThan(sky);
  }
  // From 150 m, as the chase camera of a FakeSim vessel stands (three of its stated radii of 55 m): the water in
  // front of the capsule. Until the round of 2026-12-02 a dark box lay there, as wide as "the hull's outline" (0.62
  // of that radius to each side) and down to the frame's edge: every mirrored ray that passed through the outline
  // and missed the hull took a quarter of the sky. Now the water under the capsule is the water beside it.
  await frame(30, 12, 150, 2);
  await page.evaluate(() => window.__test!.waitFrames(60));
  await waitIdle(page, 30);
  const afar = await saveScreenshot(page, 'ocean', 'integrated-capsule-from-afar');
  {
    const png = PNG.sync.read(afar.buffer);
    const lin = (v: number): number => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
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
    // The lower third of the frame in 25 columns: a box has ruled sides, a step of a third and more from one column
    // to the next (0.55 x in the pictures of the box); the sea itself changes by a few per cent a column (it mirrors
    // a deck that is not even, and it is darker where the eye looks down on it more steeply).
    // (The MEDIAN of each column's pixels: a whitecap in a column is not a box's side; the first run of this test
    // read one as a step of 2.0 x. The bound is 1.5: a box's side was a step of 1.8 x and more; under this scene's
    // deck with its gaps the sea mirrors a cloud's edge as a soft step of 1.30 x, looked at on 2026-12-03 - a dark
    // wedge without ruled sides in front of the capsule, wider than the frame at its foot.)
    const median = (x0: number, x1: number, y0: number, y1: number): number => {
      const v: number[] = [];
      for (let y = Math.round(y0 * png.height); y < Math.round(y1 * png.height); y++) {
        for (let x = Math.round(x0 * png.width); x < Math.round(x1 * png.width); x++) {
          const o = (y * png.width + x) * 4;
          v.push(0.2126 * lin(png.data[o]!) + 0.7152 * lin(png.data[o + 1]!) + 0.0722 * lin(png.data[o + 2]!));
        }
      }
      v.sort((a, b) => a - b);
      return v[Math.floor(v.length / 2)] ?? 0;
    };
    const columns = Array.from({ length: 25 }, (_, i) => median(i / 25, (i + 1) / 25, 0.66, 0.96));
    let step = 1;
    for (let i = 0; i + 1 < columns.length; i++) step = Math.max(step, columns[i]! / columns[i + 1]!, columns[i + 1]! / columns[i]!);
    const under = mean(0.4, 0.6, 0.66, 0.96);
    const beside = 0.5 * (mean(0.15, 0.35, 0.66, 0.96) + mean(0.65, 0.85, 0.66, 0.96));
    console.log(`integrated-capsule-from-afar (display-referred): water in front of the capsule Y ${under.toFixed(4)}, beside it Y ${beside.toFixed(4)} (${(under / beside).toFixed(2)} x); largest step between neighbouring columns of 4 % of the width ${step.toFixed(3)} x`);
    expect(step, 'the largest step between neighbouring columns of the water in front of the capsule (a box has ruled sides)').toBeLessThan(1.5);
  }
  // The sea from above the capsule, as the descent camera sees it.
  await frame(25, 55, 60, 2);
  await page.evaluate(() => window.__test!.waitFrames(60));
  await waitIdle(page, 30);
  await saveScreenshot(page, 'ocean', 'integrated-sea-from-above');
  await expectNoErrors(page, pageLog);
});
