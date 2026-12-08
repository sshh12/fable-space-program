/**
 * Which vessels the vessel feature shows fading out after they left the snapshot (`departedVessels`): debris
 * that expired does, a vessel that was destroyed does not, and a vessel that docked does not either: its parts
 * are drawn by the vessel that absorbed it, and a fading copy would be the same hardware twice.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { firstPresentableVehicleId } from '@/core/access/presentable';
import type { DefLibrary } from '@/core/contracts/defs';
import type { SimEvent, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { partKey } from '@/core/access/snapshotAccess';
import { departedVessels } from '@/render/vehicle/vesselFeature';
import { assembleVessel, vesselPartSnapshots } from '@/sim/vessel/public';

let defs: DefLibrary;
let base: SimSnapshot;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  base = createFakeSim(defs, { scene: 'lowOrbit' }).peek();
});

/** A vessel `id` of one launched craft `craft-<id>` of the library's first presentable vehicle. */
const vesselOf = (id: string): VesselSnapshot => {
  const craftId = `craft-${id}`;
  const parts = vesselPartSnapshots(assembleVessel(defs, firstPresentableVehicleId(defs)!, { craft: { craftId, ownerId: null, name: id, joinedTick: 0 } }));
  return { ...base.vessels[0]!, id, parts, crafts: [{ ...base.vessels[0]!.crafts![0]!, id: craftId, parent: null }] };
};

const snapshotOf = (vessels: VesselSnapshot[], events: SimEvent[] = []): SimSnapshot => ({ ...base, vessels, events, activeVesselId: vessels[0]!.id, followedVesselId: vessels[0]!.id });

const ids = (vessels: VesselSnapshot[]): string[] => vessels.map((v) => v.id);

describe('the vessels that fade out after they left the snapshot', () => {
  it('a craft standing on its pad that another one replaces where it stands leaves no fading copy (the menu changing its display craft); one replaced far away, or in flight, fades as before', () => {
    const onPad = (id: string, r = base.vessels[0]!.r): VesselSnapshot => ({ ...vesselOf(id), situation: 'prelaunch', r });
    const a = onPad('display-a');
    expect(departedVessels(snapshotOf([a]), snapshotOf([onPad('display-b')]))).toEqual([]);
    expect(departedVessels(snapshotOf([{ ...a, situation: 'landed' }]), snapshotOf([onPad('display-b')]))).toEqual([]);
    const far = { ...a.r, x: a.r.x + 10_000 };
    expect(ids(departedVessels(snapshotOf([a]), snapshotOf([onPad('display-b', far)])))).toEqual(['display-a']);
    // (In flight: a departure where a new vessel stands keeps its fade, as the docking cases below hold.)
    expect(ids(departedVessels(snapshotOf([vesselOf('a')]), snapshotOf([vesselOf('b')])))).toEqual(['a']);
  });

  it('a vessel that docked leaves no fading copy: the vessel that absorbed it draws its parts', () => {
    const station = vesselOf('station');
    const tug = vesselOf('tug');
    const before = snapshotOf([station, tug]);
    // Hard dock: the tug's parts and its craft are the station's from this snapshot on, and the tug's id is gone.
    const merged: VesselSnapshot = { ...station, parts: [...station.parts, ...tug.parts], crafts: [...station.crafts!, ...tug.crafts!] };
    const port = (v: VesselSnapshot): string => partKey(v.crafts![0]!.id, v.parts[0]!.instanceId);
    const docked: SimEvent = { type: 'docked', ut: base.ut, vesselId: 'station', partId: port(station), otherPartId: port(tug), absorbedVesselId: 'tug' };
    expect(departedVessels(before, snapshotOf([merged], [docked]))).toEqual([]);
    // The same snapshot without the event is a vessel that went away: it fades. (With the docking of another pair
    // whose merged vessel holds the tug's parts, it does not: those parts are drawn there, B15 below.)
    expect(ids(departedVessels(before, snapshotOf([merged])))).toEqual(['tug']);
    expect(ids(departedVessels(before, snapshotOf([merged], [{ ...docked, absorbedVesselId: 'other' }])))).toEqual([]);
    // A docking elsewhere (its merged vessel is another, which does not hold the tug's parts) leaves the tug to fade.
    expect(ids(departedVessels(before, snapshotOf([merged], [{ ...docked, vesselId: 'elsewhere', absorbedVesselId: 'other' }])))).toEqual(['tug']);
    // Only the vessel the event names as absorbed: debris that expires in the snapshot of a docking still fades.
    const debris = vesselOf('debris');
    expect(ids(departedVessels(snapshotOf([station, tug, debris]), snapshotOf([merged], [docked])))).toEqual(['debris']);
  });

  it('at a hard dock the base vessel leaves no fading copy either when the merged vessel is a new one (B15)', () => {
    // Request vehicle-pad-15, B15: the merged vessel of a hard dock may carry a new id, so the base vessel left the
    // snapshot as well, and the event names only the absorbed one: the base vessel flew off fading for 1.2 s.
    const station = vesselOf('station');
    const tug = vesselOf('tug');
    const debris = vesselOf('debris');
    const before = snapshotOf([station, tug, debris]);
    const merged: VesselSnapshot = { ...station, id: 'station+tug', parts: [...station.parts, ...tug.parts], crafts: [...station.crafts!, ...tug.crafts!] };
    const port = (v: VesselSnapshot): string => partKey(v.crafts![0]!.id, v.parts[0]!.instanceId);
    const docked: SimEvent = { type: 'docked', ut: base.ut, vesselId: 'station+tug', partId: port(station), otherPartId: port(tug), absorbedVesselId: 'tug' };
    // Both of the pair are drawn by the merged vessel; the debris that expired in the same snapshot still fades.
    expect(ids(departedVessels(before, snapshotOf([merged], [docked])))).toEqual(['debris']);
    // Without the event, the same snapshot is three vessels that went away (no part is matched outside a docking).
    expect(ids(departedVessels(before, snapshotOf([merged])))).toEqual(['station', 'tug', 'debris']);
    // A vessel of the old snapshot none of whose parts the new one holds fades even in the snapshot of a docking.
    expect(ids(departedVessels(snapshotOf([station, tug]), snapshotOf([{ ...merged, parts: tug.parts, crafts: tug.crafts }], [docked])))).toEqual(['station']);
  });

  it('expired debris fades, a destroyed vessel does not, and a vessel still in the snapshot is not looked at', () => {
    const ship = vesselOf('ship');
    const a = vesselOf('a');
    const b = vesselOf('b');
    const c = vesselOf('c');
    const before = snapshotOf([ship, a, b, c]);
    const removed = (vesselId: string, reason: 'expired' | 'impact' | 'burnedUp'): SimEvent => ({ type: 'vesselRemoved', ut: base.ut, vesselId, reason });
    expect(departedVessels(before, before)).toEqual([]);
    expect(ids(departedVessels(before, snapshotOf([ship], [removed('a', 'expired'), removed('b', 'impact'), removed('c', 'burnedUp')])))).toEqual(['a']);
    // A removal without an event (a snapshot a session did not explain) fades as before.
    expect(ids(departedVessels(before, snapshotOf([ship, b])))).toEqual(['a', 'c']);
  });
});
