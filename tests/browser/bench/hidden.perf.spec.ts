/**
 * A tab that is REALLY hidden (capability-settings, review finding 3): `document.visibilityState` is 'hidden'
 * and the browser draws no frame in it, while the calibration waits, says so, stores nothing, and goes on
 * when the tab is shown again; hidden under a shot, the shot is flown again; hidden under every flight of a
 * shot, the calibration is aborted and nothing is stored (so no score can be sent: the score is read from
 * the stored record only).
 *
 * How the tab is hidden. Playwright keeps every page "focused and visible" by emulation
 * (`Emulation.setFocusEmulationEnabled`), which is why another tab in front or a minimised window changed
 * nothing in the first fix round. Here the emulation is switched OFF for the bench page over the DevTools
 * protocol, and then, in this order until `document.visibilityState` reads 'hidden':
 *   1. another page of the same context is brought to the front (`Page.bringToFront`: a tab switch);
 *   2. a tab created in the same window over the protocol is activated (`Target.createTarget`, `Target.activateTarget`);
 *   3. the window is minimised (`Browser.setWindowBounds`).
 * The test FAILS when none of them hides the page: there is no emulated stand-in. Which one it was is in the
 * log and in out/capability-settings/calibration.json (`hiddenTab.how`).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/hidden.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BrowserContext, CDPSession, Page } from '@playwright/test';
import type { CalibrationResult } from '@/bench';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, test, withGpuLock } from '../harness';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(20 * 60_000);

const OUT = path.resolve(import.meta.dirname, '..', '..', '..', 'out', 'capability-settings');
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const state = (page: Page): Promise<string> => page.evaluate(() => document.visibilityState);
const until = async (page: Page, want: string, ms: number): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if ((await state(page)) === want) return true;
  return (await state(page)) === want;
};

interface Hider {
  how: string;
  hide(): Promise<void>;
  show(): Promise<void>;
}

/** Find a way that really hides `page`, leave it SHOWN, and return the way. */
async function hider(context: BrowserContext, page: Page): Promise<Hider> {
  const cdp: CDPSession = await context.newCDPSession(page);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  const tried: string[] = [];
  const check = async (h: Hider): Promise<Hider | null> => {
    await h.hide();
    const hidden = await until(page, 'hidden', 4000);
    await h.show();
    const shown = await until(page, 'visible', 4000);
    tried.push(`${h.how}: hidden ${hidden}, shown again ${shown}`);
    return hidden && shown ? h : null;
  };
  // 1. Another page of the context in front.
  const other = await context.newPage();
  await other.goto('about:blank');
  const byPage = await check({ how: 'another page of the context brought to the front (focus emulation off)', hide: () => other.bringToFront(), show: () => page.bringToFront() });
  if (byPage) return byPage;
  await other.close();
  // 2. A tab of the same window, created and activated over the protocol.
  const browser = await context.browser()!.newBrowserCDPSession();
  const { targetInfos } = (await browser.send('Target.getTargets')) as { targetInfos: { targetId: string; type: string; url: string; browserContextId?: string }[] };
  const self = targetInfos.find((t) => t.type === 'page' && t.url === page.url());
  if (self) {
    const { targetId } = (await browser.send('Target.createTarget', { url: 'about:blank', newWindow: false, background: true, ...(self.browserContextId ? { browserContextId: self.browserContextId } : {}) })) as { targetId: string };
    const byTab = await check({
      how: 'a tab of the same window activated over the protocol (focus emulation off)',
      hide: async () => void (await browser.send('Target.activateTarget', { targetId })),
      show: async () => void (await browser.send('Target.activateTarget', { targetId: self.targetId })),
    });
    if (byTab) return byTab;
    await browser.send('Target.closeTarget', { targetId });
  }
  // 3. The window minimised.
  const { windowId } = (await cdp.send('Browser.getWindowForTarget')) as { windowId: number };
  const byWindow = await check({
    how: 'the window minimised (focus emulation off)',
    hide: async () => void (await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } })),
    show: async () => void (await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } })),
  });
  if (byWindow) return byWindow;
  throw new Error(`no way hid the page: ${tried.join('; ')}`);
}

type Outcome = { ok: true; result: CalibrationResult } | { ok: false; name: string; message: string };
const start = (page: Page): Promise<Outcome> =>
  page.evaluate(() =>
    window.__bench!.calibrate().then(
      (result) => ({ ok: true as const, result }),
      (e: Error) => ({ ok: false as const, name: e.name, message: e.message }),
    ),
  );
/** What the page shows and holds now (asked by a timer-driven evaluate: a hidden page has no animation frames). */
const look = (page: Page): Promise<{ visibility: string; frame: number; phases: string[]; info: string; stored: boolean }> =>
  page.evaluate(() => ({
    visibility: document.visibilityState,
    frame: window.__lab!.renderer.frameContext?.frameIndex ?? 0,
    phases: window.__bench!.progress.map((p) => `${p.phase}:${p.index}:${p.label}`),
    info: document.getElementById('info')!.textContent ?? '',
    stored: window.__bench!.stored() !== null,
  }));
/** Until the n-th flight of the shot with this step index has begun to load (each flight reports "loading the scene" once). */
const flight = (page: Page, index: number, n: number): Promise<unknown> =>
  page.waitForFunction(([i, count]) => window.__bench!.progress.filter((p) => p.index === i && /loading the scene/.test(p.label)).length >= count!, [index, n] as const, { timeout: 120_000, polling: 100 });

test('a really hidden tab: the calibration waits and says so, stores nothing, flies a shot again, and aborts when every flight was hidden', async ({ page, context, pageLog }) => {
  await withGpuLock(async () => {
    await openPage(page, '/labs/bench/', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    expect((await page.evaluate(() => window.__bench!.warmUp())).failed).toEqual([]);
    await page.evaluate(() => window.__bench!.forget());
    const h = await hider(context, page);
    console.log(`[hidden] the tab is hidden by: ${h.how}`);

    // A. Hidden before the start: it waits, says so, draws nothing, stores nothing.
    await h.hide();
    expect(await until(page, 'hidden', 4000)).toBe(true);
    const before = await look(page);
    const first = start(page);
    await page.waitForFunction(() => window.__bench!.progress.some((p) => p.phase === 'waiting'), undefined, { timeout: 20_000, polling: 250 });
    await sleep(3000);
    const waiting = await look(page);
    expect(waiting.visibility).toBe('hidden');
    expect(waiting.phases).toEqual(['waiting:1:bring this tab to the front to go on']);
    expect(waiting.info).toMatch(/paused · bring this tab to the front/);
    expect(waiting.stored).toBe(false);
    // A hidden tab gets no animation frame: nothing was drawn in three seconds (a visible one draws about 180).
    expect(waiting.frame - before.frame).toBeLessThan(10);

    // B. Shown: it goes on. Hidden again under the second shot's first flight: that shot is flown again.
    await h.show();
    await flight(page, 3, 1);
    await sleep(1500);
    await h.hide();
    expect(await until(page, 'hidden', 4000)).toBe(true);
    const under = await look(page);
    await sleep(1500);
    const still = await look(page);
    expect(still.visibility).toBe('hidden');
    expect(still.stored).toBe(false);
    await h.show();
    const done = await first;
    const after = await look(page);
    expect(done.ok).toBe(true);
    const result = (done as Extract<Outcome, { ok: true }>).result;
    const flights3 = after.phases.filter((p) => /^shot:3:.*loading the scene/.test(p)).length;
    console.log(`[hidden] A: ${waiting.frame - before.frame} frames drawn in 3 s hidden, "${waiting.info.split('\n').pop()}"; B: hidden under shot 3 (${under.phases.at(-1)}), flights of shot 3: ${flights3}; result ${result.outcome} ${result.preset}, frames ${result.shots.map((s) => s.frames).join('/')}, cpuScore ${result.cpuScore}; stored ${after.stored}`);
    expect(flights3).toBeGreaterThanOrEqual(2);
    expect(result.outcome).toBe('calibrated');
    expect(result.preset).toBe('ultra');
    expect(result.shots.every((s) => s.frames >= 60)).toBe(true);
    expect(after.stored).toBe(true);

    // C. A machine that was never calibrated, and a tab hidden under EVERY flight of a shot: aborted, nothing stored.
    await page.evaluate(() => window.__bench!.forget());
    expect((await look(page)).stored).toBe(false);
    const second = start(page);
    let settled: Outcome | null = null;
    void second.then((o) => (settled = o));
    let hiddenFlights = 0;
    for (let n = 1; n <= 4 && settled === null; n++) {
      // (The calibration ends under us after the last flight: the wait for a further one is then cut short by its result.)
      const begun = await Promise.race([flight(page, 2, n).then(() => true), second.then(() => false)]);
      if (!begun) break;
      await sleep(1200);
      await h.hide();
      expect(await until(page, 'hidden', 4000)).toBe(true);
      hiddenFlights++;
      await sleep(800);
      await h.show();
      expect(await until(page, 'visible', 4000)).toBe(true);
    }
    const aborted = await second;
    const end = await look(page);
    console.log(`[hidden] C: hidden under ${hiddenFlights} flights of shot 2 -> ${aborted.ok ? 'a result' : `${aborted.name}: ${aborted.message}`}; stored ${end.stored}`);
    expect(aborted.ok).toBe(false);
    expect(aborted).toMatchObject({ name: 'CalibrationAborted' });
    expect((aborted as Extract<Outcome, { ok: false }>).message).toMatch(/not visible/);
    expect(hiddenFlights).toBe(3);
    // Nothing stored: the app reads the score it sends from the stored record, so nothing is sent either.
    expect(end.stored).toBe(false);

    const file = path.join(OUT, 'calibration.json');
    const record = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
    record['hiddenTab'] = { how: h.how, waiting: { framesIn3s: waiting.frame - before.frame, visibility: waiting.visibility, phases: waiting.phases, info: waiting.info, stored: waiting.stored }, underShot: { visibility: still.visibility, flightsOfShot3: flights3, stored: still.stored }, result, storedAfter: after.stored, aborted: { hiddenFlights, outcome: aborted, stored: end.stored } };
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(record, null, 2));
    await expectNoErrors(page, pageLog);
  });
});
