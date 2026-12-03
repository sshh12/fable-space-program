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
