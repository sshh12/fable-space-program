/**
 * WHAT THE GROUND STILL WAITS FOR WHILE THE CAMERA MOVES (round 2 of 2026-12-03). The round before spread three
 * things over frames that used to be whole in the frame that needed them: the rock field is gathered sub-cell by
 * sub-cell, a material set's layers arrive by scale when a camera comes within their reach, and a tile's
 * visibility is decided by its own quadrants. The pop detector (pops.spec.ts) flies its paths WITHOUT the detail
 * layers and judges one frame against its neighbours; nothing looked at how long a view in motion is short of
 * something, or at the pictures.
 *
 * Three flights in the terrain lab, one rendered frame per animation frame (streaming, gathering and the layers
 * run in real time, as in a flight; `window.__terrain.flyLive`):
 *   moon-landing      the last 1,500 m of a landing: 80 s, 40 m/s over the ground falling to a walk;
 *   earth-low-flight  30 m to 3 m over the lava and the kiawe south-west of the pad, 25 m/s falling to 5;
 *   earth-descent     3,000 m to 5 m straight down beside the pad in 40 s (the material scales' reaches).
 * Printed per flight (and written to out/screens/terrain/arrival-<flight>.json): in how many frames the rock
 * field had chunks still being gathered and the ground cover chunks not built or fading in, the longest such
 * stretch and where; the largest number of rocks that appeared in one frame; the frames in which a detail scale
 * the camera could show was not shown whole; tiles fading in; frames in which the number of tiles in view went
 * A, B, A (a tile that left the view for one frame); the queue. Pictures at ten frames of each flight:
 * out/screens/terrain/arrival-<flight>-<frame>.png - TO BE LOOKED AT.
 *
 * Asserted: only that the flight was flown whole, that the page comes to rest after it with nothing unbuilt, and
 * no page error. No time is asserted (`--class=gpu-shared`):
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/terrain/arrival.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, expectNoErrors, test } from '../harness';
import { LUNAR_SITE, PAD, openLab, settle, type Query } from './util';

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

interface Flight {
  name: string;
  body: 'earth' | 'moon';
  lat: number;
  lon: number;
  heading: number;
  speedFrom: number;
  speedTo: number;
  from: number;
  to: number;
  pitchFrom: number;
  pitchTo: number;
  frames: number;
  sun: string;
}

const FLIGHTS: Flight[] = [
  // (Ends over the landing site: the start lies 810 m back along the heading.)
  { name: 'moon-landing', body: 'moon', lat: LUNAR_SITE.lat - 0.00464, lon: LUNAR_SITE.lon + 0.0263, heading: 280, speedFrom: 40, speedTo: 0.5, from: 1500, to: 3, pitchFrom: -40, pitchTo: -10, frames: 4800, sun: '92,11' },
  { name: 'earth-low-flight', body: 'earth', lat: 18.981197, lon: -155.609964, heading: 200, speedFrom: 25, speedTo: 5, from: 30, to: 3, pitchFrom: -15, pitchTo: -6, frames: 1200, sun: '105,31' },
  { name: 'earth-descent', body: 'earth', lat: PAD.lat, lon: PAD.lon - 0.003, heading: 20, speedFrom: 0, speedTo: 0, from: 3000, to: 5, pitchFrom: -60, pitchTo: -12, frames: 2400, sun: '105,31' },
];

/** Frames in which `on` holds: how many, the longest stretch of them, and the frame that stretch began at. */
function stretches(n: number, on: (i: number) => boolean): { frames: number; longest: number; at: number } {
  let frames = 0;
  let longest = 0;
  let at = -1;
  let run = 0;
  for (let i = 0; i < n; i++) {
    if (on(i)) {
      frames++;
      run++;
      if (run > longest) {
        longest = run;
        at = i - run + 1;
      }
    } else run = 0;
  }
  return { frames, longest, at };
}

for (const f of FLIGHTS) {
  test(`what a view in motion waits for: ${f.name}`, async ({ page, pageLog }) => {
    test.setTimeout(12 * 60_000);
    const query: Query = { scene: f.body === 'moon' ? 'lunarOrbit' : 'lowOrbit', paused: 1, body: f.body, lat: f.lat, lon: f.lon, agl: f.from, heading: f.heading, pitch: f.pitchFrom, sun: f.sun };
    await openLab(page, query);
    await settle(page, 30);
    const shots = Array.from({ length: 10 }, (_, k) => Math.min(f.frames - 1, Math.round(((k + 1) * f.frames) / 10)));
    const r = await page.evaluate(
      ([c, shots]) => window.__terrain!.flyLive({ bodyId: c.body, latDeg: c.lat, lonDeg: c.lon, headingDeg: c.heading, speedFrom: c.speedFrom, speedTo: c.speedTo, from: c.from, to: c.to, pitchFromDeg: c.pitchFrom, pitchToDeg: c.pitchTo, frames: c.frames, shots }),
      [f, shots] as const,
    );
    const n = r.rocks.length;
    const dir = path.join(process.cwd(), 'out', 'screens', 'terrain');
    fs.mkdirSync(dir, { recursive: true });
    for (const s of r.shots) fs.writeFileSync(path.join(dir, `arrival-${f.name}-${String(s.frame).padStart(4, '0')}.png`), Buffer.from(s.png.replace(/^data:image\/png;base64,/, ''), 'base64'));

    const where = (i: number): string => (i < 0 ? '-' : `frame ${i} at ${r.height[i]!.toFixed(0)} m`);
    const rocksWait = stretches(n, (i) => r.rocksUnbuilt[i]! > 0);
    const coverWait = stretches(n, (i) => r.coverUnbuilt[i]! > 0);
    const coverFade = stretches(n, (i) => r.coverFading[i]! > 0);
    const scaleWait = stretches(n, (i) => r.scalesShown[i]! < r.scalesNeeded[i]!);
    const tileFade = stretches(n, (i) => r.fading[i]! > 0);
    const queued = stretches(n, (i) => r.queue[i]! > 0);
    let rise = 0;
    let riseAt = -1;
    for (let i = 1; i < n; i++) {
      const d = r.rocks[i]! - r.rocks[i - 1]!;
      if (d > rise) {
        rise = d;
        riseAt = i;
      }
    }
    // A tile (or a quadrant) that leaves the view for one frame and is back in the next: the counts go A, B, A.
    const flicker = (v: number[]): number[] => v.map((_, i) => i).filter((i) => i > 0 && i < n - 1 && v[i - 1] === v[i + 1] && v[i] !== v[i - 1]);
    const visibleFlicker = flicker(r.visible);
    const selectedFlicker = flicker(r.selected);
    // Where a detail scale was not whole: each stretch with the scales the camera could show and what was shown at its start.
    const scaleStretches: string[] = [];
    for (let i = 0; i < n; i++) {
      if (!(r.scalesShown[i]! < r.scalesNeeded[i]!) || (i > 0 && r.scalesShown[i - 1]! < r.scalesNeeded[i - 1]!)) continue;
      let j = i;
      while (j < n && r.scalesShown[j]! < r.scalesNeeded[j]!) j++;
      scaleStretches.push(`${where(i)} for ${j - i} frames (could show ${r.scalesNeeded[i]}, shown ${r.scalesShown[i]!.toFixed(2)})`);
    }
    const max = (v: number[]): number => v.reduce((a, b) => Math.max(a, b), 0);
    console.log(
      `[arrival] ${f.name}: ${n} frames, ${r.travelled[n - 1]!.toFixed(0)} m over the ground, ${f.from} m to ${f.to} m. ` +
        `ROCKS: chunks still being gathered in ${rocksWait.frames} frames (longest stretch ${rocksWait.longest} from ${where(rocksWait.at)}; at most ${max(r.rocksUnbuilt)} chunks), ` +
        `at most ${rise} rocks appeared in one frame (${where(riseAt)}, ${riseAt > 0 ? r.rocks[riseAt - 1] : 0} -> ${riseAt > 0 ? r.rocks[riseAt] : 0}), ${r.rocks[n - 1]} listed at the end. ` +
        `COVER: chunks not built in ${coverWait.frames} frames (longest ${coverWait.longest} from ${where(coverWait.at)}; at most ${max(r.coverUnbuilt)}), fading in in ${coverFade.frames} frames (longest ${coverFade.longest}), ${r.cover[n - 1]} instances at the end. ` +
        `MATERIAL SCALES: not whole in ${scaleWait.frames} frames${scaleStretches.length ? `: ${scaleStretches.join('; ')}` : ''}. ` +
        `TILES: fading in in ${tileFade.frames} frames (longest ${tileFade.longest}), deepest level ${Math.min(...r.deepest)}..${max(r.deepest)}, queue above zero in ${queued.frames} frames (at most ${max(r.queue)}), ${r.uploads.reduce((a, b) => a + b, 0)} uploaded; ` +
        `the count in view went A, B, A in ${visibleFlicker.length} frames${visibleFlicker.length ? ` (${visibleFlicker.slice(0, 12).map((i) => `${i}: ${r.visible[i - 1]}, ${r.visible[i]}, ${r.visible[i + 1]}`).join('; ')})` : ''}, the count selected in ${selectedFlicker.length}.`,
    );
    fs.writeFileSync(
      path.join(dir, `arrival-${f.name}.json`),
      JSON.stringify({ flight: f, rocksWait, coverWait, coverFade, scaleWait, scaleStretches, tileFade, queued, rise, riseAt, visibleFlicker, selectedFlicker, series: { ...r, shots: r.shots.map((s) => s.frame) } }),
    );

    expect(n, 'frames flown').toBe(f.frames);
    // The view the flight ends in comes to rest, with nothing left to gather.
    await settle(page, 30);
    const end = await page.evaluate(() => window.__terrain!.debug.stats());
    console.log(`[arrival] ${f.name}: at rest after the flight: ${end.rocks.instances} rocks listed, ${end.rocks.unbuilt} chunks unbuilt; cover ${end.cover.instances}, ${end.cover.unbuilt} unbuilt, ${end.cover.fading} fading`);
    expect(end.rocks.unbuilt, 'rock chunks still being gathered at rest').toBe(0);
    expect(end.cover.unbuilt + end.cover.fading, 'cover chunks not built or fading at rest').toBe(0);
    await expectNoErrors(page, pageLog);
  });
}
