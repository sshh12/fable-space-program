/**
 * Pictures of the fleet's vehicles in the vehicle lab, for looking at a model (not an acceptance run: skipped
 * unless FLEET_VIEWS names a JSON file). The file is a list of views:
 *
 *   [{ "vehicle": "solstice-kestrel", "name": "pad-side-lit", "query": "scene=pad&site=0&sun=180,25&eye=0,-17,80&at=0,-17,0&fov=50" }, ...]
 *
 *   FLEET_VIEWS=out/scratch/fleet-models/views.json node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/vehicle/fleet.spec.ts --project=functional
 *
 * Each picture goes to out/screens/fleet-models/<vehicle>/<name>.png; the page's errors, the vessel feature's
 * counters (vessels drawn and not shown, instances, triangles) and what it does not draw are printed per view.
 */
import fs from 'node:fs';
import { appUrl, saveScreenshot, test, waitIdle } from '../harness';
import { LAB } from './lab';

interface View {
  vehicle: string;
  name: string;
  query: string;
  /** JavaScript run in the page before the picture settles. */
  eval?: string;
  /** Directory under out/screens/fleet-models instead of the vehicle's. */
  dir?: string;
  frames?: number;
}

const file = process.env.FLEET_VIEWS ?? '';
const views: View[] = file ? (JSON.parse(fs.readFileSync(file, 'utf8')) as View[]) : [];

test.skip(views.length === 0, 'set FLEET_VIEWS to a JSON list of views');
if (process.env.VEH_SIZE) {
  const [w, h] = process.env.VEH_SIZE.split('x').map(Number);
  test.use({ viewport: { width: w!, height: h! } });
}

test('fleet pictures in the vehicle lab', async ({ page }) => {
  test.setTimeout(Math.max(2, views.length) * 60_000);
  for (const v of views) {
    await page.goto(appUrl(`${LAB}?hud=0&governor=off&vehicle=${v.vehicle}&${v.query}`));
    await page.waitForFunction(() => window.__veh !== undefined || (window.__test?.errors.length ?? 0) > 0, undefined, { timeout: 120_000 });
    const errors = await page.evaluate(() => window.__test!.errors);
    if (errors.length > 0) console.log(`[${v.vehicle}/${v.name}] page errors:\n  ${errors.slice(0, 12).join('\n  ')}`);
    if (v.eval) await page.evaluate(v.eval);
    await waitIdle(page, v.frames ?? 72);
    const s = await saveScreenshot(page, `fleet-models/${v.dir ?? v.vehicle}`, v.name);
    const stats = await page.evaluate(() => {
      const f = window.__veh!.vehicle;
      // (With dock=: where the two ports' faces are, and their distance.)
      return { vessels: f.stats.vessels, notShown: f.stats.notShown, instances: f.stats.instances, triangles: f.stats.triangles, status: f.status(), ...(window.__veh!.docked ? { docked: window.__veh!.docked } : {}) };
    });
    console.log(`[${v.vehicle}/${v.name}] ${s.file} mean ${s.stats.meanLuma.toFixed(1)} ${JSON.stringify(stats)}`);
  }
});
