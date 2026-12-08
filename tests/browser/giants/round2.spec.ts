/**
 * planet-render round 2: the pictures and measures of the lead's decisions D1 (the deck's brightness: the published
 * disc-centre I/F, a physical albedo under a soft ceiling) and D2 (the hazes: the limb darkens, it does not turn
 * blue), from the giants lab with the universe's time frozen; the same views as round 1 (giants.spec.ts), so that
 * round 1's pictures in out/screens/planet-render/ are the BEFORE and these in out/screens/planet-render/r2/ the
 * AFTER. Every picture is LOOKED AT; the measures go to out/screens/planet-render/r2/measures.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, captureSettled, expect, expectNoErrors, openPage, test } from '../harness';
import type { GiantView } from '../../../labs/giants/main';

const DIR = path.resolve('out/screens/planet-render/r2');
const MEASURES = path.join(DIR, 'measures.json');

function record(key: string, value: unknown): void {
  fs.mkdirSync(DIR, { recursive: true });
  const all = fs.existsSync(MEASURES) ? (JSON.parse(fs.readFileSync(MEASURES, 'utf8')) as Record<string, unknown>) : {};
  all[key] = value;
  fs.writeFileSync(MEASURES, JSON.stringify(all, null, 1));
}

async function open(page: Page, giant: string, extra = ''): Promise<void> {
  await openPage(page, `/labs/giants/?giant=${giant}&paused=1&hud=0${extra}`);
  await assertDiscreteGpu(page);
  await page.evaluate(() => window.__test!.setDeterministic(true));
}

async function shot(page: Page, name: string, view: GiantView): Promise<{ ev: number }> {
  await page.evaluate((v) => window.__giants!.view(v), view);
  const png = await captureSettled(page, 48);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, `${name}.png`), png);
  return page.evaluate(() => ({ ev: window.__giants!.app.renderer.exposureInfo().ev100 }));
}

const status = (page: Page) => page.evaluate(() => window.__giants!.giants.status());

for (const giant of ['jupiter', 'saturn', 'uranus', 'neptune']) {
  test(`${giant}: the disc at phase 0 / 90 / 150, the limb, the terminator; the disc-centre I/F, the geometric albedo and the limb's profile at full phase`, async ({ page, pageLog }) => {
    test.setTimeout(300_000);
    await open(page, giant);
    const ev: Record<string, number> = {};
    ev['disc-0'] = (await shot(page, `${giant}-disc-0`, { radii: 20, phaseDeg: 0, fovDeg: 7 })).ev;
    // (Phase 0: the camera on the line to the Sun; mu = mu0 over the whole disc.)
    const disc = await page.evaluate(() => window.__giants!.measureDisc(20));
    for (const phase of [90, 150]) ev[`disc-${phase}`] = (await shot(page, `${giant}-disc-${phase}`, { radii: 20, phaseDeg: phase, fovDeg: 7 })).ev;
    ev['limb'] = (await shot(page, `${giant}-limb`, { altitude: 3.0e6, phaseDeg: 45, look: 'limb', fovDeg: 14 })).ev;
    ev['terminator'] = (await shot(page, `${giant}-terminator`, { radii: 3, phaseDeg: 90, fovDeg: 32 })).ev;
    const st = (await status(page)).find((s) => s.bodyId === giant)!;
    record(giant, { ev, disc, status: st });
    expect(st.state).toBe('ready');
    expect(disc.pixels).toBeGreaterThan(100_000);
    // The deck's albedo never passes its ceiling.
    expect(st.normalisation!.maxAlbedo).toBeLessThanOrEqual(st.normalisation!.ceiling);
    await expectNoErrors(page, pageLog);
  });
}
