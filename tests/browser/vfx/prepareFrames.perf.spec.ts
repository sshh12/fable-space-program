/**
 * Request app-integration-28, the effects' section: `vfx.prepare` is 3.8 ms of the slowest frame on the pad
 * before launch, and the effects' hooks are 1.3 to 1.5 ms at p99 in prelaunch, the vertical climb and the pitch
 * programme. WHAT THOSE FRAMES DO, measured on the app's own page with the mission's own pilot, without the
 * menu: the URL flight of `lunar-direct` from the pad through the ignition and the vertical climb, and ten
 * seconds into the pitch programme.
 *
 * Recorded frame by frame (the app's `startCpuTrace`): the main-thread time of the effects' hooks and of the
 * whole frame, and the feature's own counters. From Chrome's trace of the same seconds: every garbage
 * collection of the page's main thread, laid over the frames by time, and V8's samples - where the main thread
 * was while it was inside the effects (every sample whose stack holds a function of src/render/vfx).
 * Printed and written to out/starts-round/vfxPrepare-<label>.json:
 *   - per phase: frames, the effects' median, p99 and maximum, the frames above 2 ms and how many of those had
 *     a collection in them;
 *   - the slowest frames of the effects: the phase, the frame's total, the collection in it;
 *   - inside the effects by phase: the sampled milliseconds a frame, the functions by their own time and the
 *     functions of the package by their time with what they called;
 *   - the collections and the megabytes a second the page allocates, and who allocates inside the effects.
 * Nothing is asserted about time (a measurement; the machine's load is printed).
 *
 *   VFX_PREPARE_LABEL=<label> node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/vfx/prepareFrames.perf.spec.ts --project=perf
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDiscreteGpu, expect, openPage, test, withGpuLock } from '../harness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LABEL = process.env.VFX_PREPARE_LABEL ?? 'run';
test.setTimeout(20 * 60_000);
test.use({ viewport: { width: 2560, height: 1440 } });

interface Frame {
  frame: number;
  /** performance.now() of the page when the frame's animation callback ran. */
  at: number;
  phase: string | null;
  particles: number;
  plumes: number;
}
interface ProfileNode {
  id: number;
  parent?: number;
  callFrame: { functionName: string; url?: string; lineNumber?: number };
}
interface TraceEvent {
  name: string;
  ph: string;
  ts: number;
  dur?: number;
  pid: number;
  tid: number;
  id?: string;
  args?: { usedHeapSizeBefore?: number; usedHeapSizeAfter?: number; data?: { startTime?: number; cpuProfile?: { nodes?: ProfileNode[]; samples?: number[] }; timeDeltas?: number[] } };
}

const q = (xs: readonly number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? Number.NaN : s[Math.min(s.length - 1, Math.floor(s.length * p))]!;
};
const r2 = (x: number): number => Math.round(x * 100) / 100;
const fileOf = (url: string | undefined): string => (url ? url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '') : '');
const isVfx = (url: string | undefined): boolean => url !== undefined && /\/src\/render\/vfx\//.test(url);

test("the effects' hooks frame by frame from the pad into the pitch programme: what runs in them, and the page's garbage collections", async ({ page }) => {
  await withGpuLock(async () => {
    const load = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'dev', 'heavy.mjs'), '--status'], { encoding: 'utf8', timeout: 30_000 });
    const machine = `${load.stdout ?? ''}`.trim().replace(/\s+/g, ' ');
    await openPage(page, '/?scenario=lunar-direct&governor=off&mute=1&capturepill=0', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    // On the pad with every feature that draws the craft, the pad and the effects whole; then half a minute at
    // most for the rest (the terrain under the pad), and the flight starts whatever is still busy (printed).
    const settled = (): Promise<{ busy: string[]; idle: boolean }> => page.evaluate(() => ({ busy: window.__app?.busyFeatures() ?? [], idle: window.__test!.isIdle() }));
    await expect.poll(async () => !(await settled()).busy.some((id) => id === 'vfx' || id === 'vehicle' || id === 'site' || id === 'cockpit'), { timeout: 300_000, intervals: [1000], message: 'on the pad, with the effects, the craft and the pad whole' }).toBe(true);
    for (let i = 0; i < 30 && !(await settled()).idle; i++) await page.waitForTimeout(1000);
    const atStart = await settled();
    console.log(`[vfx] ${LABEL}: the page at the pilot's start: ${JSON.stringify(atStart)}`);
    await page.evaluate(() => window.__test!.waitFrames(120));

    const browser = page.context().browser()!;
    await browser.startTracing(page, { categories: ['v8', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-v8.gc', 'disabled-by-default-v8.cpu_profiler'] });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await page.evaluate(() => {
      const w = window as unknown as { __vpFrames: Frame[]; __vpStop: boolean; __vpSync: number };
      w.__vpFrames = [];
      w.__vpStop = false;
      const tick = (): void => {
        if (w.__vpStop) return;
        const c = window.__test!.perf()!.counters;
        w.__vpFrames.push({ frame: window.__app!.frames(), at: performance.now(), phase: window.__test!.pilot!.phase(), particles: c['vfx.particles'] ?? 0, plumes: c['vfx.plumes'] ?? 0 });
        requestAnimationFrame(tick);
      };
      performance.mark('vp-sync');
      w.__vpSync = performance.now();
      window.__app!.startCpuTrace(8000);
      window.__test!.pilot!.start();
      requestAnimationFrame(tick);
    });
    // Through the vertical climb and ten seconds into what follows it.
    await page.waitForFunction(
      () => {
        const p = window.__test!.pilot!;
        return p.done() || p.failure() !== null || (p.phase() !== null && !['prelaunch', 'ignition', 'vertical', 'countdown', 'liftoff'].includes(p.phase()!));
      },
      undefined,
      { timeout: 300_000, polling: 250 },
    );
    await page.evaluate(() => window.__test!.waitFrames(600));
    const got = await page.evaluate(() => {
      const w = window as unknown as { __vpFrames: Frame[]; __vpStop: boolean; __vpSync: number };
      w.__vpStop = true;
      return { frames: w.__vpFrames, trace: window.__app!.takeCpuTrace(), sync: w.__vpSync, failure: window.__test!.pilot!.failure(), errors: window.__test!.errors.slice() };
    });
    const sampled = (await cdp.send('HeapProfiler.stopSampling')).profile;
    const events = (JSON.parse((await browser.stopTracing()).toString('utf8')) as { traceEvents: TraceEvent[] }).traceEvents;
    expect(got.errors, 'the page has no error').toEqual([]);
    expect(got.trace, 'the app recorded its frames').not.toBeNull();
    const trace = got.trace!;
    const mark = events.find((e) => e.name === 'vp-sync');
    expect(mark, 'the trace holds the synchronising mark').toBeDefined();
    const toPage = (ts: number): number => got.sync + (ts - mark!.ts) / 1000;

    // ---- the frames: the app's numbers with this spec's note of the same frame, and the collections in each
    const collections = events
      .filter((e) => (e.name === 'MinorGC' || e.name === 'MajorGC') && e.ph === 'X' && toPage(e.ts) >= got.sync)
      .map((e) => ({ kind: e.name, at: toPage(e.ts), ms: (e.dur ?? 0) / 1000, before: e.args?.usedHeapSizeBefore ?? 0, after: e.args?.usedHeapSizeAfter ?? 0 }))
      .sort((a, b) => a.at - b.at);
    const byFrame = new Map(got.frames.map((f) => [f.frame, f]));
    const vfx = trace.features['vfx'] ?? new Array<number>(trace.total.length).fill(0);
    const rows = trace.total.map((total, i) => {
      const frame = trace.firstFrame + i;
      const note = byFrame.get(frame) ?? byFrame.get(frame + 1) ?? null;
      const next = byFrame.get(frame + 1) ?? byFrame.get(frame + 2) ?? null;
      const gcs = note ? collections.filter((c) => c.at >= note.at && c.at < (next ? next.at : note.at + 17)) : [];
      return { frame, total, vfx: vfx[i]!, phase: note?.phase ?? '(none)', at: note?.at ?? Number.NaN, particles: note?.particles ?? -1, plumes: note?.plumes ?? -1, gcMs: gcs.reduce((s, c) => s + c.ms, 0), gc: gcs.map((c) => c.kind).join('+') };
    });
    const phases = [...new Set(rows.map((r) => r.phase))];
    const perPhase = phases.map((ph) => {
      const rs = rows.filter((r) => r.phase === ph);
      const v = rs.map((r) => r.vfx);
      const clean = rs.filter((r) => r.gcMs === 0).map((r) => r.vfx);
      return { phase: ph, frames: rs.length, vfxMedian: r2(q(v, 0.5)), vfxP99: r2(q(v, 0.99)), vfxMax: r2(Math.max(...v)), p99WithoutTheFramesOfACollection: r2(q(clean, 0.99)), above2ms: v.filter((x) => x > 2).length, above2msWithACollection: rs.filter((r) => r.vfx > 2 && r.gcMs > 0).length, framesWithACollection: rs.filter((r) => r.gcMs > 0).length };
    });
    const slow = [...rows]
      .sort((a, b) => b.vfx - a.vfx)
      .slice(0, 14)
      .map((r) => ({ frame: r.frame, phase: r.phase, vfx: r2(r.vfx), total: r2(r.total), gcMs: r2(r.gcMs), gc: r.gc, particles: r.particles, plumes: r.plumes }));

    // ---- inside the effects: V8's samples of the main thread whose stack holds a function of the package
    const profiles = new Map<string, { t: number; nodes: Map<number, ProfileNode>; samples: { at: number; node: number }[] }>();
    for (const e of events) {
      if (e.pid !== mark!.pid || e.id === undefined) continue;
      if (e.name === 'Profile') profiles.set(e.id, { t: e.args?.data?.startTime ?? e.ts, nodes: new Map(), samples: [] });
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
    const profile = [...profiles.values()].sort((a, b) => b.samples.length - a.samples.length)[0];
    const samples = profile?.samples ?? [];
    const nodes = profile?.nodes ?? new Map<number, ProfileNode>();
    const phaseAt = (at: number): string => {
      let phase = '(none)';
      for (const f of got.frames) {
        if (f.at > at) break;
        phase = f.phase ?? '(none)';
      }
      return phase;
    };
    const inside = new Map<string, { ms: number; self: Map<string, number>; inclusive: Map<string, number> }>();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i]!;
      if (s.at < got.sync) continue;
      const ms = Math.min(5, Math.max(0, (samples[i + 1]?.at ?? s.at) - s.at));
      const node = nodes.get(s.node);
      if (!node) continue;
      const stack: ProfileNode[] = [];
      for (let n: ProfileNode | undefined = node; n; n = n.parent === undefined ? undefined : nodes.get(n.parent)) stack.push(n);
      if (!stack.some((n) => isVfx(n.callFrame.url))) continue;
      const ph = phaseAt(s.at);
      const rec = inside.get(ph) ?? { ms: 0, self: new Map<string, number>(), inclusive: new Map<string, number>() };
      inside.set(ph, rec);
      rec.ms += ms;
      const selfKey = `${node.callFrame.functionName || '(anonymous)'} ${fileOf(node.callFrame.url) || '(the engine)'}${node.callFrame.url ? `:${(node.callFrame.lineNumber ?? 0) + 1}` : ''}`;
      rec.self.set(selfKey, (rec.self.get(selfKey) ?? 0) + ms);
      const seen = new Set<string>();
      for (const n of stack) {
        if (!isVfx(n.callFrame.url) || !n.callFrame.functionName) continue;
        const key = `${n.callFrame.functionName} ${fileOf(n.callFrame.url)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        rec.inclusive.set(key, (rec.inclusive.get(key) ?? 0) + ms);
      }
    }
    const top = (m: Map<string, number>, n: number, frames: number): { fn: string; msAFrame: number }[] =>
      [...m.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([fn, ms]) => ({ fn, msAFrame: Math.round((1000 * ms) / Math.max(frames, 1)) / 1000 }));
    const insideByPhase = [...inside.entries()].map(([phase, rec]) => {
      const frames = rows.filter((r) => r.phase === phase).length;
      return { phase, frames, sampledMsAFrame: Math.round((1000 * rec.ms) / Math.max(frames, 1)) / 1000, byOwnTime: top(rec.self, 14, frames), ofThePackageWithWhatTheyCalled: top(rec.inclusive, 18, frames) };
    });

    // ---- who allocates inside the effects (sampled allocations, the collected objects included)
    interface HeapNode {
      callFrame: { functionName: string; url: string; lineNumber: number };
      selfSize: number;
      children: HeapNode[];
    }
    const allocBy = new Map<string, number>();
    let allocAll = 0;
    let allocVfx = 0;
    const walk = (n: HeapNode, under: boolean): void => {
      const here = under || isVfx(n.callFrame.url);
      allocAll += n.selfSize;
      if (here && n.selfSize > 0) {
        allocVfx += n.selfSize;
        const fn = `${n.callFrame.functionName || '(anonymous)'} ${fileOf(n.callFrame.url) || '(the engine)'}:${n.callFrame.lineNumber + 1}`;
        allocBy.set(fn, (allocBy.get(fn) ?? 0) + n.selfSize);
      }
      for (const c of n.children) walk(c, here);
    };
    walk(sampled.head as unknown as HeapNode, false);
    const span = (got.frames.at(-1)!.at - got.sync) / 1000;
    let allocated = 0;
    for (let i = 1; i < collections.length; i++) allocated += Math.max(0, collections[i]!.before - collections[i - 1]!.after);
    const gc = {
      seconds: r2(span),
      minor: collections.filter((c) => c.kind === 'MinorGC').length,
      major: collections.filter((c) => c.kind === 'MajorGC').length,
      msMedian: r2(q(collections.map((c) => c.ms), 0.5)),
      msMax: r2(Math.max(0, ...collections.map((c) => c.ms))),
      allocatedMBPerSecond: r2(allocated / 1e6 / Math.max(span, 1e-3)),
      sampledShareOfTheEffects: allocAll > 0 ? Math.round((1000 * allocVfx) / allocAll) / 10 : 0,
      theEffectsByFunction: [...allocBy.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 16)
        .map(([fn, bytes]) => ({ fn, kBASecond: Math.round(bytes / 1e3 / Math.max(span, 1e-3)) })),
    };

    const report = { label: LABEL, page: "/?scenario=lunar-direct (the app, the URL flight, the mission's pilot; 2560 x 1440)", machine, pilotFailure: got.failure, profileSamples: samples.length, perPhase, slowestFramesOfTheEffects: slow, insideTheEffects: insideByPhase, collections: gc };
    fs.mkdirSync(path.join(ROOT, 'out', 'starts-round'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'out', 'starts-round', `vfxPrepare-${LABEL}.json`), JSON.stringify({ ...report, rows }, null, 1));
    console.log(`[vfx] ${LABEL}: the effects' hooks, per phase: ${JSON.stringify(perPhase)}`);
    console.log(`[vfx] ${LABEL}: the effects' slowest frames: ${JSON.stringify(slow)}`);
    for (const p of insideByPhase) console.log(`[vfx] ${LABEL}: inside the effects in ${p.phase} (${p.frames} frames, ${p.sampledMsAFrame} ms a frame sampled): by own time ${JSON.stringify(p.byOwnTime)}; of the package with what they called ${JSON.stringify(p.ofThePackageWithWhatTheyCalled)}`);
    console.log(`[vfx] ${LABEL}: the page's collections and who allocates inside the effects: ${JSON.stringify(gc)}`);
    console.log(`[vfx] ${LABEL}: the machine beside it: ${machine}`);
  });
});
