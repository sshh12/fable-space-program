/**
 * The screens at every tested size, over a bright backdrop (day at the pad) and a dark one (night at the pad):
 * 1280x720, 1920x1080, 2560x1440, 3440x1440 and 3840x2160. At each size and on every screen nothing is clipped
 * (a plate inside the viewport, a bar's content inside the bar, a scrolling box with its cue) and no text is
 * under the brief's floors (body 14 px, labels 12 px, key caps 11 px). The pictures are saved as
 * out/screens/shell-menu/<screen>-<width>x<height>-<day|night>.png and LOOKED AT.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu/gallery.spec.ts --project=functional
 */
import { expect, expectNoErrors, saveScreenshot, test } from '../harness';
import { clipped, heroSettled, openLab, press, settle, smallText, waitModal, waitState } from './menuPage';

test.setTimeout(20 * 60_000);

const SIZES: readonly (readonly [number, number])[] = [
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
  [3840, 2160],
];

for (const [w, h] of SIZES) {
  for (const light of ['day', 'night'] as const) {
    test(`the screens at ${w} x ${h}, ${light}`, async ({ page, pageLog }) => {
      await page.setViewportSize({ width: w, height: h });
      const problems: string[] = [];
      const look = async (name: string): Promise<void> => {
        await settle(page, 40);
        await saveScreenshot(page, 'shell-menu', `${name}-${w}x${h}-${light}`);
        for (const c of await clipped(page)) problems.push(`${name}: ${c}`);
        for (const s of await smallText(page)) problems.push(`${name}: "${s.text}" is ${s.px.toFixed(1)} px`);
      };
      await openLab(page, `&queue=full&padhour=${light === 'day' ? 12 : 23}`);
      await look('title');
      await press(page, 'Enter', 'hub/play', 'launch');
      await look('hub-play');
      await press(page, 'KeyE', 'hub/hangar');
      await heroSettled(page, 60);
      await look('hub-hangar');
      await press(page, 'KeyX');
      await page.waitForFunction(() => window.__shell!.hero().explode === 1, undefined, { timeout: 10_000 });
      await heroSettled(page, 30);
      await look('hub-hangar-stages');
      await press(page, 'KeyX');
      await press(page, 'KeyE', 'hub/ships');
      await look('hub-ships');
      await press(page, 'KeyE', 'hub/universe');
      await look('hub-universe');
      await press(page, 'KeyE', 'hub/settings');
      await look('hub-settings');
      await press(page, 'KeyE', 'hub/credits');
      await look('hub-credits');
      await press(page, 'KeyE', 'hub/play', 'launch');
      await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
      await press(page, 'Enter', 'deploy/pad', 'pad-*');
      await heroSettled(page, 60);
      await look('deploy-pad');
      await press(page, 'Enter', 'deploy/briefing');
      await heroSettled(page, 60);
      await look('deploy-briefing');
      // Every pad is taken: the briefing's primary action becomes the queue; then the chip, then the ready card.
      await press(page, 'Enter');
      await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
      await heroSettled(page, 60);
      await look('launch-queue');
      await press(page, 'Escape', 'deploy/pad');
      await press(page, 'Escape', 'deploy/vehicle');
      await heroSettled(page, 60);
      await look('deploy-vehicle-with-chip');
      await press(page, 'Escape', 'hub/play');
      await page.evaluate(() => window.__shell!.fixture.advance(120));
      await waitModal(page, 'padReady');
      await heroSettled(page, 30);
      await look('modal-pad-ready');
      await press(page, 'Enter', 'transit');
      await page.waitForFunction(() => (window.__shell!.transit()?.u ?? 1) > 0.45 || window.__shell!.hooks().main === 'flight', undefined, { timeout: 60_000 });
      await saveScreenshot(page, 'shell-menu', `transit-${w}x${h}-${light}`);
      await waitState(page, 'flight');
      await settle(page, 60);
      await saveScreenshot(page, 'shell-menu', `flight-${w}x${h}-${light}`);
      await press(page, 'Escape', 'flightMenu', 'fm-resume');
      await look('flight-menu');
      expect(problems).toEqual([]);
      await expectNoErrors(page, pageLog);
    });
  }
}
