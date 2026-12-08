/**
 * THE PICTURE'S STABILITY IN HERO VIEWS (round picture-stability; requests core-12, vfx-13, sky-lighting-13;
 * docs/qa/v2/trailer-platform-feedback.md 2.2 and 2.3): K consecutive frames of the real game, its own frame
 * loop (not `deterministic=1`), at 2560 x 1440 as the trailer's takes were filmed (`scale=1&governor=off`),
 * judged for SINGLE-FRAME BLINKS (blinkMeter.ts: a pixel brighter in frame i than in both frames i - 1 and
 * i + 1 by more than T levels; T = 16 and 32) and with the exposure over the frames. A measure, not a gate: it
 * asserts only that the capture ran (consecutive frames, no duplicate, no page error).
 *
 * Scenes (each a test; the URL is in the scene):
 *   a-moon-crescent   the thin crescent Moon from low Earth orbit in the Earth's shadow (B10)
 *   b-pad-floodlit    the pad and the floodlit stack at dawn, the floodlights on (B13, B12)
 *   c-cockpit-cw      the cockpit at the entry's peak heating, caution and warning lamps lit (B12)  } one flight:
 *   g-entry-chase     the entry at peak heating from the chase camera (B09)                      } 'entry'
 *   d-lunar-surface   the lander on the Moon, footpads and antenna in the sun (B12)
 *   e-plume-far       a lift-off seen from a ground camera 8.5 km away, its first 20 s (B11)
 *   f-sunrise-leo     an orbital sunrise over the Earth, from before the limb to the full disc (B08)
 *   f-sunrise-moon    an orbital sunrise over the Moon, the same (B07: the terrain's limb against the sphere)
 *
 * Environment:
 *   STABILITY_SCENES  comma list of scene ids or prefixes to run (default: all), e.g. "a,d" or "entry"
 *   STABILITY_FRAMES  K for every scene (default: the scene's own)
 *   STABILITY_TAG     output directory under out/screens/picture-stability/ (default 'head')
 *   STABILITY_SWITCH  the stage switched off for the experiments (item 1), applied before the capture through
 *                     the page's `__core` handle and the sky's parts: see SWITCHES below (default: none)
 * Run (class gpu-shared: it asserts no time and writes only its own directory):
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/pictureStability.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, test, type PageLog } from '../harness';
import { repoRoot } from '../integration/helpers';
import { captureBlinks, describeSummary, writeCapture, type BlinkCaptureOptions, type BlinkSummary } from './blinkMeter';

test.use({ viewport: { width: 2560, height: 1440 } });
test.describe.configure({ timeout: 19 * 60_000 });

const TAG = process.env['STABILITY_TAG'] ?? 'head';
const OUT = path.join(repoRoot, 'out', 'screens', 'picture-stability', TAG);
const FRAMES = process.env['STABILITY_FRAMES'] ? Number(process.env['STABILITY_FRAMES']) : null;
const WANTED = (process.env['STABILITY_SCENES'] ?? '').split(',').map((s) => s.trim()).filter((s) => s.length > 0);
const SWITCH = process.env['STABILITY_SWITCH'] ?? '';
const wanted = (...ids: string[]): boolean => WANTED.length === 0 || ids.some((id) => WANTED.some((w) => id.startsWith(w)));

/** The trailer's rendering settings (trailer-platform-feedback.md 1.1) and the measurement handle. */
const BASE = 'scale=1&governor=off&calibrate=0&hud=0&mute=1&pilotlabel=0&capturepill=0&coredebug=1';
const url = (q: string): string => `/?${q}&${BASE}`;

/** The pad of LC-1 (data/defs/sites/ka-lae.location.json). */
const PAD = { latDeg: 18.987556, lonDeg: -155.603239 };

interface AppHooks {
  loading(): { active: boolean };
  frames(): number;
  brief(): { ut: number; met: number; altitudeAsl: number; thrust: number; viewMode: string; cameraKind: string; warpFactor: number; situation: string };
  exposure(): { ev100: number; targetEv100: number; sunVisibility: number; litFraction: number };
  bodiesInFrame(): { id: string; star: boolean; angularRadius: number; x: number | null; y: number | null; heightShare: number }[];
  frameLights(): { kind: string; intensity: number; distance: number; range: number }[];
  setPictureStops(stops: { id: string; trigger: Record<string, unknown>; seconds?: number; after?: string }[]): void;
  pictureStop(): { id: string } | null;
  chaseFraming(): { distance: number };
}

async function revealed(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const a = (window as unknown as { __app?: AppHooks }).__app;
    return a !== undefined && !a.loading().active;
  }, undefined, { timeout: 300_000, polling: 250 });
}

async function frames(page: Page, n: number): Promise<void> {
  await page.evaluate((k) => window.__test!.waitFrames(k), n);
}

/** Until the exposure stands within 0.05 EV of its target (at most `timeoutMs`; a scene whose target moves goes on regardless). */
async function settled(page: Page, timeoutMs = 60_000): Promise<void> {
  await page
    .waitForFunction(() => {
      const e = (window as unknown as { __app: AppHooks }).__app.exposure();
      return Math.abs(e.ev100 - e.targetEv100) < 0.05;
    }, undefined, { timeout: timeoutMs, polling: 250 })
    .catch(() => undefined);
}

/** tools/footage/trailerCam.js: the trailer's own camera paths (look keys, ground keys) and its geometry read-outs. */
async function trailerCam(page: Page): Promise<void> {
  const has = await page.evaluate(() => (window as unknown as { __trailer?: unknown }).__trailer !== undefined);
  if (!has) await page.addScriptTag({ path: path.join(repoRoot, 'tools', 'footage', 'trailerCam.js') });
}

/** A held chase path of one key (trailerCam keys: { look, dazDeg, delDeg, dist } or { rel, az, el, dist }). */
async function holdChase(page: Page, key: Record<string, unknown>): Promise<void> {
  await trailerCam(page);
  await page.evaluate((k) => {
    const T = (window as unknown as { __trailer: { cam: { load(s: unknown): unknown; play(): void } } }).__trailer;
    T.cam.load({ keys: [{ t: 0, ...k }] });
    T.cam.play();
  }, key);
}

/** Rails warp at the WARP_LEVELS index `level` until the page expression `until` holds, then 1x. */
async function warpUntil(page: Page, level: number, until: string, timeoutMs = 120_000): Promise<void> {
  await page.evaluate(
    async ({ level, until, timeoutMs }) => {
      const test = window.__test!;
      const done = new Function(`return (${until});`) as () => boolean;
      if (done()) return;
      const r = test.commands!.setWarpLevel(level);
      if (!r.ok) throw new Error(`warp ${level} refused: ${r.reason ?? '?'}`);
      const t0 = performance.now();
      await new Promise<void>((resolve, reject) => {
        const tick = (): void => {
          try {
            if (done()) return resolve();
            if (performance.now() - t0 > timeoutMs) return reject(new Error(`warp: "${until}" not reached in ${timeoutMs} ms`));
            requestAnimationFrame(tick);
          } catch (e) {
            reject(e);
          }
        };
        requestAnimationFrame(tick);
      });
      test.commands!.setWarpLevel(0);
    },
    { level, until, timeoutMs },
  );
  await page.waitForFunction(() => (window as unknown as { __app: AppHooks }).__app.brief().warpFactor === 1, undefined, { timeout: 30_000 });
}

const SUN_FROM_LIMB = '(window.__trailer.geo() || {}).sunFromLimbDeg';

/**
 * The stage switches of item 1 (the experiments), applied after the setup and before the capture. Each is a
 * switch the page already has or the core's measurement handle (`__core`, coredebug=1) offers.
 */
const SWITCHES: Record<string, (page: Page) => Promise<void>> = {
  '': async () => {},
  flare: (page) => page.evaluate(() => void window.__test!.setCinema!({ flare: false })),
  jitter: (page) => page.evaluate(() => (globalThis as unknown as { __core: { renderer: { setJitter(on: boolean): void } } }).__core.renderer.setJitter(false)),
};

/** What the page says about the scene, for the record. */
async function sceneState(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const a = (window as unknown as { __app: AppHooks }).__app;
    const cam = window.__test!.camera();
    return {
      brief: a.brief(),
      exposure: a.exposure(),
      bodiesInFrame: a.bodiesInFrame().map((b) => ({ ...b, diameterPx: +(b.heightShare * 1440).toFixed(1) })),
      lights: a.frameLights().length,
      camera: cam ? { kind: cam.kind, fovY: cam.fovY } : null,
    };
  });
}

interface Shot {
  id: string;
  title: string;
  url: string;
  opts?: Partial<BlinkCaptureOptions>;
}

/** Capture, write, print and check one shot of a scene that is set up and running. */
async function shoot(page: Page, log: PageLog, shot: Shot, extra: Record<string, unknown> = {}): Promise<BlinkSummary> {
  await SWITCHES[SWITCH]!(page);
  if (SWITCH) await frames(page, 30);
  const state = await sceneState(page);
  const opts: Partial<BlinkCaptureOptions> = { ...shot.opts, ...(FRAMES !== null ? { frames: FRAMES } : {}) };
  const result = await captureBlinks(page, opts);
  const { summary, summaries, heat, files } = writeCapture(OUT, shot.id, result, { title: shot.title, url: shot.url, switch: SWITCH || null, state, ...extra });
  for (const s of summaries) console.log(describeSummary(shot.id, s));
  console.log(`[stability] ${shot.id}: pixels that blinked (heat map): ${JSON.stringify(heat)}; capture cost ${JSON.stringify(result.capture.cost)}`);
  console.log(`[stability] ${shot.id}: state ${JSON.stringify(state)}`);
  console.log(`[stability] ${shot.id}: files ${files.map((f) => path.relative(repoRoot, f)).join(', ')}`);
  expect(result.capture.frames.length, 'every judged frame was read back').toBe(opts.until ? result.capture.frames.length : (opts.frames ?? 360));
  expect(result.capture.counterGaps, 'consecutive frames of the game').toBe(0);
  expect(result.capture.duplicates, 'no frame repeated').toBe(0);
  await expectNoErrors(page, log);
  return summary;
}

test.beforeAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
});

// ------------------------------------------------------------------------------------------ (a) the Moon

test('a-moon-crescent: the thin crescent Moon from LEO in the Earth\'s shadow (B10)', async ({ page, pageLog }) => {
  test.skip(!wanted('a-moon-crescent'), 'not in STABILITY_SCENES');
  const shot: Shot = { id: 'a-moon-crescent', title: 'the crescent Moon from LEO in the Earth\'s shadow, start + 500 s, fov 62, eye 22 km behind the craft', url: url('scenario=bench-leo-terminator&view=chase&fov=62&chasemax=22000'), opts: { frames: 360 } };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  const ut0 = await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.brief().ut);
  await warpUntil(page, 8, `window.__app.brief().ut >= ${ut0 + 490}`);
  await holdChase(page, { look: 'moon', dist: 22_000, dazDeg: 3 });
  await frames(page, 240);
  // The trailer's exposure was flat: the dark adaptation (0.12 EV/s below EV -3) runs to its end first.
  await settled(page);
  await shoot(page, pageLog, shot);
});

// ------------------------------------------------------------------------------------------ (b) the pad

test('b-pad-floodlit: the floodlit stack on the pad at dawn (B13, B12)', async ({ page, pageLog }) => {
  test.skip(!wanted('b-pad-floodlit'), 'not in STABILITY_SCENES');
  const shot: Shot = { id: 'b-pad-floodlit', title: 'the stack on the pad at dawn, floodlights on, the chase camera\'s own framing', url: url('scenario=bench-pad-dawn&view=chase'), opts: { frames: 360 } };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  await frames(page, 240);
  await settled(page);
  await shoot(page, pageLog, shot);
});

// ------------------------------------------------------------------------------------------ (g) + (c) the entry

test('entry: g-entry-chase (B09) and c-cockpit-cw (B12) at the peak heating, the simulation held there', async ({ page, pageLog }) => {
  test.skip(!wanted('g-entry-chase', 'c-cockpit-cw', 'entry'), 'not in STABILITY_SCENES');
  const q = url('scenario=qa-entry&pilot=1&view=chase&chasemax=3000');
  await openPage(page, q, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.setPictureStops([{ id: 'peak-heating', trigger: { peak: 'heatFlux', floor: 1e6, drop: 0.03 } }]));
  // The approach to the peak: the exposure and its target against the heating, sampled four times a second.
  const approach: { t: number; alt: number; heatFlux: number; plasma: number; ev: number; target: number }[] = [];
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > 14 * 60_000) throw new Error('no peak heating in 14 minutes');
    const s = await page.evaluate(() => {
      const a = (window as unknown as { __app: AppHooks }).__app;
      const st = window.__test!.state()!;
      const v = st.vessels.find((x) => x.id === st.activeVesselId);
      const e = a.exposure();
      return { stop: a.pictureStop()?.id ?? null, alt: a.brief().altitudeAsl, heatFlux: st.readouts.heatFlux, plasma: v?.aero?.plasmaIntensity ?? 0, ev: e.ev100, target: e.targetEv100 };
    });
    if (s.alt < 140_000) approach.push({ t: (Date.now() - t0) / 1000, alt: s.alt, heatFlux: s.heatFlux, plasma: s.plasma, ev: s.ev, target: s.target });
    if (s.stop) break;
    await page.waitForTimeout(250);
  }
  fs.writeFileSync(path.join(OUT, 'g-entry-approach.json'), JSON.stringify(approach));
  console.log(`[stability] entry approach: ${approach.length} samples; ${approach.filter((_, k) => k % 8 === 0).map((s) => `${(s.alt / 1000).toFixed(0)} km q ${(s.heatFlux / 1e6).toFixed(2)} MW plasma ${s.plasma.toFixed(2)} EV ${s.ev.toFixed(2)}/${s.target.toFixed(2)}`).join('; ')}`);
  if (wanted('g-entry-chase', 'entry')) {
    // The chase camera at 16, 40 and 120 m (the feedback's range), the blinks at 40 m.
    for (const dist of [16, 120, 40]) {
      await holdChase(page, { rel: true, az: 0, dist });
      await frames(page, 150);
      const shotFile = path.join(OUT, `g-entry-chase-${dist}m.png`);
      await page.screenshot({ path: shotFile });
      const st = await sceneState(page);
      console.log(`[stability] g-entry-chase at ${dist} m: EV ${JSON.stringify(st['exposure'])} -> ${path.relative(repoRoot, shotFile)}`);
    }
    await shoot(page, pageLog, { id: 'g-entry-chase', title: 'the entry at peak heating, the chase camera at 40 m, the simulation held at the peak', url: q, opts: { frames: 360 } }, { approachSamples: approach.length });
  }
  if (wanted('c-cockpit-cw', 'entry')) {
    await page.evaluate(() => window.__test!.setView('cockpit'));
    await frames(page, 240);
    await shoot(page, pageLog, { id: 'c-cockpit-cw', title: 'the cockpit at peak heating (comm blackout and the other lamps lit), the simulation held at the peak', url: q, opts: { frames: 360 } });
  }
});

// ------------------------------------------------------------------------------------------ (d) the lunar surface

test('d-lunar-surface: the lander on the Moon, footpads and antenna in the sun (B12)', async ({ page, pageLog }) => {
  test.skip(!wanted('d-lunar-surface'), 'not in STABILITY_SCENES');
  const shot: Shot = { id: 'd-lunar-surface', title: 'the lander at the Tranquillity target, the chase camera\'s own framing', url: url('scenario=qa-lunar-surface&view=chase'), opts: { frames: 360 } };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  await frames(page, 240);
  await shoot(page, pageLog, shot);
  // Closer: the footpads, the legs and the antenna fill the frame (the trailer's E35 to E37 were close views).
  await holdChase(page, { rel: true, az: 0, el: 4, dist: 13 });
  await frames(page, 180);
  await shoot(page, pageLog, { ...shot, id: 'd-lunar-surface-close', title: 'the lander at the Tranquillity target, the eye 13 m from it, 4 deg up' });
});

// ------------------------------------------------------------------------------------------ (e) the far plume

test('e-plume-far: a lift-off from a ground camera 8.5 km away, its first 20 s (B11)', async ({ page, pageLog }) => {
  test.skip(!wanted('e-plume-far'), 'not in STABILITY_SCENES');
  const shot: Shot = {
    id: 'e-plume-far',
    title: 'the lunar stack\'s lift-off from LC-1 seen from 6 km north and 6 km east of the pad, 20 m up, fov 8, from the ignition',
    url: url('scenario=lunar-direct&pilot=1&pilotwarp=0&view=chase&fov=8'),
    opts: { frames: 1200, extra: 'window.__app.brief().altitudeAsl', extraEvery: 30 },
  };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await page.evaluate((pad) => window.__test!.setCinema!({ anchor: { bodyId: 'earth', latDeg: pad.latDeg + 0.0539, lonDeg: pad.lonDeg + 0.057, height: 20 }, fov: 8 }), PAD);
  await revealed(page);
  await page.waitForFunction(() => (window as unknown as { __app: AppHooks }).__app.brief().thrust > 0, undefined, { timeout: 300_000, polling: 'raf' });
  await shoot(page, pageLog, shot);
});

// ------------------------------------------------------------------------------------------ (f) the sunrises

test('f-sunrise-leo: an orbital sunrise over the Earth, from before the limb to the full disc (B08)', async ({ page, pageLog }) => {
  test.skip(!wanted('f-sunrise-leo'), 'not in STABILITY_SCENES');
  const shot: Shot = {
    id: 'f-sunrise-leo',
    title: 'sunrise from LEO (400 km): the Sun 10 deg beside the craft, the eye 80 m behind it, fov 50, from 1.3 deg under the limb to 1.5 deg over it',
    url: url('scenario=bench-leo-terminator&view=chase&fov=50'),
    opts: { frames: 3000, extra: SUN_FROM_LIMB, extraEvery: 6, until: `${SUN_FROM_LIMB} > 1.5` },
  };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  await trailerCam(page);
  // Past the sunset first if the Sun is up, then towards the sunrise, slower as it nears.
  await warpUntil(page, 8, `${SUN_FROM_LIMB} < -10`);
  await warpUntil(page, 8, `${SUN_FROM_LIMB} > -6`);
  await warpUntil(page, 7, `${SUN_FROM_LIMB} > -2.2`);
  await warpUntil(page, 5, `${SUN_FROM_LIMB} > -1.4`);
  await holdChase(page, { look: 'sun', dist: 80, dazDeg: 10 });
  await frames(page, 60);
  await shoot(page, pageLog, shot);
});

test('f-sunrise-moon: an orbital sunrise over the Moon, from before the limb to the full disc (B07, B08)', async ({ page, pageLog }) => {
  test.skip(!wanted('f-sunrise-moon'), 'not in STABILITY_SCENES');
  const shot: Shot = {
    id: 'f-sunrise-moon',
    title: 'sunrise from low lunar orbit: the Sun 10 deg beside the craft, the eye 80 m behind it, fov 50, from 0.8 deg under the limb to 0.8 deg over it',
    url: url('scenario=qa-lunar-orbit&view=chase&fov=50'),
    opts: { frames: 3000, extra: SUN_FROM_LIMB, extraEvery: 6, until: `${SUN_FROM_LIMB} > 0.8` },
  };
  await openPage(page, shot.url, { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await revealed(page);
  await trailerCam(page);
  await warpUntil(page, 8, `${SUN_FROM_LIMB} < -10`);
  await warpUntil(page, 8, `${SUN_FROM_LIMB} > -6`);
  await warpUntil(page, 7, `${SUN_FROM_LIMB} > -2.5`);
  await warpUntil(page, 5, `${SUN_FROM_LIMB} > -0.9`);
  await holdChase(page, { look: 'sun', dist: 80, dazDeg: 10 });
  await frames(page, 30);
  await shoot(page, pageLog, shot);
});
