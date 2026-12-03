/**
 * cold-start, the vehicle's and the site's starts (the lead's item 2b: the two features generated every part
 * and every structure on the main thread at their starts). On the vehicle lab's pad scene - the stack on its
 * pad, the launch complex around it, from the first frame:
 *
 *   - THE GEOMETRY COMES FROM A WORKER the two features share (one worker of the vehicle's is started);
 *   - NOTHING OF A CRAFT OR OF A PAD IS DRAWN BEFORE ALL OF IT IS IN: frame by frame from the features'
 *     creation (the lab's `startLog`), while the vessel waits for a part no instance of it is drawn, while the
 *     pad's structures are on their way no instance of the pad is drawn, and then both stand whole;
 *   - the page is ready with the craft and the pad drawn, idle when their textures are in, without an error;
 *   - printed (a number, nothing asserted about it): the page's clock from the first frame that waited to the
 *     first that drew the craft and the pad - what a first view of a craft on its pad waits for when nobody
 *     asked ahead - and a picture (out/screens/cold-start/vehicle-start.png).
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/cold-start/vehicleStart.spec.ts --project=functional
 */
import { assertDiscreteGpu, assertRealImage, expect, expectNoErrors, saveScreenshot, test } from '../harness';
import { openLab } from '../vehicle/lab';

test.setTimeout(10 * 60_000);

test('the vehicle and the site generate nothing at their starts: a worker builds the craft and the pad, and neither is drawn before it is whole', async ({ page, pageLog }) => {
  const workers: string[] = [];
  page.on('worker', (w) => workers.push(w.url()));
  await openLab(page, 'scene=pad&sun=205,40&eye=5,-62,-19.5&at=0,-55,0&fov=72&hud=0');
  await assertDiscreteGpu(page);
  const got = await page.evaluate(() => {
    const lab = window.__veh!;
    return { log: lab.startLog(), vehicle: { ...lab.vehicle.stats }, site: lab.site ? { ...lab.site.stats } : null };
  });

  // ---- the worker
  expect(workers.filter((u) => /modelWorker/.test(u)).length, `one worker builds the parts and the structures (workers of the page: ${workers.map((u) => u.split('/').pop()).join(', ')})`).toBe(1);

  // ---- frame by frame
  const log = got.log;
  const waited = log.filter((s) => s.waiting > 0 || s.building > 0);
  const padWaited = log.filter((s) => s.padsBuilding > 0);
  expect(waited.length, 'the craft was on its way for some frames').toBeGreaterThan(0);
  expect(padWaited.length, 'the pad was on its way for some frames').toBeGreaterThan(0);
  expect(waited.filter((s) => s.instances > 0 || s.vessels > 0), 'no frame draws a craft that is not whole').toEqual([]);
  expect(padWaited.filter((s) => s.padInstances > 0), 'no frame draws a pad that is not whole').toEqual([]);
  const last = log[log.length - 1]!;
  expect([last.vessels >= 1, last.instances > 0, last.waiting, last.building, last.padInstances > 0, last.padsBuilding], 'the lab is ready with the craft and the pad whole').toEqual([true, true, 0, 0, true, 0]);
  expect(got.vehicle.vessels).toBeGreaterThanOrEqual(1);
  expect(got.site!.pads).toBeGreaterThanOrEqual(1);

  // ---- idle when the textures are in; a picture
  await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 240_000 });
  await page.evaluate(() => window.__test!.waitFrames(30));
  const shot = await saveScreenshot(page, 'cold-start', 'vehicle-start');
  assertRealImage(shot.stats, 'vehicle-start', { minNonBlack: 0.3, minStd: 4, minBuckets: 20 });
  await expectNoErrors(page, pageLog);

  const firstWait = log.find((s) => s.waiting > 0 || s.building > 0 || s.padsBuilding > 0)!;
  const craftIn = log.find((s) => s.at >= firstWait.at && s.instances > 0);
  const padIn = log.find((s) => s.at >= firstWait.at && s.padInstances > 0);
  console.log(
    `[cold-start] the vehicle lab's pad scene, nobody asked ahead: from the first frame that waited, the craft is drawn after ${craftIn ? Math.round(craftIn.at - firstWait.at) : -1} ms and the pad after ${padIn ? Math.round(padIn.at - firstWait.at) : -1} ms (the page's clock; ${waited.length} frames with the craft on its way, ${padWaited.length} with the pad); at rest ${got.vehicle.instances} instances of the craft, ${got.site!.instances} of the pad`,
  );
});
