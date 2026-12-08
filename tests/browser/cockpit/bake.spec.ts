/**
 * THE OCCLUSION BAKE IN PARTS IS THE ONE PASS'S BAKE, BYTE FOR BYTE (request cockpit-24: the bake's GPU time a step
 * at a time). On the cockpit lab: the whole baked stream's digest (FNV-1a of every byte), recorded under a tag
 * (BAKE_TAG, out/cockpit/bake-<tag>.json) and, with BAKE_COMPARE=<tag>, held to the record of that tag (a page of
 * the commit before the change records it; the page after compares); and the bake against the CPU's reference at
 * 300 vertices with the cockpit spec's bounds.
 *
 *   BAKE_TAG=<tag> [BAKE_COMPARE=<tag>] node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/cockpit/bake.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, test } from '../harness';

test.setTimeout(6 * 60_000);

test('the baked occlusion stream, its digest and the CPU reference', async ({ page, pageLog }) => {
  await openPage(page, '/labs/cockpit/?scene=leo&view=cockpit&aim=switches&hud=0&governor=off', { timeoutMs: 180_000 });
  await assertDiscreteGpu(page);
  await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 180_000 });
  const digest = await page.evaluate(() => window.__cockpit!.occlusionDigest());
  const occ = await page.evaluate(() => window.__cockpit!.occlusionCheck(300));
  console.log(`[bake] the stream ${JSON.stringify(digest)}; against the CPU ${JSON.stringify(occ)}`);
  const out = path.resolve('out', 'cockpit');
  fs.mkdirSync(out, { recursive: true });
  const tag = (process.env.BAKE_TAG ?? 'run').replace(/[^A-Za-z0-9-]+/g, '-');
  fs.writeFileSync(path.join(out, `bake-${tag}.json`), JSON.stringify({ when: new Date().toISOString(), digest, occ }, null, 2));
  expect(occ.mean).toBeLessThan(0.01);
  expect(occ.p995).toBeLessThan(0.2);
  expect(occ.flips / occ.values).toBeLessThan(0.003);
  const compare = process.env.BAKE_COMPARE;
  if (compare) {
    const before = JSON.parse(fs.readFileSync(path.join(out, `bake-${compare}.json`), 'utf8')) as { digest: typeof digest };
    expect(digest, `the stream is the one recorded as "${compare}"`).toEqual(before.digest);
  }
  await expectNoErrors(page, pageLog);
});
