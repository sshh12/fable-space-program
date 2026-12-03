/**
 * Request app-integration-28, the vehicle's section: `vehicle.prepare` is 1.5 ms at p99 and 9.4 ms in single
 * frames of the first seconds off the pad. WHAT THOSE FRAMES DO, measured on the app's own page with the
 * mission's own pilot, without the menu and only as far as the request's phase: the URL flight of
 * `lunar-direct` from the pad through ignition and the vertical climb into the pitch programme.
 *
 * Recorded, frame by frame (the app's `startCpuTrace`): the main-thread time of the vehicle feature's hooks,
 * of the site's, the terrain's, the simulation's stage and the whole frame; the vessels and the vehicle's
 * instance count. And from Chrome's own trace of the same seconds: every garbage collection of the page's
 * main thread with its duration, laid over the frames by time. Printed and written to
 * out/cold-start/vehiclePrepare.json:
 *   - per phase: frames, the vehicle's median, p99 and maximum, the frames above 3 ms;
 *   - for each of the slowest frames of the vehicle: what else was slow in it, whether a collection ran in it
 *     and for how long, whether the set of vessels or the instance count changed in it;
 *   - the collections: how many, how long, how many megabytes a second the page allocates in the climb.
 * Nothing is asserted about time (a measurement; the machine's load is printed).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/vehiclePrepare.perf.spec.ts --project=perf
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDiscreteGpu, expect, openPage, test, withGpuLock } from '../harness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
test.setTimeout(20 * 60_000);
test.use({ viewport: { width: 2560, height: 1440 } });

interface Frame {
  frame: number;
  /** performance.now() of the page when the frame's animation callback ran. */
  at: number;
  phase: string | null;
  vessels: number;
  instances: number;
}

interface TraceEvent {
  name: string;
  cat?: string;
  ph: string;
  ts: number;
  dur?: number;
  args?: { usedHeapSizeBefore?: number; usedHeapSizeAfter?: number; data?: { message?: string } };
}

const q = (xs: readonly number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? Number.NaN : s[Math.min(s.length - 1, Math.floor(s.length * p))]!;
};
const r2 = (x: number): number => Math.round(x * 100) / 100;

test('the vehicle feature frame by frame from the pad into the pitch programme, with the page\'s garbage collections', async ({ page }) => {
  await withGpuLock(async () => {
    const load = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'dev', 'heavy.mjs'), '--status'], { encoding: 'utf8', timeout: 30_000 });
    const machine = `${load.stdout ?? ''}`.trim().replace(/\s+/g, ' ');
    await openPage(page, '/?scenario=lunar-direct&governor=off&mute=1&capturepill=0', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    // On the pad (the page is ready: its loading screen has gone) with the craft and the pad whole: the
    // vehicle's, the site's and the cockpit's features idle. NOT `window.__app.inFlight()`: that is the page's
    // leave guard (src/shell/leaveOutcome.ts `shouldGuardUnload`), false on a pad until a stage has fired - the
    // spec waited for it three times on 2026-12-03, ten and five minutes each, before the flight it was about
    // to start itself. What is still busy at the pilot's start is printed with the report.
    const settled = (): Promise<{ inFlight: boolean; busy: string[]; idle: boolean }> =>
      page.evaluate(() => ({ inFlight: window.__app !== undefined && window.__app.inFlight(), busy: window.__app?.busyFeatures() ?? [], idle: window.__test!.isIdle() }));
    await expect
      .poll(async () => !(await settled()).busy.some((id) => id === 'vehicle' || id === 'site' || id === 'cockpit'), { timeout: 300_000, intervals: [1000], message: 'on the pad, with the craft, the pad and the cabin whole' })
      .toBe(true);
    // Half a minute more for the rest (the terrain under the pad); then the flight starts whatever is still busy.
    for (let i = 0; i < 30 && !(await settled()).idle; i++) await page.waitForTimeout(1000);
    const atStart = await settled();
    console.log(`[cold-start] vehicle.prepare, the page at the pilot's start: ${JSON.stringify(atStart)}`);
    await page.evaluate(() => window.__test!.waitFrames(120));

    const browser = page.context().browser()!;
    await browser.startTracing(page, { categories: ['v8', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-v8.gc'] });
    // Who makes the garbage: V8's sampling of allocations (one sample about every 32 kB allocated), the
    // objects a collection has freed included.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32768, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    // The frames' clock: an animation callback of the page's own, beside the app's, notes each frame.
    await page.evaluate(() => {
      const w = window as unknown as { __csFrames: { frame: number; at: number; phase: string | null; vessels: number; instances: number }[]; __csStop: boolean };
      w.__csFrames = [];
      w.__csStop = false;
      const tick = (): void => {
        if (w.__csStop) return;
        const s = window.__test!.state();
        w.__csFrames.push({ frame: window.__app!.frames(), at: performance.now(), phase: window.__test!.pilot!.phase(), vessels: s ? s.vessels.length : -1, instances: window.__test!.perf()!.counters['vehicle.instances'] ?? 0 });
        requestAnimationFrame(tick);
      };
      performance.mark('cs-sync');
      (w as unknown as { __csSync: number }).__csSync = performance.now();
      window.__app!.startCpuTrace(4000);
      window.__test!.pilot!.start();
      requestAnimationFrame(tick);
    });
    // Through the vertical climb and two seconds into what follows it.
    await page.waitForFunction(
      () => {
        const p = window.__test!.pilot!;
        return p.done() || p.failure() !== null || (p.phase() !== null && !['prelaunch', 'ignition', 'vertical', 'countdown', 'liftoff'].includes(p.phase()!));
      },
      undefined,
      { timeout: 300_000, polling: 250 },
    );
    await page.evaluate(() => window.__test!.waitFrames(120));
    const got = await page.evaluate(() => {
      const w = window as unknown as { __csFrames: Frame[]; __csStop: boolean; __csSync: number };
      w.__csStop = true;
      const trace = window.__app!.takeCpuTrace();
      return { frames: w.__csFrames, trace, sync: w.__csSync, slowest: window.__app!.cpuSlowest().slice(0, 6), failure: window.__test!.pilot!.failure(), errors: window.__test!.errors.slice() };
    });
    const sampled = (await cdp.send('HeapProfiler.stopSampling')).profile;
    const events = (JSON.parse((await browser.stopTracing()).toString('utf8')) as { traceEvents: TraceEvent[] }).traceEvents;
    // Bytes allocated per place of the program: by directory of the source, and the dearest functions.
    const byPlace = new Map<string, number>();
    const byFunction = new Map<string, number>();
    interface Node {
      callFrame: { functionName: string; url: string; lineNumber: number };
      selfSize: number;
      children: Node[];
    }
    const placeOf = (url: string): string => {
      const m = /\/(src\/[a-z-]+\/[a-z-]+|src\/[a-z-]+|node_modules\/[^/]+)/.exec(url);
      return m ? m[1]! : url === '' ? '(the engine)' : url.replace(/^https?:\/\/[^/]+/, '').slice(0, 40);
    };
    const walk = (n: Node): void => {
      if (n.selfSize > 0) {
        const place = placeOf(n.callFrame.url);
        byPlace.set(place, (byPlace.get(place) ?? 0) + n.selfSize);
        const fn = `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '')}:${n.callFrame.lineNumber + 1}`;
        byFunction.set(fn, (byFunction.get(fn) ?? 0) + n.selfSize);
      }
      for (const c of n.children) walk(c);
    };
    walk(sampled.head as unknown as Node);
    const sampledTotal = [...byPlace.values()].reduce((a, b) => a + b, 0);
    const top = (m: Map<string, number>, n: number): { where: string; mb: number; share: number }[] =>
      [...m.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([where, bytes]) => ({ where, mb: Math.round(bytes / 1e4) / 100, share: Math.round((1000 * bytes) / Math.max(sampledTotal, 1)) / 10 }));
    const allocations = { sampledMB: Math.round(sampledTotal / 1e4) / 100, byPlace: top(byPlace, 14), byFunction: top(byFunction, 24) };
    expect(got.errors, 'the page has no error').toEqual([]);
    expect(got.trace, 'the app recorded its frames').not.toBeNull();
    const trace = got.trace!;

    // The page's clock against the trace's: the mark made when the recording began.
    const mark = events.find((e) => e.name === 'cs-sync');
    expect(mark, 'the trace holds the synchronising mark').toBeDefined();
    const toPage = (ts: number): number => got.sync + (ts - mark!.ts) / 1000;
    const collections = events
      .filter((e) => (e.name === 'MinorGC' || e.name === 'MajorGC') && e.ph === 'X' && toPage(e.ts) >= got.sync)
      .map((e) => ({ kind: e.name, at: toPage(e.ts), ms: (e.dur ?? 0) / 1000, before: e.args?.usedHeapSizeBefore ?? 0, after: e.args?.usedHeapSizeAfter ?? 0 }))
      .sort((a, b) => a.at - b.at);

    // One row a traced frame: the app's numbers with this spec's note of the same frame.
    const byFrame = new Map(got.frames.map((f) => [f.frame, f]));
    const column = (id: string): number[] => trace.features[id] ?? new Array<number>(trace.total.length).fill(0);
    const rows = trace.total.map((total, i) => {
      const frame = trace.firstFrame + i;
      const note = byFrame.get(frame) ?? byFrame.get(frame + 1) ?? null;
      const next = byFrame.get(frame + 1) ?? byFrame.get(frame + 2) ?? null;
      // A collection belongs to the frame whose animation callback began last before it.
      const gcs = note ? collections.filter((c) => c.at >= note.at && c.at < (next ? next.at : note.at + 17)) : [];
      return { frame, total, vehicle: column('vehicle')[i]!, site: column('site')[i]!, terrain: column('terrain')[i]!, sim: trace.sim[i]!, phase: note?.phase ?? null, vessels: note?.vessels ?? -1, instances: note?.instances ?? -1, gcMs: gcs.reduce((s, c) => s + c.ms, 0), gcKinds: gcs.map((c) => c.kind).join('+'), note: trace.notes[i] ?? '' };
    });
    const phases = [...new Set(rows.map((r) => r.phase ?? '(none)'))];
    const perPhase = phases.map((ph) => {
      const rs = rows.filter((r) => (r.phase ?? '(none)') === ph);
      const v = rs.map((r) => r.vehicle);
      return { phase: ph, frames: rs.length, vehicleMedian: r2(q(v, 0.5)), vehicleP99: r2(q(v, 0.99)), vehicleMax: r2(Math.max(...v)), above3ms: v.filter((x) => x > 3).length, above3msWithACollection: rs.filter((r) => r.vehicle > 3 && r.gcMs > 0).length, frameMax: r2(Math.max(...rs.map((r) => r.total))) };
    });
    const slow = [...rows]
      .sort((a, b) => b.vehicle - a.vehicle)
      .slice(0, 12)
      .map((r) => {
        const prev = rows.find((x) => x.frame === r.frame - 1);
        return { frame: r.frame, phase: r.phase, vehicle: r2(r.vehicle), site: r2(r.site), terrain: r2(r.terrain), sim: r2(r.sim), total: r2(r.total), gcMs: r2(r.gcMs), gc: r.gcKinds, vessels: r.vessels, vesselsBefore: prev?.vessels ?? -1, instances: r.instances, instancesBefore: prev?.instances ?? -1, note: r.note };
      });
    const span = (got.frames.at(-1)!.at - got.sync) / 1000;
    let allocated = 0;
    for (let i = 1; i < collections.length; i++) allocated += Math.max(0, collections[i]!.before - collections[i - 1]!.after);
    const gc = {
      seconds: r2(span),
      minor: collections.filter((c) => c.kind === 'MinorGC').length,
      major: collections.filter((c) => c.kind === 'MajorGC').length,
      msMedian: r2(q(collections.map((c) => c.ms), 0.5)),
      msMax: r2(Math.max(0, ...collections.map((c) => c.ms))),
      msTotal: r2(collections.reduce((s, c) => s + c.ms, 0)),
      allocatedMBPerSecond: r2(allocated / 1e6 / Math.max(span, 1e-3)),
    };
    const report = { page: '/?scenario=lunar-direct (the app, the URL flight, the mission\'s pilot; 2560 x 1440)', machine, pilotFailure: got.failure, perPhase, slowestFramesOfTheVehicle: slow, collections: gc, allocations, theAppsSlowestFrames: got.slowest.map((f) => ({ frame: f.frame, total: r2(f.total), vehiclePrepare: r2(f.hooks['vehicle.prepare'] ?? 0), terrainPrepare: r2(f.hooks['terrain.prepare'] ?? 0), sim: r2(f.stages.sim), note: f.note })) };
    fs.mkdirSync(path.join(ROOT, 'out', 'cold-start'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'out', 'cold-start', 'vehiclePrepare.json'), JSON.stringify({ ...report, rows }, null, 1));
    console.log(`[cold-start] vehicle.prepare, per phase: ${JSON.stringify(perPhase)}`);
    console.log(`[cold-start] vehicle.prepare, its slowest frames: ${JSON.stringify(slow)}`);
    console.log(`[cold-start] vehicle.prepare, the page's collections: ${JSON.stringify(gc)}`);
    console.log(`[cold-start] vehicle.prepare, who allocates (sampled): ${JSON.stringify(allocations)}`);
    console.log(`[cold-start] vehicle.prepare, the app's slowest frames: ${JSON.stringify(report.theAppsSlowestFrames)}`);
    console.log(`[cold-start] vehicle.prepare, the machine beside it: ${machine}`);
  });
});
