/**
 * What a coasting (Armed) member costs (ARCHITECTURE 6.2: under 0.1 us per second; docs/handoff/island-core.md
 * section 4). Capsules on one low orbit in a train 400 m apart, nobody aboard:
 *
 *  - ONE island of N members stepped for 600 s of its time (every tick, as a host does while something in
 *    the island is integrated): the whole cost of the steps over N member-seconds, with the island's fixed
 *    cost per tick (an island of one attended craft on rails) stated beside it;
 *  - the same N members as islands of the rules' vessel budget, moved by rails advances over 600 s (what a
 *    host does with an island in which nothing is integrated);
 *  - one member's conic change in the island of N: it is taken off its conic and settled on a new one, and
 *    becomes Armed again (screened once against the others);
 *  - an attended craft that burns beside the island of N for 20 s (a ghost conic with a slack, made again
 *    when the craft has left it).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/armedCost.ts [N ...]     (default 1000 10000)
 */
import { DEFAULT_UNIVERSE_RULES } from '../../src/core/contracts/net';
import { quat } from '../../src/core/math/quat';
import { v3 } from '../../src/core/math/vec3';
import { createBodySystem } from '../../src/sim/bodies/bodySystem';
import { utOfTick } from '../../src/sim/clock';
import { createIsland, type Island, type IslandDeps } from '../../src/sim/island';
import { makeOrbit, propagate } from '../../src/sim/orbit/kepler';
import { assembleVessel, seededCraftIds, type Vessel } from '../../src/sim/vessel';
import { flatTerrain } from '../../tests/unit/sim-world/helpers';
import { loadLibrary } from './realWorld';

const TICK0 = 112_588_900_008;
const VEHICLE = 'meridian-lunar';
const SPACING = 400;

const defs = await loadLibrary();
const system = createBodySystem(defs);
const deps: IslandDeps = { defs, system, terrain: flatTerrain(defs), rules: DEFAULT_UNIVERSE_RULES };
const earth = system.body('earth');
const radius = earth.radius + 400_000;
const speed = Math.sqrt(earth.mu / radius);
const orbit = makeOrbit('earth', earth.mu, { x: radius, y: 0, z: 0 }, { x: 0, y: speed, z: 0 }, utOfTick(TICK0));

function craft(id: string, place: number, stagesFired: number): Vessel {
  const vessel = assembleVessel(defs, VEHICLE, { stagesAlreadyFired: stagesFired, craft: { craftId: id, joinedTick: TICK0, ids: seededCraftIds() } });
  const at = propagate(orbit, utOfTick(TICK0) + (place * SPACING) / speed);
  vessel.r = at.r;
  vessel.v = at.v;
  vessel.q = quat.identity();
  vessel.hold = null;
  vessel.surface = 'none';
  vessel.anchor = null;
  return vessel;
}

function train(id: string, from: number, count: number): Island {
  const island = createIsland(deps, { id, tick: TICK0, bodyId: 'earth' });
  for (let k = 0; k < count; k++) island.add(craft(`m${String(from + k).padStart(6, '0')}`, from + k, 7));
  for (const m of island.members) island.settle(m.vessel.id);
  island.refreshMargins();
  return island;
}

const ms = (f: () => void): number => {
  const t0 = performance.now();
  f();
  return performance.now() - t0;
};

const sizes = process.argv.slice(2).map(Number).filter((n) => n > 0);
const SECONDS = 600;
// The fixed cost of a step: an island of one attended craft on rails.
const lone = createIsland(deps, { id: 'lone', tick: TICK0, bodyId: 'earth' });
lone.add(craft('lone', 0, 7), { pilot: 'p', attended: true });
lone.settle('lone');
for (let k = 0; k < 1200; k++) lone.step();
const loneStep = (ms(() => { for (let k = 0; k < 12_000; k++) lone.step(); }) / 12_000) * 1000;
console.log(`an island of one attended craft on rails: ${loneStep.toFixed(2)} us per step`);
console.log('| N | Armed | one island, stepped: us per step | us per member-second | tests / sweeps in 600 s | islands of ' + deps.rules.docking.islandVesselBudget + ', rails advances: us per member-second | one conic change, ms | a craft burning 20 s beside it: ms per second, ghosts made |');
console.log('|---|---|---|---|---|---|---|---|');
for (const n of sizes.length > 0 ? sizes : [1000, 10_000]) {
  const island = train('one', 0, n);
  const armed = island.members.filter((m) => m.mode === 'armed').length;
  for (let k = 0; k < 240; k++) island.step();
  const tests0 = island.counters.armedTests;
  const sweeps0 = island.counters.armedSweeps;
  const stepMs = ms(() => { for (let k = 0; k < SECONDS * 120; k++) island.step(); });
  const perStep = (stepMs / (SECONDS * 120)) * 1000;
  const perMemberSecond = (stepMs * 1000) / (n * SECONDS);
  const tests = island.counters.armedTests - tests0;
  const sweeps = island.counters.armedSweeps - sweeps0;
  // The same members as islands of the vessel budget, advanced on rails.
  const budget = deps.rules.docking.islandVesselBudget;
  const islands: Island[] = [];
  for (let from = 0; from < n; from += budget) islands.push(train(`i${from}`, from, Math.min(budget, n - from)));
  let advances = 0;
  let railsSweeps = 0;
  const railsMs = ms(() => {
    for (const isl of islands) {
      while (isl.tick < TICK0 + SECONDS * 120) {
        isl.advanceTo(TICK0 + SECONDS * 120);
        advances++;
      }
      railsSweeps += isl.counters.armedSweeps;
    }
  });
  // One member's conic change: off its conic, on a new one, Armed again at the next control tick.
  const ids = island.members.map((m) => m.vessel.id);
  let changes = 0;
  const changeMs = ms(() => {
    for (let k = 0; k < 20; k++) {
      const id = ids[Math.floor(((k + 0.5) / 20) * ids.length)]!;
      island.settle(id);
      island.refreshMargins();
      changes++;
    }
  });
  if (island.members.filter((m) => m.mode === 'armed').length !== armed) throw new Error('a member did not become Armed again');
  // An attended craft 1.2 km off the train's middle burns for 20 s.
  const ferry = craft('ferry', n / 2, 4);
  ferry.r = v3.add(ferry.r, { x: 0, y: 0, z: 1200 });
  island.add(ferry, { pilot: 'p', attended: true });
  island.settle('ferry');
  for (let k = 0; k < 24; k++) island.step();
  const quiet = ms(() => { for (let k = 0; k < 2400; k++) island.step(); });
  island.applyInput({ kind: 'controls', tick: island.tick, accountId: 'p', seq: 1, vesselId: 'ferry', controls: { pitch: 0, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 1 }, throttle: 0 }, sasHold: null });
  const sweeps1 = island.counters.armedSweeps;
  const tests1 = island.counters.armedTests;
  const burning = ms(() => { for (let k = 0; k < 2400; k++) island.step(); });
  if (island.member('ferry')!.mode !== 'integrated') throw new Error('the ferry is not integrated under translation');
  console.log(`| ${n} | ${armed} | ${perStep.toFixed(2)} | ${perMemberSecond.toFixed(4)} | ${tests} / ${sweeps} | ${((railsMs * 1000) / (n * SECONDS)).toFixed(4)} (${islands.length} islands, ${advances} advances, ${railsSweeps} sweeps, ${railsMs.toFixed(2)} ms) | ${(changeMs / changes).toFixed(2)} | ${((burning - quiet) / 20).toFixed(2)} (${island.counters.armedTests - tests1} tests, ${island.counters.armedSweeps - sweeps1} sweeps) |`);
}
