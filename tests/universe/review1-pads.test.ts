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

/**
 * REVIEW 1, FINDING 12 (lead decision F12; D13 replaced): the reviewer's run. Every heavy pad of the site taken
 * and flown to; one more request at 10 s. Under D13 it was told "140 s", nothing for 150 s, then "20 s" every
 * 40 s until it was seated after 290 s. What a waiting player is promised now: NO QUOTE IS EVER PASSED WITHOUT A
 * LATER ONE, WITH ITS REASON, HAVING BEEN SENT FIRST.
 */
describe('review 1, finding 12: the estimate of the queue never promises less than what is booked', () => {
  type Told = { atWallMs: number; readyWallMs: number; etaSeconds: number; reason: { kind: string; seconds: number } | null };

  /** The reviewer's run, second by second, until the request is seated: every message it was sent, and the checks of the promise at every second. */
  async function run(enginesRun: boolean, othersAt: readonly number[] = []): Promise<{ told: Told[]; seatedAfter: number; rg: Rig; start: number }> {
    const rg = await rig();
    const { siteId, byClass } = siteOf(rg);
    const start = rg.time.wallMs();
    const occupants: string[] = [];
    for (const [i, pad] of byClass.heavy.entries()) {
      const a = launch(rg, `h${i}`, siteId, pad, 'heavy');
      if (a.state !== 'seated') throw new Error('not seated');
      rg.u.flownTo(`h${i}`);
      occupants.push(a.vesselId);
    }
    rg.wait(10);
    rg.effects();
    const first = launch(rg, 'late', siteId, byClass.heavy[0]!, 'heavy');
    expect(first).toMatchObject({ state: 'queued', position: 1, etaSeconds: rg.u.rules.pads.meanCycle - 10, reason: null });
    const told: Told[] = [];
    let seatedAfter = -1;
    const take = (): void => {
      for (const e of rg.effects()) {
        if (e.kind === 'spawnQueued' && e.accountId === 'late') told.push({ atWallMs: rg.time.wallMs(), readyWallMs: rg.time.wallMs() + e.etaSeconds * 1000, etaSeconds: e.etaSeconds, reason: e.reason });
        if (e.kind === 'seatResult' && e.accountId === 'late' && e.ok && seatedAfter < 0) seatedAfter = (rg.time.wallMs() - start) / 1000;
      }
    };
    take();
    expect(told).toHaveLength(1);
    for (let s = 0; s < 900 && seatedAfter < 0; s++) {
      rg.wait(1);
      // (Engines that run on every pad: each island reports its vehicle as integrated, and each stay is extended once.)
      if (enginesRun) for (const id of occupants) if (rg.u.vessels.has(id)) rg.u.vessel(id)!.integrated = true;
      // (More requests, behind the first.)
      const at = othersAt.indexOf((rg.time.wallMs() - start) / 1000);
      if (at >= 0) expect(launch(rg, `later${at}`, siteId, byClass.heavy[0]!, 'heavy')).toMatchObject({ state: 'queued', position: 2 + at });
      take();
      if (seatedAfter >= 0) break;
      // THE PROMISE: the quote in force has not been passed. When its time came, a later one had replaced it.
      const quote = told.at(-1)!;
      expect(rg.time.wallMs(), `at ${(rg.time.wallMs() - start) / 1000} s the request still waits and the last quote, made at ${(quote.atWallMs - start) / 1000} s, was ${quote.etaSeconds} s`).toBeLessThanOrEqual(quote.readyWallMs + 1000 / TPS);
    }
    return { told, seatedAfter, rg, start };
  }

  rule(['queue.booked', 'queue.reason'], 'the reviewer\'s run: the fifth request is told 140 s; when that time comes it is told the end of what is BOOKED (the stay cap and the safing: 170 s more) and WHY (padOccupied), and it is seated inside that quote; every quote that grew carried its reason and the seconds it added', async () => {
    const { told, seatedAfter, rg, start } = await run(false);
    const p = rg.u.rules.pads;
    // Seated when the stay cap rolled the first pad back: 300 s after the seats (D13 told "20 s" four times on the way).
    expect(seatedAfter).toBe(p.maxStay);
    expect(told.map((t) => [Math.round(t.etaSeconds), t.reason?.kind ?? null, t.reason ? Math.round(t.reason.seconds) : null])).toEqual([
      [p.meanCycle - 10, null, null],
      // At 150 s, the moment the first quote names: the booked end is 300 + 20 s after the seats.
      [p.maxStay + p.safingTime - p.meanCycle, 'padOccupied', p.maxStay + p.safingTime - p.meanCycle],
    ]);
    // The second quote was made when the first one's time came, not after it.
    expect(told[1]!.atWallMs).toBeLessThanOrEqual(told[0]!.readyWallMs + 1000 / TPS);
    for (let i = 1; i < told.length; i++) {
      const grown = told[i]!.readyWallMs - told[i - 1]!.readyWallMs;
      if (grown > 1000 / TPS) {
        expect(told[i]!.reason, `the quote of ${told[i]!.etaSeconds} s grew by ${grown / 1000} s`).not.toBeNull();
        expect(told[i]!.reason!.seconds).toBeCloseTo(grown / 1000, 1);
      }
    }
    // Never seated later than the quote in force.
    expect(start + seatedAfter * 1000).toBeLessThanOrEqual(told.at(-1)!.readyWallMs + 1000 / TPS);
  });

  rule(['queue.passed'], 'requests that arrive inside the last safing of the planning cycle move the plan by seconds: the first growth is told at once with its reason; a further one of 5 s is not worth a message, and the request is STILL told the booked end, and why, AT THE TIME ITS OWN QUOTE NAMES, not when the plan next looks', async () => {
    // (At 140 s the plan of the pad is "a safing from now", 160 s: ten seconds later than the first request was
    // told. At 145 s it is 165 s: five seconds more, under the safing that makes a message. The plan's own timer
    // would look again at 165 s.)
    const { told, seatedAfter, rg, start } = await run(false, [140, 145]);
    const p = rg.u.rules.pads;
    expect(seatedAfter).toBe(p.maxStay);
    expect(told.map((t) => [(t.atWallMs - start) / 1000, Math.round(t.etaSeconds), t.reason?.kind ?? null, t.reason ? Math.round(t.reason.seconds) : null])).toEqual([
      [10, p.meanCycle - 10, null, null],
      [140, p.safingTime, 'padOccupied', 10],
      // At 160 s, the time the quote in force names: the booked end, 160 s more.
      [140 + p.safingTime, p.maxStay + p.safingTime - (140 + p.safingTime), 'padOccupied', p.maxStay + p.safingTime - (140 + p.safingTime)],
    ]);
  });

  rule(['queue.reason'], 'with engines running on every pad each stay is extended once: the request is told at once that the wait grew by the extension, and why (stayExtended); it is seated inside the last quote', async () => {
    const { told, seatedAfter, rg } = await run(true);
    const p = rg.u.rules.pads;
    expect(seatedAfter).toBe(p.maxStay + p.stayExtension);
    expect(told.map((t) => [Math.round(t.etaSeconds), t.reason?.kind ?? null, t.reason ? Math.round(t.reason.seconds) : null])).toEqual([
      [p.meanCycle - 10, null, null],
      [p.maxStay + p.safingTime - p.meanCycle, 'padOccupied', p.maxStay + p.safingTime - p.meanCycle],
      // At 300 s the first stay is extended by 120 s: 140 s to the new booked end, 120 s more than was told.
      [p.stayExtension + p.safingTime, 'stayExtended', p.stayExtension],
    ]);
    expect(told[2]!.atWallMs).toBeLessThan(told[1]!.readyWallMs);
  });
});
