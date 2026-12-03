/**
 * cold-start, the cockpit's detail maps (8 MB in two files; the lead's item of 2026-12-03), measured by
 * themselves on the cockpit lab: they are no longer read at the feature's start but when a cabin is first
 * drawn, and written to the GPU a layer a frame.
 *
 *   - WHAT THE FEATURE'S START ASKS FOR: the detail layers' manifest (detail.json, 478 bytes) and nothing else
 *     of public/assets/cockpit; the two maps are asked for after it, by the first frame that draws a cabin
 *     (the lab's scene has one from its first frame; a scene without a cabin - the menu's - asks for none:
 *     that is the app's cold-start run to show, not this spec);
 *   - WHILE THEY ARE ON THEIR WAY (the spec holds the two responses back): the cabin is drawn, with its detail
 *     layers off; the feature says `detailMaps: 'loading'` and the page is NOT idle;
 *   - WHEN THEY ARE IN: `detailMaps: 'ready'`, the page idle. Megabytes; two pictures from the commander's seat
 *     (out/screens/cold-start/cockpit-no-detail.png, cockpit-detail.png).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/cockpitMaps.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDiscreteGpu, assertRealImage, expect, expectNoErrors, openPage, saveScreenshot, test } from '../harness';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
test.setTimeout(10 * 60_000);

test('the cockpit asks for its detail maps when a cabin is first drawn, and is not idle until they are in', async ({ page, pageLog }) => {
  const t0 = Date.now();
  const asked: { file: string; asked: number; done: number; bytes: number }[] = [];
  let release = (): void => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/assets/cockpit/**', async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop()!;
    const a = { file, asked: Date.now() - t0, done: -1, bytes: 0 };
    asked.push(a);
    if (file.endsWith('.png')) await released;
    const response = await route.fetch();
    const body = await response.body();
    await route.fulfill({ response, body });
    a.done = Date.now() - t0;
    a.bytes = body.length;
  });

  await openPage(page, '/labs/cockpit/?scene=leo&view=cockpit&aim=switches&hud=0&governor=off', { timeoutMs: 180_000 });
  await assertDiscreteGpu(page);
  // The page is up (the feature has started) with the maps still held back: the start read the manifest alone.
  await page.waitForFunction(() => window.__cockpit!.stats().detailMaps === 'loading', undefined, { timeout: 60_000 });
  const manifest = asked.find((a) => a.file === 'detail.json')!;
  expect(manifest.done, 'the manifest is in').toBeGreaterThan(0);
  expect(asked.map((a) => a.file).sort()).toEqual(['detail-m.png', 'detail-n.png', 'detail.json']);
  for (const a of asked.filter((x) => x.file.endsWith('.png'))) expect(a.asked, `${a.file} is asked for after the manifest is in (after the feature's start)`).toBeGreaterThanOrEqual(manifest.done);
  await page.evaluate(() => window.__test!.waitFrames(60));
  expect(await page.evaluate(() => ({ cabin: window.__cockpit!.stats().active, idle: window.__test!.isIdle() }))).toEqual({ cabin: true, idle: false });
  const bare = await saveScreenshot(page, 'cold-start', 'cockpit-no-detail');
  assertRealImage(bare.stats, 'cockpit-no-detail', { minNonBlack: 0.3, minStd: 4, minBuckets: 20 });

  release();
  await page.waitForFunction(() => window.__cockpit!.stats().detailMaps === 'ready', undefined, { timeout: 120_000 });
  await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 120_000 });
  await page.evaluate(() => window.__test!.waitFrames(60));
  const full = await saveScreenshot(page, 'cold-start', 'cockpit-detail');
  assertRealImage(full.stats, 'cockpit-detail', { minNonBlack: 0.3, minStd: 4, minBuckets: 20 });
  await expectNoErrors(page, pageLog);
  // Three requests in all, none twice.
  expect(asked.map((a) => a.file).sort()).toEqual(['detail-m.png', 'detail-n.png', 'detail.json']);

  const mb = (f: (file: string) => boolean): number => +(asked.filter((a) => f(a.file)).reduce((s, a) => s + a.bytes, 0) / 1e6).toFixed(3);
  const report = { page: '/labs/cockpit/?scene=leo', atTheFeaturesStartMB: mb((f) => f === 'detail.json'), whenACabinIsFirstDrawnMB: mb((f) => f.endsWith('.png')), requests: asked.length };
  fs.mkdirSync(path.join(repoRoot, 'out', 'cold-start'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, 'out', 'cold-start', 'cockpitMaps.json'), JSON.stringify(report, null, 2));
  console.log(`[cold-start] the cockpit's detail maps: ${JSON.stringify(report)}`);
});
