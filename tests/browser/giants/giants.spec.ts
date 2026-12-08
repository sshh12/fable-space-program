/**
 * planet-render round 1: the pictures of the four giants and their measures (the round's acceptance a-d, g),
 * from the giants lab with the universe's time frozen. Every picture goes to out/screens/planet-render/ and is
 * LOOKED AT; the measures go to out/screens/planet-render/measures.json (one key per test).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, captureSettled, expect, expectNoErrors, openPage, test } from '../harness';
import type { GiantView } from '../../../labs/giants/main';

const DIR = path.resolve('out/screens/planet-render');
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
  test(`${giant}: full disc at 20 radii at phase 0 / 90 / 150, the limb from low orbit, the terminator`, async ({ page, pageLog }) => {
    test.setTimeout(240_000);
    await open(page, giant);
    const ev: Record<string, number> = {};
    for (const phase of [0, 90, 150]) ev[`disc-${phase}`] = (await shot(page, `${giant}-disc-${phase}`, { radii: 20, phaseDeg: phase, fovDeg: 7 })).ev;
    ev['limb'] = (await shot(page, `${giant}-limb`, { altitude: 3.0e6, phaseDeg: 45, look: 'limb', fovDeg: 14 })).ev;
    ev['terminator'] = (await shot(page, `${giant}-terminator`, { radii: 3, phaseDeg: 90, fovDeg: 32 })).ev;
    const st = (await status(page)).find((s) => s.bodyId === giant)!;
    record(giant, { ev, status: st });
    expect(st.state).toBe('ready');
    await expectNoErrors(page, pageLog);
  });
}

test('saturn: the rings from 30 degrees above, edge-on, from the unlit side, and the planet\'s shadow across them', async ({ page, pageLog }) => {
  test.setTimeout(240_000);
  await open(page, 'saturn');
  const sunElevation = await page.evaluate(() => {
    const s = window.__giants!.app.snapshot().bodies.find((b) => b.id === 'saturn')!;
    const q = s.qFixedToRoot;
    // The spin axis: the body frame's +Z in ROOT axes.
    const z = { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
    return (Math.asin(s.sunDir.x * z.x + s.sunDir.y * z.y + s.sunDir.z * z.z) * 180) / Math.PI;
  });
  const lit = Math.sign(sunElevation) || 1;
  const ev: Record<string, number> = {};
  ev['above'] = (await shot(page, 'saturn-rings-above', { radii: 20, phaseDeg: 0, ring: { elevationDeg: 30 * lit, azimuthDeg: 20 }, fovDeg: 18 })).ev;
  ev['edge'] = (await shot(page, 'saturn-rings-edge', { radii: 20, phaseDeg: 0, ring: { elevationDeg: 0, azimuthDeg: 50 }, fovDeg: 18 })).ev;
  ev['unlit'] = (await shot(page, 'saturn-rings-unlit', { radii: 20, phaseDeg: 0, ring: { elevationDeg: -25 * lit, azimuthDeg: 40 }, fovDeg: 18 })).ev;
  ev['shadow'] = (await shot(page, 'saturn-rings-shadow', { radii: 12, phaseDeg: 0, ring: { elevationDeg: 25 * lit, azimuthDeg: 140 }, fovDeg: 30 })).ev;
  record('saturn-rings', { sunElevationDeg: sunElevation, ev });
  await expectNoErrors(page, pageLog);
});

test('jupiter: the limb against the computed outline of its ellipsoid at 20 radii, within 1 px', async ({ page, pageLog }) => {
  test.setTimeout(180_000);
  await open(page, 'jupiter');
  await page.evaluate(() => window.__giants!.app.renderer.setJitter(false));
  await shot(page, 'jupiter-outline', { radii: 20, phaseDeg: 30, fovDeg: 7 });
  const r = await page.evaluate(async () => {
    const lab = window.__giants!;
    const depth = await lab.app.renderer.readDepth();
    const pts = lab.outline(720);
    const at = (x: number, y: number): number => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      if (xi < 0 || yi < 0 || xi >= depth.width || yi >= depth.height) return 0;
      return depth.data[yi * depth.width + xi]!;
    };
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const errors: number[] = [];
    for (const p of pts) {
      // Along the line from the centre through the outline point: the last pixel centre of the deck.
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      let edge = NaN;
      for (let s = -6; s <= 6; s += 0.05) {
        const inside = at(p.x + ux * s, p.y + uy * s) > 0;
        const next = at(p.x + ux * (s + 0.05), p.y + uy * (s + 0.05)) > 0;
        if (inside && !next) {
          edge = s;
          break;
        }
      }
      errors.push(edge);
    }
    const finite = errors.filter(Number.isFinite).map(Math.abs);
    return { points: pts.length, found: finite.length, max: Math.max(...finite), mean: finite.reduce((a, b) => a + b, 0) / finite.length, radiusPx: Math.hypot(pts[0]!.x - cx, pts[0]!.y - cy) };
  });
  record('jupiter-outline', r);
  expect(r.found).toBe(r.points);
  // The edge found on pixel centres lies within half a pixel of the true one; the outline within 1 px of it.
  expect(r.max).toBeLessThan(1);
  await expectNoErrors(page, pageLog);
});

test('the giants in the integrated lab: Jupiter and Saturn with every package registered', async ({ page, pageLog }) => {
  test.setTimeout(240_000);
  await openPage(page, '/labs/integration/?scene=lowOrbit&paused=1&features=all&fov=8');
  await assertDiscreteGpu(page);
  const info = await page.evaluate(() => ({ loaded: window.__integration!.loaded, problems: window.__integration!.problems }));
  expect(info.loaded).toContain('giants');
  const states: Record<string, unknown> = {};
  for (const [body, phase] of [['jupiter', 30], ['saturn', 20]] as const) {
    await page.evaluate(
      ({ body, phase }) => {
        const lab = window.__integration!;
        lab.setRenderRoot(body);
        const def = window.__lab!.defs.bodies[body]!;
        lab.viewBodyAtPhase(body, phase, 20 * def.shape!.equatorialRadius, 15);
      },
      { body, phase },
    );
    const png = await captureSettled(page, 48);
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, `integrated-${body}.png`), png);
    states[body] = await page.evaluate((b) => {
      const g = window.__integration!.app.renderer.featureOrder();
      return { features: g, ev: window.__lab!.renderer.exposureInfo().ev100, b };
    }, body);
  }
  record('integrated', { loaded: info.loaded, problems: info.problems, states });
  expect(pageLog.messages.filter((m) => /giants/i.test(m))).toEqual([]);
  expect(await page.evaluate(() => window.__test!.errors)).toEqual([]);
});

test('jupiter: the hand-over from the far image (4 to 12 px), then an approach from 100 radii to the 1-bar level', async ({ page, pageLog }) => {
  test.setTimeout(420_000);
  await open(page, 'jupiter', '&stars=0');
  // (1) The hand-over at full phase, fov 60 deg: the body's light at the camera against the far image's law.
  const handover: unknown[] = [];
  for (const px of [3, 4, 5, 6, 7, 8, 10, 12, 14]) {
    const m = await page.evaluate(async (px) => {
      const lab = window.__giants!;
      const def = lab.app.defs.bodies['jupiter']!;
      const fov = (60 * Math.PI) / 180;
      const f0 = lab.app.renderer.frameContext!;
      const pxAngle = (2 * Math.tan(fov / 2)) / f0.renderSize[1];
      const radii = (2 * def.shape!.equatorialRadius) / (px * pxAngle) / def.shape!.equatorialRadius;
      lab.view({ radii, phaseDeg: 0.5, fovDeg: 60 });
      await window.__test!.waitFrames(12);
      const f = lab.app.renderer.frameContext!;
      const [w, h] = f.renderSize;
      // (The far image's wings reach 48 px.)
      const half = Math.ceil(px) + 64;
      const rect = { x: Math.floor(w / 2 - half), y: Math.floor(h / 2 - half), width: 2 * half, height: 2 * half };
      const lum = await lab.readLuminance(rect);
      const omega = ((2 * Math.tan(f.camera.fovY / 2)) / h) ** 2;
      const sum = [0, 0, 0];
      for (let i = 0; i < lum.width * lum.height; i++) for (let c = 0; c < 3; c++) sum[c]! += lum.data[i * 4 + c]! * omega;
      const pose = f.bodyPose('jupiter');
      const d = Math.hypot(pose.centerRelCam.x, pose.centerRelCam.y, pose.centerRelCam.z);
      const e = f.sun.illuminance;
      const R = def.radius;
      const y = 0.2126 * sum[0]! + 0.7152 * sum[1]! + 0.0722 * sum[2]!;
      const imp = lab.sky?.impostors().find((i) => i.bodyId === 'jupiter');
      return { px, diameterPx: imp?.diameterPx ?? null, weight: imp?.weight ?? 0, albedo: (y / e) * (d / R) ** 2, chroma: [sum[0]! / y, sum[2]! / y] };
    }, px);
    handover.push(m);
  }
  record('jupiter-handover', handover);
  await shot(page, 'jupiter-handover-12px', { radii: 104, phaseDeg: 0.5, fovDeg: 60 });

  // (2) The approach at phase 45 from 100 radii to 10 km over the deck: a body on the screen in every frame.
  const steps: unknown[] = [];
  const a = 71492e3;
  const n = 28;
  for (let i = 0; i < n; i++) {
    const altitude = Math.exp(Math.log(99 * a) + ((Math.log(1e4) - Math.log(99 * a)) * i) / (n - 1));
    const m = await page.evaluate(async (altitude) => {
      const lab = window.__giants!;
      lab.view({ altitude, phaseDeg: 45, fovDeg: 50 });
      await window.__test!.waitFrames(6);
      const f = lab.app.renderer.frameContext!;
      const [w, h] = f.renderSize;
      const lum = await lab.readLuminance({ x: 0, y: 0, width: w, height: h });
      let lit = 0;
      let sum = 0;
      for (let k = 0; k < w * h; k++) {
        const y = 0.2126 * lum.data[k * 4]! + 0.7152 * lum.data[k * 4 + 1]! + 0.0722 * lum.data[k * 4 + 2]!;
        if (y > 1e-3) lit++;
        sum += y;
      }
      return { altitude, litShare: lit / (w * h), meanLuminance: sum / (w * h), ev: lab.app.renderer.exposureInfo().ev100 };
    }, altitude);
    steps.push(m);
    if (i % 5 === 0 || i === n - 1) {
      const png = await page.screenshot();
      fs.writeFileSync(path.join(DIR, `jupiter-approach-${String(i).padStart(2, '0')}.png`), png);
    }
  }
  record('jupiter-approach', steps);
  for (const s of steps as { litShare: number }[]) expect(s.litShare).toBeGreaterThan(0);
  await expectNoErrors(page, pageLog);
});
