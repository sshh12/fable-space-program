/**
 * The second launch site (round second-site, requests terrain-render-14 and ocean-23): the same cameras at
 * Madrakah and at Ka Lae, by day and at sunset, in the integration lab on the real terrain, and the ocean's
 * terms one at a time where the shelf sea is in view. Pictures only; nothing is asserted but the page's errors.
 * Skipped unless SECOND_SITE is set:
 *
 *   SECOND_SITE=1 SECOND_SITE_TAG=<name> node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/terrain/second-site.spec.ts --project=functional
 *
 * SECOND_SITE=<group>,<group> takes only those groups: `madrakah` (five cameras at noon and at sunset, and the
 * camera of the lead's filed picture), `kalae` (the same five at noon), `diag` (the ocean's terms at the
 * shelf). Pictures: out/screens/second-site/<tag>/.
 *
 * The five cameras of a site, from its pad P towards the next pad Q along the row, with the sea at azimuth A:
 * the pad from 120 m, the row from 600 m, the row from 2 km (120 m up, a long lens: the lead's filed picture
 * at Madrakah), the site from 20 km up on the climb (25 km out to sea), and the shore from the cliff's edge
 * (30 m over the ground 60 m before it first falls 10 m below the pad on the way to the sea, looking out along A).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { IntegrationLab } from '../../../labs/integration/main';
import { captureDeterministic, expect, openPage, pngStats, test, waitIdle } from '../harness';

const only = (process.env.SECOND_SITE ?? '').split(',').filter((v) => v.length > 0 && v !== '1');
const wants = (group: string): boolean => only.length === 0 || only.includes(group);
const tag = process.env.SECOND_SITE_TAG ?? 'now';

test.skip(!process.env.SECOND_SITE, 'set SECOND_SITE');

interface SiteCams {
  id: string;
  site: string;
  pad: string;
  next: string;
  seaAzDeg: number;
}
const MADRAKAH: SiteCams = { id: 'madrakah', site: 'madrakah', pad: 'lc-8', next: 'lc-9', seaAzDeg: 90 };
const KALAE: SiteCams = { id: 'kalae', site: 'ka-lae', pad: 'pad', next: 'lc-4', seaAzDeg: 120 };

/** A camera: from a point (east, north of the pad in m, up over the pad's elevation) to a point near a pad. */
interface Cam {
  name: string;
  fovDeg: number;
  from: [string, number, number, number];
  to: [string, number, number, number];
}

function cams(s: SiteCams): Cam[] {
  return [
    { name: 'pad-100m', fovDeg: 50, from: [s.pad, 85, -85, 15], to: [s.pad, 0, 0, 12] },
    { name: 'row-600m', fovDeg: 24, from: [s.pad, 250, -600, 60], to: [s.next, 0, 0, 25] },
    { name: 'row-2km', fovDeg: 24, from: [s.pad, 1700, -1000, 120], to: [s.next, 0, 0, 20] },
    { name: 'climb-20km', fovDeg: 50, from: [s.pad, 25000, 0, 20000], to: [s.pad, 0, 0, 0] },
  ];
}

/** The lab in deterministic mode with the session's clock stopped: a view is one picture on every load (captureDeterministic). */
async function openLab(page: Page): Promise<void> {
  await openPage(page, `/labs/integration/?hud=0&governor=off&without=cockpit&scene=pad${live ? '' : '&deterministic=1&paused=1'}`, { timeoutMs: 240_000 });
}
/** SECOND_SITE_LIVE=1: the lab as fleet-pads opened it (its clock running), pictures after the page settles. */
const live = process.env.SECOND_SITE_LIVE === '1';

/** Place the camera (and the sun, azimuth / elevation at the pad) and wait for the page to settle. */
async function place(page: Page, s: SiteCams, cam: Cam, sun: [number, number]): Promise<void> {
  await page.evaluate(
    ([site, c, sunAz, sunEl]) => {
      type Lab = Window & { __integration?: IntegrationLab };
      const lab = (window as Lab).__integration!;
      const def = lab.app.defs.sites[site.site]!;
      const R = lab.app.defs.bodies[def.bodyId]!.radius;
      const rad = Math.PI / 180;
      const padAt = (id: string) => (id === 'pad' ? { latDeg: def.location.latDeg, lonDeg: def.location.lonDeg, padElevation: def.location.padElevation } : def.location.pads![id]!);
      const at = ([id, e, n, up]: [string, number, number, number]) => {
        const p = padAt(id);
        return { bodyId: def.bodyId, latDeg: p.latDeg + n / (R * rad), lonDeg: p.lonDeg + e / (R * rad * Math.cos(p.latDeg * rad)), alt: (typeof p.padElevation === 'number' ? p.padElevation : 0) + up };
      };
      lab.app.camera.settings.fovY = c.fovDeg * rad;
      lab.setSun(at([site.pad, 0, 0, 0]), sunAz, sunEl);
      lab.lookFromTo(at(c.from), at(c.to));
    },
    [s, cam, sun[0], sun[1]] as const,
  );
  await waitIdle(page, 120, 300_000);
}

/** The shore camera: march from the pad towards the sea to where the ground first lies 10 m below the pad. */
async function shoreCam(page: Page, s: SiteCams): Promise<Cam> {
  const r = await page.evaluate(async (site) => {
    type Lab = Window & { __integration?: IntegrationLab };
    const lab = (window as Lab).__integration!;
    const def = lab.app.defs.sites[site.site]!;
    const R = lab.app.defs.bodies[def.bodyId]!.radius;
    const rad = Math.PI / 180;
    const p = site.pad === 'pad' ? { latDeg: def.location.latDeg, lonDeg: def.location.lonDeg } : def.location.pads![site.pad]!;
    const a = site.seaAzDeg * rad;
    const h0 = await lab.groundHeight(def.bodyId, p.latDeg, p.lonDeg);
    const heightAt = (d: number) => lab.groundHeight(def.bodyId, p.latDeg + (d * Math.cos(a)) / (R * rad), p.lonDeg + (d * Math.sin(a)) / (R * rad * Math.cos(p.latDeg * rad)));
    let shore = 0;
    let edge = 0;
    for (let d = 200; d <= 4000; d += 10) {
      const h = await heightAt(d);
      if (edge === 0 && h < h0 - 10) edge = d;
      if (h < 0.5) {
        shore = d;
        break;
      }
    }
    edge = Math.max(edge - 60, 150);
    return { edge, hEdge: await heightAt(edge), shore, h0 };
  }, s);
  console.log(`[${s.id}] shore camera: cliff edge ${r.edge} m from the pad (ground ${r.hEdge.toFixed(1)} m), shoreline ${r.shore} m (pad ground ${r.h0.toFixed(1)} m)`);
  const a = (s.seaAzDeg * Math.PI) / 180;
  const ahead = r.shore + 600;
  // Heights relative to the pad's ground: 30 m over the ground behind the edge, the sea's level ahead.
  return { name: 'shore', fovDeg: 60, from: [s.pad, r.edge * Math.sin(a), r.edge * Math.cos(a), r.hEdge - r.h0 + 30], to: [s.pad, ahead * Math.sin(a + 0.35), ahead * Math.cos(a + 0.35), -r.h0] };
}

async function shot(page: Page, name: string): Promise<void> {
  const image = live ? await page.screenshot() : await captureDeterministic(page, 64, 300_000);
  const file = path.join(process.cwd(), 'out', 'screens', 'second-site', tag, `${name}.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, image);
  console.log(`[second-site] ${file} mean ${pngStats(image).meanLuma.toFixed(1)}`);
}

const NOON: [number, number] = [170, 58];
const SUNSET: [number, number] = [250, 4];

test('the second site: Madrakah and Ka Lae from the same cameras, the shelf sea term by term', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  await openLab(page);
  if (wants('madrakah')) {
    const list = [...cams(MADRAKAH), await shoreCam(page, MADRAKAH)];
    for (const [time, sun] of [['noon', NOON], ['sunset', SUNSET]] as const) {
      for (const c of list) {
        await place(page, MADRAKAH, c, sun);
        await shot(page, `madrakah-${time}-${c.name}`);
      }
    }
    // The lead's filed picture (fleet-pads 'row'): the same camera and the sun of a Madrakah morning.
    await place(page, MADRAKAH, { name: 'filed', fovDeg: 24, from: ['lc-8', 1700, -1000, 120], to: ['lc-9', 0, 0, 20] }, [115, 32]);
    await shot(page, 'madrakah-filed-2km');
  }
  if (wants('kalae')) {
    const list = [...cams(KALAE), await shoreCam(page, KALAE)];
    for (const c of list) {
      await place(page, KALAE, c, NOON);
      await shot(page, `kalae-noon-${c.name}`);
    }
  }
  if (wants('probe')) {
    // What the ocean does at the shelf: its state and the near field it publishes, at Ka Lae's pad and at the
    // filed camera, with what the lab loaded, switched off or could not make.
    type OceanProbe = { debug: { state(): Record<string, unknown>; nearField(): Record<string, unknown> } };
    for (const [s, c] of [
      [KALAE, cams(KALAE)[1]!],
      [MADRAKAH, { name: 'filed', fovDeg: 24, from: ['lc-8', 1700, -1000, 120], to: ['lc-9', 0, 0, 20] } as Cam],
    ] as const) {
      await place(page, s, c, [115, 32]);
      for (const when of ['settled', 'after 60 more frames']) {
        if (when !== 'settled') await waitIdle(page, 60, 120_000);
        const r = await page.evaluate(() => {
          const lab = (window as Window & { __integration?: IntegrationLab }).__integration!;
          const o = lab.handles['ocean.createOceanFeature'] as OceanProbe | undefined;
          const st = o?.debug.state() ?? null;
          return { loaded: lab.loaded, problems: lab.problems, quarantined: lab.quarantined, state: st && { active: st.active, bodyId: st.bodyId, patches: st.patches, cameraHeight: st.cameraHeight, chartAnchor: st.chartAnchor }, nearField: o?.debug.nearField() ?? null, errors: window.__test!.errors };
        });
        console.log(`[probe ${s.id}, ${when}] ${JSON.stringify(r)}`);
      }
      await shot(page, `probe-${s.id}-${c.name}`);
    }
  }
  if (wants('foam') || wants('foamdiag')) {
    // Request ocean-24: the near-shore water at both sites from 100 m, 600 m and 2 km (a camera along the coast and a
    // little out to sea, looking at the shoreline the shore camera's march finds), and the two views of the request
    // (Madrakah's row from 2 km, Ka Lae's row from 600 m). `foamdiag` adds what the foam is made of: the foam map's
    // terms (breaker, density, mapped), the surf's inputs (depth, swell, film) and the picture without foam.
    type OceanHandle = { debug: { setDebugView(v: string): void; setProfileSkip(mask: number): void } };
    /** The ocean's debug view and its profile switches (2 = no foam). */
    const ocean = (view: string, skip: number): Promise<void> =>
      page.evaluate(
        ([v, k]) => {
          const o = (window as Window & { __integration?: IntegrationLab }).__integration!.handles['ocean.createOceanFeature'] as OceanHandle;
          o.debug.setDebugView(v);
          o.debug.setProfileSkip(k);
        },
        [view, skip] as const,
      );
    for (const s of [MADRAKAH, KALAE]) {
      // The shoreline point the shore camera looks past: where the ground first lies under 0.5 m on the way from the
      // pad along the sea's azimuth.
      const a = (s.seaAzDeg * Math.PI) / 180;
      const shoreAt = await page.evaluate(async (site) => {
        const lab = (window as Window & { __integration?: IntegrationLab }).__integration!;
        const def = lab.app.defs.sites[site.site]!;
        const R = lab.app.defs.bodies[def.bodyId]!.radius;
        const rad = Math.PI / 180;
        const p = site.pad === 'pad' ? { latDeg: def.location.latDeg, lonDeg: def.location.lonDeg } : def.location.pads![site.pad]!;
        const az = site.seaAzDeg * rad;
        for (let d = 200; d <= 6000; d += 10) {
          const h = await lab.groundHeight(def.bodyId, p.latDeg + (d * Math.cos(az)) / (R * rad), p.lonDeg + (d * Math.sin(az)) / (R * rad * Math.cos(p.latDeg * rad)));
          if (h < 0.5) return { d, h0: await lab.groundHeight(def.bodyId, p.latDeg, p.lonDeg) };
        }
        return { d: 0, h0: 0 };
      }, s);
      const S = [shoreAt.d * Math.sin(a), shoreAt.d * Math.cos(a)];
      const b = a + (120 * Math.PI) / 180;
      const coast = [100, 600, 2000].map(
        (D): Cam => ({ name: `coast-${D < 1000 ? `${D}m` : `${D / 1000}km`}`, fovDeg: D <= 100 ? 50 : D <= 600 ? 35 : 24, from: [s.pad, S[0]! + D * Math.sin(b), S[1]! + D * Math.cos(b), -shoreAt.h0 + 0.3 * D + 10], to: [s.pad, S[0]!, S[1]!, -shoreAt.h0] }),
      );
      console.log(`[${s.id}] coast cameras about the shoreline ${shoreAt.d} m from the pad (pad ground ${shoreAt.h0.toFixed(1)} m)`);
      const list = [...coast, s === MADRAKAH ? cams(s)[2]! : cams(s)[1]!];
      for (const c of list) {
        await place(page, s, c, NOON);
        await shot(page, `foam-${s.id}-${c.name}`);
        // (The terms at the camera from 100 m and at the request's own view.)
        if (!wants('foamdiag') || (c.name.startsWith('coast') && c.name !== 'coast-100m')) continue;
        for (const [v, k, tagged] of [['foamMap', 0, 'foamMap'], ['surf', 0, 'surf'], ['none', 2, 'nofoam']] as const) {
          await ocean(v, k);
          await waitIdle(page, 30, 120_000);
          await shot(page, `foam-${s.id}-${c.name}-${tagged}`);
        }
        await ocean('none', 0);
      }
    }
  }
  if (wants('diag')) {
    type OceanHandle = { debug: { setDebugView(v: string): void; forceNearFieldOff(off: boolean): void; state(): { active: boolean; patches: number } } };
    const views = ['none', 'skyReflection', 'body', 'sunSpecular', 'refraction'];
    for (const c of [{ name: 'filed', fovDeg: 24, from: ['lc-8', 1700, -1000, 120], to: ['lc-9', 0, 0, 20] } as Cam, await shoreCam(page, MADRAKAH)]) {
      await place(page, MADRAKAH, c, [115, 32]);
      for (const v of views) {
        await page.evaluate((view) => ((window as Window & { __integration?: IntegrationLab }).__integration!.handles['ocean.createOceanFeature'] as OceanHandle).debug.setDebugView(view), v);
        await waitIdle(page, 30, 120_000);
        await shot(page, `diag-${c.name}-${v}`);
      }
      await page.evaluate(() => {
        const o = (window as Window & { __integration?: IntegrationLab }).__integration!.handles['ocean.createOceanFeature'] as OceanHandle;
        o.debug.setDebugView('none');
        o.debug.forceNearFieldOff(true);
      });
      await waitIdle(page, 30, 120_000);
      await shot(page, `diag-${c.name}-farform`);
      await page.evaluate(() => ((window as Window & { __integration?: IntegrationLab }).__integration!.handles['ocean.createOceanFeature'] as OceanHandle).debug.forceNearFieldOff(false));
    }
  }
  expect(await page.evaluate(() => window.__test!.errors), 'page errors').toEqual([]);
});
