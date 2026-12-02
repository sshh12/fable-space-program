/**
 * U5 ON REAL ISLANDS: THE PRODUCER OF THE CLEARING EFFECT (request universe-directory-1; hand-off, section 4).
 * A vessel that becomes solid inside another one of a flown island: the directory decides the pair, which of
 * the two arrived later, the acceleration and the tick (`claims.beginClearing`), and `UniverseHost` carries the
 * decision to the island in its `clearing` case. What this file fixes is that hand-over, exactly as it stands:
 * the island has the pair from the same tick the copy is in it (never a step of contact between the two), the
 * journal holds a row a replay applies, the pilot is told, the end comes as a second effect (clear, or the later
 * arrival recovered after `claim.clearingTimeout`). What the island is NOT handed today is in the last
 * assertions of the first test: the later arrival and the acceleration (nothing pushes; contact-docking's
 * stamped input replaces the `setClearing` call and carries both).
 */
import { describe, expect } from 'vitest';
import type { JournalRow } from '@/core/contracts/universe';
import { v3, type Vec3 } from '@/core/math/vec3';
import { replayJournal } from '@/universe/host';
import { HostMessages } from '@/universe/messages';
import type { Effect } from '@/universe/records';
import { orbiter } from '../unit/sim-island/helpers';
import { TPS } from './fixtures';
import { CAPSULE, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';

type Clearing = Extract<Effect, { kind: 'clearing' }>;

/** A pilot flying `victim` for a second, then `intruder` (another owner's, unattended) appearing `gap` x its radius away with `dv`. */
async function appear(gap: number, dv: Vec3): Promise<{ rg: HostRig; feed: HostMessages; islandId: string; radius: number; checkpoint: { bytes: Uint8Array; journalIndex: number; tick: number } }> {
  const rg = await hostRig(undefined, { padDuties: false });
  const feed = new HostMessages(rg.host);
  rg.ship('victim', 'vic');
  const islandId = rg.seat('vic', 'victim').islandId;
  rg.run(1);
  const row = rg.u.vessel('victim')!;
  expect(row.headTick).toBe(rg.u.liveTick());
  const radius = row.radius;
  // The intruder becomes solid for the live clock now, overlapping the victim (a hold, a logout, a released claim: U5's appearances).
  const vessel = orbiter(rg.defs, 'intruder', CAPSULE, rg.mu, rg.leo);
  vessel.r = { x: row.x + gap * radius, y: row.y, z: row.z };
  vessel.v = v3.add({ x: row.vx, y: row.vy, z: row.vz }, dv);
  for (const c of vessel.crafts) c.ownerId = 'ivy';
  rg.u.account('ivy');
  const checkpoint = rg.host.checkpoint(islandId)!;
  feed.take('vic');
  rg.host.enter(vessel, rg.earth, row.headTick);
  return { rg, feed, islandId, radius, checkpoint };
}

const clearings = (rg: HostRig): Clearing[] => rg.seen.filter((e): e is Clearing => e.kind === 'clearing');
const clearingRows = (rg: HostRig, islandId: string): JournalRow[] => rg.journal(islandId).filter((r) => r.kind === 'clearing');
const told = (feed: HostMessages): { vesselId: string; otherVesselId: string; active: boolean }[] =>
  feed
    .take('vic')
    .flatMap((m) => (m.type === 'event' && m.event.type === 'rangeClearing' ? [{ vesselId: m.event.vesselId, otherVesselId: m.event.otherVesselId, active: m.event.active }] : []));

describe('U5 on real islands: the clearing effect and what the host hands the island', () => {
  rule(['U5.pair', 'U5.recover', 'U5.attendedMoves'], 'a vessel that becomes solid inside a flown one: the effect names the island, the pair, the later arrival (THE FLOWN ONE: lead decision F4), the acceleration and the tick; the island has the pair from the tick the copy is in it; the journal row replays; after 30 s without clearance the later arrival is recovered and the parked ship is as it was', async () => {
    const { rg, feed, islandId, radius, checkpoint } = await appear(1.2, v3.zero());
    const c = rg.u.rules.claim;
    const island = rg.host.islands.get(islandId)!.island;
    const from = rg.u.liveTick();
    rg.run(0.5);
    // THE EFFECT: one pair, begun at the first control tick after the appearance.
    const on = clearings(rg);
    expect(on).toHaveLength(1);
    const e = on[0]!;
    expect(e).toMatchObject({ kind: 'clearing', islandId, a: 'intruder', b: 'victim', later: 'victim', on: true });
    expect(e.tick).toBeGreaterThan(from);
    expect(e.tick).toBeLessThanOrEqual(from + 8);
    expect(e.tick % 4).toBe(0);
    // THE ISLAND: the copy is a member, and the pair has been off since that tick: the two overlap and no step resolved a contact between them.
    expect(island.members.map((m) => m.vessel.id).sort()).toEqual(['intruder', 'victim']);
    expect(island.clearingPairs).toEqual([{ a: 'intruder', b: 'victim', sinceTick: e.tick }]);
    const gapNow = (): number => v3.len(v3.sub(island.member('intruder')!.vessel.r, island.member('victim')!.vessel.r));
    const closing = (): number => v3.len(v3.sub(island.member('intruder')!.vessel.v, island.member('victim')!.vessel.v));
    expect(gapNow()).toBeLessThan(2 * radius);
    // The acceleration: sized to cover the way to clearance (Ra + Rb + 5 m, from where the two stand) in 15 s from rest, under the cap.
    const need = 2 * radius + c.materialiseClearance - gapNow();
    expect(need).toBeGreaterThan(c.materialiseClearance);
    expect(e.accel).toBeCloseTo((2 * need) / (c.clearingTime * c.clearingTime), 4);
    expect(e.accel).toBeLessThan(c.clearingAccelMax);
    expect(island.member('victim')!.vessel.contact.anyContact).toBe(false);
    expect(island.member('intruder')!.vessel.contact.anyContact).toBe(false);
    expect(rg.events.filter((ev) => ev.type === 'partDestroyed' || ev.type === 'collision')).toEqual([]);
    // THE JOURNAL: one row of kind `clearing` at the island's tick, which is all the island is handed today:
    // the pair, on or off, and since when. NOT the later arrival and NOT the acceleration (request universe-directory-1).
    const rows = clearingRows(rg, islandId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tick).toBe(e.tick);
    expect(rows[0]!.input).toEqual({ a: 'intruder', b: 'victim', on: true, sinceTick: e.tick });
    // THE PILOT is told, about the other vessel; the notice of the same decision is in the effects.
    expect(told(feed)).toEqual([{ vesselId: 'victim', otherVesselId: 'intruder', active: true }]);
    expect(rg.seen.some((x) => x.kind === 'notice' && x.text === 'RANGE: CLEARING' && x.accountIds.includes('vic'))).toBe(true);
    // A replay of the journal from the checkpoint before the appearance is the island: the copy, the pair, the hash.
    const replayed = replayJournal(rg.host.islandDeps, checkpoint.bytes, rg.host.journalOf(islandId, checkpoint.journalIndex));
    expect(replayed.tick).toBe(island.tick);
    expect(replayed.clearingPairs).toEqual(island.clearingPairs);
    expect(replayed.hash()).toBe(island.hash());
    // NOTHING PUSHES (the island has no input for the acceleration): the two stay where they are, the later one at rest beside the other.
    rg.run(c.clearingTimeout - 2);
    expect(closing()).toBeLessThan(0.01);
    expect(gapNow()).toBeLessThan(2 * radius);
    expect(clearings(rg)).toHaveLength(1);
    expect(rg.u.vessels.has('victim')).toBe(true);
    const parkedHead = rg.u.vessel('intruder')!.headTick;
    // THE TIMEOUT: 30 s of the island after the pair began the later arrival is recovered: the pair ends (a second
    // effect), the vessel is removed with its reason and its fate carries it by value. THE LATER ARRIVAL IS THE
    // FLOWN SHIP: its pilot had the notice and 30 s to move; the ship whose owner is away is exactly as it was.
    rg.run(3);
    const all = clearings(rg);
    expect(all).toHaveLength(2);
    expect(all[1]).toMatchObject({ islandId, a: 'intruder', b: 'victim', later: 'victim', on: false, accel: 0 });
    expect(all[1]!.tick - e.tick).toBeGreaterThanOrEqual(c.clearingTimeout * TPS);
    expect(all[1]!.tick - e.tick).toBeLessThanOrEqual(c.clearingTimeout * TPS + 8);
    expect(rg.u.vessels.has('victim')).toBe(false);
    const fate = rg.fates.find((f) => f.vesselId === 'victim')!;
    expect(fate.reason).toBe('recovered');
    expect(fate.vessel).not.toBeNull();
    expect(rg.fates.map((f) => f.vesselId)).toEqual(['victim']);
    expect(rg.u.pilots.get('vic')).toMatchObject({ vesselId: null });
    expect(rg.u.vessels.get('intruder')).toMatchObject({ status: 'passive', headTick: parkedHead, reservation: null });
    expect(rg.u.vessels.get('intruder')!.crafts.map((x) => x.ownerId)).toEqual(['ivy']);
  }, 120_000);

  rule(['U5.clear'], 'a pair that drifts clear ends when the two have first been Ra + Rb + 5 m apart: the effect with on false, the pair gone from the island, the vessel kept, and contact between the two is live again', async () => {
    // The intruder appears overlapping and moving away at 1 m/s.
    const { rg, islandId, radius } = await appear(1.2, { x: 1, y: 0, z: 0 });
    const c = rg.u.rules.claim;
    const island = rg.host.islands.get(islandId)!.island;
    rg.run(0.5);
    const begun = clearings(rg);
    expect(begun).toHaveLength(1);
    expect(begun[0]).toMatchObject({ a: 'intruder', b: 'victim', later: 'victim', on: true });
    expect(island.clearingPairs).toHaveLength(1);
    const clearance = 2 * radius + c.materialiseClearance;
    const gapNow = (): number => v3.len(v3.sub(island.member('intruder')!.vessel.r, island.member('victim')!.vessel.r));
    expect(gapNow()).toBeLessThan(clearance - 3);
    // The island's tick at which the two are first that far apart, as the island has them.
    let clearTick: number | null = null;
    for (let k = 0; k < 200 && clearings(rg).length < 2; k++) {
      rg.run(0.1);
      if (clearTick === null && gapNow() >= clearance) clearTick = island.tick;
    }
    const all = clearings(rg);
    expect(all).toHaveLength(2);
    expect(all[1]).toMatchObject({ islandId, a: 'intruder', b: 'victim', later: 'victim', on: false, accel: 0 });
    // It ended at the first report at which the two were that far apart: not before, and within the slice in which the island saw it.
    expect(clearTick).not.toBeNull();
    expect(all[1]!.tick).toBeGreaterThan(clearTick! - 0.1 * TPS);
    expect(all[1]!.tick).toBeLessThanOrEqual(clearTick!);
    expect((all[1]!.tick - begun[0]!.tick) / TPS).toBeGreaterThan(3);
    expect(island.clearingPairs).toEqual([]);
    expect(clearingRows(rg, islandId).map((r) => (r.input as { on: boolean }).on)).toEqual([true, false]);
    // The vessel is kept (a copy in the island, its row in the directory) and nothing was removed.
    expect(rg.u.vessels.has('intruder')).toBe(true);
    expect(island.member('intruder')).not.toBeNull();
    expect(rg.fates).toEqual([]);
    // It drifted through the other one untouched: its speed relative to the victim is the 1 m/s it appeared with.
    const rel = v3.len(v3.sub(island.member('intruder')!.vessel.v, island.member('victim')!.vessel.v));
    expect(rel).toBeGreaterThan(0.99);
    expect(rel).toBeLessThan(1.01);
  }, 120_000);

  // FOUND BY THE SECOND LANE OF THE FUZZER (seed 129: "the directory has the U5 pair and the island has contact
  // on"). A fence (U4) releases the island's copies; the island lets them go and admits them again at its next
  // control tick. The directory still had the pair and told nobody: the copy came back INSIDE the other vessel
  // with contact live between the two.
  rule('U5.pair', 'a U5 pair survives a fence of its island: the copy comes back into the island with contact off for the pair, and the 30 s of U5 count from the tick the pair began at, not from the fence', async () => {
    const { rg, islandId } = await appear(1.2, v3.zero());
    const c = rg.u.rules.claim;
    const island = rg.host.islands.get(islandId)!.island;
    rg.run(0.5);
    const begun = clearings(rg)[0]!;
    expect(begun).toMatchObject({ a: 'intruder', b: 'victim', later: 'victim', on: true });
    expect(island.clearingPairs).toEqual([{ a: 'intruder', b: 'victim', sinceTick: begun.tick }]);
    rg.run(5);
    // The fence: the island's epoch moves on and its copies are released.
    const epoch = rg.u.islands.get(islandId)!.epoch;
    expect(rg.u.fence(islandId)).toBe(epoch + 1);
    expect(rg.u.islands.get(islandId)!.copies.has('intruder')).toBe(false);
    rg.run(0.5);
    // The copy is in the island again, overlapping the victim as before, AND THE PAIR IS OFF IN THE ISLAND, since the tick it began at.
    expect(rg.u.islands.get(islandId)!.copies.has('intruder')).toBe(true);
    expect(island.member('intruder')).not.toBeNull();
    expect(v3.len(v3.sub(island.member('intruder')!.vessel.r, island.member('victim')!.vessel.r))).toBeLessThan(2 * rg.u.vessel('victim')!.radius);
    expect(island.clearingPairs).toEqual([{ a: 'intruder', b: 'victim', sinceTick: begun.tick }]);
    expect(rg.u.islands.get(islandId)!.clearing.get('intruder|victim')).toMatchObject({ later: 'victim', sinceTick: begun.tick });
    expect(clearings(rg).filter((e) => e.on).map((e) => e.tick)).toEqual([begun.tick, begun.tick]);
    // No step resolved a contact between the two: neither moved against the other.
    expect(v3.len(v3.sub(island.member('intruder')!.vessel.v, island.member('victim')!.vessel.v))).toBeLessThan(1e-3);
    // The later arrival is recovered 30 s after the pair BEGAN: the fence bought it no time.
    for (let k = 0; k < 400 && rg.u.vessels.has('victim'); k++) rg.run(0.1);
    expect(rg.u.vessels.has('victim')).toBe(false);
    const off = clearings(rg).find((e) => !e.on)!;
    expect(off.tick - begun.tick).toBeGreaterThanOrEqual(c.clearingTimeout * TPS);
    expect(off.tick - begun.tick).toBeLessThanOrEqual(c.clearingTimeout * TPS + 0.1 * TPS);
    expect(rg.fates.map((f) => [f.vesselId, f.reason])).toEqual([['victim', 'recovered']]);
    expect(rg.u.vessels.has('intruder')).toBe(true);
  }, 120_000);
});

/**
 * REVIEW 1, FINDING 4, ON REAL ISLANDS (lead decision F4 of 2026-12-01, which replaces D9): the reviewer's
 * scenario and its mirror. `rg.parked` puts real vessels on one orbit a few metres apart along it: two such
 * vessels keep their distance at every tick, whatever their heads.
 */
describe('review 1, finding 4 on real islands: who is the later arrival', () => {
  /** A ship parked `lead` s ahead of the live clock and a piloted one beside where it will be; `parkedFirst`: which of the two was there first in up-time. */
  async function parkedAhead(parkedFirst: boolean, lead = 40): Promise<{ rg: HostRig; islandId: string; head: number }> {
    const rg = await hostRig(undefined, { padDuties: false });
    const head = rg.u.liveTick() + lead * TPS;
    // 1.2 radii apart along the orbit (the two are the same craft): each inside the other's bounding sphere at every tick.
    let islandId = '';
    if (parkedFirst) {
      const radius = rg.parked('parked', 'owen', 0, head).rec.radius;
      rg.run(5);
      rg.parked('flown', 'gus', 1.2 * radius, rg.u.liveTick());
      islandId = rg.seat('gus', 'flown').islandId;
    } else {
      const radius = rg.parked('flown', 'gus', 0, rg.u.liveTick()).rec.radius;
      islandId = rg.seat('gus', 'flown').islandId;
      rg.run(5);
      rg.parked('parked', 'owen', -1.2 * radius, head);
    }
    return { rg, islandId, head };
  }

  /** Run until the pair has begun (the copy is admitted at a refresh of the neighbour list after the clock has reached its head) and return its effect. */
  function untilPair(rg: HostRig, head: number): Clearing {
    for (let k = 0; k < 600 && clearings(rg).length === 0; k++) {
      rg.run(0.1);
      // Before its head the live clock cannot touch it (U2): no copy, no pair.
      if (rg.u.liveTick() < head) expect(clearings(rg)).toEqual([]);
    }
    expect(clearings(rg).filter((e) => e.on), 'a U5 pair begins when the live clock has reached the head of the parked ship').toHaveLength(1);
    return clearings(rg)[0]!;
  }

  rule(['U5.pair'], 'the reviewer\'s scenario: a ship parked ahead of the live clock by an owner who left, and a pilot who came later and stands where it will be: at its head the PILOT is the later arrival; 30 s later it is his ship the range recovers, and the absent owner\'s ship is exactly as it was', async () => {
    const { rg, islandId, head } = await parkedAhead(true);
    const c = rg.u.rules.claim;
    const begun = untilPair(rg, head);
    expect(begun).toMatchObject({ islandId, a: 'flown', b: 'parked', later: 'flown', on: true });
    expect(begun.tick).toBeGreaterThanOrEqual(head);
    const island = rg.host.islands.get(islandId)!.island;
    expect(island.clearingPairs).toEqual([{ a: 'flown', b: 'parked', sinceTick: begun.tick }]);
    expect(rg.events.filter((ev) => ev.type === 'partDestroyed' || ev.type === 'collision')).toEqual([]);
    for (let k = 0; k < 400 && rg.u.vessels.has('flown'); k++) rg.run(0.1);
    const off = clearings(rg).find((e) => !e.on)!;
    expect(off).toMatchObject({ a: 'flown', b: 'parked', later: 'flown', on: false });
    expect(off.tick - begun.tick).toBeGreaterThanOrEqual(c.clearingTimeout * TPS);
    expect(rg.fates.map((f) => [f.vesselId, f.reason])).toEqual([['flown', 'recovered']]);
    expect(rg.u.vessels.get('parked')).toMatchObject({ status: 'passive', headTick: head, reservation: null });
    expect(rg.u.vessels.get('parked')!.crafts.map((x) => x.ownerId)).toEqual(['owen']);
  }, 120_000);

  rule(['U5.attendedMoves'], 'its mirror (echo parking): the pilot was there first and the ship was parked ahead of him afterwards, where he will be: the pair is the same pair and the PILOT is still the one that moves: an unattended vessel is never recovered in favour of an attended one', async () => {
    const { rg, islandId, head } = await parkedAhead(false);
    const begun = untilPair(rg, head);
    expect(begun).toMatchObject({ islandId, a: 'flown', b: 'parked', later: 'flown', on: true });
    expect(rg.u.islands.get(islandId)!.clearing.get('flown|parked')).toMatchObject({ later: 'flown', laterByCommit: 'parked' });
    for (let k = 0; k < 400 && rg.u.vessels.has('flown'); k++) rg.run(0.1);
    expect(rg.fates.map((f) => [f.vesselId, f.reason])).toEqual([['flown', 'recovered']]);
    expect(rg.u.vessels.get('parked')).toMatchObject({ status: 'passive', headTick: head });
  }, 120_000);
});
