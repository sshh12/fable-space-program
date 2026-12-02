/**
 * The CPU score against what a slower processor does to the client (review finding 10, lead decision 9),
 * with Chrome's CPU throttling through the DevTools protocol at rates 1, 2, 4 and 6:
 *  - in the APP (the default mission, the scripted pilot lifting off, the renderer's defaults): the p95 of
 *    the app's own 'frame' zone (session, HUD, map, audio, renderer) over four seconds from lift-off;
 *  - in the bench lab: the CPU score's two numbers as a calibration takes them (`measureCpu`: the frame zone
 *    over one second of the lift-off at the fixed profile, and the best warm simulation probe of 1,200
 *    steps, which is the client's prediction step).
 * Per rate: the score against this machine's rate-1 numbers, the app's frame time against the frame period,
 * the time of one prediction step. The threshold proposed for `UniverseRules.planning.weakClientCpuScore` is
 * the score at which the APP's frame zone p95 reaches the frame period (the client can no longer hold its
 * tick), read off the measured relation. It is PROVISIONAL until slower machines report: throttling slows
 * the main thread evenly, which a slower machine (fewer cores, a smaller cache, a slower memory) does not.
 * With CPU_RECORD=1 the rate-1 numbers of the bench lab are written into data/defs/render/quality.json
 * `cpuReference` (the app has no calibration host yet: app-integration-1 records it again on its own).
 * Output: out/capability-settings/cpu.json.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/cpu.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import { cpuScoreOf, parseQualityTable } from '@/bench';
import { assertDiscreteGpu, expect, openPage, test, withGpuLock } from '../harness';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(40 * 60_000);

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'out', 'capability-settings');
const TABLE = path.join(ROOT, 'data', 'defs', 'render', 'quality.json');
const RATES = [1, 2, 4, 6];
const FRAME_PERIOD_MS = 1000 / 60;

interface Row {
  rate: number;
  /** The app's frame zone over 4 s from lift-off, ms. */
  app: { p50: number; p95: number; p99: number; count: number };
  /** The bench lab: the frame zone at the fixed profile (p95, ms), the simulation probes and the best warm one, ms. */
  frameP95Ms: number;
  probesMs: number[];
  simMs: number;
}

test('the CPU score under CPU throttling: the frame zone of the app, the score and the prediction step, rates 1, 2, 4, 6', async ({ page, context }) => {
  const table = parseQualityTable(JSON.parse(fs.readFileSync(TABLE, 'utf8')));
  const rows: Row[] = [];
  await withGpuLock(async () => {
    for (const rate of RATES) {
      // The app: the scripted pilot lifts off; the throttling starts once the page is up.
      await openPage(page, '/?pilot=1&governor=off&mute=1&capturepill=0&pilotlabel=0', { timeoutMs: 300_000 });
      await assertDiscreteGpu(page);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await page.waitForFunction(() => window.__app!.brief().throttle > 0.5 && window.__app!.brief().verticalSpeed > 1, undefined, { timeout: 300_000 });
      const app = await page.evaluate(async () => {
        const a = window.__app!;
        a.resetCpu();
        await new Promise((r) => setTimeout(r, 4000));
        return a.cpu().frame;
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cdp.detach();
      // The bench lab: the CPU score's two numbers under the same throttling.
      await openPage(page, '/labs/bench/', { timeoutMs: 300_000 });
      expect((await page.evaluate(() => window.__bench!.warmUp())).failed).toEqual([]);
      await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 180_000 });
      const cdp2 = await context.newCDPSession(page);
      await cdp2.send('Emulation.setCPUThrottlingRate', { rate });
      const lab = await page.evaluate(() => window.__bench!.cpuScore());
      await cdp2.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cdp2.detach();
      expect(lab.cpu).not.toBeNull();
      rows.push({ rate, app: { p50: app.p50, p95: app.p95, p99: app.p99, count: app.count }, frameP95Ms: lab.cpu!.frameP95Ms, probesMs: lab.cpu!.probesMs, simMs: lab.cpu!.simMs });
      console.log(`[cpu] rate ${rate}: app frame zone p50 ${app.p50.toFixed(2)} p95 ${app.p95.toFixed(2)} p99 ${app.p99.toFixed(2)} ms over ${app.count} frames; bench frame zone at the fixed profile p95 ${lab.cpu!.frameP95Ms.toFixed(2)} ms; probes ${lab.cpu!.probesMs.map((x) => x.toFixed(1)).join(', ')} -> ${lab.cpu!.simMs.toFixed(1)} ms (${((1000 * lab.cpu!.simMs) / table.cpuReference.simSteps).toFixed(1)} us a step); against the table's reference: ${lab.score}`);
    }
  });
  const ref = { frameP95Ms: rows[0]!.frameP95Ms, simMs: rows[0]!.simMs, simSteps: table.cpuReference.simSteps };
  const scored = rows.map((r) => ({ ...r, score: cpuScoreOf({ frameP95Ms: r.frameP95Ms, simMs: r.simMs }, ref), appFrameShare: r.app.p95 / FRAME_PERIOD_MS, holdsTick: r.app.p95 <= FRAME_PERIOD_MS, stepUs: (1000 * r.simMs) / table.cpuReference.simSteps }));
  // The score at which the app's frame zone p95 reaches the frame period: between the two rates that bracket it, on logarithms.
  let threshold: number | null = null;
  let how = 'not reached';
  for (let i = 1; i < scored.length; i++) {
    const a = scored[i - 1]!;
    const b = scored[i]!;
    if (a.app.p95 <= FRAME_PERIOD_MS && b.app.p95 > FRAME_PERIOD_MS) {
      const t = Math.log(FRAME_PERIOD_MS / a.app.p95) / Math.log(b.app.p95 / a.app.p95);
      threshold = Math.exp(Math.log(a.score) + t * (Math.log(b.score) - Math.log(a.score)));
      how = `between rates ${a.rate} and ${b.rate}`;
    }
  }
  if (threshold === null && scored.at(-1)!.app.p95 <= FRAME_PERIOD_MS) {
    // Not reached at the highest rate: the power law of the last two rates carried on.
    const a = scored.at(-2)!;
    const b = scored.at(-1)!;
    const slope = (Math.log(b.score) - Math.log(a.score)) / (Math.log(b.app.p95) - Math.log(a.app.p95));
    threshold = Math.exp(Math.log(b.score) + slope * Math.log(FRAME_PERIOD_MS / b.app.p95));
    how = `beyond rate ${b.rate}: the last two rates carried on`;
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'cpu.json'), JSON.stringify({ at: new Date().toISOString(), viewport: [2560, 1440], framePeriodMs: FRAME_PERIOD_MS, tableReference: table.cpuReference, reference: ref, rows: scored, proposedThreshold: threshold, how }, null, 2));
  for (const r of scored) console.log(`[cpu] rate ${r.rate}: score ${r.score}; the app's frame p95 is ${(100 * r.appFrameShare).toFixed(0)} % of the frame period (holds its tick: ${r.holdsTick}); a prediction step ${r.stepUs.toFixed(1)} us`);
  console.log(`[cpu] the score at which the app's frame zone p95 reaches ${FRAME_PERIOD_MS.toFixed(2)} ms: ${threshold === null ? 'not found' : threshold.toFixed(1)} (${how})`);
  if (process.env.CPU_RECORD === '1') {
    const raw = JSON.parse(fs.readFileSync(TABLE, 'utf8')) as { cpuReference: { frameP95Ms: number; simMs: number; simSteps: number } };
    raw.cpuReference = { frameP95Ms: Number(ref.frameP95Ms.toFixed(2)), simMs: Number(ref.simMs.toFixed(1)), simSteps: ref.simSteps };
    fs.writeFileSync(TABLE, `${JSON.stringify(raw, null, 2)}\n`);
  }
  // The relation is monotonic: a slower processor scores lower and takes longer per step.
  for (let i = 1; i < scored.length; i++) {
    expect(scored[i]!.score).toBeLessThan(scored[i - 1]!.score);
    expect(scored[i]!.simMs).toBeGreaterThan(scored[i - 1]!.simMs);
  }
  expect(scored[0]!.score).toBe(100);
});
