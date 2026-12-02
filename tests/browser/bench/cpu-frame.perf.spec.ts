/**
 * The client's CPU frame at lift-off, by zone (capability-settings, second fix round, lead decision D; "for
 * the lead: the CPU frame" in the hand-off). Nothing is optimised here: this is the instrument.
 *
 * The APP's page (the scripted pilot lifts off; default settings; governor off), at Chrome's CPU throttling
 * rates 1 and 2 (half this machine's speed), 2560 x 1440:
 *  - the app's own timing of its frame function (src/app/timing.ts): the frame, its eight stages (input,
 *    map, controls, sim, views, hud, audio, render) and every render feature's hooks (`core` = the render
 *    stage less the features), median and p95 over the four seconds from lift-off, and the slowest frame's
 *    composition;
 *  - what the frame function does not see, from a trace of the next four seconds on the page's main thread:
 *    garbage collection (minor and major pauses), the browser's own work after the frame function for the
 *    HUD's elements (style, layout, pre-paint, paint, layerize, commit), and the whole animation-frame task.
 * Output: out/capability-settings/cpu-frame.json and a table in the log.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/cpu-frame.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertDiscreteGpu, expect, openPage, test, withGpuLock } from '../harness';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(30 * 60_000);

const OUT = path.resolve(import.meta.dirname, '..', '..', '..', 'out', 'capability-settings');
const RATES = [1, 2];
const FRAME_PERIOD_MS = 1000 / 60;
const GC = ['MinorGC', 'MajorGC'];
const DOM = ['UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit'];

interface Stats {
  p50: number;
  p95: number;
  p99: number;
  max: number;
  count: number;
}
interface TraceEvent {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  ts: number;
  dur?: number;
  args?: { name?: string };
}
interface TraceSums {
  seconds: number;
  frames: number;
  /** Per event name on the page's main thread: total ms, count, longest ms. */
  events: Record<string, { ms: number; count: number; maxMs: number }>;
  /** Other event names with "GC" in them (nested inside the pauses above or outside them), for the record. */
  otherGc: Record<string, number>;
}

/** Sum the complete events of the main thread that fired the most animation frames. */
function sumTrace(buffer: Buffer): TraceSums {
  const parsed = JSON.parse(buffer.toString('utf8')) as { traceEvents: TraceEvent[] } | TraceEvent[];
  const events = Array.isArray(parsed) ? parsed : parsed.traceEvents;
  const fired = new Map<string, number>();
  for (const e of events) if (e.name === 'FireAnimationFrame') fired.set(`${e.pid}:${e.tid}`, (fired.get(`${e.pid}:${e.tid}`) ?? 0) + 1);
  const main = [...fired.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!main) throw new Error('trace: no animation frame was fired');
  const own = events.filter((e) => `${e.pid}:${e.tid}` === main[0] && e.ph === 'X' && typeof e.dur === 'number');
  const ts = own.map((e) => e.ts);
  const sums: TraceSums = { seconds: (Math.max(...ts) - Math.min(...ts)) / 1e6, frames: main[1], events: {}, otherGc: {} };
  const wanted = new Set([...GC, ...DOM, 'FireAnimationFrame', 'RunTask']);
  for (const e of own) {
    const ms = e.dur! / 1000;
    if (wanted.has(e.name)) {
      const s = (sums.events[e.name] ??= { ms: 0, count: 0, maxMs: 0 });
      s.ms += ms;
      s.count++;
      s.maxMs = Math.max(s.maxMs, ms);
    } else if (/GC/.test(e.name)) sums.otherGc[e.name] = (sums.otherGc[e.name] ?? 0) + ms;
  }
  return sums;
}

test('the main thread at lift-off by zone, at this machine and at half its CPU speed', async ({ page, context }) => {
  const rows: Record<string, unknown>[] = [];
  await withGpuLock(async () => {
    for (const rate of RATES) {
      await openPage(page, '/?pilot=1&governor=off&mute=1&capturepill=0&pilotlabel=0', { timeoutMs: 300_000 });
      await assertDiscreteGpu(page);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await page.waitForFunction(() => window.__app!.brief().throttle > 0.5 && window.__app!.brief().verticalSpeed > 1, undefined, { timeout: 300_000 });
      const app = await page.evaluate(async () => {
        const a = window.__app!;
        a.resetCpu();
        await new Promise((r) => setTimeout(r, 4000));
        return { cpu: a.cpu(), slowest: a.cpuSlowest()[0] ?? null };
      });
      // The next four seconds under a trace: what the frame function does not time.
      const browser = context.browser()!;
      await browser.startTracing(page, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-devtools.timeline'] });
      await new Promise((r) => setTimeout(r, 4000));
      const trace = sumTrace(await browser.stopTracing());
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cdp.detach();

      const frame = app.cpu.frame as Stats;
      const zones: { zone: string; p50: number; p95: number }[] = [];
      for (const [stage, s] of Object.entries(app.cpu.stages as Record<string, Stats>)) if (stage !== 'render') zones.push({ zone: stage, p50: s.p50, p95: s.p95 });
      for (const [id, s] of Object.entries(app.cpu.features as Record<string, Stats>)) zones.push({ zone: `render: ${id}`, p50: s.p50, p95: s.p95 });
      zones.sort((a, b) => b.p50 - a.p50);
      const perFrame = (names: string[]): number => names.reduce((a, n) => a + (trace.events[n]?.ms ?? 0), 0) / Math.max(1, trace.frames);
      const gc = { perFrameMs: perFrame(GC), pauses: GC.reduce((a, n) => a + (trace.events[n]?.count ?? 0), 0), longestMs: Math.max(0, ...GC.map((n) => trace.events[n]?.maxMs ?? 0)), perSecondMs: GC.reduce((a, n) => a + (trace.events[n]?.ms ?? 0), 0) / Math.max(1e-3, trace.seconds) };
      const row = {
        rate,
        frame,
        render: (app.cpu.stages as Record<string, Stats>)['render'],
        zones,
        slowest: app.slowest,
        trace: { seconds: trace.seconds, frames: trace.frames, animationFrameMs: perFrame(['FireAnimationFrame']), taskMs: perFrame(['RunTask']), domMs: perFrame(DOM), dom: Object.fromEntries(DOM.map((n) => [n, (trace.events[n]?.ms ?? 0) / Math.max(1, trace.frames)])), gc, otherGc: trace.otherGc },
      };
      rows.push(row);
      const f = (x: number): string => x.toFixed(2);
      console.log(`[cpu-frame] rate ${rate}: the frame function p50 ${f(frame.p50)} p95 ${f(frame.p95)} ms over ${frame.count} frames (${(100 * frame.p95 / FRAME_PERIOD_MS).toFixed(0)} % of a frame at p95); render stage p50 ${f(row.render!.p50)} p95 ${f(row.render!.p95)}`);
      for (const z of zones.filter((x) => x.p50 >= 0.02 || x.p95 >= 0.1)) console.log(`[cpu-frame]   ${z.zone.padEnd(28)} p50 ${f(z.p50).padStart(6)}  p95 ${f(z.p95).padStart(6)}  (${(100 * z.p50 / Math.max(1e-6, frame.p50)).toFixed(0)} % of the median frame)`);
      console.log(`[cpu-frame]   outside the frame function, per frame (trace of ${f(trace.seconds)} s, ${trace.frames} frames): the whole animation-frame callback ${f(row.trace.animationFrameMs)} ms, the main thread's tasks ${f(row.trace.taskMs)} ms; style, layout, paint and commit ${f(row.trace.domMs)} ms ${JSON.stringify(Object.fromEntries(Object.entries(row.trace.dom).map(([k, v]) => [k, Number(v.toFixed(3))])))}; garbage collection ${f(gc.perFrameMs)} ms a frame, ${gc.pauses} pauses, the longest ${f(gc.longestMs)} ms, ${f(gc.perSecondMs)} ms a second`);
      if (app.slowest) console.log(`[cpu-frame]   the slowest frame: ${JSON.stringify(app.slowest).slice(0, 900)}`);
    }
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'cpu-frame.json'), JSON.stringify({ at: new Date().toISOString(), viewport: [2560, 1440], framePeriodMs: FRAME_PERIOD_MS, page: '/?pilot=1&governor=off&mute=1', rows }, null, 2));
  expect(rows.length).toBe(RATES.length);
});
