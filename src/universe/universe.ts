/**
 * The universe: one object over the rules of docs/ARCHITECTURE.md section 5. Every method is a rule module's
 * function over the state of `UniverseCore`; nothing here decides anything itself.
 *
 * How a host uses it. Calls come in (a session opens, a pilot asks for time, an island reports, a timer is
 * due: `run()`); after each, `drainEffects()` is what the directory decided for the outside, in order
 * (stamped inputs for islands, hand-overs, clock changes, notices), and `flush()` hands the write-ahead
 * batch to the store. The host never has to call anything "often": timers act at their own up-time.
 */
import type { PadState, TimeOffer, TimeRequest } from '@/core/contracts/net';
import type { SpawnRequest } from '@/core/contracts/session';
import { cancelSpawn, flownTo, padCleared, padStates, rangeSafety, spawn, type SpawnAnswer } from './pads';
import type { RemovalReason } from '@/core/contracts/universe';
import { fallBehind, holdsAgain, rejoin, rejoinOffer } from './behind';
import { admit, beginReservation, commit, requestReservation, type ClaimAnswer } from './claims';
import { reanchor, scheduleTick } from './clock';
import { cohortClock, touchClock } from './clockPlan';
import { UniverseCore, type NewVessel, type UniverseDeps } from './core';
import { abandon, noteOutage, removeVessel, sweep, sweepDue, type SweepReport } from './expiry';
import { appeared, completeMerge, decideMerge, fenceIsland, reportIsland, splitIsland, toPassive, type VesselReport } from './islands';
import { bornInIsland, dock, undock, type BornVessel, type Piece } from './lineage';
import type { ClockRec, IslandRec, PilotRec, TimeAnswer, VehicleFacts, VesselRec } from './records';
import { connect, endSeat, seatPilot, socketBack, socketLost, type SeatAnswer } from './sessions';
import { timeRequest } from './timeRules';

export class Universe extends UniverseCore {
  constructor(deps: UniverseDeps) {
    super(deps);
  }

  // ------------------------------------------------------------------------------------- the live clock

  /**
   * The universe comes up again after a restart: the live clock stands where its persisted mapping says and
   * is HELD for the resume window (5.2: 30 s on the same build, 90 s when the build changed), so the pad
   * crowd is still one group and nobody's burn runs without them. Cohort clocks follow.
   */
  resume(liveTick: number, buildChanged: boolean): void {
    const hold = (buildChanged ? this.rules.time.resumeWindowBuildChange : this.rules.time.resumeWindow) * 1000;
    reanchor(this.live, this.up, liveTick, 0, null, null);
    this.liveHeldUntilUpMs = this.up + hold;
    this.followLive();
    this.arm('liveResume', this.liveHeldUntilUpMs, () => {
      reanchor(this.live, this.up, scheduleTick(this.live, this.up), 1, null, null);
      this.liveHeldUntilUpMs = null;
      this.followLive();
    });
  }

  private followLive(): void {
    for (const c of this.clocks.values()) {
      if (c.kind !== 'cohort') continue;
      reanchor(c, this.live.anchorUpMs, this.live.tick0 + c.leadTicks, this.live.rate, null, null);
      touchClock(this, c);
    }
    touchClock(this, this.live);
  }

  /** The cohort clock `k` buckets ahead of the live clock (5.2: rate 1, fixed, at a lead of `k x cohortBucket`). Bucket 0 is the live clock. */
  cohortClock(k: number): ClockRec {
    return cohortClock(this, k);
  }

  // ------------------------------------------------------------------------------------------- vessels

  /** Enter a passive vessel (debris that left every island, a test fixture, a restored row) and let the rules look at it. */
  addPassive(v: NewVessel, pacingClockId: string | null = null): VesselRec {
    const rec = this.addVessel(v);
    appeared(this, rec, pacingClockId);
    return rec;
  }

  remove(vesselId: string, reason: RemovalReason, now = false): 'removed' | 'deferred' | 'none' {
    const rec = this.vessels.get(vesselId);
    return rec ? removeVessel(this, rec, reason, now) : 'none';
  }

  // ------------------------------------------------------------------------------------------ sessions

  connect(accountId: string, callsign = accountId, sessionId = `s-${accountId}-${this.nextNumber()}`): PilotRec {
    return connect(this, accountId, callsign, sessionId);
  }

  socketLost(accountId: string): void {
    socketLost(this, accountId);
  }

  socketBack(accountId: string): void {
    socketBack(this, accountId);
  }

  /** An explicit leave (U16): the throttle is closed at that tick; the craft goes passive or flies on unattended. */
  leave(accountId: string): { ok: boolean; reason?: string } {
    return endSeat(this, accountId, true);
  }

  /** Take the seat of one of the account's craft (U8b). */
  attach(accountId: string, vesselId: string, clockId: string | null = null): SeatAnswer {
    const pilot = this.pilots.get(accountId);
    const rec = this.vessel(vesselId);
    if (!pilot) return { ok: false, reason: 'No session' };
    if (!rec) return { ok: false, reason: 'No such vessel' };
    return seatPilot(this, pilot, rec, clockId);
  }

  /** A `Time` message of a pilot, stamped with the tick it was pressed at (U7). */
  timeRequest(accountId: string, stampTick: number, request: TimeRequest): TimeAnswer {
    return timeRequest(this, accountId, stampTick, request);
  }

  /** A pilot gave an input (idleness of U6 counts from it; a stamp for the hold of U16). */
  noteInput(accountId: string, stampTick: number): void {
    const p = this.pilots.get(accountId);
    if (!p) return;
    // The first input of a session seated on a pad is its flying to the craft (9.4).
    if (!p.flown && p.vesselId !== null) flownTo(this, accountId);
    p.lastInputUpMs = this.up;
    if (stampTick > p.lastStampedTick) p.lastStampedTick = stampTick;
  }

  setTarget(accountId: string, vesselId: string | null): void {
    const p = this.pilots.get(accountId);
    if (p) p.target = vesselId;
  }

  abandon(accountId: string, craftId: string): boolean {
    return abandon(this, accountId, craftId);
  }

  // ------------------------------------------------------------------------------------------- islands

  report(islandId: string, epoch: number, tick: number, reports: readonly VesselReport[], thresholdWatch = false): boolean {
    return reportIsland(this, islandId, epoch, tick, reports, thresholdWatch);
  }

  admit(islandId: string, vesselId: string): ClaimAnswer {
    return admit(this, islandId, vesselId);
  }

  beginReservation(islandId: string, vesselId: string): boolean {
    return beginReservation(this, islandId, vesselId);
  }

  reserve(islandId: string, epoch: number, vesselId: string): ClaimAnswer {
    return requestReservation(this, islandId, epoch, vesselId);
  }

  commit(islandId: string, epoch: number, vesselId: string): ClaimAnswer {
    return commit(this, islandId, epoch, vesselId);
  }

  toPassive(vesselId: string): boolean {
    return toPassive(this, vesselId);
  }

  decideMerge(a: string, b: string, mergeTick: number): boolean {
    return decideMerge(this, a, b, mergeTick);
  }

  completeMerge(a: string, b: string): IslandRec | null {
    return completeMerge(this, a, b);
  }

  split(islandId: string, vesselIds: readonly string[]): IslandRec | null {
    return splitIsland(this, islandId, vesselIds);
  }

  fence(islandId: string): number | null {
    return fenceIsland(this, islandId);
  }

  born(islandId: string, v: BornVessel): VesselRec | null {
    return bornInIsland(this, islandId, v);
  }

  dock(baseId: string, otherId: string): VesselRec | null {
    return dock(this, baseId, otherId);
  }

  undock(assemblyVesselId: string, pieces: readonly Piece[], seatCraft?: (accountId: string) => string | null): VesselRec[] {
    return undock(this, assemblyVesselId, pieces, seatCraft);
  }

  /** U18: the executor of an island says what it achieves (`rate` of real time, 0 = held). */
  fallBehind(islandId: string, rate: number, why: 'overload' | 'reservation' | 'terrain' | 'pilots' | 'merge' = 'overload'): ClockRec | null {
    return fallBehind(this, islandId, rate, why);
  }

  holdsAgain(islandId: string): void {
    holdsAgain(this, islandId);
  }

  rejoinOffer(accountId: string): TimeOffer | null {
    return rejoinOffer(this, accountId);
  }

  rejoin(accountId: string): TimeAnswer {
    return rejoin(this, accountId);
  }

  /** The island of a vessel, when one holds it. */
  islandOf(vesselId: string): IslandRec | null {
    const rec = this.vessel(vesselId);
    return rec && rec.islandId !== null ? this.islands.get(rec.islandId) ?? null : null;
  }

  // ---------------------------------------------------------------------------------------------- pads

  /** A session asks to launch (5.9): seated, queued or refused. `facts`: what the host measured of the vehicle (`analyzeVehicle`). */
  spawn(accountId: string, reqId: number, request: SpawnRequest, facts: VehicleFacts): SpawnAnswer {
    return spawn(this, accountId, reqId, request, facts);
  }

  /** The session withdraws its pending spawn; false when none waits (a seat that won the race stands). */
  cancelSpawn(accountId: string): boolean {
    return cancelSpawn(this, accountId);
  }

  /** The session has flown to the craft it was seated in on a pad: `maxStay` starts (9.4). */
  flownTo(accountId: string): boolean {
    return flownTo(this, accountId);
  }

  padCleared(vesselId: string, tick: number): boolean {
    return padCleared(this, vesselId, tick);
  }

  padStates(siteId: string, facts: VehicleFacts | null = null): PadState[] {
    return padStates(this, siteId, facts);
  }

  rangeSafety(vesselId: string, altitude: number, impact: { latitude: number; longitude: number }): boolean {
    return rangeSafety(this, vesselId, altitude, impact);
  }

  // -------------------------------------------------------------------------------------------- expiry

  /** The sweep of 15.5 when it is due. A host calls this first, before it answers a request (6.2: nothing runs while nobody asks). */
  sweepIfDue(): SweepReport | null {
    return sweepDue(this) ? sweep(this) : null;
  }

  sweep(): SweepReport {
    return sweep(this);
  }

  /** The universe was down between two wall times (U19). */
  noteOutage(fromWallMs: number, toWallMs: number): boolean {
    return noteOutage(this, fromWallMs, toWallMs);
  }
}
