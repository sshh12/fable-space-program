/**
 * THE MENU PATH of the game in real Chrome on the discrete GPU (app-integration-1): the page without `?scenario=`
 * is the gate, the title over the live scene, the hub and its screens, and a flight where the transit hands it
 * over (src/app/menu.ts over src/shell), on the page's local universe (a `LocalSession`).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/app/menu.spec.ts --project=functional
 *
 * Screenshots: out/screens/app-integration-1/ (every one is looked at; docs/handoff/app-integration-1.md).
 */
import type { APIRequestContext, Page } from '@playwright/test';
import type { LoadingReport } from '../../../src/app/loading';
import { appUrl, assertDiscreteGpu, assertRealImage, expect, expectNoErrors, openPage, saveScreenshot, test } from '../harness';

test.setTimeout(12 * 60_000);

const BOOT_MS = 300_000;
const SHOTS = 'app-integration-1';

interface MenuHooks {
  state: string;
  main: string;
  focus: string | null;
  practice: boolean;
  spawn: string;
  modal: string | null;
  owns: boolean;
  opening: string;
  flown: string | null;
  context: string;
  homeSite: string;
  homePad: string;
  hero: { subject: string; gliding: boolean; arriving: boolean };
  transit: { u: number; holding: boolean; acknowledged: boolean; site: string; pad: string } | null;
  lastTransit: { steps: number[]; bounds: number[]; frameMs: number[]; handOverEv: number; handOverTarget: number; site: string; pad: string } | null;
}

const hooks = (page: Page): Promise<MenuHooks> => page.evaluate(() => window.__menu!.hooks() as unknown as MenuHooks);
const waitMain = (page: Page, main: string, timeout = 60_000): Promise<unknown> => page.waitForFunction((m) => (window.__menu?.hooks() as { main?: string } | undefined)?.main === m, main, { polling: 100, timeout });
const waitState = (page: Page, state: string, timeout = 60_000): Promise<unknown> => page.waitForFunction((s) => (window.__menu?.hooks() as { state?: string } | undefined)?.state === s, state, { polling: 100, timeout });
const settle = (page: Page, frames = 40): Promise<void> => page.evaluate((n) => window.__test!.waitFrames(n), frames);
/**
 * The camera has arrived at the screen's hero: no glide, and the exposure where the screen wants it. (Not "the
 * renderer is idle": a turntable that turns streams ground for as long as it turns.) A camera that does not
 * arrive fails with what the host says of it.
 */
async function heroSettled(page: Page): Promise<void> {
  try {
    await page.waitForFunction(() => {
      const h = (window.__menu!.hooks() as { hero: { gliding: boolean; arriving: boolean } }).hero;
      return !h.gliding && !h.arriving;
    }, undefined, { polling: 200, timeout: 60_000 });
  } catch {
    const h = await hooks(page);
    const exposure = await page.evaluate(() => window.__app!.exposure());
    throw new Error(`the menu's camera did not arrive at ${h.state}: hero ${JSON.stringify(h.hero)}, exposure EV ${exposure.ev100.toFixed(2)} for a target of ${exposure.targetEv100.toFixed(2)}`);
  }
  await settle(page, 30);
}

async function shoot(page: Page, name: string): Promise<void> {
  const shot = await saveScreenshot(page, SHOTS, name);
  assertRealImage(shot.stats, name);
}

/**
 * The query of the menu path. The menu's universe is the definitions' scenario whose start enters no craft; a
 * library that has none yet is opened on its mission scenario, by name (`&menuscenario=`), and the test says so.
 */
async function menuQuery(request: APIRequestContext): Promise<{ query: string; empty: boolean }> {
  const index = (await (await request.get(appUrl('/defs/index.json'))).json()) as { files: string[] };
  const ids = index.files.filter((f) => f.startsWith('scenarios/')).map((f) => f.replace(/^scenarios\//, '').replace(/\.json$/, ''));
  for (const id of ids.sort()) {
    const s = (await (await request.get(appUrl(`/defs/scenarios/${id}.json`))).json()) as { start: { kind: string } };
    if (s.start.kind === 'none') return { query: 'mute=1', empty: true };
  }
  console.log('the definitions have no scenario whose start enters no craft: the menu is opened on lunar-direct (its craft stands on the home pad)');
  return { query: 'mute=1&menuscenario=lunar-direct', empty: false };
}

const state = async (page: Page): Promise<{ activeVesselId: string | null; vessels: { id: string; name: string }[] }> =>
  page.evaluate(() => {
    const s = window.__test!.state()!;
    return { activeVesselId: s.activeVesselId, vessels: s.vessels.map((v) => ({ id: v.id, name: v.name })) };
  });

/** Press a key and say where the menu stands afterwards (the flow below is read from the log when it goes another way). */
async function key(page: Page, code: string, expectState?: string): Promise<MenuHooks> {
  await page.keyboard.press(code);
  if (expectState) await waitState(page, expectState, 30_000).catch(async () => Promise.reject(new Error(`after ${code} the menu is at ${JSON.stringify((await hooks(page)).state)} (focus ${(await hooks(page)).focus}, card ${(await hooks(page)).modal}), not at ${expectState}`)));
  await settle(page, 6);
  const h = await hooks(page);
  console.log(`  ${code} -> ${h.state}, focus ${h.focus}${h.modal ? `, card ${h.modal}` : ''}, spawn ${h.spawn}`);
  return h;
}

test('by keyboard from the title to the pad: craft, pad, briefing, the transit, the hand-over; the flight menu; leaving; the ship is in My Ships and is resumed', async ({ page, pageLog, request }) => {
  const { query, empty } = await menuQuery(request);
  await openPage(page, `/?${query}`, { timeoutMs: BOOT_MS });
  await assertDiscreteGpu(page);
  const before = await state(page);
  console.log(`before the launch: seated in ${before.activeVesselId}, ${before.vessels.length} vessel(s); the universe is ${empty ? 'empty' : 'the mission scenario with its craft on the home pad'}`);

  // Title, hub, Launch, the craft, the pad, the briefing, commit.
  await key(page, 'Enter', 'hub/play');
  await key(page, 'Enter', 'deploy/vehicle');
  await heroSettled(page);
  await shoot(page, 'deploy-vehicle');
  await key(page, 'Enter', 'deploy/pad');
  await heroSettled(page);
  await shoot(page, 'deploy-pad');
  const atPad = await key(page, 'Enter', 'deploy/briefing');
  await heroSettled(page);
  await shoot(page, 'deploy-briefing');
  expect(atPad.context).toBe('menu');
  // From here every frame's main-thread breakdown is kept: the transit may not stall (ARCHITECTURE 23), and a
  // frame that does is named below by what it was made of.
  await page.evaluate(() => {
    window.__app!.resetCpu();
    // Tasks of 50 ms or more on the main thread from here on, whoever runs them (a frame of the loop is one kind;
    // a promise's continuation outside a frame, a worker's message, a timer are others the frame's own timing cannot see).
    const w = window as unknown as { __longTasks: { at: number; ms: number }[]; __launchAt: number };
    w.__longTasks = [];
    w.__launchAt = performance.now();
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__longTasks.push({ at: e.startTime - w.__launchAt, ms: e.duration });
    }).observe({ entryTypes: ['longtask'] });
  });
  await page.keyboard.press('Enter');
  await waitMain(page, 'transit', 30_000);
  expect((await hooks(page)).context, 'the transit has its own key table').toBe('transit');
  // The transit: about ten seconds, with a holding drift while a gate is open; then the flight's rigs have the view.
  await page.waitForFunction(() => ((window.__menu!.hooks() as { transit: { u: number } | null }).transit?.u ?? 1) > 0.35, undefined, { polling: 50, timeout: 60_000 });
  await waitMain(page, 'flight', 180_000);
  const flight = await hooks(page);
  const t = flight.lastTransit!;
  const slowest = await page.evaluate(() => window.__app!.cpuSlowest().slice(0, 3));
  for (const f of slowest) {
    const parts = (o: Record<string, number>, min: number): string => Object.entries(o).filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
    console.log(`  slow frame ${f.frame}: ${f.total.toFixed(1)} ms on the main thread; stages ${parts(f.stages, 0.5)}; hooks ${parts(f.hooks, 0.5)}; ${f.note}`);
  }
  const worst = Math.max(...t.frameMs);
  const long = t.frameMs.map((ms, i) => ({ i, ms })).filter((f) => f.ms >= 33);
  let at = 0;
  const longAt = long.map((f) => `frame ${f.i} of ${t.frameMs.length} (${(t.frameMs.slice(0, f.i).reduce((a, b) => a + b, 0) / 1000).toFixed(2)} s into the transit): ${f.ms.toFixed(1)} ms`);
  for (const ms of t.frameMs) at += ms;
  const tasks = await page.evaluate(() => (window as unknown as { __longTasks: { at: number; ms: number }[] }).__longTasks);
  console.log(`  the transit took ${(at / 1000).toFixed(2)} s; display intervals of 33 ms or more: ${longAt.join('; ') || 'none'}`);
  console.log(`  main-thread tasks of 50 ms or more since the launch key: ${tasks.map((x) => `${x.ms.toFixed(0)} ms at ${(x.at / 1000).toFixed(2)} s`).join('; ') || 'none'}`);
  const over = t.steps.filter((s, i) => s > t.bounds[i]! * 1.05 + 0.5).length;
  console.log(`transit to ${t.site}/${t.pad}: ${t.steps.length} frames, the worst ${worst.toFixed(1)} ms, ${t.frameMs.filter((x) => x >= 33).length} of 33 ms or more; ${over} steps over the path's bound; exposure at the hand-over EV ${t.handOverEv.toFixed(2)} for a meter of ${t.handOverTarget.toFixed(2)}`);
  expect(over, "the camera's steps stay on the path").toBe(0);
  expect(flight.owns, 'the flight has the view').toBe(false);
  expect(flight.context).toBe('flight');
  expect(flight.flown, 'the shell named the craft that is flown').not.toBeNull();
  const seated = await state(page);
  expect(seated.activeVesselId, 'the pilot sits in the craft the launch seated').toBe(flight.flown);
  expect(await page.evaluate(() => window.__app!.hudVisible()), 'the HUD comes with the flight').toBe(true);
  await page.waitForFunction(() => !window.__app!.viewBlending(), undefined, { timeout: 20_000 });
  await settle(page, 90);
  expect(await page.evaluate(() => window.__app!.viewMode())).toBe('chase');
  await shoot(page, 'flight-handover');
  // The graphics profile that was started before the title is the one in force in flight (read back).
  const g = await page.evaluate(() => window.__graphics!());
  console.log(`graphics in flight: preset ${g.state?.preset}, cap ${g.applied?.pixelCap} MP, render scale ${g.governor.renderScale.toFixed(3)}`);
  expect(g.applied).not.toBeNull();

  // Esc: the flight menu over the live flight (nothing pauses); "Leave the flight".
  const ut0 = await page.evaluate(() => window.__test!.state()!.ut);
  let h = await key(page, 'Escape', 'flightMenu');
  expect(h.context).toBe('menu');
  await settle(page, 30);
  expect(await page.evaluate(() => window.__test!.state()!.ut), 'the clock runs under the flight menu').toBeGreaterThan(ut0);
  await shoot(page, 'flight-menu');
  for (let i = 0; i < 8 && h.focus !== 'fm-leave'; i++) h = await key(page, 'ArrowDown');
  expect(h.focus).toBe('fm-leave');
  await page.keyboard.press('Enter');
  await waitMain(page, 'hub', 60_000).catch(async () => Promise.reject(new Error(`the leave did not come back to the hub: ${JSON.stringify(await hooks(page))}`)));
  await heroSettled(page);
  const left = await state(page);
  console.log(`after the leave: seated in ${left.activeVesselId}; vessels ${left.vessels.map((v) => v.name).join(', ')}`);
  expect(left.activeVesselId, 'the seat is left').toBeNull();
  expect(await page.evaluate(() => window.__app!.hudVisible())).toBe(false);
  await shoot(page, 'after-leave-hub');

  // The craft was never flown (no control was touched): it is not one of the account's ships, as the flight
  // menu said ("it waits on its pad until you launch again ... it is not kept in My Ships").
  const ships = (await page.evaluate(() => window.__test!.stores!()))!.ships;
  console.log(`My Ships: ${ships.map((s) => `${s.name} (${s.vesselId}, ${s.situation}, ${s.sessionState})`).join('; ') || 'none'}`);
  expect(ships.map((s) => s.vesselId)).not.toContain(flight.flown);
  await expectNoErrors(page, pageLog);
});

/** The keys from the title to a flight on a pad (the flow of the test above, without its pictures); the craft that is flown. */
async function toThePad(page: Page): Promise<string> {
  await key(page, 'Enter', 'hub/play');
  await key(page, 'Enter', 'deploy/vehicle');
  await key(page, 'Enter', 'deploy/pad');
  await key(page, 'Enter', 'deploy/briefing');
  await page.keyboard.press('Enter');
  await waitMain(page, 'flight', 240_000);
  await page.waitForFunction(() => !window.__app!.viewBlending(), undefined, { timeout: 20_000 });
  const flown = (await hooks(page)).flown;
  expect(flown).not.toBeNull();
  return flown!;
}

/** Esc, "Leave the flight": back at the hub with the seat left. */
async function leaveTheFlight(page: Page): Promise<void> {
  let h = await key(page, 'Escape', 'flightMenu');
  for (let i = 0; i < 8 && h.focus !== 'fm-leave'; i++) h = await key(page, 'ArrowDown');
  expect(h.focus).toBe('fm-leave');
  await page.keyboard.press('Enter');
  await waitMain(page, 'hub', 60_000);
  await heroSettled(page);
}

test('leave and resume a parked ship: My Ships lists the ship that was left on its pad, Enter resumes it, the view flies to it and the flight has it again', async ({ page, pageLog, request }) => {
  const { query } = await menuQuery(request);
  await openPage(page, `/?${query}`, { timeoutMs: BOOT_MS });
  await assertDiscreteGpu(page);
  const flown = await toThePad(page);
  // The craft is FLOWN: the throttle lever is moved and closed again (a live input; nothing ignites before the
  // first stage). A craft that was never flown is not kept (the test above); this one is, on its pad.
  await page.keyboard.down('ShiftLeft');
  await page.waitForFunction(() => window.__app!.lever() > 0.05, undefined, { polling: 50, timeout: 10_000 });
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.press('KeyX');
  await page.waitForFunction((id) => window.__test!.stores!()!.ships.some((s) => s.vesselId === id), flown, { polling: 100, timeout: 10_000 }).catch(async () => Promise.reject(new Error(`the craft that was flown is not among the ships: ${JSON.stringify((await page.evaluate(() => window.__test!.stores!()))!.ships.map((s) => s.vesselId))}; lever ${await page.evaluate(() => window.__app!.lever())}`)));
  const mission = await page.evaluate(() => ({ milestones: window.__test!.milestones().length, cheat: window.__test!.state()!.cheatCounter, target: window.__test!.state()!.readouts.target }));
  console.log(`the launched craft: ${JSON.stringify(mission)}`);
  await leaveTheFlight(page);
  let h = await key(page, 'KeyE');
  h = await key(page, 'KeyE', 'hub/ships');
  for (let i = 0; i < 6 && h.focus !== `ship-${flown}`; i++) h = await key(page, 'ArrowDown');
  expect(h.focus, 'the ship that was flown is in the list').toBe(`ship-${flown}`);
  await heroSettled(page);
  await shoot(page, 'my-ships');
  // The shell offers a resume only while its lobby's link is 'online' (src/shell/shell.ts `linkUp`); the page's
  // lobby is the local universe, whose link is 'local' (request shell-menu-10).
  expect((await page.locator('[data-testid="ship-detail"]').textContent()) ?? '', 'My Ships offers the resume on the local universe (request shell-menu-10)').not.toMatch(/cannot be reached/i);
  await page.keyboard.press('Enter');
  await waitMain(page, 'flight', 120_000).catch(async () => Promise.reject(new Error(`the resume did not reach the flight: ${JSON.stringify(await hooks(page))}`)));
  expect((await state(page)).activeVesselId, 'the pilot sits in the resumed ship').toBe(flown);
  expect(await page.evaluate(() => window.__app!.hudVisible())).toBe(true);
  await settle(page, 240);
  await shoot(page, 'flight-resumed');
  await expectNoErrors(page, pageLog);
});

test('the menu path: the boot reports its steps, the title stands over the live planet, a key opens the hub, every tab has its screen', async ({ page, pageLog, request }) => {
  const { query } = await menuQuery(request);
  const t0 = Date.now();
  await openPage(page, `/?${query}`, { timeoutMs: BOOT_MS });
  const bootS = (Date.now() - t0) / 1000;
  await assertDiscreteGpu(page);
  expect(await page.evaluate(() => document.documentElement.dataset['path'])).toBe('menu');
  // No loading screen and no boot screen: the shell's title has the page.
  expect(await page.locator('#boot-splash').count()).toBe(0);
  expect(await page.locator('[data-app-loading]').count()).toBe(0);
  const boot = (await page.evaluate(() => window.__boot!())) as LoadingReport;
  console.log(`menu boot: ${bootS.toFixed(1)} s to ready; steps: ${boot.steps.map((s) => `${s.id} ${((s.startMs ?? 0) / 1000).toFixed(1)}->${((s.endMs ?? 0) / 1000).toFixed(1)} s${s.total !== null ? ` ${s.done}/${s.total}` : ''}`).join('; ')}`);
  expect(boot.active, 'the boot is over').toBe(false);
  for (const s of boot.steps) expect(s.state, `boot step ${s.id}`).toBe('done');
  let h = await hooks(page);
  expect(h.main).toBe('title');
  expect(h.opening, 'the opening move is over').toBe('done');
  expect(h.owns).toBe(true);
  expect(h.context).toBe('menu');
  await expect(page.locator('[data-testid="begin"]')).toBeVisible();
  expect(await page.evaluate(() => window.__test!.sessionKind)).toBe('local');
  expect((await page.evaluate(() => window.__test!.stores!()))?.link.state).toBe('local');
  // The graphics profile of this adapter was started before the title and is the one the renderer has in force
  // (a clean profile: nothing stored, so the starting preset of the adapter's class, and a calibration is due).
  const g = await page.evaluate(() => window.__graphics!());
  console.log(`graphics at the title: ${JSON.stringify({ state: g.state, pixelCap: g.applied?.pixelCap, governor: g.governor })}`);
  expect(g.started, 'the page started a graphics profile').toBe(true);
  expect(g.applied, 'a profile is in force in the renderer').not.toBeNull();
  expect(g.state!.origin).toBe('seed');
  expect(g.state!.calibrationDue).toBe('firstRun');
  expect(g.state!.stale).toContain('notCalibrated');
  await heroSettled(page);
  await shoot(page, 'menu-title');

  // Any key: the hub, on Play.
  await page.keyboard.press('Enter');
  await waitMain(page, 'hub');
  await heroSettled(page);
  h = await hooks(page);
  console.log(`hub: state ${h.state}, focus ${h.focus}`);
  await shoot(page, 'menu-hub-play');

  // E steps through the tabs; each has its screen.
  const seen: string[] = [h.state];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('KeyE');
    await settle(page, 10);
    await heroSettled(page);
    const s = (await hooks(page)).state;
    if (seen.includes(s)) break;
    seen.push(s);
    await shoot(page, `menu-${s.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`);
  }
  console.log(`tabs: ${seen.join(', ')}`);
  expect(seen.length, 'the hub has its six tabs').toBeGreaterThanOrEqual(6);
  await expectNoErrors(page, pageLog);
});
