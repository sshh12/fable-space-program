/**
 * THE SKY'S FAR IMAGES ARE THE BRIGHTEST BODIES: ONE LOOK AT AN EVENING WITH VENUS UP (review 1 of
 * bodies-activation, finding 3; the choice itself is held headless by tests/unit/sky/farImages.test.ts).
 *
 * The integration lab on a real session at the home pad (the live library of 32 bodies), the clock set to two
 * instants at which the first sixteen of the snapshot's order held no Venus:
 *   - an evening, +589.47 d from the start of lunar-direct: the sun 14 deg down, the planet 29 deg up in the
 *     west at magnitude -4.6 (found by a scan of the body system; 20 bodies qualify for a far image);
 *   - the review's own instant, +188.84 d, before dawn: the planet 10.5 deg up in the east (its list then was
 *     sixteen bodies without it, and the middle of its picture was empty).
 * The camera looks straight at the planet (the inner neighbour of the home body, BY ROLE: the body round the
 * star that is nearer to it than the home body and farthest out). Held: the planet is one of the feature's
 * far images, there are no more than sixteen, and from above the weather (20 km up, the evening) it is a
 * point of light in the middle of the picture. The pictures are saved to out/screens/sky/ to be looked at.
 */
import { PNG } from 'pngjs';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, saveScreenshot, test, waitIdle } from '../harness';

interface Look {
  name: string;
  ut: number;
  /** Clockwise from north, and above the horizon, deg. */
  az: number;
  el: number;
  /** Height of the camera above the reference radius, m. */
  alt: number;
}
/** In the order of their instants: the clock of a universe does not go back. */
const LOOKS: Look[] = [
  { name: 'before-dawn-pad', ut: 954556618.8416667, az: 106.93, el: 10.48, alt: 300 },
  { name: 'evening-pad', ut: 989171218.8416667, az: 289.91, el: 29.11, alt: 300 },
  { name: 'evening-20km', ut: 989171218.8416667, az: 289.91, el: 29.11, alt: 20_000 },
];

/** The brightest level and the number of lit pixels (above 24) of the `size` by `size` pixels in the middle of a PNG. */
function middle(buffer: Buffer, size = 64): { max: number; lit: number } {
  const png = PNG.sync.read(buffer);
  const x0 = Math.floor(png.width / 2 - size / 2);
  const y0 = Math.floor(png.height / 2 - size / 2);
  let max = 0;
  let lit = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 4 * ((y0 + y) * png.width + (x0 + x));
      const l = (png.data[i]! + png.data[i + 1]! + png.data[i + 2]!) / 3;
      max = Math.max(max, l);
      if (l > 24) lit++;
    }
  }
  return { max: Math.round(max), lit };
}

test.setTimeout(600_000);

test('an evening with Venus up, and the review\'s instant before dawn: the planet is one of the sixteen far images, and a point of light from above the weather', async ({ page, pageLog }) => {
  await openPage(page, '/labs/integration/?sim=real&scenario=lunar-direct&hud=0&governor=off&deterministic=1&paused=1&fov=60', { timeoutMs: 180_000 });
  await assertDiscreteGpu(page);
  await waitIdle(page, 8, 180_000);
  for (const look of LOOKS) {
    const info = await page.evaluate(async (c) => {
      interface Vec {
        x: number;
        y: number;
        z: number;
      }
      interface FarImage {
        bodyId: string;
        weight: number;
        illuminance: number;
        diameterPx: number;
      }
      const lab = (
        window as unknown as {
          __integration: { handles: Record<string, unknown>; surface(bodyId: string, latDeg: number, lonDeg: number, alt: number, headingDeg: number, pitchDeg: number): void };
        }
      ).__integration;
      const app = window.__integration!.app;
      const defs = app.defs;
      const site = Object.values(defs.sites).sort((a, b) => (a.id < b.id ? -1 : 1))[0]!;
      (app.sim as unknown as { debug: { setUt(ut: number): void } }).debug.setUt(c.ut);
      lab.surface(site.bodyId, site.location.latDeg, site.location.lonDeg, c.alt, c.az, c.el);
      app.renderer.setExposureOverride(3);
      await window.__test!.waitFrames(60);
      // The sky feature among what the lab's packages returned: the one object that states its far images.
      const find = (o: unknown, depth: number): { impostors(): FarImage[] } | null => {
        if (!o || typeof o !== 'object' || depth > 2 || ArrayBuffer.isView(o) || Array.isArray(o)) return null;
        if (typeof (o as { impostors?: unknown }).impostors === 'function') return o as { impostors(): FarImage[] };
        if (depth === 2) return null;
        for (const v of Object.values(o)) {
          const r = find(v, depth + 1);
          if (r) return r;
        }
        return null;
      };
      const sky = find(lab.handles, 0);
      const fc = (app.renderer as unknown as { frameContext: { snapshot: { starId: string; bodies: { id: string; sunDistance: number }[] }; view: ArrayLike<number>; bodyPose(id: string): { centerRelCam: Vec } } }).frameContext;
      const s = fc.snapshot;
      // BY ROLE: the home body's inner neighbour, the body round the star nearer to it than the home body and farthest out.
      const homeSun = s.bodies.find((b) => b.id === site.bodyId)!.sunDistance;
      const planet = s.bodies.filter((b) => defs.bodies[b.id]?.parent === s.starId && b.sunDistance < homeSun).sort((a, b) => b.sunDistance - a.sunDistance)[0]!;
      const rel = fc.bodyPose(planet.id).centerRelCam;
      const d = Math.hypot(rel.x, rel.y, rel.z);
      const forward = { x: -fc.view[2]!, y: -fc.view[6]!, z: -fc.view[10]! };
      const cosOff = (rel.x * forward.x + rel.y * forward.y + rel.z * forward.z) / d;
      const list = sky ? sky.impostors() : null;
      return {
        skyFound: sky !== null,
        bodies: s.bodies.length,
        planet: planet.id,
        offAxisDeg: (Math.acos(Math.max(-1, Math.min(1, cosOff))) * 180) / Math.PI,
        farImages: list ? list.map((i) => i.bodyId) : [],
        its: list?.find((i) => i.bodyId === planet.id) ?? null,
      };
    }, look);
    await waitIdle(page, 8, 180_000);
    const shot = await saveScreenshot(page, 'sky', `far-images-${look.name}`);
    const px = middle(shot.buffer);
    console.log(`[far images] ${look.name}: ${JSON.stringify({ ...info, middle: px })}`);
    expect(info.skyFound, 'the sky feature of the lab').toBe(true);
    expect(info.bodies, 'the snapshot of the live library').toBeGreaterThan(16);
    expect(info.offAxisDeg, `${look.name}: the camera looks at ${info.planet}`).toBeLessThan(1);
    expect(info.farImages.length, look.name).toBeLessThanOrEqual(16);
    expect(info.farImages, `${look.name}: ${info.planet} among the far images`).toContain(info.planet);
    expect(info.its!.weight, `${look.name}: its far image is drawn whole`).toBeGreaterThan(0.99);
    // Above the weather the planet is a point of light in the middle of the picture (the review's empty middle: level 6).
    if (look.alt >= 10_000) expect(px.max, `${look.name}: the brightest level in the middle of the picture`).toBeGreaterThan(40);
  }
  await expectNoErrors(page, pageLog);
});
