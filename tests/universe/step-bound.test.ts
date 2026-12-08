/**
 * THE RULES' BOUND OF AN ISLAND'S WORK ON A HOST OF A SHARED UNIVERSE (request universe-directory-36; the lead's
 * decision of 2026-12-08: the number is a rules field, `contact.islandWorkPerTick`, read by every host of a shared
 * universe and by no `LocalSession`; `HostOptions.shared`, switches `host.work.rules` and `host.work.pairs`).
 *
 * THE SCENES are the review's two of finding [5] (tools/sim/pileCost.ts `PILE_SCENES=review`), entered by value on a
 * host beside Ann's capsule, 60 m ahead of it: its 400 pieces of debris 8 m apart (the 10 m panels in each other:
 * the island's own backstop welds them at the first control tick), and its 200 pieces each LAUNCHED AS A CRAFT
 * (nobody's debris: nothing may be welded; 3,452 units of work a step against the rules' 69 a tick). Bob sits in
 * his ferry 30 km away: a second island with a pilot. Passes at the server's control rate (4 ticks: 33.3 ms), the
 * rules' number as it stands, nothing passed by the caller.
 *
 *   on time         Bob's island stands at its due tick after every pass and is never behind (counts, no clock)
 *   bounded         Ann's island is behind (U18 overload, told), it never makes more than one step a pass while a
 *                   step costs more than a pass's allowance, never less than one, and every pass's work is within
 *                   its allowance and one step; its lag is stated
 *   replay          the island replayed from its checkpoint and journal is the live island
 */
import { describe, expect } from 'vitest';
import { CONTROL_TICK_STEPS } from '@/core/contracts/sim';
import { Prng } from '@/core/math/hash';
import { v3 } from '@/core/math/vec3';
import { replayJournal, workOf } from '@/universe/host';
import { TPS } from '@/universe/records';
import { debrisOf, shedPieces } from '../unit/docking/wreckScenes';
import { controls, setup } from '../unit/sim-island/helpers';
import { CAPSULE, FERRY, hostRig } from './hostRig';
import { rule } from './mutation';

const PASS_MS = (CONTROL_TICK_STEPS * 1000) / TPS;

interface Pass {
  /** Ann's island: its tick before and after the call, the tick it was due at, the work and the steps of the call, its members, whether it is behind. */
  before: number;
  tick: number;
  due: number;
  work: number;
  steps: number;
  members: number;
  behind: boolean;
  /** Bob's island after the call: its tick and the tick it was due at, whether it is behind. */
  bob: { tick: number; due: number; behind: boolean };
}

interface Flight {
  passes: Pass[];
  perTick: number;
  clockText: string | null;
  live: string;
  replayed: string;
}

async function flight(scene: 'pieces' | 'craft', passes: number): Promise<Flight> {
  const rg = await hostRig(undefined, { recordOps: true, padDuties: false, shared: true });
  rg.ship('alpha', 'ann', v3.zero(), v3.zero(), CAPSULE);
  rg.parked('gamma', 'bob', 30_000, undefined, FERRY);
  // THE REVIEW'S LATTICE (pileCost.ts `lattice`): ten by ten by as many layers as it takes, 8 m apart, the builders' drift and spin.
  const light = shedPieces(setup(rg.defs)).filter((p) => p.mp.mass <= 5000);
  const rng = new Prng(2026);
  const count = scene === 'craft' ? 200 : 400;
  const speed = Math.sqrt(rg.mu / rg.leo);
  for (let k = 0; k < count; k++) {
    const at = { x: 8 * (k % 10), y: 60 + 8 * (Math.floor(k / 10) % 10), z: 8 * Math.floor(k / 100) };
    const name = scene === 'craft' ? 'ship' : 'wreck';
    const dv = { x: 0.6 * (rng.next() - 0.5), y: 0.6 * (rng.next() - 0.5), z: 0.6 * (rng.next() - 0.5) };
    const spin = { x: 0.2 * (rng.next() - 0.5), y: 0, z: 0.2 * (rng.next() - 0.5) };
    const v = debrisOf(light[k % light.length]!, `${name}-${String(k).padStart(3, '0')}`, v3.zero(), dv, spin);
    v.r = v3.add({ x: rg.leo, y: 0, z: 0 }, at);
    v.v = v3.add({ x: 0, y: speed, z: 0 }, dv);
    if (scene === 'craft') {
      v.crafts[0]!.parent = null;
      v.crafts[0]!.craftId = `${name}${k}`;
      v.id = `${name}${k}`;
    }
    rg.host.enter(v, rg.earth, rg.u.liveTick());
  }
  const a = rg.seat('ann', 'alpha');
  const b = rg.seat('bob', 'gamma');
  // BOB FLIES (a tenth of his throttle): his island is integrated at every tick and never rests, so "at its due tick" is a step at every tick.
  expect(rg.host.input('bob', { kind: 'controls', vesselId: 'gamma', controls: controls({ throttle: 0.1 }), sasHold: null }).acceptance.accepted).toBe(true);
  const checkpoint = rg.host.checkpoint(a.islandId)!;
  const contact = rg.u.rules.contact;
  const out: Flight = { passes: [], perTick: contact.islandWorkPerTick, clockText: null, live: '', replayed: '' };
  for (let k = 0; k < passes; k++) {
    const h = rg.host.islands.get(a.islandId);
    if (!h) throw new Error(`pass ${k}: Ann's island ${a.islandId} is gone`);
    const work = workOf(h.island, contact);
    const steps = h.island.counters.steps;
    const before = h.island.tick;
    rg.time.advance(PASS_MS);
    const plans = await rg.host.runAwaited({ upMs: rg.time.upMs() });
    const plan = plans.find((p) => p.islandId === a.islandId)!;
    const hb = rg.host.islands.get(b.islandId)!;
    const planB = plans.find((p) => p.islandId === b.islandId)!;
    out.passes.push({ before, tick: h.island.tick, due: plan.dueTick, work: workOf(h.island, contact) - work, steps: h.island.counters.steps - steps, members: h.island.members.length, behind: h.behind, bob: { tick: hb.island.tick, due: planB.dueTick, behind: hb.behind } });
  }
  // WHAT ANN IS TOLD (U18): the notice of her island's falling behind, as the directory said it to her.
  const told = (rg.seen as readonly { kind: string; notice?: string; text?: string; accountIds?: readonly string[] }[]).find((e) => e.kind === 'notice' && e.notice === 'behind' && e.accountIds?.includes('ann'));
  out.clockText = told?.text ?? null;
  const h = rg.host.islands.get(a.islandId)!;
  out.live = h.island.hash();
  out.replayed = replayJournal(rg.host.islandDeps, checkpoint.bytes, rg.host.journalOf(a.islandId, checkpoint.journalIndex)).hash();
  rg.host.dispose();
  return out;
}

/** What every flight holds: Bob on time at every pass, Ann's work within its allowance and one step, at least one step a pass while she is short, the replay the live island. */
function holds(f: Flight, stepWork: number): void {
  for (const [k, p] of f.passes.entries()) {
    expect(p.bob, `pass ${k}: Bob's island at its due tick, not behind`).toEqual({ tick: p.bob.due, due: p.bob.due, behind: false });
    expect(p.work, `pass ${k}: the work of Ann's island within its allowance and one step`).toBeLessThanOrEqual(f.perTick * Math.max(1, p.due - p.before) + stepWork);
    if (p.before < p.due) expect(p.steps, `pass ${k}: at least one step`).toBeGreaterThanOrEqual(1);
  }
  expect(f.replayed).toBe(f.live);
}

/** How far Ann's island stands behind the live clock after each pass, ticks (Bob's island holds the live clock; both began at one tick): what the hand-off states. */
const lags = (f: Flight): string => f.passes.map((p) => `${p.bob.tick - p.tick}`).join(' ');

describe('the rules\' bound of an island\'s work on a host of a shared universe (request universe-directory-36)', () => {
  rule(['host.work.rules', 'host.work.pairs'], 'THE REVIEW\'S 200 CRAFT IN ONE PILE BESIDE A SECOND ISLAND: on a shared host, by the rules\' number, Ann\'s island makes one step a pass (a step of the pile is more work than a pass allows), is behind and told; Bob\'s island is at its due tick after every pass; the replay is the live island', async () => {
    const f = await flight('craft', 30);
    const pile = f.passes.findIndex((p) => p.members >= 201);
    expect(pile, 'the pass the pile is admitted').toBeGreaterThanOrEqual(0);
    const fell = f.passes.findIndex((p) => p.behind);
    expect(fell, 'the pass Ann\'s island fell behind in').toBeGreaterThanOrEqual(pile);
    console.log(`step-bound, the 200 craft: admitted at pass ${pile}, behind from pass ${fell}; work a pass ${f.passes.map((p) => p.work).join(' ')}; steps a pass ${f.passes.map((p) => p.steps).join(' ')}; lag after each pass, ticks: ${lags(f)}`);
    expect(f.clockText).toBe('Behind: this island cannot hold real time');
    // ONE STEP A PASS from the pile on: a step of it is 201 vessel steps and about 100 pairs (3,452 units) where a pass allows 69 a tick.
    for (const p of f.passes.slice(fell)) expect(p.steps).toBeLessThanOrEqual(1);
    holds(f, Math.max(...f.passes.map((p) => (p.steps > 0 ? p.work / p.steps : 0))));
  }, 600_000);

  rule('host.work.rules', 'THE REVIEW\'S 400 PIECES BESIDE A SECOND ISLAND: welded by the island\'s own backstop at its first control tick, what is left still costs more than the rules allow a tick, and Ann\'s island is behind while Bob\'s is at its due tick after every pass; the replay is the live island', async () => {
    const f = await flight('pieces', 30);
    const fell = f.passes.findIndex((p) => p.behind);
    expect(fell, 'the pass Ann\'s island fell behind in').toBeGreaterThanOrEqual(0);
    console.log(`step-bound, the 400 pieces: behind from pass ${fell}; members ${f.passes.map((p) => p.members).join(' ')}; work a pass ${f.passes.map((p) => p.work).join(' ')}; steps a pass ${f.passes.map((p) => p.steps).join(' ')}; lag after each pass, ticks: ${lags(f)}`);
    expect(f.clockText).toBe('Behind: this island cannot hold real time');
    holds(f, Math.max(...f.passes.map((p) => (p.steps > 0 ? p.work : 0))));
  }, 600_000);
});
