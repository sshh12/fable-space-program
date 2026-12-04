/**
 * cold-start: WHAT A FEATURE'S START DOES ON THE PAGE'S MAIN THREAD, measured on the feature's own lab page
 * (the rule of the lead, 2026-12-03: no synchronous pipeline and no task over 50 ms in a start).
 *
 * For each lab page named below, from the navigation until the page is idle:
 *   - the starts of the page's features (`lab.start:<id>` in the page's performance timeline: the lab kit notes
 *     each `renderer.addFeature`, the cockpit lab its own);
 *   - every task of the main thread of 50 ms or more (Chrome's trace: `RunTask`), with the window it began in
 *     (a feature's start, or after the starts: work that left a start must not come back as a long frame) and
 *     what ran in it: the functions of the program by their time in the task (V8's sampling profiler in the
 *     same trace, laid over the task by time);
 *   - what the device was asked to make in each start: shader modules, pipelines made synchronously and
 *     asynchronously, with the main thread's time inside the synchronous calls;
 *   - the main thread's busy time in each start by place of the program;
 *   - (starts-round) every interval of 50 ms or more in which THE DISPLAY STOOD - the page's animation frames,
 *     counted by a loop of its own from the navigation on - with the window it began in, and what THE GPU
 *     PROCESS did meanwhile (the same trace: its threads' busy time and its events by name): a start that
 *     makes pipelines with the synchronous calls holds no long task and still stops the display, because the
 *     GPU process compiles them on the thread every frame goes through.
 * Printed and written to out/cold-start/featureStarts-<label>.json. Nothing is asserted about time (a
 * measurement; the machine's load is printed): the numbers go into the hand-off.
 *
 *   STARTS=cockpit,vehicle,atmosphere (the default; also: vfx, map, ocean)   STARTS_LABEL=<label> (default: run)
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/featureStarts.perf.spec.ts --project=perf
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDiscreteGpu, expect, openPage, test, withGpuLock } from '../harness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
test.setTimeout(15 * 60_000);

/** The lab pages and the features whose starts are read on each. */
const PAGES: Record<string, { address: string; features: string[] }> = {
  cockpit: { address: '/labs/cockpit/?scene=leo&view=cockpit&hud=0&governor=off', features: ['cockpit'] },
  vehicle: { address: '/labs/vehicle/?scene=pad&sun=205,40&eye=5,-62,-19.5&at=0,-55,0&fov=72&hud=0&governor=off', features: ['vehicle', 'site'] },
  atmosphere: { address: '/labs/atmosphere/?view=8,-140,800000,120,-40&sun=120,40&governor=off&hud=0', features: ['atmosphere'] },
  // (starts-round: the effects, the map view's overlay, the ocean.)
  vfx: { address: '/labs/vfx/?scene=pad&paused=1&hud=0&governor=off', features: ['vfx'] },
  map: { address: '/labs/map-view/?scene=synthetic&quiet=1', features: ['map'] },
  ocean: { address: '/labs/ocean/?preset=splash&governor=off', features: ['ocean'] },
  // The integration lab adds its packages WHILE ITS LOOP RUNS (no start is noted there): the display's
  // intervals and the GPU process's side with every package's pipelines being created beside the frames.
  integration: { address: '/labs/integration/?scene=chutes&start=120&hud=0&governor=off', features: [] },
};
const WANTED = (process.env.STARTS ?? 'cockpit,vehicle,atmosphere').split(',').filter((n) => PAGES[n]);
const LABEL = process.env.STARTS_LABEL ?? 'run';

interface TraceEvent {
  name: string;
  cat?: string;
  ph: string;
  ts: number;
  dur?: number;
  pid: number;
  tid: number;
  id?: string;
  args?: { name?: string; data?: { startTime?: number; cpuProfile?: { nodes?: ProfileNode[]; samples?: number[] }; timeDeltas?: number[] } };
}
interface ProfileNode {
  id: number;
  parent?: number;
  callFrame: { functionName: string; url?: string; lineNumber?: number };
}
interface Made {
  kind: string;
  label: string;
  at: number;
  ms: number;
}

const r1 = (x: number): number => Math.round(x * 10) / 10;

/** The place of the program a source address belongs to. */
const placeOf = (url: string | undefined): string => {
  if (!url) return '(the browser)';
  const m = /\/(src\/[a-z-]+\/[a-z-]+|src\/[a-z-]+|labs\/[a-z-]+|node_modules\/[^/]+)/.exec(url);
  return m ? m[1]! : url.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 48);
};
const fileOf = (url: string | undefined): string => (url ? url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '') : '');

for (const name of WANTED) {
  const spec = PAGES[name]!;
  test(`the starts of ${spec.features.join(' and ')} on the ${name} lab: the main thread's tasks, what ran in them, what the device was asked to make`, async ({ page }) => {
    await withGpuLock(async () => {
      const load = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'dev', 'heavy.mjs'), '--status'], { encoding: 'utf8', timeout: 30_000 });
      const machine = `${load.stdout ?? ''}`.trim().replace(/\s+/g, ' ');

      // Everything the device is asked to make, with its label, the moment and the main thread's time inside
      // the call; and every task of 50 ms or more as the page itself sees it (the trace's list is the finer one).
      await page.addInitScript(() => {
        const made: { kind: string; label: string; at: number; ms: number }[] = [];
        const tasks: { at: number; ms: number }[] = [];
        // The display's frames as the page gets them: a loop of its own, whatever the page draws.
        const ticks: number[] = [];
        const tick = (): void => {
          ticks.push(performance.now());
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        Object.assign(window, { __csMade: made, __csTasks: tasks, __csTicks: ticks });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) tasks.push({ at: e.startTime, ms: e.duration });
        }).observe({ type: 'longtask', buffered: true });
        const proto = (globalThis as unknown as { GPUDevice?: { prototype: Record<string, (this: unknown, d: { label?: string }) => unknown> } }).GPUDevice?.prototype;
        if (!proto) return;
        for (const kind of ['createShaderModule', 'createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
          const create = proto[kind]!;
          proto[kind] = function (d) {
            const at = performance.now();
            const out = create.call(this, d);
            made.push({ kind, label: d.label ?? '(no label)', at, ms: performance.now() - at });
            return out;
          };
        }
      });

      const browser = page.context().browser()!;
      await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'v8', 'disabled-by-default-v8.cpu_profiler', 'gpu', 'gpu.dawn', 'disabled-by-default-gpu.dawn'] });
      await openPage(page, spec.address, { timeoutMs: 240_000 });
      await assertDiscreteGpu(page);
      const idleAt = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const look = (): void => {
              if (window.__test!.isIdle()) resolve(performance.now());
              else requestAnimationFrame(look);
            };
            look();
          }),
      );
      await page.evaluate(() => window.__test!.waitFrames(60));
      const got = await page.evaluate(() => {
        performance.mark('cs-sync');
        const w = window as unknown as { __csMade: Made[]; __csTasks: { at: number; ms: number }[]; __csTicks: number[] };
        return {
          sync: performance.now(),
          made: w.__csMade,
          tasks: w.__csTasks,
          ticks: w.__csTicks,
          measures: performance.getEntriesByType('measure').map((m) => ({ name: m.name, from: m.startTime, to: m.startTime + m.duration })),
          errors: window.__test!.errors.slice(),
        };
      });
      const events = (JSON.parse((await browser.stopTracing()).toString('utf8')) as { traceEvents: TraceEvent[] }).traceEvents;
      expect(got.errors, 'the page has no error').toEqual([]);

      // The page's clock against the trace's: the mark made at the end; without it (a trace that did not keep
      // the mark) the page's last navigation start, which is the origin of its clock, and its main thread by name.
      const mark = events.find((e) => e.name === 'cs-sync');
      const navigation = [...events].reverse().find((e) => e.name === 'navigationStart');
      const anchor = mark ? { ts: mark.ts, page: got.sync } : navigation ? { ts: navigation.ts, page: 0 } : null;
      expect(anchor, 'the trace holds the synchronising mark or a navigation start').not.toBeNull();
      const toPage = (ts: number): number => anchor!.page + (ts - anchor!.ts) / 1000;
      const anchorEvent = (mark ?? navigation)!;
      const named = events.find((e) => e.ph === 'M' && e.name === 'thread_name' && e.pid === anchorEvent.pid && (e.args as { name?: string } | undefined)?.name === 'CrRendererMain');
      const main = { pid: anchorEvent.pid, tid: mark ? mark.tid : (named?.tid ?? anchorEvent.tid) };

      // V8's samples of the main thread: the profile begun on that thread.
      const profiles = new Map<string, { tid: number; t: number; nodes: Map<number, ProfileNode>; samples: { at: number; node: number }[] }>();
      for (const e of events) {
        if (e.pid !== main.pid || e.id === undefined) continue;
        if (e.name === 'Profile') profiles.set(e.id, { tid: e.tid, t: e.args?.data?.startTime ?? e.ts, nodes: new Map(), samples: [] });
        else if (e.name === 'ProfileChunk') {
          const p = profiles.get(e.id);
          if (!p) continue;
          for (const n of e.args?.data?.cpuProfile?.nodes ?? []) p.nodes.set(n.id, n);
          const samples = e.args?.data?.cpuProfile?.samples ?? [];
          const deltas = e.args?.data?.timeDeltas ?? [];
          for (let i = 0; i < samples.length; i++) {
            p.t += deltas[i] ?? 0;
            p.samples.push({ at: toPage(p.t), node: samples[i]! });
          }
        }
      }
      const profile = [...profiles.values()].filter((p) => p.tid === main.tid).sort((a, b) => b.samples.length - a.samples.length)[0] ?? [...profiles.values()].sort((a, b) => b.samples.length - a.samples.length)[0];
      // (A trace without V8's samples still gives the tasks and what the device was asked: the report says so.)
      const samples = profile?.samples ?? [];
      const nodes = profile?.nodes ?? new Map<number, ProfileNode>();
      const IDLE = new Set(['(idle)']);
      /** The main thread's sampled time in [from, to) of the page's clock: by place (self time), and by function with what it called. */
      const ran = (from: number, to: number): { busyMs: number; byPlace: { where: string; ms: number }[]; functions: { fn: string; ms: number }[]; self: { fn: string; ms: number }[] } => {
        const byPlace = new Map<string, number>();
        const inclusive = new Map<string, number>();
        const self = new Map<string, number>();
        let busy = 0;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i]!;
          if (s.at < from || s.at >= to) continue;
          const ms = Math.min(5, Math.max(0, (samples[i + 1]?.at ?? s.at) - s.at));
          const node = nodes.get(s.node);
          if (!node || IDLE.has(node.callFrame.functionName)) continue;
          busy += ms;
          byPlace.set(placeOf(node.callFrame.url), (byPlace.get(placeOf(node.callFrame.url)) ?? 0) + ms);
          const selfKey = `${node.callFrame.functionName || '(anonymous)'} ${fileOf(node.callFrame.url)}${node.callFrame.url ? `:${(node.callFrame.lineNumber ?? 0) + 1}` : ''}`.trim();
          self.set(selfKey, (self.get(selfKey) ?? 0) + ms);
          // Every function of the program on the stack, once.
          const seen = new Set<string>();
          for (let n: ProfileNode | undefined = node; n; n = n.parent === undefined ? undefined : nodes.get(n.parent)) {
            if (!n.callFrame.url || !/\/(src|labs)\//.test(n.callFrame.url) || !n.callFrame.functionName) continue;
            const key = `${n.callFrame.functionName} ${fileOf(n.callFrame.url)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            inclusive.set(key, (inclusive.get(key) ?? 0) + ms);
          }
        }
        const top = (m: Map<string, number>, n: number): { fn: string; ms: number }[] =>
          [...m.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, n)
            .map(([fn, ms]) => ({ fn, ms: r1(ms) }));
        return { busyMs: r1(busy), byPlace: top(byPlace, 8).map((x) => ({ where: x.fn, ms: x.ms })), functions: top(inclusive, 14), self: top(self, 10) };
      };

      // The starts, and every long task with the window it began in.
      const starts = got.measures.filter((m) => m.name.startsWith('lab.start:')).map((m) => ({ id: m.name.slice('lab.start:'.length), from: m.from, to: m.to }));
      const windowOf = (at: number): string => {
        const start = starts.find((s) => at >= s.from && at < s.to);
        if (start) return `the start of ${start.id}`;
        return starts.length > 0 && at >= Math.max(...starts.map((s) => s.to)) ? 'after the starts' : 'before or between the starts';
      };
      const runTasks = events.filter((e) => e.name === 'RunTask' && e.ph === 'X' && e.pid === main.pid && e.tid === main.tid && (e.dur ?? 0) >= 50_000).map((e) => ({ at: toPage(e.ts), ms: (e.dur ?? 0) / 1000 }));
      // (The trace's tasks when it has them; else the page's own list.)
      const tasks = (runTasks.length > 0 ? runTasks : got.tasks).sort((a, b) => a.at - b.at);
      const longTasks = tasks.map((t) => ({ atMs: Math.round(t.at), ms: Math.round(t.ms), began: windowOf(t.at), ran: ran(t.at, t.at + t.ms).functions.slice(0, 6), self: ran(t.at, t.at + t.ms).self.slice(0, 4) }));

      // THE GPU PROCESS in [from, to) of the page's clock: each thread's busy time (its tasks) and its events by
      // name with what they enclosed. Complete events as they are; begin / end pairs joined per thread.
      const processName = new Map<number, string>();
      const threadName = new Map<string, string>();
      for (const e of events) {
        if (e.ph !== 'M') continue;
        if (e.name === 'process_name') processName.set(e.pid, e.args?.name ?? '');
        else if (e.name === 'thread_name') threadName.set(`${e.pid}:${e.tid}`, e.args?.name ?? '');
      }
      const gpuSlices: { thread: string; name: string; from: number; to: number; task: boolean }[] = [];
      {
        const open = new Map<string, { name: string; ts: number }[]>();
        for (const e of events) {
          if (processName.get(e.pid) !== 'GPU Process') continue;
          const thread = threadName.get(`${e.pid}:${e.tid}`) ?? `thread ${e.tid}`;
          const task = e.name === 'RunTask' || e.name.endsWith('::RunTask');
          if (e.ph === 'X') gpuSlices.push({ thread, name: e.name, from: toPage(e.ts), to: toPage(e.ts + (e.dur ?? 0)), task });
          else if (e.ph === 'B') {
            const stack = open.get(`${e.pid}:${e.tid}`) ?? [];
            stack.push({ name: e.name, ts: e.ts });
            open.set(`${e.pid}:${e.tid}`, stack);
          } else if (e.ph === 'E') {
            const begun = open.get(`${e.pid}:${e.tid}`)?.pop();
            if (begun) gpuSlices.push({ thread, name: begun.name, from: toPage(begun.ts), to: toPage(e.ts), task: begun.name === 'RunTask' || begun.name.endsWith('::RunTask') });
          }
        }
      }
      // (The events that only wrap others - the channel, the command buffer, the task runners - say nothing: left out.)
      const WRAPPERS = new Set(['GpuChannel::ExecuteDeferredRequest', 'GPUTask', 'CommandBuffer::Flush', 'CommandBufferStub::OnAsyncFlush', 'CommandBufferService:PutChanged', 'WebGPU', 'DawnCommands', 'ThreadPool_RunTask', 'DawnPlatformImpl::RunWorkerTask', 'BrowserRasterWorker', 'ThreadControllerImpl::RunTask', 'SimpleWatcher::OnHandleReady', 'Closure']);
      const gpuSide = (from: number, to: number): { threads: { thread: string; busyMs: number; longestTaskMs: number }[]; events: { name: string; thread: string; ms: number; count: number }[] } => {
        const threads = new Map<string, { busy: number; longest: number }>();
        const byName = new Map<string, { ms: number; count: number }>();
        for (const s of gpuSlices) {
          const ms = Math.min(s.to, to) - Math.max(s.from, from);
          if (ms <= 0) continue;
          if (s.task) {
            // (A task may be noted under two names, one inside the other: the thread's busy time is its `RunTask`s.)
            if (s.name !== 'RunTask') continue;
            const t = threads.get(s.thread) ?? { busy: 0, longest: 0 };
            t.busy += ms;
            t.longest = Math.max(t.longest, s.to - s.from);
            threads.set(s.thread, t);
          } else if (!WRAPPERS.has(s.name)) {
            const key = `${s.name}\n${s.thread}`;
            const n = byName.get(key) ?? { ms: 0, count: 0 };
            n.ms += ms;
            n.count++;
            byName.set(key, n);
          }
        }
        return {
          threads: [...threads.entries()].map(([thread, t]) => ({ thread, busyMs: r1(t.busy), longestTaskMs: r1(t.longest) })).sort((a, b) => b.busyMs - a.busyMs).slice(0, 4),
          events: [...byName.entries()].map(([key, n]) => ({ name: key.split('\n')[0]!, thread: key.split('\n')[1]!, ms: r1(n.ms), count: n.count })).sort((a, b) => b.ms - a.ms).slice(0, 14),
        };
      };
      // THE DISPLAY: every interval of 50 ms or more between two animation frames of the page, from its first.
      const stood: { atMs: number; ms: number; began: string; mainThreadBusyMs: number; gpuProcess: ReturnType<typeof gpuSide> }[] = [];
      for (let i = 1; i < got.ticks.length; i++) {
        const at = got.ticks[i - 1]!;
        const ms = got.ticks[i]! - at;
        if (ms >= 50) stood.push({ atMs: Math.round(at), ms: Math.round(ms), began: windowOf(at), mainThreadBusyMs: ran(at, at + ms).busyMs, gpuProcess: gpuSide(at, at + ms) });
      }

      const report = {
        label: LABEL,
        page: spec.address,
        machine,
        idleAtMs: Math.round(idleAt),
        clocksJoinedBy: mark ? 'the mark' : 'the navigation start',
        profileSamples: samples.length,
        tasksFrom: runTasks.length > 0 ? "the trace's RunTask" : "the page's longtask entries",
        starts: starts
          .filter((s) => spec.features.includes(s.id))
          .map((s) => {
            const made = got.made.filter((m) => m.at >= s.from && m.at < s.to);
            const sync = made.filter((m) => m.kind === 'createRenderPipeline' || m.kind === 'createComputePipeline');
            const inside = tasks.filter((t) => t.at >= s.from && t.at < s.to);
            return {
              feature: s.id,
              fromMs: Math.round(s.from),
              seconds: Math.round(s.to - s.from) / 1000,
              tasksOf50ms: inside.map((t) => Math.round(t.ms)),
              shaderModules: made.filter((m) => m.kind === 'createShaderModule').length,
              pipelinesSync: sync.length,
              pipelinesSyncLabels: sync.map((m) => m.label),
              msInsideTheSyncCalls: r1(sync.reduce((a, m) => a + m.ms, 0)),
              pipelinesAsync: made.filter((m) => m.kind === 'createRenderPipelineAsync' || m.kind === 'createComputePipelineAsync').length,
              mainThread: ran(s.from, s.to),
            };
          }),
        afterTheStarts: (() => {
          const from = starts.length > 0 ? Math.max(...starts.map((s) => s.to)) : 0;
          const made = got.made.filter((m) => m.at >= from);
          const sync = made.filter((m) => m.kind === 'createRenderPipeline' || m.kind === 'createComputePipeline');
          return { pipelinesSync: sync.length, pipelinesSyncLabels: sync.map((m) => m.label), msInsideTheSyncCalls: r1(sync.reduce((a, m) => a + m.ms, 0)), pipelinesAsync: made.filter((m) => m.kind === 'createRenderPipelineAsync' || m.kind === 'createComputePipelineAsync').length, tasksOf50ms: tasks.filter((t) => t.at >= from).map((t) => Math.round(t.ms)) };
        })(),
        everyTaskOf50ms: longTasks,
        thePagesOwnLongTasks: got.tasks.map((t) => ({ atMs: Math.round(t.at), ms: Math.round(t.ms), began: windowOf(t.at) })),
        theDisplayStood: stood,
        gpuProcessSlicesInTheTrace: gpuSlices.length,
        // The GPU process from each start's beginning to one second after its end (a start that asked for pipelines
        // has returned by the time they are compiled).
        gpuProcessAroundTheStarts: starts.filter((s) => spec.features.includes(s.id)).map((s) => ({ feature: s.id, ...gpuSide(s.from, s.to + 1000) })),
      };
      fs.mkdirSync(path.join(ROOT, 'out', 'cold-start'), { recursive: true });
      fs.writeFileSync(path.join(ROOT, 'out', 'cold-start', `featureStarts-${name}-${LABEL}.json`), JSON.stringify(report, null, 1));
      for (const s of report.starts) {
        console.log(`[cold-start] ${LABEL}: the start of ${s.feature} on the ${name} lab: ${s.seconds} s; tasks of 50 ms or more: ${JSON.stringify(s.tasksOf50ms)}; shader modules ${s.shaderModules}; pipelines ${s.pipelinesSync} synchronous (${s.msInsideTheSyncCalls} ms inside the calls) / ${s.pipelinesAsync} asynchronous; the main thread busy ${s.mainThread.busyMs} ms`);
        console.log(`[cold-start] ${LABEL}: ${s.feature}, the main thread by place: ${JSON.stringify(s.mainThread.byPlace)}`);
        console.log(`[cold-start] ${LABEL}: ${s.feature}, the functions of the program by their time with what they called: ${JSON.stringify(s.mainThread.functions)}`);
        console.log(`[cold-start] ${LABEL}: ${s.feature}, by self time: ${JSON.stringify(s.mainThread.self)}`);
      }
      console.log(`[cold-start] ${LABEL}: ${name} lab, after the starts until idle (idle at ${report.idleAtMs} ms): ${JSON.stringify(report.afterTheStarts)}`);
      console.log(`[cold-start] ${LABEL}: ${name} lab, every task of 50 ms or more (${report.tasksFrom}): ${JSON.stringify(longTasks)}`);
      console.log(`[cold-start] ${LABEL}: ${name} lab, THE DISPLAY STOOD (intervals of 50 ms or more between two animation frames; ${got.ticks.length} frames; ${gpuSlices.length} slices of the GPU process in the trace): ${JSON.stringify(stood)}`);
      console.log(`[cold-start] ${LABEL}: ${name} lab, the GPU process from each start to one second after it: ${JSON.stringify(report.gpuProcessAroundTheStarts)}`);
      console.log(`[cold-start] ${LABEL}: ${name} lab, the machine beside it: ${machine}`);
    });
  });
}
