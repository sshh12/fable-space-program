/**
 * THE RATE CHANGE's LEAD ON A SHARED UNIVERSE (request universe-directory-49 B; the lead's answer to request lead-20: "in a
 * shared universe a change of a clock's rate takes effect a stated lead after it is decided"; `UniverseRules.time.
 * rateChangeLead`, 0.25 s; `ClockRec.pending`, the clock's word `ClockState.pending`). Switch `rate.lead`.
 *
 * THE SCENE: Ann seated in her ferry on a host AND a directory of a shared universe (the server's shape: `HostOptions.shared`,
 * `UniverseDeps.shared`), the stream of protocol 11 carrying inputs, her replica fed it alone (./replica.ts, landing by the
 * canonical cut). Flown in passes of a control tick of up-time.
 *
 *   the word and the input   at her request of 2x (decided at up-time u, her clock at tick t, 1x) the clock's record and
 *                            its word state ONE pending change - its tick the old schedule's tick at u + 250 ms, its
 *                            up-time the instant the old schedule first reads that tick, its rate 2 - and the stream
 *                            carries the `rate` input QUEUED at that tick (`ahead` = that tick less the island's)
 *   the change at its tick   until up-time reaches it the clock runs at 1x and the island's rate is 1; the island stands
 *                            at the change's tick with rate 2 applied there, and her replica with it; the schedule is
 *                            anchored again at the change (tick0 the change's tick, the anchor its up-time, rate 2,
 *                            nothing pending) and the word says so
 *   a second decision        3x asked, then 1x before the 3x takes effect: the 3x is REPLACED, and its queued input is
 *                            SUPERSEDED by one of its stamp restating 2x - the island stays at 2 through that tick; the
 *                            1x takes effect at its own decision + lead
 *   no lead                  the same request on a directory and host that are not shared (a `LocalSession`'s shape):
 *                            nothing pending, the rate in force where it is decided (today's schedule to the bit)
 * Her replica is the island's replicated hash at every pass end throughout.
 */
import { describe, expect } from 'vitest';
import { WARP_LEVELS } from '@/core/contracts/defs';
import { clockTickAt, clockUpMsAt } from '@/core/contracts/universe';
import type { IslandInput } from '@/sim/island';
import { decodeIslandInput } from '@/sim/island/codec';
import { clockMessageOf } from '@/universe/messages';
import { FERRY, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';
import { messagesOver } from './portRig';
import { Replica } from './replica';

const PASS_MS = 1000 / 30;

interface Scene {
  rg: HostRig;
  ann: Replica;
  /** The rate inputs carried to Ann's session so far: their stamp, their route and their rate. */
  rates: { tick: number; ahead: number; rate: number }[];
  pass(): Promise<void>;
  islandRate(): number;
  islandTick(): number;
}

async function scene(shared: boolean): Promise<Scene> {
  const rg = await hostRig(undefined, { recordOps: true, padDuties: false, shared, sharedDirectory: shared });
  const feed = messagesOver(rg.host, rg.u, { carryInputs: true });
  rg.parked('alpha', 'ann', 0, undefined, FERRY);
  rg.seat('ann', 'alpha');
  // (Her first request, 2x, takes her off the live clock onto a private clock of her own - a fork: an island of its own,
  // whose bytes her replica is sent when it is opened - and the case's decisions are made on that clock at 2x, after the
  // first change has taken effect, with her replica holding its island: what is queued in it from then on is carried.)
  expect(rg.u.timeRequest('ann', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) }).ok).toBe(true);
  rg.host.settle();
  await rg.fly(2);
  const own = rg.u.clocks.get(rg.u.pilots.get('ann')!.clockId!)!;
  expect([own.kind, own.rate, own.pending ?? null], 'her own clock at 2x, nothing pending').toEqual(['private', 2, null]);
  const ann = new Replica(rg, feed, 'ann');
  ann.cut = 'canonical';
  const rates: Scene['rates'] = [];
  const take = (): void => {
    for (const m of ann.sync()) {
      if (m.type !== 'islandOp' || m.body.op !== 'input') continue;
      const input = decodeIslandInput(m.body.input) as IslandInput;
      if (input.kind === 'rate') rates.push({ tick: m.tick, ahead: m.body.ahead, rate: input.rate });
    }
  };
  take();
  const h = (): NonNullable<ReturnType<typeof rg.host.islandOfMember>> => rg.host.islandOfMember('alpha')!;
  let slice = 0;
  return {
    rg,
    ann,
    rates,
    pass: async () => {
      rg.time.advance(slice++ % 3 === 2 ? 34 : 33);
      await rg.host.runAwaited({ upMs: rg.time.upMs() });
      take();
      expect(ann.island!.tick, 'Ann\'s replica stands where the island does').toBe(h().island.tick);
      expect(ann.island!.replicatedHash(), `Ann's replica at ${h().island.tick}`).toBe(h().island.replicatedHash());
    },
    islandRate: () => h().island.rate,
    islandTick: () => h().island.tick,
  };
}

const ask = (rg: HostRig, rate: number): void => {
  const answer = rg.u.timeRequest('ann', rg.u.tickOf(rg.u.clocks.get(rg.u.pilots.get('ann')!.clockId!)!), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(rate as (typeof WARP_LEVELS)[number]) });
  expect(answer.ok, JSON.stringify(answer)).toBe(true);
  rg.host.settle();
};

const clockOf = (rg: HostRig) => rg.u.clocks.get(rg.u.pilots.get('ann')!.clockId!)!;

describe('the rate change\'s lead on a shared universe (request universe-directory-49 B, lead-20)', () => {
  rule('rate.lead', 'A CHANGE OF RATE ON A SHARED UNIVERSE: the word\'s pending change and the carried input name one tick a lead after the decision; the change at that tick, the schedule anchored again after it; a second decision replaces the first and supersedes its input; Ann\'s replica the island at every pass end', async () => {
    const s = await scene(true);
    const { rg } = s;
    const lead = rg.u.rules.time.rateChangeLead;
    // THE DECISION: 4x (the physics warp's top), at up-time u, her clock at 2x.
    const u = rg.time.upMs();
    ask(rg, 4);
    const c = clockOf(rg);
    expect(c.rate, 'the rate in force until the change').toBe(2);
    const p = c.pending!;
    expect(p, 'a pending change').toBeTruthy();
    const old = { tick0: c.tick0, anchorUpMs: c.anchorUpMs, rate: 2, untilTick: null };
    expect(p.tick, 'its tick: the old schedule\'s at u + lead').toBe(clockTickAt(old, u + lead * 1000));
    expect(p.upMs, 'its up-time: the instant the old schedule first reads that tick').toBe(clockUpMsAt(old, p.tick));
    expect(p.upMs).toBeLessThanOrEqual(u + lead * 1000);
    expect(p.rate).toBe(4);
    expect(clockTickAt(c, p.upMs), 'one instant').toBe(p.tick);
    // THE WORD SAYS IT, and the stream carries the rate input queued at its tick.
    expect(clockMessageOf(rg.u, 'ann', 'own')!.clock.pending).toEqual(p);
    await s.pass();
    const carried = s.rates.filter((r) => r.rate === 4);
    expect([...new Set(carried.map((r) => r.tick))], 'the carried rate input stamped at the change\'s tick').toEqual([p.tick]);
    expect(carried[0]!.ahead, 'queued: the island stood short of the change').toBeGreaterThan(0);
    // THE CHANGE AT ITS TICK: 2x up to it, 4 from it; then the schedule anchored again there.
    while (rg.time.upMs() < p.upMs) {
      expect(s.islandRate(), `the island's rate before the change (at ${s.islandTick()})`).toBe(s.islandTick() >= p.tick ? 4 : 2);
      expect(clockTickAt(clockOf(rg), rg.time.upMs())).toBeLessThan(p.tick);
      await s.pass();
    }
    for (let k = 0; k < 6; k++) await s.pass();
    const after = clockOf(rg);
    expect([after.tick0, after.anchorUpMs, after.rate, after.pending ?? null], 'anchored again at the change').toEqual([p.tick, p.upMs, 4, null]);
    expect(clockMessageOf(rg.u, 'ann', 'own')!.clock.pending).toBeNull();
    expect(s.islandRate()).toBe(4);
    expect(s.ann.island!.rate, 'her replica took the change at its tick').toBe(4);
    // A SECOND DECISION BEFORE THE FIRST TAKES EFFECT: 3x, then 1x a few passes later.
    ask(rg, 3);
    const first = clockOf(rg).pending!;
    expect(first.rate).toBe(3);
    await s.pass();
    await s.pass();
    ask(rg, 1);
    const second = clockOf(rg).pending!;
    expect(second.rate, 'the second replaces the first').toBe(1);
    expect(second.tick).toBeGreaterThan(first.tick);
    await s.pass();
    // THE FIRST's INPUT SUPERSEDED: a second rate input of its stamp restating 4x, carried after it.
    const atFirst = s.rates.filter((r) => r.tick === first.tick).map((r) => r.rate);
    expect([atFirst[0], atFirst.at(-1)], `the inputs stamped at the first change's tick (${atFirst.join(', ')}): its own, and last the one restating the rate in force`).toEqual([3, 4]);
    while (s.islandTick() < second.tick + 8) {
      if (s.islandTick() >= first.tick && s.islandTick() < second.tick) expect(s.islandRate(), `at ${s.islandTick()}: the replaced change never took effect`).toBe(4);
      await s.pass();
    }
    expect(s.islandRate()).toBe(1);
    expect(clockOf(rg).rate).toBe(1);
    expect(clockOf(rg).pending ?? null).toBeNull();
    rg.host.dispose();
  }, 120_000);

  rule('rate.lead', 'NO LEAD WHERE THE UNIVERSE IS NOT SHARED (a LocalSession\'s shape): the rate in force where it is decided, nothing pending; and on a shared one the lead is there', async () => {
    const local = await scene(false);
    ask(local.rg, 4);
    const c = clockOf(local.rg);
    expect([c.rate, c.pending ?? null]).toEqual([4, null]);
    expect(clockMessageOf(local.rg.u, 'ann', 'own')!.clock.pending).toBeNull();
    local.rg.host.dispose();
    const shared = await scene(true);
    ask(shared.rg, 4);
    expect(clockOf(shared.rg).pending?.rate ?? null, 'a shared universe states the change pending').toBe(4);
    shared.rg.host.dispose();
  }, 60_000);
});
