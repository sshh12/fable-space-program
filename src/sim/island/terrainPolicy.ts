/**
 * Deterministic terrain loading of an island and of its host (ARCHITECTURE 7.6).
 *
 * Terrain is requested only at step boundaries and only from physical triggers:
 *  - slot 'body:<island>': the island's BODY (its resident pyramid, what the stable surface is made of) while a
 *    member is within reach of the ground of an away body (./island.ts, THE GROUND), and 'far:<set>:<body>' for
 *    the objects of the clock outside an island (./far.ts);
 *  - slot 'pad' / 'vessel:<vessel>': the scenario's start state (requested by the world at creation);
 *  - slot 'impact:<vessel>': a disc of IMPACT_DISC_RADIUS at the predicted impact point of the active vessel as
 *    soon as its current trajectory has an `impact` marker, refreshed when the point moves by more than
 *    IMPACT_REFRESH_DISTANCE;
 *  - slot 'vessel:<id>': a disc of VESSEL_DISC_RADIUS under each vessel while it is in the terrain regime -
 *    below the regime's radar altitude, or below SLOW_ALTITUDE with a ground speed under SLOW_GROUND_SPEED -
 *    refreshed when its sub-point moves by more than VESSEL_REFRESH_DISTANCE. Never a disc swept along under an
 *    orbital pass.
 *
 * Every request is a `loadBody` or a `loadDisc` of the terrain authority; `pending()` is non-null while any of
 * them is in flight. A request is never in within the call that makes it (the authority answers through a
 * promise, for a body it has in memory too): whoever waits for a slot waits at the same points over an
 * authority that has the data resident as over one that reads it.
 *
 * A REQUEST THE AUTHORITY REFUSES FOR ITS BYTE BUDGET IS NO ERROR. The slot is 'refused', `refusal()` and
 * `refusals()` give the authority's own answer, and where the simulation waits for the slot (`blocking`: a body
 * a member needs, the disc under a member) `pending()` stays non-null after the refusal: a promise that settles
 * when the request is in at last. It is asked again whenever this policy lets go of a slot (memory came free),
 * and when its owner says `retry`. What a slot held is given back to the authority when the slot is dropped
 * (`drop`: a vessel gone, an impact marker gone, an island that left its body): a lazily served body no slot
 * holds any more is released there.
 *
 * A disc counts as final only once its request is in. `isFinalAt` answers "does a contact probe or a
 * low-altitude radar query at this point use final data" without touching the provider for points inside a
 * resolved disc, and asks `residency()` otherwise.
 */
import type { TerrainLoadResult, TerrainProvider } from '@/core/contracts/terrain';
import { v3, type Vec3 } from '@/core/math/vec3';

export const IMPACT_DISC_RADIUS = 3000;
export const IMPACT_REFRESH_DISTANCE = 500;
export const VESSEL_DISC_RADIUS = 1500;
export const VESSEL_REFRESH_DISTANCE = 500;
export const LOW_RADAR_ALTITUDE = 2000;
export const SLOW_ALTITUDE = 50000;
export const SLOW_GROUND_SPEED = 200;
/** Radar altitude below which warp is clamped to 1x while final data is missing, m. */
export const WARP_CLAMP_RADAR_ALTITUDE = 300;
/** Margin by which a point must lie inside a resolved disc to be known final without asking, m. */
const DISC_MARGIN = 20;
/** A refused request is asked again at every this-many-th `retry` of its owner (the owner asks at every look: a count, no clock). */
export const RETRY_EVERY = 120;

/** The authority's answer to a load that does not fit its byte budget (src/core/contracts/terrain.ts). */
export type TerrainRefusal = Extract<TerrainLoadResult, { reason: 'overBudget' }>;

/** 'loading': asked, not answered; 'in': held; 'refused': over the budget (asked again at the next chance); 'failed': an I/O error (`error`). */
export type TerrainHoldState = 'loading' | 'in' | 'refused' | 'failed';

interface Hold {
  bodyId: string;
  /** The disc the slot pins, or null: the body alone. */
  disc: { bodyRadius: number; dir: Vec3; radius: number } | null;
  state: TerrainHoldState;
  /** The simulation waits for this slot: while it is refused, `pending()` is non-null. */
  blocking: boolean;
  /** Request serial: an answer only counts for the request that is still current for the slot. */
  serial: number;
  /** The authority's last refusal of this request; null once it is in (and before any). */
  refusal: TerrainRefusal | null;
  /** `retry` calls since the request was last asked. */
  polls: number;
}

const MIB = 1024 * 1024;

/** A refusal in a sentence a session can show. */
export function refusalText(r: TerrainRefusal): string {
  const held = r.held.map((h) => h.bodyId).join(', ');
  return `Terrain memory is full: ${r.bodyId} needs ${(r.neededBytes / MIB).toFixed(1)} MiB more, ${(r.usedBytes / MIB).toFixed(0)} of ${(r.budgetBytes / MIB).toFixed(0)} MiB are in use${held ? ` (held: ${held})` : ''}`;
}

const loads = (h: Hold): number => (h.state === 'loading' ? 1 : 0);
/** Refused and waited for: also while it is being asked again. */
const blocks = (h: Hold): number => (h.blocking && (h.state === 'refused' || (h.state === 'loading' && h.refusal !== null)) ? 1 : 0);

export class TerrainPolicy {
  private readonly slots = new Map<string, Hold>();
  /** Requests in flight, and the promise that settles when none is. */
  private loading = 0;
  private waiter: Promise<void> | null = null;
  private release: (() => void) | null = null;
  private fail: ((e: unknown) => void) | null = null;
  /** Blocking slots the authority refused, and the promise that settles when all of them are in or dropped. */
  private blocked = 0;
  private blockedWaiter: Promise<void> | null = null;
  private unblock: (() => void) | null = null;
  private serial = 0;
  /** First I/O error of a request (re-thrown by the world on the next step). */
  error: unknown = null;
  /** Number of disc requests issued (diagnostics, tests). */
  requests = 0;
  /** Number of answers in which the authority refused a request for its budget (diagnostics, tests). */
  refused = 0;

  constructor(private readonly terrain: TerrainProvider) {}

  /** Throw the error of a request that failed (a host and an island ask before they advance). */
  throwIfBroken(): void {
    if (this.error !== null) throw this.error instanceof Error ? this.error : new Error(String(this.error));
  }

  /**
   * Null when nothing is outstanding. While a request is in flight: a promise that settles when every request
   * so far is answered. Else, while a blocking request stands refused: a promise that settles when it is in
   * (`refusal()` says which; a caller that must not wait for memory to come free asks that before it awaits).
   */
  pending(): Promise<void> | null {
    if (this.loading > 0) return this.waiter;
    return this.blocked > 0 ? this.blockedWaiter : null;
  }

  private load(delta: number): void {
    if (delta > 0 && this.loading === 0) {
      this.waiter = new Promise<void>((resolve, reject) => {
        this.release = resolve;
        this.fail = reject;
      });
      // The world reports the error through `error`; an un-awaited waiter must not raise an unhandled rejection.
      this.waiter.catch(() => undefined);
    }
    this.loading += delta;
    if (this.loading === 0) {
      const release = this.release;
      const fail = this.fail;
      this.release = null;
      this.fail = null;
      if (this.error !== null) fail?.(this.error);
      else release?.();
    }
  }

  private block(delta: number): void {
    if (delta > 0 && this.blocked === 0) {
      this.blockedWaiter = new Promise<void>((resolve) => {
        this.unblock = resolve;
      });
    }
    this.blocked += delta;
    if (this.blocked === 0) {
      const unblock = this.unblock;
      this.unblock = null;
      this.blockedWaiter = null;
      unblock?.();
    }
  }

  /** The counts follow a change of what is outstanding: what begins is counted before what ends, so that nobody who waits is let go between the two. */
  private shift(loading: number, blocked: number): void {
    if (blocked > 0) this.block(blocked);
    if (loading > 0) this.load(loading);
    if (loading < 0) this.load(loading);
    if (blocked < 0) this.block(blocked);
  }

  private set(h: Hold, state: TerrainHoldState, refusal: TerrainRefusal | null): void {
    const l = loads(h);
    const b = blocks(h);
    h.state = state;
    h.refusal = refusal;
    this.shift(loads(h) - l, blocks(h) - b);
  }

  /** Ask the authority for what `h` describes; its answer settles the slot while `h` is still the slot's request. */
  private issue(slot: string, h: Hold): Promise<TerrainLoadResult> {
    const serial = ++this.serial;
    h.serial = serial;
    h.polls = 0;
    this.set(h, 'loading', h.refusal);
    const p = h.disc ? this.terrain.loadDisc(h.bodyId, h.disc.dir, h.disc.radius, slot) : this.terrain.loadBody(h.bodyId, slot);
    p.then(
      (r) => {
        if (this.slots.get(slot) !== h || h.serial !== serial) return;
        if (r.ok) this.set(h, 'in', null);
        else if (r.reason === 'overBudget') {
          this.refused++;
          this.set(h, 'refused', r);
        } else this.broke(h, new Error(`terrain: slot "${slot}" was released under its own request for "${h.bodyId}" (two requesters share the slot)`));
      },
      (e: unknown) => {
        const error = e ?? new Error('terrain request failed');
        if (this.slots.get(slot) === h && h.serial === serial) this.broke(h, error);
        else if (this.error === null) this.error = error;
      },
    );
    return p;
  }

  private broke(h: Hold, e: unknown): void {
    if (this.error === null) this.error = e;
    this.set(h, 'failed', null);
  }

  private put(slot: string, bodyId: string, disc: Hold['disc'], blocking: boolean): Promise<TerrainLoadResult> {
    const old = this.slots.get(slot);
    // (Entered as answered: `issue` counts it in flight. The request it replaces is counted out after that.)
    const h: Hold = { bodyId, disc, state: 'failed', blocking, serial: 0, refusal: null, polls: 0 };
    this.slots.set(slot, h);
    const p = this.issue(slot, h);
    if (old) this.shift(-loads(old), -blocks(old));
    return p;
  }

  /**
   * Hold body `bodyId` under `slot` (its resident pyramid: the stable surface). Nothing is asked again while
   * the slot already holds that body, or waits for it.
   */
  hold(slot: string, bodyId: string, blocking = true): void {
    const cur = this.slots.get(slot);
    if (cur && cur.bodyId === bodyId && cur.disc === null && cur.state !== 'failed') {
      if (blocking && !cur.blocking) {
        const b = blocks(cur);
        cur.blocking = true;
        this.shift(0, blocks(cur) - b);
      }
      return;
    }
    void this.put(slot, bodyId, null, blocking).catch(() => undefined);
  }

  /** Request (and pin under `slot`) the disc; returns the authority's answer. */
  request(slot: string, bodyId: string, bodyRadius: number, dir: Vec3, radius: number, blocking = true): Promise<TerrainLoadResult> {
    this.requests++;
    return this.put(slot, bodyId, { bodyRadius, dir: v3.normalize(dir), radius }, blocking);
  }

  /**
   * Request the disc for `slot` unless the slot already holds a request on the same body whose centre is
   * within `refreshDistance` metres of `dir`.
   */
  track(slot: string, bodyId: string, bodyRadius: number, dir: Vec3, radius: number, refreshDistance: number, blocking = true): void {
    const cur = this.slots.get(slot);
    if (cur && cur.disc && cur.bodyId === bodyId && cur.state !== 'failed' && v3.angle(cur.disc.dir, dir) * bodyRadius <= refreshDistance) return;
    void this.request(slot, bodyId, bodyRadius, dir, radius, blocking).catch(() => undefined);
  }

  /** Where the slot's request stands; null = the slot holds nothing. */
  stateOf(slot: string): TerrainHoldState | null {
    return this.slots.get(slot)?.state ?? null;
  }

  /** The body the slot's request names; null = the slot holds nothing. */
  bodyOf(slot: string): string | null {
    return this.slots.get(slot)?.bodyId ?? null;
  }

  /** True when the slot's request for `bodyId` is in: the body's synchronous queries answer, and stay so while the slot is kept. */
  holds(slot: string, bodyId: string): boolean {
    const h = this.slots.get(slot);
    return h !== undefined && h.bodyId === bodyId && h.state === 'in';
  }

  /**
   * The owner of a refused slot looks at it again (it does at every look at its own state): the request is
   * asked again at every `RETRY_EVERY`-th look (memory may have come free elsewhere), and at once with `now`.
   */
  retry(slot: string, now = false): void {
    const h = this.slots.get(slot);
    if (!h || h.state !== 'refused') return;
    if (!now && ++h.polls < RETRY_EVERY) return;
    void this.issue(slot, h).catch(() => undefined);
  }

  /** The refusal that holds the simulation (the first blocking slot the authority refused, in the order the slots were first asked for); null = none. */
  refusal(): TerrainRefusal | null {
    if (this.blocked === 0) return null;
    for (const h of this.slots.values()) if (h.blocking && h.state === 'refused') return h.refusal;
    return null;
  }

  /**
   * Every slot that stands refused with the authority's answer; `blocking`: the simulation waits for it (false:
   * a hint's). A request that is being asked again is not listed until it is answered.
   */
  refusals(): { slot: string; refusal: TerrainRefusal; blocking: boolean }[] {
    const out: { slot: string; refusal: TerrainRefusal; blocking: boolean }[] = [];
    for (const [slot, h] of this.slots) if (h.state === 'refused' && h.refusal !== null) out.push({ slot, refusal: h.refusal, blocking: h.blocking });
    return out;
  }

  /**
   * Let go of a slot: its request is forgotten and what it held is given back to the authority (a lazily served
   * body no slot holds any more is released there). Memory came free: the refused slots are asked again.
   */
  drop(slot: string): void {
    const h = this.slots.get(slot);
    if (!h) return;
    this.slots.delete(slot);
    this.terrain.release(slot);
    this.shift(-loads(h), -blocks(h));
    for (const [other, o] of this.slots) if (o.state === 'refused') void this.issue(other, o).catch(() => undefined);
  }

  /** True when the full-detail surface at the point is built from final data. */
  isFinalAt(bodyId: string, dir: Vec3): boolean {
    for (const h of this.slots.values()) {
      const d = h.disc;
      if (d === null || h.state !== 'in' || h.bodyId !== bodyId) continue;
      if (v3.angle(d.dir, dir) * d.bodyRadius <= d.radius - DISC_MARGIN) return true;
    }
    return this.terrain.residency(bodyId, dir).complete;
  }
}
