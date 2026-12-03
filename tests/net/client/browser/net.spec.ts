/**
 * THE CLIENT IN REAL CHROME (brief `netcode-client`: "the same client bundle runs in Node (bots) and in
 * Chrome"; the lead's order (vi-c)). The page is labs/net: a `NetSession` against the server half in a worker
 * of the page, over a message port with injected latency.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c tests/net/client/browser/playwright.config.ts
 *
 * The pages are a snapshot of HEAD (PACKAGE_RULES 14a): commit before a run. The page draws with canvas 2D and
 * uses no WebGPU, so no adapter is asserted; the run goes through the GPU gate as every Chrome run does.
 * Pictures go to out/screens/netcode-client/ and are LOOKED AT before a word about them is written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { expectNoErrors, openPage, saveScreenshot, test } from '../../../browser/harness';

const SCREENS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'out', 'screens', 'netcode-client');

function savePng(name: string, dataUrl: string | null): string | null {
  if (!dataUrl) return null;
  fs.mkdirSync(SCREENS, { recursive: true });
  const file = path.join(SCREENS, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
  return file;
}

const lab = <T>(page: Page, read: string): Promise<T> => page.evaluate(`(${read})(window.__netLab)`) as Promise<T>;

test('THE BUNDLE: a NetSession in Chrome flies 30 s of the ascent against the worker-hosted server half, and `window.__test.net()` reports', async ({ page, pageLog }) => {
  await openPage(page, '/labs/net/?mode=ascent&rtt=150', { timeoutMs: 120_000 });
  await page.waitForFunction(() => (window as any).__netLab.ready && (window as any).__netLab.flightSeconds >= 30, undefined, { timeout: 120_000 });
  const probe = await page.evaluate(() => window.__test!.net!());
  const stats = await lab<Record<string, any>>(page, '(l) => l.net()');
  const state = await lab<{ altitudeAsl: number; verticalSpeed: number; thrust: number }>(page, '(l) => l.flight()');
  const planned = await lab<{ patches: number; mainThreadMaxMs: number }>(page, '(l) => l.plan()');
  const after = await lab<Record<string, any>>(page, '(l) => l.net()');
  const phase = await lab<string>(page, '(l) => l.phase');
  const line =
    `Chrome ${await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0])}: ${stats.frames} frames in ${(await lab<number>(page, '(l) => l.flightSeconds')).toFixed(1)} s, the pilot in phase ${phase}, altitude ${state.altitudeAsl.toFixed(0)} m, climbing at ${state.verticalSpeed.toFixed(1)} m/s under ${(state.thrust / 1e6).toFixed(1)} MN; ` +
    `link ${probe!.link.state}; round trip ${stats.rttMs?.toFixed(1)} ms, input margin ${stats.inputMarginMs?.toFixed(1)} ms, lead ${stats.leadMs.toFixed(0)} ms; ` +
    `corrections ${stats.corrections.count} (the largest ${(stats.corrections.maxSize * 1000).toFixed(2)} mm), re-timed ${stats.retimed}, reversals ${stats.reversals}, resyncs asked ${stats.resyncsAsked}, islands entered ${stats.enters}; ` +
    `bytes by tier: island ${stats.bytes.island}, near ${stats.bytes.near}, relevant ${stats.bytes.relevant}, other ${stats.bytes.other} (the socket: ${stats.bytesIn} in, ${stats.bytesOut} out); durable tick ${stats.durableTick}; ` +
    `the session's frame (advance and snapshot) median ${stats.frameMs.p50.toFixed(3)} ms, p99 ${stats.frameMs.p99.toFixed(3)} ms, the longest ${stats.frameMs.max.toFixed(3)} ms; ` +
    `planning in its worker: ${planned.patches} patches, ${after.planning.calls} calls (${after.planning.byChoice.local} to the worker), the longest piece on the page's thread ${after.planning.mainThread.maxMs.toFixed(3)} ms`;
  console.log(line);
  await saveScreenshot(page, 'netcode-client', 'ascent-30s');
  expect(probe!.link.state, line).toBe('online');
  expect(stats.rttMs, line).toBeGreaterThan(120);
  expect(stats.rttMs, line).toBeLessThan(220);
  expect(stats.inputMarginMs, line).not.toBeNull();
  expect(stats.reversals, line).toBe(0);
  expect(stats.resyncsAsked, line).toBe(0);
  expect(stats.enters, line).toBe(1);
  expect(stats.bytes.island, line).toBeGreaterThan(10_000);
  expect(stats.durableTick, line).toBeGreaterThan(0);
  expect(stats.bytesOut, line).toBeGreaterThan(500);
  // The stack left its pad under the scripted pilot.
  expect(state.thrust, line).toBeGreaterThan(1e6);
  expect(state.verticalSpeed, line).toBeGreaterThan(1);
  expect(planned.patches, line).toBeGreaterThan(0);
  expect(after.planning.byChoice.local, line).toBeGreaterThan(0);
  await expectNoErrors(page, pageLog);
});

for (const [rtt, drain] of [
  [0, 1],
  [150, 1],
  [300, 1],
  [150, 0],
] as const) {
  test(`A HARD LANDING at ${rtt} ms${drain ? '' : ' WITHOUT the drain'}: the fall and the break, frame by frame, with the film and the strobe saved`, async ({ page, pageLog }) => {
    const name = `landing-rtt${rtt}${drain ? '' : '-nodrain'}`;
    // (50 m up, at rest: the ground after eight seconds at 12.7 m/s, the hard end of the seeded landings. The craft is
    // entered when the session is online and the seat is asked for at once, so the last seconds are the pilot's.)
    await openPage(page, `/labs/net/?mode=landing&rtt=${rtt}&drain=${drain}&height=50&sink=0`, { timeoutMs: 120_000 });
    await page.waitForFunction(() => (window as any).__netLab.ready && (window as any).__netLab.flightSeconds >= 1.5, undefined, { timeout: 60_000 });
    await saveScreenshot(page, 'netcode-client', `${name}-falling`);
    await page.waitForFunction(() => (window as any).__netLab.phase === 'landed', undefined, { timeout: 90_000 });
    const r = await lab<Record<string, any>>(page, '(l) => l.landing()');
    await saveScreenshot(page, 'netcode-client', `${name}-wreck`);
    const film = savePng(`${name}-film`, await lab<string | null>(page, '(l) => l.film()'));
    const strobe = savePng(`${name}-strobe`, await lab<string | null>(page, '(l) => l.strobe()'));
    const stats = await lab<Record<string, any>>(page, '(l) => l.net()');
    const frames = r.frames as { wallMs: number; tick: number; altitude: number; origin: number; ownParts: number; drainMs: number; leadMs: number }[];
    const before = frames.filter((f) => f.wallMs < r.shownAtMs);
    const drained = Math.max(...frames.map((f) => f.drainMs));
    // The picture against the server's own record at the same instant of the wall clock: how far behind (+) or ahead (-) the drawn origin is, m, in the last second before the break.
    const server = r.server as { wallMs: number; altitude: number; parts: number }[];
    const behind: number[] = [];
    for (const f of before.filter((x) => x.wallMs > r.shownAtMs - 1000)) {
      const s = server.reduce((best, x) => (Math.abs(x.wallMs - f.wallMs) < Math.abs(best.wallMs - f.wallMs) ? x : best), server[0]!);
      if (s && Math.abs(s.wallMs - f.wallMs) < 30) behind.push(f.origin - s.altitude);
    }
    const line =
      `round trip ${rtt} ms, drain ${drain ? 'on' : 'off'}: ${frames.length} frames; the server broke the craft at its tick ${r.serverBrokeTick}; the break was shown ${(r.shownAtMs - r.serverBrokeAtMs).toFixed(0)} ms after the server made it; ` +
      `the craft stood whole on screen for ${r.wholeAfterBreakMs.toFixed(0)} ms after it; the lowest point in the frame before the break ${r.altitudeBeforeBreak.toFixed(2)} m; the largest step of it between two frames ${r.largestStep.toFixed(3)} m; ` +
      `the picture's rate over each 200 ms from -2.5 s: ${(r.rates as { rate: number }[]).map((x) => x.rate.toFixed(2)).join(' ')}; the drain reached ${drained.toFixed(0)} ms (lead ${frames[0]!.leadMs.toFixed(0)} ms); ` +
      `in the last second the drawn origin was ${behind.length ? `${Math.min(...behind).toFixed(2)} to ${Math.max(...behind).toFixed(2)} m above the server's at the same instant` : 'not compared'}; parts of the pilot's craft before ${before[before.length - 1]?.ownParts}, after ${frames[frames.length - 1]!.ownParts}; ` +
      `corrections ${stats.corrections.count} (largest ${(stats.corrections.maxSize * 1000).toFixed(1)} mm), reversals ${stats.reversals}, RESYNCED ${stats.corrections.resynced}; film ${film}, strobe ${strobe}`;
    console.log(line);
    fs.writeFileSync(path.join(SCREENS, `${name}.json`), JSON.stringify(r));
    // A HARD LANDING DOES NOT SPEED UP BEFORE IT HITS (builder 6: the drain is spread over the time to the ground). The
    // picture's rate in the last half second before the break against its rate in the second before that: no higher
    // (it was 0.8 and then 1.0), and the picture ran slower than real time to the end.
    if (drain) {
      const windows = r.rates as { fromMs: number; rate: number }[];
      const mean = (xs: { rate: number }[]): number => xs.reduce((a, x) => a + x.rate, 0) / Math.max(1, xs.length);
      const early = windows.filter((x) => x.fromMs >= -1700 && x.fromMs <= -700);
      const last = windows.filter((x) => x.fromMs >= -550 && x.fromMs <= -250);
      expect(early.length, line).toBeGreaterThanOrEqual(4);
      expect(last.length, line).toBeGreaterThanOrEqual(1);
      expect(mean(last) - mean(early), line).toBeLessThan(0.05);
      expect(mean(last), line).toBeLessThan(0.99);
    }
    expect(r.shownAtMs, line).not.toBeNull();
    expect(r.serverBrokeAtMs, line).not.toBeNull();
    expect(frames.length, line).toBeGreaterThan(120);
    expect(stats.reversals, line).toBe(0);
    // Nothing is shown before the server made it.
    expect(r.shownAtMs - r.serverBrokeAtMs, line).toBeGreaterThanOrEqual(0);
    await expectNoErrors(page, pageLog);
  });
}

test('THE DEVICE IDENTITY IN REAL IndexedDB: the key is kept as a non-extractable CryptoKey, signs after a reload, the persistence request is answered, and two tabs find each other', async ({ page, context, pageLog }) => {
  await openPage(page, '/labs/net/?mode=identity');
  const first = await lab<Record<string, any>>(page, '(l) => ({ ...l.identity, duplicate: l.identity.duplicate(), duplicateEvents: l.identity.duplicateEvents() })');
  await saveScreenshot(page, 'netcode-client', 'identity-first-load');
  await page.reload();
  await page.waitForFunction(() => (window as any).__netLab?.identity != null, undefined, { timeout: 30_000 });
  const second = await lab<Record<string, any>>(page, '(l) => ({ ...l.identity, duplicate: l.identity.duplicate(), duplicateEvents: l.identity.duplicateEvents() })');
  // A second tab of the same profile.
  const other = await context.newPage();
  await other.goto(page.url());
  await other.waitForFunction(() => (window as any).__netLab?.identity != null, undefined, { timeout: 30_000 });
  await page.waitForFunction(() => (window as any).__netLab.identity!.duplicate(), undefined, { timeout: 15_000 });
  const firstTab = await lab<Record<string, any>>(page, '(l) => ({ duplicate: l.identity.duplicate(), events: l.identity.duplicateEvents() })');
  const secondTab = await other.evaluate(() => ({ duplicate: (window as any).__netLab.identity!.duplicate(), accountId: (window as any).__netLab.identity!.accountId, created: (window as any).__netLab.identity!.created }));
  const line =
    `first load: created ${first.created}, account ${first.accountId}, signature verified ${first.signatureVerified}; the stored private key: CryptoKey ${first.stored?.isCryptoKey}, type ${first.stored?.type}, extractable ${first.stored?.extractable}, export "${first.stored?.exportRefused}"; ` +
    `storage persisted ${first.persisted}, ephemeral ${first.ephemeral}, warn before the first ship ${first.mustWarn}; AFTER A RELOAD: created ${second.created}, the same account ${second.accountId === first.accountId}, signature verified ${second.signatureVerified}, extractable ${second.stored?.extractable}; ` +
    `TWO TABS: the first tab knows of a duplicate ${firstTab.duplicate} (${firstTab.events} event(s)), the second ${secondTab.duplicate}, the second holds the same account ${secondTab.accountId === first.accountId} without creating one (${!secondTab.created})`;
  console.log(line);
  expect(first.created, line).toBe(true);
  expect(first.signatureVerified, line).toBe(true);
  expect(first.stored, line).toMatchObject({ isCryptoKey: true, type: 'private', extractable: false });
  expect(first.stored.exportRefused, line).not.toBeNull();
  expect(second.created, line).toBe(false);
  expect(second.accountId, line).toBe(first.accountId);
  expect(second.signatureVerified, line).toBe(true);
  expect(second.stored, line).toMatchObject({ isCryptoKey: true, extractable: false });
  // What the browser answered to the persistence request decides the warning (and nothing else does).
  expect(first.mustWarn, line).toBe(first.ephemeral !== null);
  expect(first.ephemeral === null, line).toBe(first.persisted);
  expect(firstTab.duplicate, line).toBe(true);
  expect(secondTab.accountId, line).toBe(first.accountId);
  expect(secondTab.created, line).toBe(false);
  await expectNoErrors(page, pageLog);
  await other.close();
});

test('A REALLY HIDDEN TAB FOR 60 s KEEPS THE BURN: no animation frame comes, the session lives on its worker timers, the server burns on, and the returning tab takes one fresh island', async ({ page, context, pageLog }) => {
  test.setTimeout(240_000);
  await openPage(page, '/labs/net/?mode=burn&rtt=150', { timeoutMs: 120_000 });
  await page.waitForFunction(() => (window as any).__netLab.ready && (window as any).__netLab.flightSeconds >= 4, undefined, { timeout: 60_000 });
  const before = await lab<Record<string, any>>(page, '(l) => l.server()');
  // HOW A TAB IS REALLY HIDDEN UNDER THE HARNESS (builder 6). Two batches of builder 5 waited 15 s behind another
  // tab, headless and in a window, and the page stayed 'visible': Playwright switches FOCUS EMULATION on for
  // every page it drives (`Emulation.setFocusEmulationEnabled`: "simulate a focused and active page"), and an
  // emulated-active page is never hidden, whatever is in front of it. So: (1) the emulation is switched off for
  // this page over the DevTools protocol and another tab is brought to the front, as a player leaves a tab;
  // (2) if the page still reads 'visible', its window is minimised (`Browser.setWindowBounds`). The line says
  // which of the two hid it; if neither does, the test fails here and says so.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  const other = await context.newPage();
  await other.goto('about:blank');
  await other.bringToFront();
  const isHidden = (ms: number): Promise<boolean> =>
    page.waitForFunction(() => document.visibilityState === 'hidden', undefined, { timeout: ms, polling: 250 }).then(
      () => true,
      () => false,
    );
  let hiddenBy = 'another tab in front, focus emulation off';
  let minimised: number | null = null;
  if (!(await isHidden(8_000))) {
    const { windowId } = (await cdp.send('Browser.getWindowForTarget')) as { windowId: number };
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
    minimised = windowId;
    hiddenBy = 'its window minimised (another tab in front with focus emulation off did not hide it)';
    expect(await isHidden(8_000), 'the page reads visible behind another tab with focus emulation off AND in a minimised window: a tab cannot be hidden under this harness').toBe(true);
  }
  const hiddenAt = Date.now();
  // (Sixty seconds of the wall clock, read on the page's own record of its visibility; a timer of a hidden page fires once a second.)
  await page.waitForFunction(() => {
    const v = (window as any).__netLab.hidden().visibility;
    const last = v[v.length - 1]!;
    return last.state === 'hidden' && performance.timeOrigin + performance.now() - last.wallMs >= 60_000;
  }, undefined, { timeout: 120_000, polling: 1000 });
  const during = await lab<Record<string, any>>(page, '(l) => l.server()');
  const whileHidden = await lab<Record<string, any>>(page, '(l) => l.hidden()');
  if (minimised !== null) await cdp.send('Browser.setWindowBounds', { windowId: minimised, bounds: { windowState: 'normal' } });
  await page.bringToFront();
  await page.waitForFunction(() => document.visibilityState === 'visible', undefined, { timeout: 15_000, polling: 250 });
  const frames0 = await lab<number>(page, '(l) => l.net().frames');
  await page.waitForFunction((n) => (window as any).__netLab.net()!.frames > n + 180, frames0, { timeout: 30_000 });
  const after = await lab<Record<string, any>>(page, '(l) => l.server()');
  const report = await lab<Record<string, any>>(page, '(l) => l.hidden()');
  const stats = await lab<Record<string, any>>(page, '(l) => l.net()');
  const linkWhileHidden = (report.link as { wallMs: number; state: string }[]).filter((x) => x.wallMs >= report.visibility[1].wallMs && x.wallMs <= during.wallMs).map((x) => x.state);
  const line =
    `HIDDEN BY ${hiddenBy}; hidden for ${((Date.now() - hiddenAt) / 1000).toFixed(0)} s (the page's own record:${report.visibility.map((v: { state: string }) => v.state).join(' > ')}); animation frames while hidden ${whileHidden.framesWhileHidden}; session timers that ran while hidden ${whileHidden.timersWhileHidden}, the longest gap between two ${whileHidden.longestTimerGapMs.toFixed(0)} ms; ` +
    `link states while hidden [${linkWhileHidden.join(', ')}], sockets opened in all ${report.sockets}; THE SERVER'S CRAFT: throttle ${before.vessel.throttle} before, ${during.vessel.throttle} after 60 s hidden, ${after.vessel.throttle} after the return; speed ${before.vessel.speed.toFixed(1)} > ${during.vessel.speed.toFixed(1)} > ${after.vessel.speed.toFixed(1)} m/s; ` +
    `after the return: islands entered ${report.enters}, resyncs asked ${report.resyncs}, corrections ${stats.corrections.count}, RESYNCED ${stats.corrections.resynced}, reversals ${stats.reversals}, link ${stats.messages ? 'up' : ''}`;
  console.log(line);
  await saveScreenshot(page, 'netcode-client', 'hidden-tab-after-return');
  // IT WAS HIDDEN: the browser gave it next to no animation frame in a minute.
  expect(whileHidden.framesWhileHidden, line).toBeLessThan(10);
  // THE SESSION LIVED: its timers ran from the worker, never a second apart, and the link never left 'online' on its one socket.
  expect(whileHidden.timersWhileHidden, line).toBeGreaterThan(100);
  expect(whileHidden.longestTimerGapMs, line).toBeLessThan(1500);
  expect(linkWhileHidden.filter((s) => s !== 'online'), line).toEqual([]);
  expect(report.sockets, line).toBe(1);
  // THE BURN WAS KEPT: the server's throttle stood open and its craft gained speed all the while.
  expect(during.vessel.throttle, line).toBe(1);
  expect(after.vessel.throttle, line).toBe(1);
  expect(during.vessel.speed - before.vessel.speed, line).toBeGreaterThan(20);
  // THE RETURNING TAB TOOK ONE FRESH ISLAND (13.6: never by fast-forward).
  expect(report.resyncs, line).toBe(1);
  expect(report.enters, line).toBe(2);
  expect(stats.reversals, line).toBe(0);
  await expectNoErrors(page, pageLog);
  await other.close();
});
