/**
 * THE HOST'S PROTECTION IS AN INPUT OF THE ISLAND (the lead's decision of 2026-12-07 on review 1's note: "`protect`
 * decides structure from a set that is in neither the island's bytes nor its journal: a replay or a restore welds
 * differently unless the host puts the same ids back at the same ticks"; and "`kept` keeps an id whether or not a
 * member bears it"). `{ kind: 'protect', vesselId, on }`: queued with its tick and applied at it; refused for an id
 * that is no member; its result, the member's flag, in the island's bytes and hash (codec version 3), in the state
 * copy and in the member's outcome blobs. A PROTECTED MEMBER IS NEVER WELDED AWAY AND TAKES NO WELD. What un-protects:
 * the input with `on` false, the member ceasing to be one; a piece that breaks off it is not protected.
 *
 * THE SCENE (as tests/unit/docking/islandBytes.test.ts's retired ids): an escape tower of 3.8 t and an apex cover of
 * 60 kg of one wreck, a metre apart and at rest to each other, under a vessel budget of ONE: the cover is welded into
 * the tower at the first control tick unless one of the two is protected.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { UniverseRules } from '@/core/contracts/net';
import { v3 } from '@/core/math/vec3';
import { createIsland, decodeIsland, type AdvanceReport, type AppliedOp, type Island, type IslandDeps, type IslandOp, type MergedFragment } from '@/sim/island';
import { vesselClearance, type Vessel } from '@/sim/vessel';
import { debrisOf, shedPieces, wreckRules } from '../docking/wreckScenes';
import { HOST, input, loadLibrary, protect, setup, stepBoth, TICK0, type Setup } from './helpers';

let s: Setup;
let pieces: Vessel[];
beforeAll(async () => {
  s = setup(await loadLibrary());
  pieces = shedPieces(s);
});

const rules = (): UniverseRules => wreckRules({}, { islandVesselBudget: 1 });
const deps = (): IslandDeps => ({ ...s.deps, rules: rules() });
function wreck(): { island: Island; towerId: string; coverId: string; coverRoot: string } {
  const island = createIsland(deps(), { id: 'i-1', tick: TICK0 - 5, bodyId: 'earth' });
  const tower = debrisOf(pieces.find((p) => p.mp.mass > 3000 && p.mp.mass <= 5000)!, 'alpha', v3.zero());
  const cover = debrisOf(pieces[0]!, 'alpha', { x: 30, y: 0, z: 0 });
  cover.r.x -= vesselClearance(tower, cover) - 1;
  island.add(tower);
  island.add(cover);
  island.recordOps = true;
  return { island, towerId: tower.id, coverId: cover.id, coverRoot: cover.crafts[0]!.root };
}
const weldsOf = (reports: readonly AdvanceReport[]): MergedFragment[] => reports.flatMap((r) => r.merged ?? []);
/** The steps to the next control tick, that tick's included. */
function toControlTick(island: Island): AdvanceReport[] {
  const out: AdvanceReport[] = [];
  do out.push(island.step());
  while (island.tick % 4 !== 0);
  return out;
}

describe('the host protects a member by an input of the island', () => {
  it('queued with its tick and applied at it; refused, changing nothing, for an id that is no member', () => {
    const { island, coverId } = wreck();
    const at = island.tick + 2;
    expect(island.applyInput(input(at, { kind: 'protect', vesselId: coverId, on: true }, HOST))).toEqual({ appliedTick: at, accepted: true });
    island.step();
    expect(island.member(coverId)!.protected).toBe(false);
    island.step();
    expect(island.tick).toBe(at);
    // (Applied at the start of the advance from its tick.)
    island.step();
    expect(island.member(coverId)!.protected).toBe(true);
    const hash = island.hash();
    const refused = island.applyInput(input(island.tick, { kind: 'protect', vesselId: 'nobody', on: true }, HOST));
    expect(refused).toMatchObject({ accepted: false, reason: 'No vessel' });
    expect(island.hash()).toBe(hash);
    // A queued input for an id that is no member by its tick is refused when it comes due: the island is as it was.
    island.applyInput(input(island.tick + 1, { kind: 'protect', vesselId: 'nobody', on: true }, HOST));
    island.step();
    expect(island.members.filter((m) => m.protected).map((m) => m.vessel.id)).toEqual([coverId]);
  });

  it('THE FLAG IS STATE: the hash changes with it, the bytes carry it (decoded, the same hash and flag), a queued protection is carried in the bytes and applied at its tick, and the state copy takes it back with the state', () => {
    const { island, coverId, towerId } = wreck();
    const before = island.hash();
    const saved = island.saveState();
    protect(island, coverId);
    expect(island.hash()).not.toBe(before);
    const decoded = decodeIsland(deps(), island.encode());
    expect(decoded.hash()).toBe(island.hash());
    expect(decoded.member(coverId)!.protected).toBe(true);
    expect(decoded.member(towerId)!.protected).toBe(false);
    // The state of before the input: the member as it was, the hash too.
    island.restoreState(saved);
    expect(island.member(coverId)!.protected).toBe(false);
    expect(island.hash()).toBe(before);
    // Queued for a later tick, through the bytes.
    island.applyInput(input(island.tick + 3, { kind: 'protect', vesselId: towerId, on: true }, HOST));
    const carried = decodeIsland(deps(), island.encode());
    for (let i = 0; i < 4; i++) {
      island.step();
      carried.step();
      expect(carried.hash()).toBe(island.hash());
    }
    expect(carried.member(towerId)!.protected).toBe(true);
  });

  it('A PROTECTED PIECE IS NEVER WELDED AWAY AND TAKES NO WELD (debris is not welded INTO it either); the input with `on` false takes it back and the weld is made at the next control tick', () => {
    // Unprotected: the cover is welded into the tower at the first control tick.
    const plain = wreck();
    expect(weldsOf(toControlTick(plain.island))).toMatchObject([{ vesselId: plain.coverId, intoVesselId: plain.towerId, rule: 'budget' }]);
    for (const which of ['cover', 'tower'] as const) {
      const w = wreck();
      const kept = which === 'cover' ? w.coverId : w.towerId;
      protect(w.island, kept);
      expect(w.island.weldable(kept)).toBe(false);
      expect(w.island.weldable(which === 'cover' ? w.towerId : w.coverId)).toBe(true);
      for (let k = 0; k < 3; k++) expect(weldsOf(toControlTick(w.island)), `${which} protected, control tick ${k + 1}`).toEqual([]);
      expect(w.island.members).toHaveLength(2);
      protect(w.island, kept, false);
      expect(weldsOf(toControlTick(w.island))).toMatchObject([{ vesselId: w.coverId, intoVesselId: w.towerId }]);
    }
  });

  it('WHAT UN-PROTECTS: the member ceasing to be one (removed, and entered again under its id: not protected); a piece that breaks off a protected member is a new member, not protected, and the member keeps its flag', () => {
    const { island, coverId, towerId, coverRoot } = wreck();
    protect(island, coverId);
    const blob = island.encode();
    expect(island.applyInput(input(island.tick, { kind: 'remove', vesselId: coverId, reason: 'removed' }, HOST)).accepted).toBe(true);
    expect(island.member(coverId)).toBeNull();
    const again = decodeIsland(deps(), blob).member(coverId)!.vessel;
    island.add(again);
    expect(island.member(coverId)!.protected).toBe(false);
    // The weld, then the welded body protected, then the cover's root broken off it again.
    expect(weldsOf(toControlTick(island))).toMatchObject([{ vesselId: coverId, intoVesselId: towerId }]);
    protect(island, towerId);
    const welded = island.member(towerId)!;
    const op: IslandOp = { op: 'split', slot: welded.slot, cutJoints: [welded.vessel.parts.findIndex((p) => p.instanceId === coverRoot)], newVesselIds: [`${coverId}~2`] };
    island.applyOp(op);
    expect(island.member(`${coverId}~2`)!.protected).toBe(false);
    expect(island.member(towerId)!.protected).toBe(true);
  });

  it('A REPLICA, which is not given the host\'s inputs, is told the flag with the member: the island owes the member an outcome at the next control tick, and the replica is the server from there, to the hash', () => {
    const { island: server, coverId } = wreck();
    server.compactOutcomes = true;
    const replica = decodeIsland(deps(), server.encode(), { mode: 'predict' });
    const pending: AppliedOp[] = [];
    stepBoth(server, replica, pending);
    protect(server, coverId);
    const told: AppliedOp[] = [];
    do told.push(...stepBoth(server, replica, pending).server.ops);
    while (server.tick % 4 !== 0);
    expect(told.filter((o) => o.body.op === 'outcome').map((o) => o.vesselId)).toEqual([coverId]);
    expect(replica.member(coverId)!.protected).toBe(true);
    expect(replica.hash()).toBe(server.hash());
    for (let i = 0; i < 8; i++) {
      stepBoth(server, replica, pending);
      if (server.tick % 4 === 0) expect(replica.hash()).toBe(server.hash());
    }
  });
});
