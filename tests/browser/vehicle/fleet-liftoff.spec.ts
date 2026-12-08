/**
 * The lift-off of a fleet vehicle FLOWN in the game (not the vehicle lab's posing): the app's direct path with the
 * vehicle's pad scenario, full throttle, the first stage fired; one picture of the chase view five seconds after
 * the clamps let go, and the vessels of the snapshot then (the climbing craft must carry no hold-down clamp; the
 * released clamps stay behind as one landed structure). Skipped unless FLEET_LIFTOFF names the vehicles:
 *
 *   FLEET_LIFTOFF=solstice-kestrel,azimuth-pathfinder node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/vehicle/fleet-liftoff.spec.ts --project=functional
 *
 * Pictures: out/screens/fleet-models/<vehicle>/liftoff-plus5s.png.
 */
import { expect } from '@playwright/test';
import { openPage, saveScreenshot, test, waitIdle } from '../harness';

const vehicles = (process.env.FLEET_LIFTOFF ?? '').split(',').filter((v) => v.length > 0);

test.skip(vehicles.length === 0, 'set FLEET_LIFTOFF to a list of vehicle ids');

test('fleet lift-off flown: no clamp rides on the climbing craft', async ({ page }) => {
  test.setTimeout(Math.max(2, vehicles.length) * 240_000);
  for (const vehicle of vehicles) {
    await openPage(page, `/?scenario=fleet-${vehicle}&mute=1&capturepill=0&pilotlabel=0`, { timeoutMs: 240_000 });
    const ut0 = await page.evaluate(() => window.__test!.state()!.ut);
    await page.evaluate(() => {
      window.__test!.setControls({ throttle: 1 });
      window.__test!.commands!.stage();
    });
    // The clamps let go once the engines give the stack its lift-off thrust (the stage's own delay); five seconds on.
    await page.waitForFunction((t) => (window.__test!.state()?.ut ?? 0) > t, ut0 + 3 + 5, { timeout: 120_000 });
    const vessels = await page.evaluate(() => {
      const s = window.__test!.state()!;
      return s.vessels.map((v) => ({ id: v.id, name: v.name, situation: v.situation, active: v.id === s.activeVesselId, parts: v.parts.length, clamps: v.parts.filter((p) => p.modules.some((m) => m.type === 'launchClamp')).length }));
    });
    console.log(`[${vehicle}] ${JSON.stringify(vessels)}`);
    const active = vessels.find((v) => v.active)!;
    expect(active, `${vehicle}: an active craft`).toBeDefined();
    expect(active.clamps, `${vehicle}: clamps on the climbing craft`).toBe(0);
    await page.evaluate(() => window.__test!.setCameraOrbit(Math.PI / 2, 0.05, 90));
    await waitIdle(page, 30);
    const s = await saveScreenshot(page, `fleet-models/${vehicle}`, 'liftoff-plus5s');
    console.log(`[${vehicle}] ${s.file} mean ${s.stats.meanLuma.toFixed(1)}`);
  }
});
