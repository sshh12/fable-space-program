/**
 * DIAGNOSTIC (hand-off ocean 19; not a gate): why the FIRST frame-exact capture of a page with the capsule at the
 * water is not the second (exact.spec.ts `splashdown`, `splashdown-stepped`). Every frame the page renders is
 * traced from the first one on (an init script wraps the lab's renderer as the page creates it): the time, the frame
 * index, the exposure and what the meter read, the near field, whether the renderer is idle. Around the captures:
 * the picture, the sea's inputs as hashes (OceanDebug.fingerprint) and the scene's absolute luminance.
 *
 *   OCEAN_FIRST_DIAG=1 node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/ocean/firstcapture.diag.spec.ts --project=functional
 *   (without OCEAN_FIRST_DIAG=1 its tests are skipped: a run of the whole functional project does not pay for it;
 *   the shared class: it asserts nothing and what it finds is counted in frames, not in time. It is a diagnosis:
 *   it goes with exact.spec's wait when request ocean-19 is done)
 *   OCEAN_FIRST_VIEWS=splashdown,splashdown-stepped   the views (default both)
 *   OCEAN_FIRST_PLAN=A,A,A,B,B,C,D,E                  one load per letter:
 *        A  three captures as exact.spec takes them, the fingerprint after each
 *        B  three captures of ONE frame each (the state at the end of a capture's lead-in), the fingerprint after each
 *        C  the page renders 8 s more before its first capture (time and frames)
 *        D  the page's loop stands for 8 s before its first capture (time, no frames)
 *        E  480 frames in one task before its first capture (frames, little time)
 *        F  the near field forced off for 120 frames, then on again, before the first capture (the form changes)
 *
 *   OCEAN_FIRST_TAG=head                              the directory of this run's files under out/scratch/ocean/r6
 *   OCEAN_FIRST_QUERY="&without=sky"                  appended to every page
 *
 * Output: lines `[first]`, and out/scratch/ocean/r6/<tag>/<view>-load<k>.json (the whole trace).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { describeDifferenceMap, differenceMap } from '../exactProbe';
import { assertDiscreteGpu, captureDeterministic, openPage, runBaselineSteps, test } from '../harness';

test.describe.configure({ timeout: 40 * 60_000 });
test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

type Steps = Parameters<typeof runBaselineSteps>[1];
const stepped = (n: number): Steps => [
  { call: '__lab.setLoop', args: [false] },
  { call: '__lab.setPaused', args: [false] },
  { call: '__lab.renderFrame', args: [1 / 60], repeat: n },
  { call: '__lab.setPaused', args: [true] },
  { call: '__lab.setLoop', args: [true] },
  { waitIdle: true },
];
const VIEWS: Record<string, { page: string; setup: Steps }> = {
  splashdown: { page: '/labs/integration/?scene=chutes&start=120&hud=0&governor=off&deterministic=1&paused=1', setup: [] },
  'splashdown-stepped': { page: '/labs/integration/?scene=chutes&start=20&hud=0&governor=off&deterministic=1&paused=1&without=atmosphere', setup: stepped(240) },
};
const NAMES = (process.env.OCEAN_FIRST_VIEWS ?? 'splashdown,splashdown-stepped').split(',').map((s) => s.trim()).filter(Boolean);
const PLAN = (process.env.OCEAN_FIRST_PLAN ?? 'A,A,A,B,B,C,D,E,F').split(',').map((s) => s.trim()).filter(Boolean);
const QUERY = process.env.OCEAN_FIRST_QUERY ?? '';

interface Entry {
  hash: string;
  size: number[];
  rows?: number[];
}
type Fingerprint = Record<string, Entry>;
/** A traced frame: ms since navigation, frame index, EV100, the meter's target, its histogram's EV and weight, the lit fraction, near-field body, idle, compilations pending, features, the sky's probe (completed cycles x 100 + step; -1 holding, -9 none). */
type Frame = [number, number, number, number, number, number, number, number, number, number, number, number, number];
interface Trace {
  frames: Frame[];
  marks: [string, number, number][];
  /** Ids of the features in the order the page added them; a frame's last number has bit i set while feature i is not idle. */
  features: string[];
}

/** Runs before the page's own scripts: the lab's renderer is wrapped where the page publishes it, before its first frame. */
const INIT = (): void => {
  const T: Trace = { frames: [], marks: [], features: [] };
  (window as unknown as { __trace: Trace }).__trace = T;
  let lab: unknown;
  Object.defineProperty(window, '__lab', {
    configurable: true,
    get: () => lab,
    set: (v: unknown) => {
      lab = v;
      const r = (v as { renderer: Record<string, unknown> }).renderer as {
        render: (...a: unknown[]) => void;
        frameContext: { frameIndex: number } | null;
        exposureInfo(): { ev100: number; targetEv100: number; evHistogram: number; histogramWeight: number; litFraction: number };
        isIdle(): boolean;
        holding: boolean;
        featureOrder(): string[];
        core: { shaders: { pendingCompilations(): number } };
      };
      // The features as the page adds them (the integration lab adds its packages after this point): who is busy, per frame.
      const added: { id: string; isIdle?: () => boolean }[] = [];
      const rr = r as unknown as { addFeature: (feature: { id: string; isIdle?: () => boolean }) => unknown };
      const add = rr.addFeature;
      rr.addFeature = function (this: unknown, feature: { id: string; isIdle?: () => boolean }): unknown {
        added.push(feature);
        T.features.push(feature.id);
        return add.call(this, feature);
      };
      const original = r.render;
      r.render = function (this: unknown, ...a: unknown[]): void {
        const before = r.frameContext;
        original.apply(this, a);
        const fc = r.frameContext;
        // (A refused frame - a hold - leaves the context as it was.)
        if (fc === before) return;
        const e = r.exposureInfo();
        const handles = (window as unknown as { __integration?: { handles: Record<string, unknown> } }).__integration?.handles;
        const ocean = handles?.['ocean.createOceanFeature'] as { debug: { nearField(): { bodyIndex: number } } } | undefined;
        const sky = handles?.['sky.createSkyFeature'] as { probe?: () => { completed: number; step: number; holding: boolean } } | undefined;
        const p = sky?.probe ? sky.probe() : null;
        let busy = 0;
        added.forEach((feature, i) => {
          try {
            if (feature.isIdle && !feature.isIdle()) busy += 2 ** i;
          } catch {
            // (A feature that is still starting.)
          }
        });
        T.frames.push([Math.round(performance.now()), fc ? fc.frameIndex : -1, e.ev100, e.targetEv100, e.evHistogram, e.histogramWeight, e.litFraction, ocean ? ocean.debug.nearField().bodyIndex : -9, r.isIdle() ? 1 : 0, r.core.shaders.pendingCompilations(), r.featureOrder().length, p ? (p.holding ? -1 : p.completed * 100 + p.step) : -9, busy]);
      };
    },
  });
};

const mark = (page: Page, label: string): Promise<void> =>
  page.evaluate((l) => {
    const T = (window as unknown as { __trace: Trace }).__trace;
    T.marks.push([l, T.frames.length, Math.round(performance.now())]);
  }, label);

interface OceanHandle {
  debug: { fingerprint(withRows?: boolean): Promise<Fingerprint>; forceNearFieldOff(off: boolean): void; state(): Record<string, unknown> };
}

async function probeState(page: Page): Promise<{ fingerprint: Fingerprint; ev100: number; exposure: number; meanAbs: number; maxAbs: number; exact: unknown; ocean: unknown }> {
  return page.evaluate(async () => {
    const lab = window.__lab!;
    const ocean = window.__integration!.handles['ocean.createOceanFeature'] as unknown as OceanHandle;
    const fingerprint = await ocean.debug.fingerprint(true);
    const e = lab.renderer.exposureInfo();
    const s = await lab.renderer.readHdrStats('hdr');
    const st = ocean.debug.state();
    return { fingerprint, ev100: e.ev100, exposure: e.exposure, meanAbs: s.meanLuminance / e.exposure, maxAbs: s.maxLuminance / e.exposure, exact: lab.renderer.exactInfo(), ocean: { active: st.active, patches: st.patches, ripples: st.ripples, vesselZones: st.vesselZones, wetSlots: st.wetSlots, layerMask: st.layerMask } };
  });
}

const differingKeys = (a: Fingerprint, b: Fingerprint): string[] => Object.keys({ ...a, ...b }).filter((k) => a[k]?.hash !== b[k]?.hash);
function rowDifference(a: Entry | undefined, b: Entry | undefined): string {
  if (!a?.rows || !b?.rows) return 'no rows';
  const rows: number[] = [];
  for (let i = 0; i < Math.max(a.rows.length, b.rows.length); i++) if (a.rows[i] !== b.rows[i]) rows.push(i);
  if (rows.length === 0) return 'rows equal';
  return `${rows.length} of ${a.rows.length} rows / words, ${rows[0]} to ${rows[rows.length - 1]}${rows.length <= 16 ? ` (${rows.join(', ')})` : ''}`;
}
const f = (x: number, d = 3): string => (Number.isFinite(x) ? x.toFixed(d) : String(x));

for (const name of NAMES) {
  test(`diagnostic: the first frame-exact capture of ${name}`, async ({ page }) => {
    test.skip(process.env.OCEAN_FIRST_DIAG !== '1', 'a diagnostic that asserts nothing (seven minutes of the GPU slot): OCEAN_FIRST_DIAG=1 runs it');
    const view = VIEWS[name];
    if (!view) throw new Error(`no view "${name}"`);
    const dir = path.join(process.cwd(), 'out', 'scratch', 'ocean', 'r6', process.env.OCEAN_FIRST_TAG ?? 'head');
    fs.mkdirSync(dir, { recursive: true });
    await page.addInitScript(INIT);
    for (let load = 1; load <= PLAN.length; load++) {
      const kind = PLAN[load - 1]!;
      const tag = `[first] ${name} load ${load} (${kind})`;
      if (load > 1) await page.goto('about:blank');
      await openPage(page, `${view.page}${QUERY}`, { timeoutMs: 240_000 });
      await assertDiscreteGpu(page);
      await mark(page, 'opened');
      await runBaselineSteps(page, view.setup, 240_000);
      await mark(page, 'setup');
      if (kind === 'C') await page.waitForTimeout(8000);
      if (kind === 'D') {
        await page.evaluate(() => window.__lab!.setLoop(false));
        await page.waitForTimeout(8000);
        await page.evaluate(() => window.__lab!.setLoop(true));
      }
      if (kind === 'E') {
        await page.evaluate(() => {
          const lab = window.__lab!;
          lab.setLoop(false);
          for (let i = 0; i < 480; i++) lab.renderFrame(1 / 60);
          lab.setLoop(true);
        });
      }
      if (kind === 'F') {
        await page.evaluate(async () => {
          const ocean = window.__integration!.handles['ocean.createOceanFeature'] as unknown as OceanHandle;
          ocean.debug.forceNearFieldOff(true);
          await window.__test!.waitFrames(120);
          ocean.debug.forceNearFieldOff(false);
        });
      }
      await mark(page, 'before');
      const shots: Buffer[] = [];
      const states: Awaited<ReturnType<typeof probeState>>[] = [];
      for (let k = 1; k <= 3; k++) {
        await mark(page, `capture${k}`);
        shots.push(await captureDeterministic(page, kind === 'B' ? 1 : 64, 240_000));
        await mark(page, `captured${k}`);
        states.push(await probeState(page));
      }
      const trace = await page.evaluate(() => (window as unknown as { __trace: Trace }).__trace);
      fs.writeFileSync(path.join(dir, `${name}-load${load}.json`), JSON.stringify({ kind, trace, states: states.map((s) => ({ ...s, fingerprint: Object.fromEntries(Object.entries(s.fingerprint).map(([k, v]) => [k, { hash: v.hash, size: v.size }])) })) }));
      for (let k = 0; k < 3; k++) fs.writeFileSync(path.join(dir, `${name}-load${load}-capture${k + 1}.png`), shots[k]!);

      // The page's life before its first capture.
      const at = (label: string): [string, number, number] => trace.marks.find((m) => m[0] === label)!;
      const firstNear = trace.frames.findIndex((fr) => fr[7] >= 0);
      const firstIdle = trace.frames.findIndex((fr) => fr[8] === 1);
      const lastBusy = trace.frames.slice(0, at('before')[1]).map((fr) => fr[8]).lastIndexOf(0);
      const featureSteps: string[] = [];
      trace.frames.forEach((fr, i) => {
        if (i === 0 || fr[10] !== trace.frames[i - 1]![10]) featureSteps.push(`${fr[10]} from frame ${i} (${fr[0]} ms)`);
      });
      console.log(
        `${tag}: frames before the first capture ${at('before')[1]} (opened at ${at('opened')[1]}, ${at('opened')[2]} ms; set up at ${at('setup')[1]}; the capture asked at ${at('before')[2]} ms); the near field known active from frame ${firstNear}; first idle at frame ${firstIdle}, last busy frame before the capture ${lastBusy} (${lastBusy >= 0 ? trace.frames[lastBusy]![0] : '-'} ms); features: ${featureSteps.join(', ')}`,
      );
      // Who was last busy before the first capture: per feature, its last busy frame (and the core's compilations).
      const upTo = at('before')[1];
      const lastBusyOf = trace.features.map((id, i) => {
        let last = -1;
        for (let k = 0; k < upTo; k++) if (Math.floor(trace.frames[k]![12] / 2 ** i) % 2 === 1) last = k;
        return { id, last };
      });
      let lastCompile = -1;
      for (let k = 0; k < upTo; k++) if (trace.frames[k]![9] > 0) lastCompile = k;
      console.log(
        `${tag}: last busy frame of each feature before the first capture: ${lastBusyOf
          .filter((x) => x.last >= 0)
          .sort((a, b) => a.last - b.last)
          .map((x) => `${x.id} ${x.last} (${trace.frames[x.last]![0]} ms)`)
          .join(', ')}; compilations pending last at frame ${lastCompile}; the sky's probe at the last busy frame ${lastBusy >= 0 ? trace.frames[lastBusy]![11] : '-'}, at the frame before the capture ${upTo > 0 ? trace.frames[upTo - 1]![11] : '-'}`,
      );
      // Each capture: the step of the frame index, the lead-in's metering frame by frame, the held exposure.
      for (let k = 1; k <= 3; k++) {
        const from = at(`capture${k}`)[1];
        const to = at(`captured${k}`)[1];
        const frames = trace.frames.slice(from, to);
        const prev = from > 0 ? trace.frames[from - 1]! : null;
        const leadIn = frames.slice(0, Math.max(0, frames.length - (kind === 'B' ? 1 : 64)));
        const s = states[k - 1]!;
        console.log(
          `${tag} capture ${k}: ${frames.length} frames (${leadIn.length} of lead-in), frame index ${prev ? prev[1] : '-'} -> ${frames[0]?.[1]} .. ${frames[frames.length - 1]?.[1]}; the sky's probe (cycles x 100 + step) before ${prev ? prev[11] : '-'}, at the lead-in's end ${leadIn[leadIn.length - 1]?.[11]}, at the end ${frames[frames.length - 1]?.[11]}; held EV ${f(s.ev100, 4)}; scene mean ${f(s.meanAbs, 2)} / max ${f(s.maxAbs, 1)} cd/m2; exact ${JSON.stringify(s.exact)}; sea ${JSON.stringify(s.ocean)}`,
        );
        console.log(`${tag} capture ${k} lead-in, EV used / histogram's EV (weight) per frame: ${leadIn.map((fr) => `${f(fr[2], 3)}/${f(fr[4], 3)}(${f(fr[5], 2)})`).join(' ')}`);
        console.log(`${tag} capture ${k} lead-in, near field / idle per frame: ${leadIn.map((fr) => `${fr[7]}${fr[8] ? 'i' : 'b'}`).join(' ')}; in the frames: ${[...new Set(frames.slice(leadIn.length).map((fr) => `${fr[7]}${fr[8] ? 'i' : 'b'}`))].join(' ')}`);
      }
      for (const [a, b] of [
        [0, 1],
        [1, 2],
      ] as const) {
        const d = differenceMap(shots[a]!, shots[b]!);
        const keys = differingKeys(states[a]!.fingerprint, states[b]!.fingerprint);
        console.log(`${tag} capture ${a + 1} against ${b + 1}: ${d.differingPixels} px${d.differingPixels > 0 ? ` (${describeDifferenceMap(d).slice(0, 600)})` : ''}; inputs that differ: ${keys.length > 0 ? keys.map((key) => `${key} [${rowDifference(states[a]!.fingerprint[key], states[b]!.fingerprint[key])}]`).join('; ') : 'none'}`);
      }
    }
  });
}
