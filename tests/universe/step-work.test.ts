/**
 * AN ISLAND'S STEP IS BOUNDED BY ITS HOST BY COUNTS THE ISLAND REPORTS, NEVER BY A CLOCK (request
 * universe-directory-36; review 1's finding 5; `RunOptions.workPerTick`, switch `host.work`).
 *
 * The island cannot bound its own step in time (a clock is no input of a deterministic island), and its cost
 * backstop bounds pairs, not time. THE HOST CAN: a caller of the executor gives each island, for every tick it is
 * asked to go in a call, so much WORK, counted by the island itself (`workOf`: the vessel steps it integrated on
 * the free, the probe and the pair-sub-stepped paths, its `counters`); an island that needs more is BEHIND by the
 * rule that exists (U18 'overload': it dilates and its pilots are told), every other island holds its clock.
 *
 * THE SCENE (tests/universe/weld-rows.test.ts's): Ann's ferry is hit at 150 m/s by another and both break into a
 * wreck of fourteen members, which then costs 14 vessel steps a tick where the two ferries cost 2; Bob sits in his
 * ferry 30 km away. Passes of 100 ms, each island given 20 units a tick (in the rules' units of cost since request
 * universe-directory-49 C, `workBetween`: the two ferries' step weighs 8.2 - the step 4.6 and two free vessel steps of
 * 1.8 - the wreck's at least 29.8; it was 6 of F17's count, a vessel step one).
 *
 *   the bound        before the hit Ann's island holds its clock; from the hit it is behind, every call's work
 *                    within its allowance and one step more (a step is never cut), and it is told so; Bob's
 *                    island holds its clock throughout.
 *   counts, no clock the same flight flown again falls behind at the same pass and the same tick, and its island
 *                    is the same to the hash at every pass; the island replayed from its checkpoint and journal is
 *                    the live one.
 */
import { describe, expect } from 'vitest';
import { DEFAULT_UNIVERSE_RULES } from '@/core/contracts/net';
import { replayJournal, workOf } from '@/universe/host';
import { FERRY, hostRig } from './hostRig';
import { rule } from './mutation';

const WORK_PER_TICK = 20;
const PASSES = 30;

interface Flight {
  /** Per pass: Ann's island's tick before and after the call, the tick it was due at, the work of the call, whether it is behind, its hash. */
  passes: { before: number; tick: number; due: number; live: number; work: number; steps: number; behind: boolean; hash: string }[];
  bobBehind: boolean;
  clockText: string | null;
  replayed: string;
  live: string;
}

async function flight(): Promise<Flight> {
  const rg = await hostRig(undefined, { recordOps: true, padDuties: false });
  rg.parked('alpha', 'ann', 0, undefined, FERRY);
  rg.parked('beta', null, 60, undefined, FERRY, -150);
  rg.parked('gamma', 'bob', 30_000, undefined, FERRY);
  const a = rg.seat('ann', 'alpha');
  const b = rg.seat('bob', 'gamma');
  const checkpoint = rg.host.checkpoint(a.islandId)!;
  const out: Flight = { passes: [], bobBehind: false, clockText: null, replayed: '', live: '' };
  for (let k = 0; k < PASSES; k++) {
    const h = rg.host.islands.get(a.islandId)!;
    const work = workOf(h.island, rg.u.rules.contact);
    const steps = h.island.counters.steps;
    const before = h.island.tick;
    rg.time.advance(100);
    const plans = await rg.host.runAwaited({ upMs: rg.time.upMs() }, { workPerTick: WORK_PER_TICK });
    const plan = plans.find((p) => p.islandId === a.islandId)!;
    out.passes.push({ before, tick: h.island.tick, due: plan.dueTick, live: rg.u.liveTick(), work: workOf(h.island, rg.u.rules.contact) - work, steps: h.island.counters.steps - steps, behind: h.behind, hash: h.island.hash() });
    if (rg.host.islands.get(b.islandId)!.behind) out.bobBehind = true;
  }
  const ann = rg.u.pilots.get('ann')!;
  out.clockText = rg.u.clocks.get(ann.clockId!)?.limitedBy?.text ?? null;
  const h = rg.host.islands.get(a.islandId)!;
  out.live = h.island.hash();
  out.replayed = replayJournal(rg.host.islandDeps, checkpoint.bytes, rg.host.journalOf(a.islandId, checkpoint.journalIndex)).hash();
  rg.host.dispose();
  return out;
}

describe('an island\'s step is bounded by its host by counts (request universe-directory-36)', () => {
  rule('host.work', 'A WRECK THAT COSTS MORE THAN ITS HOST GIVES IT FALLS BEHIND, BY COUNTS: from the hit Ann\'s island is behind (U18 overload, told), each call within its work and one step; Bob\'s island holds its clock; flown again it falls behind at the same pass and tick, the same island to the hash at every pass, and the island replayed from its journal is the live one', async () => {
    const one = await flight();
    // BEFORE THE HIT the island holds its clock (two ferries: 2 vessel steps a tick).
    expect(one.passes[0]!.behind).toBe(false);
    const fell = one.passes.findIndex((p) => p.behind);
    expect(fell, 'the pass the wreck fell behind in').toBeGreaterThan(0);
    // (The work bound keeps a bucket, request -36 as the lead decided it: a pass in which the wreck does not step has its
    // clock re-measured and the next holds it again, so `behind` alternates; WHAT HOLDS is that from the hit on the
    // island never stands at the live clock again.)
    expect(one.passes.slice(fell).every((p) => p.tick < p.live)).toBe(true);
    expect(one.clockText).toBe('Behind: this island cannot hold real time');
    // EVERY CALL WITHIN ITS ALLOWANCE AND ONE STEP: the wreck's step is the step and 14 vessel steps, each at least a free
    // one (and its pair sub-steps dearer, `workBetween`); the allowance a call is WORK_PER_TICK a tick asked. Behind, it
    // goes fewer ticks than it is asked.
    const stepWork = Math.max(...one.passes.map((p) => (p.steps > 0 ? p.work / p.steps : 0)));
    const contact = DEFAULT_UNIVERSE_RULES.contact;
    expect(stepWork).toBeGreaterThanOrEqual(contact.workPerStep + 14 * contact.workPerFreeStep);
    for (const [k, p] of one.passes.entries()) expect(p.work, `pass ${k}`).toBeLessThanOrEqual(WORK_PER_TICK * Math.max(1, p.due - p.before) + stepWork + 1e-6);
    const last = one.passes[one.passes.length - 1]!;
    expect(last.tick).toBeLessThan(last.live);
    expect(one.bobBehind).toBe(false);
    // COUNTS, NO CLOCK: the same flight again decides the same at the same tick, and is the same island at every pass.
    const two = await flight();
    expect(two.passes.map((p) => `${p.tick} ${p.work} ${p.behind} ${p.hash}`)).toEqual(one.passes.map((p) => `${p.tick} ${p.work} ${p.behind} ${p.hash}`));
    // The island's journal holds its steps: replayed from its checkpoint it is the live island.
    expect(one.replayed).toBe(one.live);
  }, 180_000);
});
