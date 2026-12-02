/**
 * Rotation 'tidalLock' on a 'kepler' orbit WITH RATES (review 1 of solar-system-sim, finding 15: it threw
 * "needs a 'kepler' orbit", the body system handed the rotation model only a frozen ellipse).
 *  - Titan of the staged library, its rotation switched to 'tidalLock': the body system builds, the spin is the
 *    rate of the mean longitude (the staged file's own fitted rate, to 1e-9 of it) and the face stays on Saturn
 *    for a century, where the mean motion alone leaves it tens of degrees off;
 *  - a Moon-like orbit whose node and apsides turn by 19 and 60 degrees a year: the face stays within the optical
 *    libration for fifty years;
 *  - the frozen ellipse is what it was: the shipped Moon's model, number for number.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, KeplerOrbitDef } from '../../../src/core/contracts/defs';
import { quat } from '../../../src/core/math/quat';
import { DEG } from '../../../src/core/math/scalar';
import { v3 } from '../../../src/core/math/vec3';
import { createBodySystem } from '../../../src/sim/bodies/bodySystem';
import { KeplerEphemeris, SecularKeplerEphemeris } from '../../../src/sim/bodies/ephemeris';
import { orientationAt, rotationModel, type UniformRotation } from '../../../src/sim/bodies/rotation';
import { loadShipped, loadStaged } from './fixtures';

const YEAR = 365.25 * 86400;

/** Longitude and latitude (deg) of the direction `toParent` (BCI) in the body-fixed frame of orientation `q`. */
function facing(q: ReturnType<typeof orientationAt>, toParent: { x: number; y: number; z: number }): { lon: number; lat: number } {
  const f = quat.rotateInv(q, v3.normalize(toParent));
  return { lon: Math.atan2(f.y, f.x) / DEG, lat: Math.asin(f.z) / DEG };
}

describe("rotation 'tidalLock' on a kepler orbit with rates", () => {
  let staged: DefLibrary;
  let shipped: DefLibrary;
  beforeAll(async () => {
    staged = (await loadStaged()).defs;
    shipped = (await loadShipped()).defs;
  });

  it('Titan locked to its staged orbit: the body system builds, spins at the mean longitude rate and keeps its face on Saturn for a century', () => {
    const titan = staged.bodies['titan']!;
    expect(titan.orbit?.kind).toBe('kepler');
    expect((titan.orbit as KeplerOrbitDef).rates).toBeDefined();
    if (titan.rotation.mode !== 'fixedRate') throw new Error('the staged Titan states a fitted fixed rate');
    const fitted = titan.rotation;
    const defs: DefLibrary = { ...staged, bodies: { ...staged.bodies, titan: { ...titan, rotation: { mode: 'tidalLock', poleRaDeg: fitted.poleRaDeg, poleDecDeg: fitted.poleDecDeg } } } };
    const system = createBodySystem(defs);
    const rot = system.body('titan').rotation;
    if (rot.kind !== 'uniform') throw new Error('no rotation');
    // the rate of the mean longitude: what bodies-ephemeris fitted for the synchronous moon
    expect(Math.abs((rot.rate * 86400) / DEG / fitted.rateDegPerDay - 1)).toBeLessThan(1e-9);
    const o = titan.orbit as KeplerOrbitDef;
    const meanMotionOnly = (o.meanMotionDegPerDay! * DEG) / 86400;
    let worst = 0;
    let worstLat = 0;
    let worstOld = 0;
    for (let k = 0; k <= 400; k++) {
      const ut = rot.epoch + (k / 400) * 100 * YEAR + k * 3571;
      const toSaturn = v3.neg(system.stateRelative('titan', 'saturn', ut).r);
      const f = facing(system.orientation('titan', ut), toSaturn);
      worst = Math.max(worst, Math.abs(f.lon));
      worstLat = Math.max(worstLat, Math.abs(f.lat));
      const old: UniformRotation = { ...rot, rate: meanMotionOnly };
      worstOld = Math.max(worstOld, Math.abs(facing(orientationAt(old, ut), toSaturn).lon));
    }
    // the optical libration of e = 0.0287 is 2 e = 3.3 degrees
    expect(worst).toBeLessThan(4.5);
    expect(worstLat).toBeLessThan(1.5);
    // the mean motion alone: the apsides and the node turn 51.8 degrees a century
    expect(worstOld).toBeGreaterThan(40);
  });

  it('a Moon-like orbit whose node and apsides turn: the face stays within the optical libration for fifty years', () => {
    const orbit: KeplerOrbitDef = {
      kind: 'kepler',
      frame: 'ecliptic',
      a: 384399000,
      e: 0.0549,
      iDeg: 5.145,
      lanDeg: 125.045,
      argPeDeg: 318.308,
      meanAnomalyDeg: 134.963,
      epochUt: 0,
      rates: { lanDeg: -1934.136, argPeDeg: 6003.15 },
      meanMotionDegPerDay: 13.06499295,
    };
    const eph = new SecularKeplerEphemeris(orbit, 4.035e14, quat.identity());
    // the pole of the plane the node turns in
    const rot = rotationModel({ mode: 'tidalLock', poleRaDeg: 0, poleDecDeg: 90 }, eph, 'moonlike');
    if (rot.kind !== 'uniform') throw new Error('no rotation');
    // the sidereal month: 13.17640 degrees a day
    expect((rot.rate * 86400) / DEG).toBeCloseTo(13.06499295 + (-1934.136 + 6003.15) / 36525, 9);
    let worst = 0;
    let worstOld = 0;
    for (let k = 0; k <= 2000; k++) {
      const ut = (k / 2000) * 50 * YEAR + k * 1013;
      const toParent = v3.neg(eph.stateAt(ut).r);
      worst = Math.max(worst, Math.abs(facing(orientationAt(rot, ut), toParent).lon));
      if (ut < 2 * YEAR) worstOld = Math.max(worstOld, Math.abs(facing(orientationAt({ ...rot, rate: (13.06499295 * DEG) / 86400 }, ut), toParent).lon));
    }
    // 2 e = 6.3 degrees in longitude, and the inclined orbit's 0.1
    expect(worst).toBeLessThan(7.5);
    // the mean (anomalistic) motion alone is 41 degrees a year behind
    expect(worstOld).toBeGreaterThan(60);
  });

  it('the frozen ellipse is untouched: the shipped Moon, number for number', () => {
    const moon = shipped.bodies['moon']!;
    const earth = shipped.bodies['earth']!;
    if (moon.rotation.mode !== 'tidalLock') throw new Error('the shipped Moon is tidally locked');
    const o = moon.orbit as KeplerOrbitDef;
    expect(o.rates).toBeUndefined();
    const system = createBodySystem(shipped);
    const kep = system.body('moon').kepler;
    expect(kep).toBeInstanceOf(KeplerEphemeris);
    const rot = system.body('moon').rotation;
    if (rot.kind !== 'uniform') throw new Error('no rotation');
    expect(rot.rate).toBe(kep!.n);
    expect(rot.rate).toBe(Math.sqrt((earth.mu + moon.mu) / o.a ** 3));
    expect(rot.epoch).toBe(o.epochUt);
    const M0 = kep!.M0;
    const toParent = v3.neg(v3.add(v3.scale(kep!.P, Math.cos(M0)), v3.scale(kep!.Q, Math.sin(M0))));
    expect(rot.w0).toBe(Math.atan2(v3.dot(toParent, quat.rotate(rot.qPole, { x: 0, y: 1, z: 0 })), v3.dot(toParent, quat.rotate(rot.qPole, { x: 1, y: 0, z: 0 }))));
  });
});
