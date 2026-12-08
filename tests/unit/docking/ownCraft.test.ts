/**
 * A PILOT'S COMMANDS OF HER OWN CRAFT (the lead's decisions of 2026-12-08 on review 2's findings 2 and 3; ARCHITECTURE 7.5,
 * "craft sovereignty: each owner's commands for their own craft are always accepted"; `IslandImpl.command`).
 *
 * THE SEAT'S CRAFT, ALWAYS (finding 3): `stage` and `abort` fire the stack and the abort sequence of THE CRAFT HER SEAT
 * SITS IN, and `controlPoint` chooses a part of HER craft - whatever craft the helm is of, however the helm came to her (the
 * host's `helm` input without a craft, as the package's sovereignty case passes it; a seat taken again onto a helm its
 * holder left). Her control point is her seat's (island codec version 5).
 *
 * THE SCENE (the reviewer's `n-sovereignty` S2, S2b): an Atoll station with its last stage unfired, flown by its owner Sam,
 * and two crew ferries docked at two of its side ports, Ann's and Bob's: one vessel of three craft.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SimEvent } from '@/core/contracts/sim';
import { v3 } from '@/core/math/vec3';
import { decodeIsland, type Island } from '@/sim/island';
import type { Vessel } from '@/sim/vessel';
import { HOST, input, islandAt, loadLibrary, PILOT, setup, type Setup } from '../sim-island/helpers';
import { arm, meet, middle } from './dockScenes';
import { craft, FERRY, lowOrbit, STATION } from './scenes';

let s: Setup;
beforeAll(async () => {
  s = setup(await loadLibrary());
});

const ANN = PILOT;
const BOB = 'pilot-b';
const SAM = 'pilot-s';

/** The station (stages fired as `stationFired` says; 3: its last stage unfired) with Ann's ferry at side port 1 and Bob's at side port 2, flown to both hard docks. */
function assembly(stationPilot: boolean, stationFired = 3): { island: Island; id: string } {
  const orbit = lowOrbit(s.defs, 'earth', 400e3);
  const island = islandAt(s, 'earth');
  const station = craft(s.defs, STATION, 'station', orbit, v3.zero(), v3.zero(), undefined, stationFired);
  const a = craft(s.defs, FERRY, 'a-ferry', orbit, { x: 0, y: 0, z: 60 });
  const b = craft(s.defs, FERRY, 'b-ferry', orbit, { x: 0, y: 0, z: -60 });
  const s1 = arm(station, 'sc-c-port-1');
  const pa = arm(a, 'sc-port');
  meet(station, s1, a, pa, middle(s1, pa));
  const s2 = arm(station, 'sc-c-port-2');
  const pb = arm(b, 'sc-port');
  meet(station, s2, b, pb, middle(s2, pb));
  island.add(station, stationPilot ? { pilot: SAM, attended: true } : {});
  island.add(a, { pilot: ANN, attended: true });
  island.add(b, { pilot: BOB, attended: true });
  let docks = 0;
  for (let i = 0; i < 60 * 120 && docks < 2; i++) docks += island.step().events.filter((e: SimEvent) => e.type === 'docked').length;
  expect(docks).toBe(2);
  expect(island.members).toHaveLength(1);
  return { island, id: island.members[0]!.vessel.id };
}

/** A command of an account at the island's tick: the outcome's reason, 'ok', or the refusal's reason; the events of an accepted one. */
function command(island: Island, id: string, accountId: string, c: object): { said: string; events: SimEvent[] } {
  const r = island.applyInput(input(island.tick, { kind: 'command', vesselId: id, command: c } as never, accountId));
  if (!r.accepted) return { said: r.reason ?? 'refused', events: [] };
  return { said: r.outcome?.ok ? 'ok' : (r.outcome?.reason ?? 'refused'), events: r.report?.events ?? [] };
}

/** Each craft's next stage and its lockout, by craft id, over every member. */
function stacks(island: Island): Map<string, { next: number; lockout: number }> {
  const out = new Map<string, { next: number; lockout: number }>();
  for (const m of island.members) for (const c of m.vessel.crafts) out.set(c.craftId, { next: c.nextStage, lockout: c.stageLockout });
  return out;
}

const helmPart = (island: Island, id: string): string => {
  const v: Vessel = island.member(id)!.vessel;
  return `${v.crafts[v.parts[v.helm.controlPart]!.craft]!.craftId}/${v.parts[v.helm.controlPart]!.instanceId}`;
};

describe("the seat's craft, always: stage, abort and the control point act on the craft her seat sits in", () => {
  it('THE HELM PASSED BY THE HOST WITHOUT A CRAFT (S2): her control point is a part of her craft; her stage fires her stack, never the station\'s', () => {
    const { island, id } = assembly(true);
    expect(island.member(id)!.pilot).toBe(SAM);
    expect(island.applyInput(input(island.tick, { kind: 'helm', vesselId: id, pilot: ANN, craftId: null, controlPartKey: null }, HOST)).accepted).toBe(true);
    expect(island.member(id)!.pilot).toBe(ANN);
    expect(command(island, id, ANN, { kind: 'controlPoint', partKey: 'station/sc-core' }).said).toBe('No such part on this craft');
    expect(command(island, id, ANN, { kind: 'controlPoint', partKey: 'a-ferry/sc-capsule' }).said).toBe('ok');
    expect(helmPart(island, id)).toBe('a-ferry/sc-capsule');
    const before = stacks(island);
    const r = command(island, id, ANN, { kind: 'stage' });
    expect(r.said).toBe('ok');
    const after = stacks(island);
    // Her stack moved by one stage; the station's and Bob's did not; the stage the station's stack holds next was not fired.
    expect(after.get('a-ferry')!.next).toBe(before.get('a-ferry')!.next + 1);
    expect(after.get('station')).toEqual(before.get('station'));
    expect(after.get('b-ferry')).toEqual(before.get('b-ferry'));
    expect(r.events.filter((e) => e.type === 'stageFired').map((e) => (e as { label: string }).label)).toEqual(['Service module jettison']);
  });

  it('A HELM ITS HOLDER LEFT, TAKEN BY A SEAT AGAIN (S2b): her stage fires her stack; her abort runs her craft\'s sequence', () => {
    const { island, id } = assembly(true);
    expect(island.applyInput(input(island.tick, { kind: 'seat', vesselId: id, aboard: false }, SAM)).accepted).toBe(true);
    expect(island.applyInput(input(island.tick, { kind: 'seat', vesselId: id, aboard: true, craftId: 'a-ferry' }, ANN)).accepted).toBe(true);
    const ann = island.seatOf(ANN)!;
    expect(ann.craftId).toBe('a-ferry');
    // The helm its holder left is hers (a vacant helm is taken at once); the helm's craft was the station's.
    expect(island.member(ann.vesselId)!.pilot).toBe(ANN);
    const before = stacks(island);
    const r0 = command(island, ann.vesselId, ANN, { kind: 'stage' });
    expect(r0.said).toBe('ok');
    const after = stacks(island);
    expect(after.get('a-ferry')!.next).toBe(before.get('a-ferry')!.next + 1);
    expect(after.get('station')).toEqual(before.get('station'));
    expect(r0.events.filter((e) => e.type === 'stageFired').map((e) => (e as { label: string }).label)).toEqual(['Service module jettison']);
    // The abort, on a fresh assembly at the same helm: her craft's sequence and lockout, nobody else's.
    const second = assembly(true);
    expect(second.island.applyInput(input(second.island.tick, { kind: 'helm', vesselId: second.id, pilot: ANN, craftId: null, controlPartKey: null }, HOST)).accepted).toBe(true);
    const was = stacks(second.island);
    const r = command(second.island, second.id, ANN, { kind: 'abort' });
    expect(r.said).toBe('ok');
    const now = stacks(second.island);
    expect(now.get('a-ferry')!.lockout).toBeGreaterThan(0);
    expect(now.get('station')).toEqual(was.get('station'));
    expect(now.get('b-ferry')).toEqual(was.get('b-ferry'));
  });

  it('HER CONTROL POINT IS HER SEAT\'S (island codec version 5): set at the helm to her port, it is the helm\'s control part, and it survives the island\'s bytes', () => {
    const { island, id } = assembly(true);
    expect(island.applyInput(input(island.tick, { kind: 'helm', vesselId: id, pilot: ANN, craftId: null, controlPartKey: null }, HOST)).accepted).toBe(true);
    expect(command(island, id, ANN, { kind: 'controlPoint', partKey: 'a-ferry/sc-port' }).said).toBe('ok');
    expect(island.seatOf(ANN)!.controlPart).toBe('a-ferry/sc-port');
    expect(helmPart(island, id)).toBe('a-ferry/sc-port');
    const copy = decodeIsland(s.deps, island.encode());
    expect(copy.seatOf(ANN)!.controlPart).toBe('a-ferry/sc-port');
    expect(copy.hash()).toBe(island.hash());
    // Back to her command part.
    expect(command(island, id, ANN, { kind: 'controlPoint', partKey: null }).said).toBe('ok');
    expect(island.seatOf(ANN)!.controlPart).toBeNull();
    expect(helmPart(island, id)).toBe('a-ferry/sc-capsule');
  });
});
