/**
 * Altitudes on an oblate body (review 1 of solar-system-sim, finding 4; request solar-system-sim-6). The
 * altimeter, the air and the floor are above the spheroid; this package's apsis and marker altitudes were above
 * the mean sphere, its atmosphere event sat on one shell at the equatorial radius and its warp limit on the mean
 * sphere. The review's probe G3:
 *   Jupiter, equatorial circle at 72,266 km:  774 km above the spheroid (air top 474 km), periapsis read 2,355 km
 *   Saturn, equatorial circle at 61,622 km: 1,354 km above the spheroid,                  periapsis read 3,390 km
 *   Jupiter, polar pass 974 km above the pole's 1-bar level:                               periapsis read -2,083 km,
 *     and the pass was predicted to END at an atmosphere entry "at 2,055 km".
 * The reference-radius fields keep their meaning (pilots read them); the values above the surface of reference
 * are computed beside them (`apsisAltitudesAsl`, `markerAltitudeAsl`, `vacuumPeriapsisAltitudeAsl`), and the
 * atmosphere event and the warp limit are taken above the spheroid under the track.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_PHYSICS_WARP_INDEX, WARP_LEVELS } from '../../../src/core/contracts/defs';
import { v3, type Vec3 } from '../../../src/core/math/vec3';
import type { BodySystem } from '../../../src/sim/bodies/bodySystem';
import { apsisAltitudesAsl, computeOrbitalReadouts } from '../../../src/sim/nav/readouts';
import { atmosphereEntryTime, nextRadiusCrossing, surfaceAltitudeEntryTime, surfaceRadiusInertial } from '../../../src/sim/orbit/events';
import { makeOrbit, propagate, type Orbit } from '../../../src/sim/orbit/kepler';
import { markerAltitudeAsl, predictPatches, vacuumPeriapsisAltitudeAsl } from '../../../src/sim/orbit/patches';
import { nextWarpEvent, warpAltitudeLimit } from '../../../src/sim/orbit/warp';
import { loadShipped, loadStaged, utOf } from './fixtures';

const KM = 1000;
let system: BodySystem;
let shipped: BodySystem;
const ut = utOf(2031, 3, 1);

/** The pole of a body and two unit vectors of its equatorial plane, in its inertial frame. */
function axes(bodyId: string): { pole: Vec3; ex: Vec3; ey: Vec3 } {
  const rot = system.body(bodyId).rotation;
  const pole = rot.kind === 'uniform' ? rot.pole : { x: 0, y: 0, z: 1 };
  const ex = v3.normalize(v3.reject({ x: 1, y: 0.3, z: 0.2 }, pole));
  return { pole, ex, ey: v3.cross(pole, ex) };
}
/** Altitude above the spheroid of the state of `o` at `t`. */
const aslAt = (o: Orbit, t: number): number => {
  const r = propagate(o, t).r;
  return v3.len(r) - surfaceRadiusInertial(system, o.bodyId, r);
};
/** A polar orbit with its periapsis over the north pole at `rp` and eccentricity `e`, at a state `nu0` before the periapsis. */
function polarPass(bodyId: string, rp: number, e: number, nu0: number): { r: Vec3; v: Vec3 } {
  const { pole, ex } = axes(bodyId);
  const mu = system.body(bodyId).mu;
  const p = rp * (1 + e);
  const rm = p / (1 + e * Math.cos(nu0));
  // the periapsis direction is the pole, the in-plane perpendicular is ex
  const r = v3.add(v3.scale(pole, rm * Math.cos(nu0)), v3.scale(ex, rm * Math.sin(nu0)));
  const k = Math.sqrt(mu / p);
  const v = v3.add(v3.scale(pole, -k * Math.sin(nu0)), v3.scale(ex, k * (e + Math.cos(nu0))));
  return { r, v };
}

describe('altitudes on an oblate body are above its spheroid', () => {
  beforeAll(async () => {
    system = (await loadStaged()).system;
    shipped = (await loadShipped()).system;
  });

  it('probe G3: the apsides above the surface of reference, beside the reference-radius fields that keep their meaning', () => {
    for (const [bodyId, radius, asl, shown] of [
      ['jupiter', 72266 * KM, 774 * KM, 2355 * KM],
      ['saturn', 61622 * KM, 1354 * KM, 3390 * KM],
    ] as const) {
      const { ex, ey } = axes(bodyId);
      const mu = system.body(bodyId).mu;
      const r = v3.scale(ex, radius);
      const v = v3.scale(ey, Math.sqrt(mu / radius));
      const old = computeOrbitalReadouts({ system, bodyId, r, v, ut });
      expect(old.periapsisAltitude / KM, bodyId).toBeCloseTo(shown / KM, 0);
      const a = apsisAltitudesAsl(system, bodyId, r, v, ut);
      expect(a.periapsisAltitudeAsl / KM, bodyId).toBeCloseTo(asl / KM, 0);
      expect(a.apoapsisAltitudeAsl / KM, bodyId).toBeCloseTo(asl / KM, 0);
      // the altimeter's convention: the equatorial radius under an equatorial orbit
      expect(a.periapsisAltitudeAsl, bodyId).toBeCloseTo(radius - system.body(bodyId).def.shape!.equatorialRadius, 3);
    }
    // the polar pass: periapsis over the pole, 974 km above its 1-bar level
    const jup = system.body('jupiter');
    const rp = jup.def.shape!.polarRadius + 974 * KM;
    const s = polarPass('jupiter', rp, 0.5, -1.2);
    const old = computeOrbitalReadouts({ system, bodyId: 'jupiter', r: s.r, v: s.v, ut });
    expect(old.periapsisAltitude / KM).toBeCloseTo(-2083, 0);
    const a = apsisAltitudesAsl(system, 'jupiter', s.r, s.v, ut);
    expect(a.periapsisAltitudeAsl / KM).toBeCloseTo(974, 3);
    // the apoapsis is over the other pole
    expect(a.apoapsisAltitudeAsl).toBeCloseTo(3 * rp - jup.def.shape!.polarRadius, 0);
    // an open orbit has no apoapsis, as in the reference-radius field
    const open = polarPass('jupiter', rp, 1.3, -1.2);
    expect(apsisAltitudesAsl(system, 'jupiter', open.r, open.v, ut).apoapsisAltitudeAsl).toBe(Infinity);
    expect(apsisAltitudesAsl(system, 'jupiter', open.r, open.v, ut).periapsisAltitudeAsl / KM).toBeCloseTo(974, 3);
  });

  it('on a body without a shape the two conventions are one number (the shipped Earth and Moon)', () => {
    for (const bodyId of ['earth', 'moon']) {
      const b = shipped.body(bodyId);
      const r = { x: b.radius + 300 * KM, y: 0, z: 1000 };
      const v = { x: 10, y: Math.sqrt(b.mu / (b.radius + 300 * KM)) * 1.1, z: 300 };
      const old = computeOrbitalReadouts({ system: shipped, bodyId, r, v, ut });
      const a = apsisAltitudesAsl(shipped, bodyId, r, v, ut);
      const sea = b.def.ocean ? b.def.ocean.seaLevel : 0;
      expect(a.periapsisAltitudeAsl).toBe(old.periapsisAltitude - sea);
      expect(a.apoapsisAltitudeAsl).toBe(old.apoapsisAltitude - sea);
      const patches = predictPatches(shipped, { bodyId, r, v }, ut, []);
      for (const m of patches.current[0]!.markers) if (m.altitude !== undefined) expect(markerAltitudeAsl(shipped, m)).toBe(m.altitude - sea);
    }
  });

  it('the polar pass 974 km above the pole is not an atmosphere entry; a pass that dips into the air enters it where the spheroid says', () => {
    const jup = system.body('jupiter');
    const top = jup.def.atmosphere!.simTop;
    const shape = jup.def.shape!;
    // probe G3's pass: it crosses the shell at the equatorial radius + top at high latitude, thousands of km above the air
    const high = polarPass('jupiter', shape.polarRadius + 974 * KM, 0.5, -1.2);
    const oHigh = makeOrbit('jupiter', jup.mu, high.r, high.v, ut);
    const tShell = nextRadiusCrossing(oHigh, shape.equatorialRadius + top, -1, ut);
    expect(tShell).not.toBeNull();
    expect((v3.len(propagate(oHigh, tShell!).r) - jup.radius) / KM).toBeCloseTo(2055, 0);
    expect(aslAt(oHigh, tShell!)).toBeGreaterThan(3000 * KM);
    expect(atmosphereEntryTime(system, oHigh, ut)).toBeNull();
    const pHigh = predictPatches(system, { bodyId: 'jupiter', r: high.r, v: high.v }, ut, []).current[0]!;
    expect(pHigh.endReason).not.toBe('atmosphere');
    expect(pHigh.markers.some((m) => m.kind === 'atmosphereEntry')).toBe(false);
    const peri = pHigh.markers.find((m) => m.kind === 'periapsis')!;
    expect(peri.altitude! / KM).toBeCloseTo(-2083, 0);
    expect(markerAltitudeAsl(system, peri)! / KM).toBeCloseTo(974, 2);
    // a pass 200 km above the pole's 1-bar level: it enters the air near the pole, at the top of the air above the spheroid
    const low = polarPass('jupiter', shape.polarRadius + 200 * KM, 0.5, -1.2);
    const oLow = makeOrbit('jupiter', jup.mu, low.r, low.v, ut);
    const tEntry = atmosphereEntryTime(system, oLow, ut);
    expect(tEntry).not.toBeNull();
    expect(Math.abs(aslAt(oLow, tEntry!) - top)).toBeLessThan(100);
    expect(aslAt(oLow, tEntry! - 5)).toBeGreaterThan(top);
    const pLow = predictPatches(system, { bodyId: 'jupiter', r: low.r, v: low.v }, ut, []).current[0]!;
    expect(pLow.endReason).toBe('atmosphere');
    const entry = pLow.markers.find((m) => m.kind === 'atmosphereEntry')!;
    expect(Math.abs(entry.ut - tEntry!)).toBeLessThan(1e-6);
    expect(Math.abs(markerAltitudeAsl(system, entry)! - top)).toBeLessThan(100);
    // the reference-radius altitude of the same marker is far from the top of the air there
    expect(Math.abs(entry.altitude! - top)).toBeGreaterThan(1000 * KM);
    expect(vacuumPeriapsisAltitudeAsl(system, pLow) / KM).toBeCloseTo(200, 2);
    expect(entry.vacuumPeriapsisAltitude! / KM).toBeCloseTo((shape.polarRadius + 200 * KM - jup.radius) / KM, 2);
    // an equatorial entry is where the single shell had it: the equatorial radius + top
    const { ex, ey } = axes('jupiter');
    const rq = shape.equatorialRadius + 3000 * KM;
    const eq = makeOrbit('jupiter', jup.mu, v3.scale(ex, rq), v3.scale(ey, Math.sqrt(jup.mu / rq) * 0.97), ut);
    const tEq = atmosphereEntryTime(system, eq, ut);
    expect(tEq).not.toBeNull();
    expect(Math.abs(tEq! - nextRadiusCrossing(eq, shape.equatorialRadius + top, -1, ut)!)).toBeLessThan(2e-3);
  });

  it('the rails warp limit is an altitude above the spheroid: the level 774 km over the equator does not allow is an event now', () => {
    const jup = system.body('jupiter');
    const { ex, ey } = axes('jupiter');
    const radius = 72266 * KM;
    const r = v3.scale(ex, radius);
    const v = v3.scale(ey, Math.sqrt(jup.mu / radius));
    // the first level whose limit lies between the true altitude (774 km) and the mean-sphere reading (2,355 km)
    let level = -1;
    for (let i = MAX_PHYSICS_WARP_INDEX + 1; i < WARP_LEVELS.length; i++) {
      const lim = warpAltitudeLimit(jup.def, i)!;
      if (lim > 774 * KM && lim < 2355 * KM) {
        level = i;
        break;
      }
    }
    expect(level).toBeGreaterThan(MAX_PHYSICS_WARP_INDEX);
    const ev = nextWarpEvent({ system, ut, bodyId: 'jupiter', r, v, patches: [], warpIndex: level });
    expect(ev).toEqual({ ut, kind: 'altitudeLimit' });
    // a polar pass from far out meets the limit where its altitude above the spheroid does, not on the mean sphere
    const lim = warpAltitudeLimit(jup.def, level)!;
    const pass = polarPass('jupiter', jup.def.shape!.polarRadius + 600 * KM, 0.6, -1.5);
    const o = makeOrbit('jupiter', jup.mu, pass.r, pass.v, ut);
    expect(aslAt(o, ut)).toBeGreaterThan(lim);
    const evPass = nextWarpEvent({ system, ut, bodyId: 'jupiter', r: pass.r, v: pass.v, patches: [], warpIndex: level });
    expect(evPass!.kind).toBe('altitudeLimit');
    expect(Math.abs(aslAt(o, evPass!.ut) - lim)).toBeLessThan(100);
    expect(evPass!.ut).toBe(surfaceAltitudeEntryTime(system, o, lim, ut));
    // on the mean sphere the event stood elsewhere by minutes
    expect(Math.abs(evPass!.ut - nextRadiusCrossing(o, jup.radius + lim, -1, ut)!)).toBeGreaterThan(60);
  });
});
