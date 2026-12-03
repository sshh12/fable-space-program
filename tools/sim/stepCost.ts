/**
 * WHAT THE SIMULATION COSTS A FRAME OF THE APP, PHASE BY PHASE (request app-integration-28, "The session and the
 * simulation"; ARCHITECTURE 17: the main thread's frame is 6 ms at p99 for everything; 29.2: a real-time island
 * step p99 6 ms of the 8.33 ms tick).
 *
 * The mission is flown the way the app's frame does it (src/app/game.ts, the stage `sim`): once a frame
 * `session.advance(1/60, onControlTick)` with the scripted pilot acting in the control ticks, then
 * `session.snapshot()`, on the real baked terrain. Every frame's wall time is taken apart into
 *   - the STEPS (`LocalSession.step`, one call each: the island's step and what the session does around it),
 *   - the PILOT (the control tick: `peek()`, the pilot's update, `setControls`),
 *   - the REST of `advance` (the pacer's `refresh`: the plan's patches and the warp ladder; a rails advance),
 *   - the SNAPSHOT (`snapshot()`),
 * and printed per phase of the pilot: the frames, the steps a frame, a step's cost (median, p99, the largest) and
 * the frame's `sim` stage (median, p99, the largest), then the largest single frames with what happened in them
 * (the events the frame's snapshot drained).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/stepCost.ts [--scenario lunar-direct]
 *        [--until-phase name] [--until-milestone id] [--json out.json]
 *        [--profile] [--top n] [--buckets a,b,c] [--tree depth] [--tree-share 0.01] [--root fn@file] [--phases a,b,c]
 *        [--alloc] [--frames n,n,...] [--parts] [--digest] [--rehearse]
 *
 * --profile: the V8 sampling profiler (node:inspector, 100 us) runs over the flight and is cut at every change
 * of phase; per phase the time is given by BUCKET (each sample goes to the innermost function on its stack that
 * is a bucket: the aerodynamics, the thermal model, the ground contact, the loads, the pair pass, the island's
 * control-tick work, the session's own share, the snapshot, the pilot ...), by function (self time) and, with
 * --tree, as the call tree to that depth (--root: the tree under one function, every call of it merged;
 * --phases: only these phases are printed). The profiler slows the flight by a few per cent: the table of costs
 * is to be read from a run without it.
 *
 * --alloc: THE GARBAGE. The sampling heap profiler in place of the time profiler: the bytes each function
 * allocates, per phase, in the same three forms. What a frame allocates is what the collector takes back inside
 * some later frame (a scavenge of the young generation, and from what survives two of them a collection of the
 * old one: `npx tsx --trace-gc tools/sim/stepCost.ts` shows each with its pause).
 *
 * --frames 2628,102127: THE SINGLE FRAMES. The flight is the same flight every time (the loop awaits the terrain
 * before every frame), so a frame of the list of the largest is the same frame in the next run: these frames
 * alone are profiled (20 us) and printed with their call trees. Add --until-phase to stop after the last one.
 *
 * Times are this machine's with whatever else runs on it (PACKAGE_RULES 16); the counts are not. The flight is
 * the browser loop's (tests/mission/browser-loop.test.ts flies the same loop): its hash is printed.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import inspector from 'node:inspector';
import path from 'node:path';
import type { SimEvent, SimSnapshot } from '@/core/contracts/sim';
import { terrainRefusalText } from '@/core/contracts/terrain';
import { awaitSessionTerrain, createMissionPilot } from '@/pilot';
import { rehearse } from '@/session';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { createRealTerrain, loadLibrary, openSession, repoRoot } from './realWorld';

const FRAME_SECONDS = 1 / 60;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string): boolean => process.argv.includes(`--${name}`);

/**
 * The buckets of the profile, innermost first wins: `function@file` (the file's base name without extension), or
 * a bare function name. A sample belongs to the nearest function on its stack that is named here.
 */
const DEFAULT_BUCKETS = [
  // the vessel's step
  'evalAero@aero',
  'refreshAeroCoefficients@aero',
  'stepThermal@thermal',
  'evalContact@contact',
  'contactBroadphase@contact',
  'checkLoads@failure',
  'substepForces@integrator',
  'substepIntegrate@integrator',
  'stepVessel@integrator',
  'stepVesselReduced@reduced',
  // the island's step
  'envAt@island',
  'pairGroups@island',
  'stepGroup@island',
  'stepShadows@island',
  'terrainWork@island',
  'upkeep@island',
  'postStep@island',
  'preStep@island',
  'dockingHead@docking',
  'advanceTo@island',
  'step@island',
  // the universe's host and the session
  'step@host',
  'advanceTo@host',
  'ensurePatches@local',
  'refreshWarp@local',
  'afterAdvance@local',
  'upkeep@local',
  'step@local',
  'advanceRailsToTick@local',
  'snapshot@presenter',
  'peek@presenter',
  'snapshot@local',
  'peek@local',
  'update@core',
  'advance@pacing',
  '(garbage collector)',
  '(program)',
  '(idle)',
];

interface ProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number };
  children?: number[];
}
interface Profile {
  nodes: ProfileNode[];
  samples?: number[];
  timeDeltas?: number[];
}

const keyOf = (n: ProfileNode): string => {
  const name = n.callFrame.functionName || '(anonymous)';
  const url = n.callFrame.url;
  if (url === '') return name;
  const base = url.slice(url.lastIndexOf('/') + 1).replace(/\.[a-z]+$/, '');
  return `${name}@${base}`;
};

/** The call tree of a phase, merged over its profiles: a function under its callers, with the time of its own samples. */
interface TreeNode {
  key: string;
  self: number;
  children: Map<string, TreeNode>;
}

interface PhaseProfile {
  total: number;
  byBucket: Map<string, number>;
  self: Map<string, number>;
  tree: TreeNode;
}

const newTree = (key: string): TreeNode => ({ key, self: 0, children: new Map() });

const inclusive = (t: TreeNode): number => {
  let sum = t.self;
  for (const c of t.children.values()) sum += inclusive(c);
  return sum;
};

/** Every subtree of `t` whose root is the function `key`, merged into one tree (the outermost occurrence on each stack). */
function merged(t: TreeNode, key: string): TreeNode {
  const out = newTree(key);
  const add = (into: TreeNode, from: TreeNode): void => {
    into.self += from.self;
    for (const c of from.children.values()) {
      let k = into.children.get(c.key);
      if (!k) {
        k = newTree(c.key);
        into.children.set(c.key, k);
      }
      add(k, c);
    }
  };
  const walk = (n: TreeNode): void => {
    if (n.key === key) add(out, n);
    else for (const c of n.children.values()) walk(c);
  };
  walk(t);
  return out;
}

/** The profiler's own work (the profile handed over at a change of phase) is no part of the flight. */
const PROFILER = 'post@node:inspector';

function printTree(t: TreeNode, total: number, steps: number, depth: number, maxDepth: number, minShare: number): void {
  const kids = [...t.children.values()].map((c) => ({ c, t: inclusive(c) })).sort((a, b) => b.t - a.t);
  for (const k of kids) {
    if (k.t / total < minShare) continue;
    console.log(`   ${((100 * k.t) / total).toFixed(1).padStart(5)} % ${(steps > 0 ? k.t / steps : 0).toFixed(1).padStart(7)} ${UNIT} ${'  '.repeat(depth)}${k.c.key}${k.c.self / total >= 0.002 ? `  (self ${((100 * k.c.self) / total).toFixed(1)} %)` : ''}`);
    if (depth + 1 < maxDepth) printTree(k.c, total, steps, depth + 1, maxDepth, minShare);
  }
}

interface AllocNode {
  callFrame: { functionName: string; url: string; lineNumber: number };
  selfSize: number;
  children: AllocNode[];
}

/** Add an allocation profile (the sampling heap profiler's tree: bytes allocated by each function under its callers) to a phase's sums. */
function addAlloc(into: PhaseProfile, head: AllocNode, buckets: ReadonlySet<string>): void {
  const walk = (n: AllocNode, at: TreeNode, bucket: string): void => {
    const key = keyOf({ id: 0, callFrame: n.callFrame });
    if (key === PROFILER) return;
    let t = at.children.get(key);
    if (!t) {
      t = newTree(key);
      at.children.set(key, t);
    }
    const b = buckets.has(key) ? key : buckets.has(n.callFrame.functionName) ? n.callFrame.functionName : bucket;
    if (n.selfSize > 0) {
      t.self += n.selfSize;
      into.total += n.selfSize;
      into.byBucket.set(b, (into.byBucket.get(b) ?? 0) + n.selfSize);
      into.self.set(key, (into.self.get(key) ?? 0) + n.selfSize);
    }
    for (const c of n.children) walk(c, t, b);
  };
  for (const c of head.children) walk(c, into.tree, '(other)');
}

/** Add a profile's samples to a phase's sums: microseconds by bucket (nearest named ancestor), by function (self), and in the call tree. */
function addProfile(into: PhaseProfile, profile: Profile, buckets: ReadonlySet<string>): void {
  const parent = new Map<number, number>();
  const node = new Map<number, ProfileNode>();
  for (const n of profile.nodes) {
    node.set(n.id, n);
    for (const c of n.children ?? []) parent.set(c, n.id);
  }
  const treeOf = new Map<number, TreeNode | null>();
  const treeFor = (id: number): TreeNode | null => {
    const known = treeOf.get(id);
    if (known !== undefined) return known;
    const key = keyOf(node.get(id)!);
    const p = parent.get(id);
    let t: TreeNode | null;
    if (key === PROFILER) t = null;
    else if (p === undefined) t = into.tree;
    else {
      const up = treeFor(p);
      if (up === null) t = null;
      else {
        t = up.children.get(key) ?? null;
        if (t === null) {
          t = newTree(key);
          up.children.set(key, t);
        }
      }
    }
    treeOf.set(id, t);
    return t;
  };
  const bucketOf = new Map<number, string>();
  const find = (id: number): string => {
    const known = bucketOf.get(id);
    if (known !== undefined) return known;
    const n = node.get(id)!;
    const key = keyOf(n);
    const name = n.callFrame.functionName;
    let b: string;
    if (buckets.has(key)) b = key;
    else if (buckets.has(name)) b = name;
    else {
      const p = parent.get(id);
      b = p === undefined ? '(other)' : find(p);
    }
    bucketOf.set(id, b);
    return b;
  };
  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  for (let i = 0; i < samples.length; i++) {
    const dt = deltas[i] ?? 0;
    const id = samples[i]!;
    const at = treeFor(id);
    // (Not the flight's: the profiler's own hand-over, and the turns of the event loop in which the terrain's files are read.)
    if (at === null || keyOf(node.get(id)!) === '(idle)') continue;
    at.self += dt;
    const b = find(id);
    into.total += dt;
    into.byBucket.set(b, (into.byBucket.get(b) ?? 0) + dt);
    const k = keyOf(node.get(id)!);
    into.self.set(k, (into.self.get(k) ?? 0) + dt);
  }
}

class Profiler {
  private readonly session = new inspector.Session();
  private running = false;
  constructor(intervalUs: number) {
    this.session.connect();
    this.session.post('Profiler.enable');
    this.session.post('Profiler.setSamplingInterval', { interval: intervalUs });
  }
  start(): void {
    this.session.post('Profiler.start');
    this.running = true;
  }
  /** The profile since `start` (the inspector answers a same-thread session synchronously). */
  stop(): Profile | null {
    if (!this.running) return null;
    let out: Profile | null = null;
    this.session.post('Profiler.stop', (err, res) => {
      if (!err) out = res.profile as unknown as Profile;
    });
    this.running = false;
    return out;
  }
}

/** The sampling heap profiler: every allocation counts, also what a collection has freed since (one sample per 8 kB allocated). */
class AllocProfiler {
  private readonly session = new inspector.Session();
  private running = false;
  constructor() {
    this.session.connect();
    this.session.post('HeapProfiler.enable');
  }
  start(): void {
    this.session.post('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    this.running = true;
  }
  stop(): AllocNode | null {
    if (!this.running) return null;
    let out: AllocNode | null = null;
    this.session.post('HeapProfiler.stopSampling', (err, res) => {
      if (!err) out = res.profile.head as unknown as AllocNode;
    });
    this.running = false;
    return out;
  }
}

interface FrameRow {
  phase: string;
  frame: number;
  tick: number;
  steps: number;
  /** ms */
  advance: number;
  stepMs: number;
  pilotMs: number;
  snapshot: number;
  largestStep: number;
  events: string[];
  warp: number;
}

const pct = (xs: readonly number[], p: number): number => (xs.length === 0 ? NaN : xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!);
/** (Not `Math.max(...xs)`: a phase has hundreds of thousands of calls.) */
const maxOf = (xs: readonly number[]): number => {
  let m = 0;
  for (const x of xs) if (x > m) m = x;
  return m;
};

const scenario = arg('scenario') ?? 'lunar-direct';
const untilPhase = arg('until-phase');
const untilMilestone = arg('until-milestone');
const top = Number(arg('top') ?? 14);
const treeDepth = Number(arg('tree') ?? 0);
const treeShare = Number(arg('tree-share') ?? 0.01);
const treeRoot = arg('root');
const onlyPhases = arg('phases')?.split(',') ?? null;
const buckets = new Set(arg('buckets')?.split(',') ?? DEFAULT_BUCKETS);
/** --frames: the frames (numbered from 1, as the list of the largest frames names them) profiled one by one at 20 us. */
const frameSet = new Set((arg('frames')?.split(',') ?? []).map(Number));
const profiler = flag('profile') && frameSet.size === 0 ? new Profiler(100) : null;
/** --alloc: the bytes allocated, in place of the time (the same buckets, functions and tree). */
const allocator = flag('alloc') && profiler === null && frameSet.size === 0 ? new AllocProfiler() : null;
const UNIT = allocator !== null ? ' B/step' : 'us/step';
const frameProfiler = frameSet.size > 0 ? new Profiler(20) : null;
const frameProfiles: { frame: number; profile: PhaseProfile }[] = [];

const defs = await loadLibrary();
const terrain = await createRealTerrain(defs);

/**
 * --rehearse: THE SINGLE FRAMES OF A STAGING ARE MOSTLY THE FIRST RUN OF THEIR CODE (the same ascent flown a second
 * time in one process: the ignition's frame 12.0 ms cold and 1.5 to 2.0 ms warm, the first separation 3.1 and
 * 1.0 to 1.3, the fairing's jettison 8.2 and 2.9 to 3.2). With this switch a SECOND session of the scenario, on
 * the same terrain authority, is opened first and thrown away: its first stage is fired at once with the levers
 * open, and it is flown in frames until its clamps have let go and two seconds more - the split, the new
 * vessels' structure and colliders, their clearance, the host's row, the plan's first prediction, the snapshot
 * with a second vessel have all run once. What it costs is printed; the flight measured after it is the same
 * flight (its hash and frames say so), and its ignition is a warm one.
 */
if (flag('rehearse') || flag('spawn')) {
  // THE SESSION'S OWN REHEARSAL, slice by slice (`rehearse` of src/session: what the app calls). `--presses n`: how
  // many stage presses it rehearses (1: the ignition and the clamps' release).
  // `--sliced [vertices]`: AS A PAGE REHEARSES - the scratch craft launched by the session's own sliced launch (a
  // universe without a craft, `launchSliceVertices`, the scenario's own vehicle on its own pad): no slice of the
  // rehearsal is larger than a slice of a launch. Without it the scenario's craft is launched in one task.
  // `--spawn`: THE PAGE'S OWN LAUNCH IN ITS SLICES, timed the same way (with `--rehearse --sliced`: after the
  // rehearsal; alone: the first launch of the process), so that a slice of the rehearsal stands beside a slice of
  // the real spawn.
  const sliced = flag('sliced') || arg('sliced') !== undefined || flag('spawn');
  const vertices = Number(arg('sliced') ?? 1024) || 1024;
  const sc = defs.scenarios[scenario]!;
  const universeId = arg('universe') ?? 'local-universe';
  const request = (name: string) => ({ vehicleId: sc.vehicle, site: sc.site, pad: sc.pad!, slot: { kind: 'live' as const }, name, mission: scenario });
  const turn = (): Promise<void> => new Promise<void>((done) => setImmediate(done));
  /** Times, with the three largest by their place (the first is 1). */
  const table = (name: string, all: readonly number[]): string => {
    const xs = all.slice().sort((a, b) => a - b);
    if (xs.length === 0) return `${name}: none`;
    const sum = xs.reduce((a, b) => a + b, 0);
    const largest = all.map((ms, i) => ({ ms, i })).sort((a, b) => b.ms - a.ms).slice(0, 3);
    return `${name}: ${xs.length} slice(s), ${sum.toFixed(1)} ms in all, median ${xs[Math.floor(xs.length / 2)]!.toFixed(2)} ms, p99 ${xs[Math.floor(xs.length * 0.99)]!.toFixed(2)}, the three largest ${largest.map((x) => `${x.ms.toFixed(1)} ms (slice ${x.i + 1})`).join(', ')}`;
  };
  // (As a page stands when it rehearses: its own session, a universe without a craft, is made and ready already -
  // the scratch session is not the first session of the process - and the vehicle's analysis is the caller's to hand over.)
  const facts = sliced ? analyzeVehicle(defs, defs.vehicles[sc.vehicle]!, { rules: defs.rules!['local']!, launchBodyId: defs.sites[sc.site]!.bodyId }) : null;
  const m0 = performance.now();
  const page = sliced ? openSession(defs, universeId, { terrain, launchSliceVertices: vertices, vehicleFacts: () => facts }) : null;
  const made = performance.now() - m0;
  if (page !== null) {
    const r0 = performance.now();
    await page.ready;
    console.log(`THE PAGE'S OWN SESSION (a universe without a craft; the first session of the process): made in ${made.toFixed(1)} ms, ready ${(performance.now() - r0).toFixed(1)} ms later`);
  }
  if (flag('rehearse')) {
    const rehearsal = sliced
      ? rehearse(defs, universeId, { terrain, launchSliceVertices: vertices, vehicleFacts: () => facts, launch: request('The rehearsal'), presses: Number(arg('presses') ?? 1) })
      : rehearse(defs, scenario, { terrain, presses: Number(arg('presses') ?? 1) });
    /** Every slice's wall time by the phase it was asked in (a launch's slice runs when the turn ends: the turn is ended here, inside the slice's time). A slice that answered "not yet" did nothing: counted, its time is the wait's. */
    const byPhase = new Map<string, number[]>();
    let waited = 0;
    const t0 = performance.now();
    for (let over = false; !over; ) {
      const phase = rehearsal.phase;
      const waits = rehearsal.waits;
      const s0 = performance.now();
      over = await rehearsal.slice();
      await turn();
      const ms = performance.now() - s0;
      if (rehearsal.waits !== waits) {
        waited += ms;
        continue;
      }
      const list = byPhase.get(phase) ?? [];
      list.push(ms);
      byPhase.set(phase, list);
    }
    const total = performance.now() - t0;
    console.log(
      `THE REHEARSAL (the session's, in slices${sliced ? `; its craft launched in slices of ${vertices} vertices` : '; its craft launched in one task of the session'}): ${rehearsal.slices} slices of work in ${(total - waited).toFixed(1)} ms, and ${rehearsal.waits} that answered "not yet" (${waited.toFixed(1)} ms of waiting for the session or its ground, nothing done); ${rehearsal.launchSlices} of the slices let a slice of the launch go on; ${rehearsal.frames} frames, ${rehearsal.presses.length} press(es) (${rehearsal.presses.map((p) => (p.ok ? `ok at frame ${p.frame}` : `refused: ${p.reason ?? ''}`)).join('; ')}); it has seen: ${rehearsal.warmed.join(', ')}; thrown away\n  ${['making', 'opening', 'launching', 'flying'].map((phase) => table(phase, byPhase.get(phase) ?? [])).join('\n  ')}`,
    );
  }
  if (page !== null && flag('spawn')) {
    // THE REAL SPAWN: the page's own launch, a frame a slice (`advance`, a snapshot, the turn ended), the ground awaited outside the timed slice.
    let seat: { ok: boolean } | null = null;
    void page.universe!.spawn(request('The flight')).then((a) => (seat = a));
    const slices: number[] = [];
    let waited = 0;
    for (let k = 0; seat === null && k < 100_000; k++) {
      const w0 = performance.now();
      const refused = await awaitSessionTerrain(page);
      if (refused !== null) throw new Error(`stepCost --spawn: ${terrainRefusalText(refused)}`);
      waited += performance.now() - w0;
      const s0 = performance.now();
      page.advance(FRAME_SECONDS);
      page.snapshot();
      await turn();
      slices.push(performance.now() - s0);
    }
    const f0 = performance.now();
    page.advance(FRAME_SECONDS);
    page.snapshot();
    console.log(`THE REAL SPAWN (the page's own launch in slices of ${vertices} vertices${flag('rehearse') ? ', AFTER THE REHEARSAL' : ', THE FIRST LAUNCH OF THE PROCESS'}): ${JSON.stringify(seat)}; ${waited.toFixed(1)} ms waiting for the ground outside the slices; the first frame after the seat ${(performance.now() - f0).toFixed(1)} ms\n  ${table('its frames while the launch is pending', slices)}`);
  }
  page?.dispose();
}

const sim = openSession(defs, scenario, { terrain });
const pilot = createMissionPilot(defs, sim.scenario, {});
await sim.ready;

// Every step of the session is timed where the pacer calls it: on the session object itself.
const stepTimes: number[] = [];
const innerStep = sim.step.bind(sim);
sim.step = (): void => {
  const t0 = performance.now();
  innerStep();
  stepTimes.push(performance.now() - t0);
};

/**
 * --parts: THE NAMED PARTS OF A FRAME, TIMED CALL BY CALL (the sampling profiler resolves half a millisecond on
 * this machine: it says where a phase's time is, not what one slow frame was made of). The methods below are
 * wrapped where they stand (on the session's objects and on the island's prototype) and every call's wall time
 * is kept: per phase the calls, their sum, the mean, the p99 and the largest. The parts nest (the island's step
 * holds its terrain work and its upkeep; the session's step holds the host's): each is inclusive.
 */
const partTimes = new Map<string, number[]>();
const partsOf = new Map<string, Map<string, number[]>>();
function wrapPart(target: unknown, method: string, name: string): void {
  if (target === null || target === undefined) return;
  const obj = target as Record<string, unknown>;
  const inner = obj[method];
  if (typeof inner !== 'function') throw new Error(`stepCost --parts: ${name} is no method`);
  let into = partTimes.get(name);
  if (!into) {
    into = [];
    partTimes.set(name, into);
  }
  const sink = into;
  obj[method] = function (this: unknown, ...args: unknown[]): unknown {
    const t0 = performance.now();
    try {
      return (inner as (...a: unknown[]) => unknown).apply(this, args);
    } finally {
      sink.push(performance.now() - t0);
    }
  };
}
if (flag('parts')) {
  const s = sim as unknown as Record<string, unknown>;
  const host = s['universeHost'] as { islands: Map<string, { island: object }> };
  const island = [...host.islands.values()][0]?.island;
  const islandProto = island ? (Object.getPrototypeOf(island) as object) : null;
  const sessionProto = Object.getPrototypeOf(sim) as object;
  wrapPart(host, 'step', 'host.step');
  wrapPart(Object.getPrototypeOf(host), 'upkeep', 'host.upkeep');
  wrapPart(islandProto, 'step', 'island.step');
  wrapPart(islandProto, 'terrainWork', 'island.terrainWork');
  wrapPart(islandProto, 'upkeep', 'island.upkeep');
  wrapPart(islandProto, 'pairGroups', 'island.pairGroups');
  wrapPart(islandProto, 'stepMember', 'island.stepMember');
  wrapPart(islandProto, 'stepGroup', 'island.stepGroup');
  wrapPart(islandProto, 'advanceTo', 'island.advanceTo');
  wrapPart(s['seat'], 'beforeStep', 'seat.beforeStep');
  wrapPart(s['seat'], 'hintImpact', 'seat.hintImpact');
  wrapPart(s['seat'], 'afterAdvance', 'seat.afterAdvance');
  wrapPart(s['plan'], 'ensurePatches', 'plan.ensurePatches');
  wrapPart(sessionProto, 'afterAdvance', 'session.afterAdvance');
  wrapPart(sessionProto, 'refreshWarp', 'session.refreshWarp');
  wrapPart(sessionProto, 'advanceRailsToTick', 'session.advanceRailsToTick');
  wrapPart(s['terrain'], 'prewarmCollision', 'terrain.prewarmCollision');
  wrapPart(s['policy'], 'request', 'policy.request');
  wrapPart(s['view'], 'build', 'view.build');
}

/**
 * --digest: WHAT THE SESSION SHOWS, TO THE BIT. One SHA-256 over every snapshot of the flight in order (each
 * frame's, and each one the pilot is handed at a control tick), as JSON (every finite number in its shortest
 * exact form). Two builds whose flights print the same digest showed the pilot and the frame the same numbers
 * at every instant; the state hash beside it says the same of the state. (The costs of such a run mean nothing.)
 */
const digest = flag('digest') || flag('digest-less-pending') ? createHash('sha256') : null;
/**
 * --digest-less-pending: the same digest with `terrain.pending` left out (stated as false): the one field of a
 * snapshot that says whether a terrain request is in flight, for comparing two builds that ask the terrain
 * authority for its prefetches at different moments (a hint is no part of what is flown or shown).
 */
const lessPending = flag('digest-less-pending');
let digested = 0;
/**
 * --digest-keys: one digest per block of the snapshot (`bodies`, `vessels`, `readouts`, `terrain` ...), to say
 * WHICH block two builds differ in; --trace-key terrain --trace-out file: every change of that block's JSON
 * with the number of the snapshot it changed at, one line each (two builds' files are compared line by line).
 */
const keyDigests = flag('digest-keys') ? new Map<string, ReturnType<typeof createHash>>() : null;
const traceKey = arg('trace-key');
const traceOut = arg('trace-out');
const traceLines: string[] = [];
let traceLast = '';
const take = (s: SimSnapshot): void => {
  if (digest === null) return;
  const shown = lessPending ? { ...s, terrain: { ...s.terrain, pending: false } } : s;
  digest.update(JSON.stringify(shown));
  if (keyDigests !== null) {
    for (const [k, v] of Object.entries(shown)) {
      let h = keyDigests.get(k);
      if (!h) {
        h = createHash('sha256');
        keyDigests.set(k, h);
      }
      h.update(JSON.stringify(v) ?? 'undefined');
    }
  }
  if (traceKey !== undefined) {
    const now = JSON.stringify((shown as unknown as Record<string, unknown>)[traceKey]) ?? 'undefined';
    if (now !== traceLast) {
      traceLines.push(`${digested} ${now}`);
      traceLast = now;
    }
  }
  digested++;
};

let prevUt = sim.peek().simUt;
let stop = false;
let pilotMs = 0;
const onControlTick = (): void => {
  if (stop) return;
  const t0 = performance.now();
  const s = sim.peek();
  take(s);
  sim.setControls(pilot.update(s, sim.commands, s.simUt - prevUt));
  prevUt = s.simUt;
  if (pilot.done || pilot.failure !== null || s.mission.failed || s.cheatCounter > 0) stop = true;
  if (untilPhase !== undefined && pilot.phase === untilPhase) stop = true;
  if (untilMilestone !== undefined && s.milestones.some((m) => m.id === untilMilestone)) stop = true;
  pilotMs += performance.now() - t0;
};

const rows: FrameRow[] = [];
const stepsOf = new Map<string, number[]>();
const profiles = new Map<string, PhaseProfile>();
const order: string[] = [];
let phase = pilot.phase;
const closeProfile = (of: string): void => {
  const p = profiler?.stop() ?? null;
  const a = allocator?.stop() ?? null;
  if (!p && !a) return;
  let into = profiles.get(of);
  if (!into) {
    into = { total: 0, byBucket: new Map(), self: new Map(), tree: newTree('(root)') };
    profiles.set(of, into);
  }
  if (p) addProfile(into, p, buckets);
  if (a) addAlloc(into, a, buckets);
};
profiler?.start();
allocator?.start();
let frames = 0;
const wall0 = performance.now();
while (!stop) {
  const refused = await awaitSessionTerrain(sim);
  if (refused !== null) throw new Error(`stepCost: the session holds its clock for ground that cannot be loaded, after ${frames} frames: ${terrainRefusalText(refused)}`);
  stepTimes.length = 0;
  pilotMs = 0;
  const single = frameProfiler !== null && frameSet.has(frames + 1);
  if (single) frameProfiler.start();
  const t0 = performance.now();
  sim.advance(FRAME_SECONDS, onControlTick);
  const t1 = performance.now();
  const snap: SimSnapshot = sim.snapshot();
  const t2 = performance.now();
  take(snap);
  if (single) {
    const p = frameProfiler.stop();
    const into: PhaseProfile = { total: 0, byBucket: new Map(), self: new Map(), tree: newTree('(root)') };
    if (p) addProfile(into, p, buckets);
    frameProfiles.push({ frame: frames + 1, profile: into });
  }
  frames++;
  // The frame belongs to the phase the pilot was in when it began (a change of phase is made inside a frame).
  if (!order.includes(phase)) order.push(phase);
  let all = stepsOf.get(phase);
  if (!all) {
    all = [];
    stepsOf.set(phase, all);
  }
  let largest = 0;
  let sum = 0;
  for (const t of stepTimes) {
    all.push(t);
    sum += t;
    if (t > largest) largest = t;
  }
  if (partTimes.size > 0) {
    let of = partsOf.get(phase);
    if (!of) {
      of = new Map();
      partsOf.set(phase, of);
    }
    for (const [name, times] of partTimes) {
      if (times.length === 0) continue;
      let list = of.get(name);
      if (!list) {
        list = [];
        of.set(name, list);
      }
      for (const t of times) list.push(t);
      times.length = 0;
    }
  }
  rows.push({
    phase,
    frame: frames,
    tick: Math.round(snap.simUt * 120),
    steps: stepTimes.length,
    advance: t1 - t0,
    stepMs: sum,
    pilotMs,
    snapshot: t2 - t1,
    largestStep: largest,
    events: snap.events.map((e: SimEvent) => e.type),
    warp: snap.warp.factor,
  });
  if (pilot.phase !== phase) {
    closeProfile(phase);
    phase = pilot.phase;
    profiler?.start();
    allocator?.start();
  }
}
closeProfile(phase);
const wall = (performance.now() - wall0) / 1000;

const f2 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : '-');
const us = (x: number): string => (Number.isFinite(x) ? (x * 1000).toFixed(0) : '-');
console.log(`${pilot.done ? 'done' : `stopped (${pilot.failure ?? (untilPhase !== undefined || untilMilestone !== undefined ? 'until' : 'the mission failed')})`}: ${frames} frames, ${sim.stats().steps} steps, ${wall.toFixed(1)} s of wall clock; state hash ${sim.stateHash()}`);
console.log(`milestones: ${sim.peek().milestones.map((m) => m.id).join(' ')}`);
if (digest !== null) console.log(`THE DIGEST of ${digested} snapshots (every frame's and every control tick's${lessPending ? '; terrain.pending left out' : ''}): ${digest.digest('hex')}; terrain requests ${sim.stats().terrainRequests}`);
if (keyDigests !== null) for (const [k, h] of keyDigests) console.log(`   ${k.padEnd(18)} ${h.digest('hex').slice(0, 24)}`);
if (traceKey !== undefined && traceOut !== undefined) {
  const out = path.resolve(repoRoot, traceOut);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, traceLines.join('\n') + '\n');
  console.log(`${traceLines.length} changes of the block "${traceKey}" written to ${traceOut}`);
}
console.log('\nPER PHASE (a step: microseconds; the frame`s sim stage = advance + snapshot: milliseconds; "frames" with at least one step or a rails advance)');
console.log('(sim = the stage as the browser mission has it, with the scripted pilot`s control ticks; player = the same frame without them: the steps, the rest of advance and the snapshot)');
console.log(`${'phase'.padEnd(22)} ${'frames'.padStart(7)} ${'steps'.padStart(7)} ${'st/fr'.padStart(5)} | ${'step p50'.padStart(8)} ${'mean'.padStart(6)} ${'p99'.padStart(6)} ${'max'.padStart(7)} | ${'pilot p50'.padStart(9)} ${'max'.padStart(6)} | ${'snap p50'.padStart(8)} ${'p99'.padStart(6)} ${'max'.padStart(6)} | ${'sim p50'.padStart(7)} ${'p99'.padStart(6)} ${'max'.padStart(6)} ${'>6ms'.padStart(5)} | ${'player p50'.padStart(10)} ${'p99'.padStart(6)} ${'max'.padStart(6)}`);
const table: Record<string, unknown>[] = [];
const mean = (xs: readonly number[]): number => (xs.length === 0 ? NaN : xs.reduce((n, x) => n + x, 0) / xs.length);
for (const ph of order) {
  const fr = rows.filter((r) => r.phase === ph);
  const st = stepsOf.get(ph) ?? [];
  const simMs = fr.map((r) => r.advance + r.snapshot);
  const player = fr.map((r) => r.advance - r.pilotMs + r.snapshot);
  const snap = fr.map((r) => r.snapshot);
  const pil = fr.filter((r) => r.pilotMs > 0).map((r) => r.pilotMs);
  const perFrame = fr.length > 0 ? st.length / fr.length : 0;
  const over = simMs.filter((x) => x > 6).length;
  const row = {
    phase: ph,
    frames: fr.length,
    steps: st.length,
    stepsPerFrame: perFrame,
    stepUs: { p50: pct(st, 0.5) * 1000, mean: mean(st) * 1000, p99: pct(st, 0.99) * 1000, max: maxOf(st) * 1000 },
    pilotUs: { p50: pct(pil, 0.5) * 1000, max: maxOf(pil) * 1000 },
    snapshotUs: { p50: pct(snap, 0.5) * 1000, p99: pct(snap, 0.99) * 1000, max: maxOf(snap) * 1000 },
    simMs: { p50: pct(simMs, 0.5), p99: pct(simMs, 0.99), max: maxOf(simMs) },
    playerMs: { p50: pct(player, 0.5), p99: pct(player, 0.99), max: maxOf(player) },
    framesOver6ms: over,
  };
  table.push(row);
  console.log(
    `${ph.padEnd(22)} ${String(fr.length).padStart(7)} ${String(st.length).padStart(7)} ${perFrame.toFixed(1).padStart(5)} | ${us(pct(st, 0.5)).padStart(8)} ${us(mean(st)).padStart(6)} ${us(pct(st, 0.99)).padStart(6)} ${us(maxOf(st)).padStart(7)} | ${us(pct(pil, 0.5)).padStart(9)} ${us(maxOf(pil)).padStart(6)} | ${us(pct(snap, 0.5)).padStart(8)} ${us(pct(snap, 0.99)).padStart(6)} ${us(maxOf(snap)).padStart(6)} | ${f2(pct(simMs, 0.5)).padStart(7)} ${f2(pct(simMs, 0.99)).padStart(6)} ${f2(maxOf(simMs)).padStart(6)} ${String(over).padStart(5)} | ${f2(pct(player, 0.5)).padStart(10)} ${f2(pct(player, 0.99)).padStart(6)} ${f2(maxOf(player)).padStart(6)}`,
  );
}

if (partsOf.size > 0) {
  console.log('\nTHE PARTS, PER PHASE (each inclusive: calls, the sum in ms and as a share of the phase`s sim stage, a call`s mean, p99 and largest in microseconds)');
  for (const ph of order) {
    if (onlyPhases !== null && !onlyPhases.includes(ph)) continue;
    const of = partsOf.get(ph);
    if (!of) continue;
    const stage = rows.filter((r) => r.phase === ph).reduce((n, r) => n + r.advance + r.snapshot, 0);
    console.log(`\n${ph}: the sim stage ${stage.toFixed(0)} ms over ${rows.filter((r) => r.phase === ph).length} frames`);
    const list = [...of.entries()].map(([name, t]) => ({ name, t, sum: t.reduce((n, x) => n + x, 0) })).sort((a, b) => b.sum - a.sum);
    for (const p of list) {
      console.log(`   ${p.name.padEnd(28)} ${String(p.t.length).padStart(7)} calls ${p.sum.toFixed(1).padStart(8)} ms ${((100 * p.sum) / stage).toFixed(1).padStart(5)} %  mean ${us(p.sum / p.t.length).padStart(6)}  p99 ${us(pct(p.t, 0.99)).padStart(6)}  max ${us(maxOf(p.t)).padStart(6)}`);
    }
  }
}

console.log(`\nTHE ${top} LARGEST FRAMES (ms): the frame's sim stage = the steps + the pilot + the rest of advance + the snapshot`);
const largest = rows
  .slice()
  .sort((a, b) => b.advance + b.snapshot - (a.advance + a.snapshot))
  .slice(0, top);
for (const r of largest) {
  const rest = r.advance - r.stepMs - r.pilotMs;
  console.log(
    `${r.phase.padEnd(22)} frame ${String(r.frame).padStart(7)} tick ${String(r.tick).padStart(9)} warp ${String(r.warp).padStart(6)}: ${f2(r.advance + r.snapshot).padStart(6)} = ${String(r.steps).padStart(2)} steps ${f2(r.stepMs)} (largest ${f2(r.largestStep)}) + pilot ${f2(r.pilotMs)} + rest ${f2(rest)} + snapshot ${f2(r.snapshot)}; events: ${[...new Set(r.events)].join(' ') || '-'}`,
  );
}

if (profiler || allocator) {
  console.log(
    allocator
      ? '\nTHE ALLOCATIONS, PER PHASE: the bytes allocated (every sampled allocation, also what was collected since), by bucket (the nearest named function on the stack) and by function (its own)'
      : '\nTHE PROFILE, PER PHASE: where the samples are, by bucket (the nearest named function on the stack) and by function (self time)',
  );
  // The whole flight first: every phase's profile in one.
  const WHOLE = 'THE WHOLE FLIGHT';
  const whole: PhaseProfile = { total: 0, byBucket: new Map(), self: new Map(), tree: newTree('(root)') };
  const addTree = (into: TreeNode, from: TreeNode): void => {
    into.self += from.self;
    for (const c of from.children.values()) {
      let k = into.children.get(c.key);
      if (!k) {
        k = newTree(c.key);
        into.children.set(c.key, k);
      }
      addTree(k, c);
    }
  };
  for (const p of profiles.values()) {
    whole.total += p.total;
    for (const [k, v] of p.byBucket) whole.byBucket.set(k, (whole.byBucket.get(k) ?? 0) + v);
    for (const [k, v] of p.self) whole.self.set(k, (whole.self.get(k) ?? 0) + v);
    addTree(whole.tree, p.tree);
  }
  profiles.set(WHOLE, whole);
  for (const ph of [WHOLE, ...order]) {
    const p = profiles.get(ph);
    if (!p || p.total === 0 || (onlyPhases !== null && ph !== WHOLE && !onlyPhases.includes(ph))) continue;
    const fr = ph === WHOLE ? rows : rows.filter((r) => r.phase === ph);
    const steps = ph === WHOLE ? sim.stats().steps : (stepsOf.get(ph) ?? []).length;
    console.log(allocator ? `\n${ph}: ${(p.total / 1e6).toFixed(1)} MB allocated over ${fr.length} frames (${(p.total / 1000 / Math.max(1, fr.length)).toFixed(1)} kB a frame), ${steps} steps` : `\n${ph}: ${(p.total / 1000).toFixed(0)} ms sampled over ${fr.length} frames, ${steps} steps`);
    const b = [...p.byBucket.entries()].sort((x, y) => y[1] - x[1]);
    for (const [name, t] of b) {
      if (t / p.total < 0.004) continue;
      console.log(`   ${((100 * t) / p.total).toFixed(1).padStart(5)} %  ${(steps > 0 ? t / steps : 0).toFixed(1).padStart(7)} ${UNIT}  ${name}`);
    }
    const s = [...p.self.entries()].sort((x, y) => y[1] - x[1]).slice(0, top);
    console.log(allocator ? '   its own allocations:' : '   self time:');
    for (const [name, t] of s) console.log(`   ${((100 * t) / p.total).toFixed(1).padStart(5)} %  ${(steps > 0 ? t / steps : 0).toFixed(1).padStart(7)} ${UNIT}  ${name}`);
    if (treeDepth > 0) {
      const from = treeRoot !== undefined ? merged(p.tree, treeRoot) : p.tree;
      console.log(`   the call tree${treeRoot !== undefined ? ` under ${treeRoot} (${((100 * inclusive(from)) / p.total).toFixed(1)} % of the phase, ${(steps > 0 ? inclusive(from) / steps : 0).toFixed(1)} ${UNIT.trim()})` : ''} (inclusive, shares of the phase; ${treeDepth} levels, branches of at least ${(100 * treeShare).toFixed(1)} %):`);
      printTree(from, p.total, steps, 0, treeDepth, treeShare);
    }
  }
}

for (const fp of frameProfiles) {
  const r = rows[fp.frame - 1]!;
  const p = fp.profile;
  console.log(`\nFRAME ${fp.frame} (${r.phase}, tick ${r.tick}, warp ${r.warp}): ${f2(r.advance + r.snapshot)} ms = ${r.steps} steps ${f2(r.stepMs)} (largest ${f2(r.largestStep)}) + pilot ${f2(r.pilotMs)} + snapshot ${f2(r.snapshot)}; ${(p.total / 1000).toFixed(2)} ms sampled; events: ${[...new Set(r.events)].join(' ') || '-'}`);
  const s = [...p.self.entries()].sort((x, y) => y[1] - x[1]).slice(0, top);
  console.log('   self time (ms):');
  for (const [name, t] of s) console.log(`   ${((100 * t) / p.total).toFixed(1).padStart(5)} %  ${(t / 1000).toFixed(2).padStart(6)}  ${name}`);
  console.log(`   the call tree (inclusive, ms; branches of at least ${(100 * treeShare).toFixed(1)} %):`);
  const print = (t: TreeNode, depth: number): void => {
    const kids = [...t.children.values()].map((c) => ({ c, t: inclusive(c) })).sort((a, b) => b.t - a.t);
    for (const k of kids) {
      if (k.t / p.total < treeShare) continue;
      console.log(`   ${(k.t / 1000).toFixed(2).padStart(6)} ${'  '.repeat(depth)}${k.c.key}${k.c.self / p.total >= 0.01 ? `  (self ${(k.c.self / 1000).toFixed(2)})` : ''}`);
      if (depth + 1 < Math.max(treeDepth, 12)) print(k.c, depth + 1);
    }
  };
  print(p.tree, 0);
}

const json = arg('json');
if (json !== undefined) {
  const out = path.resolve(repoRoot, json);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(
    out,
    JSON.stringify(
      {
        scenario,
        frames,
        steps: sim.stats().steps,
        wallSeconds: wall,
        hash: sim.stateHash(),
        phases: table,
        largest,
        profile: [...profiles.entries()].map(([ph, p]) => ({ phase: ph, totalUs: p.total, byBucket: Object.fromEntries(p.byBucket), self: Object.fromEntries([...p.self.entries()].sort((x, y) => y[1] - x[1]).slice(0, 60)) })),
      },
      null,
      1,
    ),
  );
}
