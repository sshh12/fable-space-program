/**
 * The page's side of THE ONE READER OF PACKS (src/terrain/packReader.ts): one reader worker per pack description,
 * started by the first that asks, and a client of it for everybody on the page.
 *
 *   sharedPackReader(spec)   the client (a `PackTileSource`: tiles, files, byte ranges of files, `addBootPack`),
 *                            and `connect()`, a further port to the same reader for a worker of the page.
 *
 * Importing this module installs it as the page's reader factory: `createTileSource` of src/terrain then answers a
 * `pack` description with a client of the shared reader, on the page's main thread. The streamer hands each of its
 * tile workers a port of the same reader (streamer.ts), so the page and its workers read every byte range once.
 */
import { connectPackReader, setPackReaderFactory, type packReaderFor, type PackReaderClient, type PackSpec, type ReaderPort } from '@/terrain/packReader';
import type { PackSourceStats } from '@/terrain/packSource';
import type { ReaderInit } from './packReaderWorker';

/**
 * Bytes of recent reads the reader keeps in memory. The menu's view from orbit asks for about 130 MB of
 * different bytes over its first seconds, and the bakes of neighbouring tiles ask for each other's data within
 * a few jobs of each other: 96 MiB answers nine in ten of the repeats when the origin-private cache is not there
 * to answer them (docs/handoff/cold-start.md section 2 has the measurement).
 */
export const READER_MEMORY_BYTES = 96 * 1024 * 1024;

export type SharedPackReader = PackReaderClient & { connect(): MessagePort };

const readers = new Map<string, SharedPackReader>();

/** The page's reader of `spec` (started on the first call), or null where a page's workers cannot be started. */
export function sharedPackReader(spec: PackSpec): SharedPackReader | null {
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return null;
  const packListUrl = new URL(spec.packListUrl, globalThis.location.href).href;
  const cache = spec.cache ?? null;
  const key = `${packListUrl}|${cache ? cache.maxBytes : 0}`;
  let reader = readers.get(key);
  if (!reader) {
    const worker = new Worker(new URL('./packReaderWorker.ts', import.meta.url), { type: 'module', name: 'pack-reader' });
    const client = connectPackReader(worker as unknown as ReaderPort) as unknown as SharedPackReader;
    worker.onerror = (ev) => client.fail(`the pack reader failed: ${ev.message || 'its worker did not start'}`);
    worker.postMessage({ t: 'init', spec: { packListUrl, cache }, memoryBytes: READER_MEMORY_BYTES } satisfies ReaderInit);
    reader = client;
    readers.set(key, reader);
  }
  return reader;
}

setPackReaderFactory((spec) => sharedPackReader(spec) as unknown as ReturnType<typeof packReaderFor>);

/**
 * What the page's readers have read so far, per pack list (`window.__packReaders()`): the requests, the bytes that
 * crossed the network and what was answered from the boot pack, the cache and the memory. A reader's requests are
 * a worker's: a page's network panel, its emulated link and its byte count do not see them, so a measurement of a
 * cold start reads them here (tests/browser/cold-start).
 */
export const packReaderStats = (): Promise<{ packListUrl: string; stats: PackSourceStats }[]> => Promise.all([...readers.entries()].map(async ([key, r]) => ({ packListUrl: key.slice(0, key.lastIndexOf('|')), stats: await r.readStats() })));
if (typeof document !== 'undefined') (globalThis as { __packReaders?: typeof packReaderStats }).__packReaders = packReaderStats;
