/**
 * planet-render round 2, item 2: THE RINGS LOOK LIKE RINGS. The ring views of round 1 again (the BEFORE are round
 * 1's out/screens/planet-render/saturn-rings-*.png; these go to out/screens/planet-render/r2/), close views of the
 * edges, and the stability of the strip under a slow approach: 60 frames of the frame loop with the camera moving
 * in by 0.25 % a frame, the frame-to-frame change of the rings' pixels in the resolved picture (the first and the
 * second difference in time: a smooth approach changes a pixel steadily, a strip sampled finer than its pixels
 * changes it back and forth). Measures in out/screens/planet-render/r2/rings.json under the commit the pages are.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, captureSettled, expect, expectNoErrors, openPage, test } from '../harness';
import type { GiantView } from '../../../labs/giants/main';

const DIR = path.resolve('out/screens/planet-render/r2');
const MEASURES = path.join(DIR, 'rings.json');
const COMMIT = execSync('git rev-parse --short=8 HEAD').toString().trim();

function record(key: string, value: unknown): void {
  fs.mkdirSync(DIR, { recursive: true });
  const all = fs.existsSync(MEASURES) ? (JSON.parse(fs.readFileSync(MEASURES, 'utf8')) as Record<string, unknown>) : {};
  all[key] = value;
  fs.writeFileSync(MEASURES, JSON.stringify(all, null, 1));
}

async function open(page: Page, extra = ''): Promise<void> {
  await openPage(page, `/labs/giants/?giant=saturn&paused=1&hud=0${extra}`);
  await assertDiscreteGpu(page);
}

async function shot(page: Page, name: string, view: GiantView): Promise<number> {
  await page.evaluate((v) => window.__giants!.view(v), view);
  const png = await captureSettled(page, 48);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, `${name}.png`), png);
  return page.evaluate(() => window.__giants!.app.renderer.exposureInfo().ev100);
}

/** The Sun's elevation over the ring plane at the frozen time (deg) and the sign of the lit face. */
const litSide = async (page: Page): Promise<{ sunElevation: number; lit: number }> => {
  const sunElevation = await page.evaluate(() => {
    const s = window.__giants!.app.snapshot().bodies.find((b) => b.id === 'saturn')!;
    const q = s.qFixedToRoot;
    const z = { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
    return (Math.asin(s.sunDir.x * z.x + s.sunDir.y * z.y + s.sunDir.z * z.z) * 180) / Math.PI;
  });
  return { sunElevation, lit: Math.sign(sunElevation) || 1 };
};

test('saturn: the rings from above, edge-on, from the unlit side, the planet\'s shadow across them (round 1\'s views)', async ({ page, pageLog }) => {
  test.setTimeout(300_000);
  await open(page);
  await page.evaluate(() => window.__test!.setDeterministic(true));
  const { sunElevation, lit } = await litSide(page);
  const ev: Record<string, number> = {};
  ev['above'] = await shot(page, 'saturn-rings-above', { radii: 20, phaseDeg: 0, ring: { elevationDeg: 30 * lit, azimuthDeg: 20 }, fovDeg: 18 });
  ev['edge'] = await shot(page, 'saturn-rings-edge', { radii: 20, phaseDeg: 0, ring: { elevationDeg: 0, azimuthDeg: 50 }, fovDeg: 18 });
  ev['unlit'] = await shot(page, 'saturn-rings-unlit', { radii: 20, phaseDeg: 0, ring: { elevationDeg: -25 * lit, azimuthDeg: 40 }, fovDeg: 18 });
  ev['shadow'] = await shot(page, 'saturn-rings-shadow', { radii: 12, phaseDeg: 0, ring: { elevationDeg: 25 * lit, azimuthDeg: 140 }, fovDeg: 30 });
  // Closer: the ansa from 6 radii on the lit side and on the unlit side (the C ring and the Cassini division
  // over the planet and over the sky).
  ev['ansa-lit'] = await shot(page, 'saturn-rings-ansa-lit', { radii: 6, phaseDeg: 0, ring: { elevationDeg: 12 * lit, azimuthDeg: 30 }, fovDeg: 40, aimDeg: [12, 0] });
  ev['ansa-unlit'] = await shot(page, 'saturn-rings-ansa-unlit', { radii: 6, phaseDeg: 0, ring: { elevationDeg: -12 * lit, azimuthDeg: 30 }, fovDeg: 40, aimDeg: [12, 0] });
  record(`views-${COMMIT}`, { sunElevationDeg: sunElevation, ev });
  await expectNoErrors(page, pageLog);
});

test('saturn: the same views with the rings sampled as round 1 sampled them (ringFilter=0: the A/B of the filter alone)', async ({ page, pageLog }) => {
  test.setTimeout(300_000);
  await open(page, '&ringFilter=0');
  await page.evaluate(() => window.__test!.setDeterministic(true));
  const { lit } = await litSide(page);
  await shot(page, 'ab-unfiltered-saturn-rings-above', { radii: 20, phaseDeg: 0, ring: { elevationDeg: 30 * lit, azimuthDeg: 20 }, fovDeg: 18 });
  await shot(page, 'ab-unfiltered-saturn-rings-ansa-lit', { radii: 6, phaseDeg: 0, ring: { elevationDeg: 12 * lit, azimuthDeg: 30 }, fovDeg: 40, aimDeg: [12, 0] });
  await expectNoErrors(page, pageLog);
});

for (const filter of [1, 0]) test(`saturn: the strip under a slow approach, ringFilter=${filter} (60 frames, the frame-to-frame change of the rings' pixels)`, async ({ page, pageLog }) => {
  test.setTimeout(300_000);
  await open(page, `&stars=0&ringFilter=${filter}`);
  const { lit } = await litSide(page);
  const start = 14;
  const view = (radii: number): GiantView => ({ radii, phaseDeg: 0, ring: { elevationDeg: 20 * lit, azimuthDeg: 25 }, fovDeg: 24 });
  await page.evaluate((v) => window.__giants!.view(v), view(start));
  await captureSettled(page, 32);
  const result = await page.evaluate(
    async ({ start, lit }) => {
      const lab = window.__giants!;
      const r = lab.app.renderer;
      const size = r.frameContext!.displaySize;
      // The right half of the frame, where the ansa spans the most pixels.
      const rect = { x: Math.floor(size[0] * 0.55), y: Math.floor(size[1] * 0.25), width: Math.floor(size[0] * 0.4), height: Math.floor(size[1] * 0.5) };
      const frames: Float32Array[] = [];
      for (let i = 0; i < 62; i++) {
        lab.view({ radii: start * Math.pow(0.9975, i), phaseDeg: 0, ring: { elevationDeg: 20 * lit, azimuthDeg: 25 }, fovDeg: 24 });
        await window.__test!.waitFrames(1);
        const px = await r.readHdrPixels('resolved', rect);
        const y = new Float32Array(rect.width * rect.height);
        for (let k = 0; k < y.length; k++) y[k] = 0.2126 * px.data[k * 4]! + 0.7152 * px.data[k * 4 + 1]! + 0.0722 * px.data[k * 4 + 2]!;
        frames.push(y);
      }
      // The rings' pixels: lit in every frame (the planet lies outside the box).
      const n = frames[0]!.length;
      let mean = 0;
      const mask = new Uint8Array(n);
      for (let k = 0; k < n; k++) {
        let lo = Infinity;
        for (const f of frames) lo = Math.min(lo, f[k]!);
        if (lo > 1e-3) {
          mask[k] = 1;
          mean += frames[0]![k]!;
        }
      }
      const pixels = mask.reduce((a, b) => a + b, 0);
      mean /= Math.max(pixels, 1);
      let d1 = 0;
      let d2 = 0;
      let flips = 0;
      for (let i = 1; i < frames.length - 1; i++) {
        for (let k = 0; k < n; k++) {
          if (!mask[k]) continue;
          const a = frames[i - 1]![k]!;
          const b = frames[i]![k]!;
          const c = frames[i + 1]![k]!;
          d1 += Math.abs(b - a);
          d2 += Math.abs(c - 2 * b + a);
          // A blink: frame i brighter or darker than both its neighbours by more than 10 % of the mean.
          if ((b - a) * (b - c) > 0 && Math.min(Math.abs(b - a), Math.abs(b - c)) > 0.1 * mean) flips++;
        }
      }
      const m = (frames.length - 2) * Math.max(pixels, 1);
      return { rect, pixels, meanLuminance: mean, meanAbsFirstDifference: d1 / m / mean, meanAbsSecondDifference: d2 / m / mean, blinksPerPixelFrame: flips / m };
    },
    { start, lit },
  );
  record(`approach-${COMMIT}-ringFilter${filter}`, result);
  expect(result.pixels).toBeGreaterThan(10_000);
  await expectNoErrors(page, pageLog);
});
