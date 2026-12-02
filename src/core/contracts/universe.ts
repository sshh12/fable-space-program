/**
 * What the shared universe (src/universe) is given from outside, and what it hands to the roles that host it
 * (docs/ARCHITECTURE.md sections 3, 5, 6, 15). Written and owned by the `universe-directory` package.
 *
 * The universe is headless and pure: it reads no clock, starts no timer and writes no file. Everything
 * that is not a function of its own state and its arguments is INJECTED through this file:
 *
 *   UniverseTimeSource   directory up-time (the persisted counter behind the live clock; frozen while the
 *                        universe is down) and the wall clock (expiry only). A server gives its persisted
 *                        counter, a `LocalSession` and every test a counter they advance themselves.
 *   UniverseStorage      the write-ahead batch: every decision that must survive a restart leaves the
 *                        directory as a `DirectoryWrite`, in the order it was taken, and is durable when the
 *                        storage says so. No write is on the path of an input or of a reservation.
 *   The scheduler        the caller says how much up-time has passed (`StepBudget`); the universe answers
 *                        which island may be stepped to which tick (`IslandPlan`). The executors (real-time,
 *                        trailing and deferred lanes) live in server/.
 *
 * Time bases (ARCHITECTURE 3, U19): a TICK is 1/120 s of universe time; UP-TIME is in milliseconds; WALL time
 * is in milliseconds since the Unix epoch. "No such tick" is null, never Infinity (the JSON rule of net.ts).
 */
import type { BodyId, VehicleId } from './defs';
import type { CensusKind, ClockKind, ClockState, PadClass } from './net';
import { TICKS_PER_SECOND } from './net';
import type { Vec3 } from '../math/vec3';

// ------------------------------------------------------------------------------------------------ time

/**
 * The two clocks the universe cannot derive. `upMs` never decreases and does not run while the universe is
 * down (a server restores it from the store and counts on from there); `wallMs` is the wall clock and is
 * read for expiry and for the wall stamps of public documents only.
 */
export interface UniverseTimeSource {
  upMs(): number;
  wallMs(): number;
}

/**
 * The schedule of a clock, the closed form of ARCHITECTURE 5.2 that server and clients evaluate from the same
 * `ClockState`:
 *
 *   tick(up) = min(untilTick, tick0 + floor(rate x 120 x (up - anchorUpMs) / 1000))
 *
 * `up` before the anchor reads `tick0` (a schedule never runs backwards). The product is formed so that a
 * rate of 10,000,000 over a year of up-time stays inside the exact integers of a float64.
 */
export function clockTickAt(clock: Pick<ClockState, 'tick0' | 'anchorUpMs' | 'rate' | 'untilTick'>, upMs: number): number {
  const elapsed = upMs - clock.anchorUpMs;
  const run = elapsed <= 0 || clock.rate <= 0 ? 0 : Math.floor((clock.rate * TICKS_PER_SECOND * elapsed) / 1000);
  const tick = clock.tick0 + run;
  return clock.untilTick !== null && tick > clock.untilTick ? clock.untilTick : tick;
}

/**
 * The up-time at which a running schedule first reads `tick` (the inverse of `clockTickAt`, rounded up to a
 * whole millisecond); null when it never does (rate 0, or the tick lies past `untilTick`). A tick at or
 * before `tick0` is reached at the anchor.
 */
export function clockUpMsAt(clock: Pick<ClockState, 'tick0' | 'anchorUpMs' | 'rate' | 'untilTick'>, tick: number): number | null {
  if (tick <= clock.tick0) return clock.anchorUpMs;
  if (clock.rate <= 0) return null;
  if (clock.untilTick !== null && tick > clock.untilTick) return null;
  return clock.anchorUpMs + Math.ceil(((tick - clock.tick0) * 1000) / (clock.rate * TICKS_PER_SECOND));
}

// --------------------------------------------------------------------------------------------- storage

/** Who has authority over a vessel (ARCHITECTURE 5.1, 6.1): the directory itself or one island. */
export type HolderRef = { kind: 'directory' } | { kind: 'island'; islandId: string };

/** Why a vessel was removed (ARCHITECTURE 15.5). */
export type RemovalReason = 'expired' | 'limit' | 'pressure' | 'rolledBack' | 'recovered' | 'lost' | 'destroyed';

/** How a directory row stands. `tombstone`: no state, kept for lineage and its worldline (ARCHITECTURE 3). */
export type VesselStatus = 'passive' | 'attended' | 'cruising' | 'unattended' | 'reduced' | 'tombstone';

/** One craft of a row as it is stored: who owns it and what its owner allows. */
export interface CraftRow {
  craftId: string;
  /** Lineage: the craft this one left as a piece; null for a launched craft. */
  parent: string | null;
  ownerId: string | null;
  vehicleId: VehicleId;
  name: string;
  /** A command part is aboard (a ship; without one the craft is debris). */
  command: boolean;
  /** The owner marked it as a station module (U2: the longer default limit). */
  station: boolean;
  /** The owner's own advance limit, s; null = the default of the rules for its kind. */
  advanceLimit: number | null;
  /** The account that abandoned it while docked, while its assembly exists (it still counts against that account's slots, 15.5). */
  abandonedBy: string | null;
  /** Tick it joined this vessel (seniority in an assembly: the lowest is the most senior). */
  joinedTick: number;
}

/** The state of a row at its head: on a conic about a body, or at rest on one. */
export type RowState =
  | { kind: 'conic'; bodyId: BodyId; r: Vec3; v: Vec3 }
  | { kind: 'landed'; bodyId: BodyId; latitude: number; longitude: number; altitude: number };

/** A directory row as it is written ahead (ARCHITECTURE 15.2 `vessels`). */
export interface VesselRow {
  vesselId: string;
  kind: CensusKind;
  status: VesselStatus;
  holder: HolderRef;
  epoch: number;
  headTick: number;
  state: RowState | null;
  radius: number;
  massKg: number;
  crafts: CraftRow[];
  /** Clock the vessel is on (attended, cruising) or paced by (unattended, reduced); null when passive. */
  clockId: string | null;
  /** The reservation in force (U4): the island, its clock and the epoch that fences it. */
  reservation: { islandId: string; clockId: string; epoch: number; committed: boolean } | null;
  /** Tombstone links (ARCHITECTURE 3) and the tick of the operation. */
  mergedInto: string | null;
  splitInto: string[] | null;
  lineageTick: number | null;
  /** Wall time the expiry rules count from, and the removal date they give (null = not expiring). */
  expiryBaseWallMs: number;
  expiresWallMs: number | null;
}

/** One committed or forecast stretch of a worldline (ARCHITECTURE 5.1, U14). */
export interface WorldlineRow {
  vesselId: string;
  kind: 'conic' | 'arc' | 'landed' | 'forecast';
  bodyId: BodyId;
  fromTick: number;
  toTick: number;
  /** State at `fromTick` in BCI of `bodyId` (a conic or a forecast patch), or the samples of an arc as r, v triples per tick step. */
  r: Vec3;
  v: Vec3;
  samples: number[] | null;
}

/**
 * One call on an island, as the journal keeps it (ARCHITECTURE 7.2, 15.3; island-core hand-off 1.6: an island's
 * state is a function of its starting bytes and THE SEQUENCE OF CALLS). Replayed in order on the island of a
 * checkpoint, the rows after it reproduce the island hash.
 *
 *   input     a stamped input (`input`: an `IslandInput` of src/sim/island), given to `applyInput`
 *   step      single steps up to `tick` (a run of `step()` calls: one row per run)
 *   advance   ONE rails advance with the tick it LANDED on (invariant 9: where advances land is state)
 *   add       the host put a vessel in at `tick` (`input`: `{ vessel, options }`, the vessel by value in BCI
 *             of the island's body at that tick and the `AddOptions` of the call)
 *   remove    the host took a member out at `tick` (`input`: `{ vesselId, reason }`)
 *   settle    `settle(vesselId)` (`input`: `{ vesselId }`)
 *   margins   `refreshMargins()` after a change of membership between two control ticks
 *   clearing  a U5 pair switched on or off (`input`: `{ a, b, on, sinceTick }`)
 *   pose      a pose correction of a member at `tick` (`input`: `{ vesselId, r, v, q, w }`, the island's `pose`
 *             operation as it was applied, to the bit: U5's relocation at the timeout, lead decision D-U5)
 */
export interface JournalRow {
  islandId: string;
  epoch: number;
  kind: 'input' | 'advance' | 'step' | 'add' | 'remove' | 'settle' | 'margins' | 'clearing' | 'pose';
  tick: number;
  input: unknown;
}

/** Everything the directory writes ahead, in the order the decisions were taken. */
export type DirectoryWrite =
  | { kind: 'vessel'; row: VesselRow }
  | { kind: 'removed'; vesselId: string; reason: RemovalReason; wallMs: number }
  | { kind: 'worldline'; row: WorldlineRow }
  | { kind: 'forecastDiscarded'; vesselId: string }
  | { kind: 'holder'; vesselId: string; holder: HolderRef; epoch: number; tick: number }
  | { kind: 'reservation'; vesselId: string; islandId: string | null; epoch: number; tick: number; result: 'granted' | 'denied' | 'released' | 'committed' }
  | { kind: 'clock'; clock: { id: string; kind: ClockKind; tick0: number; anchorUpMs: number; rate: number; untilTick: number | null } | null; clockId: string }
  /**
   * An interval of a pad's timetable as it stands after a change (5.9, 9.4): booked, flown to, extended, cleared,
   * a grace begun or ended, ended. The fields after `ended` are what the interval's timers are made of
   * (`PadInterval` of src/universe/timetable.ts): a restored directory arms them again from the last write of
   * each interval that is not ended. An interval is identified by `(siteId, padId, vesselId)`.
   */
  | {
      kind: 'padInterval';
      siteId: string;
      padId: string;
      fromTick: number;
      toTick: number | null;
      vesselId: string | null;
      accountId: string | null;
      ended: boolean;
      clockId: string;
      phase: 'reserved' | 'occupied' | 'safing' | 'done';
      seatedUpMs: number;
      flownUpMs: number | null;
      stayDeadlineTick: number | null;
      stayExtended: boolean;
      graceUntilUpMs: number | null;
    }
  | { kind: 'account'; accountId: string; lastSessionWallMs: number; sessions: number }
  | { kind: 'journal'; row: JournalRow }
  | { kind: 'outage'; fromWallMs: number; toWallMs: number };

/**
 * The store the directory writes ahead to. `write` takes one batch in order and returns when the storage
 * has TAKEN it (an in-process store keeps it at once; a server queues it for the database);
 * `durableSeq` is the sequence number of the last batch that is durable, which is what releases
 * provisional events to clients (ARCHITECTURE 15.1).
 */
export interface UniverseStorage {
  write(batch: { seq: number; upMs: number; writes: DirectoryWrite[] }): void;
  readonly durableSeq: number;
}

// ------------------------------------------------------------------------------------------- scheduler

/** The lanes of ARCHITECTURE 6.2. */
export type Lane = 'realTime' | 'trailing' | 'deferred';

/** What the caller of the scheduler has: the up-time now. The universe never asks a clock itself. */
export interface StepBudget {
  upMs: number;
}

/**
 * RULE VALUES THAT `UniverseRules` DOES NOT HOLD YET (request universe-directory-5 asks for them as rules
 * fields in ONE further layout change of the `rules` message; the wire's codec names every field, so they
 * cannot be added from this package). A universe is given its own (`UniverseDeps.pending`); nothing in
 * src/universe states one of these numbers. (The scheduler's five numbers that stood here are rules fields
 * since 2026-12-01: `time.lagTauDivisor`, `.lagZeroTau`, `.jitterControlTicks`, `.deferredSlice`,
 * `claim.neighbourRefresh`.)
 */
export interface PendingRules {
  /**
   * 15.5, lead decision D-B: a retention the pressure rule shortens is SET AHEAD: the shortened removal time is
   * at least this long after the sweep that decides it, so every census entry and My Ships show it for that
   * long before the removal. Wall time, s. Asked for as `expiry.pressureNotice`.
   */
  pressureNotice: number;
  /** A clock at 1x that stands within this of its lead cap or its carry limit says so in `limitedBy` (decision D5). Ticks of the clock, s. Asked for as `time.limitNoticeLead`. */
  limitNoticeLead: number;
  /**
   * U10: the interval a warp is screened over is `max(screenWindowMin, rate x screenWindowPerRate)`; a fate's
   * chain is computed `screenWindowMin` ahead when its pacing clock ended or its horizon search needs more.
   * Ticks of the clock, s; and s of clock per unit of rate. Asked for as `time.screenWindowMin`, `time.screenWindowPerRate`.
   */
  screenWindowMin: number;
  screenWindowPerRate: number;
  /**
   * Review 1, finding 10 (`CensusEntry.thrusting`: "refreshed at 1 Hz and at burn end"): the census entry of a
   * vessel whose trajectory changes otherwise than by coasting is stated again at most this often, and at the
   * end of the change. Up-time, s. Asked for as `time.censusRefreshInterval` (request universe-directory-7).
   */
  censusRefreshInterval: number;
}

/** An hour of notice (lead decision D-B); a minute (decision D5); a day and 20 s per unit of rate (the first builder's values, hand-off section 8); a second (the contract's "1 Hz"). */
export const DEFAULT_PENDING_RULES: Readonly<PendingRules> = { pressureNotice: 3600, limitNoticeLead: 60, screenWindowMin: 86400, screenWindowPerRate: 20, censusRefreshInterval: 1 };

/** What the host of an island knows of it that the directory's records do not hold (the island's own state at its tick). */
export interface IslandFacts {
  /** Where the island stands. */
  tick: number;
  /** Smallest reach time to a solid vessel of another owner, s (`Island.reach`); null when there is none. */
  tau: number | null;
  /** Any member under a threshold watch (6.2). */
  thresholdWatch: boolean;
  /** Any pair in contact or in soft capture. */
  inContact: boolean;
  /** A terrain request of the island is outstanding: it holds until it is in (U18). */
  terrainPending: boolean;
  /** Something in it must be integrated at the next tick (a rails advance is not possible). */
  mustIntegrate: boolean;
}

/**
 * What one island may do now (ARCHITECTURE 6.1, 6.2). An executor steps or advances the island from `tick`
 * toward `targetTick` and never past `limitTick`; it must have reached `dueTick` by now. An island in the
 * DEFERRED lane (an un-paced run) has no schedule: `targetTick` is null, and it is stepped whenever a core is
 * free, as far as `limitTick` allows (null = nothing bounds it).
 */
export interface IslandPlan {
  islandId: string;
  clockId: string;
  epoch: number;
  lane: Lane;
  /** Where the island stands. */
  tick: number;
  /** Where its clock stands at the budget's up-time: the furthest tick it may be stepped to. Null in the deferred lane. */
  targetTick: number | null;
  /** The earliest of the pending merge tick, a hold (a reservation answer, terrain, its pilots) and `targetTick`; null = unbounded (deferred, nothing pending). */
  limitTick: number | null;
  /** The tick it must have reached now: `targetTick` less the commit lag L (6.2), never past `limitTick`. */
  dueTick: number;
  /** The commit lag in ticks: 0 in the real-time lane; at most min(lagCap, tau / lagTauDivisor) in the trailing lane. */
  lagTicks: number;
  /** How late an input may arrive and still be applied at its stamp, ticks: the jitter buffer in the real-time lane, `lagTicks` in the trailing lane. */
  acceptanceTicks: number;
  /** Smallest reach time to a solid vessel of another owner, s; null when there is none. */
  tau: number | null;
  /** Why the island is held at `limitTick`, when it is (U18). */
  heldFor: ('reservation' | 'terrain' | 'pilots' | 'merge')[];
  /** Above the rules' `physicsWarpMax`, or nothing in it needs integrating: advanced on rails. */
  rails: boolean;
  /** Above the vessel budget (7.2): it dilates (U18) and its neighbourhood is closed to new arrivals. Never a refusal. */
  overBudget: boolean;
}

/** Where an input stamped for `stampTick` is applied (ARCHITECTURE 6.2), or why it is dropped. */
export type InputAcceptance =
  | { accepted: true; appliedTick: number; retimed: boolean }
  | { accepted: false; reason: 'beyondClock' | 'unknownIsland' | 'fenced' };

/** Pads of a class and what a class may use, for the roles that plan with the timetable. */
export interface PadRef {
  siteId: string;
  padId: string;
  class: PadClass;
}
