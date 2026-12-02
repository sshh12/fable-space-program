/**
 * A/B of the display curve and the meter's bounds behind the render core's switch (RendererOptions.look;
 * requests ocean-10 and ocean-13): every scene of the lead's list rendered with the switch off and on, one
 * contact sheet per scene under out/screens/core-support/curve-ab/ (old left, new right, 2560 x 1440 reduced
 * by two), with the numbers that matter per picture, and the meter's inputs of every scene recorded under
 * .../meter/ for replaying its rules outside the browser (out/core-support/core_support_meter_replay.ts).
 *
 * Not a check: it asserts only that each page rendered. It is run by hand through the gate:
 *   CURVE_AB=static   the eleven still scenes, both looks
 *   CURVE_AB=flights  the two flights of the real app (the dawn splashdown, the entry) with CURVE_AB_LOOK=1|2
 *                     (one look per run: a flight is minutes long); the sheet is made when both looks exist
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/curve-ab.spec.ts --project=functional
 *   CURVE_AB=meter2   the sky rule of look 2 (METER2 rule 1) before and after a change of it, within look 2:
 *                     CURVE_AB_PHASE=before on the tree as it is, then =after on the changed tree (which also
 *                     takes look 1 for comparison and makes the sheets meter2-*.png). The stills are reference
 *                     checkpoints captured as the image gate captures them (1280 x 720, frame-exact).
 *                     CURVE_AB_PHASE=alt adds, to the sheets of the scenes that have one, a picture pinned at
 *                     another exposure (what a rule that was not chosen would give), for the lead's judgment.
 *   CURVE_AB=shoulder the candidates "look 2 with a long shoulder" (looks 3 and 4) beside look 2 ON THE SAME FRAMES
 *                     (the tonemap pass switched on the page, `__core.setLook`): every reference checkpoint, held
 *                     against its reference image first, and the sheets shoulder-*.png.
 *   CURVE_AB=padnight the pad at night (still 11b): which floodlights cast a shadow, against the rule as it was, and
 *                     over a slow orbit of the camera (request shell-menu-5); out/screens/core-support/pad-night/.
 * Without CURVE_AB every test skips itself.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { applyRecipe, settleWorld, WORLD_VIEWS } from '../cockpit/world';
import { captureDeterministic, captureReference, expect, openPage, readBaselineManifest, runBaselineSteps, test, waitIdle } from '../harness';
import { repoRoot } from './helpers';

const MODE = process.env['CURVE_AB'] ?? '';
const FLIGHT_LOOK = process.env['CURVE_AB_LOOK'] === '2' ? 2 : 1;
const OUT = path.join(repoRoot, 'out', 'screens', 'core-support', 'curve-ab');
const PAD = 'earth,18.987556,-155.603239';

test.use({ viewport: { width: 2560, height: 1440 } });
test.describe.configure({ timeout: 40 * 60_000 });

interface Numbers {
  look: number;
  ev100: number;
  targetEv100: number;
  /** Illuminance of the sun at the camera x the visible share of its disc, lux (0: no sun). */
  sunLux: number;
  /** Display levels (0..255) the curve in use gives a sunlit white (albedo 0.9, square to the sun), a sunlit 18 % grey and a pre-exposed 0.18, at this exposure. */
  sunlitWhite: number | null;
  sunlitGrey: number | null;
  midGrey: number;
  /** Of the picture: share of pixels with every channel at 250 or more, share with any channel at 255, median and 95th percentile of Rec.709 luminance of the decoded pixels (0..1, as out/qa/ref/INDEX.md states its numbers). */
  white: number;
  anyClipped: number;
  medianY: number;
  p95Y: number;
  /** Mean of the picture's 8-bit channel values (absent in records made before the meter2 sheets). */
  meanLevel?: number;
  /** Display level (0..255) of the median of the metered geometry (the frame without its sky) at this exposure; null without lit geometry. */
  nonSkyMedian?: number | null;
}

interface CoreHandle {
  look: number;
  displayLevel(x: number): number;
  renderer: { exposureInfo(): { ev100: number; targetEv100: number; exposure: number }; meterInput(): { sunIlluminance: number; sunVisibility: number; histogram: number[] } | null };
}

const readCore = (page: Page): Promise<{ look: number; ev100: number; targetEv100: number; sunLux: number; sunlitWhite: number | null; sunlitGrey: number | null; midGrey: number; nonSkyMedian: number | null; input: unknown }> =>
  page.evaluate(() => {
    const c = (globalThis as unknown as { __core?: CoreHandle }).__core;
    if (!c) throw new Error('no __core on this page: open it with coredebug=1');
    const e = c.renderer.exposureInfo();
    const m = c.renderer.meterInput();
    const sun = m ? m.sunIlluminance * m.sunVisibility : 0;
    // The median of the metered geometry (exposure.ts: 256 bins over 32 stops from 2^-12 cd/m2).
    let median = 0;
    if (m) {
      let total = 0;
      for (const v of m.histogram) total += v;
      let acc = 0;
      for (let i = 0; total > 0 && i < m.histogram.length; i++) {
        acc += m.histogram[i]!;
        if (acc >= 0.5 * total) {
          median = 2 ** (-12 + ((i + 0.5) / m.histogram.length) * 32);
          break;
        }
      }
    }
    return {
      look: c.look,
      ev100: e.ev100,
      targetEv100: e.targetEv100,
      sunLux: sun,
      sunlitWhite: sun > 1 ? c.displayLevel(((0.9 * sun) / Math.PI) * e.exposure) : null,
      sunlitGrey: sun > 1 ? c.displayLevel(((0.18 * sun) / Math.PI) * e.exposure) : null,
      midGrey: c.displayLevel(0.18),
      nonSkyMedian: median > 0 ? c.displayLevel(median * e.exposure) : null,
      input: m,
    };
  });

function pictureNumbers(png: Buffer): { white: number; anyClipped: number; medianY: number; p95Y: number; meanLevel: number } {
  const img = PNG.sync.read(png);
  const lin = (v: number): number => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const table = Array.from({ length: 256 }, (_, i) => lin(i));
  const hist = new Uint32Array(1001);
  let white = 0;
  let any = 0;
  let sum = 0;
  const n = img.width * img.height;
  for (let i = 0; i < n; i++) {
    const r = img.data[4 * i]!;
    const g = img.data[4 * i + 1]!;
    const b = img.data[4 * i + 2]!;
    if (r >= 250 && g >= 250 && b >= 250) white++;
    if (r === 255 || g === 255 || b === 255) any++;
    sum += r + g + b;
    hist[Math.round(1000 * (0.2126 * table[r]! + 0.7152 * table[g]! + 0.0722 * table[b]!))]!++;
  }
  const pct = (p: number): number => {
    let acc = 0;
    for (let k = 0; k <= 1000; k++) {
      acc += hist[k]!;
      if (acc >= p * n) return k / 1000;
    }
    return 1;
  };
  return { white: white / n, anyClipped: any / n, medianY: pct(0.5), p95Y: pct(0.95), meanLevel: sum / (3 * n) };
}

const caption = (n: Numbers): string =>
  `EV100 ${n.ev100.toFixed(2)} &middot; sunlit white ${n.sunlitWhite === null ? 'no sun' : `${n.sunlitWhite.toFixed(0)} of 255`} &middot; sunlit 18 % grey ${n.sunlitGrey === null ? '-' : n.sunlitGrey.toFixed(0)} &middot; pre-exposed 0.18 at ${n.midGrey.toFixed(0)} &middot; white pixels ${(100 * n.white).toFixed(2)} % (any channel at 255: ${(100 * n.anyClipped).toFixed(2)} %) &middot; picture median Y ${n.medianY.toFixed(3)}, p95 ${n.p95Y.toFixed(3)}`;

/** One contact sheet: rows of cells (picture + caption), a title above and the reference photograph's numbers below. */
async function sheet(page: Page, file: string, title: string, rows: { label: string; png: Buffer; caption: string }[][], reference: string, cellWidth: number, back = { width: 2560, height: 1440 }): Promise<void> {
  const cell = (c: { label: string; png: Buffer; caption: string }): string =>
    `<figure><div class="l">${c.label}</div><img width="${cellWidth}" height="${Math.round((cellWidth * 9) / 16)}" src="data:image/png;base64,${c.png.toString('base64')}"><figcaption>${c.caption}</figcaption></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#111;color:#ddd;font:15px/1.35 system-ui,Segoe UI,sans-serif}
    h1{font-size:20px;margin:10px 12px 6px;font-weight:600} .row{display:flex;gap:8px;padding:0 8px 8px}
    figure{margin:0;width:${cellWidth}px} img{display:block} .l{font-weight:600;padding:3px 2px;color:#fff}
    figcaption{padding:4px 2px;font-size:13px;color:#bbb} p{margin:2px 12px 12px;color:#9c9;font-size:13px;max-width:${2 * cellWidth}px}
  </style><h1>${title}</h1>${rows.map((r) => `<div class="row">${r.map(cell).join('')}</div>`).join('')}<p>Reference (out/qa/ref/INDEX.md): ${reference}</p>`;
  const columns = Math.max(...rows.map((r) => r.length));
  await page.setViewportSize({ width: columns * cellWidth + (columns + 1) * 8, height: 900 });
  await page.setContent(html, { waitUntil: 'load' });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, await page.screenshot({ fullPage: true }));
  await page.setViewportSize(back);
}

/** The exposure has arrived at the meter's target (a page that meters; a held or overridden exposure passes at once). */
async function exposureSettled(page: Page, tolerance = 0.03, maxFrames = 1500): Promise<void> {
  for (let waited = 0; waited < maxFrames; waited += 30) {
    const e = await readCore(page);
    if (Math.abs(e.ev100 - e.targetEv100) <= tolerance) return;
    await page.evaluate(() => window.__test!.waitFrames(30));
  }
}

interface Still {
  id: string;
  title: string;
  /** Page path and query, without the switches this spec adds. */
  url: string;
  /** After the page has loaded: place the view and wait; returns the picture if the page takes it itself (a frame-exact capture). */
  setup(page: Page): Promise<Buffer | void>;
  reference: string;
}

const orbitStack = (page: Page, yaw: number, pitch: number, distance: number): Promise<void> =>
  page.evaluate(
    ([y, p, d]) => {
      const lab = window.__integration!;
      const e = lab.vesselExtent() ?? { yMin: 0, yMax: 0 };
      lab.orbitVesselPoint(y!, p!, d!, 0.5 * (e.yMin + e.yMax));
    },
    [yaw, pitch, distance],
  );

const STILLS: Still[] = [
  {
    id: '01-pad-noon',
    title: 'The pad at noon (integration lab, the reference checkpoint pad-noon)',
    url: `/labs/integration/?scene=pad&sun=180,65&sunsite=${PAD}&hud=0&governor=off&deterministic=1&paused=1`,
    setup: (page) => captureDeterministic(page, 64, 300_000),
    reference: 'launch-pad/sls-pad-blue-sky.jpg: "Sky goes from Y 0.15 (80,108,156) up high to Y 0.33 (141,152,168) near the horizon. The white core stage in sun is Y 0.63, the concrete hardstand Y 0.18 (119,104,88) and the grass Y 0.09 olive."; section: "sunlit concrete apron Y 0.26-0.45"',
  },
  {
    id: '02-liftoff-flame',
    title: 'The lift-off flame (integration lab, first stage at full throttle on the mount)',
    url: '/labs/integration/?scene=pad&stage=1&throttle=1&hud=0&scale=1&governor=off',
    setup: async (page) => {
      await orbitStack(page, 35, 8, 190);
      await waitIdle(page, 120, 300_000);
    },
    reference: 'liftoff-ascent/apollo4-liftoff.jpg: "Y ~0.67 at the base and clipped at the core, ~10x the blue sky (9,72,141)"; artemis2-launch-2.jpg: "the plume is only modestly brighter than the white clouds and steam (0.8% clipped)"; section: "the plume core is clipped (Y 1.0) in EVERY exposure. By day it is ~9-10x the sky"',
  },
  {
    id: '03-cockpit-sun-patch',
    title: 'The cockpit with a sun patch on the console (integration lab, the cockpit recipe world-leo-sun-patch-console)',
    url: '/labs/integration/?scene=lowOrbit&roll=180&hud=0&paused=1',
    setup: async (page) => {
      await page.evaluate(() => window.__test!.waitFrames(5));
      await applyRecipe(page, WORLD_VIEWS.find((v) => v.name === 'world-leo-sun-patch-console')!.recipe);
      await settleWorld(page);
    },
    reference: 'cockpit-interiors/aldrin-lm-interior.jpg: "The window is blown out (Y 0.7 to clipped), the shaded cabin Y 0.03: ~22x."; apollo7-schirra-inflight.jpg: "(p95 Y 0.62) ... (face 8x the cabin). The cabin around is dark (Y 0.03)"',
  },
  {
    id: '04-leo-cloud-tops',
    title: 'Low orbit over the day side, cloud tops (integration lab, the reference checkpoint leo-day)',
    url: '/labs/integration/?scene=lowOrbit&orbit=30,15,60&hud=0&governor=off&deterministic=1&paused=1',
    setup: (page) => captureDeterministic(page, 64, 300_000),
    reference: 'earth-orbit-clouds/cloud-gazing-pacific.jpg: "Ocean is Y 0.042, rgb (25,60,95); cloud median Y 0.39 and p95 0.62, about 15x the ocean."; building-cb.jpg: "Lit tops clip (2.6% of pixels)"; thunderheads-borneo.jpg: "Sea is Y 0.044 (31,62,87) and tower tops p95 Y 0.72, about 16x."',
  },
  ...(['alt3k', 'leo'] as const).map(
    (preset, i): Still => ({
      id: `05${'ab'[i]}-glint-${preset === 'alt3k' ? '3km' : 'orbit'}`,
      title: `The sun's glint on the sea from ${preset === 'alt3k' ? '3 km' : 'orbit (400 km)'} (ocean lab, preset ${preset})`,
      url: `/labs/ocean/?preset=${preset}`,
      setup: async (page) => {
        await page.evaluate(() => document.body.classList.add('shot'));
        await page.evaluate(() => window.__test!.waitFrames(90));
        await page.evaluate(() => window.__test!.setDeterministic(true));
        await waitIdle(page, 40, 300_000);
      },
      reference:
        preset === 'alt3k'
          ? 'earth-orbit-ocean/glint-from-aircraft-hawaii.jpg: "a column of discrete clipped sparkles (Y 1.0) ... (Y 0.016, rgb 31,33,34), at least 39x darker"'
          : 'earth-orbit-ocean/florida-bahamas-glint.jpg: "Core Y 0.32 (p95 0.73) ... off-glint sea Y 0.042 ... ~7.5x"; glint-clouds-south-america.jpg: "Glint core Y 0.51 ... sea off the glint Y 0.061 ... about 8.3x"; cloudscape-philippine-sea.jpg: "glint area reaches Y 0.74"',
    }),
  ),
  {
    id: '06-frosted-stage',
    title: 'The frosted stage before launch (vehicle lab, frost-prelaunch)',
    url: '/labs/vehicle/?hud=0&governor=off&scene=pad&site=0&sun=120,35&eye=18,-60,-30&at=0,-66,0&fov=40',
    setup: async (page) => {
      await page.waitForFunction(() => (window as unknown as { __veh?: unknown }).__veh !== undefined, undefined, { timeout: 240_000 });
      await page.evaluate(() => window.__test!.setDeterministic(false));
      await waitIdle(page, 72, 300_000);
    },
    reference: 'no photograph of frost in the index; nearest launch-pad/sls-artemis2-launchday.jpg (venting, no numbers) and launch-pad/sls-pad-blue-sky.jpg: "The white core stage in sun is Y 0.63"',
  },
  {
    id: '07-lunar-surface',
    title: 'The lunar surface under a low sun (integration lab, the terrain view integrated-game-lunar-surface)',
    url: '/labs/integration/?features=all&scene=lunarSurface&paused=1&sun=92,11&sunsite=moon,0.661471,23.435999&hud=0',
    setup: (page) => waitIdle(page, 20, 300_000),
    reference: 'moon-surface/aldrin-visor.jpg: "Low sun (~15 deg) ... Regolith Y 0.38 (160,162,165) is neutral; the sky is black (Y 0.003)."; section: "Black sky Y 0.003 is ~1/130 of sunlit regolith."',
  },
  {
    id: '08-splashdown-overcast',
    title: 'Splashdown under overcast (integration lab, the ocean view overcast-sea-sun35)',
    url: '/labs/integration/?scene=chutes&start=40&hud=0&governor=off&scale=1&at=-36,85&sun=25,35&sunsite=earth,-36,85',
    setup: async (page) => {
      await page.evaluate(() => window.__test!.waitFrames(420));
      await page.evaluate(() => window.__integration!.orbitVesselPoint(25, 6, 26, 2));
      await page.evaluate(() => window.__test!.waitFrames(90));
      await waitIdle(page, 30, 300_000);
    },
    reference: 'sea-surface-close/rough-sea-nato.jpg: "About 6% of the sea area is foam ... Sea Y 0.13 (85,95,104) is 0.2x the overcast sky (207,211,215)."; sky-ground-clouds/overcast-landscape.jpg: "cloud p5-p95 Y 0.136-0.243 (1.8x)"',
  },
  {
    id: '11a-night-side-from-orbit',
    title: "The Earth's night side from orbit (integration lab, the reference checkpoint leo-night)",
    url: '/labs/integration/?scene=lowOrbit&orbit=30,15,60&hud=0&governor=off&deterministic=1&paused=1',
    setup: async (page) => {
      await page.evaluate(() => window.__integration!.setSunInVesselFrame({ x: 0, y: 0, z: -1 }));
      await waitIdle(page, 8, 300_000);
      return captureDeterministic(page, 64, 300_000);
    },
    reference: 'earth-orbit-clouds/airglow-red-yellow.jpg: "median scene Y 0.014, brightest clouds Y 0.19"; limb-panorama.jpg: "sky Y 0.008, airglow peak Y 0.16 ... (Y ~0.015)"',
  },
  {
    id: '11b-pad-at-night',
    title: 'The pad at night under its floodlights (integration lab, the sun 24 degrees under the horizon)',
    url: `/labs/integration/?scene=pad&sun=290,-24&sunsite=${PAD}&hud=0&scale=1&governor=off`,
    setup: async (page) => {
      await orbitStack(page, 35, 8, 190);
      await waitIdle(page, 120, 300_000);
    },
    reference: 'liftoff-ascent/artemis1-launch-1.jpg (a night pad, with a plume): "scene median Y 0.025, night sky Y 0.006 (~175x) ... towers are lit warm (Y 0.055) ... 8% of pixels clip"',
  },
];

const withSwitches = (url: string, look: number): string => `${url}&coredebug=1&corelook=${look}`;

for (const s of STILLS) {
  test(`curve A/B: ${s.id}`, async ({ page }) => {
    test.skip(MODE !== 'static', 'CURVE_AB=static runs the still scenes');
    const cells: { label: string; png: Buffer; caption: string }[] = [];
    const record: { scene: string; samples: { label: string; t: number; ev100: number; input: unknown }[]; numbers: Numbers[] } = { scene: s.id, samples: [], numbers: [] };
    for (const look of [1, 2]) {
      await openPage(page, withSwitches(s.url, look), { timeoutMs: 300_000 });
      const taken = await s.setup(page);
      if (!taken) await exposureSettled(page);
      const png = taken ?? (await page.screenshot());
      const core = await readCore(page);
      expect(core.look, `${s.id}: the page runs look ${look}`).toBe(look);
      const numbers: Numbers = { look, ev100: core.ev100, targetEv100: core.targetEv100, sunLux: core.sunLux, sunlitWhite: core.sunlitWhite, sunlitGrey: core.sunlitGrey, midGrey: core.midGrey, ...pictureNumbers(png) };
      record.numbers.push(numbers);
      if (look === 1) record.samples.push({ label: s.id, t: 0, ev100: core.ev100, input: core.input });
      fs.mkdirSync(path.join(OUT, 'single'), { recursive: true });
      fs.writeFileSync(path.join(OUT, 'single', `${s.id}-look${look}.png`), png);
      cells.push({ label: look === 1 ? 'as it is (look 1)' : 'the camera curve and the meter\'s bounds (look 2)', png, caption: caption(numbers) });
      console.log(`[curve-ab] ${s.id} look ${look}: ${caption(numbers).replace(/&middot;/g, '|')}`);
    }
    fs.mkdirSync(path.join(OUT, 'meter'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'meter', `${s.id}.json`), JSON.stringify(record));
    await sheet(page, path.join(OUT, `${s.id}.png`), s.title, [cells], s.reference, 1280);
  });
}

// ------------------------------------------------------------------------------------------ the two flights

interface AppHooks {
  brief(): { altitudeAsl: number; situation: string; warpFactor: number };
  setPictureStops(stops: { id: string; trigger: Record<string, unknown>; seconds?: number }[]): void;
  pictureStop(): { id: string } | null;
  resumeFromPictureStop(): void;
}
const app = (): AppHooks => (window as unknown as { __app: AppHooks }).__app;

interface FlightShot {
  label: string;
  png: Buffer;
  numbers: Numbers;
}

/** Keep what a flight with one look produced, and make the sheet once both looks have flown. */
async function flightSheet(page: Page, id: string, title: string, shots: FlightShot[], samples: { label: string; t: number; ev100: number; input: unknown }[], reference: string): Promise<void> {
  const dir = path.join(OUT, 'flights');
  fs.mkdirSync(dir, { recursive: true });
  shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `${id}-look${FLIGHT_LOOK}-${i}.png`), s.png));
  fs.writeFileSync(path.join(dir, `${id}-look${FLIGHT_LOOK}.json`), JSON.stringify(shots.map((s) => ({ label: s.label, numbers: s.numbers }))));
  if (FLIGHT_LOOK === 1) {
    fs.mkdirSync(path.join(OUT, 'meter'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'meter', `${id}.json`), JSON.stringify({ scene: id, samples }));
  }
  const rows: { label: string; png: Buffer; caption: string }[][] = [];
  for (const look of [1, 2]) {
    const meta = path.join(dir, `${id}-look${look}.json`);
    if (!fs.existsSync(meta)) return;
    const list = JSON.parse(fs.readFileSync(meta, 'utf8')) as { label: string; numbers: Numbers }[];
    rows.push(list.map((m, i) => ({ label: `${look === 1 ? 'as it is' : 'look 2'}: ${m.label}`, png: fs.readFileSync(path.join(dir, `${id}-look${look}-${i}.png`)), caption: caption(m.numbers) })));
  }
  await sheet(page, path.join(OUT, `${id}.png`), title, rows, reference, 640);
}

const shotOf = async (page: Page, label: string): Promise<FlightShot & { input: unknown }> => {
  const png = await page.screenshot();
  const core = await readCore(page);
  return { label, png, numbers: { look: core.look, ev100: core.ev100, targetEv100: core.targetEv100, sunLux: core.sunLux, sunlitWhite: core.sunlitWhite, sunlitGrey: core.sunlitGrey, midGrey: core.midGrey, nonSkyMedian: core.nonSkyMedian, ...pictureNumbers(png) }, input: core.input };
};

test('curve A/B: 09-splashdown-at-dawn (the real app, the test pilot down to the water; before the contact, +3 s, +8 s, +15 s of wall time)', async ({ page }) => {
  test.skip(MODE !== 'flights', 'CURVE_AB=flights runs the two flights');
  const { shots, samples } = await dawnSplashdown(page, FLIGHT_LOOK);
  await flightSheet(
    page,
    '09-splashdown-at-dawn',
    'Splashdown at dawn with the canopies in frame (the real app, scenario qa-drogues; wall time after the contact, physics warp x4)',
    shots,
    samples,
    DAWN_REFERENCE,
  );
});

const DAWN_REFERENCE =
  'no dawn photograph in the index; reentry-chutes/artemis2-mains.jpg: "canopies are darker than the sky (white stripes Y ~0.36 in the translucent shade)"; sea-surface-close/artemis2-floating-2.jpg: "Sky just above the horizon Y 0.56 ... sea just below the horizon Y 0.25 ... 0.45x ... sea near the camera Y 0.073 ... 0.13x"; soyuz-ms17-chute.jpg: "Canopy in sun Y 0.56 ... canopy/ground 3.65x"';

/** The test pilot's descent at dawn down to the water: a picture before the contact and 3, 8 and 15 s of wall time after it, and the meter's inputs all the way. */
async function dawnSplashdown(page: Page, look: number): Promise<{ shots: FlightShot[]; samples: { label: string; t: number; ev100: number; input: unknown }[] }> {
  await openPage(page, withSwitches('/?scenario=qa-drogues&pilot=1&view=chase&scale=1&governor=off&mute=1&capture=0&hud=0', look), { timeoutMs: 300_000 });
  await page.waitForFunction(() => (window as unknown as { __app: AppHooks }).__app.brief().altitudeAsl < 150, undefined, { timeout: 15 * 60_000, polling: 250 });
  const shots: FlightShot[] = [];
  const samples: { label: string; t: number; ev100: number; input: unknown }[] = [];
  const wanted = [3, 8, 15];
  const t0 = Date.now();
  let contact: number | null = null;
  for (;;) {
    const t = (Date.now() - t0) / 1000;
    const b = await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.brief());
    const core = await readCore(page);
    const down = b.situation === 'splashed' || b.altitudeAsl < 1.5;
    if (shots.length === 0) shots.push(await shotOf(page, `before the contact (${b.altitudeAsl.toFixed(0)} m)`));
    if (contact === null && down) contact = t;
    samples.push({ label: contact === null ? `down to the water, ${b.altitudeAsl.toFixed(0)} m` : `contact +${(t - contact).toFixed(1)} s`, t, ev100: core.ev100, input: core.input });
    if (contact !== null && wanted.length > 0 && t - contact >= wanted[0]!) shots.push(await shotOf(page, `contact +${wanted.shift()} s (wall)`));
    if (contact !== null && t - contact > 16.5) break;
    if (contact === null && t > 600) throw new Error('no contact with the water in 600 s');
  }
  const evs = samples.filter((s) => s.label.startsWith('contact')).map((s) => s.ev100);
  console.log(`[curve-ab] 09-splashdown-at-dawn look ${look}: EV100 before the contact ${shots[0]!.numbers.ev100.toFixed(2)}; after it ${Math.min(...evs).toFixed(2)} .. ${Math.max(...evs).toFixed(2)}; ${shots.map((s) => `${s.label}: EV ${s.numbers.ev100.toFixed(2)}, median Y ${s.numbers.medianY.toFixed(3)}`).join('; ')}`);
  return { shots, samples };
}

test('curve A/B: 10-entry (the real app, scenario qa-entry flown by the test pilot; peak heating and peak g)', async ({ page }) => {
  test.skip(MODE !== 'flights', 'CURVE_AB=flights runs the two flights');
  await openPage(page, withSwitches('/?scenario=qa-entry&pilot=1&view=chase&scale=1&governor=off&mute=1&capture=0&hud=0', FLIGHT_LOOK), { timeoutMs: 300_000 });
  await page.evaluate(() =>
    (window as unknown as { __app: AppHooks }).__app.setPictureStops([
      { id: 'peak-heating', trigger: { peak: 'heatFlux', floor: 1e6, drop: 0.03 } },
      { id: 'peak-g', trigger: { peak: 'gLoad', floor: 3, drop: 0.05 } },
    ]),
  );
  const shots: FlightShot[] = [];
  const samples: { label: string; t: number; ev100: number; input: unknown }[] = [];
  const t0 = Date.now();
  let seen = 0;
  while (seen < 2) {
    const t = (Date.now() - t0) / 1000;
    if (t > 25 * 60) throw new Error(`the entry did not reach its ${seen === 0 ? 'peak heating' : 'peak g'} in 25 minutes`);
    const stop = await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.pictureStop()?.id ?? null);
    const b = await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.brief());
    const core = await readCore(page);
    samples.push({ label: stop ? `stop ${stop}` : `${(b.altitudeAsl / 1000).toFixed(1)} km`, t, ev100: core.ev100, input: core.input });
    // Before the sheath, while the thrusters hold the attitude: the frame as the camera has it then (not held).
    if (shots.length === 0 && !stop && b.altitudeAsl < 135_000) shots.push(await shotOf(page, `before the sheath, thrusters holding the attitude (${(b.altitudeAsl / 1000).toFixed(0)} km, in flight)`));
    if (stop) {
      await exposureSettled(page, 0.1, 600);
      const s = await shotOf(page, `${stop === 'peak-heating' ? 'peak heating' : 'peak g'} (${(b.altitudeAsl / 1000).toFixed(1)} km)`);
      shots.push(s);
      samples.push({ label: `settled at ${stop}`, t: (Date.now() - t0) / 1000, ev100: s.numbers.ev100, input: s.input });
      seen++;
      await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.resumeFromPictureStop());
      await page.evaluate(() => window.__test!.waitFrames(10));
    } else {
      await page.waitForTimeout(700);
    }
  }
  console.log(`[curve-ab] 10-entry look ${FLIGHT_LOOK}: ${shots.map((s) => `${s.label}: EV ${s.numbers.ev100.toFixed(2)}, white pixels ${(100 * s.numbers.white).toFixed(1)} %, median Y ${s.numbers.medianY.toFixed(3)}`).join('; ')}`);
  await flightSheet(
    page,
    '10-entry',
    'Entry on the night side: peak heating and peak g (the real app, scenario qa-entry)',
    shots,
    samples,
    'no exterior photograph of a plasma sheath in the index; reentry-chutes/eft1-plasma-side-window.jpg (from inside): "pink-magenta to salmon field (mean rgb 120,95,109) ... hot white-yellow core at the window edge"',
  );
});

// ------------------------------------------------- the sky rule of look 2 before and after a change of it (meter2)

const PHASE = process.env['CURVE_AB_PHASE'] === 'after' ? 'after' : process.env['CURVE_AB_PHASE'] === 'alt' ? 'alt' : 'before';
const M2 = path.join(OUT, 'meter2');
const SMALL = { width: 1280, height: 720 };
const M2_LABELS: Record<string, string> = {
  look1: 'look 1 (for comparison: the curve and the meter before look 2)',
  before: 'look 2, the sky rule as it was (the sky held at 0.7 pre-exposed, whatever it cost the rest)',
  after: 'look 2, the sky rule as it is now (one stop over the frame\'s own target; under an overcast over its mean)',
  alt: 'NOT CHOSEN, for comparison: look 2 pinned at another exposure',
  cut1: 'look 2, the rule\'s first cut (7a33550: the stop counted from the frame\'s mean everywhere)',
};

const caption2 = (n: Numbers): string =>
  `EV100 ${n.ev100.toFixed(2)} &middot; mean display level ${(n.meanLevel ?? NaN).toFixed(0)} of 255 &middot; the frame without its sky: median at ${n.nonSkyMedian === null || n.nonSkyMedian === undefined ? '-' : `${n.nonSkyMedian.toFixed(0)} of 255`} &middot; picture median Y ${n.medianY.toFixed(3)}, p95 ${n.p95Y.toFixed(3)} &middot; white pixels ${(100 * n.white).toFixed(2)} % (any channel at 255: ${(100 * n.anyClipped).toFixed(2)} %)${n.sunlitWhite === null ? '' : ` &middot; sunlit white ${n.sunlitWhite.toFixed(0)}`}`;

function keep2(dir: string, id: string, png: Buffer, numbers: Numbers, input: unknown, label?: string): void {
  fs.mkdirSync(path.join(M2, dir), { recursive: true });
  fs.writeFileSync(path.join(M2, dir, `${id}.png`), png);
  fs.writeFileSync(path.join(M2, dir, `${id}.json`), JSON.stringify({ scene: id, numbers, input, ...(label ? { label } : {}) }));
  console.log(`[meter2] ${dir} ${id}: ${caption2(numbers).replace(/&middot;/g, '|')}`);
}

/** The sheet of one still once its picture before and its picture after exist: look 1 (if taken), before, after. */
async function sheet2(page: Page, id: string, title: string, reference: string, back: { width: number; height: number }): Promise<void> {
  const cells: { label: string; png: Buffer; caption: string }[] = [];
  for (const dir of ['look1', 'before', 'after', 'alt']) {
    const meta = path.join(M2, dir, `${id}.json`);
    if (!fs.existsSync(meta)) {
      if (dir === 'look1' || dir === 'alt') continue;
      return;
    }
    const kept = JSON.parse(fs.readFileSync(meta, 'utf8')) as { numbers: Numbers; label?: string };
    cells.push({ label: kept.label ?? M2_LABELS[dir]!, png: fs.readFileSync(path.join(M2, dir, `${id}.png`)), caption: caption2(kept.numbers) });
  }
  await sheet(page, path.join(OUT, `meter2-${id}.png`), title, [cells], reference, cells.length > 3 ? 720 : 960, back);
}

const numbersOf = (core: Awaited<ReturnType<typeof readCore>>, png: Buffer): Numbers => ({
  look: core.look,
  ev100: core.ev100,
  targetEv100: core.targetEv100,
  sunLux: core.sunLux,
  sunlitWhite: core.sunlitWhite,
  sunlitGrey: core.sunlitGrey,
  midGrey: core.midGrey,
  nonSkyMedian: core.nonSkyMedian,
  ...pictureNumbers(png),
});

/** Reference checkpoints, captured as the image gate captures them. `sheet`: one of the lead's scenes; without it only the meter's input is kept (for replaying the rule on every metered checkpoint inside an atmosphere). */
const CHECKPOINTS2: { name: string; title: string; reference: string; sheet: boolean; altEv?: number; altLabel?: string }[] = [
  {
    name: 'ocean-climb-2m',
    title: 'Open ocean from 2 m under an overcast (the reference checkpoint ocean-climb-2m)',
    reference: 'sea-surface-close/rough-sea-nato.jpg: "Sea Y 0.13 (85,95,104) is 0.2x the overcast sky (207,211,215)."; section: "The sea mirrors the sky. Under overcast it is ~0.2x the sky (85,95,104)."',
    sheet: true,
  },
  {
    name: 'ocean-climb-200m',
    title: 'Open ocean from 200 m under an overcast (the reference checkpoint ocean-climb-200m)',
    reference: 'sea-surface-close/rough-sea-nato.jpg: "Sea Y 0.13 (85,95,104) is 0.2x the overcast sky (207,211,215)."; sky-ground-clouds/overcast-landscape.jpg: "cloud p5-p95 Y 0.136-0.243 (1.8x) ... the scene\'s brightest element is the sky"',
    sheet: true,
    // The frame's own target is 11.02 (its highlight term has taken 0.8 of a stop over its mean).
    altEv: 12.02,
    altLabel: 'NOT CHOSEN, for comparison: pinned one full stop over the frame\'s own target (what the rule gives outside an overcast)',
  },
  {
    name: 'pad-sunset',
    title: 'The pad at sunset, the sun 3 degrees up in the west (the reference checkpoint pad-sunset)',
    reference: 'no photograph of a pad at sunset in the index; liftoff-ascent/artemis2-launch-1.jpg (dusk): "Plume core clipped against a dusk sky (Y 0.11, 88,91,107)"; sky-ground-clouds/sunset-crepuscular-pacific.jpg: "Clouds against the sun are dark silhouettes (50,50,46) with bright silver edges"',
    sheet: true,
    // The frame's own target is 9.15 (0.6 of a stop over its mean): the rule gives 10.15.
    altEv: 9.56,
    altLabel: 'NOT CHOSEN, for comparison: pinned at the stop counted from the frame\'s mean (the rule\'s first cut, 7a33550)',
  },
  {
    name: 'pad-noon',
    title: 'CONTROL: the pad at noon (the reference checkpoint pad-noon)',
    reference: 'launch-pad/sls-pad-blue-sky.jpg: "Sky goes from Y 0.15 (80,108,156) up high to Y 0.33 (141,152,168) near the horizon. The white core stage in sun is Y 0.63, the concrete hardstand Y 0.18 (119,104,88) and the grass Y 0.09 olive."',
    sheet: true,
  },
  {
    name: 'leo-day',
    title: 'CONTROL, must not move: low orbit over the day side (the reference checkpoint leo-day)',
    reference: 'earth-orbit-clouds/cloud-gazing-pacific.jpg: "Ocean is Y 0.042, rgb (25,60,95); cloud median Y 0.39 and p95 0.62, about 15x the ocean."',
    sheet: true,
  },
  ...['splashdown', 'parachute-descent', 'ascent-cloud-deck', 'ascent-10km', 'sweep-app-pad'].map((name) => ({ name, title: name, reference: '', sheet: false })),
];

test.describe('the sky rule of look 2 on reference checkpoints', () => {
  test.use({ viewport: SMALL, deviceScaleFactor: 1 });
  for (const c of CHECKPOINTS2) {
    test(`meter2 (${PHASE}): ${c.name}`, async ({ page }) => {
      test.skip(MODE !== 'meter2', 'CURVE_AB=meter2 runs the before and after of the sky rule');
      test.skip(PHASE === 'alt' && c.altEv === undefined, 'no other exposure to show for this scene');
      const entry = readBaselineManifest().checkpoints[c.name];
      if (!entry || entry.page === null) throw new Error(`no framed checkpoint "${c.name}" in the baseline manifest`);
      for (const look of PHASE === 'after' && c.sheet ? [1, 2] : [2]) {
        await openPage(page, withSwitches(PHASE === 'alt' ? `${entry.page}&ev=${c.altEv}` : entry.page, look), { timeoutMs: 300_000 });
        await runBaselineSteps(page, entry.setup ?? [], 300_000);
        const png = await captureDeterministic(page, entry.frames, 300_000);
        const core = await readCore(page);
        expect(core.look, `${c.name}: the page runs look ${look}`).toBe(look);
        keep2(look === 1 ? 'look1' : PHASE, c.name, png, numbersOf(core, png), core.input, PHASE === 'alt' ? c.altLabel : undefined);
      }
      if (c.sheet) await sheet2(page, c.name, c.title, c.reference, SMALL);
    });
  }
});

test(`meter2 (${PHASE}): splashdown-overcast`, async ({ page }) => {
  test.skip(MODE !== 'meter2' || PHASE === 'alt', 'CURVE_AB=meter2 runs the before and after of the sky rule');
  const s = STILLS.find((x) => x.id === '08-splashdown-overcast')!;
  for (const look of PHASE === 'after' ? [1, 2] : [2]) {
    await openPage(page, withSwitches(s.url, look), { timeoutMs: 300_000 });
    await s.setup(page);
    await exposureSettled(page);
    const png = await page.screenshot();
    const core = await readCore(page);
    expect(core.look, `splashdown-overcast: the page runs look ${look}`).toBe(look);
    keep2(look === 1 ? 'look1' : PHASE, 'splashdown-overcast', png, numbersOf(core, png), core.input);
  }
  await sheet2(page, 'splashdown-overcast', s.title, s.reference, { width: 2560, height: 1440 });
});

test(`meter2 (${PHASE}): splashdown-at-dawn (the real app, the test pilot down to the water; before the contact, +3 s, +8 s, +15 s of wall time)`, async ({ page }) => {
  test.skip(MODE !== 'meter2' || PHASE === 'alt', 'CURVE_AB=meter2 runs the before and after of the sky rule');
  const { shots, samples } = await dawnSplashdown(page, 2);
  const dir = path.join(M2, PHASE);
  fs.mkdirSync(dir, { recursive: true });
  shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `splashdown-at-dawn-${i}.png`), s.png));
  fs.writeFileSync(path.join(dir, 'splashdown-at-dawn.json'), JSON.stringify({ scene: 'splashdown-at-dawn', shots: shots.map((s) => ({ label: s.label, numbers: s.numbers })), samples }));
  for (const s of shots) console.log(`[meter2] ${PHASE} splashdown-at-dawn, ${s.label}: ${caption2(s.numbers).replace(/&middot;/g, '|')}`);
  const rows: { label: string; png: Buffer; caption: string }[][] = [];
  // (`cut1`: a flight kept aside by hand from an earlier cut of the rule; shown when it is there.)
  for (const phase of ['before', 'cut1', 'after']) {
    const meta = path.join(M2, phase, 'splashdown-at-dawn.json');
    if (!fs.existsSync(meta)) {
      if (phase === 'cut1') continue;
      return;
    }
    const list = (JSON.parse(fs.readFileSync(meta, 'utf8')) as { shots: { label: string; numbers: Numbers }[] }).shots;
    const which = phase === 'before' ? 'the sky rule as it was' : phase === 'cut1' ? 'the first cut (the stop counted from the mean, 7a33550)' : 'the sky rule as it is now';
    rows.push(list.map((m, i) => ({ label: `${which}: ${m.label}`, png: fs.readFileSync(path.join(M2, phase, `splashdown-at-dawn-${i}.png`)), caption: caption2(m.numbers) })));
  }
  await sheet(page, path.join(OUT, 'meter2-splashdown-at-dawn.png'), 'Splashdown at dawn with the canopies in frame, look 2 before and after the change of the sky rule (the real app, scenario qa-drogues; wall time after the contact)', rows, DAWN_REFERENCE, 640);
});

// ------------------------------------- the candidates with a long shoulder beside look 2, on the same frames (shoulder)
//
// CURVE_AB=shoulder: every reference checkpoint captured as the image gate captures it with look 2 (held against its
// reference image on disk), then the SAME frame again with the tonemap pass under each candidate (looks 5 and 6, the
// lead's "3b" and "3c"; the first round of 2026-12-01 was looks 3 and 4, kept under shoulder-held*/:
// `__core.setLook`, the meter's rules untouched), with what differs counted; contact sheets shoulder-*.png for the
// scenes of the lead's list, the overcast splashdown, the lunar surface and three instants of the dawn splashdown.

const SH = path.join(OUT, 'shoulder');
const SH_LOOKS = [2, 5, 6] as const;
const SH_LABELS: Record<number, string> = {
  2: 'look 2 as it is (white at 2.33 pre-exposed)',
  5: 'LOOK 3b (corelook=5): look 2 up to sunlit white, the long shoulder PER CHANNEL, white at 16',
  6: 'LOOK 3c (corelook=6): 3b with four tenths of the hue held',
};
const SH_SHEETS: Record<string, string> = {
  'pad-sunset': 'The pad at sunset, the sun 3 degrees up',
  'ocean-climb-2m': 'Open ocean from 2 m under an overcast',
  'ocean-climb-400km': 'Open ocean from 400 km: cloud tops',
  'ocean-climb-20km': 'Open ocean from 20 km: cloud tops',
  'leo-day': 'Low orbit over the day side',
  'sweep-cockpit-leo': 'The cockpit in the parking orbit (the window, the attitude display)',
  'sweep-app-cockpit': 'The game on the pad, cockpit view (the window)',
  'reentry-peak-heating': 'The capsule in the plasma sheath at peak heating',
  'leo-night': 'Low orbit over the night side: city lights',
  'pad-noon': 'CONTROL, must not change below white: the pad at noon',
  'ascent-10km': 'The stack and its plume at 10 km',
};

const setLook = (page: Page, look: number): Promise<void> =>
  page.evaluate((l) => (globalThis as unknown as { __core: { setLook(look: number): void } }).__core.setLook(l), look);

/** Of two pictures of one frame: the pixels that differ, and of those the ones whose first picture is under white (no channel from 240 up). */
function differing(a: Buffer, b: Buffer): { pixels: number; underWhite: number; underWhiteMax: number; share: number } {
  const x = PNG.sync.read(a);
  const y = PNG.sync.read(b);
  let pixels = 0;
  let underWhite = 0;
  let underWhiteMax = 0;
  const n = x.width * x.height;
  for (let i = 0; i < n; i++) {
    const d = Math.max(Math.abs(x.data[4 * i]! - y.data[4 * i]!), Math.abs(x.data[4 * i + 1]! - y.data[4 * i + 1]!), Math.abs(x.data[4 * i + 2]! - y.data[4 * i + 2]!));
    if (d === 0) continue;
    pixels++;
    if (Math.max(x.data[4 * i]!, x.data[4 * i + 1]!, x.data[4 * i + 2]!) < 240) {
      underWhite++;
      underWhiteMax = Math.max(underWhiteMax, d);
    }
  }
  return { pixels, underWhite, underWhiteMax, share: pixels / n };
}

/** Where the first picture is pure white (every channel from 250 up): the second picture's level there (mean of its channels), its mean and standard deviation - the relief a curve leaves in a cloud deck. */
function reliefWhere(white: Buffer, shown: Buffer): { share: number; mean: number; std: number } {
  const a = PNG.sync.read(white);
  const b = PNG.sync.read(shown);
  let n = 0;
  let sum = 0;
  let sum2 = 0;
  const total = a.width * a.height;
  for (let i = 0; i < total; i++) {
    if (a.data[4 * i]! < 250 || a.data[4 * i + 1]! < 250 || a.data[4 * i + 2]! < 250) continue;
    const v = (b.data[4 * i]! + b.data[4 * i + 1]! + b.data[4 * i + 2]!) / 3;
    n++;
    sum += v;
    sum2 += v * v;
  }
  const mean = n > 0 ? sum / n : 0;
  return { share: n / total, mean, std: n > 0 ? Math.sqrt(Math.max(0, sum2 / n - mean * mean)) : 0 };
}

const captionS = (ev100: number, png: Buffer, relief?: { share: number; mean: number; std: number }): string => {
  const p = pictureNumbers(png);
  const deck = relief && relief.share > 0.01 ? ` &middot; where look 2 is pure white (${(100 * relief.share).toFixed(1)} % of the frame): level ${relief.mean.toFixed(1)}, standard deviation ${relief.std.toFixed(2)}` : '';
  return `EV100 ${ev100.toFixed(2)}${deck} &middot; pure white ${(100 * p.white).toFixed(2)} % of the frame &middot; a clipped channel ${(100 * p.anyClipped).toFixed(2)} % &middot; mean display level ${p.meanLevel.toFixed(0)} of 255 &middot; picture p95 Y ${p.p95Y.toFixed(3)}`;
};

/** Keep one scene's three pictures with their numbers, and make its sheet when it has one. */
async function keepShoulder(page: Page, id: string, title: string | null, ev100: number, shots: Record<number, Buffer>, extra: Record<string, unknown>, back: { width: number; height: number }): Promise<void> {
  fs.mkdirSync(SH, { recursive: true });
  const numbers: Record<string, unknown> = { scene: id, ev100, ...extra };
  for (const look of SH_LOOKS) {
    fs.writeFileSync(path.join(SH, `${id}-look${look}.png`), shots[look]!);
    const p = pictureNumbers(shots[look]!);
    numbers[`look${look}`] = { white: p.white, anyClipped: p.anyClipped, meanLevel: p.meanLevel, medianY: p.medianY, p95Y: p.p95Y };
    if (look !== 2) numbers[`differs${look}`] = differing(shots[2]!, shots[look]!);
    numbers[`relief${look}`] = reliefWhere(shots[2]!, shots[look]!);
  }
  fs.writeFileSync(path.join(SH, `${id}.json`), JSON.stringify(numbers));
  console.log(`[shoulder] ${id}: ${JSON.stringify(numbers)}`);
  if (title !== null) await sheet(page, path.join(OUT, `shoulder-${id}.png`), title, [SH_LOOKS.map((look) => ({ label: SH_LABELS[look]!, png: shots[look]!, caption: captionS(ev100, shots[look]!, reliefWhere(shots[2]!, shots[look]!)) }))], 'the same frame under the three curves; the meter and the exposure are look 2\'s in all of them', 960, back);
}

test.describe('the candidates with a long shoulder on the reference checkpoints', () => {
  test.use({ viewport: SMALL, deviceScaleFactor: 1 });
  const manifest = readBaselineManifest();
  for (const name of Object.keys(manifest.checkpoints)) {
    test(`shoulder: ${name}`, async ({ page }) => {
      test.skip(MODE !== 'shoulder', 'CURVE_AB=shoulder renders look 2 beside the candidates with a long shoulder');
      const entry = manifest.checkpoints[name]!;
      if (entry.page === null) throw new Error(`checkpoint "${name}" is not framed`);
      await openPage(page, withSwitches(entry.page, 2), { timeoutMs: 300_000 });
      await runBaselineSteps(page, entry.setup ?? [], 300_000);
      // Look 2 as the gate takes it (a lead-in, then two identical captures), against the reference image on disk.
      let two: Buffer;
      try {
        two = (await captureReference(page, entry.frames, name, 300_000)).image;
      } catch {
        two = await captureDeterministic(page, entry.frames, 300_000);
      }
      const core = await readCore(page);
      expect(core.look, `${name}: the page runs look 2`).toBe(2);
      const file = path.join(repoRoot, 'data', 'baselines', entry.file ?? `${name}.png`);
      const reference = fs.existsSync(file) ? differing(fs.readFileSync(file), two) : null;
      const shots: Record<number, Buffer> = { 2: two };
      for (const look of [5, 6]) {
        await setLook(page, look);
        shots[look] = await captureDeterministic(page, entry.frames, 300_000);
      }
      // And look 2 once more: the frame is the frame (the switch itself moves nothing).
      await setLook(page, 2);
      const again = differing(two, await captureDeterministic(page, entry.frames, 300_000));
      await keepShoulder(page, name, SH_SHEETS[name] ?? null, core.ev100, shots, { againstReference: reference, look2Again: again.pixels, targetEv100: core.targetEv100 }, SMALL);
    });
  }
});

for (const [id, still, title] of [
  ['splashdown-overcast', '08-splashdown-overcast', 'Splashdown under overcast'],
  ['lunar-surface', '07-lunar-surface', 'CONTROL, must not change below white: the lunar surface under a low sun'],
] as const) {
  test(`shoulder: ${id}`, async ({ page }) => {
    test.skip(MODE !== 'shoulder', 'CURVE_AB=shoulder renders look 2 beside the candidates with a long shoulder');
    const s = STILLS.find((x) => x.id === still)!;
    await openPage(page, withSwitches(s.url, 2), { timeoutMs: 300_000 });
    await s.setup(page);
    await exposureSettled(page);
    // One frame under the three curves: the scene held, the exposure pinned where it stands.
    await page.evaluate(() => (window as unknown as { __lab?: { setPaused?(p: boolean): void } }).__lab?.setPaused?.(true));
    await page.evaluate(() => window.__test!.waitFrames(8));
    const core = await readCore(page);
    await page.evaluate((ev) => (globalThis as unknown as { __core: { renderer: { setExposureOverride(ev: number | null): void } } }).__core.renderer.setExposureOverride(ev), core.ev100);
    const shots: Record<number, Buffer> = {};
    for (const look of SH_LOOKS) {
      await setLook(page, look);
      await page.evaluate(() => window.__test!.waitFrames(6));
      shots[look] = await page.screenshot();
    }
    await keepShoulder(page, id, title, core.ev100, shots, {}, { width: 2560, height: 1440 });
  });
}

test('shoulder: splashdown-at-dawn at three instants (the real app held at each, one frame under the three curves)', async ({ page }) => {
  test.skip(MODE !== 'shoulder', 'CURVE_AB=shoulder renders look 2 beside the candidates with a long shoulder');
  await openPage(page, withSwitches('/?scenario=qa-drogues&pilot=1&view=chase&scale=1&governor=off&mute=1&capture=0&hud=0', 2), { timeoutMs: 300_000 });
  await page.waitForFunction(() => (window as unknown as { __app: AppHooks }).__app.brief().altitudeAsl < 150, undefined, { timeout: 15 * 60_000, polling: 250 });
  const paused = (p: boolean): Promise<void> => page.evaluate((x) => (window as unknown as { __test: { setPaused(p: boolean): void } }).__test.setPaused(x), p);
  const pin = (ev: number | null): Promise<void> => page.evaluate((x) => (globalThis as unknown as { __core: { renderer: { setExposureOverride(ev: number | null): void } } }).__core.renderer.setExposureOverride(x), ev);
  const rows: { label: string; png: Buffer; caption: string }[][] = [];
  const trace: { t: number; ev100: number }[] = [];
  const hold = async (label: string, id: string): Promise<void> => {
    await paused(true);
    const core = await readCore(page);
    await pin(core.ev100);
    const shots: Record<number, Buffer> = {};
    for (const look of SH_LOOKS) {
      await setLook(page, look);
      await page.evaluate(() => window.__test!.waitFrames(4));
      shots[look] = await page.screenshot();
    }
    await setLook(page, 2);
    await keepShoulder(page, `splashdown-at-dawn-${id}`, null, core.ev100, shots, { label }, { width: 2560, height: 1440 });
    rows.push(SH_LOOKS.map((look) => ({ label: `${label}: ${look === 2 ? 'look 2' : look === 5 ? 'look 3b (per channel)' : 'look 3c (3b, part of the hue held)'}`, png: shots[look]!, caption: captionS(core.ev100, shots[look]!) })));
    await pin(null);
    await paused(false);
  };
  const wanted: [number, string, string][] = [[3, 'contact +3 s (the canopies in the frame)', '1'], [15, 'contact +15 s', '2']];
  let contact: number | null = null;
  let held = 0;
  let first = true;
  const t0 = Date.now();
  for (;;) {
    const b = await page.evaluate(() => (window as unknown as { __app: AppHooks }).__app.brief());
    if (first) {
      first = false;
      const from = Date.now();
      await hold(`before the contact (${b.altitudeAsl.toFixed(0)} m)`, '0');
      held += Date.now() - from;
    }
    // Wall time of the flight itself: the holds are not counted.
    const t = (Date.now() - t0 - held) / 1000;
    const core = await readCore(page);
    if (contact === null && (b.situation === 'splashed' || b.altitudeAsl < 1.5)) contact = t;
    if (contact !== null) trace.push({ t: t - contact, ev100: core.ev100 });
    if (contact !== null && wanted.length > 0 && t - contact >= wanted[0]![0]) {
      const [, label, id] = wanted.shift()!;
      const from = Date.now();
      await hold(label, id);
      held += Date.now() - from;
    }
    if (contact !== null && wanted.length === 0) break;
    if (contact === null && t > 600) throw new Error('no contact with the water in 600 s');
  }
  const at = (s: number): string => (trace.find((x) => x.t >= s)?.ev100 ?? NaN).toFixed(2);
  console.log(`[shoulder] splashdown-at-dawn, the exposure followed in this flight (METER2 rule 5 in force): at the contact ${at(0)}, +0.5 s ${at(0.5)}, +1 s ${at(1)}, +2 s ${at(2)}, +3 s ${at(3)}, +5 s ${at(5)}, +10 s ${at(10)}, +14 s ${at(14)}; highest ${Math.max(...trace.map((x) => x.ev100)).toFixed(2)}`);
  await sheet(page, path.join(OUT, 'shoulder-splashdown-at-dawn.png'), 'Splashdown at dawn at three instants (the real app held at each): look 2, look 3b, look 3c', rows, DAWN_REFERENCE, 640);
});

// ------------------------------------------------ the pad at night: which floodlights cast (request shell-menu-5)
//
// CURVE_AB=padnight: the still 11b (the pad under its floodlights) with look 2 and with the default look; in each the
// spots that ask for a shadow, the two that cast and the two the rule as it was would have chosen (the brightest at
// the camera); then a slow orbit of the camera round the stack with the changes of the casting set counted. The
// sheet puts the picture recorded on 2026-11-24 (look 2, before the budget's stable choice) beside today's.

interface SpotProbe {
  asking: number;
  lights: number;
  casting: number[];
  asItWas: number[];
  cost: unknown;
}

const spotProbe = (page: Page): Promise<SpotProbe> =>
  page.evaluate(() => {
    type L = { kind: string; castShadow?: boolean; dirRelCam?: unknown; posRelCam: { x: number; y: number; z: number }; intensity: [number, number, number]; range: number };
    const r = (globalThis as unknown as { __core: { renderer: { frameContext: { lights: L[] } | null; spotShadowChoice(): { light: number; slot: number }[]; passStats(): Record<string, unknown> } } }).__core.renderer;
    const lights = r.frameContext?.lights ?? [];
    const asking = lights.map((l, i) => ({ l, i })).filter((x) => x.l.kind === 'spot' && x.l.castShadow === true && x.l.dirRelCam !== undefined);
    const score = (l: L): number => (0.2126 * l.intensity[0] + 0.7152 * l.intensity[1] + 0.0722 * l.intensity[2]) / Math.max(l.posRelCam.x ** 2 + l.posRelCam.y ** 2 + l.posRelCam.z ** 2, l.range * l.range * 0.01, 1);
    return {
      asking: asking.length,
      lights: lights.length,
      casting: r.spotShadowChoice().map((c) => c.light).sort((a, b) => a - b),
      asItWas: [...asking].sort((a, b) => score(b.l) - score(a.l)).slice(0, 2).map((x) => x.i).sort((a, b) => a - b),
      cost: r.passStats()['core.spotShadows'] ?? null,
    };
  });

test('pad at night: the floodlights that cast, against the rule as it was, and over a slow orbit of the camera', async ({ page }) => {
  test.skip(MODE !== 'padnight', 'CURVE_AB=padnight looks at the shadowed spots of the night pad');
  const s = STILLS.find((x) => x.id === '11b-pad-at-night')!;
  const dir = path.join(repoRoot, 'out', 'screens', 'core-support', 'pad-night');
  fs.mkdirSync(dir, { recursive: true });
  // Three views of the default look: the still (190 m out, low), the menu's night hold (340 m out, 135 m up) from
  // two sides. In each: the picture as the budget chooses after a cut (AFTER), and the SAME frame with the two
  // spots the rule as it was would have chosen forced through the debug override (BEFORE), and what differs.
  await openPage(page, `${s.url}&coredebug=1`, { timeoutMs: 300_000 });
  await s.setup(page);
  await exposureSettled(page);
  const override = (lights: number[] | null): Promise<void> =>
    page.evaluate(async (l) => {
      (globalThis as unknown as { __core: { renderer: { setSpotShadowOverride(lights: number[] | null): void } } }).__core.renderer.setSpotShadowOverride(l);
      await window.__test!.waitFrames(6);
    }, lights);
  const rows: { label: string; png: Buffer; caption: string }[][] = [];
  const views: [string, number, number, number][] = [
    ['the still (190 m, 8 degrees up)', 35, 8, 190],
    ['the menu hold (340 m out, 135 m up)', 35, 21.7, 366],
    ['the menu hold from the other side', 215, 21.7, 366],
  ];
  for (const [name, yaw, pitch, distance] of views) {
    await orbitStack(page, yaw, pitch, distance);
    await waitIdle(page, 60, 300_000);
    await exposureSettled(page);
    const core = await readCore(page);
    await page.evaluate((ev) => (globalThis as unknown as { __core: { renderer: { setExposureOverride(ev: number | null): void } } }).__core.renderer.setExposureOverride(ev), core.ev100);
    await page.evaluate(() => window.__test!.waitFrames(6));
    const probe = await spotProbe(page);
    const after = await page.screenshot();
    await override(probe.asItWas);
    const before = await page.screenshot();
    await override(null);
    const again = await page.screenshot();
    await page.evaluate(() => (globalThis as unknown as { __core: { renderer: { setExposureOverride(ev: number | null): void } } }).__core.renderer.setExposureOverride(null));
    const d = differing(before, after);
    const noise = differing(after, again);
    const id = name.split(' (')[0]!.replace(/\s+/g, '-');
    fs.writeFileSync(path.join(dir, `${id}-before.png`), before);
    fs.writeFileSync(path.join(dir, `${id}-after.png`), after);
    console.log(`[padnight] ${name}: EV100 ${core.ev100.toFixed(2)}; ${probe.lights} lights, ${probe.asking} spots ask for a shadow; casting ${JSON.stringify(probe.casting)}, the rule as it was ${JSON.stringify(probe.asItWas)}; before against after ${d.pixels} pixels (${(100 * d.share).toFixed(2)} %), after against after ${noise.pixels}; core.spotShadows ${JSON.stringify(probe.cost)}`);
    expect(probe.casting.length).toBe(Math.min(2, probe.asking));
    rows.push([
      { label: `BEFORE, ${name}: the two brightest at the camera cast, lights ${JSON.stringify(probe.asItWas)}`, png: before, caption: `EV100 ${core.ev100.toFixed(2)} &middot; ${probe.asking} spots ask` },
      { label: `AFTER, ${name}: the budget's choice, lights ${JSON.stringify(probe.casting)}`, png: after, caption: `${d.pixels} pixels differ from BEFORE (${(100 * d.share).toFixed(2)} % of the frame; two AFTER frames differ in ${noise.pixels})` },
    ]);
  }
  // A slow orbit round the stack, there and back: 2 degrees a step at 190 m (6.6 m of camera travel).
  const changes: string[] = [];
  const old: string[] = [];
  let last = '';
  let lastOld = '';
  const walk = async (from: number, to: number, step: number): Promise<void> => {
    for (let yaw = from; step > 0 ? yaw <= to : yaw >= to; yaw += step) {
      await orbitStack(page, yaw, 8, 190);
      await page.evaluate(() => window.__test!.waitFrames(2));
      const p = await spotProbe(page);
      const now = p.casting.join();
      if (last !== '' && now !== last) changes.push(`${yaw} deg [${last}] -> [${now}]`);
      last = now;
      if (lastOld !== '' && p.asItWas.join() !== lastOld) old.push(`${yaw}`);
      lastOld = p.asItWas.join();
    }
  };
  await walk(35, 395, 2);
  const there = changes.length;
  const oldThere = old.length;
  await walk(395, 35, -2);
  console.log(`[padnight] orbit at 190 m there (${there} changes; the rule as it was ${oldThere}) and back (${changes.length - there}; ${old.length - oldThere}): ${changes.join('; ') || 'no change'}`);
  expect(there).toBeLessThanOrEqual(4);
  expect(changes.length - there).toBeLessThanOrEqual(4);
  await sheet(page, path.join(dir, 'pad-night-before-after.png'), 'The pad at night under its floodlights: the same frames with the spots the old rule chose (left) and the budget\'s choice (right) (request shell-menu-5)', rows, s.reference, 1280);
});
