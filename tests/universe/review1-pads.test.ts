/**
 * REVIEW 1 OF THE PACKAGE (docs/qa/v2/universe-directory.review-1.md), THE PAD FINDINGS, each as the reviewer's
 * scenario through the public surface (`Universe`), failing on the code the review read and passing on the fix,
 * with its mutation twin: finding 1 (every pad timer is its interval's own), 8 (the queue is served in order),
 * 12 (the estimate never promises less than what is booked, and says why it grew), 15 (a pad is not free while
 * anything rests inside its keep-out), 18 (a rules change and a withdrawn pad), 19 (`spawn` sweeps first).
 */
import { describe, expect } from 'vitest';
import type { PadClass } from '@/core/contracts/net';
import type { SpawnRequest } from '@/core/contracts/session';
import { CensusBook } from '@/universe/messages';
import { padsOf, withdrawPad } from '@/universe/pads';
import type { VehicleFacts } from '@/universe/records';
import { TPS, circular, pick, rig, rulesWith, type Rig } from './fixtures';
import { rule } from './mutation';
import { lookAtPads, padFaults, padWatch } from './padView';

const FACTS: Record<PadClass, VehicleFacts> = {
  light: { vehicleId: 'light-test', massKg: 50_000, diameter: 2, radius: 15, command: true },
  medium: { vehicleId: 'medium-test', massKg: 500_000, diameter: 8, radius: 30, command: true },
  heavy: { vehicleId: 'heavy-test', massKg: 2_500_000, diameter: 9.4, radius: 55, command: true },
};

/** The site with the most pads, and its pads by class. */
function siteOf(rg: Rig): { siteId: string; byClass: Record<PadClass, string[]> } {
  const pads = [...padsOf(rg.u).values()];
  const counts = new Map<string, number>();
  for (const p of pads) counts.set(p.siteId, (counts.get(p.siteId) ?? 0) + 1);
  const siteId = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0];
  const byClass: Record<PadClass, string[]> = { light: [], medium: [], heavy: [] };
  for (const p of pads) if (p.siteId === siteId) byClass[p.class].push(p.padId);
  return { siteId, byClass };
}

let reqId = 0;
function launch(rg: Rig, accountId: string, siteId: string, pad: string, cls: PadClass = 'light', slot: SpawnRequest['slot'] = { kind: 'live' }) {
  rg.u.connect(accountId);
  return rg.u.spawn(accountId, ++reqId, { vehicleId: 'x', site: siteId, pad, slot, name: 'Test' }, FACTS[cls]);
}

/** The vehicles that stand on a pad, by the clock they are on. */
const standingOn = (rg: Rig, padKey: string): string[] => [...rg.u.vessels.values()].filter((r) => r.pad === padKey).map((r) => `${r.id}@${r.clockId}`).sort();

describe('review 1, finding 1: every timer of a pad is its interval\'s own', () => {
  rule('pad.intervalTimers', 'a live seat and a cohort seat of ONE pad, neither flown to: each is rolled back after its own hold, and a later live spawn is the only vehicle on the pad', async () => {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const pad = byClass.light[0]!;
    const key = `${siteId}/${pad}`;
    const hold = rg.u.rules.pads.reservationHold;
    const watch = padWatch();
    const look = (): void => lookAtPads(rg.u, watch, 'finding 1');
    const ann = launch(rg, 'ann', siteId, pad);
    look();
    rg.wait(5);
    // bob takes THE SAME pad on the next cohort clock: one timetable, two clocks, both intervals alive now.
    const bob = launch(rg, 'bob', siteId, pad, 'light', { kind: 'cohort', tick: rg.u.liveTick() + rg.u.rules.time.cohortBucket * TPS });
    if (ann.state !== 'seated' || bob.state !== 'seated') throw new Error('not seated');
    expect(bob.padId).toBe(pad);
    expect(bob.clockId).not.toBe('live');
    look();
    rg.effects();
    rg.wait(hold - 5 - 1);
    look();
    expect(rg.u.vessels.has(ann.vesselId)).toBe(true);
    expect(rg.u.vessels.has(bob.vesselId)).toBe(true);
    // ann's hold ends 90 s after HER seat: she is rolled back and told; bob's seat stands for five seconds more.
    rg.wait(2);
    look();
    expect(rg.u.vessels.has(ann.vesselId)).toBe(false);
    expect(rg.u.vessels.has(bob.vesselId)).toBe(true);
    expect(pick(rg.effects(), 'padReleased')).toEqual([{ kind: 'padReleased', accountId: 'ann', siteId, padId: pad, reason: 'rolledBack' }]);
    rg.wait(5);
    look();
    expect(rg.u.vessels.has(bob.vesselId)).toBe(false);
    expect(pick(rg.effects(), 'padReleased')).toEqual([{ kind: 'padReleased', accountId: 'bob', siteId, padId: pad, reason: 'rolledBack' }]);
    expect(standingOn(rg, key)).toEqual([]);
    // The reviewer's 425 s: the pad is free on the live clock and carl's live spawn is the only vehicle on it.
    rg.wait(425 - hold - 6);
    look();
    expect(rg.u.padStates(siteId).find((p) => p.padId === pad)!.state).toBe('free');
    const carl = launch(rg, 'carl', siteId, pad);
    look();
    if (carl.state !== 'seated') throw new Error('carl not seated');
    expect(standingOn(rg, key)).toEqual([`${carl.vesselId}@live`]);
    expect([padFaults(watch, 'twoOnPad'), padFaults(watch, 'unflownPastHold'), padFaults(watch, 'stayPastCap')]).toEqual([0, 0, 0]);
  });

  rule('pad.intervalTimers', 'two flown seats of one pad on two clocks: each stay ends by its own deadline and its own up-time cap, and a grace of one is not the other\'s', async () => {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const pad = byClass.light[0]!;
    const p = rg.u.rules.pads;
    const ann = launch(rg, 'ann', siteId, pad);
    rg.u.flownTo('ann');
    rg.wait(5);
    const bucket = rg.u.rules.time.cohortBucket * TPS;
    // Two buckets ahead: ann's whole stay (maxStay + safing) lies before bob's interval.
    const bob = launch(rg, 'bob', siteId, pad, 'light', { kind: 'cohort', tick: rg.u.liveTick() + 2 * bucket });
    if (ann.state !== 'seated' || bob.state !== 'seated') throw new Error('not seated');
    expect(bob.padId).toBe(pad);
    rg.u.flownTo('bob');
    // bob's socket drops: HIS grace runs; ann's seat has none.
    rg.u.socketLost('bob');
    rg.effects();
    rg.wait(p.disconnectGrace + 1);
    expect(rg.u.vessels.has(bob.vesselId)).toBe(false);
    expect(rg.u.vessels.has(ann.vesselId)).toBe(true);
    expect(pick(rg.effects(), 'padReleased')).toEqual([expect.objectContaining({ accountId: 'bob', reason: 'rolledBack' })]);
    // ann's stay ends at HER deadline (she flew to the craft at her seat): maxStay of the pad's clock.
    rg.wait(p.maxStay - p.disconnectGrace - 5 - 3);
    expect(rg.u.vessels.has(ann.vesselId)).toBe(true);
    rg.wait(3);
    expect(rg.u.vessels.has(ann.vesselId)).toBe(false);
    expect(pick(rg.effects(), 'padReleased')).toEqual([expect.objectContaining({ accountId: 'ann', reason: 'rolledBack' })]);
  });
});

describe('review 1, finding 9: a vehicle on its pad does not leave the clock its pad is booked on', () => {
  rule('pad.noJump', 'seated and flown to: a jump to a tick, a jump onto a cohort clock, a hold and an ask-to-advance are refused on the pad; a rate request is answered 1x; a later cohort spawn is alone on the pad', async () => {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const pad = byClass.light[0]!;
    const key = `${siteId}/${pad}`;
    const ann = launch(rg, 'ann', siteId, pad);
    if (ann.state !== 'seated') throw new Error('not seated');
    rg.u.flownTo('ann');
    const cohort = rg.u.cohortClock(2);
    const live = rg.u.liveTick();
    // The reviewer's requests, each refused with the reason a player can read.
    const day = rg.u.timeRequest('ann', live, { kind: 'jumpToTick', tick: live + 86400 * TPS });
    expect(day).toMatchObject({ ok: false });
    expect(day.reason).toMatch(/On the pad/);
    const onto = rg.u.timeRequest('ann', live, { kind: 'jumpToClock', clockId: cohort.id });
    expect(onto).toMatchObject({ ok: false });
    expect(onto.reason).toMatch(/On the pad/);
    expect(rg.u.timeRequest('ann', live, { kind: 'hold', on: true })).toMatchObject({ ok: false });
    const rec = rg.u.vessel(ann.vesselId)!;
    expect(rec.clockId).toBe('live');
    expect(rec.pad).toBe(key);
    expect(rec.headTick).toBeLessThanOrEqual(rg.u.liveTick());
    // A rate request is not a way off the pad: 1x inside the launch range, the vehicle where it stood.
    const rate = rg.u.timeRequest('ann', live, { kind: 'setRate', warpIndex: 6 });
    expect(rate).toMatchObject({ ok: true, rate: 1 });
    expect(rg.u.vessel(ann.vesselId)!.pad).toBe(key);
    // bob's spawn on that cohort clock, asked onto the same pad, is seated there alone on its clock.
    const bob = launch(rg, 'bob', siteId, pad, 'light', { kind: 'cohort', tick: rg.u.tickOf(cohort) });
    if (bob.state !== 'seated') throw new Error('bob not seated');
    expect(bob.clockId).toBe(cohort.id);
    const onCohort = [...rg.u.vessels.values()].filter((r) => r.pad !== null && r.clockId === cohort.id).map((r) => `${r.id}@${r.pad}`);
    expect(onCohort).toEqual([`${bob.vesselId}@${siteId}/${bob.padId}`]);
  });

  rule('pad.leave', 'a pilot who leaves the craft on its pad gives the pad up: rolled back to the hangar at once, no debris, the pad free, the session told', async () => {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const pad = byClass.light[0]!;
    const ann = launch(rg, 'ann', siteId, pad);
    if (ann.state !== 'seated') throw new Error('not seated');
    rg.u.flownTo('ann');
    rg.effects();
    expect(rg.u.leave('ann')).toMatchObject({ ok: true });
    const fx = rg.effects();
    expect(rg.u.vessels.has(ann.vesselId)).toBe(false);
    expect([...rg.u.vessels.values()].filter((r) => r.pad !== null).map((r) => r.id)).toEqual([]);
    expect(pick(fx, 'padReleased')).toEqual([{ kind: 'padReleased', accountId: 'ann', siteId, padId: pad, reason: 'rolledBack' }]);
    expect(pick(fx, 'removed')).toContainEqual(expect.objectContaining({ vesselId: ann.vesselId, reason: 'rolledBack' }));
    expect(rg.u.passiveCount).toBe(0);
    expect(rg.u.padStates(siteId).find((p) => p.padId === pad)!.state).toBe('free');
    expect(rg.u.pilots.get('ann')).toMatchObject({ vesselId: null, clockId: null });
  });
});

describe('review 1, finding 8: the visible queue is served in order', () => {
  /** One usable heavy pad at the site (the others withdrawn), and a cohort seat on it that was never flown to: rolled back, it leaves a finished interval at ticks AHEAD of the live clock. Returns the rig 5 s of live time before those ticks end. */
  async function finishedAhead(): Promise<{ rg: Rig; siteId: string; pad: string }> {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const pad = byClass.heavy[0]!;
    for (const other of byClass.heavy.slice(1)) withdrawPad(rg.u, siteId, other);
    const bucket = rg.u.rules.time.cohortBucket;
    const hold = rg.u.rules.pads.reservationHold;
    const bob = launch(rg, 'bob', siteId, pad, 'heavy', { kind: 'cohort', tick: rg.u.liveTick() + bucket * TPS });
    if (bob.state !== 'seated') throw new Error('bob not seated');
    // The hold runs out: the cohort interval ends at the cohort's tick then, `bucket + hold` s ahead of where the live clock began.
    rg.wait(hold);
    expect(rg.u.vessels.has(bob.vesselId)).toBe(false);
    rg.wait(bucket - 5);
    rg.effects();
    return { rg, siteId, pad };
  }

  rule('queue.doneEnd', 'a finished interval is read by its end: a live request 5 s before those ticks end is told 5 s, and is seated when they have passed', async () => {
    const { rg, siteId, pad } = await finishedAhead();
    const ann = launch(rg, 'ann', siteId, pad, 'heavy');
    // The reviewer's run: "65 s" (one planning cycle from the finished interval's start, and a safing from now).
    expect(ann).toMatchObject({ state: 'queued', position: 1, etaSeconds: 5 });
    rg.wait(5);
    expect(pick(rg.effects(), 'seatResult')).toEqual([expect.objectContaining({ accountId: 'ann', ok: true, clockId: 'live' })]);
    expect(rg.u.pilots.get('ann')!.vesselId).not.toBeNull();
  });

  rule('queue.served', 'a request that arrives when the pad has become free by the passing of ticks does not go ahead of the one that waits: the first in the queue is seated, the newcomer queued behind', async () => {
    const { rg, siteId, pad } = await finishedAhead();
    expect(launch(rg, 'ann', siteId, pad, 'heavy')).toMatchObject({ state: 'queued', position: 1 });
    rg.effects();
    // Five seconds pass with nobody running the directory's timers (the host is busy, or nothing was due): carl asks.
    rg.time.advance(5000);
    const carl = launch(rg, 'carl', siteId, pad, 'heavy');
    // The reviewer's run: carl was seated at once on that pad, and ann after his unflown seat was rolled back, 95 s later.
    expect(carl).toMatchObject({ state: 'queued', position: 1 });
    expect(pick(rg.effects(), 'seatResult')).toEqual([expect.objectContaining({ accountId: 'ann', ok: true })]);
    expect(rg.u.pilots.get('ann')!.vesselId).not.toBeNull();
    expect(rg.u.pilots.get('carl')!.vesselId).toBeNull();
  });
});

describe('review 1, finding 19: the sweep runs first, before the answer', () => {
  rule('expiry.sweepFirst', 'with every pilot in the menu and no island, a census document and a spawn do not show or keep what is past its removal time', async () => {
    const e = rulesWith({ expiry: { debrisRetention: 600 } });
    for (const ask of ['census', 'spawn'] as const) {
      const rg = await rig(e);
      const { siteId, byClass } = siteOf(rg);
      rg.u.addPassive({ id: 'old', kind: 'debris', crafts: [{ craftId: 'old', parent: null, ownerId: null, vehicleId: 'x', name: 'old', command: false, station: false, advanceLimit: null, abandonedBy: null, joinedTick: rg.u.liveTick() }], tick: rg.u.liveTick(), bodyId: rg.earth, landed: false, r: circular(rg.mu, 8_000_000).r, v: circular(rg.mu, 8_000_000).v, radius: 2, massKg: 500 });
      rg.u.connect('zed');
      rg.u.sweep();
      // Nobody asks for twenty minutes (no host upkeep, no timer): the debris is past its 600 s.
      rg.time.advance(1_200_000);
      expect(rg.u.vessels.has('old')).toBe(true);
      if (ask === 'census') {
        const doc = new CensusBook(rg.u, 2, 16).snapshot(rg.earth);
        expect(doc.entries.map((x) => x.vesselId)).not.toContain('old');
      } else launch(rg, 'zed', siteId, byClass.light[0]!);
      expect(rg.u.vessels.has('old')).toBe(false);
    }
  });
});
