/**
 * Wait until the page's exposure has settled before a picture is taken or a comparison is made
 * (capability-settings; the lead's notice of 2026-12-01: since cebd480 the meter stops down at 0.5 EV a second
 * at most, so a scene that starts dark and turns bright is still adapting seconds after it is idle).
 * Settled: the exposure within a tenth of a stop of the meter's target (`CoreRenderer.exposureInfo()`), on ten
 * samples in a row, 50 ms apart. Returns the seconds it took, and whether it settled inside `maxMs` (a scene
 * that keeps changing, as a lift-off does, may not: the caller says so).
 */
import type { Page } from '@playwright/test';

export async function settleExposure(page: Page, maxMs = 12_000): Promise<{ seconds: number; settled: boolean; ev100: number; targetEv100: number }> {
  return page.evaluate(async (limit) => {
    const r = window.__lab!.renderer;
    const t0 = performance.now();
    let inRow = 0;
    for (;;) {
      const e = r.exposureInfo();
      inRow = Math.abs(e.ev100 - e.targetEv100) <= 0.1 ? inRow + 1 : 0;
      const elapsed = performance.now() - t0;
      if (inRow >= 10 || elapsed >= limit) return { seconds: Math.round(elapsed) / 1000, settled: inRow >= 10, ev100: Number(e.ev100.toFixed(2)), targetEv100: Number(e.targetEv100.toFixed(2)) };
      await new Promise((res) => setTimeout(res, 50));
    }
  }, maxMs);
}
