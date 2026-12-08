/**
 * The reader side of tools/terrain-core/reader-probe.ts: THE READER OF PACKS in a worker thread, as the page has it
 * in packReaderWorker.ts - a pack source over data/packs with a memory of recent reads, served on the port it is
 * handed (`servePackReader`, with the pacing the probe states). Its counters and the source's go back to the
 * probe on `parentPort` when asked.
 *
 * Started by the probe under tsx (`execArgv: ['--import', 'tsx']`); not a tool to run alone.
 */
import { parentPort, workerData, type MessagePort } from 'node:worker_threads';
import { servePackReader, type ReaderPacing, type ReaderPort } from '../../src/terrain/packReader';
import { createPackTileSource } from '../../src/terrain/packSource';
import { createLocalPackFetch, LOCAL_PACK_LIST_URL, localPackList } from '../pack/localPacks';

export interface ReaderProbeInit {
  port: MessagePort;
  /** data/packs. */
  packsDir: string;
  /** The bucket stand-in's base address ('view'), or null: the packs read from the disk at once ('heights'). */
  standIn: { listUrl: string; list: unknown } | null;
  /** Added to every request of the stand-in, ms. */
  latencyMs: number;
  memoryBytes: number;
  pacing: ReaderPacing | null;
}

const init = workerData as ReaderProbeInit;
const net = { requests: 0, bytes: 0 };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let fetchFn: typeof fetch;
let listUrl: string;
if (init.standIn) {
  const s = init.standIn;
  listUrl = s.listUrl;
  fetchFn = async (input, i) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url === s.listUrl) return new Response(JSON.stringify(s.list), { status: 200, headers: { 'Content-Type': 'application/json' } });
    net.requests++;
    if (init.latencyMs > 0) await sleep(init.latencyMs);
    const r = await fetch(input, i);
    const body = new Uint8Array(await r.arrayBuffer());
    net.bytes += body.length;
    return new Response(body, { status: r.status });
  };
} else {
  const local = createLocalPackFetch(init.packsDir);
  listUrl = LOCAL_PACK_LIST_URL;
  fetchFn = async (input, i) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/packs.json')) return new Response(JSON.stringify(localPackList(init.packsDir)), { status: 200 });
    net.requests++;
    const r = await local(input, i);
    const body = new Uint8Array(await r.arrayBuffer());
    net.bytes += body.length;
    return new Response(body, { status: r.status, headers: r.headers });
  };
}

const source = createPackTileSource({ packListUrl: listUrl, fetch: fetchFn, memoryCacheBytes: init.memoryBytes });
const served = servePackReader(source, init.port as unknown as ReaderPort, init.pacing);
parentPort!.on('message', (m: { t: 'counters' }) => {
  if (m.t === 'counters') parentPort!.postMessage({ reader: served.counters(), source: source.stats(), net: { ...net } });
});
parentPort!.postMessage({ ready: true });
