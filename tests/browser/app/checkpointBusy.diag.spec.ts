/**
 * WHO KEEPS A CHECKPOINT'S PAGE FROM IDLE (builder 7, the lead's item 4: the image gate's ascent-cloud-deck timed out
 * after 180 s waiting for the integration lab's page to be idle). A diagnosis, not a gate: the checkpoint's page and
 * its setup steps as the gate runs them (tests/browser/baselines.manifest.json), but every wait for idle is a poll
 * that, while the page is not idle, says every few seconds who is at work - the render core's own list
 * (`CoreRenderer.exactInfo()` after a frame-exact capture of a few frames: `busyLeadIn`, `busyBefore`, `busyAfter`, the
 * feature ids and 'core') - and gives up after DIAG_IDLE_S with that list. Nothing is compared and nothing recorded.
 *
 *   DIAG_CHECKPOINT=ascent-cloud-deck node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/app/checkpointBusy.diag.spec.ts --project=functional
 */
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, openPage, readBaselineManifest, test } from '../harness';

const NAME = process.env.DIAG_CHECKPOINT ?? 'ascent-cloud-deck';
const IDLE_S = Number(process.env.DIAG_IDLE_S ?? 120);

test.setTimeout(15 * 60_000);
const m = readBaselineManifest();
test.use({ viewport: { width: m.viewport[0], height: m.viewport[1] }, deviceScaleFactor: 1 });

/** Who is at work now, as the render core says after a capture of a few frames; null when the page has no lab renderer. */
async function busyNow(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const lab = (window as unknown as { __lab?: { renderer: { exactInfo(): unknown } } }).__lab;
    if (!lab || !window.__test?.renderExact) return null;
    await window.__test.renderExact(4);
    return lab.renderer.exactInfo();
  });
}

async function waitIdle(page: Page, what: string): Promise<boolean> {
  const t0 = Date.now();
  let last = 0;
  for (;;) {
    if (await page.evaluate(() => window.__test !== undefined && window.__test.isIdle())) {
      console.log(`checkpoint-busy ${NAME}: ${what}: idle after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      return true;
    }
    const s = (Date.now() - t0) / 1000;
    if (s - last >= 15) {
      last = s;
      console.log(`checkpoint-busy ${NAME}: ${what}: NOT IDLE at ${s.toFixed(0)} s: ${JSON.stringify(await busyNow(page))}`);
    }
    if (s > IDLE_S) return false;
    await page.waitForTimeout(500);
  }
}

test(`who keeps the page of checkpoint ${NAME} from idle`, async ({ page }) => {
  const entry = m.checkpoints[NAME];
  if (!entry) throw new Error(`no checkpoint ${NAME} in the manifest`);
  if (!entry.page) throw new Error(`${NAME} has no page`);
  await openPage(page, entry.page, { timeoutMs: 180_000 });
  await assertDiscreteGpu(page);
  let n = 0;
  for (const step of entry.setup ?? []) {
    n++;
    if ('waitIdle' in step) {
      if (!(await waitIdle(page, `setup step ${n} (waitIdle)`))) {
        console.log(`checkpoint-busy ${NAME}: GAVE UP at setup step ${n} after ${IDLE_S} s; the last word: ${JSON.stringify(await busyNow(page))}`);
        return;
      }
    } else if ('waitFrames' in step) {
      await page.evaluate((f) => window.__test!.waitFrames(f), step.waitFrames);
    } else {
      const out = await page.evaluate(async ({ dotted, args, repeat }) => {
        const parts = dotted.split('.');
        let owner: unknown = window;
        for (const part of parts.slice(0, -1)) owner = (owner as Record<string, unknown>)[part];
        const fn = (owner as Record<string, (...a: unknown[]) => unknown>)[parts[parts.length - 1]!]!;
        let r: unknown;
        for (let i = 0; i < repeat; i++) r = await fn.apply(owner, args);
        return r === false || r === null ? 'refused' : 'ok';
      }, { dotted: step.call, args: step.args ?? [], repeat: step.repeat ?? 1 });
      console.log(`checkpoint-busy ${NAME}: setup step ${n} ${step.call}: ${out}`);
    }
  }
  if (!(await waitIdle(page, 'before the capture'))) console.log(`checkpoint-busy ${NAME}: GAVE UP before the capture after ${IDLE_S} s; the last word: ${JSON.stringify(await busyNow(page))}`);
});
