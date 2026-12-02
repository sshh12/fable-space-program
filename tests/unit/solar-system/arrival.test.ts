/**
 * The arrival at a planet for one of its moons, as the transfer pilot plans it (src/pilot/generic/transferMath.ts),
 * each function against a calculation that does not use it:
 *
 *   - `bodyTrack` (a moon months ahead, from its orbit definition and one observation) against the simulation's own
 *     ephemeris; the osculating conic of the snapshot, which the pilot used before, beside it;
 *   - `arrivalAim` (the B-plane point of the prograde hyperbola whose periapsis lies in the moon's plane): a state
 *     far out on the incoming asymptote at that point, turned into a conic: the periapsis radius, the periapsis'
 *     distance from the moon's plane and the inclination, within stated errors;
 *   - `planMoonArrival` (flyby against capture sequence, by cost): every burn of the chosen sequence again from
 *     velocity VECTORS on the three conics, the least sum again by a fine scan, the rings kept clear;
 *   - `phasedApoapsis` (the phasing by the capture orbit's period): the two half ellipses flown by the simulation's
 *     Kepler propagation and the moon taken from the simulation's ephemeris: the miss at the tangent point;
 *   - `closestOnTrack` against brute force, `spheroidRadius` against the ellipse;
 *   - `closingPass` (the closing speed toward a moon and the miss distance to aim at): the pass as a conic about
 *     the moon from the sphere's edge: its periapsis.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { KeplerOrbitDef } from '../../../src/core/contracts/defs';
import { conicFromState } from '../../../src/core/math/conic';
import { v3, type Vec3 } from '../../../src/core/math/vec3';
import {
  approachOf,
  arrivalAim,
  bodyStateAt,
  bodyTrack,
  captureSequence,
  closestOnTrack,
  closingPass,
  moonCaptureDeltaV,
  phasedApoapsis,
  planMoonArrival,
  positionOnConic,
  spheroidRadius,
  type BodyTrack,
  type MoonArrivalInput,
} from '../../../src/pilot/generic/transferMath';
import { makeOrbit, propagate } from '../../../src/sim/orbit/kepler';
import { loadStaged, utOf, type World } from './fixtures';

let world: World;
beforeAll(async () => {
  world = await loadStaged();
});

const DEG = Math.PI / 180;
const T0 = utOf(2035, 4, 20);

/** The pilot's track of a moon, from the definition and the snapshot of `ut`. */
function trackOf(id: string, ut: number): BodyTrack {
  const { defs, system } = world;
  const def = defs.bodies[id]!;
  const parent = defs.bodies[def.parent!]!;
  const s = system.stateRelParent(id, ut);
  const snap = system.buildBodySnapshots(ut).find((b) => b.id === id)!;
  return bodyTrack(def.orbit && def.orbit.kind === 'kepler' ? (def.orbit as KeplerOrbitDef) : null, parent.mu + def.mu, snap.orbit, s.r, s.v, ut);
}

/** A unit vector at the angle `dec` out of the plane of normal W, its projection along `along`. */
function outOfPlane(W: Vec3, along: Vec3, dec: number): Vec3 {
  const u = v3.normalize(v3.reject(along, W));
  return v3.add(v3.scale(u, Math.cos(dec)), v3.scale(W, Math.sin(dec)));
}

describe('bodyTrack: a moon months ahead, from its definition and one observation', () => {
  it.each(['dione', 'callisto', 'phobos', 'titan', 'miranda'])('%s follows the simulation ephemeris for 300 days within 1 km and 0.05 m/s', (id) => {
    const track = trackOf(id, T0);
    expect(track.secular).toBe(true);
    let worst = 0;
    let worstV = 0;
    for (let d = -20; d <= 300; d += 7.3) {
      const t = T0 + d * 86400;
      const ref = world.system.stateRelParent(id, t);
      const got = track.at(t);
      worst = Math.max(worst, v3.len(v3.sub(got.r, ref.r)));
      worstV = Math.max(worstV, v3.len(v3.sub(got.v, ref.v)));
    }
    expect(worst).toBeLessThan(1000);
    expect(worstV).toBeLessThan(0.05);
    if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(`bodyTrack ${id}: worst ${worst.toFixed(1)} m, ${worstV.toExponential(2)} m/s over 320 d`);
  });

  it('the osculating conic of the snapshot, which it replaces, is tens of thousands of km off after a capture orbit', () => {
    const { system } = world;
    const snaps = system.buildBodySnapshots(T0);
    const dione = snaps.find((b) => b.id === 'dione')!;
    const saturn = snaps.find((b) => b.id === 'saturn')!;
    const t = T0 + 140 * 86400;
    const osc = v3.len(v3.sub(bodyStateAt(dione, saturn, t).r, system.stateRelParent('dione', t).r));
    const track = v3.len(v3.sub(trackOf('dione', T0).at(t).r, system.stateRelParent('dione', t).r));
    expect(osc).toBeGreaterThan(1e7);
    expect(track).toBeLessThan(1000);
    if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(`Dione 140 d ahead: osculating conic ${(osc / 1000).toFixed(0)} km off, bodyTrack ${track.toFixed(1)} m`);
  });

  it('without Kepler elements it is the osculating conic', () => {
    const s = world.system.stateRelParent('dione', T0);
    const track = bodyTrack(null, world.defs.bodies['saturn']!.mu, null, s.r, s.v, T0);
    expect(track.secular).toBe(false);
    expect(v3.len(v3.sub(track.at(T0).r, s.r))).toBeLessThan(1);
  });
});

describe('arrivalAim: the prograde hyperbola with its periapsis in the moon plane', () => {
  // [planet mu, excess speed, declination of the asymptote to the moon's plane (deg), periapsis radius]
  const cases: [string, number, number, number, number][] = [
    ['Saturn for Dione, deep', 3.7931207e16, 5986, 18.88, 71.9e6],
    ['Saturn for Dione, outside the rings', 3.7931207e16, 5986, 18.88, 140e6],
    ['Saturn, the asymptote below the plane', 3.7931207e16, 5986, -12, 80e6],
    ['Jupiter for Callisto', 1.26686534e17, 5600, 2.1, 85.5e6],
    ['Mars for Phobos', 4.2828e13, 2650, -21, 3.6e6],
  ];
  it.each(cases)('%s: periapsis radius within 0.01 %%, the periapsis within 0.01 deg of the plane, the inclination as stated', (_name, mu, vinf, decDeg, rp) => {
    const W = v3.normalize({ x: 0.31, y: -0.22, z: 0.92 });
    const sIn = outOfPlane(W, { x: 0.4, y: 0.9, z: 0.1 }, decDeg * DEG);
    const aim = arrivalAim(mu, sIn, vinf, W, rp)!;
    expect(aim).not.toBeNull();
    expect(aim.declination / DEG).toBeCloseTo(decDeg, 9);
    // a state far out on the incoming asymptote through the B-plane point (1e7 periapsis radii: the asymptote's own error is 1e-7)
    const D = 1e7 * rp;
    const r0 = v3.add(aim.B, v3.scale(sIn, -D));
    const v0 = v3.scale(sIn, Math.sqrt(vinf * vinf + (2 * mu) / v3.len(r0)));
    const c = conicFromState(mu, r0, v0, 0);
    const got = c.p / (1 + c.e);
    expect(Math.abs(got - rp) / rp).toBeLessThan(1e-4);
    // the periapsis in the moon's plane, the pass prograde, the inclination sin i = sin(dec) / sin(turn)
    expect(Math.abs(Math.asin(v3.dot(c.P, W))) / DEG).toBeLessThan(0.01);
    expect(v3.dot(c.W, W)).toBeGreaterThan(0);
    const turn = Math.acos(1 / (1 + (rp * vinf * vinf) / mu));
    const inc = Math.asin(Math.sin(Math.abs(decDeg) * DEG) / Math.sin(turn));
    expect(Math.abs(Math.acos(v3.dot(c.W, W)) - inc) / DEG).toBeLessThan(0.01);
    expect(Math.abs(aim.inclination - inc) / DEG).toBeLessThan(1e-6);
    // approachOf reads the same asymptote and B vector back from the conic
    const back = approachOf(c)!;
    expect(v3.len(v3.sub(back.sIn, sIn))).toBeLessThan(1e-6);
    expect(v3.len(v3.sub(back.B, aim.B)) / v3.len(aim.B)).toBeLessThan(1e-5);
    expect(Math.abs(back.vinf - vinf)).toBeLessThan(1e-3);
  });

  it('is null where no periapsis at that radius can lie in the plane (e cos(dec) < 1)', () => {
    const W: Vec3 = { x: 0, y: 0, z: 1 };
    // Uranus for Miranda as the window of 2030 arrives: 70 deg out of the plane
    const sIn = outOfPlane(W, { x: 1, y: 0, z: 0 }, 70.18 * DEG);
    expect(arrivalAim(5.793939e15, sIn, 4962, W, 30e6)).toBeNull();
    expect(arrivalAim(5.793939e15, sIn, 4962, W, 129.8e6)).toBeNull();
    // the least radius that can: (mu / vinf^2) (1 / cos(dec) - 1)
    const least = (5.793939e15 / 4962 ** 2) * (1 / Math.cos(70.18 * DEG) - 1);
    expect(arrivalAim(5.793939e15, sIn, 4962, W, least * 1.001)).not.toBeNull();
    expect(arrivalAim(5.793939e15, sIn, 4962, W, least * 0.999)).toBeNull();
    expect(least / 1e6).toBeGreaterThan(450);
  });
});

describe('planMoonArrival: flyby against capture sequence, by cost', () => {
  const W: Vec3 = { x: 0, y: 0, z: 1 };
  /** Saturn for Dione as the window of 2030 arrives (the numbers of the flight's own approach). */
  const dione = (over: Partial<MoonArrivalInput> = {}): MoonArrivalInput => ({
    mu: 3.7931207e16,
    sIn: outOfPlane(W, { x: 1, y: 0.3, z: 0 }, 18.88 * DEG),
    vinf: 5986,
    W,
    moonOrbitRadius: 377.4e6,
    moonMu: 7.311607e10,
    moonPeriapsis: 1.05e6,
    moonApoapsis: 1.05e6,
    apoapsis: 0.3 * 54.54e9,
    periapsisFloor: 61.43e6,
    rings: [{ innerRadius: 74.658e6, outerRadius: 136.78e6 }],
    ringNormal: W,
    ringClearance: 0.02,
    ...over,
  });

  it('Dione: the capture sequence, each burn again from velocity vectors on the three conics', () => {
    const a = dione();
    const plan = planMoonArrival(a);
    expect(plan.choice).toBe('capture');
    const seq = plan.capture!;
    const aim = seq.aim;
    const Q = v3.cross(aim.h, aim.P);
    const rp = seq.periapsis;
    // the approach hyperbola and the capture ellipse at their common periapsis: both along Q
    const hyp = conicFromState(a.mu, v3.scale(aim.P, rp), v3.scale(Q, Math.sqrt(a.vinf ** 2 + (2 * a.mu) / rp)), 0);
    expect(Math.abs(Math.sqrt(-a.mu / hyp.a) - a.vinf)).toBeLessThan(1e-6);
    const aEll = (rp + a.apoapsis) / 2;
    const vEll = Math.sqrt(a.mu * (2 / rp - 1 / aEll));
    expect(Math.abs(seq.captureDeltaV - (Math.sqrt(a.vinf ** 2 + (2 * a.mu) / rp) - vEll))).toBeLessThan(1e-6);
    // at the apoapsis (the point -P ra, in the moon's plane): the velocity of the capture ellipse, and the velocity
    // of the ellipse in the moon's plane whose periapsis is on the moon's orbit; one burn is their difference
    const ell = conicFromState(a.mu, v3.scale(aim.P, rp), v3.scale(Q, vEll), 0);
    const at = makeOrbit('x', a.mu, v3.scale(aim.P, rp), v3.scale(Q, vEll), 0);
    const apo = propagate(at, ell.period! / 2);
    expect(Math.abs(v3.len(apo.r) - a.apoapsis) / a.apoapsis).toBeLessThan(1e-9);
    expect(Math.abs(v3.dot(v3.normalize(apo.r), W))).toBeLessThan(1e-9);
    const vAfter = v3.scale(v3.normalize(v3.cross(W, apo.r)), Math.sqrt(a.mu * (2 / a.apoapsis - 2 / (a.apoapsis + a.moonOrbitRadius))));
    expect(Math.abs(seq.nodeDeltaV - v3.len(v3.sub(vAfter, apo.v)))).toBeLessThan(1e-3);
    // down that ellipse to its periapsis: on the moon's orbit, in its plane, along the moon's motion
    const down = conicFromState(a.mu, apo.r, vAfter, 0);
    expect(Math.abs(down.p / (1 + down.e) - a.moonOrbitRadius) / a.moonOrbitRadius).toBeLessThan(1e-9);
    expect(v3.dot(down.W, W)).toBeGreaterThan(1 - 1e-12);
    const vTangent = Math.sqrt(a.mu * (2 / a.moonOrbitRadius - 1 / down.a));
    expect(Math.abs(seq.relativeSpeed - (vTangent - Math.sqrt(a.mu / a.moonOrbitRadius)))).toBeLessThan(1e-3);
    expect(Math.abs(seq.moonDeltaV - moonCaptureDeltaV(a.moonMu, seq.relativeSpeed, a.moonPeriapsis, a.moonApoapsis))).toBeLessThan(1e-9);
    expect(Math.abs(seq.cost - (seq.captureDeltaV + seq.nodeDeltaV + seq.moonDeltaV))).toBeLessThan(1e-9);
    // the numbers: a capture of about 600 m/s, about 300 at the far node, the moon met at about 4.0 km/s; the flyby
    // would meet it at over 8 km/s (the asymptote's 18.9 deg become 28.6 deg at the moon's orbit)
    expect(seq.captureDeltaV).toBeGreaterThan(550);
    expect(seq.captureDeltaV).toBeLessThan(650);
    expect(seq.nodeDeltaV).toBeGreaterThan(250);
    expect(seq.nodeDeltaV).toBeLessThan(350);
    expect(Math.abs(seq.relativeSpeed - 3992)).toBeLessThan(10);
    expect(plan.flyby!.relativeSpeed).toBeGreaterThan(8000);
    expect(Math.abs(plan.flyby!.inclination / DEG - 28.6)).toBeLessThan(0.1);
    expect(plan.flyby!.cost - seq.cost).toBeGreaterThan(3000);
    if (process.env['SOLAR_SYSTEM_VERBOSE'])
      console.log(`Dione: capture at ${(rp / 1e6).toFixed(1)} Mm, ${(seq.inclination / DEG).toFixed(1)} deg: ${seq.captureDeltaV.toFixed(0)} + ${seq.nodeDeltaV.toFixed(0)} + ${seq.moonDeltaV.toFixed(0)} (at ${seq.relativeSpeed.toFixed(0)} m/s) = ${seq.cost.toFixed(0)} m/s in ${(seq.duration / 86400).toFixed(0)} d; flyby ${plan.flyby!.cost.toFixed(0)} m/s (at ${plan.flyby!.relativeSpeed.toFixed(0)} m/s, ${(plan.flyby!.inclination / DEG).toFixed(1)} deg)`);
  });

  it('the periapsis chosen is the cheapest of a fine scan, and clear of the rings', () => {
    const a = dione();
    const seq = planMoonArrival(a).capture!;
    let least = Infinity;
    for (let rp = a.periapsisFloor; rp <= a.moonOrbitRadius; rp += 50e3) {
      const s = captureSequence(a, rp);
      if (s) least = Math.min(least, s.cost);
      // nothing is offered inside the rings' radii, widened by the clearance
      if (rp > 74.658e6 * 0.98 && rp < 136.78e6 * 1.02) expect(s).toBeNull();
    }
    expect(seq.cost - least).toBeLessThan(1);
    expect(seq.cost - least).toBeGreaterThan(-1e-6);
    expect(seq.periapsis).toBeLessThan(74.658e6 * 0.98);
    // a floor inside the rings: the capture goes outside them
    const outside = planMoonArrival(dione({ periapsisFloor: 90e6 })).capture!;
    expect(outside.periapsis).toBeGreaterThan(136.78e6 * 1.02);
    expect(outside.cost).toBeGreaterThan(seq.cost);
    // a ring plane tilted against the moon's: the crossings are no longer at the apsides, and the deep band is refused where one falls in a ring
    const tilted = dione({ ringNormal: v3.normalize({ x: 0.3, y: 0.2, z: 1 }) });
    for (let rp = a.periapsisFloor; rp < 73e6; rp += 1e6) {
      const s = captureSequence(tilted, rp);
      if (!s) continue;
      const Q = v3.cross(s.aim.h, s.aim.P);
      const e = (a.apoapsis - rp) / (a.apoapsis + rp);
      for (let k = 0; k < 2; k++) {
        const nu = Math.atan2(-v3.dot(s.aim.P, tilted.ringNormal!), v3.dot(Q, tilted.ringNormal!)) + k * Math.PI;
        const r = (rp * (1 + e)) / (1 + e * Math.cos(nu));
        expect(r < 74.658e6 * 0.98 || r > 136.78e6 * 1.02).toBe(true);
      }
    }
  });

  it('a slow approach in the plane of a heavy moon far out in the sphere: the flyby is the cheaper, and is chosen', () => {
    // a moon like the Earth's met at 300 m/s of excess: its own well takes most of the speed relative to it, and a
    // capture orbit cannot rise far above it (hand values: flyby 453 m/s relative; the capture at 6,700 km 65 m/s,
    // 599 at the far node, 106 m/s relative)
    const a = dione({ mu: 3.986e14, sIn: { x: 1, y: 0, z: 0 }, vinf: 300, moonOrbitRadius: 384.4e6, moonMu: 4.9e12, moonPeriapsis: 1.84e6, moonApoapsis: 2e7, apoapsis: 6e8, periapsisFloor: 6.7e6, rings: [], ringNormal: null });
    const plan = planMoonArrival(a);
    expect(Math.abs(plan.flyby!.relativeSpeed - 452.6)).toBeLessThan(1);
    const deep = captureSequence(a, 6.7e6)!;
    expect(Math.abs(deep.captureDeltaV - 64.5)).toBeLessThan(1);
    expect(Math.abs(deep.nodeDeltaV - 599)).toBeLessThan(2);
    expect(Math.abs(deep.relativeSpeed - 106)).toBeLessThan(2);
    expect(plan.capture!.cost).toBeLessThanOrEqual(deep.cost);
    expect(plan.capture!.cost).toBeGreaterThan(plan.flyby!.cost);
    expect(plan.choice).toBe('flyby');
  });

  it('Miranda as the window of 2030 arrives, 70 deg out of its plane: no flyby, and a capture only far above its orbit', () => {
    // Uranus's equator stands nearly upright on its orbit and the arrival of 2047 is three years before its equinox
    const a = dione({ mu: 5.793939e15, sIn: outOfPlane(W, { x: 1, y: 0, z: 0 }, 70.18 * DEG), vinf: 4962, moonOrbitRadius: 129.8e6, moonMu: 4.3e9, moonPeriapsis: 0.4e6, moonApoapsis: 0.4e6, apoapsis: 0.3 * 51.76e9, periapsisFloor: 30.7e6, rings: [], ringNormal: null });
    const plan = planMoonArrival(a);
    expect(plan.flyby).toBeNull();
    const seq = plan.capture!;
    // the least periapsis that can lie in the plane: (mu / vinf^2) (1 / cos(dec) - 1) = 459 Mm, 3.5 of the moon's orbit radius
    const least = (a.mu / a.vinf ** 2) * (1 / Math.cos(70.18 * DEG) - 1);
    expect(least / 1e6).toBeGreaterThan(455);
    expect(seq.periapsis).toBeGreaterThan(least);
    expect(seq.periapsis).toBeLessThan(1.3 * least);
    // hand values at that radius: the capture about 2,100 m/s (the well is shallow there), the moon met at 2,730 m/s
    expect(seq.captureDeltaV).toBeGreaterThan(1900);
    expect(seq.captureDeltaV).toBeLessThan(2400);
    expect(Math.abs(seq.relativeSpeed - 2730)).toBeLessThan(30);
    expect(seq.cost).toBeGreaterThan(4800);
    expect(plan.choice).toBe('capture');
    if (process.env['SOLAR_SYSTEM_VERBOSE'])
      console.log(`Miranda: capture at ${(seq.periapsis / 1e6).toFixed(0)} Mm, ${(seq.inclination / DEG).toFixed(1)} deg: ${seq.captureDeltaV.toFixed(0)} + ${seq.nodeDeltaV.toFixed(0)} + ${seq.moonDeltaV.toFixed(0)} (at ${seq.relativeSpeed.toFixed(0)} m/s) = ${seq.cost.toFixed(0)} m/s in ${(seq.duration / 86400).toFixed(0)} d`);
  });

  it('an asymptote all but normal to the plane: neither way exists', () => {
    const plan = planMoonArrival(dione({ sIn: outOfPlane(W, { x: 1, y: 0, z: 0 }, 89.5 * DEG) }));
    expect(plan.capture).toBeNull();
    expect(plan.flyby).toBeNull();
    expect(plan.choice).toBeNull();
  });
});

describe('phasedApoapsis: the phasing by the period of the capture orbit', () => {
  it.each([
    ['dione', 'saturn', 71.9e6, 0.3],
    ['callisto', 'jupiter', 85.5e6, 0.3],
    ['phobos', 'mars', 3.6e6, 0.3],
  ] as const)('%s: flown by the simulation Kepler code, the moon from its ephemeris: the miss at the tangent point under 5 km', (moonId, planetId, rp, share) => {
    const { defs, system } = world;
    const mu = defs.bodies[planetId]!.mu;
    const track = trackOf(moonId, T0);
    const W = system.orbitNormal(moonId, T0)!;
    const P = v3.normalize(v3.reject({ x: 0.3, y: -0.8, z: 0.2 }, W));
    const Q = v3.cross(W, P);
    const tPeri = T0 + 3 * 86400;
    const nominal = share * system.body(planetId).soiRadius!;
    const tangent = v3.len(system.stateRelParent(moonId, T0).r) + 3.9e6;
    const got = phasedApoapsis(mu, rp, nominal, tangent, tPeri, P, W, track)!;
    expect(got).not.toBeNull();
    expect(got.apoapsis).toBeLessThanOrEqual(nominal);
    expect(got.apoapsis).toBeGreaterThan(0.75 * nominal);
    expect(Math.abs(got.miss)).toBeLessThan(5000);
    // up the capture ellipse to its apoapsis, then down the ellipse whose periapsis is the tangent radius
    const up = makeOrbit(planetId, mu, v3.scale(P, rp), v3.scale(Q, Math.sqrt(mu * (2 / rp - 2 / (rp + got.apoapsis)))), tPeri);
    const tApo = tPeri + up.period! / 2;
    const apo = propagate(up, tApo);
    expect(v3.len(v3.add(apo.r, v3.scale(P, got.apoapsis))) / got.apoapsis).toBeLessThan(1e-9);
    const down = makeOrbit(planetId, mu, apo.r, v3.scale(v3.normalize(apo.v), Math.sqrt(mu * (2 / got.apoapsis - 2 / (got.apoapsis + tangent)))), tApo);
    const tMeet = tApo + down.period! / 2;
    const craft = propagate(down, tMeet);
    expect(v3.len(v3.sub(craft.r, v3.scale(P, tangent))) / tangent).toBeLessThan(1e-9);
    expect(Math.abs(tMeet - got.meetUt)).toBeLessThan(1e-3);
    const moon = system.stateRelParent(moonId, tMeet).r;
    // the moon's arc from the tangent direction at the meeting, by the simulation's ephemeris
    const arc = Math.atan2(v3.dot(v3.cross(P, moon), W), v3.dot(P, moon)) * v3.len(moon);
    expect(Math.abs(arc)).toBeLessThan(5000);
    if (process.env['SOLAR_SYSTEM_VERBOSE'])
      console.log(`${moonId}: apoapsis ${(got.apoapsis / nominal).toFixed(5)} of the nominal, meeting ${((tMeet - tPeri) / 86400).toFixed(2)} d after the capture, the moon ${arc.toFixed(0)} m from the tangent direction (${(arc / v3.len(moon) / DEG).toExponential(2)} deg)`);
  });
});

describe('closingPass: the closing on a moon from beside it', () => {
  // [moon mu, the orbit radius wanted about it, its sphere]
  it.each([
    ['a 1,100 km moon', 7.311607e10, 1.05e6, 1.954e6],
    ['a 22 km moon', 7.087e5, 14.9e3, 16.56e3],
    ['a moon with a deep well', 4.9e12, 1.84e6, 6.61e7],
  ] as const)('%s: a pass at the closing speed and the miss distance, from the edge of the sphere, has its periapsis at the radius wanted', (_name, mu, rp, soi) => {
    for (const factor of [1.01, 1.25, 3]) {
      const { speed, offset } = closingPass(mu, rp, soi, factor);
      // at the sphere's edge, moving at `speed` along -x on a line `offset` from the centre
      const x = Math.sqrt(soi * soi - offset * offset);
      expect(offset).toBeLessThan(soi);
      const c = conicFromState(mu, { x, y: offset, z: 0 }, { x: -speed, y: 0, z: 0 }, 0);
      expect(Math.abs(c.p / (1 + c.e) - rp) / rp).toBeLessThan(1e-9);
    }
    // the least speed: at factor 1 the pass must be aimed at the very edge of the sphere
    const least = closingPass(mu, rp, soi, 1);
    expect(Math.abs(least.offset - soi) / soi).toBeLessThan(1e-9);
    // below it no line through the sphere keeps the periapsis up: the widest pass falls lower
    const slow = 0.8 * least.speed;
    const graze = conicFromState(mu, { x: 0, y: soi, z: 0 }, { x: -slow, y: 0, z: 0 }, 0);
    expect(graze.p / (1 + graze.e)).toBeLessThan(rp);
  });
});

describe('closestOnTrack and spheroidRadius', () => {
  it('the closest approach of a pass by Dione against brute force at a quarter of a second', () => {
    const { defs, system } = world;
    const mu = defs.bodies['saturn']!.mu;
    const track = trackOf('dione', T0);
    const tPass = T0 + 5.3 * 86400;
    const m = system.stateRelParent('dione', tPass);
    const W = v3.normalize(v3.cross(m.r, m.v));
    // a craft that passes 3,900 km outside the moon at 4 km/s more than its speed, a little out of its plane
    const r = v3.add(m.r, v3.add(v3.scale(v3.normalize(m.r), 3.9e6), v3.scale(W, 2e5)));
    const v = v3.add(v3.scale(v3.normalize(m.v), v3.len(m.v) + 4000), v3.scale(W, 30));
    const c = conicFromState(mu, r, v, tPass);
    const got = closestOnTrack(c, tPass - 30000, tPass + 30000, track);
    let best = Infinity;
    let bestT = 0;
    for (let t = tPass - 600; t <= tPass + 600; t += 0.25) {
      const d = v3.len(v3.sub(positionOnConic(c, t), system.stateRelParent('dione', t).r));
      if (d < best) {
        best = d;
        bestT = t;
      }
    }
    expect(Math.abs(got.distance - best)).toBeLessThan(10);
    expect(Math.abs(got.ut - bestT)).toBeLessThan(1);
    expect(Math.abs(v3.len(v3.sub(got.craft.r, got.body.r)) - got.distance)).toBeLessThan(1e-3);
    expect(Math.abs(v3.len(v3.sub(got.craft.v, got.body.v)) - 4000)).toBeLessThan(5);
  });

  it('the radius of a spheroid under a latitude', () => {
    const a = 60268e3;
    const c = 54364e3;
    expect(spheroidRadius(a, c, 0)).toBeCloseTo(a, 6);
    expect(spheroidRadius(a, c, 1)).toBeCloseTo(c, 6);
    expect(spheroidRadius(a, c, -1)).toBeCloseTo(c, 6);
    for (const lat of [10, 33, 62, -75]) {
      const r = spheroidRadius(a, c, Math.sin(lat * DEG));
      const x = r * Math.cos(lat * DEG);
      const z = r * Math.sin(lat * DEG);
      expect((x * x) / (a * a) + (z * z) / (c * c)).toBeCloseTo(1, 12);
    }
    // the mean sphere of the definitions (58,232 km) stands 2,036 km below the equatorial surface
    expect(spheroidRadius(a, c, 0) - 58232e3).toBeCloseTo(2036e3, -3);
    // and it is the simulation's own surface of reference (BodySystem.surfaceRadius) for the bodies with a shape
    for (const id of ['saturn', 'jupiter', 'mercury', 'mars']) {
      const shape = world.defs.bodies[id]!.shape!;
      for (const lat of [0, 12, 45, -62, 90]) {
        const own = spheroidRadius(shape.equatorialRadius, shape.polarRadius, Math.sin(lat * DEG));
        const sim = world.system.surfaceRadius(id, { x: Math.cos(lat * DEG), y: 0, z: Math.sin(lat * DEG) });
        expect(Math.abs(own - sim)).toBeLessThan(1e-6);
      }
    }
  });
});
