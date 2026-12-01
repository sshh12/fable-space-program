/**
 * The second ship of a single-clock session whose conic meets the air (decision 24 of the island-core hand-off;
 * second review, N8), at the level of the host. A ship that is no debris is never flown by the Reduced tier:
 *  - about the body of the pilot's island it ENTERS that island at its entry tick and flies on at full
 *    fidelity, unattended, however far away it is; while it must be integrated the pilot's rails warp is
 *    refused, and the refusal NAMES it and says why;
 *  - about another body it is HELD at its entry state: it does not move about its body, its age stands, and the
 *    snapshot says so with the contract's words for a vessel that is behind the viewer's clock (`presence`
 *    'projectedEcho', `timeOffset` the ticks it has been held); a target on it reads a range rate of what the
 *    pilot sees (the ship stands), not of the velocity it will fly on with; the cycling keys do not reach it
 *    (another body); it flies on from that state when the pilot's island is about its body again.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef, VehicleDef } from '@/core/contracts/defs';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { v3 } from '@/core/math/vec3';
import type { DiagnosedSession } from '../../../tools/sim/realWorld';
import { active, comState, flatTerrain, loadLibrary, makeSim, orbitScenario } from './helpers';

const other = (s: SimSnapshot): VesselSnapshot => s.vessels.find((v) => v.id !== s.activeVesselId)!;

describe('a second ship whose conic meets the air', () => {
  let lib: DefLibrary;
  let terrain: TerrainProvider;
  let scenario: ScenarioDef;
  let simTop: number;
  let earthRadius: number;
  beforeAll(async () => {
    const defs = await loadLibrary();
    const mission = defs.vehicles[defs.scenarios['lunar-direct']!.vehicle]!;
    // Two capsules joined by the capsule adapter (the vehicle of vesselTarget.test.ts): both can be commanded.
    const vehicle: VehicleDef = {
      ...mission,
      id: 't-twin',
      name: 'Twin capsules',
      parts: [
        { id: 'capsule-a', def: 'kestrel-capsule', parent: null, stageGroup: 'a' },
        { id: 'joint', def: 'heron-capsule-adapter', parent: 'capsule-a', parentNode: 'bottom', node: 'top', stageGroup: 'b' },
        { id: 'capsule-b', def: 'kestrel-capsule', parent: 'joint', parentNode: 'bottom', node: 'top', stageGroup: 'b' },
      ],
      stageGroups: [
        { id: 'a', label: 'Capsule A' },
        { id: 'b', label: 'Capsule B' },
      ],
      stages: [{ label: 'Part', icon: 'decoupler', actions: [{ kind: 'decouple', part: 'joint' }] }],
      abort: [],
      actionGroups: {},
      cockpit: null,
    };
    lib = { ...defs, vehicles: { ...defs.vehicles, [vehicle.id]: vehicle } };
    terrain = flatTerrain(lib);
    scenario = { ...orbitScenario(lib.scenarios['lunar-direct']!, 't-held', 'earth', 300000, 300000, 0), vehicle: vehicle.id, target: null };
    simTop = lib.bodies['earth']!.atmosphere!.simTop;
    earthRadius = lib.bodies['earth']!.radius;
  });

  /**
   * The two capsules in low orbit, the second one slowed by 100 m/s (its conic dips into the air half a revolution
   * on) and out of the pilot's island: a commanded ship on rails outside it.
   */
  async function second(): Promise<{ sim: DiagnosedSession; own: string; otherId: string }> {
    const sim = await makeSim(lib, scenario, terrain);
    expect(sim.commands.stage().ok).toBe(true);
    for (let k = 0; k < 600; k++) sim.step();
    let s = sim.snapshot();
    expect(s.vessels).toHaveLength(2);
    const o = other(s);
    expect(o.controllable).toBe(true);
    sim.debug.setVesselState(o.id, 'earth', o.r, v3.scale(o.v, 1 - 100 / v3.len(o.v)));
    for (let k = 0; k < 240 && other(sim.peek()).tier === 'full'; k++) for (let n = 0; n < 120; n++) sim.step();
    s = sim.peek();
    expect(other(s).tier).toBe('rails');
    expect(other(s).presence).toBe('solid');
    return { sim, own: s.activeVesselId!, otherId: o.id };
  }

  /** Rails warp until `done`, a minute of the clock at a time. */
  function coast(sim: DiagnosedSession, done: (s: SimSnapshot) => boolean, minutes: number): SimSnapshot {
    sim.commands.setWarpLevel(6);
    for (let k = 0; k < minutes && !done(sim.peek()); k++) {
      const t = sim.peek().simUt;
      sim.advanceRails(t + 60);
      // (Where the clock cannot coast, it steps.)
      if (sim.peek().simUt === t) for (let n = 0; n < 120; n++) sim.step();
    }
    return sim.peek();
  }

  it('about the pilot\'s body it enters the island at its entry and flies on unattended; the pilot\'s rails warp is refused with a reason that names it and says why', async () => {
    const { sim, otherId } = await second();
    const s = coast(sim, (x) => other(x).tier === 'full', 90);
    const o = other(s);
    // In the pilot's island, at the top of the air, far beyond any join distance from the pilot.
    expect(o.tier).toBe('full');
    expect(o.presence).toBe('solid');
    expect(o.timeOffset).toBe(0);
    expect(Math.abs(v3.len(comState(o).r) - earthRadius - simTop)).toBeLessThan(2000);
    expect(v3.dist(comState(o).r, comState(active(s)).r)).toBeGreaterThan(100_000);
    // The pilot's own craft could coast; the other one holds the clock, and the refusal says so.
    const asked = sim.commands.setWarpLevel(6);
    expect(asked.ok).toBe(false);
    const w = sim.peek();
    expect(w.warp.index).toBeLessThanOrEqual(3);
    expect(w.warp.limitedBy).toContain(o.name);
    expect(w.warp.limitedBy).toMatch(/^Cannot warp on rails: .* (atmosphere|ground)/);
    expect((asked as { reason?: string }).reason).toBe(w.warp.limitedBy);
    expect(w.time.limitedBy).toMatchObject({ kind: 'physics', text: w.warp.limitedBy, vesselIds: [otherId] });
    // It flies: a minute on it is deep in the air, and the reason is the air.
    for (let k = 0; k < 7200; k++) sim.step();
    const later = sim.peek();
    if (later.vessels.some((v) => v.id === otherId)) {
      expect(v3.len(comState(other(later)).r) - earthRadius).toBeLessThan(simTop);
      expect(later.warp.limitedBy).toBe(`Cannot warp on rails: ${o.name} is in an atmosphere`);
    }
  }, 180_000);

  it('about another body it is held at its entry state and shown as held; a target on it reads no fictitious range rate; it flies on when the pilot\'s island is about its body again', async () => {
    const { sim, own, otherId } = await second();
    const leo = active(sim.peek());
    const back = { r: leo.r, v: leo.v };
    // The pilot goes about the Moon (a low circular orbit); the second ship stays about the Earth.
    sim.debug.setVesselState(own, 'moon', { x: 1_837_400, y: 0, z: 0 }, { x: 0, y: 1633, z: 0 });
    expect(active(sim.peek()).bodyId).toBe('moon');
    let s = coast(sim, (x) => other(x).presence !== 'solid', 120);
    let o = other(s);
    // HELD: where its conic met the air, and said to be behind the viewer's clock.
    expect(o.presence).toBe('projectedEcho');
    expect(o.bodyId).toBe('earth');
    expect(Math.abs(v3.len(comState(o).r) - earthRadius - simTop)).toBeLessThan(2000);
    const heldAt = s.time.myTick + o.timeOffset;
    expect(o.timeOffset).toBeLessThanOrEqual(0);
    const at = { r: o.r, age: o.age };
    // Five days on: it has not moved about the Earth, its age stands, and its offset is the time it has been held.
    for (let k = 0; k < 5 * 24 * 6; k++) sim.advanceRails(sim.peek().simUt + 600);
    s = sim.peek();
    o = other(s);
    expect(s.time.myTick - heldAt).toBeGreaterThan(4.9 * 86_400 * 120);
    expect(v3.dist(o.r, at.r)).toBe(0);
    expect(o.age).toBe(at.age);
    expect(o.presence).toBe('projectedEcho');
    expect(o.timeOffset).toBe(heldAt - s.time.myTick);
    // It does not hold the pilot's clock.
    expect(s.warp.limitedBy ?? '').not.toContain('Cannot warp on rails');
    // A target on it: the read-out says what it is, and the range rate is the rate at which the range changes.
    sim.commands.setWarpLevel(0);
    expect(sim.commands.setTarget({ kind: 'vessel', id: otherId })).toEqual({ ok: true });
    for (let k = 0; k < 8; k++) sim.step();
    const t0 = sim.peek();
    for (let k = 0; k < 240; k++) sim.step();
    const t1 = sim.peek();
    const target = t1.readouts.target!;
    expect(target.presence).toBe('projectedEcho');
    expect(target.timeOffset).toBe(heldAt - t1.time.myTick);
    expect(target.closestApproaches).toEqual([]);
    const measured = (t1.readouts.target!.range - t0.readouts.target!.range) / (t1.simUt - t0.simUt);
    expect(Math.abs(0.5 * (t0.readouts.target!.rangeRate + target.rangeRate) - measured)).toBeLessThan(1);
    // (The velocity it will fly on with is 7.8 km/s: none of it is in that number.)
    expect(Math.abs(target.rangeRate)).toBeLessThan(3000);
    // The cycling keys reach a ship about the pilot's own body only.
    expect(sim.commands.cycleActiveVessel(1)).toEqual({ ok: false, reason: 'No other controllable vessel in range' });
    // The pilot's island is about the Earth again: the ship enters it and flies on from the state it was held at.
    sim.debug.setVesselState(own, 'earth', back.r, back.v);
    for (let k = 0; k < 8; k++) sim.step();
    s = sim.peek();
    o = other(s);
    expect(o.presence).toBe('solid');
    expect(o.timeOffset).toBe(0);
    expect(o.tier).toBe('full');
    expect(v3.dist(o.r, at.r)).toBeGreaterThan(100);
    expect(v3.dist(o.r, at.r)).toBeLessThan(2000);
    expect(s.warp.limitedBy ?? s.time.limitedBy?.text ?? '').not.toBe('');
    sim.commands.setWarpLevel(6);
    expect(sim.peek().warp.limitedBy).toContain(o.name);
  }, 180_000);
});
