/**
 * What the island's state copy costs beside the codec's (request island-core-12; docs/handoff/contact-docking.md
 * section 11): for an island of N craft of the mission vehicle on one low orbit, thrusters on (a predicting
 * replica's island, stepped between the measurements so that every copy is of another state),
 *
 *  - `saveState(into)` into a state that is written again (the ring's copy), and into a new one;
 *  - `restoreState` in place: of the state of the tick before (what a replay begins with), with the structure
 *    caches kept; and of a state taken before the vessel objects' caches were made again (every cache dropped,
 *    and made again by the next step: reported with that step);
 *  - `encode()` and `decodeIsland` of the same island (the codec's copy and restore);
 *  - one predicting step, for scale;
 *  - the numbers a state holds and what the walk of the vessels alone costs (the breakdown of a save).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/stateCost.ts
 */
import { DEFAULT_UNIVERSE_RULES } from '../../src/core/contracts/net';
import { v3 } from '../../src/core/math/vec3';
import { createBodySystem } from '../../src/sim/bodies/bodySystem';
import { createIsland, decodeIsland, type Island, type IslandDeps, type IslandState } from '../../src/sim/island';
import { assembleVessel, readVesselState, seededCraftIds, StateBuffer, writeVesselState, type Vessel } from '../../src/sim/vessel';
import { flatTerrain } from '../../tests/unit/session/fixtures';
import { loadLibrary } from './realWorld';

const TICK0 = 112_588_900_005;
const VEHICLE = 'meridian-lunar';
const PILOT = 'pilot-a';

const defs = await loadLibrary();
const system = createBodySystem(defs);
const deps: IslandDeps = { defs, system, terrain: flatTerrain(defs), rules: DEFAULT_UNIVERSE_RULES };
const earth = defs.bodies['earth']!;
const R = earth.radius + 400e3;
const speed = Math.sqrt(earth.mu / R);

function craft(id: string, stages: number, y: number): Vessel {
  const v = assembleVessel(defs, VEHICLE, { stagesAlreadyFired: stages, craft: { craftId: id, joinedTick: TICK0, ids: seededCraftIds() } });
  v.r = v3.add({ x: R, y: 0, z: 0 }, { x: 0, y, z: 0 });
  v.v = { x: 0, y: speed, z: 0 };
  v.hold = null;
  v.surface = 'none';
  v.anchor = null;
  return v;
}

/** A predicting island of `n` craft with `stages` stages gone, each 300 m from the next, the first one piloted with its thrusters firing. */
function island(n: number, stages: number): Island {
  const server = createIsland(deps, { id: 'i-1', tick: TICK0, bodyId: 'earth' });
  for (let k = 0; k < n; k++) server.add(craft(`c${String(k).padStart(2, '0')}`, stages, 300 * k), k === 0 ? { pilot: PILOT, attended: true } : { attended: true });
  server.applyInput({ kind: 'command', tick: TICK0, accountId: PILOT, seq: 1, vesselId: 'c00', command: { kind: 'rcs', on: true } });
  server.applyInput({ kind: 'controls', tick: TICK0, accountId: PILOT, seq: 2, vesselId: 'c00', controls: { pitch: 0.2, yaw: 0, roll: 0.1, translate: { x: 0.5, y: 0, z: 0 }, throttle: 0 }, sasHold: null });
  for (let i = 0; i < 8; i++) server.step();
  return decodeIsland(deps, server.encode(), { mode: 'predict' });
}

const now = (): bigint => process.hrtime.bigint();
/** The median of `rounds` timings of `fn`, microseconds per call; `between` runs untimed after every call. */
function median(rounds: number, fn: () => void, between: () => void = () => undefined): number {
  const times: number[] = [];
  for (let i = 0; i < rounds; i++) {
    const t0 = now();
    fn();
    times.push(Number(now() - t0) / 1000);
    between();
  }
  times.sort((a, b) => a - b);
  return times[times.length >> 1]!;
}
/** The mean over `batch` calls in a row, the median of `rounds` such batches (for calls of well under a microsecond's clock grain). */
function batched(rounds: number, batch: number, fn: () => void, between: () => void = () => undefined): number {
  return median(
    rounds,
    () => {
      for (let i = 0; i < batch; i++) fn();
    },
    between,
  ) / batch;
}

const f = (x: number): string => (x < 10 ? x.toFixed(2) : x.toFixed(1));

console.log('the state copy beside the codec, microseconds (medians; one core; a predicting island, stepped between two measurements)\n');
console.log('| island | numbers | saveState (written again) | saveState (new) | restoreState in place | restoreState, caches dropped (+ the next step) | encode | decodeIsland | a predicting step |');
console.log('|---|---|---|---|---|---|---|---|---|');

// (The mission vehicle with six stages gone is the craft of nine parts of request island-core-12's table; with one gone, the 38 parts of ARCHITECTURE 13.5.)
for (const [n, stages, label] of [
  [1, 6, '1 vessel'],
  [2, 6, '2 vessels'],
  [10, 6, '10 vessels'],
  [1, 1, '1 vessel'],
  [1, 0, '1 vessel'],
] as const) {
  let isl = island(n, stages);
  const parts = isl.members[0]!.vessel.parts.length;
  // Warm: the optimiser sees every path.
  let ring: IslandState = isl.saveState();
  for (let i = 0; i < 3000; i++) {
    isl.step();
    ring = isl.saveState(ring);
    if (i % 3 === 0) isl.restoreState(ring);
    if (i % 50 === 0) {
      const b = isl.encode();
      isl = decodeIsland(deps, b, { mode: 'predict' });
      ring = isl.saveState();
    }
  }
  for (let i = 0; i < 4; i++) isl.step();
  const step = median(2001, () => isl.step());
  const saveAgain = batched(801, 8, () => void isl.saveState(ring), () => isl.step());
  const saveNew = median(2001, () => void isl.saveState(), () => isl.step());
  // In place, the state of the tick before: what a replay begins with.
  let prev = isl.saveState();
  const restore = median(
    2001,
    () => isl.restoreState(prev),
    () => {
      prev = isl.saveState(prev);
      isl.step();
    },
  );
  // Every structure cache dropped: a state taken, the caches made again (as a state-form outcome makes them), the state put back.
  let cold = 0;
  {
    const times: number[] = [];
    for (let i = 0; i < 801; i++) {
      const st = isl.saveState();
      for (const m of isl.members) m.vessel.struct = null;
      isl.step();
      const t0 = now();
      isl.restoreState(st);
      isl.step();
      times.push(Number(now() - t0) / 1000);
    }
    times.sort((a, b) => a - b);
    cold = times[times.length >> 1]!;
  }
  const encode = median(801, () => void isl.encode(), () => isl.step());
  let bytes = isl.encode();
  const decode = median(
    801,
    () => void decodeIsland(deps, bytes, { mode: 'predict' }),
    () => {
      isl.step();
      bytes = isl.encode();
    },
  );
  console.log(`| ${label} of ${parts} parts | ${isl.saveState().numbers} | ${f(saveAgain)} | ${f(saveNew)} | ${f(restore)} | ${f(cold)} | ${f(encode)} | ${f(decode)} | ${f(step)} |`);
}

// ------------------------------------------------------------------------------- the breakdown of a save
console.log('\nthe vessel walk alone (src/sim/vessel/state.ts: `writeVesselState`, `readVesselState` into the vessel it was taken of), microseconds:\n');
console.log('| vessel | numbers | write | read |');
console.log('|---|---|---|---|');
for (const stages of [6, 1, 0]) {
  const isl = island(1, stages);
  const v = isl.members[0]!.vessel;
  const b = new StateBuffer(8192);
  for (let i = 0; i < 20000; i++) {
    b.n = 0;
    b.r = 0;
    writeVesselState(b, v);
    b.n = 0;
    b.r = 0;
    readVesselState(b, v);
  }
  const write = batched(801, 16, () => {
    b.n = 0;
    b.r = 0;
    writeVesselState(b, v);
  });
  const numbers = b.n;
  const read = batched(801, 16, () => {
    b.n = 0;
    b.r = 0;
    readVesselState(b, v);
  });
  console.log(`| ${v.parts.length} parts | ${numbers} | ${f(write)} | ${f(read)} |`);
}
