/**
 * cold-start, the cockpit's start (the lead's item of 2026-12-03: one task of 742 ms and 22 pipelines made
 * synchronously in it). On the cockpit lab, whose scene has a capsule from its first frame:
 *
 *   - THE START BUILDS NO CABIN AND CREATES NO PIPELINE SYNCHRONOUSLY: inside the feature's start (the lab's
 *     `lab.start:cockpit`) the device is asked for no pipeline by the synchronous calls; every pipeline of the
 *     cockpit is created by the asynchronous call first, and the synchronous creation that follows it (the
 *     shader library's build for keeps, answered from the device's cache) never comes before; the core's mip
 *     pipeline for the label atlas is created asynchronously and never synchronously;
 *   - THE CABIN'S GEOMETRY COMES FROM A WORKER (a worker of the cockpit's is started; the page's main thread
 *     is measured by featureStarts.perf.spec.ts);
 *   - NOTHING OF A CABIN IS DRAWN BEFORE ALL OF IT IS IN, AND THE FEATURE IS BUSY UNTIL THEN: frame by frame
 *     from the start (the lab's `startLog`), the cabin is 'building', then 'uploading' for its steps, then
 *     'ready'; no frame draws a cabin that is not 'ready' with its pipelines, and none is idle before;
 *   - WHAT IS THEN DRAWN IS THE CABIN AS IT WAS: the occlusion the GPU baked against the CPU's reference at
 *     three hundred vertices (the lab's own check with the cockpit spec's bounds), and a picture from the couch
 *     (out/screens/cold-start/cockpit-start.png). The frame-exact pictures are the image gate's.
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/cold-start/cockpitStart.spec.ts --project=functional
 */
import { assertDiscreteGpu, assertRealImage, expect, expectNoErrors, openPage, saveScreenshot, test } from '../harness';

test.setTimeout(10 * 60_000);

interface Made {
  kind: string;
  label: string;
  at: number;
}

test('the cockpit starts without building a cabin or creating a pipeline synchronously, and draws nothing of a cabin before all of it is in', async ({ page, pageLog }) => {
  const workers: string[] = [];
  page.on('worker', (w) => workers.push(w.url()));
  await page.addInitScript(() => {
    const made: { kind: string; label: string; at: number }[] = [];
    Object.assign(window, { __csMade: made });
    const proto = (globalThis as unknown as { GPUDevice?: { prototype: Record<string, (this: unknown, d: { label?: string }) => unknown> } }).GPUDevice?.prototype;
    if (!proto) return;
    for (const kind of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
      const create = proto[kind]!;
      proto[kind] = function (d) {
        made.push({ kind, label: d.label ?? '(no label)', at: performance.now() });
        return create.call(this, d);
      };
    }
  });

  await openPage(page, '/labs/cockpit/?scene=leo&view=cockpit&aim=switches&hud=0&governor=off', { timeoutMs: 180_000 });
  await assertDiscreteGpu(page);
  await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 120_000 });
  const got = await page.evaluate(() => {
    const start = performance.getEntriesByName('lab.start:cockpit')[0];
    return {
      log: window.__cockpit!.startLog(),
      made: (window as unknown as { __csMade: Made[] }).__csMade,
      start: start ? { from: start.startTime, to: start.startTime + start.duration } : null,
      stats: window.__cockpit!.stats(),
    };
  });

  // ---- the pipelines
  expect(got.start, "the lab noted the cockpit's start").not.toBeNull();
  const isSync = (m: Made): boolean => m.kind === 'createRenderPipeline' || m.kind === 'createComputePipeline';
  const mine = got.made.filter((m) => m.label.startsWith('cockpit.'));
  const inStart = got.made.filter((m) => m.at >= got.start!.from && m.at < got.start!.to);
  expect(inStart.filter(isSync).map((m) => m.label), 'no pipeline is created synchronously inside the start').toEqual([]);
  const asyncLabels = new Set(mine.filter((m) => !isSync(m)).map((m) => m.label));
  expect(asyncLabels.size, "the cockpit's pipelines are created asynchronously").toBeGreaterThanOrEqual(21);
  const notAhead = mine.filter((m, i) => isSync(m) && !mine.slice(0, i).some((x) => !isSync(x) && x.label === m.label));
  expect(notAhead.map((m) => m.label), 'every synchronous creation follows the asynchronous creation of the same pipeline').toEqual([]);
  const atlasMips = got.made.filter((m) => m.label === 'mipgen.r8unorm' && m.at >= got.start!.from);
  expect(atlasMips.filter((m) => !isSync(m)).length + got.made.filter((m) => m.label === 'mipgen.r8unorm' && m.at < got.start!.from).length, "the label atlas's mip pipeline exists before the atlas").toBeGreaterThan(0);
  expect(atlasMips.filter(isSync).map((m) => m.label), "the label atlas's mip pipeline is never created synchronously").toEqual([]);

  // ---- the worker
  expect(workers.filter((u) => /cabinWorker/.test(u)).length, `a worker builds the cabin (workers of the page: ${workers.map((u) => u.split('/').pop()).join(', ')})`).toBe(1);

  // ---- frame by frame: building, uploading, ready; nothing of a cabin before all of it; busy until then
  const states = got.log.map((s) => s.cabin);
  const order = states.filter((s, i) => i === 0 || s !== states[i - 1]);
  expect(order.filter((s) => s !== 'none'), 'the cabin was built, then written, then ready').toEqual(['building', 'uploading', 'ready']);
  // Five steps, a frame each (the buffers; the bake; the small buffers; the atlas painted; the atlas written).
  expect(states.filter((s) => s === 'uploading').length, 'the cabin is written over several frames').toBeGreaterThanOrEqual(5);
  expect(got.log.filter((s) => s.active && (s.cabin !== 'ready' || !s.pipelines)), 'no frame draws a cabin that is not whole').toEqual([]);
  expect(got.log.filter((s) => s.idle && (s.cabin === 'building' || s.cabin === 'uploading')), 'the feature is busy while a cabin is on its way').toEqual([]);
  expect(got.log.filter((s) => s.idle && !s.pipelines), 'the feature is busy while its pipelines are being created').toEqual([]);
  expect({ cabin: got.stats.cabin, pipelines: got.stats.pipelines, active: got.stats.active }).toEqual({ cabin: 'ready', pipelines: true, active: true });

  // ---- what is drawn is the cabin as it was
  const occ = await page.evaluate(() => window.__cockpit!.occlusionCheck(300));
  expect(occ.mean, `the baked occlusion against the CPU reference: ${JSON.stringify(occ)}`).toBeLessThan(0.01);
  expect(occ.p995).toBeLessThan(0.2);
  expect(occ.flips / occ.values).toBeLessThan(0.003);
  expect(occ.meanAo, 'the bake is not empty').toBeGreaterThan(0.3);
  await page.evaluate(() => window.__test!.waitFrames(30));
  const shot = await saveScreenshot(page, 'cold-start', 'cockpit-start');
  assertRealImage(shot.stats, 'cockpit-start', { minNonBlack: 0.3, minStd: 4, minBuckets: 20 });
  await expectNoErrors(page, pageLog);
  console.log(`[cold-start] the cockpit's start: ${mine.filter((m) => !isSync(m)).length} pipelines created asynchronously, ${inStart.filter(isSync).length} synchronously in the start; the cabin 'building' ${states.filter((s) => s === 'building').length} frames, 'uploading' ${states.filter((s) => s === 'uploading').length}; the bake against the CPU: ${JSON.stringify(occ)}`);
});
