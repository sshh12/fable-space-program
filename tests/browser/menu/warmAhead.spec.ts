/**
 * THE NEXT SCREENS RASTERED AHEAD (request shell-menu-12; shell.ts `warmAhead`): Chrome compiles a raster pipeline
 * (Skia Graphite on D3D11, `CreatePipelineAsyncEvent::InitializeImpl` labelled `RP((...` in its GPU process) for each
 * kind of paint the first time a frame rasters it, and its raster waits for the compile; at the title's key the hub
 * and "Choose a craft" stood 50 to 100 ms three times (app-integration-1, run l2t).
 *
 *   1. THE COMPILES MOVE BEFORE THE KEY. Arms on the shell lab, each in a browser of its own (a fresh profile:
 *      no pipeline of another arm's), traced from the page's start to 60 frames after "Choose a craft": `&warm=0`,
 *      the page as it ships, and (for comparison) its warm roots drawn at an opacity of 0.001. The title, the key
 *      as soon as the warm-up is done (arms on) or the title offers it
 *      (arm off), Enter to the hub, Enter to "Choose a craft". Per arm: the raster pipelines compiled before the key
 *      and after it, by label, and the longest wait of the GPU process's raster after the key. Every raster
 *      pipeline the arm off compiles after the key is compiled before the key in the arm on.
 *   2. NOTHING OF IT IS SEEN OR MET: once done, no warm root is left; the shell's focus, scrims and state are those
 *      of the title before it; and a root of the warm kind (`.sh-root.sh-warm`) holding a bright full-screen panel
 *      changes no pixel of a frame-exact title (`deterministic=1&reduced=1&live=0`: two pictures without it are
 *      identical first).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu/warmAhead.spec.ts --project=functional
 *   (class gpu: it traces the GPU process; it asserts no time)
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { chromeArgs } from '../chromeArgs';
import { assertDiscreteGpu, expect, openPage, test } from '../harness';
import { hooks, waitState } from './menuPage';

test.setTimeout(20 * 60_000);

const OUT = path.resolve('out', 'scratch', 'first-leg', 'warm-traces');

interface Compile {
  atMs: number;
  ms: number;
  label: string;
}

interface Arm {
  mode: Mode;
  before: Compile[];
  after: Compile[];
  /** The longest waits of the GPU process's raster (`DoEndRasterCHROMIUM`) after the key, ms. */
  rasterWaitsAfter: number[];
  rasterWaitsBefore: number[];
  warmHook: { state: string; screens: string[]; pictures: number; shownAt: number | null; removedAt: number | null };
}

const isRaster = (label: string): boolean => label.startsWith('RP((');

/**
 * An arm: 'off' (`&warm=0`), 'on' (the page as it ships), or 'epsilon' - the page with its warm roots drawn at an
 * opacity of 0.001 instead of 0 (a style of the test's over the shell's): the comparison that says whether the
 * shipped way (rastered, never drawn) rasters as much as a drawn one would.
 */
type Mode = 'off' | 'on' | 'epsilon';

async function flyArm(mode: Mode): Promise<Arm> {
  const warm = mode !== 'off';
  const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome', headless: !process.env.E2E_HEADED, args: chromeArgs() });
  try {
    const context = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
    const page: Page = await context.newPage();
    if (mode === 'epsilon') {
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const s = document.createElement('style');
          s.textContent = '.sh-root.sh-warm { opacity: 0.001 !important; }';
          document.head.append(s);
        });
      });
    }
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, `warm-${mode}.json`);
    await browser.startTracing(page, { path: file, categories: ['gpu', 'gpu.dawn', 'blink.user_timing'] });
    await openPage(page, `/labs/shell/?governor=off&live=0${warm ? '' : '&warm=0'}`, { timeoutMs: 600_000 });
    await assertDiscreteGpu(page);
    await waitState(page, 'title');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="begin"]')?.hidden === false, undefined, { timeout: 600_000 });
    const titleHooks = await hooks(page);
    if (warm) await page.waitForFunction(() => window.__shell!.hooks().warm.state === 'done', undefined, { timeout: 120_000 });
    await page.evaluate(() => window.__test!.waitFrames(30));
    const after = await hooks(page);
    expect(await page.evaluate(() => document.querySelectorAll('.sh-warm').length), 'no warm root is left').toBe(0);
    expect({ state: after.state, focus: after.focus, scrimRects: after.scrimRects, modal: after.modal }, "the title's state, focus and scrims after the warm-up").toEqual({ state: titleHooks.state, focus: titleHooks.focus, scrimRects: titleHooks.scrimRects, modal: titleHooks.modal });
    const key = await page.evaluate(() => {
      performance.mark('warm:key');
      return performance.now();
    });
    await page.keyboard.press('Enter');
    await waitState(page, 'hub/play');
    await page.evaluate(() => window.__test!.waitFrames(30));
    await page.keyboard.press('Enter');
    await waitState(page, 'deploy/vehicle');
    await page.evaluate(() => window.__test!.waitFrames(60));
    await browser.stopTracing();

    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { traceEvents?: TraceEvent[] } | TraceEvent[];
    const ev = Array.isArray(raw) ? raw : (raw.traceEvents ?? []);
    const mark = ev.find((e) => e.name === 'warm:key');
    if (!mark) throw new Error('the key\'s mark is not in the trace');
    const toPage = (ts: number): number => key + (ts - mark.ts) / 1000;
    const compiles = ev
      .filter((e) => e.ph === 'X' && e.name === 'CreatePipelineAsyncEvent::InitializeImpl' && typeof e.args?.label === 'string' && isRaster(e.args.label))
      .map((e) => ({ atMs: Number((toPage(e.ts) - key).toFixed(1)), ms: Number(((e.dur ?? 0) / 1000).toFixed(1)), label: String(e.args!.label).trim() }));
    const waits = ev.filter((e) => e.ph === 'X' && e.name === 'RasterDecoderImpl::DoEndRasterCHROMIUM::Flush').map((e) => ({ at: toPage(e.ts) - key, ms: (e.dur ?? 0) / 1000 }));
    return {
      mode,
      before: compiles.filter((c) => c.atMs < 0),
      after: compiles.filter((c) => c.atMs >= 0),
      rasterWaitsAfter: waits.filter((w) => w.at >= 0).map((w) => Number(w.ms.toFixed(1))).sort((a, b) => b - a).slice(0, 5),
      rasterWaitsBefore: waits.filter((w) => w.at < 0).map((w) => Number(w.ms.toFixed(1))).sort((a, b) => b - a).slice(0, 5),
      warmHook: { ...after.warm, shownAt: after.warm.shownAt === null ? null : Number((after.warm.shownAt - key).toFixed(1)), removedAt: after.warm.removedAt === null ? null : Number((after.warm.removedAt - key).toFixed(1)) },
    };
  } finally {
    await browser.close();
  }
}

interface TraceEvent {
  name?: string;
  ph?: string;
  ts: number;
  dur?: number;
  args?: { label?: unknown };
}

test('the hub and "Choose a craft" are rastered while the title stands: their raster pipelines exist before the key', async () => {
  const off = await flyArm('off');
  const on = await flyArm('on');
  const epsilon = await flyArm('epsilon');
  for (const a of [off, on, epsilon]) {
    console.log(`[warm] arm ${a.mode.toUpperCase()}: the warm-up ${JSON.stringify(a.warmHook)} (ms from the key)`);
    console.log(`[warm]   raster pipelines compiled before the key: ${a.before.length}; after it: ${a.after.length}; the longest raster waits after the key ${a.rasterWaitsAfter.join(', ')} ms, before it ${a.rasterWaitsBefore.join(', ')} ms`);
    for (const c of a.after) console.log(`[warm]   after the key  +${c.atMs} ms, ${c.ms} ms: ${c.label}`);
    if (a.mode !== 'off') for (const c of a.before.filter((x) => a.warmHook.shownAt !== null && x.atMs >= a.warmHook.shownAt - 50)) console.log(`[warm]   at the warm-up ${c.atMs} ms, ${c.ms} ms: ${c.label}`);
  }
  for (const a of [on, epsilon]) {
    const after = new Set(a.after.map((c) => c.label));
    console.log(`[warm] arm ${a.mode}: of the arm off's compiles after the key, ${off.after.filter((c) => !after.has(c.label)).length} of ${off.after.length} are not compiled after the key here`);
  }
  expect(off.warmHook.state, 'the arm off has no warm-up').toBe('off');
  expect(on.warmHook.state).toBe('done');
  expect(on.warmHook.screens).toEqual(['hub/play', 'deploy/vehicle']);
  expect(off.after.length, 'the arm off compiles raster pipelines at the key (the finding)').toBeGreaterThan(0);
  const onBefore = new Set(on.before.map((c) => c.label));
  const onAfter = new Set(on.after.map((c) => c.label));
  const moved = off.after.filter((c) => onBefore.has(c.label) && !onAfter.has(c.label)).map((c) => c.label);
  const notMoved = off.after.filter((c) => !moved.includes(c.label)).map((c) => c.label);
  console.log(`[warm] of the arm off's ${off.after.length} compiles after the key, ${moved.length} are before the key with the warm-up; not moved: ${JSON.stringify(notMoved)}`);
  expect(notMoved, 'every raster pipeline the key compiled is compiled before it with the warm-up').toEqual([]);
});

test('a warm root changes no pixel of a frame-exact title', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openPage(page, '/labs/shell/?governor=off&live=0&deterministic=1&reduced=1&warm=0', { timeoutMs: 600_000 });
  await assertDiscreteGpu(page);
  await waitState(page, 'title');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="begin"]')?.hidden === false, undefined, { timeout: 600_000 });
  await page.evaluate(() => window.__test!.waitFrames(60));
  const a1 = await page.screenshot();
  await page.evaluate(() => window.__test!.waitFrames(10));
  const a2 = await page.screenshot();
  expect(a1.equals(a2), 'the title is frame-exact here (two pictures without a warm root)').toBe(true);
  await page.evaluate(() => {
    const f = document.createElement('div');
    f.className = 'sh-root sh-warm';
    f.inert = true;
    f.setAttribute('aria-hidden', 'true');
    const panel = document.createElement('div');
    panel.style.cssText = 'position:absolute;inset:40px;border-radius:12px;background:linear-gradient(90deg,#fff,#f80);box-shadow:0 0 40px #fff';
    f.append(panel);
    document.querySelector('.sh-root')!.parentElement!.append(f);
  });
  await page.evaluate(() => window.__test!.waitFrames(10));
  const b = await page.screenshot();
  // The same at an opacity of 0.001 (the arm 'epsilon' of the first test): said, not asserted.
  await page.evaluate(() => document.querySelector<HTMLElement>('.sh-warm')!.style.setProperty('opacity', '0.001'));
  await page.evaluate(() => window.__test!.waitFrames(10));
  const e = await page.screenshot();
  await page.evaluate(() => document.querySelector('.sh-warm')!.remove());
  const differing = (x: Buffer, y: Buffer): number => {
    if (x.length !== y.length) return -1;
    let n = 0;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++;
    return n;
  };
  console.log(`[warm] a warm root over the frame-exact title: ${differing(b, a2)} bytes of the PNG differ at opacity 0; ${differing(e, a2)} at 0.001 (-1: another length)`);
  expect(differing(b, a2), 'the PNG with a warm root over the title is the PNG without it, byte for byte').toBe(0);
});
