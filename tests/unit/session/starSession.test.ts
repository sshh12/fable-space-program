/**
 * A session about the star at 1 AU, on the Sun-rooted (staged) library (second review, N6 and N7).
 *  - The debug mutators hand every member of the island over with its state about the body: about the star a
 *    member's own `r`, `v` are offsets from the island's reference orbit, and `setVesselState` used to put the
 *    OTHER vessels down at those offsets (the pilot's craft ended 5,188 AU from the star).
 *  - The closest approaches to a vessel target list each approach once: a flat minimum (tens of thousands of km
 *    at 1 AU) used to be listed twice, at the cost of the next one. Against an independent propagation.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef, VehicleDef } from '@/core/contracts/defs';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { DEG } from '@/core/math/scalar';
import { quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';
import { createBodySystem } from '@/sim/bodies/bodySystem';
import { makeOrbit, propagate } from '@/sim/orbit/kepler';
import type { DiagnosedSession } from '../../../tools/sim/realWorld';
import { loadLibraryOver } from '../sim-island/helpers';
import { active, comState, flatTerrain, makeSim, orbitScenario } from '../sim-world/helpers';

const AU = 149_597_870_700;
const DAY = 86_400;
const other = (s: SimSnapshot): VesselSnapshot => s.vessels.find((v) => v.id !== s.activeVesselId)!;

describe('a session about the star at 1 AU', () => {
  let lib: DefLibrary;
  let scenario: ScenarioDef;
  let star: string;
  let mu: number;
  beforeAll(async () => {
    const defs = await loadLibraryOver();
    const system = createBodySystem(defs);
    star = system.starId;
    mu = system.body(star).mu;
    const mission = defs.vehicles[defs.scenarios['lunar-direct']!.vehicle]!;
    // Two capsules joined by the capsule adapter (the vehicle of vesselTarget.test.ts); the stage button parts them.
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
    const sunRadius = system.body(star).radius;
    scenario = { ...orbitScenario(lib.scenarios['lunar-direct']!, 't-star', star, AU - sunRadius, AU - sunRadius, 0, { inclinationDeg: 1 }), vehicle: vehicle.id, target: null };
  });

  /** The two capsules five seconds after they parted, about the star. */
  async function parted(): Promise<{ sim: DiagnosedSession; otherId: string }> {
    const sim = await makeSim(lib, scenario, flatTerrain(lib));
    expect(sim.commands.stage().ok).toBe(true);
    for (let k = 0; k < 600; k++) sim.step();
    const s = sim.snapshot();
    expect(s.vessels).toHaveLength(2);
    expect(active(s).bodyId).toBe(star);
    return { sim, otherId: other(s).id };
  }

  /** A state `ahead` metres ahead of `own` on its circular orbit, `higher` metres farther out, its plane tilted by `tiltDeg`. */
  function placed(own: { r: Vec3; v: Vec3 }, ahead: number, higher: number, tiltDeg: number): { r: Vec3; v: Vec3 } {
    const h = v3.normalize(v3.cross(own.r, own.v));
    const radius = v3.len(own.r) + higher;
    const r = v3.scale(v3.normalize(quat.rotate(quat.fromAxisAngle(h, ahead / v3.len(own.r)), own.r)), radius);
    const along = v3.scale(v3.normalize(v3.cross(h, r)), Math.sqrt(mu / radius));
    return { r, v: quat.rotate(quat.fromAxisAngle(v3.normalize(r), tiltDeg * DEG), along) };
  }

  it('debug.setVesselState and debug.setUt leave every other vessel where it is about the star', async () => {
    const { sim, otherId } = await parted();
    const before = sim.peek();
    const own = comState(active(before));
    const to = placed(own, 5000, 0, 0.3);
    sim.debug.setVesselState(otherId, star, to.r, to.v);
    let s = sim.peek();
    // The pilot's craft has not moved; the other one is where it was put.
    expect(v3.dist(comState(active(s)).r, own.r)).toBeLessThan(1e-3);
    expect(v3.dist(comState(active(s)).v, own.v)).toBeLessThan(1e-6);
    expect(v3.dist(other(s).r, to.r)).toBeLessThan(1e-3);
    expect(v3.dist(other(s).v, to.v)).toBeLessThan(1e-6);
    // And they fly on from there: a second later both are on their conics, 1 AU from the star.
    const a = makeOrbit(star, mu, own.r, own.v, before.simUt);
    for (let k = 0; k < 120; k++) sim.step();
    s = sim.peek();
    expect(Math.abs(v3.len(active(s).r) - AU)).toBeLessThan(1e6);
    expect(v3.dist(comState(active(s)).r, propagate(a, s.simUt).r)).toBeLessThan(0.01);
    expect(v3.len(active(s).v)).toBeLessThan(31_000);
    // The time jump: the clock moves, the states about the star stay (the conics are re-made at the new instant).
    const was = { own: comState(active(s)), other: comState(other(s)) };
    sim.debug.setUt(s.simUt + 1000);
    s = sim.peek();
    expect(v3.dist(comState(active(s)).r, was.own.r)).toBeLessThan(0.01);
    expect(v3.dist(comState(other(s)).r, was.other.r)).toBeLessThan(0.01);
    expect(v3.dist(comState(active(s)).v, was.own.v)).toBeLessThan(1e-5);
    for (let k = 0; k < 120; k++) sim.step();
    expect(Math.abs(v3.len(active(sim.peek()).r) - AU)).toBeLessThan(1e6);
    // A target on the moved vessel reads finite numbers (the plan's refresh used to hang on the state that was wrong).
    expect(sim.commands.setTarget({ kind: 'vessel', id: otherId })).toEqual({ ok: true });
    for (let k = 0; k < 8; k++) sim.step();
    const t = sim.peek().readouts.target!;
    expect(Number.isFinite(t.range) && Number.isFinite(t.rangeRate)).toBe(true);
    expect(t.range).toBeGreaterThan(4000);
    expect(t.range).toBeLessThan(400_000);
  }, 120_000);

  for (const [name, ahead, higher, tilt] of [
    ['5 km ahead, the plane tilted by 0.3 degrees', 5000, 0, 0.3],
    ['40 km ahead and 30 km farther out, tilted by 0.01 degrees', 40_000, 30_000, 0.01],
  ] as const) {
    it(`the closest approaches to a target ${name}: each approach once, in time order, the minima of an independent propagation`, async () => {
      const { sim, otherId } = await parted();
      const to = placed(comState(active(sim.peek())), ahead, higher, tilt);
      sim.debug.setVesselState(otherId, star, to.r, to.v);
      expect(sim.commands.setTarget({ kind: 'vessel', id: otherId })).toEqual({ ok: true });
      for (let k = 0; k < 8; k++) sim.step();
      const s = sim.peek();
      const listed = s.readouts.target!.closestApproaches;
      // Independent of the planner: the two centres of mass on their own conics, the separation every two minutes
      // over three revolutions, each minimum refined by trisection.
      const a = makeOrbit(star, mu, comState(active(s)).r, comState(active(s)).v, s.simUt);
      const b = makeOrbit(star, mu, comState(other(s)).r, comState(other(s)).v, s.simUt);
      const D = (t: number): number => v3.dist(propagate(a, t).r, propagate(b, t).r);
      const span = 3 * Math.min(a.period!, b.period!);
      const minima: { ut: number; distance: number }[] = [];
      const h = 120;
      let d0 = D(s.simUt);
      let d1 = D(s.simUt + h);
      for (let t = s.simUt + 2 * h; t <= s.simUt + span; t += h) {
        const d2 = D(t);
        if (d1 <= d0 && d1 < d2) {
          let lo = t - 2 * h;
          let hi = t;
          while (hi - lo > 1) {
            const m1 = lo + (hi - lo) / 3;
            const m2 = hi - (hi - lo) / 3;
            if (D(m1) < D(m2)) hi = m2;
            else lo = m1;
          }
          minima.push({ ut: 0.5 * (lo + hi), distance: D(0.5 * (lo + hi)) });
        }
        d0 = d1;
        d1 = d2;
      }
      expect(minima.length).toBeGreaterThanOrEqual(2);
      const days = (list: readonly { ut: number; distance: number }[]): string => list.map((x) => `+${((x.ut - s.simUt) / DAY).toFixed(3)} d ${Math.round(x.distance)} m`).join(', ');
      console.log(`closest approaches (${name}): listed ${days(listed)}; independent ${days(minima)}`);
      expect(listed.length).toBe(3);
      // No approach twice: each a day and more after the one before.
      for (let k = 1; k < listed.length; k++) expect(listed[k]!.ut - listed[k - 1]!.ut, `approaches ${k - 1} and ${k}`).toBeGreaterThan(DAY);
      // One in the first minutes (the two are still closing a little when the target is selected) is a minimum the
      // two-minute samples do not hold: it is judged by itself. Every later one is a minimum of the propagation, in order.
      const early = listed.filter((x) => x.ut - s.simUt < 2 * h);
      for (const x of early) {
        expect(D(x.ut)).toBeLessThanOrEqual(D(s.simUt) + 1e-3);
        expect(D(x.ut)).toBeLessThan(D(x.ut + 2 * h));
      }
      const later = listed.slice(early.length);
      expect(later.length).toBeGreaterThanOrEqual(2);
      later.forEach((x, k) => {
        // (A minimum this flat has its instant to minutes and its distance to the metre.)
        expect(Math.abs(x.ut - minima[k]!.ut), `approach ${k}: time`).toBeLessThan(600);
        expect(Math.abs(x.distance - minima[k]!.distance), `approach ${k}: distance`).toBeLessThan(1);
      });
    }, 120_000);
  }
});
