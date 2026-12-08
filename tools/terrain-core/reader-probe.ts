/**
 * WHAT THE PAGE'S READER OF PACKS SENDS THE THREAD THAT ASKS (request app-integration-33, item 1), headless: the
 * reader in a worker thread over data/packs (tools/terrain-core/reader-probe-worker.ts: what packReaderWorker.ts is
 * on a page), its clients on this thread over a real message channel.
 *
 *   npx tsx tools/terrain-core/reader-probe.ts heights [--pacing=none|page|<batchBytes>x<inFlight>]
 *   npx tsx tools/terrain-core/reader-probe.ts view    [--pacing=...] [--latency=20]
 *
 * heights  THE HOME BODIES' LOAD FROM THE READER'S MEMORY: a height authority over a client of the reader is made
 *          with `preload: []` and loads the Earth and the Moon once (unmeasured: the reader's memory now holds what
 *          they read); then a second one, given a turn (an immediate: this tool's) as the page gives one, asks
 *          both bodies AT ONCE (1,530 tiles: what the app asks at the title's key) and is measured on this thread:
 *          the reader's messages (how many, the answers and bytes in each), each message's task here (the handler
 *          and the promise jobs it sets off: the provider's continuation into its intake - async_hooks, as in
 *          intake-probe.ts) and the most messages in flight on the port.
 * view     THE MENU'S FIRST VIEW THROUGH THE READER, as cold-start measured it with one source (out/scratch/cold-start/
 *          workerPattern.ts, shared mode, workers at level 0: 2,204 requests, 132.9 MB): eight clients on ports of
 *          one reader (as the streamer hands them to its tile workers), the bucket stand-in over data/packs with
 *          `--latency` ms added to every request, the 868 jobs of the menu's view, a job's reads as tileWorker.ts
 *          `runJob` asks them (no bake). Requests, bytes, reads and seconds, and the reader's messages.
 *
 * `--pacing`: none (every answer a message of its own: the reader before this request), page (`READER_PACING`),
 * or `<batchBytes>x<inFlight>`. The counts are the reader's; the milliseconds are this machine's and no test.
 * Node delivers a port's queued messages one callback each, the promise jobs drained between two, as a browser
 * runs one task a message; it does not draw frames, so what a frame waits for is read from the counts.
 */
import { createHook } from 'node:async_hooks';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MessageChannel, Worker } from 'node:worker_threads';
import { deepestAvailable, layerHasTile, TILE_LAYER, type TileSource } from '../../src/core/contracts/terrain';
import { latLonToDir, tileUvToDir, type FaceId, type TileKey } from '../../src/core/geo/cubeSphere';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { connectPackReader, READER_PACING, type ReaderCounters, type ReaderPacing, type ReaderPort } from '../../src/terrain/packReader';
import type { PackSourceStats } from '../../src/terrain/packSource';
import { createTerrainProvider } from '../../src/terrain/provider';
import { startBucketStandIn } from '../../deploy/local/bucketStandIn';
import { localPackList } from '../pack/localPacks';
import type { ReaderProbeInit } from './reader-probe-worker';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mode = process.argv[2] === 'view' ? 'view' : 'heights';
const arg = (name: string, fallback: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const pacingArg = arg('pacing', 'none');
const pacing: ReaderPacing | null = pacingArg === 'none' ? null : pacingArg === 'page' ? READER_PACING : { batchBytes: Number(pacingArg.split('x')[0]), inFlight: Number(pacingArg.split('x')[1]) };
const latencyMs = Number(arg('latency', '20'));
const packsDir = path.join(repo, 'data', 'packs');

const fmt = (ms: number): string => (ms >= 10 ? ms.toFixed(1) : ms.toFixed(3));
const mb = (n: number): string => (n / 1e6).toFixed(2);
function spread(xs: number[], unit = 'ms'): string {
  if (xs.length === 0) return 'none';
  const s = [...xs].sort((a, b) => a - b);
  const at = (q: number): number => s[Math.min(s.length - 1, Math.floor(s.length * q))]!;
  const f = unit === 'ms' ? fmt : (n: number): string => String(n);
  return `median ${f(at(0.5))}, p90 ${f(at(0.9))}, p99 ${f(at(0.99))}, max ${f(s[s.length - 1]!)}${unit === 'ms' ? ' ms' : ''}`;
}

// ---------------------------------------------------------------------------- the reader, in a worker thread
interface WorkerCounters {
  reader: ReaderCounters;
  source: PackSourceStats;
  net: { requests: number; bytes: number };
}
async function startReader(standIn: ReaderProbeInit['standIn'], memoryBytes: number): Promise<{ port: ReaderPort; counters(): Promise<WorkerCounters>; stop(): Promise<void> }> {
  const { port1, port2 } = new MessageChannel();
  const init: ReaderProbeInit = { port: port2, packsDir, standIn, latencyMs, memoryBytes, pacing };
  const worker = new Worker(path.join(repo, 'tools', 'terrain-core', 'reader-probe-worker.ts'), { execArgv: ['--import', 'tsx'], workerData: init, transferList: [port2] });
  await new Promise<void>((resolve, reject) => {
    worker.once('message', () => resolve());
    worker.once('error', reject);
  });
  return {
    port: port1 as unknown as ReaderPort,
    counters: () =>
      new Promise<WorkerCounters>((resolve) => {
        worker.once('message', (m: WorkerCounters) => resolve(m));
        worker.postMessage({ t: 'counters' });
      }),
    stop: async () => {
      port1.close();
      await worker.terminate();
    },
  };
}

const diff = (a: ReaderCounters, b: ReaderCounters): string =>
  `${b.messages - a.messages} messages of answers, ${b.answers - a.answers} answers, ${mb(b.bytes - a.bytes)} MB; the largest message ${b.largestAnswers} answers / ${b.largestBytes} B (over the reader's life); the most in flight on a port ${b.mostInFlight}`;

// ------------------------------------------------------------------- the event loop of this thread (as intake-probe)
interface Turn {
  kind: string;
  start: number;
  end: number;
  jobs: number;
}
const kinds = new Map<number, string>();
const MICRO = new Set(['PROMISE', 'TickObject', 'Microtask']);
let depth = 0;
let watching = false;
let turns: Turn[] = [];
let current: Turn | null = null;
const hook = createHook({
  init(id, type) {
    kinds.set(id, type);
  },
  before(id) {
    if (!watching) return;
    const kind = kinds.get(id) ?? '?';
    if (depth === 0) {
      if (!MICRO.has(kind)) {
        const now = performance.now();
        current = { kind, start: now, end: now, jobs: 0 };
        turns.push(current);
      } else if (kind === 'PROMISE' && current) current.jobs++;
    }
    depth++;
  },
  after() {
    if (!watching) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0 && current) current.end = performance.now();
  },
  destroy(id) {
    kinds.delete(id);
  },
});

async function heights(): Promise<void> {
  hook.enable();
  const defs = await loadDefs(fsDefSource(path.join(repo, 'data', 'defs')));
  const reader = await startReader(null, 256 * 1024 * 1024);
  // What the client receives, message by message (wrapped around the client's own handler).
  const client = connectPackReader(reader.port);
  const received: { answers: number; bytes: number; paced: boolean }[] = [];
  const port = reader.port as unknown as { onmessage: ((ev: { data: any }) => void) | null };
  const inner = port.onmessage!;
  port.onmessage = (ev) => {
    const d = ev.data as { answers: { value?: unknown }[]; paced?: boolean };
    let bytes = 0;
    for (const a of d.answers) if (a.value instanceof Uint8Array) bytes += a.value.byteLength;
    received.push({ answers: d.answers.length, bytes, paced: d.paced === true });
    inner(ev);
  };
  const bodies = ['earth', 'moon'];
  {
    const t0 = performance.now();
    const warm = await createTerrainProvider(defs, client, { preload: [] });
    for (const id of bodies) {
      const r = await warm.loadBody(id, `warm:${id}`);
      if (!r.ok) throw new Error(`${id}: ${r.reason}`);
    }
    const c = await reader.counters();
    console.log(`the warm-up (unmeasured): ${bodies.join(' then ')} in ${fmt(performance.now() - t0)} ms; the reader's source: ${c.source.fromNetwork} reads of the disk, ${mb(c.source.memoryBytes)} MB in its memory`);
  }
  const before = await reader.counters();
  received.length = 0;
  const tp = await createTerrainProvider(defs, client, { preload: [], yieldTurn: () => new Promise<void>((resolve) => setImmediate(resolve)) });
  await new Promise((resolve) => setTimeout(resolve, 20));
  turns = [];
  depth = 0;
  const t0 = performance.now();
  current = { kind: 'the call', start: t0, end: t0, jobs: 0 };
  turns.push(current);
  watching = true;
  const results = await Promise.all(bodies.map((id) => tp.loadBody(id, `probe:${id}`)));
  watching = false;
  const total = performance.now() - t0;
  for (const [i, r] of results.entries()) if (!r.ok) throw new Error(`${bodies[i]}: ${r.reason}`);
  const after = await reader.counters();
  const ports = turns.filter((t) => t.kind === 'MESSAGEPORT');
  const slices = turns.filter((t) => t.kind === 'Immediate');
  console.log(`\nHEIGHTS (pacing: ${pacing ? `${pacing.batchBytes} B a message, ${pacing.inFlight} in flight` : 'none - every answer a message of its own'}): ${bodies.join(' and ')} asked AT ONCE, ${tp.diagnostics().cache.resident} tiles resident, ${fmt(total)} ms from the call to the answer`);
  console.log(`  the reader posted: ${diff(before.reader, after.reader)}; its source answered ${after.source.fromMemory - before.source.fromMemory} reads from memory, ${after.source.fromNetwork - before.source.fromNetwork} from the disk`);
  console.log(`  this thread received ${received.length} messages: answers a message ${spread(received.map((r) => r.answers), 'n')}; bytes a message ${spread(received.map((r) => r.bytes), 'n')}`);
  console.log(`  THEIR TASKS HERE (the handler and the promise jobs it sets off): ${ports.length}, ${fmt(ports.reduce((n, t) => n + (t.end - t.start), 0))} ms in all; ${spread(ports.map((t) => t.end - t.start))}; promise jobs ${ports.reduce((n, t) => n + t.jobs, 0)}`);
  console.log(`  the intake's turns (immediates): ${slices.length}, ${fmt(slices.reduce((n, t) => n + (t.end - t.start), 0))} ms; ${spread(slices.map((t) => t.end - t.start))}; the intake ${JSON.stringify(tp.diagnostics().intake)}`);
  const byKind = new Map<string, Turn[]>();
  for (const t of turns) byKind.set(t.kind, [...(byKind.get(t.kind) ?? []), t]);
  console.log(`  every turn of this thread: ${turns.length}; ${[...byKind].map(([k, l]) => `${k} ${l.length}`).join(', ')}`);
  hook.disable();
  await reader.stop();
}

async function view(): Promise<void> {
  const standIn = await startBucketStandIn({ packsDir, bucket: 'b', accessKeyId: 'k', secretAccessKey: 's' });
  const list = localPackList(packsDir);
  list.mirrors = [{ id: 'mirror', mode: 'ranges', base: `${standIn.url}/m/p/` }];
  const reader = await startReader({ listUrl: `${standIn.url}/packs.json`, list }, 96 * 1024 * 1024);
  const defs = await loadDefs(fsDefSource(path.join(repo, 'data', 'defs')));
  const WORKERS = 8;
  const first = connectPackReader(reader.port);
  const clients = [first, ...Array.from({ length: WORKERS - 1 }, () => connectPackReader(first.connect() as unknown as ReaderPort))];
  const BODIES = ['earth', 'moon'];
  let t0 = performance.now();
  // The tile workers' start (tileWorker.ts: WORKER_RESIDENT_LEVEL = 0) and the manifests.
  const providers = await Promise.all(clients.map((c) => createTerrainProvider(defs, c, { bodies: BODIES, residentLevel: 0, cacheBytes: 96 * 1024 * 1024 })));
  const manifests = new Map<string, Awaited<ReturnType<TileSource['manifest']>>>();
  for (const b of BODIES) manifests.set(b, await first.manifest(defs.bodies[b]!.terrain!.tileset));
  await Promise.all(clients.flatMap((c) => BODIES.map((b) => c.manifest(defs.bodies[b]!.terrain!.tileset))));
  const s0 = await reader.counters();
  console.log(`the eight workers' start: ${fmt(performance.now() - t0)} ms, ${s0.net.requests} requests, ${mb(s0.net.bytes)} MB`);

  // The menu's view (as out/scratch/cold-start/workerPattern.ts lists it).
  const jobs: { body: string; key: TileKey }[] = [];
  const whole = (body: string, maxLevel: number): void => {
    for (let level = 0; level <= maxLevel; level++) for (let face = 0; face < 6; face++) for (let y = 0; y < 2 ** level; y++) for (let x = 0; x < 2 ** level; x++) jobs.push({ body, key: { face: face as FaceId, level, x, y } });
  };
  whole('earth', 3);
  whole('moon', 2);
  const sub = latLonToDir((28.5 * Math.PI) / 180, (-80.6 * Math.PI) / 180);
  const horizon = Math.acos(6371 / 7171);
  for (let level = 4; level <= 6; level++) {
    const reach = horizon / 2 ** (level - 4);
    for (let face = 0; face < 6; face++)
      for (let y = 0; y < 2 ** level; y++)
        for (let x = 0; x < 2 ** level; x++) {
          const key: TileKey = { face: face as FaceId, level, x, y };
          const c = tileUvToDir(key, 0.5, 0.5);
          const n = Math.hypot(c.x, c.y, c.z);
          const cos = (c.x * sub.x + c.y * sub.y + c.z * sub.z) / n;
          if (Math.acos(Math.min(1, cos)) <= reach) jobs.push({ body: 'earth', key });
        }
  }
  const neighbours = (key: TileKey): TileKey[] => {
    const out: TileKey[] = [];
    const n = 2 ** key.level;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx !== 0 || dy !== 0) && key.x + dx >= 0 && key.x + dx < n && key.y + dy >= 0 && key.y + dy < n) out.push({ face: key.face, level: key.level, x: key.x + dx, y: key.y + dy });
    return out;
  };
  const runJob = async (w: number, job: (typeof jobs)[number]): Promise<void> => {
    const src = clients[w]!;
    const tileset = defs.bodies[job.body]!.terrain!.tileset;
    const m = manifests.get(job.body)!;
    const reads: Promise<unknown>[] = [providers[w]!.prepareTile(job.body, job.key, 'render')];
    const albedo = m.layers[TILE_LAYER.albedo];
    if (albedo && layerHasTile(albedo, job.key)) {
      reads.push(src.tile(tileset, TILE_LAYER.albedo, job.key));
      for (const name of [TILE_LAYER.watermask, TILE_LAYER.landcover]) {
        const layer = m.layers[name];
        if (!layer) continue;
        const k = deepestAvailable(layer, job.key);
        if (layerHasTile(layer, k)) reads.push(src.tile(tileset, name, k));
      }
    }
    const night = m.layers[TILE_LAYER.night];
    if (night && layerHasTile(night, job.key)) for (const k of [job.key, ...neighbours(job.key)]) if (layerHasTile(night, k)) reads.push(src.tile(tileset, TILE_LAYER.night, k));
    await Promise.all(reads);
  };
  jobs.sort((a, b) => a.key.level - b.key.level);
  t0 = performance.now();
  let next = 0;
  const jobMs: number[] = [];
  await Promise.all(
    clients.map(async (_, w) => {
      for (;;) {
        const i = next++;
        if (i >= jobs.length) return;
        const t = performance.now();
        await runJob(w, jobs[i]!);
        jobMs.push(performance.now() - t);
      }
    }),
  );
  const ms = performance.now() - t0;
  const s1 = await reader.counters();
  console.log(`\nVIEW (pacing: ${pacing ? `${pacing.batchBytes} B a message, ${pacing.inFlight} in flight` : 'none'}; ${latencyMs} ms a request): THE VIEW'S ${jobs.length} JOBS in ${(ms / 1000).toFixed(2)} s; ${s1.net.requests - s0.net.requests} requests, ${mb(s1.net.bytes - s0.net.bytes)} MB received for ${mb(s1.source.bytesNeeded - s0.source.bytesNeeded)} MB asked in ${s1.source.fromNetwork - s0.source.fromNetwork} reads (${s1.source.fromMemory - s0.source.fromMemory} from memory)`);
  console.log(`  TOGETHER with the start: ${s1.net.requests} requests, ${mb(s1.net.bytes)} MB; a job's wait ${spread(jobMs)}`);
  console.log(`  the reader posted (the view): ${diff(s0.reader, s1.reader)}`);
  await reader.stop();
  await standIn.close();
}

if (mode === 'view') await view();
else await heights();
