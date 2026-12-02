/**
 * U10 in the directory: what a coasting trajectory is screened against (the solid predicate as a function
 * of time), the clearance of a clock, the arrival check of a jump (U8), and the re-screen of clearances
 * already granted when somebody commits a new conic.
 *
 * Candidates. The per-body passive index (`shells`: closed orbits clear for ever, by body) is filtered by
 * radial band before any chain is built; `wanderers` (everything whose coast can leave its first conic)
 * are always looked at. A passive vessel is screened only inside its solid window for the viewer.
 */
import { TICK_FOR_EVER, patchBand, screenChain, type ForecastChain, type ScreenCounters, type ScreenHit, type ScreenObject } from '@/sim/orbit/conjunction';
import { committedTick, limit, scheduleTick } from './clock';
import { rearmClock } from './clockPlan';
import type { UniverseCore } from './core';
import { CONTROL_TICK_STEPS } from '@/core/contracts/sim';
import { TPS, msOf, ticksOf, type ClockRec, type VesselRec } from './records';

/** One control tick, s: how far apart the rows of two vessels of one clock may stand. */
const CONTROL_SECONDS = CONTROL_TICK_STEPS / TPS;
import { ruleOff } from './ruleSwitch';
import { solidWindow, type Viewer } from './solid';

/** Periapsis and apoapsis radius of a coasting row from its state alone (no chain); `ra` is Infinity when open. */
export function bandOf(u: UniverseCore, rec: VesselRec): { rp: number; ra: number } {
  const mu = u.system.body(rec.bodyId).mu;
  const r = Math.hypot(rec.x, rec.y, rec.z);
  const v2 = rec.vx * rec.vx + rec.vy * rec.vy + rec.vz * rec.vz;
  const hx = rec.y * rec.vz - rec.z * rec.vy;
  const hy = rec.z * rec.vx - rec.x * rec.vz;
  const hz = rec.x * rec.vy - rec.y * rec.vx;
  const h2 = hx * hx + hy * hy + hz * hz;
  const energy = v2 / 2 - mu / r;
  const p = h2 / mu;
  const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h2) / (mu * mu)));
  return { rp: p / (1 + e), ra: e < 1 ? p / (1 - e) : Infinity };
}

/**
 * The objects a chain is screened against over [fromTick, toTick] for a viewer: every passive vessel that
 * is not reserved by another clock, with the ticks between which it is solid, and the other coasting
 * vessels of `clock`. `margin` widens the band filter by the largest threshold in play.
 */
export function screenObjects(u: UniverseCore, mover: VesselRec, chain: ForecastChain, clock: ClockRec | null, viewer: Viewer, fromTick: number, toTick: number, margin: number): ScreenObject[] {
  const out: ScreenObject[] = [];
  const push = (rec: VesselRec): void => {
    if (rec === mover || rec.status !== 'passive' || rec.landed) return;
    if (rec.reservation !== null && (!clock || rec.reservation.clockId !== clock.id)) return;
    if (rec.headTick > toTick) return;
    const w = solidWindow(u, rec, viewer, toTick);
    if (w.toTick < fromTick) return;
    const c = u.chainOf(rec, Math.min(toTick, w.toTick));
    if (!c) return;
    out.push({ id: rec.id, radius: rec.radius, chain: c, fromTick: rec.headTick, toTick: w.toTick });
  };
  const seenBodies = new Set<string>();
  for (const patch of chain.patches) {
    if (patch.toTick < fromTick || patch.fromTick > toTick) continue;
    const band = patchBand(patch);
    const shell = u.shells.get(patch.bodyId);
    if (!shell || seenBodies.has(patch.bodyId)) continue;
    seenBodies.add(patch.bodyId);
    for (const id of shell) {
      const rec = u.vessels.get(id);
      if (!rec || rec === mover) continue;
      const b = bandOf(u, rec);
      const reach = mover.radius + rec.radius + margin;
      if (band.rp > b.ra + reach || b.rp > band.ra + reach) continue;
      push(rec);
    }
  }
  for (const id of u.wanderers) {
    const rec = u.vessels.get(id);
    if (rec) push(rec);
  }
  if (clock) {
    for (const id of clock.vessels) {
      const rec = u.vessels.get(id);
      if (!rec || rec === mover || rec.landed || rec.integrated || rec.status === 'tombstone') continue;
      const c = u.chainOf(rec, toTick);
      if (c) out.push({ id: rec.id, radius: rec.radius, chain: c, fromTick: Math.max(fromTick, rec.headTick), toTick: TICK_FOR_EVER });
    }
  }
  return out;
}

export interface Screening {
  hits: ScreenHit[];
  /** The last tick the answer covers (a chain that could not be computed further ends it). */
  computedTo: number;
}

/** Screen one coasting vessel over [fromTick, toTick] with `margin` (U10: `encounterMargin`; U8 arrival: `jumpArrivalClearance`). */
export function screenVessel(u: UniverseCore, mover: VesselRec, clock: ClockRec | null, viewer: Viewer, fromTick: number, toTick: number, margin: number, counters?: ScreenCounters): Screening {
  const chain = u.chainOf(mover, toTick);
  if (!chain) return { hits: [], computedTo: toTick };
  const objects = screenObjects(u, mover, chain, clock, viewer, fromTick, toTick, margin);
  return screenChain(u.system, { chain, radius: mover.radius }, objects, fromTick, toTick, margin, counters);
}

/**
 * A BALLISTIC SCREENING OF ONE VESSEL AGAINST EVERYTHING THAT IS SOLID ON A CLOCK over [fromTick, toTick]
 * (review 1, findings 5 and 6): the passive vessels inside their solid windows (as `screenVessel`), the coasting
 * vessels of the clock, AND ITS VESSELS THAT ARE NOT COASTING, each on the conic of its last reported state
 * (U8 and U11 say "a ballistic screening"). `clock` is the clock the mover ARRIVES ON (the arrival of a jump
 * onto a clock, U8) or the clock it is ON (a departure, U11); the mover need not be one of its vessels.
 *
 * The vessels of a clock are first sorted out by where their rows stand (no chain is made for one that cannot
 * be reached): a vessel further away than the pair's present relative speed and the tidal difference of their
 * accelerations can close in the interval, with the margin and a control tick of slack, is not looked at.
 */
export function screenAgainstClock(u: UniverseCore, mover: VesselRec, clock: ClockRec, viewer: Viewer, fromTick: number, toTick: number, margin: number): Screening {
  const chain = u.chainOf(mover, toTick);
  if (!chain) return { hits: [], computedTo: toTick };
  const objects = screenObjects(u, mover, chain, null, viewer, fromTick, toTick, margin);
  const at = u.stateAt(mover, Math.max(fromTick, mover.headTick));
  const seconds = (toTick - fromTick) / TPS;
  for (const id of [...clock.vessels].sort()) {
    const rec = u.vessels.get(id);
    if (!rec || rec === mover || rec.landed || rec.status === 'tombstone' || rec.status === 'passive') continue;
    // (A row that stands within a control tick of the interval's beginning is read as it stands; one that is
    // further back, a vessel that cruises, is brought there on its coast.)
    const stale = fromTick - rec.headTick > CONTROL_TICK_STEPS;
    const there = u.stateAt(rec, stale ? fromTick : rec.headTick);
    if (at && there) {
      const dx = there.r.x - at.r.x;
      const dy = there.r.y - at.r.y;
      const dz = there.r.z - at.r.z;
      const distance = Math.hypot(dx, dy, dz);
      const speed = Math.hypot(there.v.x - at.v.x, there.v.y - at.v.y, there.v.z - at.v.z);
      // The rows of one clock stand within a control tick of each other; the two fall about the same body, so
      // their accelerations differ by the tide over their distance (three times mu / r^3 at most).
      const body = u.system.body(rec.bodyId);
      const radius = Math.hypot(rec.x, rec.y, rec.z);
      const tide = radius > 0 ? (3 * body.mu * distance) / (radius * radius * radius) : 0;
      // (Read as it stands, the row is up to a control tick behind the interval's beginning: it has moved that far on.)
      const behind = stale ? 0 : Math.max(0, fromTick - rec.headTick) / TPS;
      const slack = Math.hypot(there.v.x, there.v.y, there.v.z) * behind + speed * CONTROL_SECONDS;
      if (distance - speed * seconds - 0.5 * tide * seconds * seconds - slack > mover.radius + rec.radius + margin) continue;
    }
    const c = u.chainOf(rec, toTick);
    if (c) objects.push({ id: rec.id, radius: rec.radius, chain: c, fromTick: Math.max(fromTick, rec.headTick), toTick: TICK_FOR_EVER });
  }
  return screenChain(u.system, { chain, radius: mover.radius }, objects, fromTick, toTick, margin);
}

/**
 * Screen every coasting vessel of a clock over [fromTick, toTick] (U10): the first encounter of any member,
 * and the tick the screening covers.
 */
export function screenClock(u: UniverseCore, clock: ClockRec, fromTick: number, toTick: number): { first: (ScreenHit & { moverId: string }) | null; computedTo: number } {
  let first: (ScreenHit & { moverId: string }) | null = null;
  let computedTo = toTick;
  const exempt = new Set<string>();
  for (const m of clock.members.values()) {
    exempt.add(m.accountId);
    const a = u.accounts.get(m.accountId);
    if (a) for (const other of a.links) if (u.accounts.get(other)?.links.has(m.accountId)) exempt.add(other);
  }
  for (const id of [...clock.vessels].sort()) {
    const rec = u.vessels.get(id);
    if (!rec || rec.landed || rec.status === 'tombstone' || rec.status === 'passive') continue;
    const s = screenVessel(u, rec, clock, exempt, fromTick, toTick, u.rules.time.encounterMargin);
    computedTo = Math.min(computedTo, s.computedTo);
    const hit = s.hits[0];
    if (hit && (!first || hit.tick < first.tick)) first = { ...hit, moverId: id };
  }
  return { first, computedTo };
}

/**
 * A vessel has a new conic and is passive (it went passive, was released on a new orbit, or was born as
 * debris): every clearance already granted is screened against it (U10). A clock whose cleared interval it
 * crosses has its `untilTick` shortened to 10 s before the encounter, BUT NEVER TO A TICK THE CLIENT HAS
 * DISPLAYED: not earlier than the schedule's value at now plus the stop window plus one round trip. An
 * encounter before that tick is the accepted inconsistency (a) and is logged.
 */
export function rescreenAgainst(u: UniverseCore, rec: VesselRec): void {
  if (rec.status !== 'passive' || rec.landed || ruleOff('U10.rescreen')) return;
  for (const clock of u.clocks.values()) {
    if (clock.clearedTo === null || clock.rate <= u.rules.time.physicsWarpMax) continue;
    const now = committedTick(clock, u.up, u.rules);
    const until = Math.min(clock.clearedTo, clock.untilTick ?? clock.clearedTo);
    if (until <= now || rec.headTick > until) continue;
    const exempt = new Set<string>(clock.members.keys());
    const w = solidWindow(u, rec, exempt, until);
    const chain = u.chainOf(rec, Math.min(until, w.toTick));
    if (!chain) continue;
    const object: ScreenObject = { id: rec.id, radius: rec.radius, chain, fromTick: rec.headTick, toTick: w.toTick };
    let first: ScreenHit | null = null;
    for (const id of clock.vessels) {
      const mover = u.vessels.get(id);
      if (!mover || mover.landed || mover.status === 'passive' || mover.status === 'tombstone') continue;
      const moverChain = u.chainOf(mover, until);
      if (!moverChain) continue;
      const s = screenChain(u.system, { chain: moverChain, radius: mover.radius }, [object], now, until, u.rules.time.encounterMargin);
      if (s.hits[0] && (!first || s.hits[0].tick < first.tick)) first = s.hits[0];
    }
    if (!first) continue;
    const displayed = scheduleTick(clock, u.up + msOf(u.rules.time.stopWindow) + msOf(u.rules.time.roundTripAllowance));
    let stop = first.tick - ticksOf(u.rules.time.encounterLeadTime);
    if (stop < displayed && !ruleOff('U10.displayed')) {
      if (first.tick < displayed) u.effect({ kind: 'log', what: 'inconsistency-a', detail: `clock ${clock.id}: an encounter with ${rec.id} at tick ${first.tick} lies before the displayed tick ${displayed}` });
      stop = displayed;
    }
    if (clock.untilTick === null || stop < clock.untilTick) {
      clock.untilTick = stop;
      clock.untilWhy = 'encounter';
      clock.limitedBy = limit('encounter', `Encounter ahead: ${rec.id}`, [rec.id]);
      clock.revision++;
      u.effect({ kind: 'clock', clockId: clock.id });
      rearmClock(u, clock);
    }
  }
}
