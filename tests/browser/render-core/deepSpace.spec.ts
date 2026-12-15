/**
 * THE CRAFT ALONE IN DEEP SPACE (round picture-stability 9, item 4; the mission critic's items 15 and 9: 08-moon-soi-enter,
 * 12-moon-soi-exit, 13-earth-perigee-targeted). The integration lab's translunar scene, the chase camera on the stack, the
 * sun pinned relative to the camera: FRONT (the sun behind the camera: 12's light, the full Moon in its frame), SIDE (90
 * degrees: 08's), BACK (the sun 40 degrees off the line to the craft, behind it and outside the frame: 13's). Each
 * arm frame-exact, with the meter's own record: its input (MeterInput, replayable outside the page) and its read-out.
 * Pictures and records out/screens/picture-stability-<DEEP_ROUND>/deep/<arm>.png, <arm>-meter.json.
 *
 *   DEEP_ROUND=picture-stability-9 node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/deepSpace.spec.ts --project=functional --workers=1
 */
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { assertDiscreteGpu, captureDeterministic, expectNoErrors, openPage, test } from '../harness';

test.use({ viewport: { width: 1280, height: 720 } });

const OUT = path.join(process.cwd(), 'out', 'screens', process.env['DEEP_ROUND'] ?? 'picture-stability-9', 'deep');
const QUERY = process.env['DEEP_QUERY'] ?? 'scene=translunar&vehicle=meridian-lunar';

/** The sun's direction relative to the line from the camera to the craft: the angle off it, degrees (0 = behind the craft). */
const ARMS: { name: string; offDeg: number }[] = [
  { name: 'front', offDeg: 180 },
  { name: 'side', offDeg: 90 },
  { name: 'back', offDeg: 40 },
];

async function placeSun(page: Page, offDeg: number): Promise<void> {
  await page.evaluate((off) => {
    const lab = window.__integration!;
    const app = lab.app;
    const s = app.snapshot();
    const v = s.vessels.find((x) => x.id === s.activeVesselId)!;
    const cam = app.cameraState();
    type V = { x: number; y: number; z: number };
    const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
    const norm = (a: V): V => {
      const n = Math.hypot(a.x, a.y, a.z);
      return { x: a.x / n, y: a.y / n, z: a.z / n };
    };
    // From the camera to the craft (ROOT), and a perpendicular: the camera's up.
    const f = norm(sub(v.rRoot, cam.positionRoot));
    const q = cam.qViewToRoot;
    const rot = (qq: { x: number; y: number; z: number; w: number }, p: V): V => {
      const t = { x: 2 * (qq.y * p.z - qq.z * p.y), y: 2 * (qq.z * p.x - qq.x * p.z), z: 2 * (qq.x * p.y - qq.y * p.x) };
      return { x: p.x + qq.w * t.x + (qq.y * t.z - qq.z * t.y), y: p.y + qq.w * t.y + (qq.z * t.x - qq.x * t.z), z: p.z + qq.w * t.z + (qq.x * t.y - qq.y * t.x) };
    };
    const up = rot(q, { x: 0, y: 1, z: 0 });
    const a = (off * Math.PI) / 180;
    const d = norm({ x: f.x * Math.cos(a) + up.x * Math.sin(a), y: f.y * Math.cos(a) + up.y * Math.sin(a), z: f.z * Math.cos(a) + up.z * Math.sin(a) });
    // Into the vessel's frame (the conjugate of its attitude).
    const conj = { x: -v.q.x, y: -v.q.y, z: -v.q.z, w: v.q.w };
    lab.setSunInVesselFrame(rot(conj, d));
  }, offDeg);
}

test('the craft alone in deep space: front, side and back light, with the meter\'s own record', async ({ page, pageLog }) => {
  test.setTimeout(900_000);
  fs.mkdirSync(OUT, { recursive: true });
  await openPage(page, `/labs/integration/?${QUERY}&hud=0&governor=off&deterministic=1&paused=1&coredebug=1`, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await page.evaluate(() => window.__test!.waitFrames(5));
  await page.evaluate(() => {
    const lab = window.__integration!;
    lab.orbitVesselPoint(30, 10, 30);
    lab.app.camera.settings.kind = 'external';
  });
  await page.evaluate(() => window.__test!.waitFrames(3));
  // Each arm with the meter's rule 12 (the stage `meterShadowOpens`, on in the game) and without it.
  const runs = ARMS.flatMap((a) => [{ ...a, rule12: true, file: a.name }, { ...a, rule12: false, file: `${a.name}-rule12off` }]);
  for (const arm of runs) {
    await page.evaluate((v) => void (globalThis as unknown as { __core: { setStages(s: Record<string, boolean>): unknown } }).__core.setStages({ meterShadowOpens: v }), arm.rule12);
    await placeSun(page, arm.offDeg);
    const image = await captureDeterministic(page, 64);
    fs.writeFileSync(path.join(OUT, `${arm.file}.png`), image);
    const rec = await page.evaluate(() => {
      const r = window.__lab!.renderer;
      return { info: r.exposureInfo(), input: r.meterInput() };
    });
    fs.writeFileSync(path.join(OUT, `${arm.file}-meter.json`), JSON.stringify({ arm, ...rec }));
    const i = rec.info;
    const m = rec.input as { sunLitFraction?: number; litObjectInView?: boolean; sunIlluminance?: number; sunVisibility?: number } | null;
    console.log(`[deep] ${arm.file} (sun ${arm.offDeg} deg off the line to the craft): ev100 ${i.ev100.toFixed(2)} target ${i.targetEv100.toFixed(2)}; lit ${i.litFraction.toFixed(4)} of the frame, weight ${i.histogramWeight.toFixed(3)}, prior ${i.evPrior.toFixed(2)}, histogram ${i.evHistogram.toFixed(2)}; floor ${i.sunlitFloor.toFixed(2)}, incident ${i.incident.toFixed(2)} (${i.incidentEv.toFixed(2)} EV); sunlit share ${(m?.sunLitFraction ?? 0).toFixed(5)}, lit object in view ${String(m?.litObjectInView)}, sun ${m?.sunIlluminance?.toFixed(0)} lux x ${m?.sunVisibility?.toFixed(2)}`);
  }
  await expectNoErrors(page, pageLog);
});
