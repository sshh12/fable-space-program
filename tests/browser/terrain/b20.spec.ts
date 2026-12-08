/**
 * B20 of the trailer's feedback (request terrain-render-12): ragged black blotches along the lunar terminator at low sun.
 * The image gate's checkpoint `lunar-orbit-low-sun` (100 km lunar orbit, the sun 8 degrees up ahead of the vessel) shows
 * them in its own reference. This takes that view, frame-exact, on the pages of the run (with
 * out/scratch/second-site/b2/at.mjs: pages of named commits, e.g. variants of the Moon's surface data), into
 * out/screens/second-site/b3-b20-<commit>/. Pictures only. Skipped unless B20 is set.
 */
import fs from 'node:fs';
import path from 'node:path';
import { captureDeterministic, expect, openCheckpoint, test } from '../harness';

test.skip(!process.env.B20, 'set B20');

test('B20: the low lunar orbit at low sun, the checkpoint view', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await openCheckpoint(page, 'lunar-orbit-low-sun');
  const image = await captureDeterministic(page, 64, 300_000);
  const file = path.join(process.cwd(), 'out', 'screens', 'second-site', `b3-b20-${process.env.AT_COMMIT ?? 'head'}`, 'lunar-orbit-low-sun.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, image);
  console.log(`[b20] ${file}`);
  expect(await page.evaluate(() => window.__test!.errors), 'page errors').toEqual([]);
});
