/**
 * What the pair pass costs (ARCHITECTURE 7.4, 29.2; docs/handoff/contact-docking.md section 3):
 *
 *  - one distance query between the colliders of two craft at arm's length (the trees, GJK);
 *  - `regime` for that pair per tick (the sweep and the advancement that finds it outside the margin);
 *  - one step of an island of N craft in a train on one low orbit, each `SPACING` m from the next, every
 *    craft integrated (attended): WITHOUT the pass (a hook that answers 'free' without looking: the island
 *    before this package), WITH the pass and no pair near, and WITH the pass and ONE pair resting in contact.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/contactCost.ts [N ...]     (default 2 8 64)
 */
import { DEFAULT_UNIVERSE_RULES } from '../../src/core/contracts/net';
import { quat } from '../../src/core/math/quat';
import { v3, type Vec3 } from '../../src/core/math/vec3';
import { createBodySystem } from '../../src/sim/bodies/bodySystem';
import { closestPair, collidersOf, newPairHit, queryCounters, resetQueryCounters } from '../../src/sim/vessel/collide/colliders';
import { makePairPass } from '../../src/sim/contact/pass';
import { poseBetween } from '../../src/sim/vessel/collide/vessels';
import { createIsland, type Island, type IslandDeps } from '../../src/sim/island';
import { assembleVessel, computeMassProps, seededCraftIds, type Vessel } from '../../src/sim/vessel';
import { flatTerrain } from '../../tests/unit/session/fixtures';
import { loadLibrary } from './realWorld';

const TICK0 = 112_588_900_005;
const SPACING = 60;
const STEPS = 2400;

const defs = await loadLibrary();
const system = createBodySystem(defs);
const deps: IslandDeps = { defs, system, terrain: flatTerrain(defs), rules: DEFAULT_UNIVERSE_RULES };
const earth = defs.bodies['earth']!;
const R = earth.radius + 400e3;
const speed = Math.sqrt(earth.mu / R);

function craft(vehicle: string, id: string, offset: Vec3, dv: Vec3 = v3.zero(), q = quat.identity()): Vessel {
  const v = assembleVessel(defs, vehicle, { stagesAlreadyFired: 4, craft: { craftId: id, ownerId: `owner-${id}`, joinedTick: TICK0, ids: seededCraftIds() } });
  v.r = v3.add({ x: R, y: 0, z: 0 }, offset);
  v.v = v3.add({ x: 0, y: speed, z: 0 }, dv);
  v.q = q;
  v.hold = null;
  v.surface = 'none';
  v.anchor = null;
  computeMassProps(v);
  return v;
}

const us = (t0: bigint, n: number): number => Number(process.hrtime.bigint() - t0) / 1000 / n;

// ---------------------------------------------------------------- one query, one regime decision
{
  // (A craft id is never 'a', the prefix of an assembly's vessel id: src/sim/vessel/ids.ts `assertIssuedCraftId`.)
  const a = craft('solstice-atoll', 'ca', v3.zero());
  const b = craft('solstice-kestrel', 'b', { x: 0, y: 4, z: 2.2 + 3.65 + 0.8 }, v3.zero(), quat.fromTo({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }));
  const A = collidersOf(a);
  const B = collidersOf(b);
  const pose = poseBetween(a, b);
  const hit = newPairHit();
  for (let n = 0; n < 2000; n++) closestPair(A, B, pose, Infinity, hit);
  resetQueryCounters();
  const N = 20000;
  let t0 = process.hrtime.bigint();
  for (let n = 0; n < N; n++) closestPair(A, B, pose, Infinity, hit);
  console.log(`closest pair of ${a.parts.length} x ${b.parts.length} parts (${A.pieces.length} x ${B.pieces.length} pieces) ${hit.dist.toFixed(3)} m apart: ${us(t0, N).toFixed(2)} us (${(queryCounters.nodePairs / N).toFixed(0)} node pairs, ${(queryCounters.piecePairs / N).toFixed(1)} piece pairs, ${(queryCounters.gjkIterations / N).toFixed(1)} GJK iterations)`);
  const pass = makePairPass(DEFAULT_UNIVERSE_RULES);
  for (let n = 0; n < 2000; n++) pass.regime({ vessel: a }, { vessel: b }, n);
  t0 = process.hrtime.bigint();
  let contact = 0;
  for (let n = 0; n < N; n++) if (pass.regime({ vessel: a }, { vessel: b }, n) === 'contact') contact++;
  console.log(`regime of that pair at rest 0.8 m apart: ${us(t0, N).toFixed(2)} us per tick (${contact} of ${N} 'contact')`);
  b.v = v3.add(b.v, { x: 0, y: 0, z: -0.1 });
  t0 = process.hrtime.bigint();
  for (let n = 0; n < N; n++) pass.regime({ vessel: a }, { vessel: b }, n);
  console.log(`regime of that pair closing at 0.1 m/s: ${us(t0, N).toFixed(2)} us per tick`);
  b.r = v3.add(b.r, { x: 0, y: 0, z: 200 });
  t0 = process.hrtime.bigint();
  for (let n = 0; n < N; n++) pass.regime({ vessel: a }, { vessel: b }, n);
  console.log(`regime of a pair 200 m apart (the sphere sweep alone): ${us(t0, N).toFixed(3)} us per tick`);
}

// ---------------------------------------------------------------------------- islands of N
function train(n: number, kind: 'off' | 'on' | 'contact'): Island {
  const island = createIsland(deps, { id: `cost-${n}`, tick: TICK0, bodyId: 'earth' });
  for (let i = 0; i < n; i++) {
    const id = `c${String(i).padStart(3, '0')}`;
    island.add(craft(i % 2 === 0 ? 'solstice-atoll' : 'solstice-kestrel', id, { x: 0, y: i * SPACING, z: 0 }), { attended: true });
  }
  if (kind === 'contact') {
    // One more ferry resting against the first station's wall.
    const ferry = craft('solstice-kestrel', 'zz-ferry', { x: 0, y: 4, z: 2.2 + 3.65 + 0.01 }, { x: 0, y: 0, z: -0.05 }, quat.fromTo({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }));
    island.add(ferry, { attended: true });
  }
  if (kind === 'off') island.setPairHook({ regime: () => 'free', solve: () => undefined });
  return island;
}

const sizes = process.argv.slice(2).map(Number).filter((x) => x > 0);
for (const n of sizes.length > 0 ? sizes : [2, 8, 64]) {
  const row: string[] = [];
  for (const kind of ['off', 'on', 'contact'] as const) {
    const island = train(n, kind);
    for (let i = 0; i < 240; i++) island.step();
    const sub0 = island.counters.pairSubsteps;
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < STEPS; i++) island.step();
    const per = us(t0, STEPS);
    row.push(`${kind} ${per.toFixed(1)} us/step (${(per / island.members.length).toFixed(2)} per vessel${kind === 'contact' ? `, ${((island.counters.pairSubsteps - sub0) / STEPS).toFixed(2)} vessels sub-stepped per tick` : ''})`);
  }
  console.log(`island of ${n}: ${row.join('; ')}`);
}
