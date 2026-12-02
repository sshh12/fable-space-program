/**
 * The state of a universe and the plumbing every rule uses (docs/ARCHITECTURE.md 5, 6.1): the rows, the
 * clocks, the islands as the directory knows them, accounts and sessions, the timer queue on up-time, the
 * effects handed to the host and the write-ahead batch. NO RULE lives here: the rules are the modules beside
 * this file, each a set of functions over a `UniverseCore`.
 *
 * Time. `up` is the up-time the universe acts at: the injected source's, or, while `run` works through the
 * timers, the up-time each timer was due at. A timer therefore acts at its own instant whenever the host
 * gets round to calling `run`, and nothing depends on how often it does.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { WIRE_CONSTANTS, type CensusKind, type UniverseRules } from '@/core/contracts/net';
import type { DirectoryWrite, RemovalReason, UniverseStorage, UniverseTimeSource, VesselRow } from '@/core/contracts/universe';
import type { BodySystem } from '@/sim/bodies/bodySystem';
import type { CoarseHeightFn } from '@/sim/orbit';
import { makeOrbit } from '@/sim/orbit';
import { TICK_FOR_EVER, chainStateAt, createChain, extendChain, orbitClearForEver, rootPosition, rootVelocity, type ForecastChain } from '@/sim/orbit/conjunction';
import { quat } from '@/core/math/quat';
import type { Vec3 } from '@/core/math/vec3';
import { committedTick, newClock, scheduleTick } from './clock';
import { seededCraftIds, type CraftIdSource } from '@/sim/vessel';
import { TPS, VesselRec, ticksOf, type AccountRec, type ClockRec, type Craft, type DeferredAct, type Effect, type IslandRec, type PadRec, type PilotRec, type QueueEntry } from './records';
import { ruleOff } from './ruleSwitch';

/** Entries of `shellLog` kept (a cache bound, not a rule: a kept screening that is older is made again). */
const SHELL_LOG_KEPT = 4096;

export interface UniverseDeps {
  defs: DefLibrary;
  system: BodySystem;
  rules: UniverseRules;
  time: UniverseTimeSource;
  storage: UniverseStorage;
  /** The lobby's epoch: the live tick at first start (a deployment setting on the tick grid; ARCHITECTURE 5.2). */
  epochTick: number;
  /**
   * Coarse terrain height for the horizon search; absent = the reference sphere and the sea surface. It must
   * be a function of the state alone (the stable surface of the terrain authority, `stableHeightAt`): never
   * a height that depends on which tiles happen to be resident.
   */
  terrainHeight?: CoarseHeightFn | null;
  /** Issues the ids of launched craft. Default: a seeded counter per vehicle (tests and replays are reproducible). */
  craftIds?: CraftIdSource;
}

interface Timer {
  upMs: number;
  seq: number;
  key: string;
  fn: () => void;
  cancelled: boolean;
}

/** A vessel to enter the directory. `r`, `v`: BCI of `bodyId`; landed: latitude, longitude (rad), altitude (m) in `r` and a zero `v`. */
export interface NewVessel {
  id: string;
  kind: CensusKind;
  crafts: Craft[];
  tick: number;
  bodyId: string;
  landed: boolean;
  r: Vec3;
  v: Vec3;
  radius: number;
  massKg: number;
}

export class UniverseCore {
  readonly defs: DefLibrary;
  readonly system: BodySystem;
  rules: UniverseRules;
  readonly time: UniverseTimeSource;
  readonly storage: UniverseStorage;
  readonly terrainHeight: CoarseHeightFn | null;

  /** Live rows and tombstones by vessel id. */
  readonly vessels = new Map<string, VesselRec>();
  /** The ids of rows that were deleted. With the live rows and the tombstones they are every vessel id ever issued. */
  readonly goneIds = new Set<string>();
  /** Every vessel id ever issued: an id is never reused (ARCHITECTURE 3). (No second entry per live row: the row itself says that its id is taken.) */
  readonly issuedIds = { has: (id: string): boolean => this.vessels.has(id) || this.goneIds.has(id) };
  readonly clocks = new Map<string, ClockRec>();
  readonly islands = new Map<string, IslandRec>();
  readonly accounts = new Map<string, AccountRec>();
  readonly pilots = new Map<string, PilotRec>();
  /** Forecast chains and coasts that somebody needed, by vessel id (U14: lazy). */
  readonly chains = new Map<string, ForecastChain>();
  /** Acts that wait for a reserved vessel's release (U4). */
  readonly deferred = new Map<string, DeferredAct[]>();
  /** The per-body passive index: closed orbits that are clear for ever, by the body they circle. */
  readonly shells = new Map<string, Set<string>>();
  /**
   * Every row that ENTERED a shell, in order (review 1, finding 11): a screening that was kept for a trajectory
   * asks only the rows written here since (`screening.shellCandidates`). The newest `SHELL_LOG_KEPT`; a kept
   * screening older than the log is made again. Derived: empty after a restart, when nothing is kept either.
   */
  shellLog: { seq: number; id: string; bodyId: string }[] = [];
  shellSeq = 0;
  /** What the screenings have cost so far, counted (a measure for an operator and the suites; no rule reads it): rows of a shell whose band and path were asked. */
  readonly screenWork = { rowsAsked: 0 };
  /** Passive vessels whose chain can leave its first conic (a sphere of influence, a horizon), and landed ones. */
  readonly wanderers = new Set<string>();
  /** Passive vessels with a pacing clock and a horizon to watch (U13), by pacing clock id. */
  readonly fateWatch = new Map<string, Set<string>>();
  /** A removal, a fate or an attach of a vessel is in progress: no reservation is granted meanwhile (U4). */
  readonly busy = new Map<string, 'removal' | 'fate' | 'attach'>();
  /** Islands that were denied a vessel's reservation, by vessel: the copy is admitted again when it is released (U4). */
  readonly denied = new Map<string, Set<string>>();
  /** Vessels by the accounts that own a craft aboard or abandoned one while it was docked (ship slots, renewal, the pressure rule). */
  readonly owned = new Map<string, Set<string>>();
  /** Wall time of the last expiry sweep, and the total outage the deadlines were extended by, ms. */
  lastSweepWallMs: number | null = null;
  /** The pads of every site, by `site/pad`, and the launch requests that wait for one, in order of arrival (5.9). */
  readonly pads = new Map<string, PadRec>();
  queue: QueueEntry[] = [];
  /** Issues the ids of launched craft (a seeded source locally; the server's own). */
  craftIds: CraftIdSource;
  /** Link and meet prompts that wait for their answer, by prompt id; meetings fixed, by account (U8). */
  readonly pendingLinks = new Map<string, { from: string; to: string; meetTick: number | null }>();
  readonly meets = new Map<string, { with: string; tick: number }>();
  /** Count of passive rows (the cap of 15.5 counts these). */
  passiveCount = 0;

  readonly live: ClockRec;
  /** While the live clock is held in its resume window: the up-time it runs again at. */
  liveHeldUntilUpMs: number | null = null;

  effects: Effect[] = [];
  /** A host of real islands is attached (`UniverseHost`): it writes the islands' journals, in the order of its calls. */
  hostJournals = false;
  private pending: DirectoryWrite[] = [];
  private batchSeq = 0;
  private timers: Timer[] = [];
  private timerByKey = new Map<string, Timer>();
  private timerSeq = 0;
  private upOverride: number | null = null;
  private counter = 0;

  constructor(deps: UniverseDeps) {
    this.defs = deps.defs;
    this.system = deps.system;
    this.rules = deps.rules;
    this.time = deps.time;
    this.storage = deps.storage;
    // Without a state-only surface from the host, every ground-related decision (a horizon, a fate) uses the
    // TOP of the body's declared elevation range: conservative, and never a height query on a body that
    // may not be loaded.
    this.terrainHeight = deps.terrainHeight ?? ((bodyId: string): number => deps.defs.bodies[bodyId]?.terrain?.maxElevation ?? 0);
    this.craftIds = deps.craftIds ?? seededCraftIds();
    this.live = newClock('live', 'live', deps.epochTick, this.upNow(), 1, null);
    this.clocks.set(this.live.id, this.live);
    this.write({ kind: 'clock', clockId: 'live', clock: { id: 'live', kind: 'live', tick0: this.live.tick0, anchorUpMs: this.live.anchorUpMs, rate: 1, untilTick: null } });
  }

  // ------------------------------------------------------------------------------------------- time

  /** The up-time the universe acts at (see the module comment). */
  get up(): number {
    return this.upOverride ?? this.upNow();
  }

  /** U19: the base of clocks, holds, ready-checks and graces is directory UP-TIME, which stands still while the universe is down. */
  private upNow(): number {
    return ruleOff('U19.upTime') ? this.time.wallMs() : this.time.upMs();
  }

  /** U19: the base of expiry is the WALL clock. */
  get wall(): number {
    return ruleOff('U19.wall') ? this.time.upMs() : this.time.wallMs();
  }

  liveTick(): number {
    return scheduleTick(this.live, this.up);
  }

  /** The tick the members of a clock are at for every interaction: its committed tick (U7). */
  tickOf(clock: ClockRec): number {
    return committedTick(clock, this.up, this.rules);
  }

  /** A deterministic counter for the ids the directory issues itself (clocks, islands, proposals). */
  nextNumber(): number {
    return ++this.counter;
  }

  // ----------------------------------------------------------------------------------------- timers

  /** Arm (or re-arm) the timer `key` for `upMs`. */
  arm(key: string, upMs: number, fn: () => void): void {
    this.disarm(key);
    const timer: Timer = { upMs, seq: this.timerSeq++, key, fn, cancelled: false };
    this.timerByKey.set(key, timer);
    // A binary heap ordered by (upMs, seq).
    const heap = this.timers;
    heap.push(timer);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const p = heap[parent]!;
      if (p.upMs < timer.upMs || (p.upMs === timer.upMs && p.seq < timer.seq)) break;
      heap[i] = p;
      i = parent;
    }
    heap[i] = timer;
  }

  disarm(key: string): void {
    const timer = this.timerByKey.get(key);
    if (timer) {
      timer.cancelled = true;
      this.timerByKey.delete(key);
    }
  }

  isArmed(key: string): boolean {
    return this.timerByKey.has(key);
  }

  private popTimer(): Timer | null {
    const heap = this.timers;
    const top = heap[0];
    if (!top) return null;
    const last = heap.pop()!;
    if (heap.length > 0) {
      let i = 0;
      const n = heap.length;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= n) break;
        const right = child + 1;
        if (right < n) {
          const a = heap[child]!;
          const b = heap[right]!;
          if (b.upMs < a.upMs || (b.upMs === a.upMs && b.seq < a.seq)) child = right;
        }
        const c = heap[child]!;
        if (last.upMs < c.upMs || (last.upMs === c.upMs && last.seq < c.seq)) break;
        heap[i] = c;
        i = child;
      }
      heap[i] = last;
    }
    return top;
  }

  /** The up-time of the next timer; null when none is armed (the idle state of 6.2: nothing runs). */
  nextDueUpMs(): number | null {
    while (this.timers.length > 0 && this.timers[0]!.cancelled) this.popTimer();
    return this.timers[0]?.upMs ?? null;
  }

  /** Work through every timer that is due at the injected up-time, each at its own instant. */
  run(): void {
    const now = this.upNow();
    for (;;) {
      const due = this.nextDueUpMs();
      if (due === null || due > now) break;
      const timer = this.popTimer()!;
      if (this.timerByKey.get(timer.key) === timer) this.timerByKey.delete(timer.key);
      this.upOverride = Math.min(now, Math.max(timer.upMs, 0));
      try {
        timer.fn();
      } finally {
        this.upOverride = null;
      }
    }
  }

  // ------------------------------------------------------------------------------ effects and writes

  effect(e: Effect): void {
    this.effects.push(e);
  }

  /** Take what the directory decided since the last call, in order. */
  drainEffects(): Effect[] {
    const out = this.effects;
    this.effects = [];
    return out;
  }

  write(w: DirectoryWrite): void {
    this.pending.push(w);
  }

  /** Hand the pending writes to the store as one batch (the host calls it once per control tick or sooner). */
  flush(): number {
    if (this.pending.length === 0) return this.batchSeq;
    const writes = this.pending;
    this.pending = [];
    this.batchSeq++;
    this.storage.write({ seq: this.batchSeq, upMs: this.up, writes });
    return this.batchSeq;
  }

  /** The number of the batch that holds, or will hold, everything decided so far (against `storage.durableSeq`: what is not durable yet is provisional, 15.1). */
  get writeSeq(): number {
    return this.batchSeq + (this.pending.length > 0 ? 1 : 0);
  }

  get pendingWrites(): number {
    return this.pending.length;
  }

  // ---------------------------------------------------------------------------------------- vessels

  /** The row `id`, or the row that now holds what `id` named (lineage: `mergedInto`), or null. */
  vessel(id: string): VesselRec | null {
    let rec = this.vessels.get(id) ?? null;
    for (let hops = 0; rec && rec.status === 'tombstone' && rec.mergedInto !== null && hops < 64; hops++) rec = this.vessels.get(rec.mergedInto) ?? null;
    return rec;
  }

  /** The row exactly `id` (a tombstone included). */
  row(id: string): VesselRec | null {
    return this.vessels.get(id) ?? null;
  }

  /** Enter a new vessel as a passive row held by the directory. Throws when the id was ever used (ARCHITECTURE 3). */
  addVessel(v: NewVessel, wallMs = this.wall): VesselRec {
    if (this.issuedIds.has(v.id)) throw new Error(`universe: vessel id "${v.id}" was issued before (ids are never reused)`);
    const rec = new VesselRec(v.id, v.kind, v.crafts, v.tick, v.bodyId, v.radius, v.massKg);
    rec.landed = v.landed;
    rec.x = v.r.x;
    rec.y = v.r.y;
    rec.z = v.r.z;
    rec.vx = v.v.x;
    rec.vy = v.v.y;
    rec.vz = v.v.z;
    rec.expiryBaseWallMs = wallMs;
    this.vessels.set(rec.id, rec);
    this.passiveCount++;
    this.indexPassive(rec);
    this.indexOwners(rec);
    this.writeRow(rec);
    return rec;
  }

  /** Enter a row in the owner index for every account that owns or abandoned-while-docked a craft aboard. */
  indexOwners(rec: VesselRec): void {
    for (const c of rec.crafts) {
      const id = c.ownerId ?? c.abandonedBy;
      if (id === null) continue;
      // AN OWNER HAS AN ACCOUNT RECORD (review 1, finding 19's rest). A craft whose owner the directory had never
      // heard of (a vessel entered by a host, a row made before its owner's first session) read as "lapsed at 0":
      // the first sweep took it at once. The owner is on record from the moment a craft is its own, last seen now.
      if (c.ownerId !== null && !ruleOff('expiry.ownerOnRecord')) this.account(c.ownerId);
      let set = this.owned.get(id);
      if (!set) this.owned.set(id, (set = new Set()));
      set.add(rec.id);
    }
  }

  /** Take a row out of the owner index (before its crafts change, or when it goes). */
  unindexOwners(rec: VesselRec): void {
    for (const c of rec.crafts) {
      const id = c.ownerId ?? c.abandonedBy;
      if (id === null) continue;
      const set = this.owned.get(id);
      if (set) {
        set.delete(rec.id);
        if (set.size === 0) this.owned.delete(id);
      }
    }
  }

  /** Reopen a tombstone row with a new state (a craft that undocks alone gets its own row back; ARCHITECTURE 3). */
  reopen(id: string, v: Omit<NewVessel, 'id'>): VesselRec {
    const rec = this.vessels.get(id);
    if (!rec || rec.status !== 'tombstone') throw new Error(`universe: "${id}" is not a tombstone`);
    rec.status = 'passive';
    rec.kind = v.kind;
    rec.crafts = v.crafts;
    this.indexOwners(rec);
    rec.mergedInto = null;
    rec.splitInto = null;
    rec.lineageTick = null;
    this.setState(rec, v.tick, v.bodyId, v.landed, v.r, v.v);
    rec.radius = v.radius;
    rec.massKg = v.massKg;
    this.passiveCount++;
    this.indexPassive(rec);
    this.writeRow(rec);
    return rec;
  }

  /** Set the state of a row at a tick. U1: a head never decreases. */
  setState(rec: VesselRec, tick: number, bodyId: string, landed: boolean, r: Vec3, v: Vec3): void {
    if (tick < rec.headTick && !ruleOff('U1.head')) throw new Error(`universe: head of "${rec.id}" would decrease from ${rec.headTick} to ${tick} (U1)`);
    rec.headTick = tick;
    rec.bodyId = bodyId;
    rec.landed = landed;
    rec.x = r.x;
    rec.y = r.y;
    rec.z = r.z;
    rec.vx = v.x;
    rec.vy = v.y;
    rec.vz = v.z;
  }

  /** The row as it is written ahead. */
  rowOf(rec: VesselRec): VesselRow {
    return {
      vesselId: rec.id,
      kind: rec.kind,
      status: rec.status,
      holder: rec.holder,
      epoch: rec.epoch,
      headTick: rec.headTick,
      state:
        rec.status === 'tombstone'
          ? null
          : rec.landed
            ? { kind: 'landed', bodyId: rec.bodyId, latitude: rec.x, longitude: rec.y, altitude: rec.z }
            : { kind: 'conic', bodyId: rec.bodyId, r: { x: rec.x, y: rec.y, z: rec.z }, v: { x: rec.vx, y: rec.vy, z: rec.vz } },
      radius: rec.radius,
      massKg: rec.massKg,
      crafts: rec.crafts.map((c) => ({ ...c })),
      clockId: rec.clockId,
      reservation: rec.reservation ? { islandId: rec.reservation.islandId, clockId: rec.reservation.clockId, epoch: rec.reservation.epoch, committed: rec.reservation.committed } : null,
      mergedInto: rec.mergedInto,
      splitInto: rec.splitInto ? [...rec.splitInto] : null,
      lineageTick: rec.lineageTick,
      expiryBaseWallMs: rec.expiryBaseWallMs,
      expiresWallMs: rec.expiresWallMs,
    };
  }

  writeRow(rec: VesselRec): void {
    rec.revision++;
    this.write({ kind: 'vessel', row: this.rowOf(rec) });
    this.effect({ kind: 'census', vesselId: rec.id });
  }

  /** Make a row a tombstone (ARCHITECTURE 3): no state, its links and the tick of the operation. */
  entomb(rec: VesselRec, tick: number, mergedInto: string | null, splitInto: string[] | null): void {
    if (rec.status === 'passive') {
      this.passiveCount--;
      this.unindexPassive(rec);
    }
    this.leaveClock(rec);
    this.unindexOwners(rec);
    rec.status = 'tombstone';
    rec.islandId = null;
    rec.reservation = null;
    rec.mergedInto = mergedInto;
    rec.splitInto = splitInto;
    rec.lineageTick = tick;
    rec.crafts = [];
    this.chains.delete(rec.id);
    this.writeRow(rec);
  }

  /** Delete a vessel at every universe time at once, with its worldline (15.5). The id stays issued. */
  deleteRow(rec: VesselRec, reason: RemovalReason, tick: number | null): void {
    if (rec.status === 'passive') {
      this.passiveCount--;
      this.unindexPassive(rec);
    }
    this.leaveClock(rec);
    this.unindexOwners(rec);
    this.vessels.delete(rec.id);
    this.goneIds.add(rec.id);
    this.chains.delete(rec.id);
    this.deferred.delete(rec.id);
    this.write({ kind: 'removed', vesselId: rec.id, reason, wallMs: this.wall });
    // 15.5, "shown as such, with its reason" (review 1, finding 17): an owner WITHOUT a session is told when it comes
    // back. (An owner with one is told now: `vesselRemoved`.) The newest `removedShipsMax` of an account are kept.
    for (const c of rec.crafts) if (c.ownerId !== null) this.wentWhileAway(rec, c, c.ownerId, reason);
    this.effect({ kind: 'removed', vesselId: rec.id, reason, tick });
  }

  /**
   * A craft is no longer its owner's by a rule of the universe: its row was removed, or its ownership lapsed
   * (15.5: the craft is unowned from then on, and goes on its own date). When the owner has no session the
   * loss is kept for its return (`Universe.removedWhileAway`), the newest `removedShipsMax` of an account.
   */
  wentWhileAway(rec: VesselRec, craft: Craft, ownerId: string, reason: RemovalReason): void {
    if (this.pilots.has(ownerId) || ruleOff('expiry.removedList')) return;
    const list = this.account(ownerId).removedShips;
    list.push({ craftId: craft.craftId, vesselId: rec.id, name: craft.name, vehicleId: craft.vehicleId, reason, removedWallMs: this.wall });
    if (list.length > WIRE_CONSTANTS.removedShipsMax) list.splice(0, list.length - WIRE_CONSTANTS.removedShipsMax);
  }

  /** Take a vessel off the clock it is on or paced by. */
  leaveClock(rec: VesselRec): void {
    if (rec.clockId === null) return;
    this.clocks.get(rec.clockId)?.vessels.delete(rec.id);
    this.fateWatch.get(rec.clockId)?.delete(rec.id);
    rec.clockId = null;
  }

  // ------------------------------------------------------------------------------ the passive index

  /** True when the row coasts on a closed orbit that is clear for ever (a member of its body's shell set). */
  private clearOrbit(rec: VesselRec): boolean {
    if (rec.landed) return false;
    const body = this.system.body(rec.bodyId);
    return orbitClearForEver(this.system, makeOrbit(rec.bodyId, body.mu, { x: rec.x, y: rec.y, z: rec.z }, { x: rec.vx, y: rec.vy, z: rec.vz }, rec.headTick / TPS));
  }

  indexPassive(rec: VesselRec): void {
    if (this.clearOrbit(rec)) {
      let set = this.shells.get(rec.bodyId);
      if (!set) this.shells.set(rec.bodyId, (set = new Set()));
      set.add(rec.id);
      this.shellLog.push({ seq: ++this.shellSeq, id: rec.id, bodyId: rec.bodyId });
      if (this.shellLog.length > 2 * SHELL_LOG_KEPT) this.shellLog.splice(0, this.shellLog.length - SHELL_LOG_KEPT);
    } else this.wanderers.add(rec.id);
  }

  unindexPassive(rec: VesselRec): void {
    this.shells.get(rec.bodyId)?.delete(rec.id);
    this.wanderers.delete(rec.id);
  }

  // ----------------------------------------------------------------------------------------- chains

  /** The head of a row: the clock's committed tick while it cruises (it is on rails on that clock), else the stored head. */
  headOf(rec: VesselRec): number {
    if (rec.status === 'cruising' && rec.clockId !== null) {
      const clock = this.clocks.get(rec.clockId);
      if (clock) return Math.max(rec.headTick, this.tickOf(clock));
    }
    return rec.headTick;
  }

  /**
   * The coast of a row from its stored head, computed at least up to `toTick` (U14: lazily, at most
   * `forecastMaxPatches` patches). Null for a landed row and for a tombstone.
   */
  chainOf(rec: VesselRec, toTick: number): ForecastChain | null {
    if (rec.landed || rec.status === 'tombstone') return null;
    let chain = this.chains.get(rec.id);
    if (!chain || chain.headTick > rec.headTick) {
      chain = createChain({ bodyId: rec.bodyId, r: { x: rec.x, y: rec.y, z: rec.z }, v: { x: rec.vx, y: rec.vy, z: rec.vz } }, rec.headTick);
      this.chains.set(rec.id, chain);
    }
    const before = chain.patches.length;
    const beforeEnd = chain.endTick;
    extendChain(this.system, chain, toTick, { maxPatches: ruleOff('U14.cap') ? Number.MAX_SAFE_INTEGER : this.rules.time.forecastMaxPatches, terrainHeight: this.terrainHeight, lostDistance: this.rules.expiry.lostDistance });
    if (rec.status === 'passive' && (chain.patches.length !== before || chain.endTick !== beforeEnd) && !ruleOff('U14.segments')) {
      // New forecast patches are worldline segments, published with their validity (U14).
      // A closed orbit that is clear for ever is the row's own state: nothing to store beside it.
      for (let i = Math.max(0, before - 1); chain.terminal !== 'clear' && i < chain.patches.length; i++) {
        const p = chain.patches[i]!;
        this.write({ kind: 'worldline', row: { vesselId: rec.id, kind: 'forecast', bodyId: p.bodyId, fromTick: p.fromTick, toTick: Math.min(p.toTick, TICK_FOR_EVER), r: p.orbit.r0, v: p.orbit.v0, samples: null } });
      }
      this.effect({ kind: 'census', vesselId: rec.id });
    }
    return chain;
  }

  /** A commit changed the row's orbit: its forecast is discarded (U14). */
  discardChain(rec: VesselRec): void {
    if (ruleOff('U14.discard')) return;
    if (this.chains.delete(rec.id) && rec.status === 'passive') this.write({ kind: 'forecastDiscarded', vesselId: rec.id });
  }

  /**
   * Position and velocity of a row at `tick` in the root frame; null when it is not computed there (before
   * its head, past its chain). A landed row turns with its body.
   */
  stateAt(rec: VesselRec, tick: number): { r: Vec3; v: Vec3; bodyId: string } | null {
    if (rec.status === 'tombstone' || tick < rec.headTick) return null;
    if (rec.landed) {
      const body = this.system.body(rec.bodyId);
      const radius = body.radius + rec.z;
      const cl = Math.cos(rec.x);
      const fixed = { x: radius * cl * Math.cos(rec.y), y: radius * cl * Math.sin(rec.y), z: radius * Math.sin(rec.x) };
      const r = quat.rotate(this.system.orientation(rec.bodyId, tick / TPS), fixed);
      const spin = this.system.spin(rec.bodyId);
      const v = { x: spin.y * r.z - spin.z * r.y, y: spin.z * r.x - spin.x * r.z, z: spin.x * r.y - spin.y * r.x };
      return { r: rootPosition(this.system, rec.bodyId, r, tick), v: rootVelocity(this.system, rec.bodyId, v, tick), bodyId: rec.bodyId };
    }
    if (tick === rec.headTick) {
      const r = { x: rec.x, y: rec.y, z: rec.z };
      const v = { x: rec.vx, y: rec.vy, z: rec.vz };
      return { r: rootPosition(this.system, rec.bodyId, r, tick), v: rootVelocity(this.system, rec.bodyId, v, tick), bodyId: rec.bodyId };
    }
    const chain = this.chainOf(rec, tick);
    if (!chain) return null;
    const s = chainStateAt(chain, tick);
    if (!s) return null;
    return { r: rootPosition(this.system, s.bodyId, s.r, tick), v: rootVelocity(this.system, s.bodyId, s.v, tick), bodyId: s.bodyId };
  }

  /** Distance between two rows' bounding spheres' centres and their closing speed at `tick`; null when either is not computed there. */
  separation(a: VesselRec, b: VesselRec, tick: number): { distance: number; closingSpeed: number } | null {
    const sa = this.stateAt(a, tick);
    const sb = this.stateAt(b, tick);
    if (!sa || !sb) return null;
    const dx = sb.r.x - sa.r.x;
    const dy = sb.r.y - sa.r.y;
    const dz = sb.r.z - sa.r.z;
    const distance = Math.hypot(dx, dy, dz);
    const closingSpeed = distance > 0 ? -((sb.v.x - sa.v.x) * dx + (sb.v.y - sa.v.y) * dy + (sb.v.z - sa.v.z) * dz) / distance : 0;
    return { distance, closingSpeed };
  }

  // --------------------------------------------------------------------------------------- accounts

  account(id: string, callsign = id): AccountRec {
    let a = this.accounts.get(id);
    if (!a) {
      a = { id, callsign, sessions: 0, lastSessionWallMs: this.wall, links: new Set(), follow: null, timeMessageUpMs: [], cpuSpent: [], lastProposalUpMs: null, cooldowns: new Map(), pressureRetention: null, pressureAtWallMs: null, removedShips: [] };
      this.accounts.set(id, a);
    }
    return a;
  }

  callsignOf(accountId: string): string {
    return this.accounts.get(accountId)?.callsign ?? accountId;
  }

  /**
   * The pilots aboard a vessel. A pilot seated at HOLD is not aboard for any purpose of a clock (the vessel is
   * passive and the pilot is on a clock of its own); `withHolding` counts it too (a removal unseats it).
   */
  pilotsAboard(vesselId: string, withHolding = false): PilotRec[] {
    const out: PilotRec[] = [];
    for (const p of this.pilots.values()) if (p.vesselId === vesselId && (withHolding || !p.holding)) out.push(p);
    return out.sort((a, b) => (a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0));
  }

  /** U6: a bound member who gave no input for `idleTime` with a quiescent or docked vessel, or who is disconnected, does not block. */
  isIdle(accountId: string): boolean {
    const p = this.pilots.get(accountId);
    if (!p) return true;
    if (!p.connected) return true;
    if (this.up - p.lastInputUpMs < this.rules.time.idleTime * 1000) return false;
    const rec = p.vesselId !== null ? this.vessel(p.vesselId) : null;
    return !rec || !rec.integrated;
  }

  /** Owners of the owned craft of a row. */
  ownersOf(rec: VesselRec): string[] {
    const out: string[] = [];
    for (const c of rec.crafts) if (c.ownerId !== null && !out.includes(c.ownerId)) out.push(c.ownerId);
    return out;
  }

  /** The advance policy of one craft, ticks (U2): its owner's value, else the default of its kind; never past the guard band. */
  advancePolicyTicks(craft: Craft): number {
    const t = this.rules.time;
    const seconds = craft.advanceLimit ?? (craft.station ? t.advanceLimitStation : t.advanceLimitDefault);
    return ticksOf(ruleOff('U2.guard') ? seconds : Math.min(seconds, t.leadCap - t.advanceGuardBand));
  }
}
