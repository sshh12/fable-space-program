/**
 * A quality level changes detail and noise, not exposure (review finding 11, lead decision 10): at the same
 * paused instant, a lower level's MEAN DISPLAY LEVEL (the mean luminance of the picture, 0..255) stays within
 * `TOLERANCE` of Ultra's, in every scene.
 *
 * Reference checkpoints of the integration lab (their own pages and frozen instants, the manifest's
 * viewport), frame-exact captures at the display's own pixels:
 *  - every setting at Ultra (the page as it is);
 *  - each declared setting alone at Low, the others at Ultra: which setting moves the picture's level;
 *  - every setting at Low.
 * The resolution is not lowered: what is measured is the levels. Nothing is compared with the recorded
 * reference images (three of them are stale for the exposure meter's reason; that does not matter here).
 * Output: out/capability-settings/levels-exposure.json, and a picture of every scene at Ultra and with every
 * setting at Low (out/screens/capability-settings/exposure-<scene>-{ultra,low}.png, looked at).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/levels-exposure.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import type { QualityProfile } from '@/core/contracts/render';
import { assertDiscreteGpu, captureDeterministic, expect, expectNoErrors, imageDifference, openCheckpoint, readBaselineManifest, test } from '../harness';

const manifest = readBaselineManifest();
test.use({ viewport: { width: manifest.viewport[0], height: manifest.viewport[1] }, deviceScaleFactor: 1 });
test.setTimeout(20 * 60_000);

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'out', 'capability-settings');
const SCREENS = path.join(ROOT, 'out', 'screens', 'capability-settings');
/** The scenes the review found furthest from their Ultra picture at Low, and the pad at noon as the plain case. */
const SCENES = ['splashdown', 'pad-sunset', 'parachute-descent', 'ocean-climb-20km', 'pad-noon'];
/** Mean display level a lower level may differ from Ultra's by, of 255. */
const TOLERANCE = 2;

const meanLevel = (png: Buffer): number => {
  const p = PNG.sync.read(png);
  let s = 0;
  const n = p.width * p.height;
  for (let i = 0; i < n; i++) s += 0.2126 * p.data[4 * i]! + 0.7152 * p.data[4 * i + 1]! + 0.0722 * p.data[4 * i + 2]!;
  return s / n;
};

const results: Record<string, unknown> = {};
for (const scene of SCENES) {
  test(`${scene}: each setting at Low keeps the picture's mean level within ${TOLERANCE} of Ultra's`, async ({ page, pageLog }) => {
    fs.mkdirSync(OUT, { recursive: true });
    fs.mkdirSync(SCREENS, { recursive: true });
    await openCheckpoint(page, scene, { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    const ids = await page.evaluate(() => window.__lab!.renderer.core.quality.settings().map((s) => s.setting.id));
    const profile = (low: readonly string[]): QualityProfile => ({ pixelCap: 1000, renderScaleMin: 1, targetFps: 60, levels: Object.fromEntries(ids.map((id) => [id, low.includes(id) ? 'low' : 'ultra'])) });
    const capture = async (low: readonly string[]): Promise<Buffer> => {
      await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), profile(low));
      return captureDeterministic(page);
    };
    const ultra = await capture([]);
    const ultraLevel = meanLevel(ultra);
    fs.writeFileSync(path.join(SCREENS, `exposure-${scene}-ultra.png`), ultra);
    const rows: { low: string; level: number; delta: number; meanAbs: number }[] = [];
    for (const low of [...ids.map((id) => [id]), ids]) {
      const img = await capture(low);
      const name = low.length === 1 ? low[0]! : 'all';
      rows.push({ low: name, level: meanLevel(img), delta: meanLevel(img) - ultraLevel, meanAbs: imageDifference(ultra, img).meanAbs });
      if (low.length > 1) fs.writeFileSync(path.join(SCREENS, `exposure-${scene}-low.png`), img);
    }
    results[scene] = { ultraLevel, rows };
    fs.writeFileSync(path.join(OUT, 'levels-exposure.json'), JSON.stringify({ at: new Date().toISOString(), viewport: manifest.viewport, tolerance: TOLERANCE, scenes: results }, null, 2));
    console.log(`[exposure] ${scene}: Ultra mean level ${ultraLevel.toFixed(2)}; at Low: ${rows.map((r) => `${r.low} ${r.delta >= 0 ? '+' : ''}${r.delta.toFixed(2)} (mean |diff| ${r.meanAbs.toFixed(2)})`).join(', ')}`);
    await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), profile([]));
    await expectNoErrors(page, pageLog);
    for (const r of rows) expect.soft(Math.abs(r.delta), `${scene}: ${r.low} at Low moves the mean display level by ${r.delta.toFixed(2)} of 255`).toBeLessThanOrEqual(TOLERANCE);
  });
}
