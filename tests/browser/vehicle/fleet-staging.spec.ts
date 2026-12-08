/**
 * Every fleet vehicle through its whole stage stack in the vehicle lab (the lab sim's `fireStage`: the simulation's
 * own `splitForStage`), a picture after every stage: each separated piece must stay drawn (no vessel the feature
 * leaves out as not presentable or never built, no page error), and the craft that flies on keeps its parts.
 * Skipped unless FLEET_STAGING names the vehicles:
 *
 *   FLEET_STAGING=solstice-kestrel,azimuth-pathfinder node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/vehicle/fleet-staging.spec.ts --project=functional
 *
 * Pictures: out/screens/fleet-pads/staging/<vehicle>/staging-<k>.png (k = stages fired), framed on the active craft.
 */
import { expect } from '@playwright/test';
import { saveScreenshot, test, waitIdle } from '../harness';
import { openLab } from './lab';

const vehicles = (process.env.FLEET_STAGING ?? '').split(',').filter((v) => v.length > 0);

test.skip(vehicles.length === 0, 'set FLEET_STAGING to a list of vehicle ids');

test('fleet staging sequences: every piece drawn after every separation', async ({ page }) => {
  test.setTimeout(Math.max(2, vehicles.length) * 180_000);
  for (const vehicle of vehicles) {
    await openLab(page, `vehicle=${vehicle}&scene=lowOrbit&place=space&sunv=0.6,0.35,0.7&fov=55`);
    const labels = await page.evaluate(() => window.__veh!.sim.stageLabels);
    for (let k = 0; k <= labels.length; k++) {
      if (k > 0) {
        await page.evaluate(async () => {
          const lab = window.__veh!;
          lab.sim.fireStage();
          // Two seconds of drift: the pieces part far enough to be seen apart.
          for (let t = 0; t < 2; t += 1 / 60) lab.sim.advance(1 / 60);
          await window.__test!.waitFrames(4);
        });
      }
      // Frame the active craft from the side at a distance that holds it whole.
      await page.evaluate(() => {
        const lab = window.__veh!;
        const id = lab.sim.vesselIds[0]!;
        const parts = lab.sim.partsOf(id);
        let lo = Infinity;
        let hi = -Infinity;
        for (const p of parts) {
          const d = lab.sim.defs.parts[p.def]!;
          lo = Math.min(lo, p.localPos.y + d.bounds.yMin);
          hi = Math.max(hi, p.localPos.y + d.bounds.yMax);
        }
        const mid = (lo + hi) / 2;
        const dist = Math.max(12, (hi - lo) * 1.15 + 8);
        lab.setView([dist * 0.62, mid, dist * 0.78], [0, mid, 0], null);
      });
      await waitIdle(page, 24);
      const stats = await page.evaluate(() => {
        const f = window.__veh!.vehicle;
        return { vessels: f.stats.vessels, notShown: f.stats.notShown, waiting: f.stats.waiting, instances: f.stats.instances, errors: window.__test!.errors.slice(0, 5), status: f.status() };
      });
      const s = await saveScreenshot(page, `fleet-pads/staging/${vehicle}`, `staging-${String(k).padStart(2, '0')}`);
      console.log(`[${vehicle}] stage ${k}${k > 0 ? ` (${labels[k - 1]})` : ''}: ${s.file} ${JSON.stringify(stats)}`);
      expect(stats.errors, `${vehicle} after ${k} stages: page errors`).toEqual([]);
      expect(stats.notShown, `${vehicle} after ${k} stages: vessels not shown`).toBe(0);
      expect(stats.waiting, `${vehicle} after ${k} stages: vessels whose parts never arrived`).toBe(0);
    }
  }
});
