/**
 * THE SITE'S MAIN-THREAD COST ON THE PAD, BY PART (fleet-pads builder 4, item 2). The mission run names `site` at
 * 1.0 to 1.6 ms of a frame on the pad: the app's own measure of a feature, every hook it runs in a frame summed
 * (src/app/timing.ts: prepare, the G-buffer pass and one shadow call a cascade). This spec measures the same
 * sum in the vehicle lab, and its parts, at 1440p with a ballast of about 7 ms (vehicle.perf.spec.ts's frame):
 *
 *   - each hook of the site feature timed at its call (the lab wraps the feature's own methods, as the app's
 *     featureTiming.ts does): `prepare`, `drawGBuffer`, `drawShadow` (summed over the frame's cascades);
 *   - in `prepare`, the instance uploads (`GPUQueue.writeBuffer` while it runs: the batches' `finish`);
 *   - the draw calls each hook issues (`GPURenderPassEncoder.drawIndexed` while it runs) and the shadow calls;
 *   - the pads drawn and culled and the items posed (`SiteStats`).
 *
 * For each place - Ka Lae LC-1 (the lunar stack), Ka Lae LC-4 (the Azimuth on a light pad), Madrakah LC-1 (the
 * lunar stack) - in the game's chase view on the pad and in the perf spec's `fill` view, with every pad of the
 * site and with the place's pad alone. 600 frames a view; the per-frame sum's p50 / p95 / p99 / max.
 * SITE_CPU_PLACES picks places by name; SITE_CPU_LINE (ms) asserts the p99 of every view with every pad under it.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/vehicle/site-cpu.perf.spec.ts --project=perf
 */
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, expect, expectNoErrors, saveScreenshot, test, waitIdle, withGpuLock } from '../harness';
import { openLab } from './lab';

test.use({ viewport: { width: 2560, height: 1440 } });

const PLACES = [
  { name: 'kalae-lc1', vehicle: 'meridian-lunar', query: 'launchsite=ka-lae', pad: 'lc-1' },
  { name: 'kalae-lc4', vehicle: 'azimuth-pathfinder', query: 'launchsite=ka-lae&launchpad=lc-4', pad: 'lc-4' },
  { name: 'madrakah-lc1', vehicle: 'meridian-lunar', query: 'launchsite=madrakah', pad: 'lc-1' },
];
const VIEWS = ['chase', 'fill'] as const;
const FRAMES = 600;
const LINE = process.env.SITE_CPU_LINE ? Number(process.env.SITE_CPU_LINE) : null;

interface Stat {
  p50: number;
  p95: number;
  p99: number;
  max: number;
  mean: number;
}
interface SiteCpu {
  isolated: boolean;
  total: Stat;
  prepare: Stat;
  gbuffer: Stat;
  shadow: Stat;
  writeMs: Stat;
  drawsG: number;
  drawsS: number;
  shadowCalls: number;
  pads: number;
  culled: number;
  items: number;
}

/** The view of the active vessel's stack: the chase view behind it (west of a stack that launches east) or the perf spec's fill view. */
async function view(page: Page, kind: (typeof VIEWS)[number]): Promise<void> {
  await page.evaluate((k) => {
    const lab = window.__veh!;
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of lab.sim.partsOf(lab.sim.vesselIds[0]!)) {
      const d = lab.sim.defs.parts[p.def]!;
      lo = Math.min(lo, p.localPos.y + d.bounds.yMin);
      hi = Math.max(hi, p.localPos.y + d.bounds.yMax);
    }
    const h = hi - lo;
    if (k === 'chase') {
      // The mission's chase view on the pad (00-pad-chase): behind the stack and above the deck, looking down at
      // its middle, the lightning masts beside the eye; never closer than 60 m.
      const d = Math.max(60, 0.9 * h);
      lab.setView([0, lo + 0.55 * d, d], [0, lo + 0.35 * h, 0], null);
    } else {
      const dist = h / 2 / Math.tan(Math.PI / 6);
      lab.setView([dist * 0.625, (lo + hi) / 2, dist * 0.781], [0, (lo + hi) / 2, 0], null);
    }
  }, kind);
}

/** Wrap the site feature's hooks and two device calls (once a page), then time FRAMES frames. */
async function measure(page: Page): Promise<SiteCpu> {
  return page.evaluate(async (frames) => {
    type Rec = { prepare: number; g: number; s: number; calls: number; dg: number; ds: number; write: number };
    const w = window as unknown as { __siteCpu?: { recs: Rec[] } };
    const site = window.__veh!.site! as unknown as Record<string, (...a: unknown[]) => unknown>;
    if (!w.__siteCpu) {
      const state = { recs: [] as Rec[], cur: null as Rec | null, inSite: 0 };
      w.__siteCpu = state as unknown as { recs: Rec[] };
      const now = (): number => performance.now();
      const di = GPURenderPassEncoder.prototype.drawIndexed;
      GPURenderPassEncoder.prototype.drawIndexed = function (this: GPURenderPassEncoder, ...a: Parameters<typeof di>) {
        if (state.cur && state.inSite === 1) state.cur.dg++;
        else if (state.cur && state.inSite === 2) state.cur.ds++;
        return di.apply(this, a);
      };
      const wb = GPUQueue.prototype.writeBuffer;
      GPUQueue.prototype.writeBuffer = function (this: GPUQueue, ...a: Parameters<typeof wb>) {
        if (state.inSite !== 3 || !state.cur) return wb.apply(this, a);
        const t = now();
        const r = wb.apply(this, a);
        state.cur.write += now() - t;
        return r;
      };
      const prepare = site['prepare']!.bind(site);
      const g = site['drawGBuffer']!.bind(site);
      const s = site['drawShadow']!.bind(site);
      site['prepare'] = (frame: unknown) => {
        state.cur = { prepare: 0, g: 0, s: 0, calls: 0, dg: 0, ds: 0, write: 0 };
        state.recs.push(state.cur);
        state.inSite = 3;
        const t = now();
        prepare(frame);
        state.cur.prepare = now() - t;
        state.inSite = 0;
      };
      site['drawGBuffer'] = (frame: unknown, pass: unknown) => {
        state.inSite = 1;
        const t = now();
        g(frame, pass);
        if (state.cur) state.cur.g += now() - t;
        state.inSite = 0;
      };
      site['drawShadow'] = (frame: unknown, pass: unknown, cascade: unknown) => {
        state.inSite = 2;
        const t = now();
        s(frame, pass, cascade);
        if (state.cur) {
          state.cur.s += now() - t;
          state.cur.calls++;
        }
        state.inSite = 0;
      };
    }
    await window.__test!.waitFrames(30);
    w.__siteCpu.recs.length = 0;
    await window.__test!.waitFrames(frames);
    const recs = w.__siteCpu.recs.slice(1, frames);
    const stat = (f: (r: Rec) => number): { p50: number; p95: number; p99: number; max: number; mean: number } => {
      const v = recs.map(f).sort((a, b) => a - b);
      const at = (q: number): number => v[Math.min(v.length - 1, Math.floor(q * v.length))]!;
      return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: v[v.length - 1]!, mean: v.reduce((a, b) => a + b, 0) / v.length };
    };
    const mean = (f: (r: Rec) => number): number => recs.reduce((a, r) => a + f(r), 0) / recs.length;
    const st = window.__veh!.site!.stats;
    return {
      isolated: crossOriginIsolated,
      total: stat((r) => r.prepare + r.g + r.s),
      prepare: stat((r) => r.prepare),
      gbuffer: stat((r) => r.g),
      shadow: stat((r) => r.s),
      writeMs: stat((r) => r.write),
      drawsG: mean((r) => r.dg),
      drawsS: mean((r) => r.ds),
      shadowCalls: mean((r) => r.calls),
      pads: st.pads,
      culled: st.culled,
      items: st.instances,
    };
  }, FRAMES);
}

const f3 = (s: Stat): string => `${s.p50.toFixed(3)} / ${s.p95.toFixed(3)} / ${s.p99.toFixed(3)} / ${s.max.toFixed(3)}`;

test("the site's main-thread cost on the pad, by part", async ({ page, pageLog }) => {
  test.setTimeout(19 * 60_000);
  const pick = process.env.SITE_CPU_PLACES?.split(',') ?? null;
  const lines: string[] = [];
  const all: { name: string; r: SiteCpu }[] = [];
  await withGpuLock(async () => {
    // The ballast of vehicle.perf.spec.ts: about 7 ms of GPU a frame, so the page runs at a game's frame.
    await openLab(page, `scene=pad&sun=205,40&eye=60,-50,75&at=0,-50,0&fov=60&scale=1&governor=off&ballast=400`);
    await assertDiscreteGpu(page);
    await waitIdle(page, 60);
    const per = await page.evaluate(async () => {
      await window.__test!.waitFrames(90);
      window.__test!.resetPerf();
      await window.__test!.waitFrames(60);
      return (window.__lab!.renderer.passStats()['lab-ballast.burn']?.p50 ?? 0) / 400;
    });
    const iterations = per > 0 ? Math.round(7 / per) : 2000;
    for (const place of PLACES) {
      if (pick && !pick.includes(place.name)) continue;
      for (const alone of [false, true]) {
        await openLab(page, `vehicle=${place.vehicle}&scene=pad&${place.query}${alone ? `&sitepads=${place.pad}` : ''}&sun=205,40&fov=60&scale=1&governor=off&ballast=${iterations}`);
        for (const v of VIEWS) {
          await view(page, v);
          await waitIdle(page, 60);
          const r = await measure(page);
          const name = `${place.name} ${v}${alone ? ' (its pad alone)' : ''}`;
          all.push({ name, r });
          if (!alone) await saveScreenshot(page, 'fleet-pads/b4-site-cpu', `${place.name}-${v}`);
          const line =
            `[site-cpu] ${name}: SITE ${f3(r.total)} ms (p50 / p95 / p99 / max); prepare ${f3(r.prepare)}, of it instance uploads ${r.writeMs.p50.toFixed(3)} p50; ` +
            `G-buffer ${f3(r.gbuffer)} (${r.drawsG.toFixed(0)} draws); shadows ${f3(r.shadow)} (${r.shadowCalls.toFixed(1)} calls, ${r.drawsS.toFixed(0)} draws); ` +
            `pads drawn ${r.pads}, culled ${r.culled}, items ${r.items}; timer ${r.isolated ? '5 us (isolated)' : '100 us (not isolated)'}`;
          lines.push(line);
          console.log(line);
          await expectNoErrors(page, pageLog);
        }
      }
    }
  });
  if (LINE !== null) for (const { name, r } of all) if (!name.includes('alone')) expect(r.total.p99, `${name}: the site's p99 a frame`).toBeLessThan(LINE);
});
