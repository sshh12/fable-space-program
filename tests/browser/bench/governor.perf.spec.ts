/**
 * The governor and the solver share one rule; a raised cap takes effect at once (capability-settings, second
 * fix round, lead decisions A and B), on the real renderer in the bench lab's lift-off at 2560 x 1440:
 *  - a profile SOLVED TO THE SHARE: the slow-GPU ballast is sized (governor off) until the frame at the
 *    profile's own cap takes the solver's share of the budget, and the frame's pixel exponent is measured
 *    from a second resolution as a calibration's confirmation does; with the governor on it sits at its cap;
 *  - a ONE-SECOND SPIKE (the ballast doubled): the governor trims; when the spike is over the scale is back
 *    at the cap and the quality scale at 1 within a stated time (5 s), and stays;
 *  - under the rule of before (restore only under 0.72 of the budget) the same profile never came back:
 *    shown by the time the smoothed frame sits at after the spike, which is over that line;
 *  - a RAISED CAP: `setQuality` from 0.9 MP to native draws native three frames later.
 * Output: out/capability-settings/governor.json.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/governor.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseQualityTable, profileOf } from '@/bench';
import { NATIVE_PIXEL_CAP, type GovernorReport, type ResolutionProfile } from '@/render/core/quality';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, test, withGpuLock } from '../harness';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(20 * 60_000);

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'out', 'capability-settings');
const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
const BACK_WITHIN_MS = 5000;

interface Run {
  ballast: number;
  /** Mean GPU frame, ms, governor off: at the profile's cap (2.4 MP) and one cap below (2 MP); the exponent between them. */
  atCapMs: number;
  atCapP95Ms: number;
  belowMs: number;
  pixelExponent: number;
  steady: GovernorReport;
  /** The share of five seconds before the spike at the cap with quality scale 1. */
  steadyShare: number;
  /** The governor's state every 50 ms from the start of the spike: [ms, quality scale, render scale, smoothed GPU ms]. */
  trace: [number, number, number, number][];
  spikeEndMs: number;
  backMs: number | null;
  /** After it was back: the share of 5 s at the top, and the changes seen. */
  heldShare: number;
  raised: { before: GovernorReport; after: GovernorReport; renderSize: [number, number] };
}

test('a profile solved to the share comes back to its cap after a one-second spike; a raised cap takes effect at once', async ({ page, pageLog }) => {
  await withGpuLock(async () => {
    await openPage(page, '/labs/bench/', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    expect((await page.evaluate(() => window.__bench!.warmUp())).failed).toEqual([]);
    const ids = await page.evaluate(() => window.__bench!.settingIds());
    const ultra = Object.fromEntries(ids.map((id) => [id, 'ultra' as const]));
    const at = (cap: number): ResolutionProfile => profileOf(table, cap, ultra);
    const budgetMs = (0.66 * 1000) / table.targetFps;
    const targetMs = table.solver.budgetShare * budgetMs;
    const run: Run = await page.evaluate(
      async ({ capProfile, belowProfile, lowProfile, nativeProfile, target }) => {
        const b = window.__bench!;
        const r = window.__lab!.renderer;
        const frames = (n: number): Promise<void> => window.__test!.waitFrames(n);
        const gpu = async (n: number): Promise<{ mean: number; p95: number }> => {
          const t: number[] = [];
          r.onGpuFrame((f) => t.push(f.total));
          await frames(n);
          r.onGpuFrame(null);
          t.sort((x, y) => x - y);
          return { mean: t.reduce((a, x) => a + x, 0) / Math.max(1, t.length), p95: t[Math.min(t.length - 1, Math.floor(0.95 * t.length))] ?? 0 };
        };
        const pixels = (): number => r.frameContext!.renderSize[0] * r.frameContext!.renderSize[1];
        await b.showShot('liftoff', capProfile);
        await frames(120);
        // Solved to the share as the solver solves: the ballast sized with the governor off until the frame's
        // p95 at the cap is `target` ms (the solver holds the predicted p95 under the share).
        r.setGovernor(false);
        let n = 64;
        b.setBallast(n);
        for (let round = 0; round < 7; round++) {
          await frames(20);
          r.resetPerf();
          const whole = await gpu(120);
          const own = r.passStats()['bench-slow-gpu.march']?.mean ?? 0;
          if (own > 0) n = Math.max(1, Math.round((n * (target - (whole.p95 - own))) / own));
          b.setBallast(n);
        }
        await frames(30);
        const atCap = await gpu(240);
        const capPixels = pixels();
        // The frame's pixel exponent on this machine, from a second resolution (what a calibration's refit stores).
        await r.setQuality!(belowProfile);
        await frames(30);
        const below = await gpu(120);
        const pixelExponent = Math.log(atCap.mean / below.mean) / Math.log(capPixels / pixels());
        const solved = { ...capProfile, governor: { ...capProfile.governor!, pixelExponent: Math.round(1000 * pixelExponent) / 1000 } };
        await r.setQuality!(solved);
        r.setGovernor(true);
        await frames(300);
        // Five seconds of the profile as the game runs it: the share of them at the cap with quality scale 1.
        let steadyTop = 0;
        for (let i = 0; i < 100; i++) {
          const g = r.governorState();
          if (g.qualityScale === 1 && g.renderScale === g.renderScaleMax) steadyTop++;
          await new Promise((res) => setTimeout(res, 50));
        }
        const steady = r.governorState();
        // The spike: one second of twice the ballast.
        const trace: [number, number, number, number][] = [];
        const t0 = performance.now();
        const sample = (): GovernorReportLike => {
          const g = r.governorState();
          trace.push([Math.round(performance.now() - t0), g.qualityScale, g.renderScale, Number(g.gpuMs.toFixed(2))]);
          return g;
        };
        type GovernorReportLike = ReturnType<typeof r.governorState>;
        const top = (g: GovernorReportLike): boolean => g.qualityScale === 1 && g.renderScale === g.renderScaleMax;
        b.setBallast(2 * n);
        while (performance.now() - t0 < 1000) {
          sample();
          await new Promise((res) => setTimeout(res, 50));
        }
        b.setBallast(n);
        const spikeEndMs = Math.round(performance.now() - t0);
        let backMs: number | null = null;
        while (performance.now() - t0 < spikeEndMs + 12_000) {
          if (top(sample())) {
            backMs = Math.round(performance.now() - t0) - spikeEndMs;
            break;
          }
          await new Promise((res) => setTimeout(res, 50));
        }
        let atTop = 0;
        let samples = 0;
        const h0 = performance.now();
        while (performance.now() - h0 < 5000) {
          samples++;
          if (top(sample())) atTop++;
          await new Promise((res) => setTimeout(res, 50));
        }
        // A raised cap: from 0.9 MP to native, without the ballast.
        b.setBallast(0);
        await r.setQuality!(lowProfile);
        await frames(120);
        const before = r.governorState();
        await r.setQuality!(nativeProfile);
        await frames(3);
        const after = r.governorState();
        return { ballast: n, atCapMs: atCap.mean, atCapP95Ms: atCap.p95, belowMs: below.mean, pixelExponent, steady, steadyShare: steadyTop / 100, trace, spikeEndMs, backMs, heldShare: atTop / Math.max(1, samples), raised: { before, after, renderSize: [...r.frameContext!.renderSize] as [number, number] } };
      },
      { capProfile: at(2.4), belowProfile: at(2), lowProfile: at(0.9), nativeProfile: at(NATIVE_PIXEL_CAP), target: targetMs },
    );
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'governor.json'), JSON.stringify({ at: new Date().toISOString(), budgetMs, shareMs: targetMs, pressureMs: table.governor.pressure * budgetMs, ...run }, null, 2));
    const lowest = run.trace.reduce((m, s) => (s[1] * s[2] < m[1] * m[2] ? s : m), run.trace[0]!);
    const afterSpike = run.trace.filter((s) => s[0] > run.spikeEndMs + 400 && s[0] < run.spikeEndMs + 900).map((s) => s[3]);
    console.log(`[governor] solved to the share: ballast ${run.ballast}, p95 ${run.atCapP95Ms.toFixed(2)} ms (mean ${run.atCapMs.toFixed(2)}) at the cap (share ${targetMs.toFixed(2)}, pressure line ${(table.governor.pressure * budgetMs).toFixed(2)}), mean ${run.belowMs.toFixed(2)} ms at 2 MP: pixel exponent ${run.pixelExponent.toFixed(2)}`);
    console.log(`[governor] steady: at the top ${(100 * run.steadyShare).toFixed(0)} % of 5 s; then quality ${run.steady.qualityScale}, scale ${run.steady.renderScale.toFixed(4)} of cap ${run.steady.renderScaleMax.toFixed(4)}, smoothed ${run.steady.gpuMs.toFixed(2)} ms`);
    console.log(`[governor] spike of 1 s (ended at ${run.spikeEndMs} ms): lowest state quality ${lowest[1].toFixed(2)} scale ${lowest[2].toFixed(4)}; smoothed frame 0.4 to 0.9 s after the spike ${afterSpike.map((x) => x.toFixed(1)).join(' ')} ms (the rule of before restored only under ${(0.72 * budgetMs).toFixed(2)} ms); back at the cap after ${run.backMs} ms; at the top ${(100 * run.heldShare).toFixed(0)} % of the next 5 s`);
    console.log(`[governor] raised cap: scale ${run.raised.before.renderScale.toFixed(4)} at 0.9 MP -> ${run.raised.after.renderScale} three frames after setQuality(native), ${run.raised.renderSize.join(' x ')}`);
    // Solved to the share (the frame's p95 within 4 % of it), and the governor leaves it at its cap.
    expect(Math.abs(run.atCapP95Ms / targetMs - 1)).toBeLessThan(0.04);
    expect(run.steadyShare).toBeGreaterThanOrEqual(0.9);
    // The spike trimmed it.
    expect(lowest[1] * lowest[2]).toBeLessThan(run.steady.renderScaleMax);
    // Back within the stated time, and it stays (a frame at the share has peaks: nine tenths of the time at the top).
    expect(run.backMs).not.toBeNull();
    expect(run.backMs!).toBeLessThanOrEqual(BACK_WITHIN_MS);
    expect(run.heldShare).toBeGreaterThanOrEqual(0.9);
    // A raised cap at once.
    expect(run.raised.before.renderScale).toBeLessThan(0.6);
    expect(run.raised.after.renderScale).toBe(1);
    expect(run.raised.renderSize).toEqual([2560, 1440]);
    await expectNoErrors(page, pageLog);
  });
});
