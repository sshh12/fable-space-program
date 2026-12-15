/**
 * A DOCK OF TWO ASSEMBLIES EACH BORN OF A SPLIT (review 4, docs/qa/v2/contact-docking.review-4.md section 7: "NOT CHECKED"; the
 * lead asked for it in the form of the reviewer's probe q-asm - builder 26). Two stations, each with two piloted ferries
 * hard-docked at its side ports; ONE FERRY UNDOCKS FROM EACH (two assemblies, a station and a ferry each, born of a split, their
 * ids and their parts' origins and counts what the splits made them); the two assemblies are handed by value into an island of
 * their own (as a host hands a vessel over), their stations' forward ports meeting; CAPTURE AND HARD DOCK (one vessel of four
 * craft); then a pilot UNDOCKS HER FERRY from it. At each: q-asm's law - every vessel id once and every craft id once, an
 * assembly's id for a vessel of more than one craft and only for it, every pilot seated in the vessel that holds her capsule and
 * the helm of a member a pilot seated in it, the identity's guard never fired (`idGuard` 0); the island decoded from its bytes is
 * the island (the same bytes); and the island-level replica (decoded from the server's bytes when the two were handed in, given
 * the same inputs and the server's operations at their stamps) holds the same members by id and agrees with the server at a
 * control tick (`replicaAgrees`), two seconds on as well.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SimEvent } from '@/core/contracts/sim';
import { v3 } from '@/core/math/vec3';
import { decodeIsland, type AppliedOp, type Island } from '@/sim/island';
import type { Vessel } from '@/sim/vessel';
import { input, islandAt, loadLibrary, replicaAgrees, setup, stepBoth, type Setup } from '../sim-island/helpers';
import { arm, meet, middle } from './dockScenes';
import { craft, FERRY, lowOrbit, STATION } from './scenes';

let s: Setup;
beforeAll(async () => {
  s = setup(await loadLibrary());
});

/** The pilots, each in her own ferry: Ann and Bob at the station 'alpha', Cat and Dan at 'beta'. */
const FERRIES: readonly { pilot: string; ferry: string; station: 'alpha' | 'beta'; port: string }[] = [
  { pilot: 'pilot-a', ferry: 'a-ferry', station: 'alpha', port: 'sc-c-port-1' },
  { pilot: 'pilot-b', ferry: 'b-ferry', station: 'alpha', port: 'sc-c-port-2' },
  { pilot: 'pilot-c', ferry: 'c-ferry', station: 'beta', port: 'sc-c-port-1' },
  { pilot: 'pilot-d', ferry: 'd-ferry', station: 'beta', port: 'sc-c-port-2' },
];

/** Q-asm's law over an island; the pilots named are those still flying in it. What is wrong, or nothing. */
function lawful(island: Island, pilots: readonly (typeof FERRIES)[number][]): string[] {
  const bad: string[] = [];
  const ids = new Set<string>();
  const crafts = new Set<string>();
  for (const m of island.members) {
    if (ids.has(m.vessel.id)) bad.push(`the vessel id ${m.vessel.id} twice`);
    ids.add(m.vessel.id);
    if (m.vessel.crafts.length > 1 !== m.vessel.id.startsWith('a~')) bad.push(`${m.vessel.id} has ${m.vessel.crafts.length} craft`);
    for (const c of m.vessel.crafts) {
      if (crafts.has(c.craftId)) bad.push(`the craft id ${c.craftId} twice`);
      crafts.add(c.craftId);
    }
    if (m.pilot !== null && island.seatOf(m.pilot)?.vesselId !== m.vessel.id) bad.push(`${m.vessel.id}'s helm is ${m.pilot}, who sits in ${island.seatOf(m.pilot)?.vesselId}`);
  }
  for (const f of pilots) {
    const seat = island.seatOf(f.pilot);
    const holder = island.members.find((m) => m.vessel.parts.some((p) => p.instanceId === 'sc-capsule' && m.vessel.crafts[p.craft]!.craftId === f.ferry));
    if (!seat) bad.push(`${f.pilot} has no seat`);
    else if (!holder) bad.push(`${f.ferry}'s capsule is in no member`);
    else if (seat.vesselId !== holder.vessel.id) bad.push(`${f.pilot} sits in ${seat.vesselId}, her capsule is in ${holder.vessel.id}`);
  }
  if (island.idGuard !== 0) bad.push(`the identity's guard fired ${island.idGuard} times`);
  return bad;
}

const same = (x: Uint8Array, y: Uint8Array): boolean => x.length === y.length && x.every((b, k) => b === y[k]);

/** The island decoded from its bytes is the island: the same bytes again. */
const roundTrips = (island: Island): boolean => same(decodeIsland(s.deps, island.encode()).encode(), island.encode());

/** Step until `n` events of `type` (at most `ticks`); the events seen. */
function until(island: Island, type: SimEvent['type'], n: number, ticks: number): number {
  let seen = 0;
  for (let i = 0; i < ticks && seen < n; i++) seen += island.step().events.filter((e) => e.type === type).length;
  return seen;
}

/** THE TWO ASSEMBLIES BORN OF A SPLIT: the stations with their ferries docked, then Bob's and Dan's undocks; each returned in BCI with its pilot. */
function assembliesOfSplits(): { a: Vessel; b: Vessel; tick: number } {
  const orbit = lowOrbit(s.defs, 'earth', 400e3);
  const island = islandAt(s, 'earth');
  const stations = { alpha: craft(s.defs, STATION, 'alpha', orbit, v3.zero()), beta: craft(s.defs, STATION, 'beta', orbit, { x: 400, y: 0, z: 0 }) };
  island.add(stations.alpha);
  island.add(stations.beta);
  const offsets = [{ x: 0, y: 0, z: 60 }, { x: 0, y: 0, z: -60 }, { x: 400, y: 0, z: 60 }, { x: 400, y: 0, z: -60 }];
  FERRIES.forEach((f, k) => {
    const ferry = craft(s.defs, FERRY, f.ferry, orbit, offsets[k]!);
    const sp = arm(stations[f.station], f.port);
    const fp = arm(ferry, 'sc-port');
    meet(stations[f.station], sp, ferry, fp, middle(sp, fp));
    island.add(ferry, { pilot: f.pilot, attended: true });
  });
  expect(until(island, 'docked', 4, 60 * 120)).toBe(4);
  expect(island.members).toHaveLength(2);
  for (let i = 0; i < 120; i++) island.step();
  // THE SPLITS: Bob's and Dan's undocks of their own ferries.
  for (const f of [FERRIES[1]!, FERRIES[3]!]) {
    const r = island.applyInput(input(island.tick, { kind: 'command', vesselId: island.seatOf(f.pilot)!.vesselId, command: { kind: 'undock', portId: `${f.ferry}/sc-port` } }, f.pilot));
    expect(r.outcome?.ok, r.outcome?.reason).toBe(true);
  }
  expect(lawful(island, FERRIES)).toEqual([]);
  const holder = (craftId: string): string => island.members.find((m) => m.vessel.crafts.some((c) => c.craftId === craftId))!.vessel.id;
  const ids = [holder('alpha'), holder('beta')];
  expect(ids.map((id) => island.member(id)!.vessel.crafts.map((c) => c.craftId).sort())).toEqual([['a-ferry', 'alpha'], ['beta', 'c-ferry']]);
  for (let i = 0; i < 60; i++) island.step();
  const tick = island.tick;
  return { a: island.remove(ids[0]!)!, b: island.remove(ids[1]!)!, tick };
}

describe('a dock of two assemblies each born of a split (review 4, not checked; q-asm\'s law)', () => {
  it("the stations' forward ports meet: capture and hard dock, one vessel of four craft; then Ann undocks her ferry from it - lawful at each, the bytes decode to the island, the replica holds the same members and agrees", () => {
    const { a, b, tick } = assembliesOfSplits();
    const born = [a.id, b.id];
    // Handed by value into an island of their own: beta's forward port meeting alpha's, 5 cm off, closing in the band.
    const pa = arm(a, 'sc-fwd-port');
    const pb = arm(b, 'sc-fwd-port');
    meet(a, pa, b, pb, middle(pa, pb));
    const server = islandAt(s, 'earth', 'authoritative', 'i-2');
    expect(server.tick).toBeLessThanOrEqual(tick);
    while (server.tick < tick) server.advanceTo(tick);
    server.add(a);
    server.add(b);
    const flying = [FERRIES[0]!, FERRIES[2]!];
    for (const f of flying) expect(server.applyInput(input(server.tick, { kind: 'seat', vesselId: f.station === 'alpha' ? a.id : b.id, aboard: true, craftId: f.ferry }, f.pilot)).accepted).toBe(true);
    server.recordOps = true;
    expect(lawful(server, flying)).toEqual([]);
    const replica = decodeIsland(s.deps, server.encode(), { mode: 'predict' });
    const pending: AppliedOp[] = [];
    let docked: Extract<SimEvent, { type: 'docked' }> | null = null;
    for (let i = 0; i < 40 * 120 && docked === null; i++) for (const e of stepBoth(server, replica, pending).server.events) if (e.type === 'docked') docked = e;
    expect(docked, 'the two assemblies dock').not.toBeNull();
    // ONE VESSEL OF FOUR CRAFT: the base, an assembly already, keeps its id; the absorbed assembly's id is borne by nobody.
    expect(server.members).toHaveLength(1);
    const merged = server.members[0]!.vessel;
    expect(merged.crafts.map((c) => c.craftId).sort()).toEqual(['a-ferry', 'alpha', 'beta', 'c-ferry']);
    expect(merged.id).toBe(docked!.vesselId);
    expect(born).toContain(merged.id);
    expect(server.member(docked!.absorbedVesselId)).toBeNull();
    expect(born).toContain(docked!.absorbedVesselId);
    const check = (when: string): void => {
      expect(lawful(server, flying), when).toEqual([]);
      expect(roundTrips(server), `${when}: the island decoded from its bytes`).toBe(true);
      expect(replica.members.map((m) => m.vessel.id), when).toEqual(server.members.map((m) => m.vessel.id));
      while (server.tick % 4 !== 0) stepBoth(server, replica, pending);
      expect(replicaAgrees(server, replica), when).toBeNull();
    };
    check('docked');
    for (let i = 0; i < 240; i++) stepBoth(server, replica, pending);
    check('docked, 2 s on');
    // ANN UNDOCKS HER FERRY from the assembly of the two: given to both, where they stand.
    const x = input(server.tick, { kind: 'command', vesselId: server.seatOf('pilot-a')!.vesselId, command: { kind: 'undock', portId: 'a-ferry/sc-port' } }, 'pilot-a');
    expect(server.applyInput(x).outcome?.ok).toBe(true);
    expect(replica.applyInput(x).outcome?.ok).toBe(true);
    expect(server.members.map((m) => m.vessel.crafts.map((c) => c.craftId).sort().join('+')).sort()).toEqual(['a-ferry', 'alpha+beta+c-ferry']);
    check('Ann undocked');
    for (let i = 0; i < 240; i++) stepBoth(server, replica, pending);
    check('Ann undocked, 2 s on');
  });
});
