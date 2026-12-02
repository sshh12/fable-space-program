/**
 * THE SNAPSHOT SHOWS EVERY VESSEL THE PLAYER CAN SEE, WHICHEVER ISLAND STEPS IT (hand-off 1.G item 6). A ship
 * of the pilot's that flies unattended in an island of its own (lead decision of 2026-11-30: the held ship) is
 * a member of that island and no object of the far set: the presenter reads the set of islands the session
 * sees, so the ship is in `SimSnapshot.vessels` with an honest tier and `presence`, it can be selected as a
 * target, and its loss is a vessel leaving the snapshot like any other.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { v3 } from '@/core/math/vec3';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import type { Vessel } from '@/sim/vessel';
import { viewOfMember } from '@/sim/view/host';
import { orbiter } from '../sim-island/helpers';
import { comState, flatTerrain, loadLibrary, orbitScenario, withScenario } from '../sim-world/helpers';
import { inconsistencies } from './helpers';

const CAPSULE = 7;
const byId = (s: SimSnapshot, id: string): VesselSnapshot | undefined => s.vessels.find((v) => v.id === id);

describe("a ship of the pilot's in an island of its own is in the snapshot", () => {
  let defs: DefLibrary;
  let terrain: TerrainProvider;
  let mu: number;
  let radius: number;
  beforeAll(async () => {
    const base = await loadLibrary();
    defs = withScenario(withScenario(base, orbitScenario(base.scenarios['lunar-direct']!, 't-own-body', 'earth', 300_000, 300_000, CAPSULE)), orbitScenario(base.scenarios['lunar-direct']!, 't-other-body', 'moon', 100_000, 100_000, CAPSULE));
    terrain = flatTerrain(defs);
    mu = defs.bodies['earth']!.mu;
    radius = defs.bodies['earth']!.radius;
  });

  /** The session of `scenarioId` with a second capsule of the pilot's about the Earth whose conic dips into the air half a revolution on, flown to that entry. */
  async function atTheEntry(scenarioId: string): Promise<{ sim: LocalUniverseSession; second: Vessel }> {
    const sim = createLocalSession(defs, scenarioId, { terrain });
    await sim.ready;
    const second = orbiter(defs, 'second', CAPSULE, mu, radius + 300_000, { x: 0, y: 0, z: 400_000 }, { x: 0, y: -100, z: 0 });
    second.name = 'Second';
    sim.addVessel(second, 'earth');
    // Outside every island it is an object of the far set, on rails, and in the snapshot as before.
    expect(byId(sim.peek(), 'second')).toMatchObject({ tier: 'rails', presence: 'solid', timeOffset: 0, bodyId: 'earth' });
    expect(sim.commands.setWarpLevel(6).ok).toBe(true);
    for (let k = 0; k < 4000 && sim.universeHost.islands.size < 2; k++) {
      const before = sim.ut;
      if (sim.advanceRails(Math.min(sim.nextEventUt, before + 60)) === before) sim.step();
    }
    expect(sim.universeHost.islands.size).toBe(2);
    return { sim, second };
  }

  for (const [name, scenarioId, pilotBody] of [
    ['about the body the pilot flies about', 't-own-body', 'earth'],
    ['about another body than the pilot (the pilot about the Moon, the ship re-entering at the Earth)', 't-other-body', 'moon'],
  ] as const) {
    it(`${name}: listed with its island's state, tier 'full', solid on the pilot's clock; a target with a read-out; gone from the list when it is lost`, async () => {
      const { sim, second } = await atTheEntry(scenarioId);
      const own = sim.universeHost.islandOfMember('second')!;
      expect(own.island).not.toBe(sim.universeHost.islands.get(sim.directory.vessels.get(sim.active.id)!.islandId!)!.island);
      expect(sim.far.find('second')).toBeNull();
      expect(sim.islands).toEqual([own.island]);
      for (let k = 0; k < 240; k++) sim.step();
      const s = sim.peek();
      expect(s.vessels.map((v) => v.id).sort()).toEqual([sim.active.id, 'second'].sort());
      const shown = byId(s, 'second')!;
      // What the snapshot states of it is its island's member, at the clock's tick.
      expect(shown).toMatchObject({ name: 'Second', bodyId: 'earth', tier: 'full', translationMode: 'integrated', presence: 'solid', timeOffset: 0, controllable: true, situation: 'flying' });
      expect(own.island.tick).toBe(sim.tick);
      expect(v3.dist(shown.r, own.island.stateOf('second')!.r)).toBe(0);
      expect(v3.dist(shown.v, own.island.stateOf('second')!.v)).toBe(0);
      expect(shown.age).toBeCloseTo(second.age, 9);
      expect(shown.parts.length).toBe(second.parts.length);
      expect(shown.aero.airDensity).toBeGreaterThan(0);
      // Its ROOT position is in the frame of the snapshot (about the pilot's body), where the map marks it.
      const pilot = s.vessels.find((v) => v.id === s.activeVesselId)!;
      expect(pilot.bodyId).toBe(pilotBody);
      const earth = s.bodies.find((b) => b.id === 'earth')!;
      expect(v3.dist(shown.rRoot, v3.add(earth.rRoot, shown.r))).toBeLessThan(1e-3);
      // It is a target like any vessel in view: selected, read out, and the read-out agrees with where the two are.
      expect(sim.commands.setTarget({ kind: 'vessel', id: 'second' })).toEqual({ ok: true });
      for (let k = 0; k < 8; k++) sim.step();
      const t = sim.peek();
      const target = t.readouts.target!;
      expect(target.ref).toEqual({ kind: 'vessel', id: 'second' });
      expect(target).toMatchObject({ presence: 'solid', timeOffset: 0 });
      const a = comState(t.vessels.find((v) => v.id === t.activeVesselId)!);
      const b = comState(byId(t, 'second')!);
      const moon = t.bodies.find((x) => x.id === pilotBody)!;
      const earthNow = t.bodies.find((x) => x.id === 'earth')!;
      const range = v3.dist(v3.add(moon.rRoot, a.r), v3.add(earthNow.rRoot, b.r));
      expect(Math.abs(target.range - range)).toBeLessThan(Math.max(1, range * 1e-9));
      expect(Number.isFinite(target.rangeRate)).toBe(true);
      // The pilot may not take it from here: it is beyond the seat reach; and the directory is consistent throughout.
      expect(sim.commands.cycleActiveVessel(1).ok).toBe(false);
      expect(inconsistencies(sim)).toEqual([]);
      // When it is gone (the directory removes it), it leaves the snapshot, the target ends, and its fate is on record.
      sim.directory.remove('second', 'destroyed', true);
      sim.universeHost.settle();
      for (let k = 0; k < 8; k++) sim.step();
      const after = sim.peek();
      expect(byId(after, 'second')).toBeUndefined();
      expect(after.readouts.target).toBeNull();
      expect(sim.debrisLog().map((f) => f.vesselId)).toContain('second');
      expect(sim.universeHost.islands.size).toBe(1);
      expect(inconsistencies(sim)).toEqual([]);
    }, 120_000);
  }

  it('a member of an island that stands behind the clock is said to be behind: a projected echo with the ticks, where it stands', async () => {
    const { sim } = await atTheEntry('t-own-body');
    const own = sim.universeHost.islandOfMember('second')!;
    const m = own.island.member('second')!;
    expect(viewOfMember(own.island, m).heldOffset).toBeNull();
    expect(viewOfMember(own.island, m, own.island.tick).heldOffset).toBeNull();
    const behind = viewOfMember(own.island, m, own.island.tick + 240);
    expect(behind.heldOffset).toBe(-240);
    expect(behind.tier).toBe('full');
    expect(v3.dist(behind.r, own.island.stateOf('second')!.r)).toBe(0);
  });
});
