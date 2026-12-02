/**
 * The look of the menu's backdrop, CHOSEN BY LOOKING (lead decision of the fourth round: a menu must be usable at
 * any local time, and a black rectangle is not a hero). This spec asserts nothing about the look: it saves the
 * same screen under a row of exposures and framings (the lab's `tune`), so that the values the menu ships with
 * (src/camera/menuRigs.ts `MENU_EXPOSURE`, the night hold) are picked from pictures, and can be picked again when
 * the render core's display look changes. Skipped unless EXPLORE=1.
 *
 *   EXPLORE=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu/explore.spec.ts --project=functional
 *
 * Pictures: out/screens/shell-menu/explore-<what>-<value>.png.
 */
import { expectNoErrors, saveScreenshot, test } from '../harness';
import { heroSettled, openLab, press, settle, waitModal, waitState } from './menuPage';

test.setTimeout(30 * 60_000);
test.skip(process.env['EXPLORE'] !== '1', 'EXPLORE=1 records the exposure and framing rows');

type Tune = Record<string, number | null>;
type Page = import('@playwright/test').Page;

const tune = (page: Page, patch: Tune): Promise<unknown> => page.evaluate((p) => window.__shell!.tune(p), patch);
const ev = (page: Page): Promise<{ ev100: number; targetEv100: number }> => page.evaluate(() => window.__shell!.exposure());

/** Hold the screen under `patch` until the exposure has arrived and the picture is still; save it. */
async function look(page: Page, name: string, patch: Tune, log: string[]): Promise<void> {
  await tune(page, { rateEvPerS: 30, ...patch });
  await heroSettled(page, 20);
  // Until the exposure rests (under the meter a drifting scene never rests to the last hundredth: then long enough).
  await page
    .waitForFunction(
      () => {
        const w = window as unknown as { __evWas?: number };
        const now = window.__shell!.exposure().ev100;
        const still = w.__evWas !== undefined && Math.abs(now - w.__evWas) < 0.01;
        w.__evWas = now;
        return still;
      },
      undefined,
      { timeout: 25_000, polling: 400 },
    )
    .catch(() => undefined);
  await settle(page, 30);
  const e = await ev(page);
  log.push(`${name}: ev ${e.ev100.toFixed(2)} (the meter's ${e.targetEv100.toFixed(2)})`);
  await saveScreenshot(page, 'shell-menu', `explore-${name}`);
}

test('the menu orbit, the night site, the night pad and the stages under a row of exposures', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  await openLab(page, '&queue=free&padhour=23');
  // The title and the hub: the limb from the menu orbit.
  await look(page, 'title-meter', { earthEv: null }, log);
  for (const v of [9, 10.5, 12, 13.5]) await look(page, `title-ev${v}`, { earthEv: v }, log);
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'KeyE', 'hub/hangar');
  await press(page, 'KeyE', 'hub/ships');
  await look(page, 'earth-meter', { earthEv: null }, log);
  for (const v of [9, 10.5, 12, 13.5]) await look(page, `earth-ev${v}`, { earthEv: v }, log);
  await tune(page, { earthEv: 11 });
  // The stages apart, by night.
  await press(page, 'KeyQ', 'hub/hangar');
  await press(page, 'KeyX');
  await page.waitForFunction(() => window.__shell!.hero().explode === 1, undefined, { timeout: 10_000 });
  for (const v of [0, -1.5, -3, -4.5]) await look(page, `stages-night-bias${v}`, { stagesNightBiasEv: v }, log);
  await press(page, 'KeyX');
  // The site from above, by night.
  await press(page, 'KeyQ', 'hub/play', 'launch');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await look(page, 'site-night-meter', { siteNightEv: null }, log);
  for (const v of [8, 5, 2, -1, -4]) await look(page, `site-night-ev${v}`, { siteNightEv: v }, log);
  for (const span of [0.25, 0.15]) await look(page, `site-night-span${span}-ev2`, { siteNightEv: 2, siteSpan: span }, log);
  await tune(page, { siteSpan: 0.4, siteNightEv: 2 });
  // One pad by night: the briefing, at three distances.
  await press(page, 'Enter', 'deploy/briefing');
  await look(page, 'pad-night-1900-meter', { padNightEv: null, nightHoldRadius: 1900, nightHoldAltitude: 600 }, log);
  for (const [r, h] of [
    [1900, 600],
    [1000, 320],
    [600, 200],
    [380, 150],
  ] as const) {
    for (const v of [11, 8, 5, 2]) await look(page, `pad-night-${r}-ev${v}`, { padNightEv: v, nightHoldRadius: r, nightHoldAltitude: h }, log);
  }
  console.log(`[explore night]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});

test('the site by day at three heights, and the whole dive by day and by night', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  const dive = async (light: string): Promise<void> => {
    // The ready card's flight: the WHOLE dive from the menu orbit.
    await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
    await press(page, 'Enter', 'deploy/pad', 'pad-*');
    await press(page, 'Enter', 'deploy/briefing');
    await press(page, 'Enter');
    await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued');
    await press(page, 'Escape', 'deploy/pad');
    await press(page, 'Escape', 'deploy/vehicle');
    await press(page, 'Escape', 'hub/play');
    await heroSettled(page, 120);
    await page.evaluate(() => window.__shell!.fixture.advance(120));
    await waitModal(page, 'padReady');
    await press(page, 'Enter', 'transit');
    for (const u of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.95]) {
      await page.waitForFunction((at) => (window.__shell!.transit()?.u ?? 1) >= at || window.__shell!.hooks().main === 'flight', u, { timeout: 60_000, polling: 'raf' });
      const e = await ev(page);
      log.push(`dive-${light}-u${u}: ev ${e.ev100.toFixed(2)} (the meter's ${e.targetEv100.toFixed(2)})`);
      await saveScreenshot(page, 'shell-menu', `explore-dive-${light}-u${u}`);
    }
    await waitState(page, 'flight');
  };
  await openLab(page, '&queue=full&padhour=12&tune=earthEv:11');
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  for (const span of [0.4, 0.25, 0.15]) await look(page, `site-day-span${span}`, { siteSpan: span }, log);
  await tune(page, { siteSpan: 0.4, rateEvPerS: 2.5 });
  await press(page, 'Escape', 'deploy/vehicle');
  await press(page, 'Escape', 'hub/play', 'launch');
  await dive('day');
  await openLab(page, '&queue=full&padhour=23&tune=earthEv:11,siteNightEv:2,padNightEv:8,nightHoldRadius:1000,nightHoldAltitude:320');
  await press(page, 'Enter', 'hub/play', 'launch');
  await dive('night');
  console.log(`[explore dive]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});

test('the whole dive AS SHIPPED, by day and by night: ten frames of each, from the menu orbit to the pad', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  for (const [light, hour] of [
    ['day', 12],
    ['night', 23],
  ] as const) {
    // No value is changed on the page: the exposures, the hold and the map are the shipped ones.
    await openLab(page, `&queue=full&padhour=${hour}`);
    await press(page, 'Enter', 'hub/play', 'launch');
    await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
    await press(page, 'Enter', 'deploy/pad', 'pad-*');
    await press(page, 'Enter', 'deploy/briefing');
    await press(page, 'Enter');
    await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued');
    await press(page, 'Escape', 'deploy/pad');
    await press(page, 'Escape', 'deploy/vehicle');
    await press(page, 'Escape', 'hub/play');
    await heroSettled(page, 120);
    await page.evaluate(() => window.__shell!.fixture.advance(120));
    await waitModal(page, 'padReady');
    await press(page, 'Enter', 'transit');
    for (const u of [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95]) {
      await page.waitForFunction((at) => (window.__shell!.transit()?.u ?? 1) >= at || window.__shell!.hooks().main === 'flight', u, { timeout: 60_000, polling: 'raf' });
      const e = await ev(page);
      const map = await page.evaluate(() => {
        const m = document.querySelector<SVGSVGElement>('[data-testid="site-map"]');
        return { map: m ? Number(m.style.opacity || '0') : null, scale: document.querySelector('[data-testid="map-scale"]')?.textContent ?? '' };
      });
      log.push(`shipped-dive-${light}-u${u}: ev ${e.ev100.toFixed(2)} (the meter's ${e.targetEv100.toFixed(2)}), map ${map.map}, scale "${map.scale}"`);
      await saveScreenshot(page, 'shell-menu', `explore-shipped-dive-${light}-u${u}`);
    }
    await waitState(page, 'flight');
  }
  console.log(`[explore shipped dive]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});

test('the Hangar by night AS SHIPPED, turned in twelve steps: where the floodlights stand against the stack', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  // Less motion: the turntable does not drift, so each picture is one bearing.
  await openLab(page, '&queue=free&padhour=23&reduced=1');
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'KeyE', 'hub/hangar');
  await heroSettled(page, 60);
  for (let i = 0; i < 12; i++) {
    const e = await ev(page);
    log.push(`hangar-night-turn${i}: ev ${e.ev100.toFixed(2)} (the meter's ${e.targetEv100.toFixed(2)})`);
    await saveScreenshot(page, 'shell-menu', `explore-hangar-night-turn${i}`);
    await page.keyboard.press('KeyL');
    await settle(page, 90);
  }
  console.log(`[explore hangar night]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});

test("the hub's Earth: the lit planet at the dawn line under rows of exposures, places and framings, at four times of the day", async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  await openLab(page, '&queue=free&padhour=12');
  // The exposure: the meter's own, and a row around a sunlit globe's.
  await look(page, 'earth-title-meter', { earthEv: null }, log);
  for (const v of [11.5, 12.5, 13.5, 14.5]) await look(page, `earth-title-ev${v}`, { earthEv: v }, log);
  await tune(page, { earthEv: 14 });
  await press(page, 'Enter', 'hub/play', 'launch');
  // How far into the day the eye stands, how high, and where the limb goes.
  for (const v of [3, 9, 16, 24]) await look(page, `earth-play-day${v}`, { orbitDayDeg: v }, log);
  await tune(page, { orbitDayDeg: 6 });
  for (const v of [400, 1500, 3000]) await look(page, `earth-play-alt${v}`, { orbitAltitude: v * 1000 }, log);
  await tune(page, { orbitAltitude: 800_000 });
  for (const v of [0.3, 0.55]) await look(page, `earth-play-limb${v}`, { limbAt: v }, log);
  await tune(page, { limbAt: 0.42 });
  for (const v of [0.05, 0.4]) await look(page, `earth-play-dawn${v}`, { dawnAt: v }, log);
  await tune(page, { dawnAt: 0.2 });
  // Behind a reading panel: lower.
  await press(page, 'KeyE', 'hub/hangar');
  await press(page, 'KeyE', 'hub/ships');
  await look(page, 'earth-ships', {}, log);
  await press(page, 'KeyE', 'hub/universe');
  for (const v of [0.5, 0.66, 0.82]) await look(page, `earth-universe-quiet${v}`, { limbAtQuiet: v }, log);
  // Back on Play: the hub opens on the tab it was left on.
  await press(page, 'KeyE', 'hub/settings');
  await press(page, 'KeyE', 'hub/credits');
  await press(page, 'KeyE', 'hub/play', 'launch');
  // The same picture at any time of the universe's day: what turns under the eye is the globe.
  for (const hour of [0, 6, 18]) {
    await openLab(page, `&queue=free&padhour=${hour}`);
    await look(page, `earth-title-hour${hour}`, {}, log);
    await press(page, 'Enter', 'hub/play', 'launch');
    await look(page, `earth-play-hour${hour}`, {}, log);
  }
  console.log(`[explore earth]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});

test('the menu orbit between the meter and the thin line', async ({ page, pageLog }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const log: string[] = [];
  await openLab(page, '&queue=free&padhour=23');
  for (const v of [2, 3.5, 5, 6.5, 8]) await look(page, `title-ev${v}`, { earthEv: v }, log);
  await press(page, 'Enter', 'hub/play', 'launch');
  for (const v of [2, 3.5, 5, 6.5, 8]) await look(page, `play-ev${v}`, { earthEv: v }, log);
  console.log(`[explore orbit]\n${log.join('\n')}`);
  await expectNoErrors(page, pageLog);
});
