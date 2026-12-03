/**
 * THE WORKER OF THE UNIT RIG'S SPLIT SHAPE (`./rig.ts`, `RIG_SHAPE=split`): a worker thread that holds the shard's
 * core with its host and its islands (`server/shard/split.ts`, `IslandThread`) over a mirror of the directory
 * that stands on the test's thread, with the real definition library and the flat stand-in for ground, on the
 * rig's clock (one number of shared memory that the test moves).
 */
import { workerData, type MessagePort } from 'node:worker_threads';
import type { ShardSettings } from '../../../server/shard/core';
import { IslandThread, type SplitMemory } from '../../../server/shard/split';
import { flatTerrain, loadLibrary } from '../session/fixtures';

export interface SplitWorkerInit {
  kind: 'split-test-isolate';
  port: MessagePort;
  memory: SplitMemory;
  /** The rig's monotonic clock, ms: one float of shared memory. */
  clock: SharedArrayBuffer;
  settings: ShardSettings;
}

const init = workerData as SplitWorkerInit | null;
if (init?.kind === 'split-test-isolate') {
  void (async () => {
    const defs = await loadLibrary();
    const clock = new Float64Array(init.clock);
    new IslandThread({ defs, terrain: flatTerrain(defs), settings: init.settings, port: init.port, memory: init.memory, now: () => clock[0]! });
  })();
}
