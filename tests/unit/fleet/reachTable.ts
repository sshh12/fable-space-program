/**
 * Reach by refuelling (fleet-data scope E): the Albatross against every body of the solar system, on the staged
 * body library (data/staged/bodies over data/defs: the 32 bodies of the activation), with solar-system-sim's
 * `deltaVToOrbit` (src/sim/nav/reach.ts) for the legs and these choices:
 *   - the heliocentric leg: the best window over SEARCH_SPAN (several synodic periods), a broken-plane arc where it
 *     is cheaper (`brokenPlane`); no aerobraking (the cruiser has no heat shield: `entrySpeedLimit` null);
 *   - FINITE-BURN LOSS per leg instead of the function's flat allowance: Robbins' (omega t)^2 / 24 of the leg, with
 *     t the burn time at the cruiser's thrust and mass and omega the angular rate at the burn point (the perigee
 *     of the parking or refuel orbit for burns at the launch body, a near-parabolic periapsis at the target);
 *     the corrections allowance is kept;
 *   - the profile: the cruiser leaves the pad with two of its four tanks full, burns from low orbit to the refuel
 *     orbit (the high elliptical orbit of deltaVToOrbit), takes what it needs from Pelican Heavy depots there (each
 *     brings DEPOT_LOAD), and departs; where four full tanks are not enough, one more depot stays docked at its
 *     H port as a drop tank (fed across the port, then cast off).
 * One answer: the single-refuel margins here are what `analyzeVehicle`'s ladder states when it is given the same
 * reach function (reach.test.ts holds them equal).
 *
 *   npx tsx tests/unit/fleet/reachTable.ts      prints the table
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs, overlayDefSource } from '@/core/defs/loader';
import { DEFAULT_PARKING_ALTITUDE, deltaVToOrbit, launchBodyOf, REFUEL_HIGH_ORBIT_SOI_SHARE, type ReachResult } from '@/sim/nav/reach';
import { planEscape, type BurnEngine } from '@/pilot/generic/transferMath';
import { analyzeVehicle, type ReachCost } from '@/sim/vessel/analyze';

export const G0 = 9.80665;
/** Window search for the heliocentric leg, s: six years, several synodic periods of every pair. */
export const SEARCH_SPAN = 6 * 365.25 * 86400;
/** A margin under this share of the cost is MARGINAL (the losses of a real flight can take it). */
export const MARGINAL_SHARE = 0.05;

/**
 * Rows held MARGINAL whatever their margin, and why (lead decision of 2026-11-30: Mercury stays MARGINAL until the
 * transfer pilot's flight reports its 5 km/s capture, whose loss is only modelled here).
 */
export const HELD_MARGINAL: Readonly<Record<string, string>> = {
  mercury: 'held until the transfer pilot flies its 5 km/s capture (lead decision of 2026-11-30)',
};

/** What a row that closes only with depots docked as drop tanks can claim (lead decision of 2026-11-30). */
export const DOCKED_START_PENDING = 'reach by calculation; flight pending a docked start (request fleet-data-8)';

export async function stagedLibrary(): Promise<DefLibrary> {
  return loadDefs(overlayDefSource(fsDefSource(), fsDefSource('data/staged')));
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

/**
 * The legs of `deltaVToOrbit` with the finite-burn losses of a cruiser that starts the 'after' legs at mass m0After:
 * the departure from the refuel orbit as the pilot plans it, every other leg by the model.
 */
export function costed(defs: DefLibrary, bodyId: string, refuelled: boolean, c: Cruiser, m0Before: number, m0After: number, brokenPlane = true): Costed | null {
  const origin = launchBodyOf(defs);
  const body = defs.bodies[bodyId]!;
  if (refuelled && body.parent === origin) return null;
  const result = legsOf(defs, bodyId, refuelled, brokenPlane);
  let before = 0;
  let after = 0;
  let m = m0Before;
  let pastRefuel = !refuelled;
  let capture = 0;
  const legs: CostedLeg[] = [];
  if (pastRefuel) m = m0After;
  for (const leg of result.legs) {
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
  return { before, after, capture, result, legs };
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
  const result = legsOf(defs, bodyId, true, brokenPlane);
  const from = result.legs.findIndex((l) => /departure from the high/i.test(l.name));
  const burns = result.legs.slice(from).map((l) => ({ name: l.name, impulsive: l.deltaV }));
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
  /** Why the row is MARGINAL whatever its margin (HELD_MARGINAL), or what it can claim (DOCKED_START_PENDING). */
  held?: string;
  pending?: string;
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
      row = { bodyId: b.id, direct: direct.after, directMargin, before: refuel?.before ?? 0, after: refuel?.after ?? direct.after, singleRefuelMargin: directMargin, depots: 0, propellant: c.afterAscent, deltaVWith: dvAscent, dropTank: false, margin: directMargin, cost: direct.after, marginal: false, legs: direct.legs };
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
        const r: ReachRow = { bodyId: b.id, direct: direct.after, directMargin, before: refuel.before, after: p.k.after, singleRefuelMargin: single, depots: d, propellant: p.prop, deltaVWith: dvOf(p.prop), dropTank: false, margin: p.margin, cost: p.k.before + p.k.after, marginal: false, legs: p.k.legs };
        if (p.margin > 0 && closes === null) closes = r;
        if (p.margin > 0 && !marginalOf(p.margin, r.cost)) chosen = r;
      }
      chosen ??= closes;
      if (chosen) {
        if (closes && closes.depots < chosen.depots) chosen.closesWith = { depots: closes.depots, margin: closes.margin };
        if (chosen.depots < fill) chosen.fullTanks = { depots: fill, margin: single, marginal: marginalOf(single, refuel.before + refuel.after) };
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
          const next: ReachRow = { bodyId: b.id, direct: direct.after, directMargin, before: refuel.before, after: s.after, singleRefuelMargin: single, depots: fill + k, propellant: c.capacity + k * depot.load, deltaVWith: s.after + s.margin, dropTank: true, dropTanks: k, margin: m, cost: refuel.before + s.after, marginal: false, legs: [...raise, ...s.steps.map((x) => x.leg)], schedule: s };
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
    row.marginal = marginalOf(row.margin, row.cost) || HELD_MARGINAL[b.id] !== undefined;
    if (HELD_MARGINAL[b.id] !== undefined) row.held = HELD_MARGINAL[b.id];
    if (row.dropTank) row.pending = DOCKED_START_PENDING;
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
    console.log(`${r.bodyId.padEnd(10)} depots ${r.depots}${r.dropTank ? ` (${r.dropTanks} as drop tanks)` : ''} LH2 ${(r.propellant / 1000).toFixed(1)} t ${f(r.deltaVWith)} m/s, cost ${f(r.cost)} (after ${f(r.after)}), margin ${f(r.margin)}${r.marginal ? ' MARGINAL' : ''}${r.held ? ` (${r.held})` : ''}${r.pending ? ` [${r.pending}]` : ''}${r.schedule ? `\n           schedule: ${r.schedule.steps.map((x) => `${x.moved.some((y) => y > 0) || x.dropped ? `coast moves ${x.moved.map((y) => (y / 1000).toFixed(1)).join('+')} t, drops ${x.dropped}; ` : ''}${x.leg.name.split(' ').slice(0, 2).join(' ')} at ${(x.massBefore / 1000).toFixed(1)} t burns ${(x.burnt / 1000).toFixed(1)} of ${(x.ownBefore / 1000).toFixed(1)} t`).join(' | ')}; longest transfer ${r.schedule.transferSeconds.toFixed(0)} s in a ${(r.schedule.arcSeconds / 86400).toFixed(0)}-day arc${r.schedule.feasible ? '' : ` INFEASIBLE: ${r.schedule.reason}`}` : ''}` +
      `${r.fullTanks ? ` | full tanks (${r.fullTanks.depots}): ${f(r.fullTanks.margin)}${r.fullTanks.marginal ? ' MARGINAL' : ''}` : ''}${r.closesWith ? ` | closes with ${r.closesWith.depots}: ${f(r.closesWith.margin)} MARGINAL` : ''}${r.directArc ? ` | direct arc: cost ${f(r.directArc.cost)}, margin ${f(r.directArc.margin)}` : ''}\n           ${legs}`);
  }
}
