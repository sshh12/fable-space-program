/**
 * The second review's real cases on the real renderer (docs/qa/v2/capability-settings.review-2.md, findings 1
 * and 4), in the bench lab under the GPU lock:
 *  - `calibrate()` twice 0.3 s apart: both calls get the one run's result (it was: the second 'failed' after
 *    0.41 s and stored and applied Low meanwhile);
 *  - a setting changed from outside ten seconds into a run: the run is aborted as 'changed' and nothing is
 *    stored (it was: "Ultra, corrected up" with a contaminated cost model, stored);
 *  - a resize from 1280 x 720 to 2560 x 1440 eight seconds into a run: everything is flown again on the new
 *    canvas and the result names it (it was: stored as a calibration with no note);
 *  - a calibration made in a 1280 x 720 window and then applied to 2560 x 1440: the record is solved again
 *    from its shots for the new canvas, and the governor holds it at its cap;
 *  - two visible pages calibrating at once: the second is refused by the lock, flies nothing, and reads the
 *    first one's record afterwards (it was: both ran, each lift-off 53 % slower than alone, both stored).
 * Output: out/capability-settings/ownership.json.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/ownership.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { parseQualityTable, presetProfile, type CalibrationResult, type StoredGraphics } from '@/bench';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, test, withGpuLock } from '../harness';

test.setTimeout(30 * 60_000);

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'out', 'capability-settings');
const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
const record: Record<string, unknown> = {};
const save = (): void => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'ownership.json'), JSON.stringify(record, null, 2));
};

type Outcome = { result: CalibrationResult; s: number } | { error: { name: string; reason?: string; where?: string; message: string }; s: number };
/** Start a calibration in the page without waiting for it; `finished(page, id)` collects it. */
const start = (page: Page, id: string): Promise<void> =>
  page.evaluate((key) => {
    const w = window as unknown as { __runs?: Record<string, Promise<unknown>> };
    const t0 = performance.now();
    const s = (): number => (performance.now() - t0) / 1000;
    (w.__runs ??= {})[key] = window.__bench!.calibrate().then(
      (result) => ({ result, s: s() }),
      (e: Error & { reason?: string; where?: string }) => ({ error: { name: e.name, reason: e.reason, where: e.where, message: e.message }, s: s() }),
    );
  }, id);
const finished = (page: Page, id: string): Promise<Outcome> => page.evaluate((key) => (window as unknown as { __runs: Record<string, Promise<unknown>> }).__runs[key], id) as Promise<Outcome>;
const stored = (page: Page): Promise<StoredGraphics | null> => page.evaluate(() => window.__bench!.stored());
const canvas = (page: Page): Promise<[number, number]> => page.evaluate(() => [(document.getElementById('viewport') as HTMLCanvasElement).width, (document.getElementById('viewport') as HTMLCanvasElement).height] as [number, number]);
const describeResult = (r: CalibrationResult): string => `${r.outcome} ${r.preset} at ${r.profile.pixelCap >= 1000 ? 'native' : `${r.profile.pixelCap} MP`} for ${r.displayPx.join(' x ')}, confirmation ${r.confirm.measuredP95.toFixed(2)} ms (holds under ${r.confirm.holdMs.toFixed(2)}: ${r.confirm.held}), ${(r.wallMs / 1000).toFixed(1)} s; notes: ${r.notes.join(' | ')}`;

test('one page: a second calibrate() joins, a change from outside aborts, a resize flies the run again, a larger canvas is solved again', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await withGpuLock(async () => {
    await openPage(page, '/labs/bench/', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    expect((await page.evaluate(() => window.__bench!.warmUp())).failed).toEqual([]);
    await page.evaluate(() => window.__bench!.forget());

    // 1. Twice, 0.3 s apart.
    await start(page, 'first');
    await page.waitForTimeout(300);
    await start(page, 'second');
    // While the run is in flight the profile in force is never the safe preset by the second call's doing: it is the run's own.
    const [a, b] = [await finished(page, 'first'), await finished(page, 'second')];
    record['twice'] = { a, b };
    save();
    expect('result' in a && 'result' in b).toBe(true);
    if (!('result' in a) || !('result' in b)) return;
    console.log(`[ownership] twice: ${describeResult(a.result)}; the second call returned after ${b.s.toFixed(1)} s with the same result`);
    expect([a.result.outcome, a.result.preset, b.result.outcome, b.result.preset]).toEqual(['calibrated', 'ultra', 'calibrated', 'ultra']);
    expect(b.result.confirm.measuredP95).toBe(a.result.confirm.measuredP95);
    expect(Math.abs(b.s - a.s)).toBeLessThan(1.5);
    expect(a.result.shots.map((m) => m.frames).every((n) => n > 100)).toBe(true);
    const afterTwice = await stored(page);
    expect(afterTwice).toMatchObject({ origin: 'calibration', preset: 'ultra', canvasPx: [2560, 1440], canvasSolve: 'measured' });
    expect(afterTwice!.probe).toMatchObject({ shotId: table.probe.shot });

    // 2. A setting changed from outside, ten seconds into a run.
    await page.evaluate(() => window.__bench!.forget());
    await start(page, 'outside');
    await page.waitForTimeout(10_000);
    const low = presetProfile(table, 'low', await page.evaluate(() => window.__bench!.settingIds()));
    await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), low);
    const outside = await finished(page, 'outside');
    record['outside'] = outside;
    save();
    console.log(`[ownership] a change from outside 10 s in: ${JSON.stringify('error' in outside ? outside.error : describeResult(outside.result))} after ${outside.s.toFixed(1)} s`);
    expect('error' in outside && outside.error).toMatchObject({ name: 'CalibrationAborted', reason: 'changed' });
    expect(await stored(page)).toBeNull();

    // 3. A resize from 1280 x 720 to 2560 x 1440, eight seconds into a run.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => (document.getElementById('viewport') as HTMLCanvasElement).width === 1280, undefined, { timeout: 30_000 });
    await start(page, 'resize');
    await page.waitForTimeout(8_000);
    await page.setViewportSize({ width: 2560, height: 1440 });
    const resize = await finished(page, 'resize');
    record['resize'] = { outcome: resize, progress: await page.evaluate(() => window.__bench!.progress.map((p) => `${p.elapsedS.toFixed(1)} ${p.phase} ${p.label}`)) };
    save();
    expect('result' in resize).toBe(true);
    if (!('result' in resize)) return;
    console.log(`[ownership] a resize 8 s in: ${describeResult(resize.result)}; ${resize.s.toFixed(1)} s in all`);
    expect(resize.result.displayPx).toEqual([2560, 1440]);
    expect(resize.result.notes.join(' ')).toMatch(/window changed size during the .* shot \(it was 1280 x 720\)/);
    // Every shot of the result is of the new canvas: Ultra there is its own pixels.
    expect(resize.result.shots.map((m) => m.pixels)).toEqual(resize.result.shots.map(() => 2560 * 1440));
    expect([resize.result.outcome, resize.result.preset, resize.result.confirm.held]).toEqual(['calibrated', 'ultra', true]);
    expect(await stored(page)).toMatchObject({ canvasPx: [2560, 1440], canvasSolve: 'measured' });

    // 4. Calibrated in a 1280 x 720 window, then the window is made 2560 x 1440: the record is solved again.
    await page.evaluate(() => window.__bench!.forget());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => (document.getElementById('viewport') as HTMLCanvasElement).width === 1280, undefined, { timeout: 30_000 });
    await start(page, 'small');
    const small = await finished(page, 'small');
    expect('result' in small).toBe(true);
    if (!('result' in small)) return;
    const before = await stored(page);
    expect(before).toMatchObject({ canvasPx: [1280, 720], canvasSolve: 'measured', preset: 'ultra' });
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.waitForFunction(() => (document.getElementById('viewport') as HTMLCanvasElement).width === 2560, undefined, { timeout: 30_000 });
    const fitted = await page.evaluate(() => window.__bench!.fit());
    // The governor on the re-solved profile, in the lift-off: at its cap, the quality scale at 1.
    const governed = await page.evaluate(async () => {
      await window.__bench!.showShot('liftoff');
      window.__lab!.renderer.setGovernor(true);
      await window.__test!.waitFrames(300);
      return { state: window.__lab!.renderer.governorState(), renderSize: window.__lab!.renderer.frameContext!.renderSize };
    });
    record['grown'] = { small: small.result, before, fitted, governed, canvas: await canvas(page) };
    save();
    console.log(`[ownership] calibrated at 1280 x 720 (${describeResult(small.result)}), applied at 2560 x 1440: ${fitted?.canvasSolve}, ${fitted?.preset} at ${fitted && fitted.profile.pixelCap >= 1000 ? 'native' : `${fitted?.profile.pixelCap} MP`}, predicted ${fitted?.predictedGpuMs?.toFixed(2)} ms; with the governor on: ${JSON.stringify(governed)}`);
    expect(fitted).toMatchObject({ canvasPx: [2560, 1440] });
    expect(['resolved', 'beyond']).toContain(fitted!.canvasSolve);
    expect(fitted!.predictedGpuMs!).toBeLessThanOrEqual(small.result.limitMs);
    expect(governed.state.qualityScale).toBe(1);
    expect(governed.state.renderScale).toBeCloseTo(governed.state.renderScaleMax, 6);
    expect(governed.state.gpuMs).toBeLessThan(table.governor.pressure * governed.state.budgetMs);
    await expectNoErrors(page, pageLog);
  });
});

test('two visible pages of the game: the second is refused by the lock and takes the first one record', async ({ context, pageLog }) => {
  await withGpuLock(async () => {
    const pages = [await context.newPage(), await context.newPage()];
    for (const p of pages) {
      await p.setViewportSize({ width: 1920, height: 1080 });
      await openPage(p, '/labs/bench/', { timeoutMs: 240_000 });
      await assertDiscreteGpu(p);
      expect((await p.evaluate(() => window.__bench!.warmUp())).failed).toEqual([]);
    }
    await pages[0]!.evaluate(() => window.__bench!.forget());
    const visible = await Promise.all(pages.map((p) => p.evaluate(() => document.visibilityState)));
    await start(pages[0]!, 'a');
    await pages[1]!.waitForTimeout(300);
    await start(pages[1]!, 'b');
    const b = await finished(pages[1]!, 'b');
    const a = await finished(pages[0]!, 'a');
    record['twoPages'] = { visible, a, b };
    save();
    expect('error' in b && b.error).toMatchObject({ name: 'CalibrationBusy', where: 'otherPage' });
    expect(b.s).toBeLessThan(2);
    expect('result' in a).toBe(true);
    if (!('result' in a)) return;
    const liftoff = a.result.shots.find((m) => m.shotId === 'liftoff')!;
    console.log(`[ownership] two pages (${visible.join(', ')}): the first ${describeResult(a.result)}, lift-off p95 ${liftoff.gpuP95.toFixed(2)} ms over ${liftoff.frames} frames; the second was refused after ${b.s.toFixed(2)} s: ${'error' in b ? b.error.message : ''}`);
    expect([a.result.outcome, a.result.preset]).toEqual(['calibrated', 'ultra']);
    // The second page flew nothing, and reads the record the first one stored (the store is the origin's).
    expect(await pages[1]!.evaluate(() => window.__bench!.progress.length)).toBe(0);
    expect(await stored(pages[1]!)).toMatchObject({ origin: 'calibration', preset: 'ultra', measuredAt: (await stored(pages[0]!))!.measuredAt });
    // And the lock is free again: the second page may calibrate now (not flown here: one run is the proof above).
    expect(await pages[1]!.evaluate(() => navigator.locks.query().then((q) => (q.held ?? []).map((l) => l.name)))).toEqual([]);
    await expectNoErrors(pages[0]!, pageLog);
  });
});
