/**
 * WHAT A BODY'S LOAD ASKS OF THE EVENT LOOP (request app-integration-33), headless:
 *
 *   npx tsx tools/terrain-core/intake-probe.ts [--bodies=earth,moon] [--arrival=once|task] [--slice=none|page|<bytes>] [--hooks=off] [--field-at-first-question]
 *   npx tsx tools/terrain-core/intake-probe.ts --creation        (what slices would cost the creation of a provider in Node)
 *
 * A provider over the real tiles (data/tiles) made with `preload: []`, then `loadBody` per body, one after the
 * other (as src/app/homeHeights.ts asks), over a tile source that holds every tile file in memory and ANSWERS AT
 * ONCE (`--arrival=once`: every ask is answered in the turn it was made in, the worst burst) or one answer per
 * task (`--arrival=task`: as a reader's messages arrive on a page). `--slice=none` (the default) is a provider
 * that was given NO TURN: every answer taken up where it arrives, as the server and the headless flights have
 * it. `--slice=page` gives it a turn (this tool's own: an immediate) and the page's slice, `INTAKE_SLICE_BYTES`;
 * a number is a slice of that many bytes. Reported per body:
 *
 *   - the TURNS of the event loop the load took (a macrotask and the promise jobs and ticks that ran before the
 *     next one: the stretch in which nothing else, a frame least of all, gets the thread), their kinds, their
 *     lengths and the tiles each one made resident; the promise jobs counted (async_hooks);
 *   - what a frame sees: a chain of `setImmediate` beside the load, the tiles made resident between two of its
 *     turns (the count that the unit test bounds) and the longest wait between two;
 *   - the work by its parts, each timed alone over the same files (no hook): inflate (zlib, the thread's cost of
 *     what `DecompressionStream` does), the delta decode to metres (`decodeFrt1`), the quantisation back to
 *     counts (the store), and the seams (measured inside the load); the store's own intake counters where the
 *     provider has them.
 *
 * Node's `DecompressionStream` inflates on the thread pool and answers in tasks of its own; a browser's inflates
 * where it is called. The COUNTS of tiles per turn are the provider's; the milliseconds are this machine's and
 * are no test (PACKAGE_RULES 16).
 */
import { createHook } from 'node:async_hooks';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import type { TileSource } from '../../src/core/contracts/terrain';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { decodeFrt1 } from '../../src/core/geo/tileCodec';
import { createFsTileSource } from '../../src/terrain/fsTileSource';
import { INTAKE_SLICE_BYTES, type YieldTurn } from '../../src/terrain/intake';
import { createTerrainProvider, type TerrainProviderOptions } from '../../src/terrain/provider';
import { SeamReconciler } from '../../src/terrain/seams';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name: string, fallback: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const bodyIds = arg('bodies', 'earth,moon').split(',');
const arrival = arg('arrival', 'once') as 'once' | 'task';
/** `--hooks=off`: no async hook (no count of turns and jobs): the frame's view and the times without the hook's own cost. */
const hooked = arg('hooks', 'on') !== 'off';
/** `--slice=none` (the default: no turn given, no intake), `page` (a turn and the page's slice) or a number of bytes. */
const slice = arg('slice', 'none');
/** The turn this tool gives a provider: an immediate (a later task of Node's loop). The authority has none of its own. */
const toolTurn: YieldTurn = () => new Promise<void>((resolve) => setImmediate(resolve));
/** The options of the intake for a slice of `bytes`; none without a slice. */
const intakeOf = (bytes: number | null): TerrainProviderOptions => (bytes === null ? {} : { yieldTurn: toolTurn, intakeSliceBytes: bytes });
const sliceBytes = slice === 'none' ? null : slice === 'page' ? INTAKE_SLICE_BYTES : Number(slice);

const fmt = (ms: number): string => (ms >= 10 ? ms.toFixed(1) : ms.toFixed(3));
function spread(xs: number[]): string {
  if (xs.length === 0) return 'none';
  const s = [...xs].sort((a, b) => a - b);
  const at = (q: number): number => s[Math.min(s.length - 1, Math.floor(s.length * q))]!;
  return `median ${fmt(at(0.5))}, p99 ${fmt(at(0.99))}, max ${fmt(s[s.length - 1]!)} ms`;
}

// ------------------------------------------------------------------------------------------- the seams, counted
let placed = 0;
let seamMs = 0;
const onResident = SeamReconciler.prototype.onResident;
SeamReconciler.prototype.onResident = function (e): void {
  const t0 = performance.now();
  onResident.call(this, e);
  seamMs += performance.now() - t0;
  placed++;
};

// ---------------------------------------------------------------------------------------------- the event loop
interface Turn {
  kind: string;
  start: number;
  end: number;
  jobs: number;
  placed: number;
}
const kinds = new Map<number, string>();
const MICRO = new Set(['PROMISE', 'TickObject', 'Microtask']);
let depth = 0;
let watching = false;
let turns: Turn[] = [];
let current: Turn | null = null;
let promiseJobs = 0;
let jobMs: number[] = [];
let jobStart = 0;
let inJob = -1;
const hook = createHook({
  init(id, type) {
    kinds.set(id, type);
  },
  before(id) {
    if (!watching) return;
    const kind = kinds.get(id) ?? '?';
    const now = performance.now();
    if (depth === 0) {
      if (!MICRO.has(kind)) {
        current = { kind, start: now, end: now, jobs: 0, placed };
        turns.push(current);
      } else if (kind === 'PROMISE') {
        promiseJobs++;
        if (current) current.jobs++;
        jobStart = now;
        inJob = id;
      }
    }
    depth++;
  },
  after(id) {
    if (!watching) return;
    // the watch begins inside a job whose `before` was not seen: never below the ground
    depth = Math.max(0, depth - 1);
    const now = performance.now();
    if (depth === 0) {
      if (current) current.end = now;
      if (inJob === id) jobMs.push(now - jobStart);
      inJob = -1;
    }
  },
  destroy(id) {
    kinds.delete(id);
  },
});

async function main(): Promise<void> {
  // (enabled before anything is made: the kind of every resource is seen)
  if (hooked && !process.argv.includes('--creation')) hook.enable();
  const defs = await loadDefs(fsDefSource(path.join(repo, 'data', 'defs')));
  const fsSource = createFsTileSource(path.join(repo, 'data', 'tiles'));

  // `--creation`: what slices would cost a host in Node, where the inflate runs on the thread pool and a slice's
  // width is also how many tiles inflate at once - the creation of the default provider (the launch systems
  // preloaded) over the files, with no turn given and with this tool's turn at several slices, the arms in turn
  // (a time: this machine's). Why a host that draws no frames gives no turn.
  if (process.argv.includes('--creation')) {
    const height = INTAKE_SLICE_BYTES / 2;
    const arms: [string, number | null][] = [
      ['no turn given (no intake: every answer where it arrives)', null],
      ['two height tiles a turn (the page)', INTAKE_SLICE_BYTES],
      ['four height tiles a turn', 4 * height],
      ['sixteen height tiles a turn', 16 * height],
      ['sixty-four height tiles a turn', 64 * height],
    ];
    const ms = arms.map((): number[] => []);
    for (let run = 0; run < 5; run++) {
      for (let a = 0; a < arms.length; a++) {
        const t0 = performance.now();
        const tp = await createTerrainProvider(defs, createFsTileSource(path.join(repo, 'data', 'tiles')), intakeOf(arms[a]![1]));
        ms[a]!.push(performance.now() - t0);
        if (run === 0) console.log(`  ${arms[a]![0]}: ${JSON.stringify(tp.diagnostics().intake)}`);
      }
    }
    for (let a = 0; a < arms.length; a++) console.log(`creation, ${arms[a]![0]}: median ${fmt([...ms[a]!].sort((x, y) => x - y)[2]!)} ms (${ms[a]!.map(fmt).join(', ')})`);
    return;
  }

  // What the loads read, kept in memory: a first provider over the files.
  const held = new Map<string, Uint8Array | null>();
  const keyOf = (set: string, layer: string, k: { face: number; level: number; x: number; y: number }): string => `${set}/${layer}/${k.face}/${k.level}/${k.x}/${k.y}`;
  const recording: TileSource = {
    manifest: (set) => fsSource.manifest(set),
    tile: async (set, layer, key) => {
      const b = await fsSource.tile(set, layer, key);
      held.set(keyOf(set, layer, key), b);
      return b;
    },
    file: (set, rel) => fsSource.file(set, rel),
  };
  {
    const t0 = performance.now();
    const first = await createTerrainProvider(defs, recording, { preload: [] });
    for (const id of bodyIds) await first.loadBody(id, `probe:${id}`);
    console.log(`the files (fs, ${bodyIds.join(' then ')}): ${held.size} tiles, ${[...held.values()].reduce((n, b) => n + (b?.length ?? 0), 0)} B, ${fmt(performance.now() - t0)} ms with the reads`);
  }

  // ------------------------------------------------------------------------------------------ the parts, alone
  {
    let inflate = 0;
    let decode = 0;
    let quantise = 0;
    let inflated = 0;
    let n = 0;
    for (const bytes of held.values()) {
      if (!bytes) continue;
      let t0 = performance.now();
      const raw = inflateSync(bytes);
      inflate += performance.now() - t0;
      inflated += raw.length;
      t0 = performance.now();
      const raster = decodeFrt1(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
      decode += performance.now() - t0;
      if (raster.kind === 'height') {
        t0 = performance.now();
        const q = new Int16Array(raster.heights.length);
        const inv = 1 / raster.scale;
        for (let i = 0; i < q.length; i++) q[i] = Math.round((raster.heights[i]! - raster.offset) * inv);
        quantise += performance.now() - t0;
      }
      n++;
    }
    console.log(
      `the parts, each alone over the ${n} files (one thread, a tile after a tile): inflate ${fmt(inflate)} ms (${fmt(inflate / n)} a tile, ${inflated} B inflated), ` +
        `delta decode to metres ${fmt(decode)} ms (${fmt(decode / n)}), quantise to counts ${fmt(quantise)} ms (${fmt(quantise / n)})`,
    );
  }

  // ------------------------------------------------------------------------------------------------- the load
  let asked = 0;
  const memory: TileSource = {
    manifest: (set) => fsSource.manifest(set),
    tile: (set, layer, key) => {
      asked++;
      const b = held.get(keyOf(set, layer, key));
      // (what the loads did not read - the disc of the first uses below - comes from the files)
      if (b === undefined) return fsSource.tile(set, layer, key);
      return arrival === 'once' ? Promise.resolve(b) : new Promise((resolve) => setImmediate(() => resolve(b)));
    },
    file: (set, rel) => fsSource.file(set, rel),
  };
  // `--field-at-first-question`: the field by place built by the first question that needs it (`fieldAtLoad: false`), as before
  // request app-integration-33's item 2; the default builds it in the load (in the intake's slices with a turn)
  const tp = await createTerrainProvider(defs, memory, { preload: [], ...intakeOf(sliceBytes), ...(process.argv.includes('--field-at-first-question') ? { fieldAtLoad: false } : {}) });
  for (const id of bodyIds) await fsSource.manifest(defs.bodies[id]!.terrain!.tileset);
  for (const id of bodyIds) {
    // a turn of rest, so that the load starts in a task of its own
    await new Promise((resolve) => setTimeout(resolve, 20));
    turns = [];
    jobMs = [];
    promiseJobs = 0;
    asked = 0;
    placed = 0;
    seamMs = 0;
    depth = 0;
    const residentBefore = tp.diagnostics().cache.resident;
    // what a frame sees: the tiles made resident between two turns of a chain of immediates, and the waits
    let frames = 0;
    let lastFrame = performance.now();
    let lastResident = residentBefore;
    let longestWait = 0;
    let mostTiles = 0;
    let running = true;
    const frame = (): void => {
      const now = performance.now();
      const resident = tp.diagnostics().cache.resident;
      frames++;
      longestWait = Math.max(longestWait, now - lastFrame);
      mostTiles = Math.max(mostTiles, resident - lastResident);
      lastFrame = now;
      lastResident = resident;
      if (running) setImmediate(frame);
    };
    const t0 = performance.now();
    // the call itself is the first turn (no hook brackets the main script's own continuation)
    current = { kind: 'the call', start: t0, end: t0, jobs: 0, placed: 0 };
    turns.push(current);
    watching = true;
    setImmediate(frame);
    const result = await tp.loadBody(id, `probe:${id}`);
    watching = false;
    running = false;
    const total = performance.now() - t0;
    if (!result.ok) throw new Error(`${id}: ${result.reason}`);
    const resident = tp.diagnostics().cache.resident - residentBefore;
    for (let i = 0; i < turns.length; i++) turns[i]!.placed = (i + 1 < turns.length ? turns[i + 1]!.placed : placed) - turns[i]!.placed;
    const byKind = new Map<string, Turn[]>();
    for (const t of turns) byKind.set(t.kind, [...(byKind.get(t.kind) ?? []), t]);
    const busy = turns.reduce((n, t) => n + (t.end - t.start), 0);
    const longest = [...turns].sort((a, b) => b.end - b.start - (a.end - a.start))[0]!;
    const fullest = [...turns].sort((a, b) => b.placed - a.placed)[0]!;
    console.log(`\n${id} (arrival: ${arrival}${hooked ? '' : ', no hook'}): ${asked} tiles asked, ${resident} made resident (${placed} height tiles through the seams), ${fmt(total)} ms from the call to the answer`);
    if (hooked) {
      console.log(`  turns of the event loop: ${turns.length}, busy ${fmt(busy)} ms of the ${fmt(total)}; ${spread(turns.map((t) => t.end - t.start))}`);
      for (const [kind, list] of [...byKind].sort((a, b) => b[1].length - a[1].length))
        console.log(`    ${kind}: ${list.length} turns, ${fmt(list.reduce((n, t) => n + (t.end - t.start), 0))} ms; ${spread(list.map((t) => t.end - t.start))}; promise jobs ${list.reduce((n, t) => n + t.jobs, 0)}, height tiles placed ${list.reduce((n, t) => n + t.placed, 0)}`);
      console.log(`  promise jobs: ${promiseJobs} (${(promiseJobs / Math.max(1, resident)).toFixed(1)} a tile); ${spread(jobMs)}`);
      console.log(`  THE LONGEST TURN: ${fmt(longest.end - longest.start)} ms (${longest.kind}; ${longest.jobs} promise jobs, ${longest.placed} height tiles placed in it)`);
      console.log(`  THE MOST HEIGHT TILES PLACED IN ONE TURN: ${fullest.placed} (${fullest.kind}, ${fmt(fullest.end - fullest.start)} ms)`);
    }
    console.log(`  what a frame sees (a chain of immediates beside the load): ${frames} turns, at most ${mostTiles} tiles made resident between two, the longest wait ${fmt(longestWait)} ms`);
    console.log(`  the seams: ${fmt(seamMs)} ms for ${placed} height tiles (${fmt(seamMs / Math.max(1, placed))} a tile)`);
    const intake = tp.diagnostics().intake;
    console.log(intake === null ? '  no turn was given: no intake, every answer taken up where it arrived' : `  the store's intake (a turn of this tool's, a slice of ${intake.sliceBytes} B): ${JSON.stringify(intake)}`);
    // What a loaded body does at its FIRST USE, outside the load (one synchronous call each, timed whole): the
    // field by place decoded at the first bound by place, the collision memo allocated by the first disc.
    const dir = { x: 0.48, y: -0.6, z: Math.sqrt(1 - 0.48 * 0.48 - 0.36) };
    const timed = (f: () => unknown): number => {
      const s = performance.now();
      f();
      return performance.now() - s;
    };
    const builtInLoad = tp.diagnostics().fieldsBuilt.includes(id);
    const boundFirst = timed(() => tp.stableSurfaceBoundAt(id, dir, 0));
    const boundAgain = timed(() => tp.stableSurfaceBoundAt(id, dir, 0));
    const memoBefore = tp.diagnostics().collisionMemoBytes[id]!;
    let disc: Promise<unknown> = Promise.resolve();
    const discCall = timed(() => (disc = tp.loadDisc(id, dir, 100, `probe-disc:${id}`)));
    console.log(
      `  first uses, outside the load: stableSurfaceBoundAt ${fmt(boundFirst)} ms the first time (${builtInLoad ? 'the field was built in the load' : 'the field by place decoded in it'}), ${fmt(boundAgain)} ms the second; ` +
        `the call of the first loadDisc ${fmt(discCall)} ms (the collision memo: ${memoBefore} B before, ${tp.diagnostics().collisionMemoBytes[id]} B after)`,
    );
    await disc;
  }
  if (hooked) hook.disable();
}

await main();
