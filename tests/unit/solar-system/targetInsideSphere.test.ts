/**
 * The target read-out inside the target's own sphere of influence (src/sim/nav/readouts.ts; review 1 of
 * solar-system-sim, finding 8). The review's probe G6: the Moon targeted on a flyby; before the crossing of its
 * sphere `Readouts.target.closestApproaches` holds the periapsis (17,474 km, 1,361 m/s); from the crossing on it
 * was empty, while the patch list still carried the periapsis marker. The approach to a body one is about is the
 * periapsis ahead: the same one, at the same distance and speed, on both sides of the crossing.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { v3 } from '../../../src/core/math/vec3';
import type { BodySystem } from '../../../src/sim/bodies/bodySystem';
import { computeOrbitalReadouts } from '../../../src/sim/nav/readouts';
import { nextRadiusCrossing } from '../../../src/sim/orbit/events';
import { makeOrbit, propagate } from '../../../src/sim/orbit/kepler';
import { predictPatches } from '../../../src/sim/orbit/patches';
import { loadShipped, utOf } from './fixtures';

let system: BodySystem;

describe('Readouts.target for the body the vessel is about', () => {
  beforeAll(async () => {
    system = (await loadShipped()).system;
  });

  it('probe G6: the periapsis of a lunar flyby is the approach before the crossing of the sphere and after it', () => {
    const moon = system.body('moon');
    const tPe = utOf(2029, 10, 1);
    // the flyby about the Moon: periapsis 17,474 km from its centre at 1,361 m/s, in the Moon's orbital plane
    const up = v3.normalize(system.stateRelParent('moon', tPe).r);
    const along = v3.normalize(v3.reject(system.stateRelParent('moon', tPe).v, up));
    const flyby = makeOrbit('moon', moon.mu, v3.scale(up, 17.474e6), v3.scale(along, -1361), tPe);
    expect(flyby.period).toBeNull();
    // its way in through the sphere: the inbound crossing before the periapsis
    const tIn = nextRadiusCrossing(flyby, moon.soiRadius!, -1, tPe - 30 * 86400);
    expect(tIn).not.toBeNull();
    expect(tIn!).toBeLessThan(tPe);
    const readout = (ut: number): { bodyId: string; approaches: { ut: number; distance: number; relSpeed: number }[]; periapsisMarker: boolean; range: number } => {
      // the state about the Moon; one minute outside the sphere it is expressed about the Earth, as a session holds it
      const s = propagate(flyby, ut);
      const outside = ut < tIn!;
      const m = system.stateRelParent('moon', ut);
      const bodyId = outside ? 'earth' : 'moon';
      const r = outside ? v3.add(s.r, m.r) : s.r;
      const v = outside ? v3.add(s.v, m.v) : s.v;
      const patches = predictPatches(system, { bodyId, r, v }, ut, [], { targetBodyId: 'moon' });
      const out = computeOrbitalReadouts({ system, bodyId, r, v, ut, targetBodyId: 'moon', patches });
      return {
        bodyId,
        approaches: out.target!.closestApproaches,
        periapsisMarker: patches.current.some((p) => p.bodyId === 'moon' && p.markers.some((k) => k.kind === 'periapsis')),
        range: out.target!.range,
      };
    };
    const before = readout(tIn! - 60);
    expect(before.bodyId).toBe('earth');
    expect(before.periapsisMarker).toBe(true);
    expect(before.approaches).toHaveLength(1);
    expect(before.approaches[0]!.distance).toBeGreaterThan(17.3e6);
    expect(before.approaches[0]!.distance).toBeLessThan(17.6e6);
    for (const dt of [1, 60, 3600, (tPe - tIn!) / 2, tPe - tIn! - 60]) {
      const after = readout(tIn! + dt);
      expect(after.bodyId, `${dt} s inside`).toBe('moon');
      expect(after.periapsisMarker, `${dt} s inside`).toBe(true);
      expect(after.approaches, `${dt} s inside`).toHaveLength(1);
      const a = after.approaches[0]!;
      expect(Math.abs(a.ut - tPe), `${dt} s inside`).toBeLessThan(1e-3);
      expect(Math.abs(a.distance - 17.474e6), `${dt} s inside`).toBeLessThan(1e-3);
      expect(Math.abs(a.relSpeed - 1361), `${dt} s inside`).toBeLessThan(1e-6);
      // the same approach the read-out named from outside (the patched prediction from the Earth's side)
      expect(Math.abs(a.distance - before.approaches[0]!.distance), `${dt} s inside`).toBeLessThan(2000);
      expect(Math.abs(a.relSpeed - before.approaches[0]!.relSpeed), `${dt} s inside`).toBeLessThan(0.5);
      // and the range is the distance to the centre of the body the vessel is about
      expect(after.range, `${dt} s inside`).toBeCloseTo(v3.len(propagate(flyby, tIn! + dt).r), 3);
    }
    // past the periapsis it is no longer named: whatever is listed is a later approach, on the way after the flyby
    for (const a of readout(tPe + 600).approaches) expect(a.ut).toBeGreaterThan(tPe + 86400);
  });

  // Was: 'in a closed orbit about the target there is no approach' (an empty list), which is what made finding 8
  // a fix for arrivals only. A player who has captured at the Moon with the Moon still targeted sees the tile that
  // counted the arrival down go blank; the approach to a body one orbits is the next periapsis of that orbit.
  it('in a closed orbit about the target the approach is the next periapsis of that orbit, and after it the one after', () => {
    const moon = system.body('moon');
    const tPe = utOf(2029, 10, 1);
    const rp = moon.radius + 100e3;
    const vp = Math.sqrt(moon.mu / rp) * 1.05;
    const orbit = makeOrbit('moon', moon.mu, { x: rp, y: 0, z: 0 }, { x: 0, y: vp, z: 0 }, tPe);
    expect(orbit.period).not.toBeNull();
    const period = orbit.period!;
    for (const frac of [0.1, 0.5, 0.9, 1.3]) {
      const ut = tPe + frac * period;
      const s0 = propagate(orbit, ut);
      const patches = predictPatches(system, { bodyId: 'moon', r: s0.r, v: s0.v }, ut, [], { targetBodyId: 'moon' });
      const out = computeOrbitalReadouts({ system, bodyId: 'moon', r: s0.r, v: s0.v, ut, targetBodyId: 'moon', patches });
      expect(out.period).not.toBeNull();
      expect(out.target!.closestApproaches, `${frac} of a period`).toHaveLength(1);
      const a = out.target!.closestApproaches[0]!;
      // the next periapsis: one period after the last, at the periapsis radius and the periapsis speed
      expect(Math.abs(a.ut - (tPe + Math.ceil(frac) * period)), `${frac} of a period`).toBeLessThan(1e-3);
      expect(Math.abs(a.distance - rp), `${frac} of a period`).toBeLessThan(1e-3);
      expect(Math.abs(a.relSpeed - vp), `${frac} of a period`).toBeLessThan(1e-6);
      // it is the orbit's own periapsis read-out, said about the target
      expect(Math.abs(a.distance - (out.periapsisAltitude + moon.radius))).toBeLessThan(1e-3);
      expect(Math.abs(a.ut - ut - out.timeToPeriapsis!)).toBeLessThan(1e-3);
      expect(out.target!.relativeInclination).toBeNull();
      expect(out.target!.range).toBeCloseTo(v3.len(s0.r), 6);
    }
  });

  it('a path about the target that meets the ground before its periapsis lists no approach', () => {
    const moon = system.body('moon');
    const ut = utOf(2029, 10, 1);
    // falling from 200 km with a periapsis 300 km under the surface
    const r = { x: moon.radius + 200e3, y: 0, z: 0 };
    const v = { x: -400, y: Math.sqrt(moon.mu / (moon.radius + 200e3)) * 0.6, z: 0 };
    const patches = predictPatches(system, { bodyId: 'moon', r, v }, ut, [], { targetBodyId: 'moon' });
    expect(patches.current[0]!.endReason).toBe('impact');
    expect(patches.current[0]!.markers.some((m) => m.kind === 'periapsis')).toBe(false);
    const out = computeOrbitalReadouts({ system, bodyId: 'moon', r, v, ut, targetBodyId: 'moon', patches });
    expect(out.target!.closestApproaches).toEqual([]);
  });
});
