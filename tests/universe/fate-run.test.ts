/**
 * U13 ON REAL ISLANDS, UNDER `UniverseHost` WITH SEVERAL CLOCKS (the lead's decision of 2026-11-30; ARCHITECTURE
 * 6.2): every commandable ship nobody attends that meets the air runs in ITS OWN island at full fidelity,
 * whatever body it is about, to its fate; its owner's warp is bounded by it and the limit names the craft.
 *
 * Found by builder F3 and mended by F4: the island the directory opens for such a fate stands at the ship's
 * HORIZON, the last whole tick before the air. Formation looked at it there, found a coasting member nobody
 * attends that was "not in the air", and let it go passive; passive, its fate began again at that very tick, in
 * the next island: one island per pass of the executor, the ship at its entry state for ever. `U13.stays`
 * (`fates.atHorizon`, asked by `UniverseHost.part`) is the rule that holds it where its run is flown.
 *
 * The same flight killed and restored in the middle of the entry is `host-restore.test.ts` (the air scenario,
 * with its ship).
 */
import { describe, expect, it } from 'vitest';
import { WARP_LEVELS } from '@/core/contracts/defs';
import { v3 } from '@/core/math/vec3';
import { replayJournal, type HostListener } from '@/universe/host';
import { orbiter } from '../unit/sim-island/helpers';
import { at, beside, circular, coast, fly, rig, ship, TPS } from './fixtures';
import { CAPSULE, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';

/** The islands the host opened and dropped, as it said so. */
function islandsOf(rg: HostRig): { opened: { id: string; clockId: string; reason: string }[]; closed: string[] } {
  const seen = { opened: [] as { id: string; clockId: string; reason: string }[], closed: [] as string[] };
  const tap: HostListener = { islandOpened: (id, clockId, reason) => void seen.opened.push({ id, clockId, reason }), islandClosed: (id) => void seen.closed.push(id) };
  rg.host.taps.push(tap);
  return seen;
}

/** A capsule of `owner` about the Earth, 160 km up and sinking at 200 m/s: its coast meets the air (140 km) about 100 s on. */
function sinking(rg: HostRig, id: string, owner: string, clockId?: string): void {
  const vessel = orbiter(rg.defs, id, CAPSULE, rg.mu, rg.leo, { x: -240_000, y: 0, z: 0 }, { x: -200, y: 0, z: 0 });
  for (const c of vessel.crafts) {
    c.ownerId = owner;
    c.name = 'Second';
  }
  rg.u.account(owner);
  if (clockId === undefined) rg.host.enter(vessel, rg.earth, rg.u.liveTick());
  else rg.host.enter(vessel, rg.earth, rg.u.tickOf(rg.u.clocks.get(clockId)!), clockId);
}

describe('what the run of a fate found: the far set of a clock is stepped by whichever of its islands is ahead', () => {
  // (The restore suite's air scenario, once its ship was flown: the ship shed a piece in its island, the piece went
  // on in the Reduced tier of the live clock, the pilot's island of that clock stepped the far set four ticks past
  // the ship's island within one pass, and the ship's island took the piece back in at its own, earlier, tick:
  // "head would decrease", a throw in the executor.)
  rule('U1.absorb', 'a Reduced piece that another island of its clock has stepped past an island\'s tick is not absorbed there; the island takes it in when it stands at that tick, and its report of that tick is taken', async () => {
    const rg = await rig();
    const s = circular(rg.mu, 7_000_000);
    const t0 = rg.u.liveTick();
    const where = (tick: number): ReturnType<typeof coast> => coast(rg, s, t0, tick);
    ship(rg, 'alpha', 'ann', s);
    fly(rg, 'ann', 'alpha');
    const island = rg.u.islandOf('alpha')!;
    rg.wait(1);
    const tick = rg.u.liveTick();
    expect(rg.u.report(island.id, island.epoch, tick, [at('alpha', rg.earth, where(tick))])).toBe(true);
    const piece = { r: beside(where(tick), { x: 30, y: 0, z: 0 }).r, v: where(tick).v };
    expect(rg.u.born(island.id, { id: 'stage', kind: 'debris', crafts: [{ craftId: 'stage', parent: null, ownerId: 'ann', vehicleId: 'x', name: 'stage', command: false, station: false, advanceLimit: null, abandonedBy: null, joinedTick: tick }], bodyId: rg.earth, landed: false, ...piece, radius: 2, massKg: 400 }, island.epoch)).not.toBeNull();
    expect(rg.u.toReduced('stage', true, island.epoch)).toBe(true);
    // The far set, stepped by another island of the clock, reports the piece four ticks on.
    rg.wait(0.1);
    const ahead = { r: beside(where(tick + 4), { x: 30, y: 0, z: 0 }).r, v: where(tick + 4).v };
    expect(rg.u.reportReduced('stage', tick + 4, { bodyId: rg.earth, landed: false, ...ahead }, false)).toBe(true);
    expect(rg.u.vessel('stage')).toMatchObject({ status: 'reduced', headTick: tick + 4 });
    // The island stands at `tick` still: the piece is not taken in there, and is as it was.
    expect(island.tick).toBe(tick);
    expect(rg.u.absorb(island.id, 'stage', island.epoch)).toBe(false);
    expect(rg.u.vessel('stage')).toMatchObject({ status: 'reduced', islandId: null, headTick: tick + 4 });
    // At the piece's tick the island takes it in.
    expect(rg.u.report(island.id, island.epoch, tick + 4, [at('alpha', rg.earth, where(tick + 4))])).toBe(true);
    expect(rg.u.absorb(island.id, 'stage', island.epoch)).toBe(true);
    expect(rg.u.vessel('stage')).toMatchObject({ status: 'unattended', islandId: island.id, headTick: tick + 4 });
    expect(rg.u.report(island.id, island.epoch, tick + 4, [at('alpha', rg.earth, where(tick + 4)), at('stage', rg.earth, ahead, { integrated: true })])).toBe(true);
  });
});

describe('U13 on real islands: a ship nobody attends that meets the air', () => {
  rule(
    'U13.stays',
    'a parked ship whose coast meets the air while its owner is offline is flown to its fate at full fidelity in ONE island of its own, tick for tick with the clock that paces it; a replay of its journal gives the same island',
    async () => {
      const rg = await hostRig();
      const seen = islandsOf(rg);
      const radius = rg.system.body(rg.earth).radius;
      const simTop = rg.system.body(rg.earth).def.atmosphere!.simTop;
      // ann's ship, and ann has no session. Two pilots of other accounts fly far from it, on two clocks.
      sinking(rg, 's', 'ann');
      rg.parked('b', 'bob', 3_000_000);
      rg.parked('c', 'carl', 6_000_000);
      rg.seat('bob', 'b');
      rg.seat('carl', 'c');
      expect(rg.u.timeRequest('carl', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) })).toMatchObject({ ok: true, rate: 2 });
      rg.host.settle();
      expect(new Set([...rg.host.islands.values()].map((h) => h.clockId)).size).toBe(2);
      expect(rg.u.pilots.has('ann')).toBe(false);
      const rec = rg.u.vessels.get('s')!;
      expect(rec).toMatchObject({ status: 'passive', clockId: 'live' });

      // TO ITS HORIZON: passive, on its conic at no cost. Then the directory opens an island for its fate.
      for (let k = 0; k < 150 && rec.status === 'passive'; k++) await rg.fly(1);
      expect(rec.status).toBe('unattended');
      const fate = (): typeof seen.opened => seen.opened.filter((o) => o.reason === 'fate');
      expect(fate()).toHaveLength(1);
      // (Two seconds on: the island that was opened for it still holds it. Without the rule it was let go at once.)
      await rg.fly(2);
      const own = rg.host.islandOfMember('s');
      expect(own, 'the island of its fate holds the ship').not.toBeNull();
      expect(fate(), 'ONE island is opened for the fate').toHaveLength(1);
      expect(own!.id).toBe(fate()[0]!.id);
      expect(own!.clockId).toBe('live');
      expect(own!.island.bodyId).toBe(rg.earth);
      expect(rec).toMatchObject({ status: 'unattended', islandId: own!.id, clockId: 'live', integrated: true });
      const m = own!.island.member('s')!;
      expect(m.attended).toBe(false);
      expect(m.tier).toBe('full');
      expect(m.mode).toBe('integrated');
      const altitude = (): number => v3.len(own!.island.stateOf('s')!.r) - radius;
      expect(altitude()).toBeLessThan(simTop);
      expect(altitude()).toBeGreaterThan(simTop - 1000);

      // AT FULL FIDELITY, TICK FOR TICK WITH THE LIVE CLOCK: every tick of two minutes is a step of its island.
      const checkpoint = rg.host.checkpoint(own!.id)!;
      const steps0 = own!.island.counters.steps;
      const h0 = altitude();
      for (let k = 0; k < 120; k++) {
        await rg.fly(1);
        expect(own!.island.tick).toBe(rg.u.liveTick());
      }
      expect(own!.island.counters.steps - steps0).toBe(120 * TPS);
      expect(altitude()).toBeLessThan(h0 - 20_000);
      expect(fate()).toHaveLength(1);
      // A REPLAY of the island's journal from the checkpoint is the island (28.2).
      const replayed = replayJournal(rg.host.islandDeps, checkpoint.bytes, rg.host.journalOf(own!.id, checkpoint.journalIndex));
      expect(replayed.tick).toBe(own!.island.tick);
      expect(replayed.hash()).toBe(own!.island.hash());
      replayed.dispose();

      // TO ITS FATE: the simulation's own outcome, told once; the island is dropped; the row is gone.
      for (let k = 0; k < 900 && !rg.fates.some((f) => f.vesselId === 's'); k++) await rg.fly(1);
      const fates = rg.fates.filter((f) => f.vesselId === 's');
      expect(fates).toHaveLength(1);
      expect(fates[0]).toMatchObject({ reason: 'impact', from: 'island', bodyId: rg.earth });
      expect(rg.events.some((e) => e.vesselId === 's' && e.type === 'crewLost')).toBe(true);
      await rg.fly(1);
      expect(fate()).toHaveLength(1);
      expect(seen.closed).toContain(own!.id);
      expect(rg.host.islands.has(own!.id)).toBe(false);
      expect(rg.u.vessels.get('s')?.status ?? 'tombstone').toBe('tombstone');
      // Its owner, when she comes back, is told what became of it (review 1, finding 17), and of the piece it shed on the way down.
      rg.u.connect('ann', 'ANN');
      const told = rg.u.removedWhileAway('ann').map((r) => [r.vesselId, r.reason]);
      expect(told).toContainEqual(['s', 'destroyed']);
      expect(told.every(([id, reason]) => id!.startsWith('s') && reason === 'destroyed')).toBe(true);
      rg.host.dispose();
    },
    300_000,
  );

  it('the same while its owner flies another ship about the Moon on a clock of her own: the ship runs in its own island about the Earth on that clock, the owner\'s rails warp is bounded by it and the limit names the craft, and she has it back when the run is over', async () => {
    const rg = await hostRig();
    const seen = islandsOf(rg);
    const moon = rg.system.body(rg.moon);
    // ann flies a capsule about the Moon, on a clock of her own at twice real time (physics warp: it paces what she leaves).
    const lunar = orbiter(rg.defs, 'm', CAPSULE, moon.mu, moon.radius + 100_000);
    for (const c of lunar.crafts) c.ownerId = 'ann';
    rg.u.account('ann');
    rg.host.enter(lunar, rg.moon, rg.u.liveTick());
    const seat = rg.seat('ann', 'm');
    expect(seat.island.bodyId).toBe(rg.moon);
    expect(rg.u.timeRequest('ann', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) })).toMatchObject({ ok: true, rate: 2 });
    rg.host.settle();
    const clockId = rg.u.pilots.get('ann')!.clockId!;
    expect(clockId).not.toBe('live');
    const clock = rg.u.clocks.get(clockId)!;
    // Another pilot on the live clock; and ann's second ship about the Earth, paced by her clock, sinking toward the air.
    rg.parked('b', 'bob', 3_000_000);
    rg.seat('bob', 'b');
    sinking(rg, 's', 'ann', clockId);
    const rec = rg.u.vessels.get('s')!;
    expect(rec).toMatchObject({ status: 'passive', clockId });

    for (let k = 0; k < 150 && rec.status === 'passive'; k++) await rg.fly(1);
    await rg.fly(2);
    const fate = (): typeof seen.opened => seen.opened.filter((o) => o.reason === 'fate');
    expect(fate()).toHaveLength(1);
    const own = rg.host.islandOfMember('s');
    expect(own, 'the island of its fate holds the ship').not.toBeNull();
    expect(own!.clockId).toBe(clockId);
    expect(own!.island.bodyId).toBe(rg.earth);
    expect(rg.host.islandOfMember('m')!.island.bodyId).toBe(rg.moon);
    expect(rec).toMatchObject({ status: 'unattended', islandId: own!.id, clockId, integrated: true });
    expect(own!.island.member('s')).toMatchObject({ attended: false, tier: 'full', mode: 'integrated' });

    // THE OWNER'S WARP IS BOUNDED BY IT, AND THE LIMIT NAMES THE CRAFT: rails warp is not hers while it flies.
    const asked = rg.u.timeRequest('ann', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(1000) });
    rg.host.settle();
    expect(asked.ok).toBe(true);
    expect(asked.rate).toBe(rg.u.rules.time.physicsWarpMax);
    expect(clock.rate).toBe(rg.u.rules.time.physicsWarpMax);
    expect(clock.limitedBy).toMatchObject({ kind: 'physics', vesselIds: ['s'] });
    expect(clock.limitedBy!.text).toBe('Physics warp only: your ship Second is flying unattended about Earth (under acceleration, in an atmosphere or in contact)');
    // Physics warp is hers: both islands go on with her clock, tick for tick, the ship's at full fidelity.
    const steps0 = own!.island.counters.steps;
    const from = own!.island.tick;
    for (let k = 0; k < 30; k++) {
      await rg.fly(1);
      expect(own!.island.tick).toBe(rg.u.tickOf(clock));
      // (Her own craft coasts alone about the Moon: its island rests, behind her clock by less than a look of formation, and is not behind.)
      expect(rg.host.islandOfMember('m')!.behind).toBe(false);
    }
    expect(own!.island.tick - from).toBe(30 * TPS * rg.u.rules.time.physicsWarpMax);
    expect(own!.island.counters.steps - steps0).toBe(own!.island.tick - from);

    // To its fate; then nothing bounds her, and the same request is granted on rails.
    for (let k = 0; k < 400 && !rg.fates.some((f) => f.vesselId === 's'); k++) await rg.fly(1);
    expect(rg.fates.filter((f) => f.vesselId === 's')).toMatchObject([{ reason: 'impact', from: 'island' }]);
    await rg.fly(1);
    expect(fate()).toHaveLength(1);
    expect(rg.host.islands.has(own!.id)).toBe(false);
    const again = rg.u.timeRequest('ann', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(1000) });
    rg.host.settle();
    expect(again).toMatchObject({ ok: true });
    expect(again.rate!).toBeGreaterThan(rg.u.rules.time.physicsWarpMax);
    expect(rg.u.pilots.get('ann')!.vesselId).toBe('m');
    rg.host.dispose();
  }, 300_000);
});
