/**
 * The client stores of a `LocalSession` (src/core/contracts/session.ts `ClientStores`; ARCHITECTURE 17.1, 21,
 * 23): what the menu, the map and the HUD read, filled from the in-process directory. A store is LAZY: the
 * session says that what it shows may have changed (`invalidate`), and the value is made again when somebody
 * asks for it, so a headless flight that reads no store pays a flag per change and nothing else. Listeners
 * are told at the session's safe points (`flush`: after a step, an advance or a command, never in the middle
 * of the directory's own work).
 *
 * Every value is JSON-shaped (the types of net.ts): no tick is Infinity or NaN; "no such tick" is null.
 */
import type { CensusEntry, CensusPatch, ExpiryView, PadState, ShipRecord } from '@/core/contracts/net';
import type { Store } from '@/core/contracts/session';
import { TICK_FOR_EVER } from '@/sim/orbit/conjunction';
import { expiryOf } from '@/universe/expiry';
import type { VesselRec } from '@/universe/records';
import { limitTickFor } from '@/universe/solid';
import type { Universe } from '@/universe/universe';

export class SessionStore<T> implements Store<T> {
  version = 0;
  private value: T | undefined;
  private stale = true;
  private told = 0;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly make: () => T) {}

  get(): T {
    if (this.stale) {
      this.value = this.make();
      this.stale = false;
    }
    return this.value as T;
  }

  /** What the store shows may have changed: a new version; the value is made again at the next `get`. */
  invalidate(): void {
    this.stale = true;
    this.version++;
  }

  /** Tell the listeners of every change since the last call (the session's safe point). */
  flush(): void {
    if (this.told === this.version) return;
    this.told = this.version;
    for (const l of [...this.listeners]) l();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** A tick as a census document carries it: a whole finite number; the largest safe integer stands for "for ever" (U14: a closed orbit clear of everything). */
const tickOf = (tick: number): number => (Number.isFinite(tick) ? Math.min(Math.round(tick), TICK_FOR_EVER) : TICK_FOR_EVER);

/**
 * The census entry of a row (13.3, 14): its craft and owners, its committed coast and forecast chain as conic
 * patches with their validity, where it rests when it is landed, the head, the horizon, the end of the
 * computed chain, its clock, its reservation, the tick a visitor may take it to, when it expires.
 * `name`: the vessel's own name when the host holds the vessel (a row's craft carry their launch names).
 */
export function censusEntryOf(u: Universe, rec: VesselRec, viewerAccountId: string, name: string | null): CensusEntry {
  const head = u.headOf(rec);
  const patches: CensusPatch[] = [];
  let horizonTick: number | null = null;
  let chainEndTick = TICK_FOR_EVER;
  // (The chain is asked for past its head only: its first patch, and whatever a viewer, a screening or a horizon search has
  // had computed further is published as it is, U14. It starts at the head: every patch of it is forecast.)
  const chain = rec.landed ? null : u.chainOf(rec, rec.headTick + 1);
  if (chain) {
    for (const p of chain.patches) patches.push({ bodyId: p.bodyId, conic: p.orbit.conic, fromTick: tickOf(p.fromTick), toTick: tickOf(p.toTick), forecast: true });
    horizonTick = chain.horizonTick !== null && Number.isFinite(chain.horizonTick) ? chain.horizonTick : null;
    chainEndTick = chain.terminal === 'clear' ? TICK_FOR_EVER : tickOf(chain.endTick);
  }
  const limit = limitTickFor(u, rec, viewerAccountId);
  return {
    vesselId: rec.id,
    craftIds: rec.crafts.map((c) => c.craftId),
    kind: rec.kind,
    name: name ?? rec.crafts[0]?.name ?? rec.id,
    vehicleId: rec.crafts[0]?.vehicleId ?? '',
    ownerIds: rec.crafts.map((c) => c.ownerId),
    ownerCallsigns: rec.crafts.map((c) => (c.ownerId === null ? null : u.callsignOf(c.ownerId))),
    bodyId: rec.bodyId,
    patches,
    landed: rec.landed ? { bodyId: rec.bodyId, latitude: rec.x, longitude: rec.y, altitude: rec.z } : null,
    headTick: head,
    horizonTick,
    chainEndTick,
    clockId: rec.status === 'passive' ? null : rec.clockId,
    reservedBy: rec.reservation ? rec.reservation.clockId : null,
    limitTick: limit !== null && Number.isFinite(limit) ? limit : null,
    radius: rec.radius,
    expiresWallMs: expiryWallMs(expiryOf(u, rec)),
    thrusting: rec.integrated,
    revision: rec.revision,
  };
}

/** The wall time a row is removed at as a document carries it: a finite number of milliseconds, or null (kept). */
export function expiryWallMs(e: ExpiryView): number | null {
  return e.atWallMs !== null && Number.isFinite(e.atWallMs) && e.atWallMs < Number.MAX_SAFE_INTEGER ? e.atWallMs : null;
}

/** The expiry of a row as My Ships shows it: the same view with a date a document can carry. */
export function expiryViewOf(u: Universe, rec: VesselRec): ExpiryView {
  const e = expiryOf(u, rec);
  return { ...e, atWallMs: expiryWallMs(e) };
}

/** What the session knows of a craft of the account beyond its row (the vessel is the session's own). */
export interface ShipFacts {
  name: string;
  situation: string;
  orbit: ShipRecord['orbit'];
  surface: ShipRecord['surface'];
  crew: number;
  deltaVRemaining: number;
  nodesSaved: number;
  flownHere: boolean;
  lastFlownWallMs: number;
}

/** One of the account's ships (My Ships, 23) from its row and what the session knows of the vessel. */
export function shipRecordOf(u: Universe, rec: VesselRec, craftId: string, accountId: string, facts: ShipFacts): ShipRecord {
  const craft = rec.crafts.find((c) => c.craftId === craftId)!;
  return {
    craftId,
    vesselId: rec.id,
    name: facts.name,
    vehicleId: craft.vehicleId,
    isAssembly: rec.crafts.filter((c) => c.parent === null).length > 1,
    members: [...new Set(rec.crafts.filter((c) => c.ownerId !== null && c.ownerId !== accountId).map((c) => u.callsignOf(c.ownerId!)))].sort(),
    situation: facts.situation,
    bodyId: rec.bodyId,
    orbit: facts.orbit,
    surface: facts.surface,
    crew: facts.crew,
    deltaVRemaining: facts.deltaVRemaining,
    lastFlownWallMs: facts.lastFlownWallMs,
    expiry: expiryViewOf(u, rec),
    nodesSaved: facts.nodesSaved,
    sessionState: facts.flownHere ? 'flownHere' : 'idle',
    flownBy: facts.flownHere ? u.callsignOf(accountId) : null,
    headTick: u.headOf(rec),
    presence: 'solid',
  };
}

/** A pad of a practice universe: free unless one of the session's own craft stands on it (Practice has its own pads: no timetable, no slots, no queue). */
export function practicePad(base: PadState, liveTick: number, occupant: { vesselId: string; accountId: string; callsign: string; flown: boolean } | null): PadState {
  if (base.state === 'closed') return { ...base, nextCohortTick: null };
  if (!occupant) return { ...base, state: 'free', accountId: null, callsign: null, vesselId: null, freeAtTick: null, nextLiveTick: liveTick, nextCohortTick: null };
  // Its own craft stands there: 'reserved' until the session has flown to it, 'occupied' after; no tick says when it leaves.
  return { ...base, state: occupant.flown ? 'occupied' : 'reserved', accountId: occupant.accountId, callsign: occupant.callsign, vesselId: occupant.vesselId, freeAtTick: null, nextLiveTick: null, nextCohortTick: null };
}
