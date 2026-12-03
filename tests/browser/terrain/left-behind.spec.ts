/**
 * A CRAFT LEFT BEHIND IS NO LOD OBSERVER FOR A FAR CAMERA (the lead's rule of 18926bbe, src/camera/listener.ts:
 * a vessel near a surface is an observer only while the view is about it - the craft the viewer sits in or
 * follows - or the camera is within OBSERVER_CAMERA_RANGE, 20 km, of it), LOOKED AT IN A BROWSER.
 *
 * 1. IN THE APP'S OWN FLIGHT (`qa-lunar-surface` under the pilot: the lift-off leaves the descent stage on the
 *    Moon): what the terrain holds while the ascent stage climbs away - the deepest level drawn, the live demand
 *    on the tile pools, the tiles ready and evicted - printed at every step of the distance between the two, and
 *    a picture before and after the 20 km; then the app's vessel switch (`cycleActiveVessel`, the keys [ and ])
 *    is asked for the craft that was left, and its answer is printed.
 * 2. WHAT A VIEW THAT TURNS TO GROUND NOBODY HOLDS SHOWS WHILE IT STREAMS (the terrain lab: from the view of a
 *    craft in a 100 km lunar orbit, a cut to six metres above the landing site, where the round before would
 *    have kept level 18 resident under a craft): the picture at frames 0, 5, 15, 30, 60, 120, 240 and 479 after
 *    the cut, each with the deepest level drawn, the queue, the rocks and the material scales shown.
 *
 * Nothing is asserted about a time; pictures and numbers only (`--class=gpu-shared`):
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/terrain/left-behind.spec.ts --project=functional
 *
 * Pictures: out/screens/terrain/left-behind-*.png; numbers: out/screens/terrain/left-behind.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, saveScreenshot, test } from '../harness';
import { LUNAR_SITE, openLab, settle } from './util';

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

const OUT = path.join(process.cwd(), 'out', 'screens', 'terrain');

function record(key: string, value: unknown): void {
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, 'left-behind.json');
  const all = (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}) as Record<string, unknown>;
  all[key] = value;
  fs.writeFileSync(file, JSON.stringify(all, null, 1));
}

interface Probe {
  vessels: number;
  /** Distance from the craft the viewer sits in to the farthest other vessel about the same body, m. */
  distance: number;
  phase: string;
  warp: number;
  radar: number;
  deepest: number;
  nodes: number;
  ready: number;
  free: number;
  demand: number;
  evicted: number;
  uploaded: number;
  queue: number;
  rocks: number;
}

test('the lunar lift-off: what the terrain holds of the ground under the descent stage as the ascent stage leaves it, and the vessel switch', async ({ page, pageLog }) => {
  test.setTimeout(15 * 60_000);
  await openPage(page, '/?scenario=qa-lunar-surface&pilot=1&view=chase&scale=1&governor=off&mute=1', { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await page.waitForFunction(() => !window.__app!.loading().active, undefined, { timeout: 300_000 });
  const probe = (): Promise<Probe> =>
    page.evaluate(() => {
      const s = window.__test!.state()!;
      const own = s.vessels.find((v) => v.id === s.activeVesselId);
      let distance = 0;
      if (own) for (const v of s.vessels) if (v.id !== own.id && v.bodyId === own.bodyId) distance = Math.max(distance, Math.hypot(v.rRoot.x - own.rRoot.x, v.rRoot.y - own.rRoot.y, v.rRoot.z - own.rRoot.z));
      const t = window.__app!.terrainStats();
      const b = window.__app!.brief();
      const st = t.stream;
      return {
        vessels: s.vessels.length,
        distance,
        phase: window.__test!.pilot?.phase() ?? 'no pilot',
        warp: b.warpFactor,
        radar: b.altitudeRadar,
        deepest: t.bodies['moon']?.deepestLevel ?? -1,
        nodes: t.bodies['moon']?.nodes ?? 0,
        ready: st['ready'] ?? 0,
        free: st['freeTileLayers'] ?? 0,
        demand: st['demandTiles'] ?? 0,
        evicted: st['evictedTotal'] ?? 0,
        uploaded: st['uploadedTotal'] ?? 0,
        queue: (st['queued'] ?? 0) + (st['loading'] ?? 0) + (st['uploading'] ?? 0),
        rocks: t.rocks['instances'] ?? 0,
      };
    });
  const line = (p: Probe): string =>
    `${p.phase} x${p.warp}, radar ${p.radar.toFixed(0)} m, ${p.vessels} vessel(s), the other ${(p.distance / 1000).toFixed(2)} km away: moon deepest level ${p.deepest}, ${p.nodes} nodes; ${p.ready} tiles ready, ${p.free} layers free, live demand ${p.demand}, ${p.uploaded} uploaded and ${p.evicted} evicted so far, queue ${p.queue}; ${p.rocks} rocks listed`;

  // The distance steps at which the state is printed, km; pictures just inside and just outside the 20 km.
  const steps = [0.001, 0.5, 2, 5, 10, 15, 18, 19, 19.5, 20, 20.5, 21, 22, 23];
  const rows: Probe[] = [];
  let next = 0;
  let before = false;
  let after = false;
  const first = await probe();
  console.log(`[left-behind] at the start: ${line(first)}`);
  rows.push(first);
  const deadline = Date.now() + 9 * 60_000;
  let last = first;
  while (Date.now() < deadline) {
    await page.evaluate(() => window.__test!.waitFrames(6));
    last = await probe();
    if (last.vessels > 1 && next < steps.length && last.distance >= steps[next]! * 1000) {
      while (next < steps.length && last.distance >= steps[next]! * 1000) next++;
      console.log(`[left-behind] ${line(last)}`);
      rows.push(last);
    }
    if (!before && last.vessels > 1 && last.distance >= 19_000 && last.distance < 20_000) {
      before = true;
      await saveScreenshot(page, 'terrain', 'left-behind-app-inside-20km');
    }
    if (!after && last.vessels > 1 && last.distance >= 20_500) {
      after = true;
      await saveScreenshot(page, 'terrain', 'left-behind-app-outside-20km');
    }
    if (last.vessels > 1 && last.distance >= 23_000) break;
  }
  expect(last.vessels, 'the lift-off left the descent stage behind (vessels about the Moon)').toBeGreaterThan(1);
  expect(last.distance, 'the ascent stage left the descent stage further behind than the observer rule reaches, m').toBeGreaterThan(20_000);
  // The app's vessel switch, asked for the craft that was left (within the rules' seat reach of 27 km).
  const answer = await page.evaluate(() => {
    const before = window.__test!.state()!;
    const r = window.__test!.commands!.cycleActiveVessel(1);
    return { result: r, activeBefore: before.activeVesselId, followedBefore: before.followedVesselId };
  });
  await page.evaluate(() => window.__test!.waitFrames(30));
  const then = await page.evaluate(() => {
    const s = window.__test!.state()!;
    return { active: s.activeVesselId, followed: s.followedVesselId, vessels: s.vessels.map((v) => v.id) };
  });
  console.log(`[left-behind] the vessel switch at ${(last.distance / 1000).toFixed(1)} km: ${JSON.stringify(answer.result)}; seated in ${answer.activeBefore} before, ${then.active} after; the view follows ${then.followed}; vessels ${then.vessels.join(', ')}`);
  const end = await probe();
  console.log(`[left-behind] one half second later: ${line(end)}`);
  if (then.followed !== answer.followedBefore) {
    // The view has turned to the craft that was left: what it shows while its ground streams.
    let waited = 0;
    for (const frames of [0, 10, 30, 60, 120, 240]) {
      if (frames > waited) await page.evaluate((n) => window.__test!.waitFrames(n), frames - waited);
      waited = frames;
      const p = await probe();
      console.log(`[left-behind] after the switch, at least ${30 + frames} frames on (a screenshot takes some more): ${line(p)}`);
      await saveScreenshot(page, 'terrain', `left-behind-app-switched-${String(frames).padStart(3, '0')}`);
    }
  }
  record('app', { rows, switch: answer, then, end });
  await expectNoErrors(page, pageLog);
});

test('a view that turns to ground nobody holds: the cut from lunar orbit to the landing site, frame by frame', async ({ page, pageLog }) => {
  test.setTimeout(10 * 60_000);
  // The view of a craft in a 100 km lunar orbit, settled: what a flight holds of the Moon before the view turns.
  await openLab(page, { scene: 'lunarOrbit', sun: '92,11' });
  await settle(page, 30);
  const before = await page.evaluate(() => {
    const st = window.__terrain!.debug.stats();
    return { deepest: st.bodies['moon']?.deepestLevel ?? -1, ready: st.stream.ready, materials: window.__terrain!.debug.materials()['moon'] };
  });
  console.log(`[left-behind] the lab in lunar orbit, at rest: moon deepest level ${before.deepest}, ${before.ready} tiles ready, material scales in ${before.materials?.in ?? 0} of 4`);
  await saveScreenshot(page, 'terrain', 'left-behind-cut-before');
  const shots = [0, 5, 15, 30, 60, 120, 240, 479];
  const r = await page.evaluate(
    ([site, shots]) =>
      window.__terrain!.flyLive({ bodyId: 'moon', latDeg: site.lat + 0.0005, lonDeg: site.lon, headingDeg: 200, speedFrom: 0, speedTo: 0, from: 6, to: 6, pitchFromDeg: -8, pitchToDeg: -8, frames: 480, shots }),
    [LUNAR_SITE, shots] as const,
  );
  fs.mkdirSync(OUT, { recursive: true });
  for (const s of r.shots) {
    fs.writeFileSync(path.join(OUT, `left-behind-cut-${String(s.frame).padStart(3, '0')}.png`), Buffer.from(s.png.replace(/^data:image\/png;base64,/, ''), 'base64'));
    const i = s.frame;
    console.log(
      `[left-behind] the cut, frame ${i}: deepest level drawn ${r.deepest[i]}, ${r.visible[i]} of ${r.selected[i]} tiles in view, ${r.fading[i]} fading in, queue ${r.queue[i]}; rocks ${r.rocks[i]} (${r.rocksUnbuilt[i]} chunks unbuilt); material scales shown ${r.scalesShown[i]!.toFixed(2)} of ${r.scalesNeeded[i]} the camera could show`,
    );
  }
  const n = r.deepest.length;
  const firstAt = (on: (i: number) => boolean): number => {
    for (let i = 0; i < n; i++) if (on(i)) return i;
    return -1;
  };
  const deepestEnd = r.deepest[n - 1]!;
  const summary = {
    before,
    frames: n,
    deepestAtEnd: deepestEnd,
    deepestReachedAtFrame: firstAt((i) => r.deepest[i] === deepestEnd),
    queueEmptyFromFrame: n - 1 - [...r.queue].reverse().findIndex((q) => q > 0),
    scalesWholeAtFrame: firstAt((i) => r.scalesShown[i]! >= r.scalesNeeded[i]! && r.scalesNeeded[i]! >= 4),
    rocksFirstAtFrame: firstAt((i) => r.rocks[i]! > 0),
    rocksBuiltAtFrame: firstAt((i) => r.rocks[i]! > 0 && r.rocksUnbuilt[i] === 0),
  };
  console.log(`[left-behind] the cut: ${JSON.stringify(summary)}`);
  record('cut', { summary, series: { ...r, shots: r.shots.map((s) => s.frame) } });
  expect(n, 'frames of the cut').toBe(480);
  await expectNoErrors(page, pageLog);
});
