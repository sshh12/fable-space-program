/**
 * THE ISOLATE OF tests/unit/server/seam.test.ts: a worker thread that holds a `UniverseHost` on a mirror of the
 * directory that stands on the test's thread (`server/shard/seam.ts`, `IslandIsolate`), with the real definition
 * library and the flat stand-in for ground, as the unit rig of the shard has it (`./rig.ts`).
 */
import { workerData, type MessagePort } from 'node:worker_threads';
import { DEFAULT_CHECKPOINT_CADENCE, type StoredUniverse } from '@/core/contracts/universe';
import { IslandIsolate } from '../../../server/shard/seam';
import { flatTerrain, loadLibrary } from '../session/fixtures';

export interface SeamWorkerInit {
  kind: 'seam-test-isolate';
  port: MessagePort;
  cells: Int32Array;
  news: Int32Array;
  time: SharedArrayBuffer;
  stored: StoredUniverse | null;
}

const init = workerData as SeamWorkerInit | null;
if (init?.kind === 'seam-test-isolate') {
  void (async () => {
    const defs = await loadLibrary();
    await IslandIsolate.start({ defs, terrain: flatTerrain(defs), port: init.port, cells: init.cells, news: init.news, time: init.time, cadence: DEFAULT_CHECKPOINT_CADENCE, stored: init.stored, measure: true });
  })();
}
