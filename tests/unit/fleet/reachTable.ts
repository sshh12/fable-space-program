/**
 * Reach by refuelling (fleet-data scope E): the Albatross against every body of the solar system, on the live
 * body library (data/defs: the 32 bodies, live since the activation), with solar-system-sim's
 * `deltaVToOrbit` (src/sim/nav/reach.ts) for the legs and these choices:
 *   - the heliocentric leg: the best window over SEARCH_SPAN (several synodic periods), a broken-plane arc where it
 *     is cheaper (`brokenPlane`); no aerobraking (the cruiser has no heat shield: `entrySpeedLimit` null);
 *   - FINITE-BURN LOSS per leg instead of the function's flat allowance: Robbins' (omega t)^2 / 24 of the leg, with
 *     t the burn time at the cruiser's thrust and mass and omega the angular rate at the burn point (the perigee
 *     of the parking or refuel orbit for burns at the launch body, a near-parabolic periapsis at the target);
 *     the corrections allowance is kept;
 *   - a moon of a planet: its arrival the HIGHER of the model's coplanar sum and the transfer pilot's own planner
 *     (planMoonArrival, 66fe027) at the row's window, or the planner where a flight confirmed it (effectiveLegs);
 *     a whole flight of a row's profile states its margin (FLOWN);
 *   - the profile: the cruiser leaves the pad with two of its four tanks full, burns from low orbit to the refuel
 *     orbit (the high elliptical orbit of deltaVToOrbit), takes what it needs from Pelican Heavy depots there (each
 *     brings DEPOT_LOAD), and departs; where four full tanks are not enough, one or two more depots stay docked at
 *     its H ports as drop tanks, flown by the operating rule (dropTankSchedule: moved across the port in a coast,
 *     cast off empty).
 * One answer: the single-refuel margins here are what `analyzeVehicle`'s ladder states when it is given the same
 * reach function (reach.test.ts holds them equal).
 *
 *   npx tsx tests/unit/fleet/reachTable.ts      prints the table
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { quat } from '@/core/math/quat';
import { DEG } from '@/core/math/scalar';
import { v3, type Vec3 } from '@/core/math/vec3';
import { CAPTURE_GROUND_MARGIN, KICK_FLOOR_MARGIN, RING_CLEARANCE, TINY_MOON_CROSSING, TINY_ORBIT_BAND_SHARE, TransferPilot } from '@/pilot/generic/transfer';
import { planEscape, planMoonArrival, type BurnEngine, type MoonArrivalInput } from '@/pilot/generic/transferMath';
import { createBodySystem, type BodySystem } from '@/sim/bodies/bodySystem';
import { DEFAULT_PARKING_ALTITUDE, deltaVToOrbit, launchBodyOf, lowOrbitRadius, REFUEL_HIGH_ORBIT_SOI_SHARE, type ReachLeg, type ReachResult } from '@/sim/nav/reach';
import { bestTransfer, BROKEN_PLANE_SHARES, brokenPlaneArc, captureDeltaV, departureDeltaV, hohmannTransferTime, synodicPeriod, transferArc, type TransferArc } from '@/sim/nav/transfer';
import { analyzeVehicle, type ReachCost } from '@/sim/vessel/analyze';

export const G0 = 9.80665;
/** Window search for the heliocentric leg, s: six years, several synodic periods of every pair. */
export const SEARCH_SPAN = 6 * 365.25 * 86400;
/** A margin under this share of the cost is MARGINAL (the losses of a real flight can take it). */
export const MARGINAL_SHARE = 0.05;

/**
 * Lead decisions on single rows, with their dates: printed beside the row, and the row asserted as decided
 * (reach.test.ts). A note is an alternative stated beside the row, not the row.
 */
export const LEAD_DECISIONS: Readonly<Record<string, { date: string; decision: string; note?: string }>> = {
  miranda: {
    date: '2026-12-01',
    decision: 'the row stands as stated: five depot flights, one of them kept docked as a drop tank, inside the six-flight rule, with no change of hardware and no dependence on a departure decades after the epoch',
    note: 'a patient player: the departure of 2053-12-06 arrives 2069-02-26 near the solstice of Uranus, 5.8 deg from the plane of its moons, and closes on three depot flights with 1,634 m/s (plannedWindow over 25 years)',
  },
};

/** What a row that closes only with depots docked as drop tanks can claim (lead decision of 2026-11-30). */
export const DOCKED_START_PENDING = 'reach by calculation; flight pending a docked start (request fleet-data-8)';

/**
 * The library of the table: data/defs by itself. (Called "staged" since the 32 bodies stood under data/staged,
 * laid over the live library; they are the live library since the activation, and no second copy is read.)
 */
export async function stagedLibrary(): Promise<DefLibrary> {
  return loadDefs(fsDefSource());
}

/** The cruiser as the analysis states it. */
export interface Cruiser {
  dry: number;
  /** Full tanks (kg of LH2), what it has in low orbit after its own ascent, exhaust speed, thrust. */
  capacity: number;
  afterAscent: number;
  ve: number;
  thrust: number;
  /** The engines' first-order spool times (s), for the integrated plan of the departure. */
  spoolUp: number;
  spoolDown: number;
}

export function cruiserOf(defs: DefLibrary): Cruiser {
  const v = defs.vehicles['meridian-albatross']!;
  const caps = analyzeVehicle(defs, v);
  const stage = caps.stages.find((s) => s.label === 'Cruiser separation')!;
  const ve = stage.deltaVVac / Math.log(stage.massStart / stage.massEnd);
  const dry = stage.massEnd;
  // The cruiser's own tanks (the M-2 below it holds LH2 too).
  const capacity = v.parts.filter((p) => p.id.startsWith('sc-') && defs.parts[p.def]!.resources?.some((r) => r.resource === 'LH2')).reduce((s, p) => s + defs.parts[p.def]!.resources!.find((r) => r.resource === 'LH2')!.capacity, 0);
  const afterAscent = dry * (Math.exp((caps.deltaVInOrbit ?? 0) / ve) - 1);
  const earth = defs.bodies[launchBodyOf(defs)]!;
  // The cruiser's own engines (the sc- parts): their spool times.
  const ntr = v.parts.filter((p) => p.id.startsWith('sc-')).map((p) => defs.parts[p.def]!.modules.find((m) => m.type === 'engine' && m.fixedBurn === undefined)).find((m) => m !== undefined);
  const spool = ntr && ntr.type === 'engine' ? { spoolUp: ntr.spoolUp, spoolDown: ntr.spoolDown } : { spoolUp: 0, spoolDown: 0 };
  return { dry, capacity, afterAscent: Math.min(afterAscent, stage.massStart - dry), ve, thrust: stage.twrVac * stage.massStart * (earth.mu / earth.radius ** 2), ...spool };
}

/** The depot: its LH2 load and dry mass (the tank, ring, port and quads it leaves when it is cast off). */
export function depotOf(defs: DefLibrary): { load: number; dry: number; propellants: string[] } {
  const v = defs.vehicles['meridian-pelican-heavy']!;
  const caps = analyzeVehicle(defs, v);
  const load = v.parts.find((p) => p.id === 'dp-tank')!.resources?.['LH2'] ?? 0;
  // What stays docked when it is a drop tank: every part of the depot but the interstage it leaves on the M-3.
  const dry = v.parts.filter((p) => p.id.startsWith('dp-') && p.id !== 'dp-interstage').reduce((s, p) => s + defs.parts[p.def]!.dryMass, 0);
  return { load, dry, propellants: caps.transferable };
}

/** Finite-burn loss of an impulsive leg dv (m/s) for a burn starting at mass m0 (kg) at angular rate omega (rad/s). */
export function burnLoss(dv: number, m0: number, c: Cruiser, omega: number): number {
  const mdot = c.thrust / c.ve;
  const t = (m0 * (1 - Math.exp(-dv / c.ve))) / mdot;
  return dv * Math.min(0.25, (omega * t) ** 2 / 24);
}

/**
 * Where a leg's finite-burn loss comes from (lead decision of 2026-11-30: ONE loss model in the table, its source
 * stated per leg): 'modelled' is burnLoss above (conservative); 'planned' is the transfer pilot's integrated plan
 * of the burn as it flies it (planEscape, src/pilot/generic/transferMath.ts at 86bd452); 'flown' would be a
 * measured flight of the same leg from the same state (none of the table's legs has one yet).
 */
export type LossSource = 'modelled' | 'planned' | 'flown';

export interface CostedLeg {
  name: string;
  impulsive: number;
  loss: number;
  source: LossSource;
}

export interface Costed {
  /** Effective delta-v (impulsive legs + finite-burn losses + corrections) before the refuel point and after it. */
  before: number;
  after: number;
  /** The capture burns among the 'after' legs (a flyby is the rest). */
  capture: number;
  result: ReachResult;
  legs: CostedLeg[];
  /** A moon's arrival: the model's and the planner's, and which is taken. */
  arrival: ArrivalCompare | null;
}

const results = new WeakMap<DefLibrary, Map<string, ReachResult>>();
/** deltaVToOrbit's legs for a body (cached: they do not depend on the cruiser's mass). */
function legsOf(defs: DefLibrary, bodyId: string, refuelled: boolean, brokenPlane: boolean): ReachResult {
  let m = results.get(defs);
  if (!m) results.set(defs, (m = new Map()));
  const key = `${bodyId}|${refuelled}|${brokenPlane}`;
  let r = m.get(key);
  if (!r) m.set(key, (r = deltaVToOrbit(defs, bodyId, { refuel: refuelled ? 'highOrbit' : 'none', brokenPlane, searchSpan: SEARCH_SPAN, aerobrake: false })));
  return r;
}

/**
 * The departure from the high refuel orbit (perigee at the parking altitude, apoapsis REFUEL_HIGH_ORBIT_SOI_SHARE
 * of the origin's sphere) as the transfer pilot plans it: `planEscape` (86bd452), a finite burn under the prograde
 * hold with the engines' spool-up and tail, centred on the perigee, cut on the energy of the excess speed the
 * impulse `impulsive` gives. Returns its loss over that impulse (m/s), or null where the plan is refused.
 */
export function plannedRefuelDeparture(defs: DefLibrary, c: Cruiser, impulsive: number, mass: number): number | null {
  const earth = defs.bodies[launchBodyOf(defs)]!;
  const mu = earth.mu;
  const rp = earth.radius + DEFAULT_PARKING_ALTITUDE;
  const ra = REFUEL_HIGH_ORBIT_SOI_SHARE * (earth.soiRadius as number);
  const a = (rp + ra) / 2;
  const vp = Math.sqrt(mu * (2 / rp - 1 / a));
  const va = Math.sqrt(mu * (2 / ra - 1 / a));
  const vinf2 = (vp + impulsive) ** 2 - (2 * mu) / rp;
  if (!(vinf2 > 0)) return null;
  const vinf = Math.sqrt(vinf2);
  const turn = Math.acos(-1 / (1 + (rp * vinf2) / mu));
  // Coasting at the apoapsis toward the perigee at (rp, 0, 0); the wanted asymptote is the impulse's.
  const eng: BurnEngine = { thrust: c.thrust, ve: c.ve, spoolUp: c.spoolUp, spoolDown: c.spoolDown };
  const plan = planEscape(mu, { x: -ra, y: 0, z: 0 }, { x: 0, y: -va, z: 0 }, 0, mass, eng, { x: vinf * Math.cos(turn), y: vinf * Math.sin(turn), z: 0 }, 0);
  return plan ? plan.burn.deltaV - plan.impulsive : null;
}

/**
 * The finite-burn loss of one leg of `deltaVToOrbit` for a burn starting at mass m (kg), and its source: the
 * departure from the refuel orbit as the pilot plans it, every other leg by the model (omega: the parking orbit's
 * rate for the raise, 1.39 of it at the refuel orbit's perigee, a near-parabolic periapsis at the target).
 */
export function legLoss(defs: DefLibrary, bodyId: string, name: string, impulsive: number, m: number, c: Cruiser): { loss: number; source: LossSource } {
  const body = defs.bodies[bodyId]!;
  const earth = defs.bodies[launchBodyOf(defs)]!;
  const circ = Math.sqrt(earth.mu / (earth.radius + DEFAULT_PARKING_ALTITUDE) ** 3);
  const rateAt = (t: typeof body): number => Math.SQRT2 * Math.sqrt(t.mu / (t.radius * 1.05) ** 3);
  const planet = body.parent ? defs.bodies[body.parent] : undefined;
  const atOrigin = /raise|departure|transfer to/i.test(name);
  const atPlanet = /planet/i.test(name) && /capture/i.test(name) && !/flyby/i.test(name) && planet;
  const fromRefuel = /departure from the high/i.test(name);
  const omega = /plane change/i.test(name) ? 0 : atOrigin ? (fromRefuel ? 1.39 * circ : /raise/i.test(name) ? circ : Math.SQRT2 * circ) : rateAt(atPlanet ? planet! : body);
  const planned = fromRefuel ? plannedRefuelDeparture(defs, c, impulsive, m) : null;
  return planned !== null ? { loss: planned, source: 'planned' } : { loss: burnLoss(impulsive, m, c, omega), source: 'modelled' };
}

// ------------------------------------------------------------------ the arrival at a moon, as the pilot plans it

/**
 * Moons whose arrival by the pilot's planner a flight has confirmed (solar-system-sim 66fe027: Dione from the
 * refuel orbit, Callisto from the 200 km orbit, Phobos on the 6.5 km/s stack; each by the capture sequence the
 * planner chose). Their rows take the planner's arrival whether it is higher or lower than the model's.
 */
export const ARRIVAL_CONFIRMED_BY_FLIGHT: Readonly<Record<string, string>> = {
  dione: '66fe027',
  callisto: '66fe027',
  phobos: '66fe027',
};

/**
 * Whole flights of a row's own profile (from the high refuel orbit with the row's depot count of LH2), by the
 * propellant read-out of solar-system-sim's flight tests: the margin left, m/s, per depot count. A row with one
 * states this margin and is judged MARGINAL on it.
 */
export const FLOWN: Readonly<Record<string, { commit: string; margins: Readonly<Record<number, number>> }>> = {
  mercury: { commit: 'aea04df', margins: { 3: 1217, 4: 1525 } },
  dione: { commit: '66fe027', margins: { 3: 683, 4: 965 } },
};

const systems = new WeakMap<DefLibrary, BodySystem>();
function systemFor(defs: DefLibrary): BodySystem {
  let s = systems.get(defs);
  if (!s) systems.set(defs, (s = createBodySystem(defs)));
  return s;
}

/** Whether a body is a moon of a planet (not of the launch body): its arrival is the pilot's arrival for a moon. */
export function isPlanetMoon(defs: DefLibrary, bodyId: string): boolean {
  const b = defs.bodies[bodyId]!;
  if (!b.parent || b.parent === launchBodyOf(defs)) return false;
  const p = defs.bodies[b.parent]!;
  return p.parent !== null && p.emission === null;
}

/**
 * The heliocentric arc of a row's window: deltaVToOrbit states its departure instant, its time of flight and the
 * plane change of a broken-plane arc; the arc is that one (the direct Lambert arc, or the broken-plane arc whose
 * plane change it states).
 */
export function windowArc(defs: DefLibrary, bodyId: string, result: ReachResult): TransferArc | null {
  if (result.departUt === null) return null;
  const system = systemFor(defs);
  const origin = launchBodyOf(defs);
  const b = defs.bodies[bodyId]!;
  const planetId = isPlanetMoon(defs, bodyId) ? b.parent! : bodyId;
  const brk = result.legs.find((l) => /plane change/i.test(l.name));
  if (!brk) return transferArc(system, origin, planetId, result.departUt, result.transferTime);
  let best: TransferArc | null = null;
  for (const share of BROKEN_PLANE_SHARES) {
    const arc = brokenPlaneArc(system, origin, planetId, result.departUt, result.transferTime, share);
    if (arc && (!best || Math.abs(arc.breakDeltaV! - brk.deltaV) < Math.abs(best.breakDeltaV! - brk.deltaV))) best = arc;
  }
  return best;
}

/** What `planMoonArrival` is asked by the pilot (TransferPilot.arrivalInput), from the definitions and the ephemeris at the arrival. */
export function moonArrivalInput(defs: DefLibrary, moonId: string, vInfArrive: Vec3, arriveUt: number): { input: MoonArrivalInput; tiny: boolean } {
  const system = systemFor(defs);
  const moon = defs.bodies[moonId]!;
  const planetId = moon.parent!;
  const planet = defs.bodies[planetId]!;
  const vinf = v3.len(vInfArrive);
  const eq = (id: string): number => defs.bodies[id]!.shape?.equatorialRadius ?? defs.bodies[id]!.radius;
  const soi = (id: string): number => system.body(id).soiRadius ?? 10 * defs.bodies[id]!.radius;
  const aM = system.orbitConic(moonId, arriveUt)!.a;
  // a tiny moon: a flyby tangent to its orbit crosses its sphere in less than TINY_MOON_CROSSING
  const vrel = Math.sqrt(vinf * vinf + (2 * planet.mu) / aM) - Math.sqrt(planet.mu / aM);
  const tiny = vrel > 0 && (2 * soi(moonId)) / vrel < TINY_MOON_CROSSING;
  const top = moon.radius + (moon.terrain?.maxElevation ?? 0);
  const rpMoon = tiny ? top + TINY_ORBIT_BAND_SHARE * (soi(moonId) - top) : eq(moonId) + TransferPilot.defaultPeriapsisAltitude(defs, moonId);
  const captureFloor = eq(planetId) + (planet.atmosphere ? (1 + KICK_FLOOR_MARGIN) * planet.atmosphere.simTop : (planet.terrain?.maxElevation ?? 0) + CAPTURE_GROUND_MARGIN);
  const floor = Math.max(eq(planetId) + TransferPilot.defaultPeriapsisAltitude(defs, planetId), captureFloor);
  const rings = planet.rings ?? [];
  return {
    tiny,
    input: {
      mu: planet.mu,
      sIn: v3.scale(vInfArrive, 1 / vinf),
      vinf,
      W: system.orbitNormal(moonId, arriveUt)!,
      moonOrbitRadius: aM,
      moonMu: moon.mu,
      moonPeriapsis: rpMoon,
      moonApoapsis: tiny ? rpMoon : Math.max(rpMoon * 1.01, 0.3 * soi(moonId)),
      apoapsis: Math.max(floor * 1.01, 0.3 * soi(planetId)),
      periapsisFloor: floor,
      rings,
      ringNormal: rings.length > 0 ? quat.rotate(system.orientation(planetId, arriveUt), { x: 0, y: 0, z: 1 }) : null,
      ringClearance: RING_CLEARANCE,
    },
  };
}

/** The pilot's planned arrival at a moon from an approach: its burns as legs (impulses), or null where the planner finds no way. */
export interface PlannedArrival {
  choice: 'flyby' | 'capture' | null;
  tiny: boolean;
  /** The approach's angle out of the moon's plane, deg. */
  declination: number;
  legs: ReachLeg[];
  cost: number;
}

export function plannedMoonArrival(defs: DefLibrary, moonId: string, vInfArrive: Vec3, arriveUt: number): PlannedArrival {
  const { input, tiny } = moonArrivalInput(defs, moonId, vInfArrive, arriveUt);
  const plan = planMoonArrival(input);
  const declination = Math.asin(Math.max(-1, Math.min(1, v3.dot(input.sIn, input.W)))) / DEG;
  // the pilot meets a tiny moon by the capture sequence whatever the flyby costs
  const choice = tiny ? (plan.capture ? 'capture' : null) : plan.choice;
  if (choice === 'capture') {
    const c = plan.capture!;
    return {
      choice,
      tiny,
      declination,
      cost: c.cost,
      legs: [
        { name: 'capture at the planet into the far ellipse (planned)', deltaV: c.captureDeltaV },
        { name: 'turn at the far node into the moon’s plane (a plane change, with the periapsis onto its orbit; planned)', deltaV: c.nodeDeltaV },
        { name: 'capture at the moon on the tangent pass (planned)', deltaV: c.moonDeltaV },
      ],
    };
  }
  if (choice === 'flyby') return { choice, tiny, declination, cost: plan.flyby!.cost, legs: [{ name: 'capture at the moon on the flyby (planned)', deltaV: plan.flyby!.cost }] };
  return { choice: null, tiny, declination, cost: Infinity, legs: [] };
}

/**
 * The model's arrival at a moon of a planet from the excess speed va (deltaVToOrbit's moonOfPlanet without
 * aerobraking: the cheaper of the flyby at the moon's orbit and the capture at the planet into an ellipse touching
 * it, each into the moon's low circular orbit).
 */
function modelMoonArrival(system: BodySystem, planetId: string, moonId: string, va: number, ut: number): number {
  const muP = system.body(planetId).mu;
  const muM = system.body(moonId).mu;
  const aM = system.orbitConic(moonId, ut)!.a;
  const vMoon = Math.sqrt(muP / aM);
  const rLow = lowOrbitRadius(system, moonId);
  const vPassA = Math.sqrt(va * va + (2 * muP) / aM);
  const a = captureDeltaV(muM, rLow, rLow, Math.abs(vPassA - vMoon));
  const rpP = lowOrbitRadius(system, planetId);
  const vApoB = Math.sqrt(muP * (2 / aM - 2 / (rpP + aM)));
  const b = captureDeltaV(muP, rpP, Math.max(aM, rpP), va) + captureDeltaV(muM, rLow, rLow, Math.abs(vMoon - vApoB));
  return Math.min(a, b);
}

/**
 * The best window of the six-year search for a moon UNDER THE ARRIVAL THE TABLE TAKES: the departure (from the
 * refuel orbit, or from the parking orbit) plus the higher of the model's and the planner's arrival, by
 * src/sim/nav/transfer.ts `bestTransfer` one synodic period at a time as deltaVToOrbit searches (a broken-plane
 * arc where cheaper). The search holds the moon's plane at the middle of the arrivals it can reach (a moon's node
 * precesses a few degrees in twenty years: Miranda 3.4); the arrival at the window found is planned at its own
 * instant. Used where the planner is higher than the model at the model's window: there another window can be
 * cheaper for the pilot (the season of a tilted planet decides the approach's angle to the moons' plane).
 */
export function plannedWindow(defs: DefLibrary, bodyId: string, refuelled: boolean, brokenPlane: boolean, span = SEARCH_SPAN): TransferArc | null {
  const system = systemFor(defs);
  const origin = launchBodyOf(defs);
  const planetId = defs.bodies[bodyId]!.parent!;
  const sunId = system.body(origin).parentId!;
  const muS = system.body(sunId).mu;
  const o = system.body(origin);
  const rPark = o.radius + DEFAULT_PARKING_ALTITUDE;
  const raRefuel = REFUEL_HIGH_ORBIT_SOI_SHARE * o.soiRadius!;
  const vPeri = Math.sqrt(o.mu * (2 / rPark - 2 / (rPark + raRefuel)));
  const depart = (vd: number): number => (refuelled ? Math.sqrt(vd * vd + (2 * o.mu) / rPark) - vPeri : departureDeltaV(o.mu, rPark, vd));
  const fromUt = Math.min(...Object.values(defs.scenarios).map((s) => s.startUt));
  const r1 = system.orbitConic(origin, fromUt)!.a;
  const r2 = system.orbitConic(planetId, fromUt)!.a;
  const syn = Math.min(synodicPeriod(muS, r1, r2), 20 * 365.25 * 86400);
  const mid = fromUt + span / 2 + hohmannTransferTime(muS, r1, r2);
  const cost = (a: Vec3, b: Vec3): number => {
    const va = v3.len(b);
    return depart(v3.len(a)) + Math.max(modelMoonArrival(system, planetId, bodyId, va, fromUt), plannedMoonArrival(defs, bodyId, b, mid).cost);
  };
  let arc: TransferArc | null = null;
  for (let t = fromUt; t < fromUt + span; t += syn) {
    const w = bestTransfer(system, origin, planetId, t, Math.min(fromUt + span, t + syn), { cost, brokenPlane });
    if (w && Number.isFinite(w.cost) && (!arc || w.cost < arc.cost)) arc = w;
  }
  return arc;
}

/** The arrival legs of a row: the model's (deltaVToOrbit's coplanar sum) beside the planner's, and which is taken. */
export interface ArrivalCompare {
  model: number;
  planned: number;
  taken: 'model' | 'planned';
  why: string;
  choice: 'flyby' | 'capture' | null;
  tiny: boolean;
  declination: number;
  arriveUt: number;
  /** The model's window (deltaVToOrbit's), or one searched under the planner's arrival (plannedWindow). */
  window: string;
}

export interface Effective {
  result: ReachResult;
  /** The legs flown: deltaVToOrbit's, with a moon's arrival legs replaced by the planner's where it is taken. */
  legs: ReachLeg[];
  arrival: ArrivalCompare | null;
}

const effective = new WeakMap<DefLibrary, Map<string, Effective>>();
/**
 * A row's legs as the table flies them. For a moon of a planet the arrival is costed twice at the row's window:
 * by the model (the coplanar sum) and by the pilot's own planner (`planMoonArrival`, 66fe027: the B-plane aim,
 * the flyby against the capture sequence, rings and the air's floor read from the definitions); the planner's is
 * taken where it is HIGHER, or where a flight confirmed it (ARRIVAL_CONFIRMED_BY_FLIGHT), the model's elsewhere.
 * The table never promises an arrival the pilot cannot plan (none: the arrival costs Infinity).
 */
export function effectiveLegs(defs: DefLibrary, bodyId: string, refuelled: boolean, brokenPlane: boolean): Effective {
  let m = effective.get(defs);
  if (!m) effective.set(defs, (m = new Map()));
  const key = `${bodyId}|${refuelled}|${brokenPlane}`;
  const hit = m.get(key);
  if (hit) return hit;
  const result = legsOf(defs, bodyId, refuelled, brokenPlane);
  let out: Effective = { result, legs: result.legs, arrival: null };
  const arc = isPlanetMoon(defs, bodyId) ? windowArc(defs, bodyId, result) : null;
  if (arc) {
    const first = result.legs.findIndex((l) => /^capture/i.test(l.name));
    const model = result.legs.slice(first).reduce((s, l) => s + l.deltaV, 0);
    const p = plannedMoonArrival(defs, bodyId, arc.vInfArrive, arc.arriveUt);
    const confirmed = ARRIVAL_CONFIRMED_BY_FLIGHT[bodyId];
    const takePlanned = p.cost > model || (confirmed !== undefined && Number.isFinite(p.cost));
    const why = !Number.isFinite(p.cost) ? 'the planner finds no way in' : confirmed !== undefined ? `confirmed by flight (${confirmed})` : p.cost > model ? 'the planner is higher' : 'the model is higher';
    out = {
      result,
      legs: takePlanned ? [...result.legs.slice(0, first), ...(Number.isFinite(p.cost) ? p.legs : [{ name: 'no arrival the pilot can plan', deltaV: Infinity }])] : result.legs,
      arrival: { model, planned: p.cost, taken: takePlanned ? 'planned' : 'model', why, choice: p.choice, tiny: p.tiny, declination: p.declination, arriveUt: arc.arriveUt, window: 'deltaVToOrbit' },
    };
    // Where the planner is higher (or finds no way) at the model's window, another window can be cheaper for the
    // pilot: the best of the six years under the higher of the two is taken when it is.
    // (Searched for a row's own profile, refuelled on a broken-plane arc; the direct figures and the direct-arc
    // figures beside a row take the planner at the model's window, an upper bound of what the search would find.)
    if (takePlanned && confirmed === undefined && refuelled && brokenPlane) {
      const w = plannedWindow(defs, bodyId, refuelled, brokenPlane);
      if (w) {
        const q = plannedMoonArrival(defs, bodyId, w.vInfArrive, w.arriveUt);
        const system = systemFor(defs);
        const o = system.body(launchBodyOf(defs));
        const rPark = o.radius + DEFAULT_PARKING_ALTITUDE;
        const vPeri = Math.sqrt(o.mu * (2 / rPark - 2 / (rPark + REFUEL_HIGH_ORBIT_SOI_SHARE * o.soiRadius!)));
        const vd = v3.len(w.vInfDepart);
        const dep = result.legs.find((l) => /^departure/i.test(l.name))!;
        const modelB = modelMoonArrival(system, defs.bodies[bodyId]!.parent!, bodyId, v3.len(w.vInfArrive), Math.min(...Object.values(defs.scenarios).map((s) => s.startUt)));
        const arrivalB = Math.max(q.cost, modelB);
        const legsB: ReachLeg[] = [
          ...result.legs.slice(0, result.legs.indexOf(dep)),
          { name: dep.name, deltaV: refuelled ? Math.sqrt(vd * vd + (2 * o.mu) / rPark) - vPeri : departureDeltaV(o.mu, rPark, vd) },
          ...(w.breakDeltaV ? [{ name: 'plane change of the broken-plane arc', deltaV: w.breakDeltaV }] : []),
          ...(q.cost >= modelB ? q.legs : [{ name: 'capture at the moon (the coplanar sum of the model at this window)', deltaV: modelB }]),
        ];
        const sum = (ls: readonly ReachLeg[]): number => ls.reduce((s, l) => s + l.deltaV, 0);
        if (Number.isFinite(arrivalB) && sum(legsB) < sum(out.legs)) {
          out = {
            result: { ...result, legs: legsB, transferTime: w.tof, departUt: w.departUt },
            legs: legsB,
            arrival: { model: modelB, planned: q.cost, taken: q.cost >= modelB ? 'planned' : 'model', why: `the planner is higher at the window of the model; this window is the cheapest of six years under the higher of the two, and at it the ${q.cost >= modelB ? 'planner' : 'model'} is higher`, choice: q.choice, tiny: q.tiny, declination: q.declination, arriveUt: w.arriveUt, window: 'searched under the planner' },
          };
        }
      }
    }
  }
  m.set(key, out);
  return out;
}

/**
 * The legs of `deltaVToOrbit` with the finite-burn losses of a cruiser that starts the 'after' legs at mass m0After:
 * the departure from the refuel orbit as the pilot plans it, every other leg by the model.
 */
export function costed(defs: DefLibrary, bodyId: string, refuelled: boolean, c: Cruiser, m0Before: number, m0After: number, brokenPlane = true): Costed | null {
  const origin = launchBodyOf(defs);
  const body = defs.bodies[bodyId]!;
  if (refuelled && body.parent === origin) return null;
  const eff = effectiveLegs(defs, bodyId, refuelled, brokenPlane);
  const result = eff.result;
  let before = 0;
  let after = 0;
  let m = m0Before;
  let pastRefuel = !refuelled;
  let capture = 0;
  const legs: CostedLeg[] = [];
  if (pastRefuel) m = m0After;
  for (const leg of eff.legs) {
    if (/departure from the high/i.test(leg.name) && !pastRefuel) {
      pastRefuel = true;
      m = m0After;
    }
    const l = legLoss(defs, bodyId, leg.name, leg.deltaV, m, c);
    legs.push({ name: leg.name, impulsive: leg.deltaV, ...l });
    const eff = leg.deltaV + l.loss;
    m = m * Math.exp(-eff / c.ve);
    if (refuelled && !pastRefuel) before += eff;
    else after += eff;
    if (/capture/i.test(leg.name)) capture += eff;
  }
  after += result.allowances.corrections;
  return { before, after, capture, result, legs, arrival: eff.arrival };
}

/** The transfer rate (kg/s) of the depot's docking port: the only way its propellant reaches the cruiser. */
export function portRateOf(defs: DefLibrary): number {
  for (const p of defs.vehicles['meridian-pelican-heavy']!.parts) {
    if (!p.id.startsWith('dp-')) continue;
    const m = defs.parts[p.def]!.modules.find((x) => x.type === 'dockingPort');
    if (m && m.type === 'dockingPort' && m.transfer) return m.transfer.maxRate;
  }
  return 0;
}

export interface DropTankStep {
  /** The burn (a leg of deltaVToOrbit, or the corrections allowance), flown from the cruiser's own tanks. */
  leg: CostedLeg;
  massBefore: number;
  ownBefore: number;
  burnt: number;
  /** In the coast BEFORE this burn: kg moved from each docked depot into the room of the cruiser's tanks, and the depots undocked empty. */
  moved: number[];
  dropped: number;
}

export interface DropTankSchedule {
  feasible: boolean;
  reason?: string;
  steps: DropTankStep[];
  /** Effective delta-v of the burns after the refuel, the margin left (own propellant after the last coast), m/s. */
  after: number;
  margin: number;
  /** The longest coast a transfer needs (depots on their own ports, in parallel), s; the arc's time of flight, s. */
  transferSeconds: number;
  arcSeconds: number;
}

/**
 * The OPERATING RULE of drop tanks (lead decision of 2026-11-30, request fleet-data-8): a docked depot feeds no
 * engine; its propellant crosses the port only by the player's transfer, in a COAST, at the port's rate, into
 * room the cruiser's own tanks have; a depot emptied in a coast is undocked before the next burn, and until then
 * its dry mass (tank, ring, port, quads) is carried. Flown so from the refuel orbit with four full tanks and k full
 * depots docked: the departure is ONE escape burn (the refuel orbit's perigee is within about 100 m/s of escape:
 * no perigee kick fits below it), all of it from the cruiser's own 180 t with the depots carried; in the cruise
 * after it the depots fill the room it burnt and the empty ones are dropped; the corrections allowance is a burn
 * of that cruise; then the remaining legs, each after a coast that moves what is left.
 */
export function dropTankSchedule(defs: DefLibrary, c: Cruiser, depot: { load: number; dry: number }, bodyId: string, k: number, rate: number, brokenPlane = true): DropTankSchedule {
  const eff = effectiveLegs(defs, bodyId, true, brokenPlane);
  const result = eff.result;
  const from = eff.legs.findIndex((l) => /departure from the high/i.test(l.name));
  const burns = eff.legs.slice(from).map((l) => ({ name: l.name, impulsive: l.deltaV }));
  burns.splice(1, 0, { name: 'corrections allowance (in the cruise)', impulsive: result.allowances.corrections });
  let own = c.capacity;
  let tanks: number[] = Array.from({ length: k }, () => depot.load);
  const mass = (): number => c.dry + own + tanks.length * depot.dry + tanks.reduce((s, x) => s + x, 0);
  let transferSeconds = 0;
  const coast = (): { moved: number[]; dropped: number } => {
    const moved = tanks.map((x) => {
      const y = Math.min(x, Math.max(0, c.capacity - own));
      own += y;
      transferSeconds = Math.max(transferSeconds, y / rate);
      return y;
    });
    tanks = tanks.map((x, i) => x - moved[i]!);
    const before = tanks.length;
    tanks = tanks.filter((x) => x > 1e-6);
    return { moved, dropped: before - tanks.length };
  };
  const steps: DropTankStep[] = [];
  let after = 0;
  for (const b of burns) {
    const co = coast();
    const massBefore = mass();
    const l = /corrections/.test(b.name) ? { loss: 0, source: 'modelled' as const } : legLoss(defs, bodyId, b.name, b.impulsive, massBefore, c);
    const eff = b.impulsive + l.loss;
    const burnt = massBefore * (1 - Math.exp(-eff / c.ve));
    steps.push({ leg: { name: b.name, impulsive: b.impulsive, ...l }, massBefore, ownBefore: own, burnt, moved: co.moved, dropped: co.dropped });
    if (burnt > own) return { feasible: false, reason: `${b.name}: ${(burnt / 1000).toFixed(1)} t to burn, ${(own / 1000).toFixed(1)} t in the cruiser's own tanks`, steps, after, margin: -Infinity, transferSeconds, arcSeconds: result.transferTime };
    own -= burnt;
    after += eff;
  }
  coast();
  const m = mass();
  return { feasible: true, steps, after, margin: c.ve * Math.log(m / (m - own)), transferSeconds, arcSeconds: result.transferTime };
}

export interface ReachRow {
  bodyId: string;
  /** From low orbit with what the ascent left, no depot. */
  direct: number;
  directMargin: number;
  /** Refuelled once to full tanks at the refuel orbit (the ladder's number). */
  before: number;
  after: number;
  singleRefuelMargin: number;
  /**
   * The profile the row states: the FEWEST depot flights that close (0 = direct), the LH2 on board at the departure
   * with them (kg) and the delta-v that gives, and the margin OF THAT (request solar-system-sim-5, section 1).
   */
  depots: number;
  propellant: number;
  deltaVWith: number;
  dropTank: boolean;
  /** Depots docked as drop tanks (0 to the cruiser's H ports): reach by calculation, flight pending a docked start. */
  dropTanks?: number;
  margin: number;
  cost: number;
  marginal: boolean;
  /** The legs of the stated profile with each loss and its source. */
  legs: CostedLeg[];
  /** What a drop-tank row can claim (DOCKED_START_PENDING). */
  pending?: string;
  /** A lead decision on the row (LEAD_DECISIONS). */
  decision?: { date: string; decision: string; note?: string };
  /**
   * The row's evidence: FLOWN (a whole flight of its profile: the margin is the flight's, FLOWN), PLANNED (its arrival
   * is the pilot's planner's), MODELLED (its arrival is the model's); the departure from the refuel orbit is planned
   * by integration in every refuelled row, every other loss is modelled.
   */
  evidence: 'FLOWN' | 'PLANNED' | 'MODELLED';
  /** A moon's arrival at the row's window: the model's and the planner's, and which is taken. */
  arrival: ArrivalCompare | null;
  /** A FLOWN row: the flight's commit, and the margin the table computes for the same depot count. */
  flown?: { commit: string; computedMargin: number };
  /** With full tanks (the depot flights that fill them), where that is more than the stated count. */
  fullTanks?: { depots: number; margin: number; marginal: boolean };
  /** A drop-tank row: its burns, transfers and drops under the operating rule. */
  schedule?: DropTankSchedule;
  /** The fewer depot flights that close too, with their (MARGINAL) margin, where the row states more. */
  closesWith?: { depots: number; margin: number };
  /** For a MARGINAL row on a broken-plane arc: the same profile on the best direct arc (the arc the pilot flies). */
  directArc?: { cost: number; margin: number };
}

export interface ReachTable {
  cruiser: Cruiser;
  depot: { load: number; dry: number; propellants: string[] };
  rows: ReachRow[];
}

export function reachTable(defs: DefLibrary): ReachTable {
  const c = cruiserOf(defs);
  const depot = depotOf(defs);
  const full = c.dry + c.capacity;
  const ascent = c.dry + c.afterAscent;
  const dvOf = (prop: number): number => c.ve * Math.log((c.dry + prop) / c.dry);
  const dvFull = dvOf(c.capacity);
  const dvAscent = dvOf(c.afterAscent);
  // Depots docked at the cruiser's H ports as drop tanks (fed across the port, then cast off).
  const dropPorts = analyzeVehicle(defs, defs.vehicles['meridian-albatross']!).ports.filter((p) => p.portType === 'h').length;
  const rate = portRateOf(defs);
  const rows: ReachRow[] = [];
  const origin = launchBodyOf(defs);
  const marginalOf = (margin: number, cost: number): boolean => margin < MARGINAL_SHARE * cost;
  for (const b of Object.values(defs.bodies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (b.gravityRole !== 'attractor' || b.id === origin) continue;
    const direct = costed(defs, b.id, false, c, ascent, ascent)!;
    const directMargin = dvAscent - direct.after;
    const refuel = costed(defs, b.id, true, c, ascent, full);
    let row: ReachRow;
    if (directMargin >= 0 || !refuel) {
      row = { bodyId: b.id, direct: direct.after, directMargin, before: refuel?.before ?? 0, after: refuel?.after ?? direct.after, singleRefuelMargin: directMargin, depots: 0, propellant: c.afterAscent, deltaVWith: dvAscent, dropTank: false, margin: directMargin, cost: direct.after, marginal: false, legs: direct.legs, evidence: 'MODELLED', arrival: direct.arrival };
    } else {
      // At the refuel orbit with what is left; each depot brings its load, the tanks hold the capacity.
      const atRefuel = ascent * Math.exp(-refuel.before / c.ve) - c.dry;
      const single = Math.min(dvAscent - refuel.before, dvFull - refuel.after);
      const fill = Math.ceil((c.capacity - atRefuel) / depot.load);
      const profile = (d: number, broken = true): { k: Costed; prop: number; margin: number } => {
        const prop = Math.min(c.capacity, atRefuel + d * depot.load);
        const k = costed(defs, b.id, true, c, ascent, c.dry + prop, broken)!;
        return { k, prop, margin: Math.min(dvAscent - k.before, dvOf(prop) - k.after) };
      };
      // The row states the fewest depot flights whose margin is not MARGINAL, else the fewest that close at all.
      let chosen: ReachRow | null = null;
      let closes: ReachRow | null = null;
      for (let d = 1; d <= fill && chosen === null; d++) {
        const p = profile(d);
        const r: ReachRow = { bodyId: b.id, direct: direct.after, directMargin, before: refuel.before, after: p.k.after, singleRefuelMargin: single, depots: d, propellant: p.prop, deltaVWith: dvOf(p.prop), dropTank: false, margin: p.margin, cost: p.k.before + p.k.after, marginal: false, legs: p.k.legs, evidence: 'MODELLED', arrival: refuel.arrival };
        if (p.margin > 0 && closes === null) closes = r;
        if (p.margin > 0 && !marginalOf(p.margin, r.cost)) chosen = r;
      }
      chosen ??= closes;
      // A whole flight of the row's profile: its margins replace the computed ones (the fewest depot flights it
      // flew whose margin is not MARGINAL, judged on the flight's own cost).
      const fl = FLOWN[b.id];
      if (fl) {
        let pick: ReachRow | null = null;
        for (const d of Object.keys(fl.margins).map(Number).sort((x, y) => x - y)) {
          const p = profile(d);
          const spent = dvOf(p.prop) - fl.margins[d]!;
          const r: ReachRow = { bodyId: b.id, direct: direct.after, directMargin, before: refuel.before, after: spent, singleRefuelMargin: single, depots: d, propellant: p.prop, deltaVWith: dvOf(p.prop), dropTank: false, margin: fl.margins[d]!, cost: refuel.before + spent, marginal: false, legs: p.k.legs, evidence: 'FLOWN', arrival: refuel.arrival, flown: { commit: fl.commit, computedMargin: p.margin } };
          pick ??= r;
          if (!marginalOf(r.margin, r.cost)) {
            pick = r;
            break;
          }
        }
        chosen = pick;
        closes = null;
      }
      if (chosen) {
        if (closes && closes.depots < chosen.depots) chosen.closesWith = { depots: closes.depots, margin: closes.margin };
        const fullMargin = fl?.margins[fill] ?? single;
        if (chosen.depots < fill) chosen.fullTanks = { depots: fill, margin: fullMargin, marginal: marginalOf(fullMargin, refuel.before + refuel.after) };
        if (marginalOf(chosen.margin, chosen.cost) && chosen.legs.some((l) => /plane change/i.test(l.name))) {
          const arc = profile(chosen.depots, false);
          chosen.directArc = { cost: arc.k.before + arc.k.after, margin: arc.margin };
        }
        row = chosen;
      } else {
        // Four full tanks are not enough: depots stay docked as drop tanks, one or two, flown by the operating rule.
        let best: ReachRow | null = null;
        const raise = refuel.legs.slice(0, refuel.legs.findIndex((l) => /departure from the high/i.test(l.name)));
        for (let k = 1; k <= dropPorts && (best === null || marginalOf(best.margin, best.cost)); k++) {
          const s = dropTankSchedule(defs, c, depot, b.id, k, rate);
          const m = s.feasible ? Math.min(dvAscent - refuel.before, s.margin) : -Infinity;
          const next: ReachRow = { bodyId: b.id, direct: direct.after, directMargin, before: refuel.before, after: s.after, singleRefuelMargin: single, depots: fill + k, propellant: c.capacity + k * depot.load, deltaVWith: s.after + s.margin, dropTank: true, dropTanks: k, margin: m, cost: refuel.before + s.after, marginal: false, legs: [...raise, ...s.steps.map((x) => x.leg)], schedule: s, evidence: 'MODELLED', arrival: refuel.arrival };
          if (best && best.margin > 0 && marginalOf(next.margin, next.cost)) break;
          if (best && best.margin > 0) next.closesWith = { depots: best.depots, margin: best.margin };
          best = next;
        }
        row = best!;
        if (marginalOf(row.margin, row.cost) && row.legs.some((l) => /plane change/i.test(l.name))) {
          const arc = dropTankSchedule(defs, c, depot, b.id, row.dropTanks!, rate, false);
          row.directArc = { cost: refuel.before + arc.after, margin: arc.feasible ? Math.min(dvAscent - refuel.before, arc.margin) : -Infinity };
        }
      }
    }
    row.marginal = marginalOf(row.margin, row.cost);
    if (row.evidence !== 'FLOWN' && row.arrival?.taken === 'planned') row.evidence = 'PLANNED';
    if (row.dropTank) row.pending = DOCKED_START_PENDING;
    if (LEAD_DECISIONS[b.id]) row.decision = LEAD_DECISIONS[b.id];
    rows.push(row);
  }
  return { cruiser: c, depot, rows };
}

/** The reach function `analyzeVehicle` takes, on the same legs and losses (one answer for the ladder and the table). */
export function reachCostFor(defs: DefLibrary, c: Cruiser): (bodyId: string, refuelled: boolean) => ReachCost | null {
  const ascent = c.dry + c.afterAscent;
  const full = c.dry + c.capacity;
  return (bodyId, refuelled) => {
    const k = costed(defs, bodyId, refuelled, c, ascent, refuelled ? full : ascent);
    if (!k) return null;
    const flyby = k.after - k.capture;
    return refuelled ? { flyby, orbit: k.after, beforeRefuel: k.before } : { flyby, orbit: k.after };
  };
}

if (process.argv[1]?.endsWith('reachTable.ts')) {
  const defs = await stagedLibrary();
  const t = reachTable(defs);
  const c = t.cruiser;
  const f = (x: number): string => x.toFixed(0);
  console.log(`cruiser: dry ${(c.dry / 1000).toFixed(1)} t, ${(c.capacity / 1000).toFixed(0)} t LH2 full (${f(c.ve * Math.log((c.dry + c.capacity) / c.dry))} m/s), ${(c.afterAscent / 1000).toFixed(1)} t after its ascent; depot ${(t.depot.load / 1000).toFixed(0)} t, dry ${(t.depot.dry / 1000).toFixed(1)} t`);
  for (const r of t.rows) {
    const legs = r.legs.map((l) => `${l.name.split(' ').slice(0, 2).join(' ')} ${f(l.impulsive)}+${f(l.loss)}${l.source[0]!.toUpperCase()}`).join('; ');
    console.log(`${r.bodyId.padEnd(10)} depots ${r.depots}${r.dropTank ? ` (${r.dropTanks} as drop tanks)` : ''} LH2 ${(r.propellant / 1000).toFixed(1)} t ${f(r.deltaVWith)} m/s, cost ${f(r.cost)} (after ${f(r.after)}), margin ${f(r.margin)}${r.marginal ? ' MARGINAL' : ''} ${r.evidence}${r.flown ? ` (${r.flown.commit}; computed ${f(r.flown.computedMargin)})` : ''}${r.arrival ? ` {arrival: model ${f(r.arrival.model)}, planner ${Number.isFinite(r.arrival.planned) ? f(r.arrival.planned) : 'none'}, ${r.arrival.taken} taken; ${r.arrival.declination.toFixed(1)} deg out of the moon's plane; window ${r.arrival.window}, arriving ${new Date(Date.UTC(2000, 0, 1, 12) + r.arrival.arriveUt * 1000).toISOString().slice(0, 10)}}` : ''}${r.pending ? ` [${r.pending}]` : ''}${r.decision ? ` [lead decision ${r.decision.date}: ${r.decision.decision}${r.decision.note ? `; note: ${r.decision.note}` : ''}]` : ''}${r.schedule ? `\n           schedule: ${r.schedule.steps.map((x) => `${x.moved.some((y) => y > 0) || x.dropped ? `coast moves ${x.moved.map((y) => (y / 1000).toFixed(1)).join('+')} t, drops ${x.dropped}; ` : ''}${x.leg.name.split(' ').slice(0, 2).join(' ')} at ${(x.massBefore / 1000).toFixed(1)} t burns ${(x.burnt / 1000).toFixed(1)} of ${(x.ownBefore / 1000).toFixed(1)} t`).join(' | ')}; longest transfer ${r.schedule.transferSeconds.toFixed(0)} s in a ${(r.schedule.arcSeconds / 86400).toFixed(0)}-day arc${r.schedule.feasible ? '' : ` INFEASIBLE: ${r.schedule.reason}`}` : ''}` +
      `${r.fullTanks ? ` | full tanks (${r.fullTanks.depots}): ${f(r.fullTanks.margin)}${r.fullTanks.marginal ? ' MARGINAL' : ''}` : ''}${r.closesWith ? ` | closes with ${r.closesWith.depots}: ${f(r.closesWith.margin)} MARGINAL` : ''}${r.directArc ? ` | direct arc: cost ${f(r.directArc.cost)}, margin ${f(r.directArc.margin)}` : ''}\n           ${legs}`);
  }
}
