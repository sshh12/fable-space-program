/**
 * The generic interplanetary transfer pilot (ARCHITECTURE 8.4, 31.4; used by the acceptance flights and by
 * bots). From a parking orbit about the origin it plans with maneuver nodes as a player does in the map view
 * and flies every burn through the FlightSession (PlayerCommands and ControlInputs only):
 *
 *   1. window: a porkchop of Lambert arcs between the origin's and the planet's osculating orbits from the
 *      snapshot (departure burn from the parking orbit plus capture at the planet); rails warp until it;
 *   2. departure: a node at the periapsis of the departure hyperbola whose asymptote is the arc's excess
 *      velocity (on the parking orbit, the point of the smaller burn), refined by a compass search over its
 *      time and its three delta-v components on the predicted patches (an encounter with the planet at the
 *      aim periapsis; failing an encounter, the closest approach);
 *   3. corrections: after leaving the origin's sphere, and again late in the cruise, one node each that refines
 *      the arrival (for a moon of the planet: the encounter with the moon, its closest approach taken from the
 *      planet patch and the moon's orbit as the map shows them);
 *   4. at the planet: for a moon of the planet, a correction that makes the moon's periapsis; at the target, an
 *      approach correction when the periapsis is off;
 *   5. capture: a retrograde node at the periapsis about the target into a bound ellipse (apoapsis a share of the
 *      target's sphere of influence).
 * The pilot reads the snapshot and the definitions only; a short burn is flown by PilotCore (SAS maneuver hold,
 * throttle to the remaining delta-v, staging on flame-out).
 *
 * A LONG departure (a burn that sweeps more than KICK_ARC of true anomaly, or any departure from an eccentric
 * orbit such as a high refuel orbit) is not flown on a node: a node holds one inertial direction, which over a
 * long arc points below the horizon before the node and wastes thrust after it. It is flown under the SAS
 * `prograde` hold with the throttle, as a player flies it, and planned as the FINITE burn it is (transferMath's
 * integrateHoldBurn, planEscape, aimEscape: the burn integrated with the steering law flown and the engines'
 * spool lag): bound perigee kicks first, each cut when the energy its tail-off will leave reaches the kick's; at
 * the apoapsis of the last bound orbit a plane trim under the `normal` or `antinormal` hold, cut when the orbit
 * plane holds the wanted asymptote (a prograde burn cannot leave its plane, and the plane is cheapest to turn
 * there); then the escape about the perigee, its ignition time solved so that the coasting hyperbola's asymptote
 * is the one the transfer wants through the origin's sphere, cut on the energy. No plan is made while the engines
 * still spool down: near escape a metre per second moves the next perigee by hours.
 */
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { BodySnapshot, Patch, SimSnapshot } from '@/core/contracts/sim';
import { conicFromState, conicRadiusCrossing, timeSincePeriapsis, type ConicElements } from '@/core/math/conic';
import { DEG } from '@/core/math/scalar';
import { v3, type Vec3 } from '@/core/math/vec3';
import { PilotCore, type PilotLogEntry } from '../core';
import { compassSearch, minNormNewton, type Budget, type NodeVars, type Plan } from '../planner';
import {
  aimDeparture,
  aimEscape,
  asymptoteOf,
  bestWindow,
  bodyStateAt,
  captureDeltaV,
  captureDeltaVFromExcess,
  closestToMoon,
  ejectionBurn,
  ejectionDeltaV,
  ejectionPoint,
  CIRCULAR_ECCENTRICITY,
  integrateHoldBurn,
  meanOrbit,
  orbitalEnergy,
  planCaptureBurn,
  stateOnConic,
  synodic,
  timeToDirection,
  velocityAfterTail,
  windowArc,
  type BurnEngine,
  type CapturePlan,
  type FiniteBurn,
  type HoldDirection,
  type WindowArc,
  type WindowSearch,
} from './transferMath';

export interface TransferPilotOptions {
  /** The body to reach a bound orbit about: a body about the origin's parent, or a moon of one. */
  targetId: string;
  /** Wanted periapsis altitude about the target, m (default: TransferPilot.defaultPeriapsisAltitude). */
  periapsisAltitude?: number;
  /** Apoapsis of the capture ellipse as a share of the target's sphere of influence (default 0.3). */
  captureApoapsisShare?: number;
  /** Delay after the departure burn before the first correction, s (default 5 days). */
  correctionDelay?: number;
  /** Departures searched for the window, from the start on, s (default WINDOW_SPAN_SYNODIC_SHARE of the synodic period). */
  windowSpan?: number;
  onLog?: (e: PilotLogEntry) => void;
}

/** A burn centred on a perigee may span this much true anomaly (rad, +/- 20 deg); a longer departure is split into perigee kicks. */
export const KICK_ARC = 0.7;
/** The bound kicks keep the apoapsis below this share of the origin's sphere; at most MAX_KICKS, none smaller than MIN_KICK (m/s). */
export const KICK_APOAPSIS_SOI_SHARE = 0.5;
export const MAX_KICKS = 6;
export const MIN_KICK = 200;
/** No planned path about the origin may go below its atmosphere's top plus this share of it. */
export const KICK_FLOOR_MARGIN = 0.1;
/** The departure is planned at most this long before its burn (one parking orbit and half an hour when shorter), s. */
export const MAX_DEPARTURE_LEAD = 7200;
/** The bound kicks also keep the apoapsis below this share of the nearest any moon of the origin's sphere comes to the origin. */
export const KICK_MOON_CLEARANCE = 0.9;
/** A burn flown under an SAS hold takes the hold this long before its ignition (the slew of a heavy ship), s. */
export const HOLD_ALIGN_LEAD = 420;
/** An ignition waits for the nose within this angle of the hold (rad), at most HOLD_ALIGN_PATIENCE seconds. */
export const HOLD_ALIGN_TOLERANCE = 5 * DEG;
export const HOLD_ALIGN_PATIENCE = 60;
/** From an eccentric orbit the departure is planned this share of its period before the window (an apoapsis for the plane trim lies before the perigee). */
export const ECCENTRIC_DEPARTURE_LEAD_PERIODS = 1.25;
/** The wanted asymptote may lie this far out of the orbit plane without a plane trim, rad (0.02 deg: 3 m/s of a later correction at 9 km/s). */
export const PLANE_TRIM_TOLERANCE = 3.5e-4;
/** The planned escape must bring its asymptote within this angle of the wanted one in the orbit plane, rad (else the apse line is too far off and the plan is refused). */
export const ESCAPE_IN_PLANE_LIMIT = 1e-3;
/** Standard gravity of the rocket equation, m/s^2. */
const G0_STD = 9.80665;

/** Share of the synodic period searched for the window by default (one window, not the next one). */
export const WINDOW_SPAN_SYNODIC_SHARE = 0.8;
/** The late correction is planned this long before the planet's sphere is entered: the larger of the two, s. */
export const LATE_CORRECTION_LEAD = 10 * 86400;
export const LATE_CORRECTION_CRUISE_SHARE = 0.1;
/** A capture flown under the retrograde hold stays this far above the highest ground of a body without air, m (with air: above its top plus KICK_FLOOR_MARGIN of it). */
export const CAPTURE_GROUND_MARGIN = 10e3;
/** The approach periapsis is raised at most this many times for a capture burn that would come below that floor. */
export const CAPTURE_RAISES = 3;
/** The wider ellipses a held capture falls back to when the ship holds too little for the wanted one (apoapsis as shares of the sphere). */
export const CAPTURE_WIDER_SHARES: readonly number[] = [0.6, 0.9];
/** A capture short of delta-v is flown with what the ship holds less this reserve (m/s), when that exceeds the burn to the parabola by this share. */
export const CAPTURE_RESERVE = 5;
export const CAPTURE_BOUND_MARGIN = 0.02;
/** A periapsis about the target within this share of the wanted altitude (or 20 km) needs no approach correction. */
export const APPROACH_TOLERANCE_SHARE = 0.1;
/** For a moon target the planet flyby's periapsis is aimed at this share of the moon's orbit radius (tangent to it: the least speed relative to the moon). */
export const MOON_FLYBY_SHARE = 1;

/** The late corrections toward a moon: inside this many moon-orbit radii of the planet, at most this many, each while the moon's sphere is at least this far ahead (s). */
export const MOON_LATE_CORRECTION_RADII = 3;
export const MOON_LATE_CORRECTIONS = 3;
export const MOON_LATE_CORRECTION_MIN_LEAD = 2 * 3600;
/** A correction toward a moon first brings the closest approach to this share of the moon's sphere (then it sets the periapsis). */
export const MOON_AIM_SOI_SHARE = 0.3;

/**
 * The scales of the arrival costs (km): an encounter costs its periapsis error (less than the sphere's radius, under
 * 1e8 km for every body); a plan that meets the planet but not the target moon MOON_MISS + the miss; a plan that
 * misses NO_ENCOUNTER + the closest approach; nothing measurable NOTHING_FOUND. So a miss never beats an encounter.
 */
export const MOON_MISS = 1e8;
/** A moon whose sphere a tangent flyby crosses in less than this (s) is reached by a rendezvous after a capture at the planet. */
export const TINY_MOON_CROSSING = 3600;
/** The rendezvous meets the moon this many of its spheres away, matches its velocity there, then closes in. */
export const RENDEZVOUS_STANDOFF_SOI_SHARE = 2;
/** Closing burns flown at most before the rendezvous gives up (each trims what the last left), and the largest one, m/s. */
export const RENDEZVOUS_CLOSINGS = 4;
export const RENDEZVOUS_CLOSING_MAX = 60;
/** The velocity match is flown only within this many standoffs of the moon; otherwise the phasing is flown again (at most RENDEZVOUS_PHASINGS more times). */
export const RENDEZVOUS_MATCH_STANDOFFS = 10;
export const RENDEZVOUS_PHASINGS = 2;
/** Where in the band between a tiny moon's highest ground and its sphere the orbit is aimed (the thrusters' 0.1 m/s leaves about a kilometre of apoapsis above it). */
export const TINY_ORBIT_BAND_SHARE = 0.35;
/** Trims at most toward the circular orbit about a tiny moon (each takes what the thrusters left of the last). */
export const TINY_ORBIT_TRIMS = 8;
/** The last trim of the meeting is planned this share of the phasing orbit's period before the meeting periapsis. */
export const RENDEZVOUS_FINAL_TRIM_SHARE = 0.25;
/** The phasing orbit's period is at least this share of the moon's (its apoapsis then clears the moon's orbit). */
export const RENDEZVOUS_MIN_PERIOD_SHARE = 1.15;
/** The phasing and its trim are planned this long after the apsis, s. */
export const RENDEZVOUS_APSIS_OFFSET = 60;
export const NO_ENCOUNTER = 1e9;
export const NOTHING_FOUND = 1e12;

/** Cost of a patch list for an arrival at `bodyId` with periapsis radius `rp`: km of periapsis error, or the closest approach plus a penalty. */
function arrivalCost(patches: readonly Patch[], bodyId: string, parentId: string, rp: number, radius: number): number {
  const at = costAtBody(patches, bodyId, rp, radius);
  if (at !== null) return at;
  let best = Infinity;
  for (const p of patches) {
    if (p.bodyId !== parentId) continue;
    for (const m of p.markers) if (m.kind === 'closestApproach' && m.value !== undefined) best = Math.min(best, m.value);
  }
  return Number.isFinite(best) ? NO_ENCOUNTER + best / 1000 : NOTHING_FOUND;
}

/**
 * Periapsis radius of the first patch about `bodyId`: its conic's (the vacuum periapsis, also when the patch ends
 * at an atmosphere entry, an impact or a moon's sphere before reaching it), or null without such a patch.
 */
function periapsisAbout(patches: readonly Patch[], bodyId: string): number | null {
  for (const p of patches) if (p.bodyId === bodyId) return p.conic.p / (1 + p.conic.e);
  return null;
}

/** km of periapsis error about `bodyId` (the conic's periapsis against `rp`), or null without a patch about it. */
function costAtBody(patches: readonly Patch[], bodyId: string, rp: number, _radius: number): number | null {
  const r = periapsisAbout(patches, bodyId);
  return r === null ? null : Math.abs(r - rp) / 1000;
}

/** Signed periapsis error about `bodyId`, km (below `rp` negative; below the surface it stays continuous), or null without a patch about it. */
function signedPeriapsisError(patches: readonly Patch[], bodyId: string, rp: number, _radius: number): number | null {
  const r = periapsisAbout(patches, bodyId);
  return r === null ? null : (r - rp) / 1000;
}

/** A burn flown under an SAS hold with the throttle: when it ignites, when it is cut, what follows. */
interface HeldBurn {
  label: string;
  hold: HoldDirection;
  ignitionUt: number;
  /** Thrust fraction asked of the engines (their minimum when below it). */
  lever: number;
  /** The cut-off: judged at every tick on the position and the velocity a cut NOW would leave after the engines' tail. */
  stop: (r: Vec3, vAfterTail: Vec3) => boolean;
  /** The burn is given up (a failure) when no cut-off has come this long after the ignition, s. */
  maxDuration: number;
  /** Delta-v the plan expects, m/s (for the log). */
  planned: number;
  then: () => void;
  stage: 'coast' | 'align' | 'burn' | 'tail';
  ignitedUt: number;
  deltaVBefore: number;
}

/** A capture flown as a finite burn under the retrograde hold, as planned and as flown (times UT s, speeds m/s, lengths m). */
export interface CaptureRecord {
  bodyId: string;
  /** The approach hyperbola's periapsis passage and altitude at the plan; the planned ignition and throttle cut. */
  periapsisUt: number;
  approachAltitude: number;
  ignitionUt: number;
  cutoffUt: number;
  /** Delta-v of the planned burn, and of the retrograde impulse at the approach periapsis into an orbit of the same energy. */
  plannedDeltaV: number;
  impulsive: number;
  /** Lowest altitude of the planned thrust arc and of the orbit it leaves, above the equatorial radius; the floor it is held to. */
  lowestAltitude: number;
  floorAltitude: number;
  /** Apoapsis of the wanted ellipse as a share of the body's sphere (wider than asked when the ship held too little). */
  apoapsisShare: number;
  /** Delta-v spent as flown (NaN before the burn). */
  flownDeltaV: number;
}

/** The escape as planned and as flown (times UT s, speeds m/s, angles rad). */
export interface EscapeRecord {
  /** The perigee passage the burn is centred about, the planned ignition and throttle cut. */
  centreUt: number;
  ignitionUt: number;
  cutoffUt: number;
  /** The excess velocity the transfer wants through the sphere, and what the plan's coasting hyperbola has. */
  wanted: Vec3;
  planned: Vec3;
  /** Delta-v of the planned burn, and of the tangential impulse at the perigee to the same excess speed. */
  plannedDeltaV: number;
  impulsive: number;
  /** Angle of the wanted asymptote out of the orbit plane at the plan. */
  outOfPlane: number;
  /** Lowest altitude of the planned thrust arc above the origin's equatorial radius, m. */
  lowestAltitude: number;
  /** As flown (NaN before the burn): ignition, the delta-v spent, the excess velocity of the coasting hyperbola, its angle to the wanted one. */
  flownIgnitionUt: number;
  flownDeltaV: number;
  flown: Vec3 | null;
  flownAngle: number;
}

export class TransferPilot extends PilotCore {
  readonly targetId: string;
  /** The target's planet (the target itself when it orbits the origin's parent). */
  readonly planetId: string;
  private originId = '';
  private starId = '';
  private readonly opts: TransferPilotOptions;
  private arc: WindowArc | null = null;
  private departedUt = NaN;
  private corrections = 0;
  private moonCorrected = false;
  private moonLateCorrections = 0;
  /** Perigee kicks flown before the departure, and how much earlier than the window they start (s). */
  private kicksFlown = 0;
  private kickLead = 0;
  /** Plane trims flown before the escape; the burn being flown under an SAS hold (null: none). */
  private trims = 0;
  private held: HeldBurn | null = null;
  private escapeRecord: EscapeRecord | null = null;
  private captureRecord: CaptureRecord | null = null;
  /** The approach periapsis radius a held capture asked for (null: the default aim), and how often it was raised. */
  private captureAim: number | null = null;
  private captureRaises = 0;
  /** The capture at the target when it was flown as a finite burn under the retrograde hold (null: a node burn, or before it). */
  get capture(): Readonly<CaptureRecord> | null {
    return this.captureRecord;
  }
  /** The escape flown as a finite burn (null when the departure was a node burn, or before it). */
  get escape(): Readonly<EscapeRecord> | null {
    return this.escapeRecord;
  }
  /** The rendezvous step for a tiny moon (rendezvousTick), and whether the target is one (decided in the planet's sphere). */
  private rv = 0;
  private closings = 0;
  private phasings = 0;
  private finalTrimmed = false;
  private circularizations = 0;
  private tiny: boolean | null = null;
  private approachCorrected = false;
  /** Delta-v of every burn flown, m/s (planned), by label. */
  get flown(): Readonly<Record<string, number>> {
    return this.dvFlown;
  }
  /** The window the pilot chose (the Lambert arc between the osculating orbits), null before the start. */
  get chosenWindow(): Readonly<WindowArc> | null {
    return this.arc;
  }

  constructor(defs: DefLibrary, scenario: ScenarioDef, opts: TransferPilotOptions) {
    super(defs, scenario);
    this.opts = opts;
    this.targetId = opts.targetId;
    const t = defs.bodies[opts.targetId];
    if (!t || t.parent === null) throw new Error(`transfer pilot: unknown or root target "${opts.targetId}"`);
    const parent = defs.bodies[t.parent]!;
    // a moon's planet is its parent when that parent is not the star
    this.planetId = parent.emission !== null || parent.parent === null ? opts.targetId : t.parent;
    if (opts.onLog) this.onLog = opts.onLog;
  }

  /** Periapsis altitude the pilot aims for about a body: 20 % above its atmosphere top, else 5 % of its radius (at least 20 km, at most 300 km). */
  static defaultPeriapsisAltitude(defs: DefLibrary, bodyId: string): number {
    const b = defs.bodies[bodyId]!;
    if (b.surface === 'none') return 0.2 * b.radius;
    const top = b.atmosphere ? 1.2 * b.atmosphere.simTop : 0;
    return Math.max(top, Math.min(300e3, Math.max(20e3, 0.05 * b.radius)));
  }

  private equatorialRadius(bodyId: string): number {
    const b = this.defs.bodies[bodyId]!;
    return b.shape ? b.shape.equatorialRadius : b.radius;
  }

  private periapsisRadius(bodyId: string): number {
    if (bodyId === this.targetId && this.tiny === true) return this.tinyOrbitRadius();
    if (bodyId === this.targetId && this.captureAim !== null) return this.captureAim;
    const alt = bodyId === this.targetId && this.opts.periapsisAltitude !== undefined ? this.opts.periapsisAltitude : TransferPilot.defaultPeriapsisAltitude(this.defs, bodyId);
    return this.equatorialRadius(bodyId) + alt;
  }

  /** Periapsis radius aimed at about the planet: the target's periapsis, or for a moon a flyby that crosses the moon's orbit. */
  private planetAimRadius(): number {
    if (this.planetId === this.targetId) return this.periapsisRadius(this.planetId);
    const moon = this.bodySnap(this.targetId);
    const a = meanOrbit(moon, this.bodySnap(this.planetId), this.defs.bodies[this.planetId]!.mu).a;
    return Math.max(this.periapsisRadius(this.planetId), MOON_FLYBY_SHARE * a);
  }

  protected start(): void {
    const here = this.v.bodyId;
    if (here === this.planetId || here === this.targetId) {
      // taking over on the way in: a start on the arrival hyperbola, or a flight resumed in the planet's sphere
      this.starId = this.defs.bodies[this.planetId]!.parent ?? '';
      this.departedUt = this.s.simUt;
      this.corrections = 2;
      this.cmd.setTarget({ kind: 'body', id: here });
      this.go('cruise', Infinity, `taking over in the sphere of ${here}`);
      return;
    }
    this.originId = here;
    const origin = this.defs.bodies[this.originId]!;
    this.starId = origin.parent ?? '';
    if (!this.starId || this.defs.bodies[this.planetId]!.parent !== this.starId) {
      this.fail(`the target's planet ${this.planetId} does not orbit the origin's parent ${this.starId}`);
      return;
    }
    this.cmd.setTarget({ kind: 'body', id: this.planetId });
    const arc = bestWindow(this.windowSearch(this.s.simUt + this.departureLead() + 3600));
    if (!arc) {
      this.fail(`no window to ${this.planetId} in the searched span that a periapsis burn on this parking orbit reaches`);
      return;
    }
    this.arc = arc;
    const sched = this.kickSchedule(this.departureCost(arc.vInfDepart) ?? 0);
    this.kickLead = sched.duration;
    if (sched.kicks.length > 0) this.note(`the departure is long against the orbit: ${sched.kicks.length} perigee kicks first (${sched.kicks.map((k) => k.toFixed(0)).join(', ')} m/s), from ${(sched.duration / 86400).toFixed(1)} d before the window`);
    this.go(
      'window',
      Infinity,
      `window in ${((arc.departUt - this.s.simUt) / 86400).toFixed(2)} d: transfer ${(arc.tof / 86400).toFixed(1)} d, excess ${v3.len(arc.vInfDepart).toFixed(0)} m/s out and ${v3.len(arc.vInfArrive).toFixed(0)} m/s in, departure and capture ${arc.cost.toFixed(0)} m/s`,
    );
  }

  /** Time before the departure node at which the plan is made: one parking orbit and half an hour. */
  private departureLead(): number {
    return Math.min((this.rd.period ?? 5400) + 1800, MAX_DEPARTURE_LEAD);
  }

  /**
   * Burn time of `dv` on the engines armed now, s (rocket equation at the present mass; Infinity without thrust).
   */
  private burnTime(dv: number): number {
    const eng = this.armedEngines();
    if (!eng || !(this.rd.mass > 0)) return Infinity;
    const mdot = eng.thrust / (eng.isp * G0_STD);
    return (this.rd.mass * (1 - Math.exp(-dv / (eng.isp * G0_STD)))) / mdot;
  }

  /** The delta-v the armed engines give in `t` seconds from the present mass, m/s. */
  private deltaVIn(t: number): number {
    const eng = this.armedEngines();
    if (!eng || !(this.rd.mass > 0)) return 0;
    const mdot = eng.thrust / (eng.isp * G0_STD);
    return eng.isp * G0_STD * Math.log(this.rd.mass / Math.max(1e-9, this.rd.mass - mdot * t));
  }

  /**
   * The longest burn centred on the perigee of the orbit the craft is on: the time to sweep KICK_ARC of true
   * anomaly at the perigee speed (r_p / v_p), s. A departure longer than that is split into perigee kicks.
   */
  private kickLimit(): number {
    const mu = this.defs.bodies[this.v.bodyId]!.mu;
    const c = conicFromState(mu, this.v.r, this.v.v, this.s.simUt);
    const rp = c.p / (1 + c.e);
    return (KICK_ARC * rp) / Math.sqrt(mu * (2 / rp - 1 / c.a));
  }

  /**
   * The schedule of bound perigee kicks for a departure of `dv` from the orbit the craft is on: kicks of what the
   * engines give in kickLimit() each (the mass falling between them), while the orbit stays below
   * KICK_APOAPSIS_SOI_SHARE of the origin's sphere and what is left would still overrun the limit; their count, the
   * delta-v of each, and the time they take (the periods of the orbits between them), s.
   */
  private kickSchedule(dv: number): { kicks: number[]; duration: number } {
    const mu = this.defs.bodies[this.v.bodyId]!.mu;
    const eng = this.armedEngines();
    const soi = this.body().soiRadius;
    if (!eng || soi === null) return { kicks: [], duration: 0 };
    const c = conicFromState(mu, this.v.r, this.v.v, this.s.simUt);
    const rp = c.p / (1 + c.e);
    // the apoapsis stays inside the origin's sphere and clear of every moon's sphere (a kick orbit must come back)
    let raMax = KICK_APOAPSIS_SOI_SHARE * soi;
    for (const b of this.s.bodies) {
      if (this.defs.bodies[b.id]?.parent !== this.v.bodyId || !b.orbit || b.soiRadius === null) continue;
      raMax = Math.min(raMax, KICK_MOON_CLEARANCE * (b.orbit.p / (1 + b.orbit.e) - b.soiRadius));
    }
    const vMax = Math.sqrt(mu * (2 / rp - 2 / (rp + Math.max(raMax, rp))));
    let v = Math.sqrt(mu * (2 / rp - 1 / c.a));
    let m = this.rd.mass;
    const ve = eng.isp * G0_STD;
    const mdot = eng.thrust / ve;
    const kicks: number[] = [];
    let duration = 0;
    let left = dv;
    for (let i = 0; i < MAX_KICKS; i++) {
      const limit = (KICK_ARC * rp) / v;
      if ((m * (1 - Math.exp(-left / ve))) / mdot <= limit) break;
      const k = Math.min(ve * Math.log(m / Math.max(1e-9, m - mdot * limit)), vMax - v);
      if (k < MIN_KICK) break;
      kicks.push(k);
      m *= Math.exp(-k / ve);
      v += k;
      left -= k;
      const a = 1 / (2 / rp - (v * v) / mu);
      duration += 2 * Math.PI * Math.sqrt((a * a * a) / mu);
    }
    return { kicks, duration };
  }


  /** The porkchop of the window, from `fromUt`: departure from the parking orbit plus the arrival at the planet. */
  private windowSearch(fromUt: number): WindowSearch {
    const O = this.bodySnap(this.originId);
    const P = this.bodySnap(this.planetId);
    const S = this.bodySnap(this.starId);
    const muS = this.defs.bodies[this.starId]!.mu;
    const muO = this.defs.bodies[this.originId]!.mu;
    const muP = this.defs.bodies[this.planetId]!.mu;
    const span = this.opts.windowSpan ?? WINDOW_SPAN_SYNODIC_SHARE * synodic(muS, meanOrbit(O, S, muS).a, meanOrbit(P, S, muS).a);
    const rp = this.planetAimRadius();
    let arriveCost: (vinf: number) => number;
    if (this.planetId === this.targetId) {
      const ra = this.captureApoapsis(this.planetId, rp);
      arriveCost = (vinf) => captureDeltaVFromExcess(muP, vinf, rp, ra);
    } else {
      // the speed relative to the moon where the flyby crosses its orbit (what its capture has to take out)
      arriveCost = (vinf) => Math.sqrt(vinf * vinf + (2 * muP) / rp) - Math.sqrt(muP / rp);
    }
    // the departure from THIS parking orbit (its plane, and on an eccentric orbit its apse line, are fixed in space):
    // the periapsis burn toward the asymptote
    const r = this.v.r;
    const vel = this.v.v;
    const departCost = (vinf: Vec3): number => ejectionBurn(muO, r, vel, vinf, 0)?.deltaV ?? Infinity;
    return { origin: O, planet: P, parent: S, muParent: muS, departCost, arriveCost, fromUt, toUt: fromUt + span };
  }

  /** Apoapsis radius of the capture ellipse about a body with periapsis rp. */
  private captureApoapsis(bodyId: string, rp: number): number {
    const b = this.defs.bodies[bodyId]!;
    const soi = this.bodySnap(bodyId).soiRadius ?? 10 * b.radius;
    return Math.max(rp * 1.01, (this.opts.captureApoapsisShare ?? 0.3) * soi);
  }

  protected tick(): void {
    const s = this.s;
    if (this.held) {
      this.flyHeld();
      return;
    }
    // No plan on a state still under thrust: PilotCore ends a manoeuvre while slow engines spool down (tens of
    // metres per second still to come), and near escape that moves the next perigee by hours.
    if (this.enginesThrust() > 0) {
      this.setWarp(0);
      return;
    }
    switch (this.phase) {
      case 'window': {
        // from an eccentric orbit the plan is made a revolution ahead (the plane trim at its apoapsis comes first);
        // after a kick or a trim it is made at once
        const eccentric = this.rd.eccentricity >= CIRCULAR_ECCENTRICITY && this.rd.period !== null;
        const lead = eccentric ? ECCENTRIC_DEPARTURE_LEAD_PERIODS * this.rd.period! : this.departureLead();
        const left = this.arc!.departUt - this.kickLead - lead - s.simUt;
        if (this.kicksFlown === 0 && this.trims === 0 && left > 60) {
          this.warpFor(left);
          return;
        }
        this.setWarp(0);
        this.planDeparture();
        return;
      }
      case 'cruise': {
        if (this.v.bodyId === this.originId) {
          this.warpFor(Math.max(60, (this.soiChangeUt(s.patches.current) ?? s.simUt + 86400) - s.simUt));
          return;
        }
        if (this.v.bodyId === this.starId) {
          const next = this.soiChangeUt(s.patches.current);
          if (this.corrections === 0 && s.simUt - this.departedUt > (this.opts.correctionDelay ?? 5 * 86400)) {
            this.corrections = 1;
            this.planHeliocentricCorrection('correction');
            return;
          }
          const lateLead = next !== null ? Math.max(LATE_CORRECTION_LEAD, LATE_CORRECTION_CRUISE_SHARE * (next - this.departedUt)) : 0;
          if (this.corrections === 1 && next !== null && next - s.simUt < lateLead) {
            this.corrections = 2;
            this.planHeliocentricCorrection('late-correction');
            return;
          }
          const until = next === null ? s.simUt + 30 * 86400 : this.corrections === 1 ? next - lateLead : next;
          this.warpFor(Math.max(60, until - s.simUt) - 120);
          return;
        }
        if (this.v.bodyId === this.planetId && this.planetId !== this.targetId && this.isTinyMoon()) {
          this.rendezvousTick();
          return;
        }
        if (this.v.bodyId === this.planetId && this.planetId !== this.targetId) {
          const cost = (p: readonly Patch[]): number => arrivalCost(p, this.targetId, this.planetId, this.periapsisRadius(this.targetId), this.equatorialRadius(this.targetId));
          if (!this.moonCorrected) {
            // early, at the sphere's edge: the moon on its osculating orbit (the predictor's first closest approach of a long patch is not the pass)
            this.moonCorrected = true;
            this.cmd.setTarget({ kind: 'body', id: this.targetId });
            this.planCorrection('moon-correction', this.targetId, cost, this.flybyStages(), Infinity);
            return;
          }
          const aM = meanOrbit(this.bodySnap(this.targetId), this.body(), this.defs.bodies[this.planetId]!.mu).a;
          const near = v3.len(this.v.r) < MOON_LATE_CORRECTION_RADII * aM;
          const entry = this.soiChangeUt(s.patches.current);
          if (near && this.moonLateCorrections < MOON_LATE_CORRECTIONS && (entry === null || entry - s.simUt > MOON_LATE_CORRECTION_MIN_LEAD)) {
            // late, inside MOON_LATE_CORRECTION_RADII moon orbits: the predictor's closest approach is the pass itself;
            // again (up to MOON_LATE_CORRECTIONS) while a burn left the periapsis off and the moon's sphere is far enough
            const err = signedPeriapsisError(s.patches.current, this.targetId, this.periapsisRadius(this.targetId), this.equatorialRadius(this.targetId));
            if (err === null || Math.abs(err) * 1000 > Math.max(20e3, APPROACH_TOLERANCE_SHARE * (this.periapsisRadius(this.targetId) - this.equatorialRadius(this.targetId)))) {
              this.moonLateCorrections++;
              this.planCorrection(`moon-late-correction-${this.moonLateCorrections}`, this.targetId, cost, this.moonStages(true));
              return;
            }
            this.moonLateCorrections = MOON_LATE_CORRECTIONS;
          }
          const next = this.soiChangeUt(s.patches.current);
          const inbound = this.moonLateCorrections > 0 ? null : this.radiusTime(s.patches.current, MOON_LATE_CORRECTION_RADII * aM);
          if (next !== null || inbound !== null) this.warpFor(Math.min(next ?? Infinity, inbound ?? Infinity) - s.simUt - 60);
          else this.fail(`no encounter with ${this.targetId} after the correction`);
          return;
        }
        if (this.v.bodyId === this.targetId && this.tiny === true) {
          // the closing burn set the periapsis between the ground and the sphere: a circular orbit there
          this.planCapture();
          return;
        }
        if (this.v.bodyId === this.targetId) {
          const rp = this.periapsisRadius(this.targetId);
          const R = this.equatorialRadius(this.targetId);
          const err = costAtBody(s.patches.current, this.targetId, rp, R) ?? Infinity;
          if (!this.approachCorrected && err * 1000 > Math.max(20e3, APPROACH_TOLERANCE_SHARE * (rp - R))) {
            this.approachCorrected = true;
            // best effort: a capture at a periapsis that is off still binds the craft
            this.planCorrection('approach-correction', this.targetId, (p) => arrivalCost(p, this.targetId, '', rp, R), undefined, Infinity);
            return;
          }
          this.planCapture();
          return;
        }
        this.fail(`in the sphere of ${this.v.bodyId}, not on the way to ${this.targetId}`);
        return;
      }
      case 'orbit': {
        if (this.v.bodyId === this.targetId && this.tiny === true && this.circularizations < TINY_ORBIT_TRIMS) {
          // a tiny moon: the orbit must stay between its ground and its sphere; trims toward the circle at the orbit radius
          this.circularizations++;
          const rw = this.tinyOrbitRadius();
          const top = this.defs.bodies[this.targetId]!.radius + (this.defs.bodies[this.targetId]!.terrain?.maxElevation ?? 0);
          const soi = this.moonOrbit().soi;
          const c = s.patches.current[0]!.conic;
          const rp = c.p / (1 + c.e);
          const ra = c.e < 1 ? c.p / (1 - c.e) : Infinity;
          if (rp < top || ra > soi) {
            // above the ground: at the periapsis, the apoapsis down to it (a circle there); below it: both to the orbit radius
            const peri = s.patches.current[0]!.markers.find((m) => m.kind === 'periapsis');
            const atPeri = rp >= top && peri !== undefined && peri.ut > s.simUt + 60;
            const circle = (snap: SimSnapshot): number[] | null => {
              const p = snap.patches.planned.find((q) => q.bodyId === this.targetId && q.afterNodeId !== undefined);
              if (!p || !(p.conic.e < 1)) return null;
              const pr = p.conic.p / (1 + p.conic.e);
              const pa = p.conic.p / (1 - p.conic.e);
              return atPeri ? [(pa - rp) / 1000] : [(pr - rw) / 1000, (pa - rw) / 1000];
            };
            this.note(`about ${this.targetId}: periapsis ${(rp / 1000).toFixed(2)} km, apoapsis ${(ra / 1000).toFixed(2)} km from its centre (ground to ${(top / 1000).toFixed(2)}, sphere ${(soi / 1000).toFixed(2)}): trim to ${(rw / 1000).toFixed(2)} km`);
            this.runCorrection(`circularize-${this.circularizations}`, (snap) => Math.hypot(...(circle(snap) ?? [NOTHING_FOUND])), [circle], Infinity, '', { ut: atPeri ? peri!.ut : s.simUt + 120, tolerance: 0.1, probe: 0.02, then: () => this.go('orbit') });
            return;
          }
        }
        if (this.v.bodyId === this.targetId && this.rd.eccentricity < 1) {
          this.note(`bound about ${this.targetId}: e ${this.rd.eccentricity.toFixed(4)}, periapsis ${(this.rd.periapsisAltitude / 1000).toFixed(2)} km, apoapsis ${(this.rd.apoapsisAltitude / 1000).toFixed(2)} km`);
          this.done = true;
        } else this.fail(`not bound about ${this.targetId} after the capture (body ${this.v.bodyId}, e ${this.rd.eccentricity.toFixed(4)})`);
        return;
      }
    }
  }

  /** The time the first patch next comes in to radius `r` about its body (null when it does not, or is inside). */
  private radiusTime(patches: readonly Patch[], r: number): number | null {
    const p = patches[0];
    if (!p || v3.len(this.v.r) <= r) return null;
    const nu = conicRadiusCrossing(p.conic, r);
    if (nu === null) return null;
    const t = p.conic.tPeriapsis + timeSincePeriapsis(p.conic, -nu);
    return Number.isFinite(t) && t > this.s.simUt ? t : null;
  }

  /** The snapshot of the body the vessel is about. */
  private body(): BodySnapshot {
    return this.bodySnap(this.v.bodyId);
  }

  /** Time of the first SOI change on a patch list (null when none). */
  private soiChangeUt(patches: readonly Patch[]): number | null {
    for (const p of patches) if (p.endReason === 'soiExit' || p.endReason === 'soiEnter') return p.tEnd;
    return null;
  }

  /**
   * Cost of a heliocentric plan: for the planet itself, the arrival cost at the planet; for a moon, km of the
   * periapsis error at the moon when the plan meets it, else 1,000 + the closest approach to the moon in km along
   * the planet patch (MOON_MISS + km), else the arrival cost at the planet (NO_ENCOUNTER + its closest approach).
   */
  private heliocentricCost(patches: readonly Patch[]): number {
    if (this.planetId === this.targetId) return arrivalCost(patches, this.planetId, this.starId, this.planetAimRadius(), this.equatorialRadius(this.planetId));
    const atMoon = costAtBody(patches, this.targetId, this.periapsisRadius(this.targetId), this.equatorialRadius(this.targetId));
    if (atMoon !== null) return atMoon;
    const miss = this.moonMiss(patches);
    if (miss === null) return arrivalCost(patches, this.planetId, this.starId, this.planetAimRadius(), this.equatorialRadius(this.planetId));
    return MOON_MISS + miss / 1000;
  }

  /**
   * Closest approach to the target moon along the planned planet patch (the one after the node, else the first), m:
   * the predictor's closest-approach marker when the moon is the target, else the pilot's own, within three
   * moon-orbit radii of the periapsis, with the moon on its osculating orbit about the planet. Null without a patch
   * about the planet.
   */
  private moonMiss(patches: readonly Patch[], markers = true): number | null {
    const about = patches.filter((p) => p.bodyId === this.planetId);
    const pp = about.find((p) => p.afterNodeId !== undefined) ?? about[0];
    if (!pp) return null;
    // the predictor's own closest approach when the moon is the target (it orbits the patch's body): the ephemeris, not the osculating orbit
    let marked = Infinity;
    if (markers) for (const m of pp.markers) if (m.kind === 'closestApproach' && m.value !== undefined) marked = Math.min(marked, m.value);
    if (Number.isFinite(marked)) return marked;
    const moon = this.bodySnap(this.targetId);
    const planet = this.bodySnap(this.planetId);
    const aM = meanOrbit(moon, planet, this.defs.bodies[this.planetId]!.mu).a;
    let t0 = pp.tStart;
    let t1 = pp.tEnd;
    const nu = conicRadiusCrossing(pp.conic, 3 * aM);
    if (nu !== null) {
      const tp = pp.conic.tPeriapsis;
      const dt = Math.abs(timeSincePeriapsis(pp.conic, nu));
      if (Number.isFinite(dt)) {
        t0 = Math.max(t0, tp - dt);
        t1 = Math.min(t1, tp + dt);
      }
    }
    if (!(t1 > t0)) return null;
    return closestToMoon(pp.conic, t0, t1, moon, planet).distance;
  }

  /**
   * The moon-encounter stage of a correction: the closest approach brought to MOON_AIM_SOI_SHARE of the moon's
   * sphere, km; once the plan meets the moon, its periapsis radius about the moon stands for the closest approach
   * (an impact: negative). Null without a planet patch.
   */
  private moonApproachResidual(patches: readonly Patch[], markers: boolean): number | null {
    const soi = this.bodySnap(this.targetId).soiRadius ?? this.defs.bodies[this.targetId]!.radius * 10;
    const aim = MOON_AIM_SOI_SHARE * soi;
    const inside = signedPeriapsisError(patches, this.targetId, aim, this.equatorialRadius(this.targetId));
    if (inside !== null) return inside;
    const d = this.moonMiss(patches, markers);
    return d === null ? null : (d - aim) / 1000;
  }

  private planDeparture(): void {
    const s = this.s;
    const muO = this.defs.bodies[this.originId]!.mu;
    const prev = this.arc!;
    const here = conicFromState(muO, this.v.r, this.v.v, s.simUt);
    if (here.period === null) {
      this.fail('not on a closed orbit about the origin');
      return;
    }
    // a long departure (kicks to fly, a burn longer than the kick limit, or an eccentric orbit) is flown under the prograde hold
    const impulse = this.departureCost(prev.vInfDepart) ?? 0;
    const sched = this.kicksFlown < MAX_KICKS ? this.kickSchedule(impulse) : { kicks: [], duration: 0 };
    if (here.e >= CIRCULAR_ECCENTRICITY || sched.kicks.length > 0 || this.burnTime(impulse) > this.kickLimit()) {
      this.planLongDeparture(here, sched);
      return;
    }
    const dep = Math.max(prev.departUt, s.simUt + this.departureLead());
    const arc = windowArc(this.windowSearch(s.simUt), dep, prev.arriveUt - dep) ?? prev;
    this.arc = arc;
    const period = this.rd.period ?? 5400;
    // aimed through the origin's sphere at the planet's centre at the arrival (the search then sets the periapsis)
    const O = this.bodySnap(this.originId);
    const S = this.bodySnap(this.starId);
    const target = bodyStateAt(this.bodySnap(this.planetId), S, arc.arriveUt).r;
    let nearDt = arc.departUt - s.simUt;
    if (nearDt < 600) nearDt += period;
    const aim = O.soiRadius !== null ? aimDeparture(muO, this.v.r, this.v.v, s.simUt, O.soiRadius, O, S, this.defs.bodies[this.starId]!.mu, target, arc.arriveUt, arc.vInfDepart, nearDt) : null;
    const burn = aim?.burn ?? ejectionBurn(muO, this.v.r, this.v.v, arc.vInfDepart, nearDt);
    let initial: NodeVars;
    if (burn) {
      let dt = burn.dt;
      while (dt < 600) dt += period;
      initial = { ut: s.simUt + dt, prograde: burn.prograde, normal: burn.normal, radial: burn.radial };
      this.note(
        `departure: ${burn.deltaV.toFixed(0)} m/s at T+${dt.toFixed(0)} s (excess ${v3.len(aim?.vInf ?? arc.vInfDepart).toFixed(0)} m/s through the sphere${aim ? `, aim closed to ${aim.residual.toFixed(3)} m/s` : ''}, plane change ${((burn.planeChange * 180) / Math.PI).toFixed(1)} deg)`,
      );
    } else {
      // the asymptote is too far out of the parking plane for a periapsis on it: its projection, then the search
      const vinf = v3.len(arc.vInfDepart);
      const rPark = v3.len(this.v.r);
      const hPark = v3.normalize(v3.cross(this.v.r, this.v.v));
      const dir = ejectionPoint(muO, rPark, vinf, arc.vInfDepart, hPark);
      initial = { ut: s.simUt + 600 + timeToDirection(muO, this.v.r, this.v.v, dir), prograde: ejectionDeltaV(muO, rPark, vinf), normal: 0, radial: 0 };
      this.note(`departure: ${initial.prograde.toFixed(0)} m/s in the parking plane (the asymptote is beyond its reach out of the plane)`);
    }
    const rp = this.planetAimRadius();
    const R = this.equatorialRadius(this.planetId);
    const planet = this.planetId;
    const star = this.starId;
    const cost = (snap: SimSnapshot): number => arrivalCost(snap.patches.planned, planet, star, rp, R);
    this.beginManeuver({
      label: 'departure',
      initial,
      plan: (budget: Budget): Plan =>
        (function* (): Plan {
          const r = yield* compassSearch(
            initial,
            {
              vars: [
                { key: 'prograde', steps: [10, 2, 0.5, 0.1, 0.02] },
                { key: 'ut', steps: [60, 15, 4, 1, 0.25] },
                { key: 'normal', steps: [20, 5, 1, 0.25, 0.05] },
                { key: 'radial', steps: [20, 5, 1, 0.25, 0.05] },
              ],
              cost,
              tolerance: Math.max(5, (0.02 * rp) / 1000),
            },
            budget,
          );
          return r.best;
        })(),
      reject: (snap) => {
        const low = this.belowFloor(snap);
        if (low !== null) return low;
        const c = cost(snap);
        return c >= NO_ENCOUNTER ? `no encounter with the planet (closest approach ${c < NOTHING_FOUND ? `${(c - NO_ENCOUNTER).toFixed(0)} km` : 'not found'})` : null;
      },
      describe: (snap) => `arrival cost ${cost(snap).toFixed(1)} km`,
      timeout: initial.ut - s.simUt + 7200,
      then: () => {
        this.departedUt = this.s.simUt;
        this.go('cruise');
      },
    });
  }

  /** The lowest the predicted path about the origin may go: the atmosphere's top plus KICK_FLOOR_MARGIN of it (else the surface plus the same share of the parking altitude). */
  private originFloor(): number {
    const d = this.defs.bodies[this.originId]!;
    const R = d.shape ? d.shape.equatorialRadius : d.radius;
    return R + (d.atmosphere ? (1 + KICK_FLOOR_MARGIN) * d.atmosphere.simTop : KICK_FLOOR_MARGIN * (v3.len(this.v.r) - R));
  }

  /** Why a plan about the origin is refused: its predicted path dips below originFloor() (null when it does not). */
  private belowFloor(snap: SimSnapshot): string | null {
    const floor = this.originFloor();
    for (const p of snap.patches.planned) {
      if (p.bodyId !== this.originId) continue;
      const rp = p.conic.p / (1 + p.conic.e);
      const peri = p.markers.find((m) => m.kind === 'periapsis');
      // a periapsis behind the patch's start does not count
      if (rp < floor && (peri === undefined || peri.ut >= p.tStart)) return `the predicted path goes ${((floor - rp) / 1000).toFixed(1)} km below the atmosphere's top plus its margin`;
    }
    return null;
  }

  // ------------------------------------------------------------------------- the long departure

  /** Impulsive cost of leaving the present orbit on the excess velocity `vinf`, m/s: on a circular orbit the periapsis burn toward the asymptote (plane change and all; null out of its reach), on an eccentric one the tangential burn at its periapsis. */
  private departureCost(vinf: Vec3): number | null {
    const mu = this.defs.bodies[this.v.bodyId]!.mu;
    const c = conicFromState(mu, this.v.r, this.v.v, this.s.simUt);
    if (c.period !== null && c.e >= CIRCULAR_ECCENTRICITY) {
      const rp = c.p / (1 + c.e);
      return Math.sqrt(v3.dot(vinf, vinf) + (2 * mu) / rp) - Math.sqrt(mu * (2 / rp - 1 / c.a));
    }
    return ejectionBurn(mu, this.v.r, this.v.v, vinf, 0)?.deltaV ?? null;
  }

  /** Thrust of the vessel's engines now, N (what the spool lag leaves after a throttle cut included). */
  private enginesThrust(): number {
    let f = 0;
    for (const p of this.v.parts) for (const ms of p.modules) if (ms.type === 'engine') f += ms.thrust;
    return f;
  }

  /** The armed engines as a finite burn is planned on them (their slowest spool times), with their minimum thrust fraction. */
  private burnEngine(): (BurnEngine & { minThrottle: number }) | null {
    const eng = this.armedEngines();
    if (!eng) return null;
    let spoolUp = 0;
    for (const p of this.v.parts) {
      const def = this.defs.parts[p.def];
      if (!def) continue;
      for (let m = 0; m < p.modules.length; m++) {
        const ms = p.modules[m]!;
        const md = def.modules[m]!;
        if (ms.type === 'engine' && md.type === 'engine' && !md.fixedBurn && ms.active && !ms.flameout) spoolUp = Math.max(spoolUp, md.spoolUp);
      }
    }
    return { thrust: eng.thrust, ve: eng.isp * G0_STD, spoolUp, spoolDown: eng.spoolDown, minThrottle: eng.minThrottle };
  }

  /**
   * The next step of a long departure from the orbit `c` (the craft coasting on it): a perigee kick while the
   * schedule has one, else the plane trim at the apoapsis when the wanted asymptote lies out of the orbit plane,
   * else the escape. Each is planned as the finite burn it is and flown under an SAS hold (flyHeld).
   */
  private planLongDeparture(c: ConicElements, sched: { kicks: number[]; duration: number }): void {
    const s = this.s;
    const muO = this.defs.bodies[this.originId]!.mu;
    const muS = this.defs.bodies[this.starId]!.mu;
    const O = this.bodySnap(this.originId);
    const S = this.bodySnap(this.starId);
    const eng = this.burnEngine();
    if (!eng || O.soiRadius === null || c.period === null) {
      this.fail('no armed engine, or no sphere to leave, for the departure');
      return;
    }
    const soi = O.soiRadius;
    const period = c.period;
    const prev = this.arc!;
    const circular = c.e < CIRCULAR_ECCENTRICITY;
    const rp = c.p / (1 + c.e);
    const vp = Math.sqrt(muO * (2 / rp - 1 / c.a));
    const floor = this.originFloor();
    const R = this.equatorialRadius(this.originId);
    const minLead = HOLD_ALIGN_LEAD + 120;
    const mass = this.rd.mass;
    const perigeeUt = c.tPeriapsis + Math.ceil((s.simUt - c.tPeriapsis) / period) * period;
    const planetAt = (ut: number): Vec3 => bodyStateAt(this.bodySnap(this.planetId), S, ut).r;
    const refuse = (low: number): void => this.fail(`plan rejected: the predicted path goes ${((floor - low) / 1000).toFixed(1)} km below the atmosphere's top plus its margin`);

    if (sched.kicks.length > 0) {
      const kick = sched.kicks[0]!;
      const tb = this.burnTime(kick);
      let centreUt = perigeeUt;
      let wantP: Vec3 | null = null;
      if (circular) {
        // the perigee the kicks keep: where an impulse on this orbit leaves on the asymptote of the departure that follows the kicks' orbits
        const departUt = Math.max(prev.departUt, s.simUt + sched.duration + minLead + tb);
        const arc = windowArc(this.windowSearch(s.simUt), departUt, prev.arriveUt - departUt) ?? prev;
        this.arc = arc;
        const aim = aimDeparture(muO, this.v.r, this.v.v, s.simUt, soi, O, S, muS, planetAt(arc.arriveUt), arc.arriveUt, arc.vInfDepart, arc.departUt - s.simUt);
        const point = ejectionBurn(muO, this.v.r, this.v.v, aim?.vInf ?? arc.vInfDepart, 0);
        if (!point) {
          this.fail("the departure's asymptote is beyond the reach of this orbit's plane");
          return;
        }
        centreUt = s.simUt + point.dt;
        wantP = v3.normalize(stateOnConic(c, centreUt).r);
      }
      while (centreUt - tb / 2 < s.simUt + minLead) centreUt += period;
      const energy = ((vp + kick) * (vp + kick)) / 2 - muO / rp;
      const stop = (r: Vec3, v: Vec3): boolean => orbitalEnergy(muO, r, v) >= energy;
      const maxDuration = 4 * tb + 600;
      const run = (ignitionUt: number): FiniteBurn | null => {
        const at = stateOnConic(c, ignitionUt);
        return integrateHoldBurn(muO, at.r, at.v, ignitionUt, mass, eng, 'prograde', stop, maxDuration);
      };
      let ignitionUt = centreUt - tb / 2;
      let plan = run(ignitionUt);
      if (plan && wantP) {
        // on a circular orbit a shift of the ignition turns the whole burn about the centre: the new perigee onto the wanted point
        const P1 = conicFromState(muO, plan.r, plan.v, plan.endUt).P;
        ignitionUt -= (Math.atan2(v3.dot(v3.cross(wantP, P1), c.W), v3.dot(wantP, P1)) * period) / (2 * Math.PI);
        while (ignitionUt < s.simUt + minLead) ignitionUt += period;
        plan = run(ignitionUt);
      }
      if (!plan) {
        this.fail(`the kick of ${kick.toFixed(0)} m/s cannot be planned on these engines`);
        return;
      }
      const after = conicFromState(muO, plan.r, plan.v, plan.endUt);
      const low = Math.min(plan.minRadius, after.p / (1 + after.e));
      if (low < floor) {
        refuse(low);
        return;
      }
      this.kicksFlown++;
      this.note(
        `kick ${this.kicksFlown}: ${plan.deltaV.toFixed(0)} m/s under the prograde hold from T+${(ignitionUt - s.simUt).toFixed(0)} s for ${(plan.cutoffUt - plan.ignitionUt).toFixed(0)} s (${this.kickLimit().toFixed(0)} s allowed), to an orbit of ${((after.period ?? 0) / 3600).toFixed(2)} h with its perigee at ${((after.p / (1 + after.e) - R) / 1000).toFixed(0)} km and its apoapsis at ${((after.p / (1 - after.e) - R) / 1000).toFixed(0)} km; lowest on the way ${((plan.minRadius - R) / 1000).toFixed(0)} km`,
      );
      this.beginHeld({ label: `kick-${this.kicksFlown}`, hold: 'prograde', ignitionUt, lever: 1, stop, maxDuration, planned: plan.deltaV, then: () => this.go('window') });
      return;
    }

    // the perigee passage of the escape: the one nearest the window that leaves time for the hold (a circular orbit: any point)
    const tbEscape = this.burnTime(this.departureCost(prev.vInfDepart) ?? 0);
    let departUt = Math.max(prev.departUt, s.simUt + minLead + tbEscape);
    if (!circular) {
      let first = perigeeUt;
      while (first - tbEscape < s.simUt + minLead) first += period;
      departUt = first + Math.max(0, Math.round((prev.departUt - first) / period)) * period;
    }
    const aimAt = (ut: number): { arc: WindowArc; wanted: Vec3; beta: number } => {
      const arc = windowArc(this.windowSearch(s.simUt), ut, prev.arriveUt - ut) ?? prev;
      // the asymptote the transfer wants in space: an impulse aimed through the sphere, plane change and all
      const free = aimDeparture(muO, this.v.r, this.v.v, s.simUt, soi, O, S, muS, planetAt(arc.arriveUt), arc.arriveUt, arc.vInfDepart, ut - s.simUt);
      const wanted = free?.vInf ?? arc.vInfDepart;
      return { arc, wanted, beta: Math.asin(Math.max(-1, Math.min(1, v3.dot(v3.normalize(wanted), c.W)))) };
    };
    let want = aimAt(departUt);
    if (!circular && this.trims === 0 && Math.abs(want.beta) > PLANE_TRIM_TOLERANCE) {
      // a fresh eccentric orbit whose apoapsis before the departure is already behind: one revolution later, trimmed
      if (departUt - period / 2 < s.simUt + minLead) {
        departUt += period;
        want = aimAt(departUt);
      }
      const apoUt = departUt - period / 2;
      const sHat = v3.normalize(want.wanted);
      const along = v3.dot(sHat, c.Q);
      const sign = Math.sign(want.beta);
      // thrust along the normal at the apoapsis tilts the plane about the apse line: against the side the asymptote lies on
      const hold: HoldDirection = sign * along > 0 ? 'antinormal' : 'normal';
      const stop = (r: Vec3, v: Vec3): boolean => sign * v3.dot(v3.normalize(v3.cross(r, v)), sHat) <= 0;
      const ignitionUt = apoUt - eng.spoolUp / 2;
      const at = stateOnConic(c, ignitionUt);
      const plan = integrateHoldBurn(muO, at.r, at.v, ignitionUt, mass, eng, hold, stop, 900, eng.minThrottle, 0.05);
      this.trims++;
      if (plan) {
        this.arc = want.arc;
        const atPerigee = 2 * Math.sqrt(v3.dot(want.wanted, want.wanted) + (2 * muO) / rp) * Math.sin(Math.abs(want.beta) / (2 * Math.max(0.2, Math.abs(along))));
        this.note(
          `plane trim: the wanted asymptote lies ${(want.beta / DEG).toFixed(3)} deg out of the orbit plane; ${plan.deltaV.toFixed(1)} m/s under the ${hold} hold at the apoapsis, T+${(ignitionUt - s.simUt).toFixed(0)} s (the same turn in the escape burn at the perigee: about ${atPerigee.toFixed(0)} m/s)`,
        );
        this.beginHeld({ label: 'plane-trim', hold, ignitionUt, lever: eng.minThrottle, stop, maxDuration: 900, planned: plan.deltaV, then: () => this.go('window') });
        return;
      }
      this.note(`plane trim: none can be planned for ${(want.beta / DEG).toFixed(3)} deg at the apoapsis; the cruise correction takes it`);
    }

    this.arc = want.arc;
    const arc = want.arc;
    const aim = aimEscape(muO, this.v.r, this.v.v, s.simUt, mass, eng, soi, O, S, muS, planetAt(arc.arriveUt), arc.arriveUt, want.wanted, circular ? s.simUt + minLead : departUt - period / 2);
    if (!aim) {
      this.fail('no escape toward the window can be planned from this orbit on these engines');
      return;
    }
    const plan = aim.plan;
    if (Math.abs(plan.inPlaneError) > ESCAPE_IN_PLANE_LIMIT) {
      this.fail(`plan rejected: the orbit's apse line is too far off the departure's asymptote (${(plan.inPlaneError / DEG).toFixed(2)} deg left with the ignition time solved)`);
      return;
    }
    if (plan.burn.minRadius < floor) {
      refuse(plan.burn.minRadius);
      return;
    }
    if (plan.burn.deltaV > this.rd.deltaVTotal) {
      this.fail(`the escape needs ${plan.burn.deltaV.toFixed(0)} m/s; the ship holds ${this.rd.deltaVTotal.toFixed(0)}`);
      return;
    }
    const energy = v3.dot(aim.vInf, aim.vInf) / 2;
    const record: EscapeRecord = {
      centreUt: plan.centreUt,
      ignitionUt: plan.burn.ignitionUt,
      cutoffUt: plan.burn.cutoffUt,
      wanted: aim.vInf,
      planned: plan.vInf,
      plannedDeltaV: plan.burn.deltaV,
      impulsive: plan.impulsive,
      outOfPlane: plan.outOfPlane,
      lowestAltitude: plan.burn.minRadius - R,
      flownIgnitionUt: NaN,
      flownDeltaV: NaN,
      flown: null,
      flownAngle: NaN,
    };
    this.escapeRecord = record;
    this.note(
      `escape: ${plan.burn.deltaV.toFixed(0)} m/s under the prograde hold from T+${(plan.burn.ignitionUt - s.simUt).toFixed(0)} s for ${(plan.burn.cutoffUt - plan.burn.ignitionUt).toFixed(0)} s, ${(plan.centreUt - plan.burn.ignitionUt).toFixed(0)} s before the perigee to ${(plan.burn.cutoffUt - plan.centreUt).toFixed(0)} s after it (the impulse there ${plan.impulsive.toFixed(0)} m/s: finite-burn loss ${(plan.burn.deltaV - plan.impulsive).toFixed(0)}); excess ${v3.len(aim.vInf).toFixed(0)} m/s through the sphere, aim closed to ${aim.residual.toFixed(3)} m/s, ${(plan.outOfPlane / DEG).toFixed(3)} deg out of the plane (${aim.miss.toFixed(1)} m/s at the sphere's edge left to the correction); lowest ${((plan.burn.minRadius - R) / 1000).toFixed(0)} km`,
    );
    this.beginHeld({
      label: 'departure',
      hold: 'prograde',
      ignitionUt: plan.burn.ignitionUt,
      lever: 1,
      stop: (r, v) => orbitalEnergy(muO, r, v) >= energy,
      maxDuration: 3 * (plan.burn.cutoffUt - plan.burn.ignitionUt) + 600,
      planned: plan.burn.deltaV,
      then: () => {
        const asy = asymptoteOf(muO, this.v.r, this.v.v);
        record.flownDeltaV = this.dvFlown['departure'] ?? NaN;
        if (asy) {
          record.flown = v3.scale(asy.dir, asy.vinf);
          record.flownAngle = Math.acos(Math.max(-1, Math.min(1, v3.dot(asy.dir, v3.normalize(record.wanted)))));
          this.note(`escape flown: ${record.flownDeltaV.toFixed(0)} m/s of ${record.plannedDeltaV.toFixed(0)} planned; excess ${asy.vinf.toFixed(1)} m/s of ${v3.len(record.wanted).toFixed(1)} wanted, the asymptote ${(record.flownAngle / DEG).toFixed(3)} deg from the wanted one`);
        }
        this.departedUt = this.s.simUt;
        this.go('cruise');
      },
    });
  }

  /** Fly a burn under an SAS hold: rails warp to HOLD_ALIGN_LEAD before the ignition, the hold, the lever at the ignition, the cut when `stop` holds, then the engines' tail. */
  private beginHeld(b: Omit<HeldBurn, 'stage' | 'ignitedUt' | 'deltaVBefore'>): void {
    for (const n of this.s.nodes) this.cmd.removeNode(n.id);
    this.held = { ...b, stage: 'coast', ignitedUt: NaN, deltaVBefore: NaN };
    this.go(`${b.label}:coast`, b.ignitionUt - this.s.simUt + 7200);
  }

  private flyHeld(): void {
    const h = this.held!;
    const s = this.s;
    const tts = h.ignitionUt - s.simUt;
    switch (h.stage) {
      case 'coast': {
        if (tts > HOLD_ALIGN_LEAD + 5) {
          this.warpFor(tts - HOLD_ALIGN_LEAD);
          return;
        }
        this.setWarp(0);
        h.stage = 'align';
        this.go(`${h.label}:align`, Math.max(0, tts) + HOLD_ALIGN_PATIENCE + 600);
        return;
      }
      case 'align': {
        // the orbital markers, not the surface ones: the hold follows the velocity about the body
        if (s.navball.mode !== 'orbit') this.cmd.setNavballMode('orbit');
        this.ensureSas(h.hold);
        this.ensureRcs(true);
        const marker = s.navball.markers[h.hold];
        const err = Math.acos(Math.max(-1, Math.min(1, marker.y)));
        this.cruiseWarp(tts > 6);
        if (tts <= 0 && (err < HOLD_ALIGN_TOLERANCE || tts < -HOLD_ALIGN_PATIENCE)) {
          if (err >= HOLD_ALIGN_TOLERANCE) this.note(`warning: ignition ${(err / DEG).toFixed(1)} deg off the ${h.hold} hold`);
          h.stage = 'burn';
          h.ignitedUt = s.simUt;
          h.deltaVBefore = this.rd.deltaVTotal;
          this.go(`${h.label}:burn`, h.maxDuration + 60);
        }
        return;
      }
      case 'burn': {
        this.ensureSas(h.hold);
        const eng = this.armedEngines();
        const thrust = this.enginesThrust();
        if (!eng || !(this.rd.mass > 0)) {
          this.fail('no armed engine during the burn');
          return;
        }
        if (h.stop(this.v.r, velocityAfterTail(h.hold, this.v.r, this.v.v, thrust / this.rd.mass, eng.spoolDown))) {
          this.out.throttle = 0;
          h.stage = 'tail';
          this.go(`${h.label}:tail`, 600 + 20 * eng.spoolDown);
          return;
        }
        if (s.simUt - h.ignitedUt > h.maxDuration) {
          this.fail(`no cut-off after ${h.maxDuration.toFixed(0)} s of the ${h.label} burn`);
          return;
        }
        this.out.throttle = this.leverFor(h.lever, eng.minThrottle);
        this.cruiseWarp(h.maxDuration > 1200);
        return;
      }
      case 'tail': {
        this.out.throttle = 0;
        this.cruiseWarp(false);
        if (this.enginesThrust() > 0) return;
        this.ensureSas('stability');
        const flown = h.deltaVBefore - this.rd.deltaVTotal;
        this.dvFlown[h.label] = (this.dvFlown[h.label] ?? 0) + flown;
        this.held = null;
        this.note(`burn complete under the ${h.hold} hold: ${flown.toFixed(1)} m/s flown (${h.planned.toFixed(1)} planned), ${(s.simUt - h.ignitedUt).toFixed(0)} s from the ignition to the end of the tail`);
        h.then();
        return;
      }
    }
  }

  private planHeliocentricCorrection(label: string): void {
    const cost = (snap: SimSnapshot): number => this.heliocentricCost(snap.patches.planned);
    const limit = NO_ENCOUNTER;
    this.note(`${label}: cost before ${this.heliocentricCost(this.s.patches.current).toFixed(1)}`);
    if (this.planetId === this.targetId) {
      const rp = this.planetAimRadius();
      const R = this.equatorialRadius(this.planetId);
      this.runCorrection(label, cost, [(snap) => signedPeriapsisError(snap.patches.planned, this.planetId, rp, R)], limit, `no encounter with ${this.planetId}`);
    } else {
      // a moon met on the flyby (not a tiny one, which is met after a capture at the planet): the tangent prograde pass first
      const pp = this.planetPatch(this.s.patches.current);
      const flyby = pp !== null && pp.conic.a < 0 && !this.crossingTooShort(-this.defs.bodies[this.planetId]!.mu / pp.conic.a);
      this.runCorrection(label, cost, flyby ? this.flybyStages() : this.moonStages(false), limit, `no encounter with ${this.planetId}`);
    }
  }

  /**
   * The flyby that meets the target moon at the least relative speed, as residuals of a plan (km): the planet
   * patch's B-plane point against that of the PROGRADE hyperbola whose periapsis lies on the moon's orbit, in the
   * moon's plane (two components), and the moon's arc from that periapsis point at the patch's periapsis time
   * (the timing: the moon on its osculating orbit). A closest approach alone is also met by a pass that crosses the
   * moon's orbit steeply on the way in, at several times the speed. Null without a hyperbolic planet patch.
   */
  private flybyResidual(patches: readonly Patch[]): number[] | null {
    const p = this.planetPatch(patches);
    if (!p || !(p.conic.e > 1) || !(p.conic.a < 0)) return null;
    const c = p.conic;
    const mu = this.defs.bodies[this.planetId]!.mu;
    const orbit = this.moonOrbit();
    const cosInf = -1 / c.e;
    const sinInf = Math.sqrt(1 - cosInf * cosInf);
    // where the craft comes from (the direction of its position far out on the way in), and the way it moves there
    const from = v3.add(v3.scale(c.P, cosInf), v3.scale(c.Q, -sinInf));
    const sIn = v3.scale(from, -1);
    const B = v3.scale(v3.cross(sIn, c.W), -c.a * Math.sqrt(c.e * c.e - 1));
    const vinf2 = -mu / c.a;
    // the wanted periapsis point lies IN the moon's plane (the moon must be able to be there), the asymptote's
    // turn angle round from where the craft comes, the way the moon goes; the wanted plane holds both
    const fIn = v3.reject(from, orbit.W);
    const fLen = v3.len(fIn);
    const cosA = fLen > 1e-9 ? -1 / ((1 + (orbit.a * vinf2) / mu) * fLen) : 2;
    if (!(Math.abs(cosA) < 1)) return null;
    const fHat = v3.scale(fIn, 1 / fLen);
    const PT = v3.add(v3.scale(fHat, cosA), v3.scale(v3.cross(orbit.W, fHat), Math.sqrt(1 - cosA * cosA)));
    const hT = v3.normalize(v3.cross(from, PT));
    const BT = v3.scale(v3.cross(sIn, hT), orbit.a * Math.sqrt(1 + (2 * mu) / (orbit.a * vinf2)));
    const m = bodyStateAt(this.bodySnap(this.targetId), this.bodySnap(this.planetId), c.tPeriapsis).r;
    const arc = Math.atan2(v3.dot(v3.cross(PT, m), orbit.W), v3.dot(PT, m)) * orbit.a;
    const d = v3.sub(B, BT);
    return [v3.dot(d, v3.normalize(v3.cross(sIn, hT))) / 1000, v3.dot(d, hT) / 1000, arc / 1000];
  }

  /** The stages of a correction toward a moon met on the flyby: the tangent prograde pass with the moon at its periapsis, then the periapsis about the moon. */
  private flybyStages(): ((snap: SimSnapshot) => number | number[] | null)[] {
    const rp = this.periapsisRadius(this.targetId);
    const R = this.equatorialRadius(this.targetId);
    return [(snap) => this.flybyResidual(snap.patches.planned), (snap) => signedPeriapsisError(snap.patches.planned, this.targetId, rp, R)];
  }

  /** The two stages of a correction toward the target moon: into its sphere, then the periapsis about it. */
  private moonStages(markers: boolean): ((snap: SimSnapshot) => number | null)[] {
    const rp = this.periapsisRadius(this.targetId);
    const R = this.equatorialRadius(this.targetId);
    return [(snap) => this.moonApproachResidual(snap.patches.planned, markers), (snap) => signedPeriapsisError(snap.patches.planned, this.targetId, rp, R)];
  }

  /** A correction toward `bodyId`; `limit`: the cost at or above which the plan is rejected (Infinity: an early correction that only brings the miss down). */
  private planCorrection(label: string, bodyId: string, costOf: (p: readonly Patch[]) => number, stages?: ((snap: SimSnapshot) => number | number[] | null)[], limit = NO_ENCOUNTER): void {
    const rp = this.periapsisRadius(bodyId);
    const R = this.equatorialRadius(bodyId);
    this.note(`${label}: arrival cost before ${costOf(this.s.patches.current).toFixed(1)} km`);
    this.runCorrection(label, (snap) => costOf(snap.patches.planned), stages ?? [(snap) => signedPeriapsisError(snap.patches.planned, bodyId, rp, R)], limit, `no encounter with ${bodyId}`);
  }

  /**
   * A correction node 15 minutes ahead: the smallest burn that removes the error of each stage in turn (Newton on
   * the stage's signed residual with the minimum-norm step, planner.ts `minNormNewton`: for the planet, the
   * periapsis error; for a moon, first the closest approach, then the periapsis about it). When the first stage
   * has nothing to measure yet (no patch about the planet), a compass search on `cost` comes first.
   */
  private runCorrection(
    label: string,
    cost: (snap: SimSnapshot) => number,
    stages: ((snap: SimSnapshot) => number | number[] | null)[],
    limit: number,
    why: string,
    opts: { ut?: number; tolerance?: number; maxDeltaV?: number; initial?: Partial<NodeVars>; probe?: number; then?: () => void } = {},
  ): void {
    const start: NodeVars = { ut: opts.ut ?? this.s.simUt + 900, prograde: 0, normal: 0, radial: 0, ...opts.initial };
    const tolerance = opts.tolerance ?? 2;
    const probe = opts.probe ?? 0.5;
    const vars = [
      { key: 'prograde' as const, probe, maxStep: 200 * probe },
      { key: 'normal' as const, probe, maxStep: 200 * probe },
      { key: 'radial' as const, probe, maxStep: 200 * probe },
    ];
    const asResiduals =
      (f: (snap: SimSnapshot) => number | number[] | null) =>
      (snap: SimSnapshot): number[] | null => {
        const e = f(snap);
        return e === null ? null : Array.isArray(e) ? e : [e];
      };
    this.beginManeuver({
      label,
      initial: start,
      plan: (budget: Budget): Plan =>
        (function* (): Plan {
          let x = start;
          for (let i = 0; i < stages.length; i++) {
            let r = yield* minNormNewton(x, { vars, residuals: asResiduals(stages[i]!), tolerance, maxIterations: 12 }, budget);
            if (!Number.isFinite(r.cost) && i === 0) {
              const c = yield* compassSearch(
                x,
                {
                  vars: [
                    { key: 'prograde', steps: [20, 5, 1, 0.25, 0.05] },
                    { key: 'normal', steps: [20, 5, 1, 0.25, 0.05] },
                    { key: 'radial', steps: [20, 5, 1, 0.25, 0.05] },
                  ],
                  cost,
                  tolerance: 50,
                },
                budget,
              );
              x = c.best;
              r = yield* minNormNewton(x, { vars, residuals: asResiduals(stages[i]!), tolerance, maxIterations: 12 }, budget);
            }
            if (Number.isFinite(r.cost)) x = r.best;
          }
          return x;
        })(),
      reject: (snap) => {
        const n = snap.nodes[0];
        if (opts.maxDeltaV !== undefined && n && Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial) > opts.maxDeltaV) return `the ${label} burn exceeds ${opts.maxDeltaV} m/s`;
        return cost(snap) >= limit ? `${why} (${stages.map((f, i) => `stage ${i + 1} residual ${JSON.stringify(f(snap))} km`).join(', ')})` : null;
      },
      describe: (snap) => `cost after ${cost(snap).toFixed(1)}`,
      skipBelow: opts.probe !== undefined ? 0.12 : 0.3,
      then: opts.then ?? ((): void => this.go('cruise')),
    });
  }

  /** Capture at the periapsis about `bodyId` (default the target) into its capture ellipse (a tiny moon: a circular orbit there). */
  private planCapture(bodyId = this.targetId, then: () => void = () => this.go('orbit')): void {
    const s = this.s;
    const p = s.patches.current[0];
    const peri = p?.markers.find((m) => m.kind === 'periapsis');
    if (!p || p.bodyId !== bodyId || !peri) {
      this.fail(`no periapsis about ${bodyId} to capture at`);
      return;
    }
    const body = this.defs.bodies[bodyId]!;
    const rp = v3.len(peri.r);
    const ra = bodyId === this.targetId && this.isTinyMoon() ? rp : this.captureApoapsis(bodyId, rp);
    const aHyp = p.conic.a;
    let dv = aHyp < 0 ? captureDeltaV(body.mu, aHyp, rp, ra) : Math.sqrt(body.mu * (2 / rp - 1 / aHyp)) - Math.sqrt(body.mu * (2 / rp - 2 / (rp + ra)));
    this.note(`capture about ${bodyId}: ${dv.toFixed(1)} m/s retrograde at periapsis ${((rp - this.equatorialRadius(bodyId)) / 1000).toFixed(2)} km`);
    // a burn that sweeps more than KICK_ARC of true anomaly at the periapsis speed is not flown on a node
    const vPeri = Math.sqrt(body.mu * (2 / rp - 1 / aHyp));
    if (aHyp < 0 && this.burnTime(dv) > (KICK_ARC * rp) / vPeri) {
      this.planHeldCapture(bodyId, rp, then);
      return;
    }
    // what the ship holds bounds the capture: a wider ellipse is still a bound orbit, down to the parabola
    const have = this.rd.deltaVTotal - CAPTURE_RESERVE;
    if (dv > have) {
      const toBound = (aHyp < 0 ? Math.sqrt(body.mu * (2 / rp - 1 / aHyp)) : 0) - Math.sqrt((2 * body.mu) / rp);
      if (!(have > toBound * (1 + CAPTURE_BOUND_MARGIN))) {
        this.fail(`the capture about ${bodyId} needs ${toBound.toFixed(0)} m/s to be bound at all; the ship holds ${this.rd.deltaVTotal.toFixed(0)}`);
        return;
      }
      this.note(`the ship holds ${this.rd.deltaVTotal.toFixed(0)} m/s: the capture is ${have.toFixed(0)} m/s into a wider ellipse (bound from ${toBound.toFixed(0)} m/s)`);
      dv = have;
    }
    if (!(dv > 0.12)) {
      then();
      return;
    }
    this.beginManeuver({
      label: bodyId === this.targetId ? 'capture' : `capture-${bodyId}`,
      initial: { ut: peri.ut, prograde: -dv, normal: 0, radial: 0 },
      trim: bodyId === this.targetId && this.isTinyMoon(),
      timeout: peri.ut - s.simUt + 7200,
      then,
    });
  }

  /** The lowest a capture burn and the orbit it leaves may come to a body's centre: above its air's top plus KICK_FLOOR_MARGIN of it, or above its highest ground plus CAPTURE_GROUND_MARGIN. */
  private captureFloor(bodyId: string): number {
    const d = this.defs.bodies[bodyId]!;
    return this.equatorialRadius(bodyId) + (d.atmosphere ? (1 + KICK_FLOOR_MARGIN) * d.atmosphere.simTop : (d.terrain?.maxElevation ?? 0) + CAPTURE_GROUND_MARGIN);
  }

  /**
   * A long capture, planned as the finite burn it is (planCaptureBurn) and flown under the SAS `retrograde` hold:
   * the ignition time of least delta-v whose thrust arc, and the orbit it leaves, stay above captureFloor; the
   * throttle cut when the energy the engines' tail will leave is the wanted ellipse's. A plan that would come
   * below the floor raises the approach periapsis first (the cruise tick then flies the approach correction and
   * comes back here); a ship that holds too little for the wanted ellipse takes a wider one.
   */
  private planHeldCapture(bodyId: string, rp: number, then: () => void): void {
    const s = this.s;
    const mu = this.defs.bodies[bodyId]!.mu;
    const eng = this.burnEngine();
    if (!eng) {
      this.fail('no armed engine for the capture');
      return;
    }
    const R = this.equatorialRadius(bodyId);
    const floor = this.captureFloor(bodyId);
    const soi = this.bodySnap(bodyId).soiRadius ?? 10 * this.defs.bodies[bodyId]!.radius;
    const have = this.rd.deltaVTotal - CAPTURE_RESERVE;
    let plan: CapturePlan | null = null;
    let share = NaN;
    let energy = NaN;
    for (const sh of [this.opts.captureApoapsisShare ?? 0.3, ...CAPTURE_WIDER_SHARES]) {
      const e = -mu / (rp + Math.max(rp * 1.01, sh * soi));
      const p = planCaptureBurn(mu, this.v.r, this.v.v, s.simUt, this.rd.mass, eng, e, floor, s.simUt + HOLD_ALIGN_LEAD + 60);
      if (!p) continue;
      plan = p;
      share = sh;
      energy = e;
      if (!p.feasible || p.burn.deltaV <= have) break;
    }
    if (!plan) {
      this.fail(`no capture about ${bodyId} can be planned on these engines from this approach`);
      return;
    }
    if (!plan.feasible) {
      if (bodyId !== this.targetId || this.captureRaises >= CAPTURE_RAISES) {
        this.fail(`plan rejected: the capture burn would come ${((floor - plan.lowest) / 1000).toFixed(1)} km below the floor of ${((floor - R) / 1000).toFixed(1)} km about ${bodyId}`);
        return;
      }
      this.captureRaises++;
      this.captureAim = rp + Math.max(25e3, 0.15 * (rp - R), 1.3 * (floor - plan.lowest) + 5e3);
      this.approachCorrected = false;
      this.note(
        `capture: the burn under the retrograde hold (${plan.burn.deltaV.toFixed(0)} m/s) and the orbit it leaves would come to ${((plan.lowest - R) / 1000).toFixed(1)} km, the floor is ${((floor - R) / 1000).toFixed(1)} km: the approach periapsis is raised from ${((rp - R) / 1000).toFixed(1)} to ${((this.captureAim - R) / 1000).toFixed(1)} km`,
      );
      return;
    }
    if (plan.burn.deltaV > have) {
      this.fail(`the capture about ${bodyId} needs ${plan.burn.deltaV.toFixed(0)} m/s as a finite burn into the widest ellipse; the ship holds ${this.rd.deltaVTotal.toFixed(0)}`);
      return;
    }
    const label = bodyId === this.targetId ? 'capture' : `capture-${bodyId}`;
    const record: CaptureRecord = {
      bodyId,
      periapsisUt: plan.periapsisUt,
      approachAltitude: rp - R,
      ignitionUt: plan.burn.ignitionUt,
      cutoffUt: plan.burn.cutoffUt,
      plannedDeltaV: plan.burn.deltaV,
      impulsive: plan.impulsive,
      lowestAltitude: plan.lowest - R,
      floorAltitude: floor - R,
      apoapsisShare: share,
      flownDeltaV: NaN,
    };
    if (bodyId === this.targetId) this.captureRecord = record;
    this.note(
      `capture under the retrograde hold: ${plan.burn.deltaV.toFixed(0)} m/s from T+${(plan.burn.ignitionUt - s.simUt).toFixed(0)} s for ${(plan.burn.cutoffUt - plan.burn.ignitionUt).toFixed(0)} s, ${(plan.periapsisUt - plan.burn.ignitionUt).toFixed(0)} s before the approach periapsis to ${(plan.burn.cutoffUt - plan.periapsisUt).toFixed(0)} s after it (the impulse there ${plan.impulsive.toFixed(0)} m/s: finite-burn loss ${(plan.burn.deltaV - plan.impulsive).toFixed(0)}), into an ellipse of apoapsis ${share} of the sphere; lowest ${((plan.burn.minRadius - R) / 1000).toFixed(1)} km on the way, periapsis left ${((plan.periapsis - R) / 1000).toFixed(1)} km (floor ${((floor - R) / 1000).toFixed(1)} km)`,
    );
    const cut = energy;
    this.beginHeld({
      label,
      hold: 'retrograde',
      ignitionUt: plan.burn.ignitionUt,
      lever: 1,
      stop: (r, v) => orbitalEnergy(mu, r, v) <= cut,
      maxDuration: 3 * (plan.burn.cutoffUt - plan.burn.ignitionUt) + 600,
      planned: plan.burn.deltaV,
      then: () => {
        record.flownDeltaV = this.dvFlown[label] ?? NaN;
        then();
      },
    });
  }

  // ----------------------------------------------------------------------------------- the rendezvous

  /**
   * A tiny moon (a flyby crosses its sphere in less than TINY_MOON_CROSSING at the speed relative to it of a flyby
   * tangent to its orbit) is reached by a rendezvous after a capture at the planet, not by a flyby.
   */
  private isTinyMoon(): boolean {
    if (this.tiny !== null) return this.tiny;
    if (this.planetId === this.targetId) return (this.tiny = false);
    const muP = this.defs.bodies[this.planetId]!.mu;
    const p0 = this.s.patches.current[0];
    return (this.tiny = this.crossingTooShort(p0 && p0.bodyId === this.planetId && p0.conic.a < 0 ? -muP / p0.conic.a : 0));
  }

  /** Whether a flyby of the planet with the squared excess speed `vinf2`, tangent to the target moon's orbit, crosses the moon's sphere in less than TINY_MOON_CROSSING. */
  private crossingTooShort(vinf2: number): boolean {
    const muP = this.defs.bodies[this.planetId]!.mu;
    const aM = meanOrbit(this.bodySnap(this.targetId), this.bodySnap(this.planetId), muP).a;
    const vrel = Math.sqrt(vinf2 + (2 * muP) / aM) - Math.sqrt(muP / aM);
    const soi = this.bodySnap(this.targetId).soiRadius ?? 10 * this.defs.bodies[this.targetId]!.radius;
    return vrel > 0 && (2 * soi) / vrel < TINY_MOON_CROSSING;
  }

  /** The planned (after the node, else the first) patch about the planet. */
  private planetPatch(patches: readonly Patch[]): Patch | null {
    const about = patches.filter((p) => p.bodyId === this.planetId);
    return about.find((p) => p.afterNodeId !== undefined) ?? about[0] ?? null;
  }

  /** The moon's orbit about the planet now (normal and radius), and the standoff of the meeting. */
  private moonOrbit(): { W: Vec3; a: number; standoff: number; soi: number } {
    const M = this.bodySnap(this.targetId);
    const soi = M.soiRadius ?? 10 * this.defs.bodies[this.targetId]!.radius;
    return { W: M.orbit!.W, a: meanOrbit(M, this.bodySnap(this.planetId), this.defs.bodies[this.planetId]!.mu).a, standoff: RENDEZVOUS_STANDOFF_SOI_SHARE * soi, soi };
  }

  /** The radius of the orbit about a tiny moon: TINY_ORBIT_BAND_SHARE of the way from its highest ground to its sphere. */
  private tinyOrbitRadius(): number {
    const d = this.defs.bodies[this.targetId]!;
    const top = d.radius + (d.terrain?.maxElevation ?? 0);
    return top + TINY_ORBIT_BAND_SHARE * (this.moonOrbit().soi - top);
  }

  private rendezvousTick(): void {
    const s = this.s;
    const cur = s.patches.current[0]!;
    const orbit = this.moonOrbit();
    const none = (): number => NOTHING_FOUND;
    switch (this.rv) {
      case 0: {
        // on the hyperbola: the periapsis ON the moon's orbit (its radius, in its plane)
        this.rv = 1;
        this.cmd.setTarget({ kind: 'body', id: this.targetId });
        const onOrbit = (snap: SimSnapshot): number[] | null => {
          const p = this.planetPatch(snap.patches.planned);
          if (!p) return null;
          const rp = p.conic.p / (1 + p.conic.e);
          return [(rp - orbit.a) / 1000, (rp * v3.dot(p.conic.P, orbit.W)) / 1000];
        };
        this.note(`rendezvous: the periapsis on ${this.targetId}'s orbit (${(orbit.a / 1000).toFixed(0)} km)`);
        this.runCorrection('rendezvous-approach', (snap) => Math.hypot(...(onOrbit(snap) ?? [NOTHING_FOUND])), [onOrbit], Infinity, '', { tolerance: 1 });
        return;
      }
      case 1: {
        this.rv = 2;
        this.planCapture(this.planetId, () => this.go('cruise'));
        return;
      }
      case 2: {
        // bound about the planet: at the apoapsis, the moon's plane (the periapsis stays on the moon's orbit)
        const apo = cur.markers.find((m) => m.kind === 'apoapsis');
        if (cur.conic.e >= 1 || !apo) {
          this.fail(`not bound about ${this.planetId} for the rendezvous`);
          return;
        }
        this.rv = 3;
        const e1 = v3.normalize(v3.anyOrthogonal(orbit.W));
        const e2 = v3.cross(orbit.W, e1);
        const plane = (snap: SimSnapshot): number[] | null => {
          const p = this.planetPatch(snap.patches.planned);
          if (!p || p.afterNodeId === undefined) return null;
          const rp = p.conic.p / (1 + p.conic.e);
          const r = [(v3.dot(p.conic.W, e1) * orbit.a) / 1000, (v3.dot(p.conic.W, e2) * orbit.a) / 1000, (rp - orbit.a) / 1000];
          // after a reversal, a term that tells a reversed orbit (normal against the moon's) from a matched one
          if (reversing) r.push(((1 - v3.dot(p.conic.W, orbit.W)) * orbit.a) / 1000);
          return r;
        };
        // an orbit that runs against the moon is reversed at the apoapsis, where that is cheapest (Newton cannot leave it)
        let initial: Partial<NodeVars> = {};
        const reversing = v3.dot(cur.conic.W, orbit.W) < 0;
        if (reversing) {
          const mu = this.defs.bodies[this.planetId]!.mu;
          const ra = cur.conic.p / (1 - cur.conic.e);
          initial = { prograde: -2 * Math.sqrt(mu * (2 / ra - 1 / cur.conic.a)) };
          this.note(`rendezvous: the orbit runs against ${this.targetId}'s: reversed at the apoapsis (${(-initial.prograde!).toFixed(0)} m/s)`);
        }
        this.runCorrection('rendezvous-plane', (snap) => Math.hypot(...(plane(snap) ?? [NOTHING_FOUND])), [plane], Infinity, '', { ut: apo.ut, tolerance: 1, initial });
        return;
      }
      case 3:
      case 4: {
        // 3: phasing AT the next periapsis (it stays on the moon's orbit); 4: its trim at the phasing orbit's apoapsis.
        // Both put the moon STANDOFF ahead of the craft at the periapsis half a revolution or more after the node (the
        // moon on its osculating orbit: smooth, where the predictor's closest approach jumps between minima)
        const at = cur.markers.find((m) => m.kind === (this.rv === 3 ? 'periapsis' : 'apoapsis'));
        if (!at || cur.conic.period === null) {
          this.fail(`no ${this.rv === 3 ? 'periapsis' : 'apoapsis'} for the phasing`);
          return;
        }
        const phasing = this.rv === 3;
        const label = phasing ? 'rendezvous-phasing' : 'rendezvous-trim';
        this.rv++;
        // a minute past the apsis: a node exactly on it gives the predictor no patch after it to measure
        const ut = at.ut + RENDEZVOUS_APSIS_OFFSET;
        const M = this.bodySnap(this.targetId);
        const P = this.bodySnap(this.planetId);
        const phase = (snap: SimSnapshot): number | null => {
          const p = this.planetPatch(snap.patches.planned);
          if (!p || p.conic.period === null) return null;
          // the phasing (just past a periapsis) aims at the periapsis after next; its trim (just past the apoapsis) at the next
          let t = p.conic.tPeriapsis;
          while (t <= ut + (phasing ? 0.5 * p.conic.period : 0)) t += p.conic.period;
          const m = bodyStateAt(M, P, t).r;
          const ang = Math.atan2(v3.dot(v3.cross(p.conic.P, m), orbit.W), v3.dot(p.conic.P, m));
          return (ang * orbit.a - orbit.standoff) / 1000;
        };
        // the phasing's first guess: the period that brings the moon STANDOFF ahead after whole moon periods (Newton's
        // probes on the long capture ellipse would shift the meeting by radians)
        let initial: Partial<NodeVars> = {};
        if (phasing && M.orbit && M.orbit.period !== null) {
          const mu = this.defs.bodies[this.planetId]!.mu;
          const rp = cur.conic.p / (1 + cur.conic.e);
          const m0 = bodyStateAt(M, P, ut).r;
          const theta0 = Math.atan2(v3.dot(v3.cross(cur.conic.P, m0), orbit.W), v3.dot(cur.conic.P, m0));
          const nM = (2 * Math.PI) / M.orbit.period;
          let T = (((orbit.standoff / orbit.a - theta0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / nM;
          while (T < RENDEZVOUS_MIN_PERIOD_SHARE * M.orbit.period) T += M.orbit.period;
          const aPh = Math.cbrt(mu * (T / (2 * Math.PI)) ** 2);
          initial = { prograde: Math.sqrt(mu * (2 / rp - 1 / aPh)) - Math.sqrt(mu * (2 / rp - 1 / cur.conic.a)) };
          this.note(`rendezvous: phasing period ${(T / 3600).toFixed(2)} h (${(T / M.orbit.period).toFixed(2)} of ${this.targetId}'s), ${initial.prograde!.toFixed(1)} m/s`);
        }
        this.runCorrection(label, (snap) => Math.abs(phase(snap) ?? NOTHING_FOUND), [phase], Infinity, '', { ut, tolerance: 0.5, initial });
        return;
      }
      case 5: {
        // a quarter revolution before the meeting, a last trim on the predictor's closest approach (reliable that close;
        // the moon's osculating orbit has drifted from the ephemeris by hundreds of km over the phasing)
        if (!this.finalTrimmed) {
          const peri = cur.markers.find((m) => m.kind === 'periapsis');
          if (!peri || cur.conic.period === null) {
            this.fail('no periapsis for the meeting');
            return;
          }
          const lead = RENDEZVOUS_FINAL_TRIM_SHARE * cur.conic.period;
          if (peri.ut - s.simUt > lead + 900) {
            this.warpFor(peri.ut - lead - s.simUt);
            return;
          }
          this.finalTrimmed = true;
          const meetAt = peri.ut;
          const meet = (snap: SimSnapshot): number | null => {
            const p = this.planetPatch(snap.patches.planned);
            if (!p || p.afterNodeId === undefined) return null;
            let best: number | null = null;
            let dt = Infinity;
            for (const m of p.markers) {
              if (m.kind !== 'closestApproach' || m.value === undefined || Math.abs(m.ut - meetAt) >= dt) continue;
              dt = Math.abs(m.ut - meetAt);
              best = m.value;
            }
            return best === null ? null : (best - orbit.standoff) / 1000;
          };
          this.runCorrection('rendezvous-final-trim', (snap) => Math.abs(meet(snap) ?? NOTHING_FOUND), [meet], Infinity, '', { tolerance: 1, maxDeltaV: RENDEZVOUS_CLOSING_MAX });
          return;
        }
        // the meeting: at the closest approach, match the moon's velocity
        const cas = cur.markers.filter((m) => m.kind === 'closestApproach' && m.value !== undefined);
        if (cas.length === 0 || cur.conic.period === null) {
          this.fail(`no closest approach to ${this.targetId} for the meeting`);
          return;
        }
        const ca = cas.reduce((a, b) => (b.value! < a.value! ? b : a));
        if (ca.value! > RENDEZVOUS_MATCH_STANDOFFS * orbit.standoff) {
          if (++this.phasings > RENDEZVOUS_PHASINGS) {
            this.fail(`the rendezvous does not meet ${this.targetId}: closest approach ${(ca.value! / 1000).toFixed(1)} km after ${this.phasings - 1} phasings`);
            return;
          }
          this.note(`rendezvous: closest approach ${(ca.value! / 1000).toFixed(1)} km, too far for the match: phasing again`);
          this.rv = 3;
          this.finalTrimmed = false;
          return;
        }
        this.rv = 6;
        const craft = stateOnConic(cur.conic, ca.ut);
        const moonV = bodyStateAt(this.bodySnap(this.targetId), this.bodySnap(this.planetId), ca.ut).v;
        const dv = v3.sub(moonV, craft.v);
        const pro = v3.normalize(craft.v);
        const nrm = v3.normalize(v3.cross(craft.r, craft.v));
        const rad = v3.cross(pro, nrm);
        this.note(`rendezvous: closest approach ${(ca.value! / 1000).toFixed(1)} km in ${((ca.ut - s.simUt) / 60).toFixed(0)} min; match ${v3.len(dv).toFixed(1)} m/s`);
        this.beginManeuver({ label: 'rendezvous-match', initial: { ut: ca.ut, prograde: v3.dot(dv, pro), normal: v3.dot(dv, nrm), radial: v3.dot(dv, rad) }, then: () => this.go('cruise') });
        return;
      }
      case 6: {
        // co-orbiting outside the moon's sphere: a closing burn into it, the periapsis at the orbit radius about it
        this.rv = 7;
        this.closings++;
        const rw = this.tinyOrbitRadius();
        const close = (snap: SimSnapshot): number | null => {
          const at = periapsisAbout(snap.patches.planned, this.targetId);
          if (at !== null) return (at - rw) / 1000;
          const p = this.planetPatch(snap.patches.planned);
          let best = Infinity;
          if (p) for (const m of p.markers) if (m.kind === 'closestApproach' && m.value !== undefined) best = Math.min(best, m.value);
          return Number.isFinite(best) ? (best - rw) / 1000 : null;
        };
        this.note(`rendezvous: closing to ${(rw / 1000).toFixed(1)} km about ${this.targetId}`);
        this.runCorrection('rendezvous-closing', (snap) => Math.abs(close(snap) ?? NOTHING_FOUND), [close], Infinity, '', { ut: s.simUt + 120, tolerance: 0.1, maxDeltaV: RENDEZVOUS_CLOSING_MAX });
        return;
      }
      default: {
        // waiting for the entry into the moon's sphere; a closing burn that left it short is flown again
        const next = this.soiChangeUt(s.patches.current);
        if (next !== null) this.warpFor(next - s.simUt - 30);
        else if (this.closings < RENDEZVOUS_CLOSINGS) this.rv = 6;
        else this.fail(`no entry into the sphere of ${this.targetId} after ${this.closings} closing burns`);
      }
    }
  }
}

/** The transfer pilot for a scenario that starts in a parking orbit about the origin. */
export function createTransferPilot(defs: DefLibrary, scenario: ScenarioDef, opts: TransferPilotOptions): TransferPilot {
  return new TransferPilot(defs, scenario, opts);
}
