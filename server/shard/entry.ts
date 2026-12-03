/**
 * The way into a shard's worker isolate (docs/ARCHITECTURE.md 16.1: "one isolate per worker thread", each with
 * its own definition library). The program is one bundle, so a worker thread runs the same file as the process:
 * the role manifest loads this module in every thread, and it does something only in a thread that was started
 * as a shard's isolate (`workerData.kind`). The isolate's own code is loaded there and nowhere else.
 */
import { isMainThread, workerData } from 'node:worker_threads';

export const ISOLATE_KIND = 'fsp-shard-isolate';

if (!isMainThread && (workerData as { kind?: string } | null)?.kind === ISOLATE_KIND) {
  void import('./isolate').then((m) => m.runIsolate());
}
