/**
 * A body without a surface has no ground (review of solar-system-sim, finding 5; lead decision B). The
 * environment used to answer a ground height of 0 for a body without terrain, which gave a giant a solid
 * sphere at its MEAN radius: thousands of km above the top of its air at the poles, where the spheroid is
 * flattened. Here the review's passes: a polar orbit whose periapsis is 500 km above the top of the air over
 * the pole (inside the mean-radius sphere) flies through, at Jupiter and at Saturn; the floor rule, measured
 * from the spheroid, is the only end there.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SimEvent } from '@/core/contracts/sim';
import { quat } from '@/core/math/quat';
import { v3 } from '@/core/math/vec3';
import { BodyFrames, comStateOf, createIsland } from '@/sim/island';
import { makeOrbit, propagate } from '@/sim/orbit/kepler';
import { loadLibraryOver, orbiter, PILOT, setup, TICK0, type Setup } from './helpers';

describe('a body without a surface', () => {
  let s: Setup;
  beforeAll(async () => {
    s = setup(await loadLibraryOver());
  });

  for (const bodyId of ['jupiter', 'saturn']) {
    it(`${bodyId}: a polar pass 500 km above the top of the air over the pole, inside the mean-radius sphere, flies through`, () => {
      const def = s.defs.bodies[bodyId]!;
      expect(def.surface).toBe('none');
      const mu = s.system.body(bodyId).mu;
      const polar = def.shape!.polarRadius;
      const periapsis = polar + def.atmosphere!.simTop + 500_000;
      // The point of the finding: that periapsis is under the sphere of the mean radius.
      expect(periapsis).toBeLessThan(def.radius);
      const ut0 = TICK0 / 120;
      const frames = new BodyFrames(s.system, s.deps.terrain);
      // Periapsis over the pole 3,000 s from the start, apoapsis three equatorial radii out.
      const tp = ut0 + 3000;
      const pole = quat.rotate(frames.orientAt(bodyId, tp), { x: 0, y: 0, z: 1 });
      const across = v3.normalize(v3.cross(pole, { x: 1, y: 0.3, z: 0.2 }));
      const a = 0.5 * (periapsis + 3 * def.shape!.equatorialRadius);
      const speed = Math.sqrt(mu * (2 / periapsis - 1 / a));
      const orbit = makeOrbit(bodyId, mu, v3.scale(pole, periapsis), v3.scale(across, speed), tp);
      const start = propagate(orbit, ut0);
      const vessel = orbiter(s.defs, 'alpha', 7, mu, v3.len(start.r));
      vessel.r = start.r;
      vessel.v = start.v;
      const island = createIsland(s.deps, { id: 'giant', tick: TICK0, bodyId });
      island.add(vessel, { pilot: PILOT, attended: true });
      island.settle('alpha');
      const parts = vessel.parts.length;
      const events: SimEvent[] = [];
      let lowest = Infinity;
      const end = TICK0 + 6000 * 120;
      while (island.tick < end && island.members.length > 0) {
        const report = island.mustIntegrate() ? island.step() : island.advanceTo(Math.min(end, island.tick + 600));
        for (const e of report.events) events.push(e);
        const m = island.member('alpha');
        if (m) lowest = Math.min(lowest, v3.len(comStateOf(m.vessel).r));
      }
      const bad = events.filter((e) => e.type === 'touchdown' || e.type === 'partDestroyed' || e.type === 'crewLost' || e.type === 'vesselRemoved' || e.type === 'explosion');
      expect(bad.map((e) => `${e.type} at +${(e.ut - ut0).toFixed(0)} s`)).toEqual([]);
      const m = island.member('alpha');
      expect(m).not.toBeNull();
      expect(m!.vessel.parts.length).toBe(parts);
      expect(m!.vessel.crewAlive).toBe(true);
      // It went through its periapsis, under the mean radius, and is on its way out on the same conic.
      expect(lowest).toBeLessThan(def.radius - 100_000);
      expect(Math.abs(lowest - periapsis)).toBeLessThan(20_000);
      expect(v3.dist(comStateOf(m!.vessel).r, propagate(orbit, island.tick / 120).r)).toBeLessThan(1000);
    }, 120_000);
  }
});
