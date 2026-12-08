/**
 * GPU and CPU budget of the vessel and site features (brief): at 1440p internal, qualityScale 1, with the
 * full stack on the pad filling the view,
 *   vehicle G-buffer < 0.8 ms, vehicle shadows < 0.4 ms, site structures G-buffer + shadow < 0.5 ms (GPU, p99
 *   of timestamp queries), CPU instance update of the vessel feature < 0.3 ms.
 * Attribution mode (each hook in its own pass), governor off, a ballast of about 7 ms so the GPU runs at the
 * clock of a real frame (render-core hand-off 4.1). A second view from the tower at 15 m, where most of
 * the frame is LOD 0 geometry, is held to the same budgets. Each figure is the median of three windows.
 */
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, expect, expectNoErrors, saveScreenshot, test, waitIdle, withGpuLock } from '../harness';
import { openLab } from './lab';

test.use({ viewport: { width: 2560, height: 1440 } });

interface Row {
  vehicleGbuffer: number;
  vehicleShadow: number;
  siteGbuffer: number;
  siteShadow: number;
  ballast: number;
  frameP99: number;
  triangles: number;
  shadowTriangles: number;
  instances: number;
  updateP50: number;
  updateP95: number;
  siteUpdateP50: number;
  /** The site's pads drawn, culled whole (ViewCull) and its items posed, in the last frame of the middle window. */
  sitePads: number;
  siteCulled: number;
  siteInstances: number;
  /** Medians of the same four passes: what a frame costs when no other GPU client cuts in (printed, not asserted). */
  p50: [number, number, number, number];
}

const PERF = 'perf=features&scale=1&governor=off';
const VIEWS = {
  // The 109 m stack and its tower from 96 m with a 60 degree lens: the stack spans the height of the frame.
  fill: 'scene=pad&sun=205,40&eye=60,-50,75&at=0,-50,0&fov=60',
  // From the tower at 15 m: the frame is filled by LOD 0 tank, interstage and arm geometry.
  tower: 'scene=pad&sun=205,40&eye=5,-62,-19.5&at=0,-55,0&fov=72',
};

/**
 * The fleet's largest stacks on the same pad and the same lines (fleet-pads): the Albatross (152 m, 1.39 M
 * triangles at LOD 0, the most of any vehicle) and the Egret (116 draw items, the most of the new ones). Their
 * views are the lunar stack's, scaled to the stack: `fill` from the distance at which the stack spans the
 * frame's height with the 60 degree lens, at its middle; `tower` 20 m off its axis at three fifths of its
 * height (the lunar view's place on its stack), where the frame is LOD 0 hardware.
 */
const FLEET = ['meridian-albatross', 'meridian-egret'];

/**
 * THE SITE'S UPDATE AGAINST ITS NEIGHBOURS (fleet-pads, builder 2): every pad within the draw distance is in the
 * scene - nine at Ka Lae, sixteen in the Madrakah row - and a pad that neither the camera nor any shadow or lamp
 * of it can reach into the view costs nothing a frame (ViewCull; the site's stats count it as culled). The site's
 * CPU update p50 with all of a site's pads is held to SITE_NEIGHBOURS_LINE times the same view with its first pad
 * alone (`sitepads=lc-1`), plus SITE_NOISE_MS for the clock's grain and the machine's load at these sizes; both
 * measured in one run. The line is three, not one: the neighbours IN SIGHT are drawn (a few pixels to a hundred
 * each; leaving them out moves the pictures that show them) and cost their items - Ka Lae's tower view has four on
 * the horizon (412 items against the first pad's 95: x2.63 and x2.69 measured on 31961b67 and ba4009e5, class gpu,
 * under load); the views with none in sight measured x1.1 to x1.5.
 */
const SITE_NEIGHBOURS_LINE = 3;
const SITE_NOISE_MS = 0.05;
/** The views of the neighbours' line: the lunar stack's two at each site. */
const SITES = [
  { name: 'ka-lae', query: '' },
  { name: 'madrakah', query: '&launchsite=madrakah' },
];

/** Stack-relative view of the active vessel: [eye, at, fov] in the lab's vessel frame (y = the nose). */
async function stackView(page: Page, kind: 'fill' | 'tower'): Promise<void> {
  await page.evaluate((k) => {
    const lab = window.__veh!;
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of lab.sim.partsOf(lab.sim.vesselIds[0]!)) {
      const d = lab.sim.defs.parts[p.def]!;
      lo = Math.min(lo, p.localPos.y + d.bounds.yMin);
      hi = Math.max(hi, p.localPos.y + d.bounds.yMax);
    }
    const mid = (lo + hi) / 2;
    if (k === 'fill') {
      // (96 m for the lunar stack's 110.5 m: half its height over tan 30 degrees.)
      const dist = (hi - lo) / 2 / Math.tan(Math.PI / 6);
      lab.setView([dist * 0.625, mid, dist * 0.781], [0, mid, 0], null);
    } else {
      const y = lo + 0.6 * (hi - lo);
      lab.setView([5, y - 7, -19.5], [0, y, 0], null);
    }
  }, kind);
}

/**
 * Three windows of 240 frames. The MEDIAN window counts, per budget line (a single quiet window proves
 * little, a single disturbed one - the GPU is shared with other agents' browser tests - should not fail the
 * run); all three are printed.
 */
async function measure(page: Page): Promise<Row & { windows: string }> {
  const rows: Row[] = [];
  for (let w = 0; w < 3; w++) {
    rows.push(
      await page.evaluate(async (first) => {
        const lab = window.__veh!;
        await window.__test!.waitFrames(first ? 90 : 10);
        window.__test!.resetPerf();
        const update: number[] = [];
        const siteUpdate: number[] = [];
        for (let i = 0; i < 240; i++) {
          await window.__test!.waitFrames(1);
          update.push(lab.vehicle.stats.updateMs);
          siteUpdate.push(lab.site!.stats.updateMs);
        }
        update.sort((a, b) => a - b);
        siteUpdate.sort((a, b) => a - b);
        const ps = window.__lab!.renderer.passStats();
        const perf = window.__test!.perf()!;
        const p99 = (n: string): number => ps[n]?.p99 ?? 0;
        return {
          vehicleGbuffer: p99('vehicle.gbuffer'),
          vehicleShadow: p99('vehicle.shadow'),
          siteGbuffer: p99('site.gbuffer'),
          siteShadow: p99('site.shadow'),
          ballast: ps['lab-ballast.burn']?.p50 ?? 0,
          frameP99: perf.gpu.p99,
          triangles: lab.vehicle.stats.triangles,
          shadowTriangles: lab.vehicle.stats.shadowTriangles,
          instances: lab.vehicle.stats.instances,
          updateP50: update[120]!,
          updateP95: update[228]!,
          siteUpdateP50: siteUpdate[120]!,
          sitePads: lab.site!.stats.pads,
          siteCulled: lab.site!.stats.culled,
          siteInstances: lab.site!.stats.instances,
          p50: [ps['vehicle.gbuffer']?.p50 ?? 0, ps['vehicle.shadow']?.p50 ?? 0, ps['site.gbuffer']?.p50 ?? 0, ps['site.shadow']?.p50 ?? 0] as [number, number, number, number],
        };
      }, w === 0),
    );
  }
  const median = (f: (r: Row) => number): number => rows.map(f).sort((a, b) => a - b)[1]!;
  return {
    ...rows[1]!,
    vehicleGbuffer: median((r) => r.vehicleGbuffer),
    vehicleShadow: median((r) => r.vehicleShadow),
    siteGbuffer: median((r) => r.siteGbuffer),
    siteShadow: median((r) => r.siteShadow),
    ballast: median((r) => r.ballast),
    frameP99: median((r) => r.frameP99),
    updateP50: median((r) => r.updateP50),
    updateP95: median((r) => r.updateP95),
    siteUpdateP50: median((r) => r.siteUpdateP50),
    windows: rows.map((r) => `${r.vehicleGbuffer.toFixed(3)}/${r.vehicleShadow.toFixed(3)}/${(r.siteGbuffer + r.siteShadow).toFixed(3)}/${r.updateP50.toFixed(3)}`).join(' '),
  };
}

test('vehicle and site budgets at 1440p with the full stack on the pad', async ({ page, pageLog }) => {
  test.setTimeout(30 * 60_000);
  await withGpuLock(async () => {
    // Calibrate the ballast under load: about 7 ms.
    await openLab(page, `${VIEWS.fill}&${PERF}&ballast=400`);
    await assertDiscreteGpu(page);
    await waitIdle(page, 60);
    const size = await page.evaluate(() => window.__lab!.renderer.frameContext!.renderSize);
    expect(size).toEqual([2560, 1440]);
    const per = await page.evaluate(async () => {
      await window.__test!.waitFrames(90);
      window.__test!.resetPerf();
      await window.__test!.waitFrames(60);
      return (window.__lab!.renderer.passStats()['lab-ballast.burn']?.p50 ?? 0) / 400;
    });
    expect(per).toBeGreaterThan(0);
    const iterations = Math.round(7 / per);

    const results: Record<string, Row & { windows: string }> = {};
    for (const [name, view] of Object.entries(VIEWS)) {
      await openLab(page, `${view}&${PERF}&ballast=${iterations}`);
      await waitIdle(page, 60);
      results[name] = await measure(page);
      await saveScreenshot(page, 'vehicle', `perf-${name}-1440p`);
      await expectNoErrors(page, pageLog);
    }
    for (const vehicle of FLEET) {
      for (const name of ['fill', 'tower'] as const) {
        await openLab(page, `vehicle=${vehicle}&scene=pad&sun=205,40&fov=${name === 'fill' ? 60 : 72}&${PERF}&ballast=${iterations}`);
        await stackView(page, name);
        await waitIdle(page, 60);
        results[`${vehicle} ${name}`] = await measure(page);
        await saveScreenshot(page, 'fleet-pads/perf', `perf-${vehicle}-${name}-1440p`);
        await expectNoErrors(page, pageLog);
      }
    }
    // The site's update against its neighbours: the lunar stack's two views at each site with every pad (at Ka Lae
    // the views above) and with the site's first pad alone.
    const neighbours: { name: string; all: Row; alone: Row }[] = [];
    for (const s of SITES) {
      for (const [name, view] of Object.entries(VIEWS)) {
        let all = s.query === '' ? results[name] : undefined;
        if (!all) {
          await openLab(page, `${view}${s.query}&${PERF}&ballast=${iterations}`);
          await waitIdle(page, 60);
          all = results[`${s.name} ${name}`] = await measure(page);
          await saveScreenshot(page, 'fleet-pads/perf', `perf-${s.name}-${name}-1440p`);
          await expectNoErrors(page, pageLog);
        }
        await openLab(page, `${view}${s.query}&sitepads=lc-1&${PERF}&ballast=${iterations}`);
        await waitIdle(page, 60);
        const alone = await measure(page);
        await expectNoErrors(page, pageLog);
        neighbours.push({ name: `${s.name} ${name}`, all: all!, alone });
      }
    }
    for (const [name, r] of Object.entries(results)) {
      console.log(
        `${name.padEnd(6)}: vehicle G-buffer ${r.vehicleGbuffer.toFixed(3)} ms, vehicle shadows ${r.vehicleShadow.toFixed(3)} ms, site G-buffer ${r.siteGbuffer.toFixed(3)} + shadow ${r.siteShadow.toFixed(3)} ms (p99); ` +
          `instance update ${r.updateP50.toFixed(3)} ms p50 / ${r.updateP95.toFixed(3)} ms p95 (site ${r.siteUpdateP50.toFixed(3)} ms: ${r.sitePads} pads drawn, ${r.siteCulled} culled, ${r.siteInstances} items); ` +
          `${r.instances} instances, ${r.triangles} triangles, ${r.shadowTriangles} shadow triangles; frame p99 ${r.frameP99.toFixed(2)} ms, ballast ${r.ballast.toFixed(2)} ms; ` +
          `windows gbuffer/shadow/site/update: ${r.windows}; p50 of the middle window: vehicle G-buffer ${r.p50[0].toFixed(3)}, vehicle shadows ${r.p50[1].toFixed(3)}, site G-buffer ${r.p50[2].toFixed(3)}, site shadows ${r.p50[3].toFixed(3)} ms`,
      );
    }
    for (const n of neighbours) {
      console.log(
        `site update, ${n.name}: every pad ${n.all.siteUpdateP50.toFixed(3)} ms p50 (${n.all.sitePads} drawn, ${n.all.siteCulled} culled, ${n.all.siteInstances} items), ` +
          `the first pad alone ${n.alone.siteUpdateP50.toFixed(3)} ms (${n.alone.sitePads} drawn, ${n.alone.siteInstances} items): x${(n.all.siteUpdateP50 / Math.max(n.alone.siteUpdateP50, 1e-3)).toFixed(2)} ` +
          `(line x${SITE_NEIGHBOURS_LINE} + ${SITE_NOISE_MS} ms); site G-buffer + shadow ${(n.all.siteGbuffer + n.all.siteShadow).toFixed(3)} against ${(n.alone.siteGbuffer + n.alone.siteShadow).toFixed(3)} ms`,
      );
    }
    for (const r of Object.values(results)) {
      expect(r.ballast).toBeGreaterThan(5);
      expect(r.vehicleGbuffer).toBeGreaterThan(0);
      expect(r.vehicleGbuffer).toBeLessThan(0.8);
      expect(r.vehicleShadow).toBeLessThan(0.4);
      expect(r.siteGbuffer + r.siteShadow).toBeLessThan(0.5);
      expect(r.updateP50).toBeLessThan(0.3);
      // Shadows are cast by the parts' coarser LODs: well under the stack's LOD 0 triangles per frame.
      expect(r.shadowTriangles).toBeGreaterThan(0);
      expect(r.shadowTriangles).toBeLessThan(700_000);
    }
    for (const n of neighbours) {
      expect(n.alone.sitePads, `${n.name}: the first pad alone`).toBe(1);
      expect(n.all.siteUpdateP50, `${n.name}: the site's update with every pad, against its first pad alone`).toBeLessThan(SITE_NEIGHBOURS_LINE * n.alone.siteUpdateP50 + SITE_NOISE_MS);
    }
  });
});
