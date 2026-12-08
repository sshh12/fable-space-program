/**
 * EVERY PILOT SITS IN HER OWN CRAFT (request universe-directory-34; the lead's rule after contact-docking's
 * 3a66d9f1: every pilot leaves an undock in her own craft; `sessions.seatCraftOf`, switch `seat.ownCraft`).
 *
 * The island seats a pilot whose `seat` input names no craft in the craft of the vessel's helm. An attach gave
 * the island `{ kind: 'seat', vesselId, aboard: true }` and nothing more: an owner who attached to an assembly
 * whose helm is another pilot's craft sat in HER craft, left the undock in it, and his own craft flew on with
 * nobody at its helm. NOW the seat an attach gives names the attaching account's own craft with a command part
 * where the vessel holds a craft with a command part that is not hers; a vessel of hers alone is seated as before
 * (the input names no craft: the helm's craft is hers).
 *
 * THE SCENE: the mated pair of tests/unit/docking/dockSession.ts (the crew ferry `t-dock-tandem` on the port of an
 * Atoll station, the vehicle's second craft) on the low orbit, entered by value; the ferry is Ann's, the station
 * Bob's. Ann attaches (the vacant helm is hers), then Bob. Then Ann, at the helm, undocks.
 */
import { describe, expect } from 'vitest';
import { quat } from '@/core/math/quat';
import { v3 } from '@/core/math/vec3';
import { assembleVessel, seededCraftIds } from '@/sim/vessel';
import { FERRY_PORT, TANDEM, tandemLibrary } from '../unit/docking/dockSession';
import { EPOCH, world } from './fixtures';
import { hostRig } from './hostRig';
import { rule } from './mutation';

describe('every pilot sits in her own craft (request universe-directory-34)', () => {
  rule('seat.ownCraft', 'TWO OWNERS ATTACH TO ONE ASSEMBLY: each is seated in her own craft (the second one\'s seat input names his craft; the helm stays with the first), and at the undock each leaves in her own craft, at its helm', async () => {
    const { defs, system } = await world();
    const { lib } = tandemLibrary(defs, 'station');
    const rg = await hostRig(undefined, { padDuties: false }, { defs: lib, system, epochTick: EPOCH });
    const ids = seededCraftIds();
    const pair = assembleVessel(lib, TANDEM, { stagesAlreadyFired: 1, craft: { craftId: ids.next(TANDEM), joinedTick: rg.u.liveTick(), ids } });
    expect(pair.crafts.length).toBe(2);
    const [ferry, station] = pair.crafts.map((c) => c.craftId) as [string, string];
    pair.crafts[0]!.ownerId = 'ann';
    pair.crafts[1]!.ownerId = 'bob';
    const speed = Math.sqrt(rg.mu / rg.leo);
    pair.r = { x: rg.leo, y: 0, z: 0 };
    pair.v = { x: 0, y: speed, z: 0 };
    pair.q = quat.identity();
    pair.w = v3.zero();
    pair.hold = null;
    pair.surface = 'none';
    pair.anchor = null;
    rg.u.account('ann');
    rg.u.account('bob');
    rg.host.enter(pair, rg.earth, rg.u.liveTick());
    // (Each craft has a command part: each owner may attach.)
    expect(rg.u.vessels.get(pair.id)!.crafts.map((c) => `${c.craftId} ${c.ownerId} ${c.command}`)).toEqual([`${ferry} ann true`, `${station} bob true`]);
    const { islandId, island } = rg.seat('ann', pair.id);
    rg.seat('bob', pair.id);
    await rg.fly(0.5);
    const seatOf = (p: string): string => {
      const s = island.seatOf(p);
      return s ? `${s.vesselId}/${s.craftId}${island.member(s.vesselId)?.pilot === p ? ' at the helm' : ' aboard'}` : '-';
    };
    // EACH IN HER OWN CRAFT; the helm stays with Ann (Bob's seat does not take an occupied helm).
    expect({ ann: seatOf('ann'), bob: seatOf('bob') }).toEqual({ ann: `${pair.id}/${ferry} at the helm`, bob: `${pair.id}/${station} aboard` });
    // THE INPUT NAMES HIS CRAFT: the seat inputs of the island's journal.
    const seats = rg.journal(islandId).filter((r) => r.kind === 'input' && (r.input as { kind: string }).kind === 'seat').map((r) => r.input as { accountId: string; craftId?: string | null });
    expect(seats.map((s) => `${s.accountId} ${s.craftId ?? 'the helm\'s'}`)).toEqual([`ann ${ferry}`, `bob ${station}`]);
    // THE UNDOCK, by Ann at the helm: each leaves in her own craft.
    const port = pair.parts.find((p) => p.instanceId === FERRY_PORT)!;
    const portKey = `${pair.crafts[port.craft]!.craftId}/${port.instanceId}`;
    const answer = rg.host.input('ann', { kind: 'command', vesselId: pair.id, command: { kind: 'undock', portId: portKey } });
    expect(answer.acceptance).toMatchObject({ accepted: true });
    await rg.fly(1);
    const ann = island.seatOf('ann')!;
    const bob = island.seatOf('bob')!;
    expect(ann.vesselId).not.toBe(bob.vesselId);
    expect({ ann: `${ann.craftId} ${island.member(ann.vesselId)!.vessel.crafts.map((c) => c.craftId).join(',')}`, bob: `${bob.craftId} ${island.member(bob.vesselId)!.vessel.crafts.map((c) => c.craftId).join(',')}` }).toEqual({ ann: `${ferry} ${ferry}`, bob: `${station} ${station}` });
    // Each at the helm of her own (the station's helm was vacant: Bob, aboard it, takes it), and the directory has each pilot in that vessel.
    expect(island.member(ann.vesselId)!.pilot).toBe('ann');
    expect(island.member(bob.vesselId)!.pilot).toBe('bob');
    expect(rg.u.pilots.get('ann')!.vesselId).toBe(ann.vesselId);
    expect(rg.u.pilots.get('bob')!.vesselId).toBe(bob.vesselId);
    rg.host.dispose();
  }, 120_000);
});
