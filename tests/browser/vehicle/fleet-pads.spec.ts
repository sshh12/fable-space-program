/**
 * The dressed pads (fleet-pads) in the game: each class's pad by day with its craft standing on it (the game's own
 * pad scenarios: heavy Ka Lae LC-2, medium LC-3, light LC-4), the Madrakah pad of the light scenario at night
 * under its floodlights, a lift-off from a new pad three seconds after the clamps let go (the flame in the
 * deflector), and the Madrakah row from two kilometres (the integration lab on the real terrain). Skipped unless
 * FLEET_PADS is set:
 *
 *   FLEET_PADS=1 node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/vehicle/fleet-pads.spec.ts --project=functional
 *
 * FLEET_PADS=<name>,<name> takes only those groups (day, night, liftoff, row). Pictures: out/screens/fleet-pads/.
 */
import type { Page } from '@playwright/test';
import type { IntegrationLab } from '../../../labs/integration/main';
import { expect, openPage, saveScreenshot, test, waitIdle } from '../harness';

const only = (process.env.FLEET_PADS ?? '').split(',').filter((v) => v.length > 0 && v !== '1');
const wants = (group: string): boolean => only.length === 0 || only.includes(group);

test.skip(!process.env.FLEET_PADS, 'set FLEET_PADS');

/** The game's pad scenario of a vehicle, the HUD off. */
async function openScenario(page: Page, scenario: string): Promise<void> {
  await openPage(page, `/?scenario=${scenario}&mute=1&capturepill=0&pilotlabel=0&hud=0`, { timeoutMs: 240_000 });
}

/** Chase-camera framings (yaw, pitch, distance in m) round the craft on its pad. */
async function shoot(page: Page, name: string, orbits: [number, number, number][]): Promise<void> {
  for (const [i, [yaw, pitch, dist]] of orbits.entries()) {
    await page.evaluate(([y, p, d]) => window.__test!.setCameraOrbit(y!, p!, d!), [yaw, pitch, dist]);
    await waitIdle(page, 60, 180_000);
    const s = await saveScreenshot(page, 'fleet-pads', `${name}-${i}`);
    console.log(`[${name}] ${s.file} mean ${s.stats.meanLuma.toFixed(1)}`);
  }
  expect(await page.evaluate(() => window.__test!.errors), `${name}: page errors`).toEqual([]);
}

test('the dressed pads: each class by day, a night pad, a lift-off, the Madrakah row', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  if (wants('day')) {
    const day: { name: string; scenario: string; orbits: [number, number, number][] }[] = [
      { name: 'heavy-kalae-lc2-albatross-day', scenario: 'fleet-meridian-albatross', orbits: [[2.4, 0.12, 330], [0.9, 0.05, 260]] },
      { name: 'medium-kalae-lc3-kestrel-day', scenario: 'fleet-solstice-kestrel', orbits: [[2.4, 0.12, 170], [0.9, 0.04, 120]] },
      { name: 'light-kalae-lc4-pathfinder-day', scenario: 'fleet-azimuth-pathfinder', orbits: [[2.4, 0.1, 110], [0.9, 0.03, 70]] },
    ];
    for (const v of day) {
      await openScenario(page, v.scenario);
      await shoot(page, v.name, v.orbits);
    }
  }
  if (wants('night')) {
    await openScenario(page, 'fleet-azimuth-pathfinder-madrakah');
    await shoot(page, 'light-madrakah-lc11-pathfinder-night', [[2.4, 0.12, 120], [0.9, 0.05, 80], [4.0, 0.1, 100]]);
  }
  if (wants('liftoff')) {
    // The Kestrel from medium LC-3: full throttle, the first stage, and three seconds after the stack leaves the
    // pad (its situation is no longer 'prelaunch') the chase view of the flame in the deflector.
    await openScenario(page, 'fleet-solstice-kestrel');
    await page.evaluate(() => {
      window.__test!.setControls({ throttle: 1 });
      window.__test!.commands!.stage();
    });
    await page.waitForFunction(() => {
      const s = window.__test!.state()!;
      return s.vessels.find((v) => v.id === s.activeVesselId)?.situation !== 'prelaunch';
    }, undefined, { timeout: 120_000 });
    const t0 = await page.evaluate(() => window.__test!.state()!.ut);
    await page.waitForFunction((t) => (window.__test!.state()?.ut ?? 0) > t, t0 + 3, { timeout: 60_000 });
    await page.evaluate(() => window.__test!.setPaused(true));
    await shoot(page, 'medium-kalae-lc3-kestrel-liftoff-plus3s', [[2.4, 0.08, 150], [0.9, 0.02, 110]]);
  }
  if (wants('row')) {
    // The integration lab on the real terrain: from 2 km south-east of LC-8 in the middle of the Madrakah row,
    // 120 m up, along the row toward its northern pads with a long lens, the sun of a Madrakah morning.
    await openPage(page, '/labs/integration/?hud=0&governor=off&without=cockpit&scene=pad&fov=24', { timeoutMs: 240_000 });
    await page.evaluate(() => {
      type Lab = Window & { __integration?: IntegrationLab };
      const lab = (window as Lab).__integration!;
      const site = lab.app.defs.sites['madrakah']!;
      const pads = site.location.pads ?? {};
      const at = (id: string, e: number, n: number, up: number) => {
        const p = pads[id] ?? { latDeg: site.location.latDeg, lonDeg: site.location.lonDeg, padElevation: site.location.padElevation };
        const R = lab.app.defs.bodies[site.bodyId]!.radius;
        const rad = Math.PI / 180;
        return { bodyId: site.bodyId, latDeg: p.latDeg + n / (R * rad), lonDeg: p.lonDeg + e / (R * rad * Math.cos(p.latDeg * rad)), alt: (typeof p.padElevation === 'number' ? p.padElevation : 0) + up };
      };
      lab.setSun(at('lc-8', 0, 0, 0), 115, 32);
      lab.lookFromTo(at('lc-8', 1700, -1000, 120), at('lc-9', 0, 0, 20));
    });
    await waitIdle(page, 120, 240_000);
    const s = await saveScreenshot(page, 'fleet-pads', 'madrakah-row-2km');
    console.log(`[row] ${s.file} mean ${s.stats.meanLuma.toFixed(1)}`);
    // And from 600 m south of LC-8, 60 m up, along the row.
    await page.evaluate(() => {
      type Lab = Window & { __integration?: IntegrationLab };
      const lab = (window as Lab).__integration!;
      const site = lab.app.defs.sites['madrakah']!;
      const p8 = site.location.pads!['lc-8']!;
      const p9 = site.location.pads!['lc-9']!;
      const R = lab.app.defs.bodies[site.bodyId]!.radius;
      const rad = Math.PI / 180;
      const at = (p: { latDeg: number; lonDeg: number; padElevation: number | 'terrain' }, e: number, n: number, up: number) => ({ bodyId: site.bodyId, latDeg: p.latDeg + n / (R * rad), lonDeg: p.lonDeg + e / (R * rad * Math.cos(p.latDeg * rad)), alt: (typeof p.padElevation === 'number' ? p.padElevation : 0) + up });
      lab.lookFromTo(at(p8, 250, -600, 60), at(p9, 0, 0, 25));
    });
    await waitIdle(page, 120, 240_000);
    const s2 = await saveScreenshot(page, 'fleet-pads', 'madrakah-row-600m');
    console.log(`[row] ${s2.file} mean ${s2.stats.meanLuma.toFixed(1)}`);
    expect(await page.evaluate(() => window.__test!.errors), 'row: page errors').toEqual([]);
  }
});
