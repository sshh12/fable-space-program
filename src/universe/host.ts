/**
 * UniverseHost: the directory's decisions carried out on REAL ISLANDS (docs/ARCHITECTURE.md 6.1, 6.2, 7.2,
 * 7.3). The directory (`Universe`) never steps anything; it decides and hands out effects. This host holds
 * the islands of src/sim/island behind those effects, steps them as the scheduler allows, tells the
 * directory what they did, and keeps the journal.
 *
 *   an island record of the directory   one `Island` here, made at `islandOpen`, dropped at `islandClosed`
 *   a vessel the directory holds        by value in the FAR SET of the clock that paces it (`FarSet` of
 *                                       src/sim/island): on its conic at no cost, held on its body, or, as
 *                                       debris in the air, in the Reduced tier; a ship that meets the air
 *                                       there gets an island of its own (the unattended run of U13)
 *   admit                               the vessel enters the island as an Armed copy, by value: the object
 *                                       itself for an island of its own pacing clock, a clone at the island's
 *                                       tick (state from the directory's chain) for an island of another
 *   hand-over, split, merge, to rails   the vessel moves by value between islands and the far set
 *   every stamped input                 `applyInput`, in the order the directory decided it
 *
 * FORMATION (7.3) is the host's, about every island: a member that no longer hangs together with an attended
 * member (`Island.linkedTo`: past `islandPartFactor` times the join distance) and has nothing pending or
 * burning leaves: a coasting or resting one becomes passive, debris in the air goes to the Reduced tier, a
 * ship in the air stays (it is flown at full fidelity where it is). An object of the clock inside the join
 * distance of a member (`Island.reach`, the island's own measurement) is admitted (a passive vessel: U4) or
 * absorbed (a Reduced piece: 6.2). The rule and its cadence, the control tick, are those of the single-clock
 * host this replaces, so one pilot alone makes the same calls on the island as before.
 *
 * THE JOURNAL (7.2, 15.3; island-core hand-off 1.6) is the sequence of calls on an island: every input, every
 * run of steps, every rails advance WITH THE TICK IT LANDED ON, every add, remove, settle and margin
 * refresh. `replayJournal` applies it to the island of a checkpoint and reproduces the hash.
 *
 * Nothing here reads a clock or starts a timer: the caller says how much up-time it has (`run`), or steps an
 * island itself (`step`, `advanceTo`) and moves up-time through `clockDriver`.
 *
 * THE GROUND OF AN AWAY BODY (island-core hand-off 5.6). A body outside the launch sites' systems has heights
 * only while somebody holds it: an island holds the body it is about while a member is within reach of its
 * ground, a far set while an object it paces needs it, each under a slot of its own in the host's ONE terrain
 * policy. Neither moves while what it needs is not in: `step` and `advanceTo` then answer a HELD report (the
 * tick stands, no step is counted or journaled) and `terrainPending()` is the promise to await. The executor
 * never spins on it: `run` leaves such an island where it is and `runAwaited` awaits the loader between its
 * passes. An island whose wait outlasts a pass of the executor, or whose request the provider REFUSED for its
 * byte budget, is BEHIND (U18: held for terrain; its pilots are told why, in the provider's words); every
 * other island runs on. Every island and far set the host lets go of is disposed: its slots are released.
 */
import type { ControlInputs } from '@/core/contracts/controls';
import type { SimEvent } from '@/core/contracts/sim';
import { CONTROL_TICK_STEPS } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import type { InputAcceptance, IslandFacts, IslandPlan, JournalRow, RemovalReason, StepBudget } from '@/core/contracts/universe';
import { quat, type Quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';
import {
  POSE_CORRECTION_MAX_DISTANCE,
  POSE_CORRECTION_MAX_SPEED,
  BodyFrames,
  comStateOf,
  computeRailsEvent,
  railsEventOf,
  refusalText,
  createIsland,
  decodeIsland,
  FarSet,
  orbitOf,
  railsStateAt,
  reachTime,
  setFromCom,
  TerrainPolicy,
  type AddOptions,
  type AdvanceReport,
  type AppliedOp,
  type FarObject,
  type InputReceipt,
  type Island,
  type IslandDeps,
  type IslandInput,
  type IslandMember,
  type IslandOp,
} from '@/sim/island';

/** The island's `pose` operation. */
export type PoseOp = Extract<IslandOp, { op: 'pose' }>;
import { makeOrbit, propagate } from '@/sim/orbit';
import { anyPending, cloneVessel, isControllable, structureOf, type Vessel } from '@/sim/vessel';
import { anyEngineBurning } from '@/sim/vessel/modules/engine';
import { localState } from './clockPlan';
import type { NewVessel } from './core';
import type { VesselReport } from './islands';
import type { BornVessel } from './lineage';
import { padsOf } from './pads';
import { bandOf } from './screening';
import { TPS, type Craft, type Effect, type VesselRec } from './records';
import { ruleOff } from './ruleSwitch';
import { dilationOf } from './scheduler';
import type { Universe } from './universe';

/** An input of a pilot's seat without its stamp (the host stamps it): controls, the velocity reference, a command. */
export type SeatInput = { [K in 'controls' | 'reference' | 'command']: Omit<Extract<IslandInput, { kind: K }>, 'tick' | 'accountId' | 'seq'> }['controls' | 'reference' | 'command'];

/** What became of a vessel that is gone for good. */
export interface HostFate {
  vesselId: string;
  name: string;
  /** The vessel as it was when it went (no longer anybody's). */
  vessel: Vessel | null;
  bodyId: string;
  /** Instant of the fate, s. */
  ut: number;
  /** What ended it: the simulation's own outcome, or the directory's reason (15.5). */
  reason: 'burnedUp' | 'impact' | 'destroyed' | RemovalReason;
  /** Sub-point when it went, planetocentric, rad. */
  latitude: number;
  longitude: number;
  /** Where it was when it went: a member of an island (the island's own events tell of it), or outside every island. */
  from: 'island' | 'outside';
}

/** What a host tells whoever presents it (a `LocalSession`) or sends it on (a gateway). Every member is optional. */
export interface HostListener {
  /** Events of an island's advance or of the objects of a clock outside its islands, about `bodyId`. */
  events?(source: { islandId: string | null; clockId: string; bodyId: string; tick: number }, events: readonly SimEvent[]): void;
  /** What one advance of an island did (after the host has told the directory about it). */
  advanced?(islandId: string, report: AdvanceReport, landedOnRails: boolean): void;
  /** A vessel came into being inside an island. */
  born?(islandId: string, vesselId: string, fromVesselId: string): void;
  /** A vessel is gone for good. */
  gone?(fate: HostFate): void;
  /** An island was made, or dropped. */
  islandOpened?(islandId: string, clockId: string, reason: string): void;
  islandClosed?(islandId: string): void;
  /** A pilot's input was applied (the acknowledgement of 6.2: every input with its applied tick). */
  inputApplied?(accountId: string, islandId: string, seq: number, stampTick: number, appliedTick: number): void;
  /** Everything else the directory decided (seats, clocks, notices, offers, the queue), in order. */
  effect?(effect: Effect): void;
  /** The operations of an island's report (a step, a rails advance, an input applied at once), in the island's order, each with its stamp and its vessel id: one `islandOp` each (`HostOptions.recordOps`). */
  ops?(islandId: string, ops: readonly AppliedOp[]): void;
  /** A row of an island's journal as the host writes it: every call that changes the island, in order. */
  journal?(islandId: string, row: JournalRow): void;
}

export interface HostOptions {
  universe: Universe;
  terrain: TerrainProvider;
  /** The terrain request policy every island of the host pins its discs with. Default: one of its own. */
  policy?: TerrainPolicy;
  /** Journal the operations of steps too (`Island.recordOps`): a host that sends operations to replicas. Default false. */
  recordOps?: boolean;
  /**
   * The wire's canonical form of a pose correction (`canonicalPoseOp` of src/net, which src/universe may not
   * import): a host whose operations go to replicas hands it in, and applies to its own island what a receiver
   * will hold, to the bit. Default: the pose as it is (a host without a wire).
   */
  canonicalPose?: (op: PoseOp) => PoseOp;
  /**
   * The shared-range duties of 9.4 on the islands' vessels: pad clearance, range safety, recovery of what rests
   * inside a keep-out radius. Default true; an in-process practice universe has its own pads and none of them.
   */
  padDuties?: boolean;
  /**
   * The vessel of a row the host holds nothing of (the stored blob of ARCHITECTURE 15.2 `dyn`, decoded): asked
   * for when an island must take the row's vessel in. Its pose is set from the row. Absent, or null: nothing
   * is stored, and no island takes it.
   */
  materialise?: (rec: VesselRec) => Vessel | null;
  /**
   * Whose a craft is, when the vessel itself does not say (an in-process universe of one account: everything
   * it launches and sheds is that account's). Default: the craft's own `ownerId`.
   */
  ownerOf?: (vessel: Vessel, craftId: string) => string | null;
}

/** An island on its way between two hosts (workers, shards of one build), by value at a tick boundary (7.3). */
export interface MigratingIsland {
  islandId: string;
  clockId: string;
  tick: number;
  /** The island in the island codec. */
  bytes: Uint8Array;
  /** The count of the island's operations (the wire's `islandOp.seq` goes on from it). */
  opSeq: number;
  /** What the sending host kept beside the island: the tick its control-tick work last looked at, the members whose trajectory changed since the last report, which members are copies of a vessel another clock paces, and the order its members came into being in. */
  upkeepTick: number;
  replan: string[];
  clones: string[];
  orders: [vesselId: string, order: number][];
}

/** The clear orbits about a body by cell at a tick (`UniverseHost.shellGrid`). */
interface ShellGrid {
  /** Edge of a cell, m. */
  size: number;
  /** The count of the body's clear orbits when it was made. */
  count: number;
  cells: Map<number, string[]>;
  /** Rows whose head is after the grid's tick. */
  ahead: string[];
}

/**
 * THE ISLANDS OF ONE CLOCK ABOUT ONE BODY BY CELL (ARCHITECTURE 7.3: "a coarse spatial hash of attended vessels
 * per clock"): every member where it stood when the grid was made. It is made again when an island of it
 * stands at a later tick than any did then, or the set of islands changed: once a control tick, whatever the
 * number of islands. A cell is as wide as two islands can close on each other, at twice the fastest member's
 * speed, in the time the merge rule looks ahead and in the neighbour refresh: an island whose members are all
 * outside the 27 cells about a member cannot be inside the join distance of it within that time.
 */
interface IslandGrid {
  version: number;
  /** The latest tick an island of it stood at when it was made, and how far apart in time the islands stood, s (with a control tick for those that step on before they ask). */
  maxTick: number;
  spread: number;
  /** Islands in it. */
  count: number;
  /** Edge of a cell, m; the fastest member's speed, m/s; the largest bounding radius, m. */
  size: number;
  vmax: number;
  rmax: number;
  cells: Map<number, string[]>;
}

/** Grids kept at once (a cache, not a rule: the islands of a handful of clocks about a handful of bodies refresh in one interval). */
const SHELL_GRIDS_KEPT = 16;
/** The cell index of a coordinate, clamped so that three of them make one exact number (far cells fold together: more candidates, never fewer). */
const cellOf = (x: number, size: number): number => Math.max(-32767, Math.min(32767, Math.floor(x / size)));
const cellKey = (ix: number, iy: number, iz: number): number => ((Math.max(-32767, Math.min(32767, ix)) + 32768) * 65536 + (Math.max(-32767, Math.min(32767, iy)) + 32768)) * 65536 + (Math.max(-32767, Math.min(32767, iz)) + 32768);

/** The seat of a pilot aboard a vessel that moves between islands by value. */
interface CarriedSeat {
  accountId: string;
  /** It flies the vessel (the helm): its controls are the latched ones. */
  helm: boolean;
  controls: ControlInputs;
  sasHold: Vec3 | null;
  reference: 'surface' | 'orbit';
}

/** One island as the host holds it. */
export interface HostedIsland {
  readonly id: string;
  readonly island: Island;
  clockId: string;
  /** The journal of the island since it was made, in the order of the calls. */
  readonly journal: JournalRow[];
  /** Members whose trajectory changed otherwise than by coasting since the last report. */
  readonly replan: Set<string>;
  /** Single steps made since the last journal row (they are written as one run). */
  stepRun: number;
  /** Sequence number of the next operation reported for the island (the wire's `islandOp.seq`). */
  opSeq: number;
  /** The executor found it short of its due tick: it is behind (U18) until it holds its clock again. */
  behind: boolean;
  /** The tick the host's control-tick work (the report, formation) last looked at. */
  upkeepTick: number;
  /** The executor left it waiting for the ground of a body (its own, or of an object of its clock) in its last pass. */
  terrainWait?: boolean;
  /** It is behind because it is held for terrain (U18), and the refusal its pilots were told of, if any. */
  terrainHold?: boolean;
  terrainText?: string | null;
}

export class UniverseHost {
  readonly u: Universe;
  readonly frames: BodyFrames;
  readonly policy: TerrainPolicy;
  readonly terrain: TerrainProvider;
  readonly islands = new Map<string, HostedIsland>();
  listener: HostListener = {};
  /** Further listeners beside `listener` (the assembler of the wire's messages, ./messages.ts), told after it, in order. */
  readonly taps: HostListener[] = [];
  /** The in-process owner of up-time moves it here: called when an island of `clockId` has reached `tick`, before the directory is told anything about that tick. */
  clockDriver: ((clockId: string, tick: number) => void) | null = null;
  /** The host's own reasons to keep a vessel out of the Reduced tier, beside the directory's (a session's selection). */
  protect: (vessel: Vessel) => boolean = () => false;

  private readonly recordOps: boolean;
  private readonly canonicalPose: (op: PoseOp) => PoseOp;
  private readonly padDuties: boolean;
  private readonly materialise: ((rec: VesselRec) => Vessel | null) | null;
  private readonly ownerOf: ((vessel: Vessel, craftId: string) => string | null) | null;
  private readonly fars = new Map<string, FarSet>();
  /** The clock whose far set holds a vessel the directory holds. */
  private readonly home = new Map<string, string>();
  /** The order the vessels came into being (the order of a far set and of a session's roster). */
  private readonly orders = new Map<string, number>();
  private arrivals = 0;
  /** What the far sets and the islands said since the last `settle`, to be told to the directory there. */
  private readonly deferredCalls: (() => void)[] = [];
  /** The fate the simulation gave a vessel the directory is about to remove. */
  private readonly fates = new Map<string, HostFate>();
  /** Members that left their island through the `remove` input of a removal the directory decided, until its `removed` effect. */
  private readonly departed = new Map<string, { vessel: Vessel; bodyId: string; ut: number }>();
  /** Sequence numbers of the pilots' inputs, by account. */
  private readonly inputSeq = new Map<string, number>();
  /** The neighbour lists of the islands (7.3): the passive vessels of other clocks that may come within the join distance before the next refresh. */
  private readonly neighbours = new Map<string, { tick: number; bodyId: string; ids: string[] }>();
  /** The grids of the neighbour scan (`shellGrid`), by body and grid tick. */
  private readonly shellGrids = new Map<string, ShellGrid>();
  /** The grids of the islands, by clock and body, and the count of changes to the set of islands (a grid of another count is made again). */
  private readonly islandGrids = new Map<string, IslandGrid>();
  private islandsVersion = 0;
  /** Vessels entered for a seat that the island of that seat has not taken in yet. */
  private readonly arriving = new Map<string, { vessel: Vessel; bodyId: string; tick: number; member?: AddOptions; seats?: CarriedSeat[] }>();
  /**
   * The seats of a vessel that left its island for the directory WITH ITS PILOTS ABOARD (above the physics warp
   * it cruises on rails; on its way onto another clock it goes to an island that stands at another tick): they
   * are taken again in the island it enters (6.1: a hand-over is by value; U7: it is in an island, its pilot at
   * the helm, before a control input is accepted).
   */
  private readonly carried = new Map<string, { pilot: string | null; attended: boolean; seats: CarriedSeat[] }>();
  /** The bodies that have a pad (the shared range of 9.4 is about them alone). */
  private padBodies: Set<string> | null = null;
  /** Keep every island's journal in memory (`journalOf`, `checkpoint`). A long flight that replays nothing turns it off; the rows are written to the store either way. */
  retainJournal = true;
  /** Copies of a passive vessel made for an island of another clock than the one that paces it (U4: islands of other clocks may hold copies at the same wall time). */
  private readonly clones = new WeakSet<Vessel>();
  private draining = false;

  constructor(options: HostOptions) {
    this.u = options.universe;
    this.terrain = options.terrain;
    // (The rules' lost distance: an open patch about the root is predicted that far, as the islands predict it.)
    this.frames = new BodyFrames(this.u.system, options.terrain, {}, this.u.rules.expiry.lostDistance);
    this.policy = options.policy ?? new TerrainPolicy(options.terrain);
    this.recordOps = options.recordOps ?? false;
    this.canonicalPose = options.canonicalPose ?? ((op) => op);
    this.padDuties = options.padDuties ?? true;
    this.materialise = options.materialise ?? null;
    this.ownerOf = options.ownerOf ?? null;
    this.u.hostJournals = true;
  }

  /** Tell the listener and every tap. */
  private tell<K extends keyof HostListener>(what: K, ...args: Parameters<NonNullable<HostListener[K]>>): void {
    const call = (l: HostListener): void => {
      const fn = l[what] as ((...a: unknown[]) => void) | undefined;
      if (fn) fn.apply(l, args);
    };
    call(this.listener);
    for (const tap of this.taps) call(tap);
  }

  get islandDeps(): IslandDeps {
    return { defs: this.u.defs, system: this.u.system, terrain: this.terrain, rules: this.u.rules, policy: this.policy };
  }

  // ------------------------------------------------------------------------------------ the far sets

  /** The far set of a clock: the vessels the directory holds that this clock paces, by value. */
  far(clockId: string): FarSet {
    let far = this.fars.get(clockId);
    if (!far) {
      far = new FarSet(this.frames, {
        event: (e) => this.deferredCalls.push(() => this.farEvent(clockId, e)),
        removed: (o, reason, ut) => this.farGone(o, reason, ut),
        needsRun: (o, tick) => this.deferredCalls.push(() => void this.u.fateBegan(o.vessel.id, tick)),
      }, { policy: this.policy, id: clockId });
      far.protect = (vessel) => this.protects(vessel);
      this.fars.set(clockId, far);
    }
    return far;
  }

  /** The far set that holds a vessel now, with the object; null when the host does not hold it outside an island. */
  farObject(vesselId: string): { far: FarSet; object: FarObject; clockId: string } | null {
    const clockId = this.home.get(vesselId);
    if (clockId === undefined) return null;
    const far = this.fars.get(clockId);
    const object = far?.find(vesselId) ?? null;
    return far && object ? { far, object, clockId } : null;
  }

  private protects(vessel: Vessel): boolean {
    if (this.protect(vessel)) return true;
    for (const p of this.u.pilots.values()) if (p.target === vessel.id || p.vesselId === vessel.id) return true;
    return false;
  }

  private farEvent(clockId: string, e: SimEvent): void {
    const at = this.farObject(e.vesselId);
    this.tell('events', { islandId: null, clockId, bodyId: at?.object.bodyId ?? this.u.system.rootId, tick: Math.round(e.ut * TPS) }, [e]);
  }

  private farGone(o: FarObject, reason: 'burnedUp' | 'impact', ut: number): void {
    const fate = this.fateOf(o.vessel, o.bodyId, o.vessel.r, reason, ut);
    this.fates.set(o.vessel.id, fate);
    this.deferredCalls.push(() => {
      if (this.u.remove(o.vessel.id, 'destroyed', true) === 'none') this.forget(o.vessel.id, fate);
    });
  }

  /** The order a vessel came into being in. */
  orderOf(vesselId: string): number {
    let n = this.orders.get(vesselId);
    if (n === undefined) this.orders.set(vesselId, (n = this.arrivals++));
    return n;
  }

  private inAir(bodyId: string, r: Vec3, ut: number): boolean {
    const atm = this.frames.base(bodyId).def.atmosphere;
    return atm !== null && atm !== undefined && this.frames.altitudeAt(bodyId, r, ut) < atm.simTop;
  }

  /**
   * The fate of a vessel the directory removes while the host holds it outside every island: the vessel BY VALUE
   * in its last state about its body, at an instant that state is of. At rest: where it stands (its body-fixed
   * anchor says so at any instant). On its conic: the conic's state at the tick of the removal, else at the tick
   * of the clock that paces it. In the Reduced tier: the state of its last step.
   */
  private farFate(at: { far: FarSet; object: FarObject; clockId: string }, reason: HostFate['reason'], tick: number | null): HostFate {
    const o = at.object;
    const v = o.vessel;
    if (v.hold === null && o.tier !== 'reduced' && o.orbit !== null) {
      const clock = this.u.clocks.get(at.clockId);
      const ut = (tick ?? (clock ? this.u.tickOf(clock) : o.reducedTick)) / TPS;
      const s = railsStateAt(o.orbit, ut);
      setFromCom(v, s.r, s.v);
      return this.fateOf(v, o.bodyId, v.r, reason, ut);
    }
    return this.fateOf(v, o.bodyId, v.r, reason, (o.tier === 'reduced' ? o.reducedTick : tick ?? o.reducedTick) / TPS);
  }

  private fateOf(vessel: Vessel, bodyId: string, r: Vec3, reason: HostFate['reason'], ut: number): HostFate {
    if (vessel.hold !== null && vessel.anchor !== null) {
      // Held on its body: the sub-point is the anchor's, whatever the instant.
      const f = v3.normalize(vessel.anchor.rFixed);
      return { vesselId: vessel.id, name: vessel.name, vessel, bodyId, ut, reason, latitude: Math.atan2(f.z, Math.hypot(f.x, f.y)), longitude: Math.atan2(f.y, f.x), from: 'outside' };
    }
    const fixed = quat.rotateInv(this.frames.orientAt(bodyId, ut), v3.normalize(r));
    return { vesselId: vessel.id, name: vessel.name, vessel, bodyId, ut, reason, latitude: Math.atan2(fixed.z, Math.hypot(fixed.x, fixed.y)), longitude: Math.atan2(fixed.y, fixed.x), from: 'outside' };
  }

  // ------------------------------------------------------------------------- vessels of the directory

  /** The crafts of a vessel as the directory stores them. */
  craftsOf(vessel: Vessel): Craft[] {
    const authority = isControllable(vessel);
    return vessel.crafts.map((c, i) => ({
      craftId: c.craftId,
      parent: c.parent,
      ownerId: this.ownerOf ? this.ownerOf(vessel, c.craftId) : c.ownerId,
      vehicleId: c.vehicleId,
      name: c.name,
      // Command AUTHORITY (the island's `controllable`: living crew in a command part, or remote avionics), which is
      // what tells a ship from debris for every tier (island-core, decision 24).
      command: authority && vessel.parts.some((p) => p.craft === i && p.modules.some((m) => m.type === 'command')),
      station: false,
      advanceLimit: null,
      abandonedBy: null,
      joinedTick: c.joinedTick,
    }));
  }

  /** The state of a vessel given in BCI of `bodyId` at `tick`, as a row holds it: at rest (latitude, longitude, altitude) or the centre of mass on its coast. */
  private rowState(vessel: Vessel, bodyId: string, r: Vec3, v: Vec3, tick: number): { landed: boolean; r: Vec3; v: Vec3 } {
    if (vessel.hold !== null) {
      const fixed = quat.rotateInv(this.frames.orientAt(bodyId, tick / TPS), r);
      const radius = v3.len(fixed);
      return { landed: true, r: { x: Math.asin(fixed.z / radius), y: Math.atan2(fixed.y, fixed.x), z: radius - this.frames.info(bodyId).radius }, v: { x: 0, y: 0, z: 0 } };
    }
    const com = comStateOf(vessel);
    return { landed: false, r: v3.add(r, v3.sub(com.r, vessel.r)), v: v3.add(v, v3.sub(com.v, vessel.v)) };
  }

  private kindOf(vessel: Vessel, crafts: readonly Craft[]): NewVessel['kind'] {
    if (crafts.some((c) => c.command)) return crafts.length > 1 ? 'assembly' : 'ship';
    return vessel.hold !== null ? 'wreck' : 'debris';
  }

  /**
   * A vessel enters the universe by value, held by the directory: a row at `tick` and the vessel in the far
   * set of `clockId` (the clock that will pace it; default the live clock). `vessel` is given in BCI of
   * `bodyId`. A session then takes its seat with `Universe.attach`.
   */
  enter(vessel: Vessel, bodyId: string, tick: number, clockId: string = this.u.live.id, options: { seated?: boolean } = {}): VesselRec {
    if (!(vessel.mp.mass > 0)) structureOf(vessel);
    const crafts = this.craftsOf(vessel);
    // (`seated`: the craft a session is about to be seated in is its pilot's whether or not it has authority yet.)
    if (options.seated && !crafts.some((c) => c.command)) crafts[0]!.command = true;
    const s = this.rowState(vessel, bodyId, vessel.r, vessel.v, tick);
    const rec = this.u.addPassive({ id: vessel.id, kind: this.kindOf(vessel, crafts), crafts, tick, bodyId, landed: s.landed, r: s.r, v: s.v, radius: structureOf(vessel).boundingRadius, massKg: vessel.mp.mass }, clockId);
    this.orderOf(vessel.id);
    // `seated`: the vessel goes into the island of the seat exactly as it was given (no far set touches it between).
    if (options.seated) this.arriving.set(vessel.id, { vessel, bodyId, tick });
    else {
      this.far(clockId).add(vessel, bodyId, tick, { bornTick: tick, revision: 0, orbit: null, railsEvent: null, order: this.orderOf(vessel.id) });
      this.home.set(vessel.id, clockId);
    }
    this.settle();
    return rec;
  }

  /**
   * A row the host holds no vessel for yet (a universe restored from its store, a row entered at the directory
   * alone): the vessel is asked for (`HostOptions.materialise`) and held from here like every other. Null when
   * nothing is stored of it.
   */
  private load(rec: VesselRec): { far: FarSet; object: FarObject; clockId: string } | null {
    if (rec.status === 'tombstone') return null;
    const vessel = this.materialise?.(rec) ?? null;
    if (!vessel) return null;
    if (!(vessel.mp.mass > 0)) structureOf(vessel);
    const clockId = rec.clockId ?? this.u.live.id;
    const s = this.u.stateAt(rec, rec.headTick);
    if (s) {
      const about = this.u.system.stateRoot(rec.bodyId, rec.headTick / TPS);
      if (rec.landed) {
        vessel.r = v3.sub(s.r, about.r);
        vessel.v = v3.sub(s.v, about.v);
      } else setFromCom(vessel, v3.sub(s.r, about.r), v3.sub(s.v, about.v));
    }
    this.far(clockId).add(vessel, rec.bodyId, rec.headTick, { bornTick: rec.headTick, revision: 0, orbit: null, railsEvent: null, order: this.orderOf(rec.id) });
    this.home.set(rec.id, clockId);
    return this.farObject(rec.id);
  }

  /**
   * A vessel of a row of the directory that the host holds nowhere at this moment (it was taken out of its island
   * or its far set by value) is held again in the far set of `clockId`, given in BCI of `bodyId` at `tick`. For
   * the debug mutators of an in-process session (./sessionSupport.ts); nothing of the host itself calls it.
   */
  hold(vessel: Vessel, bodyId: string, tick: number, clockId: string, from: { bornTick: number; revision: number }): FarObject {
    const o = this.far(clockId).add(vessel, bodyId, tick, { bornTick: from.bornTick, revision: from.revision, orbit: null, railsEvent: null, order: this.orderOf(vessel.id) });
    this.home.set(vessel.id, clockId);
    return o;
  }

  /** The vessel `vesselId` wherever the host holds it: in an island or in a far set. Null when it is gone. */
  vesselOf(vesselId: string): { vessel: Vessel; islandId: string | null; bodyId: string } | null {
    for (const h of this.islands.values()) {
      const m = h.island.member(vesselId);
      if (m) return { vessel: m.vessel, islandId: h.id, bodyId: h.island.bodyId };
    }
    const at = this.farObject(vesselId);
    return at ? { vessel: at.object.vessel, islandId: null, bodyId: at.object.bodyId } : null;
  }

  /** The hosted island that holds a member `vesselId`. */
  islandOfMember(vesselId: string): HostedIsland | null {
    const rec = this.u.vessels.get(vesselId);
    if (rec && rec.islandId !== null) {
      const h = this.islands.get(rec.islandId);
      if (h && h.island.member(vesselId)) return h;
    }
    for (const h of this.islands.values()) if (h.island.member(vesselId)) return h;
    return null;
  }

  // ---------------------------------------------------------------------------------------- journal

  private flushRun(h: HostedIsland): void {
    if (h.stepRun === 0) return;
    h.stepRun = 0;
    this.row(h, 'step', h.island.tick, null, false);
  }

  /**
   * The epoch at which this host holds an island: every call it makes to the directory about the island states
   * it (6.1; review 1, finding 13). In one process the host holds what the directory's record says; a shard
   * states the epoch it was handed.
   */
  epochOf(islandId: string): number {
    return this.u.islands.get(islandId)?.epoch ?? 0;
  }

  private row(h: HostedIsland, kind: JournalRow['kind'], tick: number, input: unknown, flush = true): void {
    if (flush) this.flushRun(h);
    const epoch = this.u.islands.get(h.id)?.epoch ?? 0;
    const row: JournalRow = { islandId: h.id, epoch, kind, tick, input };
    if (this.retainJournal) h.journal.push(row);
    this.u.write({ kind: 'journal', row });
    if (this.taps.length > 0) this.tell('journal', h.id, row);
  }

  private add(h: HostedIsland, vessel: Vessel, options: AddOptions): IslandMember {
    this.row(h, 'add', h.island.tick, { vessel: cloneVessel(vessel), options: { ...options } });
    // (A copy made for an island of another clock leaves the vessel itself where it is.)
    if (!this.clones.has(vessel)) this.home.delete(vessel.id);
    return h.island.add(vessel, options);
  }

  /** A checkpoint of an island: its bytes and where its journal stood (`replayJournal` goes on from there). */
  checkpoint(islandId: string): { bytes: Uint8Array; journalIndex: number; tick: number } | null {
    const h = this.islands.get(islandId);
    if (!h) return null;
    this.flushRun(h);
    return { bytes: h.island.encode(), journalIndex: h.journal.length, tick: h.island.tick };
  }

  /** The journal rows of an island from `fromIndex` on (pending steps written first). */
  journalOf(islandId: string, fromIndex = 0): JournalRow[] {
    const h = this.islands.get(islandId);
    if (!h) return [];
    this.flushRun(h);
    return h.journal.slice(fromIndex);
  }

  /**
   * The island as a session's seat and view hold it: every call that changes it is journaled (`applyInput`,
   * `settle`, `refreshMargins`); everything else is the island's own.
   */
  journaled(islandId: string): Island | null {
    const h = this.islands.get(islandId);
    if (!h) return null;
    const island = h.island;
    const bound = new Map<string | symbol, unknown>();
    bound.set('applyInput', (input: IslandInput): InputReceipt => {
      // (The row keeps the controls as they were given: the caller's object is its own to change afterwards.)
      const kept = input.kind === 'controls' && this.retainJournal ? { ...input, controls: { ...input.controls, translate: { ...input.controls.translate } }, sasHold: input.sasHold ? { ...input.sasHold } : null } : input;
      this.row(h, 'input', island.tick, kept);
      return island.applyInput(input);
    });
    bound.set('settle', (vesselId: string): void => {
      this.row(h, 'settle', island.tick, { vesselId });
      island.settle(vesselId);
    });
    bound.set('refreshMargins', (): void => {
      this.row(h, 'margins', island.tick, null);
      island.refreshMargins();
    });
    return new Proxy(island, {
      get: (target, prop) => {
        const known = bound.get(prop);
        if (known !== undefined) return known;
        const value = Reflect.get(target, prop, target) as unknown;
        if (typeof value !== 'function') return value;
        const fn = (value as (...args: unknown[]) => unknown).bind(target);
        bound.set(prop, fn);
        return fn;
      },
      set: (target, prop, value) => Reflect.set(target, prop, value, target),
    });
  }

  // ------------------------------------------------------------------------------------ the effects

  /** What the far sets said since the last call (events, fates, ships that need a run) reaches the directory and the listener, in order. */
  private farSaid(): void {
    for (let guard = 0; guard < 64 && this.deferredCalls.length > 0; guard++) {
      const calls = this.deferredCalls.splice(0);
      for (const call of calls) call();
      this.drain();
    }
  }

  /**
   * What an input of a seat that was applied at once did (a staging command's splits and events), given by
   * whoever applied it through `journaled(islandId).applyInput`: the directory learns of the vessels born.
   */
  took(islandId: string, report: AdvanceReport): void {
    const h = this.islands.get(islandId);
    if (!h) return;
    this.absorb(h, report);
    this.settle();
  }

  /** The objects of a clock that has no island to step them with: brought to `tick` (a session whose pilot's vessel is gone goes on with its clock). */
  tickFar(clockId: string, tick: number, rails: boolean): void {
    const far = this.far(clockId);
    // (An object that waits for its body holds the clock that paces it: 5.6, rule 6.)
    if (far.terrainHeld()) return;
    if (rails) far.advanceTo(tick);
    else far.step(tick);
    this.clockDriver?.(clockId, tick);
    this.farSaid();
    far.stampAges(tick);
    if (rails || tick % CONTROL_TICK_STEPS === 0) {
      this.reportFar(clockId, tick);
      far.compact();
    }
    this.settle();
  }

  /** Tell the directory what the far sets and the islands said, run its timers, and carry out what it decided. */
  settle(): void {
    for (let guard = 0; guard < 1024; guard++) {
      const calls = this.deferredCalls.splice(0);
      for (const call of calls) call();
      this.u.run();
      const drained = this.drain();
      if (calls.length === 0 && !drained && this.deferredCalls.length === 0) return;
    }
    throw new Error('universe host: the effects of the directory did not settle');
  }

  /** Carry out everything the directory has decided since the last call, in order. True when there was anything. */
  drain(): boolean {
    if (this.draining) return false;
    this.draining = true;
    let any = false;
    try {
      for (;;) {
        const effects = this.u.drainEffects();
        if (effects.length === 0) break;
        any = true;
        for (const e of effects) this.exec(e);
      }
    } finally {
      this.draining = false;
    }
    return any;
  }

  private exec(e: Effect): void {
    const u = this.u;
    switch (e.kind) {
      case 'islandOpen': {
        const rec = u.islands.get(e.islandId);
        const clock = u.clocks.get(e.clockId);
        // The body of the island is the body its first vessel is about where the host holds it.
        let bodyId = rec?.bodyId ?? u.system.rootId;
        for (const id of e.vesselIds) {
          const arriving = this.arriving.get(id);
          if (arriving) {
            bodyId = arriving.bodyId;
            break;
          }
          const at = this.farObject(id);
          if (at) {
            at.far.sync(at.object, e.tick);
            bodyId = at.object.bodyId;
            break;
          }
          const from = this.islandOfMember(id);
          if (from) {
            bodyId = from.island.bodyId;
            break;
          }
        }
        if (rec) rec.bodyId = bodyId;
        const island = createIsland(this.islandDeps, { id: e.islandId, tick: e.tick, bodyId, rate: clock ? Math.min(clock.rate, u.rules.time.physicsWarpMax) : 1 });
        island.recordOps = this.recordOps;
        const h: HostedIsland = { id: e.islandId, island, clockId: e.clockId, journal: [], replan: new Set(), stepRun: 0, opSeq: 0, behind: false, upkeepTick: -1, terrainWait: false, terrainHold: false, terrainText: null };
        this.islands.set(h.id, h);
        this.islandsVersion++;
        for (const id of e.vesselIds) this.moveIn(h, id, e.tick);
        island.refreshMargins();
        this.row(h, 'margins', island.tick, null);
        this.tell('islandOpened', h.id, h.clockId, e.reason);
        return;
      }
      case 'islandClosed': {
        const h = this.islands.get(e.islandId);
        if (!h) return;
        // What is still in it are copies whose release the dissolved island was not told of: they go back as they came.
        for (const m of h.island.members.slice()) this.giveBack(h, m.vessel.id);
        this.flushRun(h);
        // Let go: the island gives back the body and the discs it held (island-core 5.6, rule 5).
        h.island.dispose();
        this.islands.delete(h.id);
        this.islandsVersion++;
        this.neighbours.delete(h.id);
        this.tell('islandClosed', h.id);
        return;
      }
      case 'handover': {
        if (e.to.kind === 'island') {
          const h = this.islands.get(e.to.islandId);
          // (At `islandOpen` the island does not exist yet: its vessels move in there.)
          if (h && !h.island.member(e.vesselId)) this.moveIn(h, e.vesselId, e.tick);
          else if (h) this.committed(h, e.vesselId);
          return;
        }
        const from = e.from.kind === 'island' ? this.islands.get(e.from.islandId) : null;
        if (from && from.island.member(e.vesselId)) {
          this.carry(from.island, e.vesselId);
          this.moveOut(from, e.vesselId);
        }
        return;
      }
      case 'admit': {
        const h = this.islands.get(e.islandId);
        if (h) this.admitCopy(h, e.vesselId, e.admittedFromHead);
        return;
      }
      case 'absorbed': {
        const h = this.islands.get(e.islandId);
        if (h && !h.island.member(e.vesselId)) this.moveIn(h, e.vesselId, e.tick);
        return;
      }
      case 'reduced': {
        // From an island: the hand-over put it in the far set, which flies debris in the air in its Reduced tier.
        // A passive vessel whose fate began: its far set brings it to the tick, and flies it from its own event.
        const at = this.farObject(e.vesselId);
        if (at) {
          this.rehome(e.vesselId, e.clockId);
          const now = this.farObject(e.vesselId);
          if (now) now.far.sync(now.object, e.tick);
        }
        return;
      }
      case 'paced': {
        if (e.clockId !== null) this.rehome(e.vesselId, e.clockId);
        return;
      }
      case 'islandInput': {
        const h = this.islands.get(e.islandId);
        if (!h) return;
        const input = e.input;
        if (input.kind === 'remove') {
          // (Reading the member brings an Armed one to the tick: the vessel that leaves is the vessel of this tick.)
          const m = h.island.member(input.vesselId);
          if (!m) return;
          const left = { vessel: m.vessel, bornTick: m.bornTick, revision: m.revision, orbit: m.orbit, railsEvent: m.railsEvent, pilot: m.pilot, attended: m.attended, seats: this.seatsOf(h.island, input.vesselId) };
          this.row(h, 'input', h.island.tick, input);
          const receipt = h.island.applyInput(input);
          if (receipt.report) this.absorb(h, receipt.report);
          h.replan.delete(input.vesselId);
          // The row is still there: the vessel only left THIS island (a copy denied or released, a vessel that
          // moves to another clock). The vessel itself goes back to the far set of the clock that paces it; a
          // copy made for this island is dropped. A row that is gone is a vessel that is gone.
          const row = u.vessels.get(input.vesselId);
          // The row is gone: the directory removed the vessel by a rule of its own (an expired fragment, `lost`, a
          // roll-back, a recovery). What left is kept for the `removed` effect that follows: the fate carries it.
          if (!row && !this.clones.has(left.vessel)) this.departed.set(input.vesselId, { vessel: left.vessel, bodyId: h.island.bodyId, ut: h.island.ut });
          const next = row && row.islandId !== null && row.islandId !== h.id ? u.islands.get(row.islandId) : null;
          if (row && next && next.lastReportTick === h.island.tick && !this.clones.has(left.vessel) && (row.status === 'attended' || row.status === 'unattended')) {
            // ON ITS WAY TO ANOTHER ISLAND AT THIS VERY TICK (a fork, a jump onto a clock of this tick): by value, exactly
            // as it is. No far set touches it between: a member under thrust stays integrated, its engines, its
            // attitude and its timers go on to the tick, and the pilots aboard keep their seats and what they latched.
            // (The tick the other island STANDS at, as it last said: after a fork that jumps in the same request the
            // directory holds the new island at the tick of the jump already, and it opens at this one. Its pilot
            // lands seated: `land`.)
            this.arriving.set(input.vesselId, {
              vessel: left.vessel,
              bodyId: h.island.bodyId,
              tick: h.island.tick,
              member: { bornTick: left.bornTick, revision: left.revision, conic: left.orbit ? { orbit: left.orbit, event: left.railsEvent } : undefined, ...(left.pilot !== null ? { pilot: left.pilot } : {}), ...(left.attended ? { attended: true } : {}) },
              seats: left.seats,
            });
          } else if (row && !this.clones.has(left.vessel) && !this.farObject(input.vesselId)) {
            const clockId = row.clockId ?? (row.status === 'passive' ? u.live.id : h.clockId);
            this.far(clockId).add(left.vessel, h.island.bodyId, h.island.tick, { bornTick: left.bornTick, revision: left.revision, orbit: left.orbit, railsEvent: left.railsEvent, order: this.orderOf(input.vesselId) });
            this.home.set(input.vesselId, clockId);
            // On its way to an island that stands at ANOTHER tick (a jump onto a clock): its pilots stay aboard.
            if (left.seats.length > 0 && (row.status === 'attended' || row.status === 'cruising')) this.carried.set(input.vesselId, { pilot: left.pilot, attended: left.attended, seats: left.seats });
          }
          h.island.refreshMargins();
          this.row(h, 'margins', h.island.tick, null);
          return;
        }
        if (input.kind === 'reservation' && !h.island.member(input.vesselId)) return;
        this.row(h, 'input', h.island.tick, input);
        const receipt = h.island.applyInput(input);
        if (receipt.report) this.absorb(h, receipt.report);
        return;
      }
      case 'clearing': {
        const h = this.islands.get(e.islandId);
        if (!h || !h.island.member(e.a) || !h.island.member(e.b)) return;
        this.row(h, 'clearing', h.island.tick, { a: e.a, b: e.b, on: e.on, sinceTick: e.tick });
        h.island.setClearing({ a: e.a, b: e.b, sinceTick: e.tick }, e.on);
        this.tell('effect', e);
        return;
      }
      case 'relocate': {
        // U5 AT THE TIMEOUT (lead decision D-U5): the later arrival is moved to clearance. The island's own `pose`
        // operation carries it: stamped at the island's tick, journaled as applied (a replay makes the same move)
        // and reported with the island's operations (a replica is sent it as an `islandOp`). A pose correction is
        // bounded (`POSE_CORRECTION_MAX_DISTANCE`, `_SPEED`): a longer move is made in equal parts, all at this tick.
        const h = this.islands.get(e.islandId);
        const m = h?.island.member(e.vesselId);
        if (!h || !m) return;
        const parts = Math.max(1, Math.ceil(v3.len(e.dr) / POSE_CORRECTION_MAX_DISTANCE), Math.ceil(v3.len(e.dv) / POSE_CORRECTION_MAX_SPEED));
        const r0 = v3.clone(m.vessel.r);
        const v0 = v3.clone(m.vessel.v);
        // (An operation applied between two advances is in no report of the island: its caller reports it, with the stamp it was applied at.)
        const applied: AppliedOp[] = [];
        for (let k = 1; k <= parts; k++) {
          const now = h.island.member(e.vesselId)!;
          const pose = this.canonicalPose({ op: 'pose', slot: now.slot, r: v3.addScaled(r0, e.dr, k / parts), v: v3.addScaled(v0, e.dv, k / parts), q: { ...now.vessel.q }, w: v3.clone(now.vessel.w) });
          this.row(h, 'pose', h.island.tick, { vesselId: e.vesselId, r: pose.r, v: pose.v, q: pose.q, w: pose.w });
          applied.push({ tick: h.island.tick, vesselId: e.vesselId, body: pose, checksum: h.island.applyOp(pose) });
        }
        this.tell('ops', h.id, applied);
        h.replan.add(e.vesselId);
        this.tell('effect', e);
        return;
      }
      case 'removed': {
        const known = this.fates.get(e.vesselId);
        this.fates.delete(e.vesselId);
        let fate = known ?? null;
        const h = this.islandOfMember(e.vesselId);
        if (h) {
          const m = h.island.member(e.vesselId)!;
          const s = h.island.stateOf(e.vesselId)!;
          fate ??= this.fateOf(m.vessel, h.island.bodyId, s.r, e.reason, h.island.ut);
          this.row(h, 'remove', h.island.tick, { vesselId: e.vesselId, reason: 'removed' });
          h.island.remove(e.vesselId, 'removed');
        }
        const left = this.departed.get(e.vesselId);
        if (left) {
          this.departed.delete(e.vesselId);
          fate ??= { ...this.fateOf(left.vessel, left.bodyId, left.vessel.r, e.reason, left.ut), from: 'island' };
        }
        const at = this.farObject(e.vesselId);
        if (at) {
          fate ??= this.farFate(at, e.reason, e.tick);
          at.object.removed = true;
        }
        this.forget(e.vesselId, fate ?? { vesselId: e.vesselId, name: e.vesselId, vessel: null, bodyId: u.system.rootId, ut: (e.tick ?? u.liveTick()) / TPS, reason: e.reason, latitude: 0, longitude: 0, from: 'outside' });
        this.tell('effect', e);
        return;
      }
      case 'seat': {
        // A seat that ended while the directory held the vessel (a leave, a grace that ran out at warp) does not wait for it.
        if (e.vesselId === null) {
          for (const [id, kept] of this.carried) {
            kept.seats = kept.seats.filter((s) => s.accountId !== e.accountId);
            if (kept.seats.length === 0) this.carried.delete(id);
          }
        }
        this.tell('effect', e);
        return;
      }
      default:
        this.tell('effect', e);
    }
  }

  private forget(vesselId: string, fate: HostFate): void {
    this.home.delete(vesselId);
    this.carried.delete(vesselId);
    this.policy.drop(`vessel:${vesselId}`);
    this.tell('gone', fate);
  }

  /** Move the far object of a vessel to the far set of another clock (its pacing clock changed). */
  private rehome(vesselId: string, clockId: string): void {
    const at = this.farObject(vesselId);
    if (!at || at.clockId === clockId) return;
    const o = at.object;
    at.far.objects.splice(at.far.objects.indexOf(o), 1);
    const to = this.far(clockId);
    let i = to.objects.length;
    while (i > 0 && to.objects[i - 1]!.order > o.order) i--;
    to.objects.splice(i, 0, o);
    this.home.set(vesselId, clockId);
  }

  /** A vessel the directory handed to an island enters it by value, from the island or the far set that held it. */
  private moveIn(h: HostedIsland, vesselId: string, tick: number): void {
    const island = h.island;
    if (island.member(vesselId)) return;
    const holding = this.islandOfMember(vesselId);
    // (An island of ANOTHER clock may hold a copy of it, made for that island by value (U4): that is not the
    // vessel. The vessel itself is where its pacing clock keeps it, and the copy leaves its island when the
    // directory drops it: `reconcile`.)
    const from = holding && holding !== h && !this.clones.has(holding.island.member(vesselId)!.vessel) ? holding : null;
    if (from) {
      const m = from.island.member(vesselId)!;
      // (Who flies it and who is aboard move with the vessel: a merge or a split changes no seat.)
      const options: AddOptions = { bornTick: m.bornTick, revision: m.revision, conic: m.orbit ? { orbit: m.orbit, event: m.railsEvent } : undefined, ...(m.pilot !== null ? { pilot: m.pilot } : {}), ...(m.attended ? { attended: true } : {}) };
      const seats = this.seatsOf(from.island, vesselId);
      this.row(from, 'remove', from.island.tick, { vesselId, reason: 'left' });
      const vessel = from.island.remove(vesselId, 'left')!;
      this.add(h, vessel, options);
      this.reseat(h, vesselId, seats);
      return;
    }
    const arriving = this.arriving.get(vesselId);
    if (arriving) {
      this.arriving.delete(vesselId);
      this.add(h, arriving.vessel, arriving.member ?? { bornTick: arriving.tick, revision: 0 });
      this.reseat(h, vesselId, arriving.seats ?? []);
      return;
    }
    const row = this.u.vessels.get(vesselId);
    const at = this.farObject(vesselId) ?? (row ? this.load(row) : null);
    if (!at) return;
    const waited = at.object.waiting;
    const o = at.far.take(vesselId, tick);
    if (!o) return;
    // The pilots who stayed aboard while the directory held it (`carried`) are at their seats again, the helm with
    // what it had latched; one who has left since is not.
    const kept = this.carried.get(vesselId);
    this.carried.delete(vesselId);
    const seats = kept ? kept.seats.filter((s) => this.u.pilots.get(s.accountId)?.vesselId === vesselId) : [];
    const helm = kept && kept.pilot !== null && seats.some((s) => s.accountId === kept.pilot) ? kept.pilot : null;
    this.add(h, o.vessel, {
      bornTick: o.bornTick,
      revision: o.revision,
      conic: o.orbit ? { orbit: o.orbit, event: o.railsEvent } : undefined,
      entering: waited || o.waiting ? true : undefined,
      ...(helm !== null ? { pilot: helm } : {}),
      ...(seats.length > 0 && kept?.attended ? { attended: true } : {}),
    });
    this.reseat(h, vesselId, helm !== null ? seats : seats.map((s) => ({ ...s, helm: false })));
  }

  /** A vessel leaves its island for the directory: when its pilots stay aboard (the row says so), their seats wait with it. */
  private carry(island: Island, vesselId: string): void {
    const row = this.u.vessels.get(vesselId);
    const m = island.member(vesselId);
    if (!row || !m || (row.status !== 'attended' && row.status !== 'cruising')) return;
    const seats = this.seatsOf(island, vesselId);
    if (seats.length > 0) this.carried.set(vesselId, { pilot: m.pilot, attended: m.attended, seats });
  }

  /** The seats of the pilots aboard a member as its island holds them: who is at the helm, and what each has latched. */
  private seatsOf(island: Island, vesselId: string): CarriedSeat[] {
    const out: CarriedSeat[] = [];
    const helm = island.member(vesselId)?.pilot ?? null;
    for (const p of this.u.pilotsAboard(vesselId, true)) {
      const seat = island.seatOf(p.accountId);
      if (!seat || seat.vesselId !== vesselId) continue;
      out.push({ accountId: p.accountId, helm: p.accountId === helm, controls: { ...seat.controls, translate: { ...seat.controls.translate } }, sasHold: seat.sasHold ? { ...seat.sasHold } : null, reference: seat.reference });
    }
    return out;
  }

  /**
   * The seats a vessel came with are taken again in the island it entered (6.1: a hand-over moves a vessel BY
   * VALUE, and who is aboard, who flies and what was latched are part of it): journaled inputs of that island,
   * stamped by the directory at the island's tick. The helm's seat exists already (the vessel was added with
   * its pilot); it gets its latched controls and its velocity reference back, so a burn goes on.
   */
  private reseat(h: HostedIsland, vesselId: string, seats: readonly CarriedSeat[]): void {
    // (The inputs below take their numbers from the directory's record of the island: it changes, and is written ahead.)
    const rec = this.u.islandRec(h.id);
    if (seats.length === 0) return;
    const give = (input: IslandInput): void => {
      this.row(h, 'input', h.island.tick, input);
      const receipt = h.island.applyInput(input);
      if (receipt.report) this.absorb(h, receipt.report);
    };
    // (An island the directory opened and dissolved within one request, a fork that goes on above the physics
    // warp, has no record to number its inputs by: the vessel passes through it with its seats, and nothing follows.)
    let passing = 0;
    for (const s of seats) {
      const at = (): { tick: number; accountId: string; seq: number } => ({ tick: h.island.tick, accountId: s.accountId, seq: rec ? rec.inputSeq++ : passing++ });
      if (!s.helm) {
        give({ ...at(), kind: 'seat', vesselId, aboard: true });
        continue;
      }
      give({ ...at(), kind: 'reference', vesselId, reference: s.reference });
      give({ ...at(), kind: 'controls', vesselId, controls: s.controls, sasHold: s.sasHold });
    }
  }

  /** A member leaves its island for the far set of the clock that paces it: on its conic, held on its body, or in the Reduced tier. */
  private moveOut(h: HostedIsland, vesselId: string): void {
    const rec = this.u.vessels.get(vesselId);
    const clockId = rec?.clockId ?? h.clockId;
    this.row(h, 'remove', h.island.tick, { vesselId, reason: 'left' });
    // (`unhosted`: the directory has decided; a ship that is in the air then waits there for the run it is given.)
    const o = this.far(clockId).receive(h.island, vesselId, this.orderOf(vesselId), true);
    if (o) this.home.set(vesselId, clockId);
    h.replan.delete(vesselId);
  }

  /** A copy enters an island (U4 ADMIT): the object itself for an island of its pacing clock, a clone at the island's tick otherwise. */
  private admitCopy(h: HostedIsland, vesselId: string, admittedFromHead: number): void {
    const island = h.island;
    const rec = this.u.vessels.get(vesselId);
    if (!rec || island.member(vesselId)) return;
    const at = this.farObject(vesselId) ?? this.load(rec);
    if (at && at.clockId === h.clockId) {
      const o = at.far.take(vesselId, island.tick);
      if (!o) return;
      this.add(h, o.vessel, { bornTick: o.bornTick, revision: o.revision, conic: o.orbit ? { orbit: o.orbit, event: o.railsEvent } : undefined, admittedFromHead });
      return;
    }
    // An island of another clock: the vessel as it is at THAT island's tick on its committed coast, by value. The
    // vessel itself is in the directory's far set, or an Armed copy in an island of the clock that paces it.
    const held = at ? null : this.islandOfMember(vesselId);
    const source = at ? { vessel: at.object.vessel, bornTick: at.object.bornTick, revision: at.object.revision } : held ? held.island.member(vesselId)! : null;
    if (!source) {
      // The host has no vessel for the row (nothing stored of it): the island cannot hold a copy, and says so.
      this.u.release(h.id, vesselId, this.epochOf(h.id));
      return;
    }
    const copy = cloneVessel(source.vessel);
    this.clones.add(copy);
    const options: AddOptions = { bornTick: source.bornTick, revision: source.revision, admittedFromHead };
    if (rec.landed) {
      // At rest on its body: it rides the body, so its state at the island's tick is where the body has carried it.
      const s = this.u.stateAt(rec, island.tick);
      const about = this.u.system.stateRoot(island.bodyId, island.ut);
      if (s) {
        copy.r = v3.sub(s.r, about.r);
        copy.v = v3.sub(s.v, about.v);
      }
    } else {
      const s = localState(this.u, rec, island.tick);
      if (!s || s.bodyId !== island.bodyId) return;
      setFromCom(copy, s.r, s.v);
      const orbit = orbitOf(this.frames, island.bodyId, s, island.ut);
      // (A conic that comes below the top of an away body is never searched in the call that makes it: 'terrain'.)
      options.conic = { orbit, event: railsEventOf(this.frames, island.bodyId, orbit, island.ut, false) };
    }
    this.add(h, copy, options);
  }

  /** A copy that was committed is the vessel itself from here: what the directory's far set held of it is no longer. */
  private committed(h: HostedIsland, vesselId: string): void {
    const m = h.island.member(vesselId);
    if (m) this.clones.delete(m.vessel);
    const at = this.farObject(vesselId);
    if (at) at.object.removed = true;
    this.home.delete(vesselId);
  }

  /**
   * What the island holds that the directory no longer counts among its vessels or its copies (a copy whose
   * vessel was committed by an island of another clock, or went on to its fate): it leaves, as a copy does.
   */
  private reconcile(h: HostedIsland): void {
    const rec = this.u.islands.get(h.id);
    if (!rec) return;
    let any = false;
    for (const m of h.island.members.slice()) {
      const id = m.vessel.id;
      if (rec.vessels.has(id) || rec.copies.has(id)) continue;
      const row = this.u.vessels.get(id);
      // (A vessel born in this very tick is entered by `absorb`; anything else here is a copy that is no longer one.)
      if (!row || m.admittedFromHead === null) continue;
      if (this.clones.has(m.vessel) || row.status !== 'passive') {
        this.row(h, 'remove', h.island.tick, { vesselId: id, reason: 'left' });
        h.island.remove(id, 'left');
      } else this.giveBack(h, id);
      any = true;
    }
    if (any) {
      h.island.refreshMargins();
      this.row(h, 'margins', h.island.tick, null);
    }
  }

  /** An uncommitted copy leaves its island: the object goes back to the far set it came from; a clone is dropped. */
  private giveBack(h: HostedIsland, vesselId: string): void {
    const m = h.island.member(vesselId);
    if (!m) return;
    this.row(h, 'remove', h.island.tick, { vesselId, reason: 'left' });
    if (this.clones.has(m.vessel) || this.farObject(vesselId)) {
      // A copy made for this island: the vessel itself never left the clock that paces it.
      h.island.remove(vesselId, 'left');
      return;
    }
    const rec = this.u.vessels.get(vesselId);
    const clockId = rec?.clockId ?? h.clockId;
    const o = this.far(clockId).receive(h.island, vesselId, this.orderOf(vesselId), true);
    if (o) this.home.set(vesselId, clockId);
  }

  // --------------------------------------------------------------------------------------- stepping

  private facts(h: HostedIsland): IslandFacts {
    const island = h.island;
    return { tick: island.tick, tau: this.tauOf(h), thresholdWatch: island.thresholdWatch(), inContact: island.captures.length > 0, terrainPending: this.waitsForTerrain(h), mustIntegrate: island.mustIntegrate() };
  }

  /** What the host knows of an island for the scheduler; null for an unknown island. */
  factsOf(islandId: string): IslandFacts | null {
    const h = this.islands.get(islandId);
    return h ? this.facts(h) : null;
  }

  /** The smallest reach time between the island and a solid vessel of another owner among the objects of its clock (6.2 `tau`); null when there is none. */
  private tauOf(h: HostedIsland): number | null {
    const rec = this.u.islands.get(h.id);
    if (!rec || this.u.rules.time.lagCap <= 0) return null;
    const owners = new Set<string>();
    for (const id of rec.vessels) for (const o of this.u.ownersOf(this.u.vessels.get(id)!)) owners.add(o);
    let tau: number | null = null;
    const far = this.fars.get(h.clockId);
    if (far) {
      for (const o of far.objects) {
        const row = this.u.vessels.get(o.vessel.id);
        if (o.removed || o.bodyId !== h.island.bodyId || !row || !this.u.ownersOf(row).some((x) => !owners.has(x))) continue;
        const at = far.stateAt(o, h.island.tick);
        const reach = h.island.reach({ r: at.r, v: at.v, radius: structureOf(o.vessel).boundingRadius });
        if (Number.isFinite(reach.tau) && (tau === null || reach.tau < tau)) tau = reach.tau;
      }
    }
    for (const other of this.islands.values()) {
      if (other === h || other.clockId !== h.clockId || other.island.bodyId !== h.island.bodyId) continue;
      for (const m of other.island.members) {
        const row = this.u.vessels.get(m.vessel.id);
        if (!row || !this.u.ownersOf(row).some((x) => !owners.has(x))) continue;
        const s = other.island.stateOf(m.vessel.id)!;
        const reach = h.island.reach({ r: s.r, v: s.v, radius: structureOf(m.vessel).boundingRadius });
        if (Number.isFinite(reach.tau) && (tau === null || reach.tau < tau)) tau = reach.tau;
      }
    }
    return tau;
  }

  /**
   * THE CLOCK THE DIRECTORY HAS THE ISLAND ON. An island that falls behind leaves onto a clock of its own (U18),
   * a run nobody attends is re-paced when its private clock ends (5.1), and comes back onto the live clock: the
   * directory moves the island (`reclockIsland`) and tells no effect of it. The host runs the island on that
   * clock from the next time it touches it: the far set it steps with, the islands it may merge with, and
   * whether a passive vessel enters it as itself or as a copy are all the clock's.
   */
  private onClock(h: HostedIsland): void {
    const rec = this.u.islands.get(h.id);
    if (rec && rec.clockId !== h.clockId) h.clockId = rec.clockId;
  }

  /** One tick of an island (and of the objects of its clock outside it), with the host's work after it. Null for an unknown island. */
  step(islandId: string): AdvanceReport | null {
    const h = this.islands.get(islandId);
    if (!h) return null;
    this.onClock(h);
    this.policy.throwIfBroken();
    const far = this.far(h.clockId);
    // A clock does not advance while an object it paces outside its islands waits for its body (5.6, rule 6).
    if (far.terrainHeld()) return heldReport();
    const report = h.island.step();
    if (report.held) {
      // THE ADVANCE WAS NOT MADE (the island waits for the ground of its body): no step is counted or journaled;
      // what the inputs that were due did is told.
      this.absorb(h, report);
      this.settle();
      return report;
    }
    h.stepRun++;
    far.step(h.island.tick);
    this.after(h, report, false);
    return report;
  }

  /**
   * A rails advance of an island toward `tick`: it lands there or earlier (an event of the island, a queued
   * input, the merge tick, an Armed member's wake-up, the entry of a vessel of its clock that needs a run), and
   * not at all while something in it must be integrated. `island.tick` says where it landed; the journal
   * holds that tick.
   */
  advanceTo(islandId: string, tick: number): AdvanceReport | null {
    const h = this.islands.get(islandId);
    if (!h || !(tick > h.island.tick) || h.island.mustIntegrate()) return null;
    this.policy.throwIfBroken();
    this.onClock(h);
    const far = this.far(h.clockId);
    if (far.terrainHeld()) return null;
    // (Never past the moment a member of another island of the clock could be inside the join distance: 6.1, 7.3.)
    return this.rails(h, far, Math.min(tick, far.nextRunTick(), h.island.tick + this.approachHorizon(h, tick - h.island.tick)));
  }

  /**
   * U8, U9: THE CLOCK OF THIS ISLAND JUMPED. The directory holds the island at a later tick than it stands at
   * (`clockPlan.settle`: every vessel that stays on a jumping clock is quiescent and lands on its own coast).
   * Until the island stands there too the two disagree about WHEN it is, so it comes there on rails, in one
   * advance, before it is reported, formed or stepped: formation between the two ticks would admit what is near
   * the island where it WAS under the solid window of where it WILL be. The jump itself was screened (U10): no
   * formation horizon applies to it. False when there is nothing to land, or when the island cannot go on rails
   * (a member the directory took for coasting is integrated): it then comes forward by its steps, and reports
   * and forms when it has arrived (`upkeep`).
   */
  private land(h: HostedIsland): boolean {
    const rec = this.u.islands.get(h.id);
    if (!rec || !(rec.tick > h.island.tick) || h.island.mustIntegrate()) return false;
    this.onClock(h);
    const far = this.far(h.clockId);
    if (far.terrainHeld()) return false;
    return this.rails(h, far, rec.tick) !== null;
  }

  /** The rails advance itself, to `landing` or the island's own earlier stop, with the host's work after it. Null when the island did not move. */
  private rails(h: HostedIsland, far: FarSet, landing: number): AdvanceReport | null {
    if (!(landing > h.island.tick)) return null;
    const from = h.island.tick;
    // (The steps before this advance are written first: the journal is the order of the calls.)
    this.flushRun(h);
    const report = h.island.advanceTo(landing);
    if (report.held) {
      // Not made (the ground of the island's body is not in): nothing is journaled as an advance.
      this.absorb(h, report);
      this.settle();
      return null;
    }
    if (h.island.tick === from) return null;
    this.row(h, 'advance', h.island.tick, null, false);
    far.advanceTo(h.island.tick);
    this.after(h, report, true);
    return report;
  }

  /** The host's work after an advance of an island: the clock, the directory, formation at the control-tick cadence. */
  private after(h: HostedIsland, report: AdvanceReport, rails: boolean): void {
    const island = h.island;
    this.clockDriver?.(h.clockId, island.tick);
    // What the objects outside the island did in this advance comes first (their events and fates), then the island's.
    this.farSaid();
    this.absorb(h, report);
    this.far(h.clockId).stampAges(island.tick);
    // (An island that has come to its pending merge tick looks at once, whatever the tick: the other may stand there already.)
    const cadence = rails || island.tick % CONTROL_TICK_STEPS === 0 || island.mergeTick === island.tick;
    if (cadence) {
      this.upkeep(h);
      if (this.islands.has(h.id)) this.mergePass(h);
    }
    this.settle();
    // The write-ahead batch goes to the store once per control tick (15.3); nothing waits for it.
    if (cadence) this.u.flush();
    this.tell('advanced', h.id, report, rails);
  }

  /** What an advance did, as the directory must know it: vessels born, vessels gone, trajectories that changed. */
  private absorb(h: HostedIsland, report: AdvanceReport): void {
    const island = h.island;
    if (report.events.length > 0) this.tell('events', { islandId: h.id, clockId: h.clockId, bodyId: island.bodyId, tick: island.tick }, report.events);
    if (report.ops.length > 0) this.tell('ops', h.id, report.ops);
    for (const a of report.arrivals) {
      const m = island.member(a.vesselId);
      if (!m || this.u.vessels.has(a.vesselId)) continue;
      this.orderOf(a.vesselId);
      const born = this.bornOf(island, m);
      if (this.u.islands.has(h.id)) this.u.born(h.id, born, this.epochOf(h.id));
      this.tell('born', h.id, a.vesselId, a.fromVesselId);
    }
    for (const d of report.departures) {
      if (d.reason !== 'burnedUp' && d.reason !== 'impact' && d.reason !== 'destroyed') continue;
      const fate: HostFate = { vesselId: d.vesselId, name: d.name, vessel: d.vessel, bodyId: d.bodyId, ut: d.ut, reason: d.reason, latitude: d.latitude, longitude: d.longitude, from: 'island' };
      this.fates.set(d.vesselId, fate);
      h.replan.delete(d.vesselId);
      if (this.u.remove(d.vesselId, 'destroyed', true) === 'none') this.forget(d.vesselId, fate);
    }
    for (const id of report.replan) h.replan.add(id);
    if (report.frameChange) {
      const rec = this.u.islandRec(h.id);
      if (rec) rec.bodyId = island.bodyId;
      for (const m of island.members) h.replan.add(m.vessel.id);
    }
  }

  private bornOf(island: Island, m: IslandMember): BornVessel {
    const v = m.vessel;
    const s = island.stateOf(v.id)!;
    // The craft of a vessel that comes into being are part of IT from this tick: what counts from a piece's own
    // beginning (the lifetime of a fragment, 15.5; seniority in an assembly) does not inherit the tick of the
    // craft it came off. (The vessel's own `age` counts from the separation too.)
    const crafts = this.craftsOf(v).map((c) => ({ ...c, joinedTick: island.tick }));
    const state = this.rowState(v, island.bodyId, s.r, s.v, island.tick);
    return { id: v.id, kind: this.kindOf(v, crafts), crafts, bodyId: island.bodyId, landed: state.landed, r: state.r, v: state.v, radius: structureOf(v).boundingRadius, massKg: v.mp.mass };
  }

  /** What the directory is told of a member at the island's tick. */
  private reportOf(island: Island, m: IslandMember, replan: boolean): VesselReport {
    const v = m.vessel;
    const s = island.stateOf(v.id)!;
    const state = this.rowState(v, island.bodyId, s.r, s.v, island.tick);
    const free = v.hold === null;
    // Not coasting: something of its own acts on it (a stage sequence, an engine), or the air does.
    const integrated = anyPending(v) || anyEngineBurning(v) || (free && this.inAir(island.bodyId, state.r, island.ut));
    return { vesselId: v.id, bodyId: island.bodyId, landed: state.landed, r: state.r, v: state.v, integrated, inContact: free && v.contact.anyContact, softCapture: island.captures.some((c) => c.a === v.id || c.b === v.id), replan, radius: structureOf(v).boundingRadius, massKg: v.mp.mass };
  }

  /** Tell the directory where the island stands (its members that are not Armed: an Armed member is on the conic its row holds). */
  report(h: HostedIsland): boolean {
    const rec = this.u.islands.get(h.id);
    if (!rec) return false;
    const island = h.island;
    const reports: VesselReport[] = [];
    for (const id of rec.vessels) {
      const replan = h.replan.has(id);
      if (!replan && island.tierOf(id) === 'armed') continue;
      const m = island.member(id);
      if (m) reports.push(this.reportOf(island, m, replan));
    }
    h.replan.clear();
    let ok = this.u.report(h.id, rec.epoch, island.tick, reports, island.thresholdWatch());
    if (!ok && rec.heldFor.has('reservation')) {
      // U4: it holds at its tick until the reservation is answered; in process the answer is immediate.
      this.reserve(h, true);
      ok = this.u.report(h.id, rec.epoch, island.tick, reports, island.thresholdWatch());
    }
    return ok;
  }

  /**
   * U4 RESERVE: before a copy may leave the Armed tier (a member is inside its armed margin: the island's own
   * test, at control ticks) the island asks for the vessel's reservation. `all`: the directory holds the
   * island for one: every copy without a grant is asked for.
   */
  private reserve(h: HostedIsland, all: boolean): void {
    const rec = this.u.islands.get(h.id);
    if (!rec) return;
    for (const copy of [...rec.copies.values()].sort((a, b) => (a.vesselId < b.vesselId ? -1 : a.vesselId > b.vesselId ? 1 : 0))) {
      if (copy.reservation === 'granted') continue;
      if (!all && h.island.integrationCause(copy.vesselId) !== 'margin') continue;
      this.u.beginReservation(h.id, copy.vesselId);
      this.u.reserve(h.id, rec.epoch, copy.vesselId);
      this.drain();
    }
  }

  /**
   * How far an island may coast on rails before formation must look again (7.3: formation is driven by
   * predicted approach), ticks: the smallest reach time of an object that is not in it (an object of its
   * clock, a passive vessel of its neighbour list), and never longer than the neighbour list is good for.
   * At least one control tick.
   */
  private formationHorizon(h: HostedIsland): number {
    const island = h.island;
    const tick = island.tick;
    const list = this.neighbours.get(h.id);
    const refresh = Math.max(CONTROL_TICK_STEPS, Math.round(this.u.rules.claim.neighbourRefresh * TPS));
    let horizon = list ? Math.max(CONTROL_TICK_STEPS, list.tick + refresh - tick) : refresh;
    const look = (r: Vec3, v: Vec3, radius: number): void => {
      const tau = island.reach({ r, v, radius }).tau;
      if (Number.isFinite(tau)) horizon = Math.min(horizon, Math.max(CONTROL_TICK_STEPS, Math.floor(tau * TPS)));
    };
    const far = this.fars.get(h.clockId);
    if (far) {
      for (const o of far.objects) {
        if (o.removed || o.waiting || o.bodyId !== island.bodyId) continue;
        const at = far.stateAt(o, tick);
        look(at.r, at.v, structureOf(o.vessel).boundingRadius);
      }
    }
    for (const id of list?.ids ?? []) {
      const rec = this.u.vessels.get(id);
      if (!rec || rec.status !== 'passive' || island.member(id)) continue;
      const s = this.passiveStateAt(rec, island.bodyId, Math.max(tick, rec.headTick));
      if (s) look(s.r, s.v, rec.radius);
    }
    return Math.min(horizon, this.approachHorizon(h, horizon));
  }

  /**
   * How far an island may coast before a member of ANOTHER island of its clock about its body could be inside
   * the join distance (the island's own reach time, with the worst-case mutual acceleration), ticks; at least
   * one control tick. The merge is decided before that (`mergePass`): no rails advance passes an encounter of
   * two islands, whoever asks for the advance. An island that stands at an earlier or a later tick is judged
   * where it stands, with the difference taken off the time.
   */
  private approachHorizon(h: HostedIsland, wanted: number): number {
    let horizon = Infinity;
    if (this.islands.size < 2 || ruleOff('merge.predicted')) return horizon;
    const island = h.island;
    const look = (other: HostedIsland): void => {
      const apart = Math.abs(other.island.tick - island.tick);
      for (const m of other.island.members) {
        const s = other.island.stateOf(m.vessel.id)!;
        const tau = island.reach({ r: s.r, v: s.v, radius: structureOf(m.vessel).boundingRadius }).tau;
        if (Number.isFinite(tau)) horizon = Math.min(horizon, Math.max(CONTROL_TICK_STEPS, Math.floor(tau * TPS) - apart));
      }
    };
    const grid = this.islandGrid(h);
    if (grid.count < 2) return horizon;
    for (const id of this.islandsNear(h, grid)) look(this.islands.get(id)!);
    // An island with no member in the cells about this one is further than a cell's edge from every member: it
    // cannot be inside the join distance sooner than this, at the worst closing speed and acceleration. While
    // the caller wants no more than that (or a near island allows no more), the others need not be asked.
    const c = this.u.rules.claim;
    const closing = 2 * (grid.vmax + c.reachAcceleration * grid.spread);
    const gap = grid.size - 2 * grid.rmax - grid.vmax * grid.spread - (c.joinDistanceBase + c.joinClosingTime * closing);
    const beyond = Math.max(CONTROL_TICK_STEPS, Math.floor(reachTime(gap, closing, c.reachAcceleration) * TPS) - Math.ceil(grid.spread * TPS));
    if (Math.min(horizon, wanted) <= beyond) return horizon;
    // The caller wants to coast further than the grid vouches for: every island is asked, as before there was a grid.
    for (const other of this.islands.values()) if (other !== h && other.clockId === h.clockId && other.island.bodyId === island.bodyId) look(other);
    return horizon;
  }

  /** The grid of the islands of `h`'s clock about its body, made again when it is out of date (`IslandGrid`). */
  private islandGrid(h: HostedIsland): IslandGrid {
    const key = `${h.clockId}|${h.island.bodyId}`;
    const known = this.islandGrids.get(key);
    if (known && known.version === this.islandsVersion && h.island.tick <= known.maxTick) return known;
    const c = this.u.rules.claim;
    let maxTick = -Infinity;
    let minTick = Infinity;
    let vmax = 0;
    let rmax = 0;
    let count = 0;
    const members: { id: string; r: Vec3 }[] = [];
    for (const o of this.islands.values()) {
      if (o.clockId !== h.clockId || o.island.bodyId !== h.island.bodyId) continue;
      count++;
      maxTick = Math.max(maxTick, o.island.tick);
      minTick = Math.min(minTick, o.island.tick);
      for (const m of o.island.members) {
        const s = o.island.stateOf(m.vessel.id)!;
        vmax = Math.max(vmax, v3.len(s.v));
        rmax = Math.max(rmax, structureOf(m.vessel).boundingRadius);
        members.push({ id: o.id, r: s.r });
      }
    }
    // (An island steps up to a control tick past the grid's latest tick before it asks again.)
    const spread = (maxTick - minTick + CONTROL_TICK_STEPS) / TPS;
    const closing = 2 * (vmax + c.reachAcceleration * spread);
    const join = c.joinDistanceBase + c.joinClosingTime * closing;
    // What the merge rule looks at (`approachTick`: inside the join distance within the closing time, from where
    // the two stand, the lagging one brought forward), and what a rails advance may not pass within a neighbour refresh.
    const merge = join + 2 * rmax + closing * (c.joinClosingTime + CONTROL_TICK_STEPS / TPS + 3 * spread);
    const size = Math.max(merge, join + 2 * rmax + closing * (c.neighbourRefresh + spread) + (c.reachAcceleration * c.neighbourRefresh * c.neighbourRefresh) / 2);
    const cells = new Map<number, string[]>();
    for (const m of members) {
      const cell = cellKey(cellOf(m.r.x, size), cellOf(m.r.y, size), cellOf(m.r.z, size));
      const ids = cells.get(cell);
      if (!ids) cells.set(cell, [m.id]);
      else if (ids[ids.length - 1] !== m.id) ids.push(m.id);
    }
    const grid: IslandGrid = { version: this.islandsVersion, maxTick, spread, count, size, vmax, rmax, cells };
    if (!known && this.islandGrids.size >= SHELL_GRIDS_KEPT) this.islandGrids.delete(this.islandGrids.keys().next().value as string);
    this.islandGrids.set(key, grid);
    return grid;
  }

  /** The islands of the grid with a member in the cells about a member of `h` (never `h`), by id. */
  private islandsNear(h: HostedIsland, grid: IslandGrid): string[] {
    const out = new Set<string>();
    for (const m of h.island.members) {
      const s = h.island.stateOf(m.vessel.id)!;
      const cx = cellOf(s.r.x, grid.size);
      const cy = cellOf(s.r.y, grid.size);
      const cz = cellOf(s.r.z, grid.size);
      for (let ix = cx - 1; ix <= cx + 1; ix++) {
        for (let iy = cy - 1; iy <= cy + 1; iy++) {
          for (let iz = cz - 1; iz <= cz + 1; iz++) {
            const ids = grid.cells.get(cellKey(ix, iy, iz));
            if (ids) for (const id of ids) if (id !== h.id && this.islands.has(id)) out.add(id);
          }
        }
      }
    }
    return [...out].sort();
  }

  /** Control-tick cadence: the report, the reservations, formation, the Reduced pieces of the clock, the range. */
  private upkeep(h: HostedIsland): void {
    h.upkeepTick = h.island.tick;
    this.onClock(h);
    // On its way to the tick the directory holds it at (a jump it could not make on rails: `land`): it reports
    // and forms when it stands there, not before.
    if ((this.u.islands.get(h.id)?.tick ?? h.island.tick) > h.island.tick) return;
    this.report(h);
    this.drain();
    if (!this.islands.has(h.id)) return;
    this.reconcile(h);
    this.reserve(h, this.u.islands.get(h.id)?.heldFor.has('reservation') ?? false);
    this.form(h);
    this.reportFar(h.clockId, h.island.tick);
    if (this.padDuties && this.islands.has(h.id)) this.range(h);
    this.fragments(h);
    // The expiry sweep of 15.5 when it is due (its budgets are the directory's; nothing else calls it here).
    this.u.sweepIfDue();
    this.drain();
    this.far(h.clockId).compact();
  }

  /**
   * 7.4, 15.5: an uncontrollable fragment lighter than `contact.fragmentMassLimit` lives
   * `contact.fragmentLifetime` of simulation, in an island or outside it: the host removes what it holds of
   * the island's clock when that is over (reason `expired`, told like every removal).
   */
  private fragments(h: HostedIsland): void {
    const c = this.u.rules.contact;
    const over = (v: Vessel): boolean => v.mp.mass < c.fragmentMassLimit && v.age > c.fragmentLifetime;
    const gone: string[] = [];
    if (this.islands.has(h.id)) for (const m of h.island.members) if (!m.attended && !m.controllable && over(m.vessel)) gone.push(m.vessel.id);
    for (const o of this.far(h.clockId).objects) if (!o.removed && !o.controllable && over(o.vessel)) gone.push(o.vessel.id);
    for (const id of gone) this.u.remove(id, 'expired', true);
    if (gone.length > 0) this.drain();
  }

  /** Formation about an island (ARCHITECTURE 7.3; the module comment). */
  form(h: HostedIsland): void {
    const island = h.island;
    const u = this.u;
    const rec = u.islands.get(h.id);
    if (!rec) return;
    const far = this.far(h.clockId);
    const members = island.members;
    let changed = false;
    if (members.length > 1 || !members[0]?.attended) {
      const keep = new Set<string>();
      const groups: Set<string>[] = [];
      for (const m of members) {
        if (!m.attended || keep.has(m.vessel.id)) continue;
        const group = new Set(island.linkedTo(m.vessel.id));
        groups.push(group);
        for (const id of group) keep.add(id);
      }
      // Attended vessels that have parted from each other: the island splits, ON THE SAME CLOCK (5.2: membership
      // is sticky). The group of the anchor stays; every other group is an island of its own from this tick.
      if (groups.length > 1) {
        const anchor = island.anchorId;
        for (const group of groups) {
          if (anchor !== null && group.has(anchor)) continue;
          if (u.split(h.id, [...group].filter((id) => rec.vessels.has(id)).sort(), this.epochOf(h.id))) changed = true;
          this.drain();
        }
        if (!this.islands.has(h.id)) return;
      }
      for (const m of members.slice()) {
        const v = m.vessel;
        if (keep.has(v.id) || anyPending(v) || anyEngineBurning(v)) continue;
        if (this.part(h, far, m)) changed = true;
        if (!this.islands.has(h.id)) return;
      }
    }
    // Joining: every object of the clock is brought to the tick; one about the island's body inside the join
    // distance of a member enters it, in the far set's order, each seeing the members that joined before it.
    const tick = island.tick;
    for (const o of far.objects.slice()) {
      if (o.removed) continue;
      far.sync(o, tick);
      if (o.removed || o.waiting || o.bodyId !== island.bodyId) continue;
      const at = far.stateAt(o, tick);
      const reach = island.reach({ r: at.r, v: at.v, radius: structureOf(o.vessel).boundingRadius });
      if (!reach.joins) continue;
      const row = u.vessels.get(o.vessel.id);
      if (!row) continue;
      const ok = row.status === 'passive' ? u.admit(h.id, row.id, { gap: reach.distance, closingSpeed: reach.closingSpeed }, this.epochOf(h.id)).ok : row.status === 'reduced' ? u.absorb(h.id, row.id, this.epochOf(h.id)) : false;
      if (!ok) continue;
      this.drain();
      changed = true;
    }
    if (this.islands.has(h.id) && this.strangers(h)) changed = true;
    if (changed && this.islands.has(h.id)) {
      island.refreshMargins();
      this.row(h, 'margins', island.tick, null);
    }
  }

  /**
   * U4 ADMIT for the passive vessels that are NOT among the objects of the island's own clock (a parked ship of
   * another pilot, a station, debris of another clock): the directory's rows about the island's body. The
   * candidates are a NEIGHBOUR LIST (7.3), made again every `neighbourRefresh` of the island's clock: every
   * passive row that could come inside the join distance before the next refresh, by its distance, the relative
   * speed and the worst-case mutual acceleration. Each candidate is judged at every control tick on its state
   * at the island's tick. True when a copy was admitted.
   */
  private strangers(h: HostedIsland): boolean {
    const u = this.u;
    const island = h.island;
    const tick = island.tick;
    const refresh = Math.max(1, Math.round(this.u.rules.claim.neighbourRefresh * TPS));
    let list = this.neighbours.get(h.id);
    if (!list || tick < list.tick || tick - list.tick >= refresh || list.bodyId !== island.bodyId) {
      list = { tick, bodyId: island.bodyId, ids: this.scanNeighbours(h) };
      this.neighbours.set(h.id, list);
    }
    let any = false;
    for (const id of list.ids) {
      const rec = u.vessels.get(id);
      if (!rec || rec.status !== 'passive' || rec.headTick > tick || island.member(id)) continue;
      const s = this.passiveStateAt(rec, island.bodyId, tick);
      if (!s) continue;
      const reach = island.reach({ r: s.r, v: s.v, radius: rec.radius });
      if (!reach.joins) continue;
      if (!u.admit(h.id, id, { gap: reach.distance, closingSpeed: reach.closingSpeed }, this.epochOf(h.id)).ok) continue;
      this.drain();
      any = true;
    }
    return any;
  }

  /** The state of a passive row about `bodyId` at `tick` on its committed coast; null when it is not about that body there, or not computed. */
  private passiveStateAt(rec: VesselRec, bodyId: string, tick: number): { r: Vec3; v: Vec3 } | null {
    const u = this.u;
    if (rec.landed) {
      if (rec.bodyId !== bodyId) return null;
      const s = u.stateAt(rec, tick);
      if (!s) return null;
      const about = u.system.stateRoot(bodyId, tick / TPS);
      return { r: v3.sub(s.r, about.r), v: v3.sub(s.v, about.v) };
    }
    if (u.shells.get(rec.bodyId)?.has(rec.id)) {
      // A closed orbit that is clear for ever: one conic, evaluated without keeping a chain for it.
      if (rec.bodyId !== bodyId) return null;
      const at = propagate(makeOrbit(bodyId, u.system.body(bodyId).mu, { x: rec.x, y: rec.y, z: rec.z }, { x: rec.vx, y: rec.vy, z: rec.vz }, rec.headTick / TPS), tick / TPS);
      return { r: at.r, v: at.v };
    }
    const s = localState(u, rec, tick);
    return s && s.bodyId === bodyId ? { r: s.r, v: s.v } : null;
  }

  /** The neighbour list of an island as a scan makes it now (diagnostics and the measurement of its cost; the host keeps its own, refreshed every `neighbourRefresh`). */
  neighboursOf(islandId: string): string[] {
    const h = this.islands.get(islandId);
    return h ? this.scanNeighbours(h) : [];
  }

  private scanNeighbours(h: HostedIsland): string[] {
    const u = this.u;
    const island = h.island;
    const tick = island.tick;
    const anchorId = island.anchorId;
    const anchor = anchorId !== null ? island.stateOf(anchorId) : null;
    if (!anchor) return [];
    // How far the island reaches from its anchor.
    let extent = 0;
    for (const m of island.members) {
      const s = island.stateOf(m.vessel.id)!;
      extent = Math.max(extent, v3.dist(s.r, anchor.r) + structureOf(m.vessel).boundingRadius);
    }
    const c = u.rules.claim;
    const seconds = this.u.rules.claim.neighbourRefresh;
    const out: string[] = [];
    // THE RADIAL BAND: a row whose conic stays outside the shell the island can reach before the next refresh is
    // not propagated at all. The shell: the anchor's radius, the island's extent, and the slack below with the
    // largest relative speed two coasting vessels at this radius can have (each under the escape speed there).
    const mu = u.system.body(island.bodyId).mu;
    const radius = v3.len(anchor.r);
    const fastest = v3.len(anchor.v) + Math.sqrt((2 * mu) / Math.max(1, radius - extent));
    const shell = extent + c.joinDistanceBase + (seconds + c.joinClosingTime) * fastest + 0.5 * c.reachAcceleration * seconds * seconds;
    const look = (id: string, coasting: boolean): void => {
      const rec = u.vessels.get(id);
      if (!rec || rec.status !== 'passive' || rec.headTick > tick + seconds * TPS) return;
      // The objects of the island's own clock are judged on their own states, every control tick (`form`).
      if (this.home.get(id) === h.clockId) return;
      if (coasting) {
        const band = bandOf(u, rec);
        if (band.rp - rec.radius > radius + shell || band.ra + rec.radius < radius - shell) return;
      }
      const s = this.passiveStateAt(rec, island.bodyId, Math.max(tick, rec.headTick));
      if (!s) return;
      const rel = v3.dist(s.v, anchor.v);
      const slack = c.joinDistanceBase + (seconds + c.joinClosingTime) * rel + 0.5 * c.reachAcceleration * seconds * seconds;
      if (v3.dist(s.r, anchor.r) - extent - rec.radius <= slack) out.push(id);
    };
    // The clear orbits about the body are asked of THE GRID of this refresh interval (a coarse spatial hash, built
    // once for every island that makes its list in the interval): the rows in the cells within reach of the anchor,
    // where the reach is the shell's slack and what a row can have moved since the grid's tick.
    const interval = Math.max(1, Math.round(seconds * TPS));
    const gridTick = Math.floor(tick / interval) * interval;
    const reach = shell + seconds * fastest;
    const grid = this.shellGrid(island.bodyId, gridTick, interval, reach);
    const span = Math.ceil(reach / grid.size);
    const cx = cellOf(anchor.r.x, grid.size);
    const cy = cellOf(anchor.r.y, grid.size);
    const cz = cellOf(anchor.r.z, grid.size);
    for (let ix = cx - span; ix <= cx + span; ix++) {
      for (let iy = cy - span; iy <= cy + span; iy++) {
        for (let iz = cz - span; iz <= cz + span; iz++) {
          const ids = grid.cells.get(cellKey(ix, iy, iz));
          if (ids) for (const id of ids) look(id, true);
        }
      }
    }
    for (const id of grid.ahead) look(id, true);
    for (const id of u.wanderers) look(id, false);
    return out.sort();
  }

  /**
   * The clear orbits about a body in a grid of cubic cells at a tick of the neighbour grid (a multiple of the
   * refresh interval): each row where its conic puts it at that tick, or where it stands at its head when its
   * head lies within the interval (it moves less than an interval's flight from there to any tick of the
   * interval: the asker's reach covers that). One propagation per row per interval, whatever the number of
   * islands; a row whose head is after the interval is kept beside the grid (`ahead`). A
   * grid is made again when the count of the body's clear orbits has changed; a handful of ticks are kept (the
   * islands of other clocks stand at other ticks).
   */
  private shellGrid(bodyId: string, gridTick: number, interval: number, size: number): ShellGrid {
    const u = this.u;
    const key = `${bodyId}@${gridTick}`;
    const set = u.shells.get(bodyId);
    const count = set ? set.size : 0;
    const known = this.shellGrids.get(key);
    if (known && known.count === count) return known;
    const grid: ShellGrid = { size, count, cells: new Map(), ahead: [] };
    const mu = u.system.body(bodyId).mu;
    for (const id of set ?? []) {
      const rec = u.vessels.get(id);
      if (!rec || rec.status !== 'passive') continue;
      if (rec.headTick > gridTick + interval) {
        grid.ahead.push(id);
        continue;
      }
      const r = rec.headTick >= gridTick ? rec : propagate(makeOrbit(bodyId, mu, { x: rec.x, y: rec.y, z: rec.z }, { x: rec.vx, y: rec.vy, z: rec.vz }, rec.headTick / TPS), gridTick / TPS).r;
      const cell = cellKey(cellOf(r.x, size), cellOf(r.y, size), cellOf(r.z, size));
      const ids = grid.cells.get(cell);
      if (ids) ids.push(id);
      else grid.cells.set(cell, [id]);
    }
    if (!known && this.shellGrids.size >= SHELL_GRIDS_KEPT) this.shellGrids.delete(this.shellGrids.keys().next().value as string);
    this.shellGrids.set(key, grid);
    return grid;
  }

  /**
   * MERGING BY PREDICTED APPROACH (6.1, 7.3). Two islands of one clock about one body merge at the tick at
   * which a member of one WILL BE inside the join distance of a member of the other, decided as soon as that
   * tick lies within `claim.joinClosingTime` of the later of the two islands (`approachTick`: the pair's
   * relative motion from where the two stand, the lagging one brought to the other's tick). Both are told the
   * tick and neither steps past it (`mergeAt`, a journaled input; a rails advance lands on it); when both stand
   * there the island that holds the anchor of the union takes the other's vessels, by value, with their seats.
   * The join distance leaves `joinDistanceBase - armedMarginBase` and the same closing time to the armed
   * margin, where contact begins to be evaluated: the pair is in ONE island before that, at any closing speed,
   * whether the islands keep step, one lags, or one coasts on rails while the other integrates (an island
   * never coasts further than another island's member could take to reach it: `formationHorizon`).
   */
  mergePass(about?: HostedIsland): void {
    if (this.islands.size < 2) return;
    // The pairs of the island that has just advanced (a pair changes only when one of its two does), or of every
    // island in turn. The partners come from the grid of the clock's islands about the body (`IslandGrid`): an
    // island with no member in the cells about this one cannot come inside the join distance within the lead.
    const list = about ? [about] : [...this.islands.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const h of list) {
      if (!this.islands.has(h.id)) continue;
      const partners = new Set(this.islandsNear(h, this.islandGrid(h)));
      // (The island a merge is pending with, wherever the grid has it.)
      const with_ = this.u.islands.get(h.id)?.mergeWith ?? null;
      if (with_ !== null && this.islands.has(with_)) partners.add(with_);
      for (const id of [...partners].sort()) {
        const o = this.islands.get(id);
        if (!o || !this.islands.has(h.id)) continue;
        const a = h.id < o.id ? h : o;
        const b = h.id < o.id ? o : h;
        if (a.clockId !== b.clockId || a.island.bodyId !== b.island.bodyId) continue;
        const ra = this.u.islands.get(a.id);
        const rb = this.u.islands.get(b.id);
        if (!ra || !rb) continue;
        const pending = ra.mergeWith === b.id && rb.mergeWith === a.id;
        if (!pending) {
          if (ra.mergeTick !== null || rb.mergeTick !== null) continue;
          const at = this.approachTick(a, b);
          if (at === null || !this.u.decideMerge(a.id, b.id, at, [this.epochOf(a.id), this.epochOf(b.id)])) continue;
          this.drain();
        }
        const tick = this.u.islands.get(a.id)?.mergeTick ?? null;
        if (tick === null || a.island.tick !== tick || b.island.tick !== tick) continue;
        // Both stand at the merge tick: the directory is told where, then the flip.
        this.report(a);
        this.report(b);
        this.u.completeMerge(a.id, b.id, [this.epochOf(a.id), this.epochOf(b.id)]);
        this.drain();
        const kept = this.islands.get(a.id) ?? this.islands.get(b.id);
        if (kept) {
          kept.island.refreshMargins();
          this.row(kept, 'margins', kept.island.tick, null);
        }
      }
    }
  }

  /**
   * The first control tick, from the later of the two islands' ticks on and within `claim.joinClosingTime` of
   * it, at which a member of `b` is inside the join distance of a member of `a`: the islands' own rule (the gap
   * between the bounding spheres against `joinDistanceBase + joinClosingTime x closing speed`) on the pair's
   * relative motion, each member on a straight line from its state at its island's tick. Null when no pair
   * comes that near within the lead. Over the lead a straight line is the coast to within the tide of the pair's
   * separation (centimetres) and, under thrust, to within what the margin to the armed distance allows; a pair
   * that changes course is judged again at the next control tick.
   */
  private approachTick(a: HostedIsland, b: HostedIsland): number | null {
    const c = this.u.rules.claim;
    const lead = c.joinClosingTime;
    const at = Math.max(a.island.tick, b.island.tick);
    const first = Math.ceil(at / CONTROL_TICK_STEPS) * CONTROL_TICK_STEPS;
    const da = (at - a.island.tick) / TPS;
    const db = (at - b.island.tick) / TPS;
    // (The mutation: only where the two stand now is looked at, as before this rule: a pair that is already inside.)
    const steps = ruleOff('merge.predicted') ? 0 : Math.ceil((lead * TPS) / CONTROL_TICK_STEPS);
    let best: number | null = null;
    const membersB = b.island.members.map((m) => ({ s: b.island.stateOf(m.vessel.id)!, radius: structureOf(m.vessel).boundingRadius }));
    for (const ma of a.island.members) {
      const sa = a.island.stateOf(ma.vessel.id)!;
      const ra = structureOf(ma.vessel).boundingRadius;
      for (const mb of membersB) {
        const w = v3.sub(mb.s.v, sa.v);
        const d0 = v3.sub(v3.addScaled(mb.s.r, mb.s.v, db), v3.addScaled(sa.r, sa.v, da));
        const reach = ra + mb.radius;
        // Not inside within the lead at any closing speed: the next pair.
        if (v3.len(d0) - reach > c.joinDistanceBase + (c.joinClosingTime + lead) * v3.len(w) + (first - at) / TPS * v3.len(w)) continue;
        for (let k = 0; k <= steps; k++) {
          const tick = k === 0 ? at : first + (k - 1) * CONTROL_TICK_STEPS;
          if (best !== null && tick >= best) break;
          const d = v3.addScaled(d0, w, (tick - at) / TPS);
          const dist = v3.len(d);
          const closing = dist > 0 ? -v3.dot(d, w) / dist : 0;
          if (dist - reach <= c.joinDistanceBase + c.joinClosingTime * Math.max(0, closing)) {
            best = tick;
            break;
          }
        }
      }
    }
    return best;
  }

  /** A member that has parted leaves its island, as far as the directory and the far set take it. True when it left. */
  private part(h: HostedIsland, far: FarSet, m: IslandMember): boolean {
    const u = this.u;
    const island = h.island;
    const v = m.vessel;
    const id = v.id;
    const rec = u.islands.get(h.id);
    if (rec?.copies.has(id)) {
      // An uncommitted copy: released, and the vessel is exactly as it was (U4).
      const ok = u.release(h.id, id, this.epochOf(h.id));
      this.drain();
      return ok;
    }
    const row = u.vessels.get(id);
    if (!row || row.islandId !== h.id) return false;
    let ok: boolean;
    // The row follows the vessel before the directory judges it: where it is, whether anybody can command it,
    // and that nothing acts on it (the island's own rule let it go: nothing pending, nothing burning).
    const s = island.stateOf(id)!;
    const state = this.rowState(v, island.bodyId, s.r, s.v, island.tick);
    const settleRow = (): void => {
      if (row.headTick <= island.tick) u.setState(row, island.tick, island.bodyId, state.landed, state.r, state.v);
      u.chains.delete(id);
      row.integrated = false;
      row.inContact = false;
      if (!isControllable(v)) for (const c of row.crafts) c.command = false;
    };
    const epoch = this.epochOf(h.id);
    if (v.hold !== null) {
      settleRow();
      ok = u.toPassive(id, epoch);
    } else {
      const com = v3.add(s.r, quat.rotate(v.q, v.mp.com));
      // Debris in the air goes on in the Reduced tier; a ship in the air stays, at full fidelity.
      if (this.inAir(island.bodyId, com, island.ut)) ok = far.reducible(v) ? u.toReduced(id, true, epoch) : false;
      else {
        settleRow();
        ok = u.toPassive(id, epoch);
      }
    }
    this.drain();
    return ok;
  }

  /** The Reduced pieces of a clock, told to the directory at `tick`: where each is, and which have left the air on a coast. */
  private reportFar(clockId: string, tick: number): void {
    const far = this.fars.get(clockId);
    const clock = this.u.clocks.get(clockId);
    if (!far || !clock) return;
    for (const id of [...clock.vessels]) {
      const row = this.u.vessels.get(id);
      if (!row || row.status !== 'reduced') continue;
      const o = far.find(id);
      if (!o) continue;
      far.sync(o, tick);
      if (o.removed || o.waiting) continue;
      const at = o.tier === 'reduced' ? o.reducedTick : tick;
      const state = this.rowState(o.vessel, o.bodyId, o.vessel.r, o.vessel.v, at);
      if (this.u.reportReduced(id, Math.max(at, row.headTick), { bodyId: o.bodyId, ...state }, o.tier !== 'reduced')) this.drain();
    }
  }

  /** The shared range (9.4): a vehicle that has cleared its pad says so; one below the range-safety altitude is judged by its instantaneous impact point. */
  private range(h: HostedIsland): void {
    const u = this.u;
    const island = h.island;
    const rec = u.islands.get(h.id);
    if (!rec) return;
    const body = this.frames.info(island.bodyId);
    // (The range is where pads are: an impact point is never searched on a body without one, whose ground the host does not hold.)
    this.padBodies ??= new Set([...padsOf(u).values()].map((p) => p.bodyId));
    for (const id of this.padBodies.has(island.bodyId) ? [...rec.vessels] : []) {
      const row = u.vessels.get(id);
      if (!row || (row.pad === null && row.landed)) continue;
      const s = island.stateOf(id);
      if (!s) continue;
      const altitude = v3.len(s.r) - body.radius;
      if (row.pad !== null) u.padCleared(id, island.tick);
      if (row.landed || altitude >= u.rules.pads.rangeSafetyAltitude) continue;
      const impact = this.impactPoint(island.bodyId, s.r, s.v, island.ut);
      if (impact) u.rangeSafety(id, altitude, impact);
    }
    if (island.tick % TPS === 0) u.recoverResting();
    this.drain();
  }

  /** Where a vessel would come down if nothing acted on it but gravity from here on: the sub-point where its conic meets the reference sphere. */
  private impactPoint(bodyId: string, r: Vec3, v: Vec3, ut: number): { latitude: number; longitude: number } | null {
    const orbit = orbitOf(this.frames, bodyId, { r, v }, ut);
    const event = computeRailsEvent(this.frames, bodyId, orbit, ut);
    if (!event || (event.kind !== 'impact' && event.kind !== 'atmosphere')) return null;
    const at = railsStateAt(orbit, event.ut).r;
    const fixed = quat.rotateInv(this.frames.orientAt(bodyId, event.ut), v3.normalize(at));
    return { latitude: Math.atan2(fixed.z, Math.hypot(fixed.x, fixed.y)), longitude: Math.atan2(fixed.y, fixed.x) };
  }

  // -------------------------------------------------------------------------------------- inputs

  /**
   * An input of a pilot on the vessel it is seated in, stamped by the pilot for `stampTick` (default: now).
   * Applied at the stamp when the island has not stepped it yet, else at the island's tick; every accepted
   * input is acknowledged with its applied tick (`HostListener.inputApplied`, the wire's `inputAck`).
   */
  input(accountId: string, input: SeatInput, stampTick?: number): { acceptance: InputAcceptance; receipt: InputReceipt | null; seq: number } {
    const h = this.islandOfMember(input.vesselId);
    const rec = h ? this.u.islands.get(h.id) : null;
    const seq = (this.inputSeq.get(accountId) ?? 0) + 1;
    if (!h || !rec) return { acceptance: { accepted: false, reason: 'unknownIsland' }, receipt: null, seq };
    const stamp = stampTick ?? h.island.tick;
    const acceptance = this.u.acceptInput(h.id, rec.epoch, stamp, h.island.tick);
    if (!acceptance.accepted) return { acceptance, receipt: null, seq };
    this.inputSeq.set(accountId, seq);
    const full = { ...input, tick: acceptance.appliedTick, accountId, seq } as IslandInput;
    this.row(h, 'input', h.island.tick, full);
    const receipt = h.island.applyInput(full);
    this.u.noteInput(accountId, stamp);
    if (receipt.report) this.absorb(h, receipt.report);
    this.tell('inputApplied', accountId, h.id, seq, stamp, receipt.appliedTick);
    this.settle();
    return { acceptance, receipt, seq };
  }

  // ------------------------------------------------------------------------------------ the executor

  /** Null when no terrain request of the host's islands is outstanding; otherwise a promise that resolves when all are in (the await protocol of 7.6). */
  terrainPending(): Promise<void> | null {
    return this.policy.pending();
  }

  /**
   * The in-process executor: every island toward its plan at the caller's up-time (6.2). An island is stepped
   * while something in it must be integrated and advanced on rails otherwise; it never passes its limit (a
   * pending merge, a hold). `maxSteps` bounds the single steps of one island in this call: an island that
   * does not reach its due tick is BEHIND (U18: it dilates; nothing else is affected), and holds again when
   * it does. A deferred island (an un-paced run) is given `deferredTicks`. Returns the plans it worked from.
   */
  run(budget: StepBudget, options: { maxSteps?: number; deferredTicks?: number } = {}): IslandPlan[] {
    this.settle();
    for (const h of this.islands.values()) this.onClock(h);
    const plans = this.u.plan(budget, (id) => this.factsOf(id));
    const maxSteps = options.maxSteps ?? Infinity;
    const deferred = options.deferredTicks ?? Math.max(1, Math.round(this.u.rules.time.deferredSlice * TPS));
    for (const plan of plans) {
      const h = this.islands.get(plan.islandId);
      if (!h) continue;
      let limit = plan.limitTick ?? h.island.tick + deferred;
      if (plan.heldFor.includes('reservation')) {
        // U4: THE ISLAND ASKS. A copy that is admitted inside the armed margin at the last control tick of a pass
        // (a parked ship whose head the clock has just reached) holds the island from that tick, and the plan of a
        // held island does not move it: left to the reports of its steps, nothing would ever ask, and the island
        // would stand at that tick for good. In process the answer is immediate: granted, or the copy is gone.
        this.reserve(h, true);
        this.settle();
        const rec = this.u.islands.get(h.id);
        if (this.islands.get(plan.islandId) !== h || !rec) continue;
        if (rec.heldFor.size === 0 && plan.targetTick !== null) limit = h.island.mergeTick !== null ? Math.min(plan.targetTick, h.island.mergeTick) : plan.targetTick;
      }
      const from = h.island.tick;
      let steps = 0;
      while (this.islands.get(plan.islandId) === h && h.island.tick < limit) {
        // A merge decided while this island ran: it does not step past the merge tick (6.1); the other island comes there.
        if (h.island.mergeTick !== null && h.island.tick >= h.island.mergeTick) break;
        if (this.waitsForTerrain(h)) break;
        // Its clock jumped (U8, U9): the island lands where the directory holds it before anything looks at it.
        if (this.land(h)) continue;
        if (h.upkeepTick !== h.island.tick) {
          // Formation has not looked at this tick yet (a new island, an island that was held): it does before anything moves.
          this.upkeep(h);
          this.settle();
          continue;
        }
        if (!h.island.mustIntegrate()) {
          // On rails no further than formation can vouch for (7.3): nothing comes inside the join distance unseen.
          if (this.advanceTo(h.id, Math.min(limit, h.island.tick + this.formationHorizon(h))) !== null) continue;
        }
        if (steps >= maxSteps) break;
        const stepped = this.step(h.id);
        if (stepped === null || stepped.held) break;
        steps++;
      }
      if (this.islands.get(plan.islandId) !== h) continue;
      // Held for the ground of a body (U18): not an overload. An answer that is on its way is the caller's to await
      // (`terrainPending`, `runAwaited`); a wait that outlasts a pass, or a refusal, puts the island behind.
      if (this.waitsForTerrain(h)) {
        const refusal = h.island.terrainRefusal() ?? this.fars.get(h.clockId)?.terrainRefusal() ?? null;
        if (plan.lane !== 'deferred' && ((h.terrainWait === true && h.island.tick === from) || refusal !== null)) this.holdForTerrain(h, refusal !== null ? refusalText(refusal) : null);
        h.terrainWait = true;
        this.settle();
        continue;
      }
      h.terrainWait = false;
      if (plan.lane === 'deferred') continue;
      if (h.terrainHold) {
        // The ground is in: its clock runs again from where it stood (it stays behind until its pilots rejoin).
        h.terrainHold = false;
        h.terrainText = null;
        h.behind = false;
        this.u.holdsAgain(h.id, this.epochOf(h.id));
        this.settle();
        continue;
      }
      // U18 and the vessel budget of 7.2: an island that cannot hold its clock dilates; it is never refused anything.
      // (A merge decided while it ran: it is due at the merge tick and no further, 6.1. Waiting there for the other
      // island is no overload: the two are one island at that tick.)
      const due = h.island.mergeTick !== null ? Math.min(plan.dueTick, h.island.mergeTick) : plan.dueTick;
      const asked = due - from;
      const short = h.island.tick < due && plan.heldFor.length === 0;
      if (short && !h.behind) {
        h.behind = true;
        this.u.fallBehind(h.id, Math.min(dilationOf(asked, h.island.tick - from), 1 - Number.EPSILON), 'overload', this.epochOf(h.id));
        if (plan.overBudget) this.keepOut(h);
      } else if (!short && h.behind && h.island.tick >= due) {
        h.behind = false;
        this.u.holdsAgain(h.id, this.epochOf(h.id));
      }
      this.settle();
    }
    // The objects of a clock that has no island are brought on with their clock (a Reduced piece, a fate under way).
    for (const [clockId, far] of [...this.fars]) {
      const clock = this.u.clocks.get(clockId);
      if (!clock) {
        // The clock is gone and nothing is left of what it paced: the set is let go, with the bodies it held.
        if (far.objects.every((o) => o.removed)) {
          far.dispose();
          this.fars.delete(clockId);
        }
        continue;
      }
      if ([...this.islands.values()].some((x) => x.clockId === clockId) || far.terrainHeld()) continue;
      if (!far.objects.some((o) => !o.removed && (o.tier === 'reduced' || o.railsEvent !== null))) continue;
      const tick = clock.unpaced ? this.farTick(far) + deferred : this.u.tickOf(clock);
      far.advanceTo(tick);
      this.settle();
      this.reportFar(clockId, tick);
      far.compact();
      this.settle();
    }
    // (An island that fell behind in this pass is on its own clock from here.)
    for (const h of this.islands.values()) this.onClock(h);
    return plans;
  }

  /** True while the island, or an object of its clock outside it, waits for the ground of a body: the island does not move (5.6). Asking is the request. */
  private waitsForTerrain(h: HostedIsland): boolean {
    // (Asking is the request: what the members need at this tick is asked for here.)
    h.island.terrainPending();
    if (h.island.terrainHeld() || (this.fars.get(h.clockId)?.terrainHeld() ?? false)) return true;
    // A request of ITS OWN that is in flight (the disc under a member: a step's surface is final, 7.6). The
    // policy is the host's one policy: what another island waits for, or was refused, is not this island's wait.
    const policy = this.policy;
    if (policy.pending() === null) return false;
    if (policy.stateOf(`body:${h.id}`) === 'loading') return true;
    for (const m of h.island.members) if (policy.stateOf(`vessel:${m.vessel.id}`) === 'loading') return true;
    return false;
  }

  /** U18: an island held for terrain leaves onto a clock of its own that stands; its pilots are told, with the provider's refusal when that is why. */
  private holdForTerrain(h: HostedIsland, text: string | null): void {
    const rec = this.u.islands.get(h.id);
    if (!rec) return;
    if (!h.terrainHold) {
      h.terrainHold = true;
      h.behind = true;
      this.u.fallBehind(h.id, 0, 'terrain', this.epochOf(h.id));
    }
    if (text === null || text === h.terrainText) return;
    h.terrainText = text;
    const clock = this.u.clocks.get(rec.clockId);
    if (clock?.limitedBy) {
      clock.limitedBy = { ...clock.limitedBy, text };
      this.u.effect({ kind: 'clock', clockId: clock.id });
    }
    const accountIds: string[] = [];
    for (const p of this.u.pilots.values()) if (p.vesselId !== null && rec.vessels.has(p.vesselId)) accountIds.push(p.accountId);
    this.u.effect({ kind: 'notice', accountIds: accountIds.sort(), notice: 'behind', text, vesselIds: [...rec.vessels].sort(), untilUpMs: null });
  }

  /**
   * What holds for terrain that the provider REFUSED for its byte budget: the islands and the clocks whose
   * objects wait, each with the provider's sentence. Such a request stays outstanding (`terrainPending` does
   * not settle until memory comes free): a caller that must not wait for memory asks this before it awaits.
   */
  terrainRefusals(): { islandId: string | null; clockId: string; bodyId: string; text: string }[] {
    const out: { islandId: string | null; clockId: string; bodyId: string; text: string }[] = [];
    for (const h of [...this.islands.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const r = h.island.terrainRefusal();
      if (r) out.push({ islandId: h.id, clockId: h.clockId, bodyId: r.bodyId, text: refusalText(r) });
    }
    for (const [clockId, far] of [...this.fars].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const r = far.terrainRefusal();
      if (r) out.push({ islandId: null, clockId, bodyId: r.bodyId, text: refusalText(r) });
    }
    return out;
  }

  /**
   * The executor with the await protocol of 7.6: `run`, and while an island or a far set waits for ground that
   * is ON ITS WAY the loader's promise is awaited and the islands are brought on again, at the same up-time. A
   * refused request is not awaited (it settles only when memory comes free): that island holds, the others
   * are where their plans put them. Nothing is polled: every pass but the first follows a settled request.
   */
  async runAwaited(budget: StepBudget, options: { maxSteps?: number; deferredTicks?: number } = {}): Promise<IslandPlan[]> {
    for (;;) {
      const plans = this.run(budget, options);
      const waits: Promise<void>[] = [];
      for (const h of this.islands.values()) {
        // An island that waits and was not refused waits for a request in flight: the policy's promise is that
        // request's (it is the promise of a refusal only while nothing is in flight).
        if (!this.waitsForTerrain(h) || h.island.terrainRefusal() !== null || (this.fars.get(h.clockId)?.terrainRefusal() ?? null) !== null) continue;
        const p = this.policy.pending();
        if (p !== null) waits.push(p);
      }
      for (const far of this.fars.values()) {
        const p = far.terrainHeld() && far.terrainRefusal() === null ? this.policy.pending() : null;
        if (p !== null) waits.push(p);
      }
      // Nothing waits for an answer that is on its way (what is left, if anything, was refused): done.
      if (waits.length === 0) return plans;
      await Promise.all(waits);
    }
  }

  /**
   * MIGRATION BY VALUE, the sending side (7.3): an island leaves this host at a tick boundary as its bytes in
   * the island codec, with what the receiver goes on from. The directory's record of the island is not
   * touched (the same id; whoever decides the migration fences the epoch when the receiver is another shard);
   * this host lets the island go and gives its terrain slots back. Refused (null) while any pair of it is in
   * contact or soft capture (7.3), and for an unknown island. WHEN to migrate is the executor's
   * (server-persistence): nothing here decides it.
   */
  emigrate(islandId: string): MigratingIsland | null {
    const h = this.islands.get(islandId);
    if (!h) return null;
    if (h.island.captures.length > 0 || h.island.members.some((m) => m.vessel.hold === null && m.vessel.contact.anyContact)) return null;
    this.flushRun(h);
    // Which members are copies made for this island of a vessel that another clock paces (the vessel itself is elsewhere).
    const clones = h.island.members.filter((m) => this.clones.has(m.vessel)).map((m) => m.vessel.id);
    const out: MigratingIsland = { islandId, clockId: h.clockId, tick: h.island.tick, bytes: h.island.encode(), opSeq: h.opSeq, upkeepTick: h.upkeepTick, replan: [...h.replan].sort(), clones, orders: h.island.members.map((m) => [m.vessel.id, this.orderOf(m.vessel.id)]) };
    h.island.dispose();
    this.islands.delete(islandId);
    this.islandsVersion++;
    this.neighbours.delete(islandId);
    this.tell('islandClosed', islandId);
    return out;
  }

  /**
   * MIGRATION BY VALUE, the receiving side: the island restored from its bytes is the island that left, and
   * goes on at the same tick: the same hash at every control tick as if it had never moved (the island codec
   * holds everything the hash covers; what the host kept beside it travels in `MigratingIsland`). The vessels
   * the directory holds outside islands are asked of `HostOptions.materialise` when an island needs one.
   */
  immigrate(m: MigratingIsland): HostedIsland {
    if (this.islands.has(m.islandId)) throw new Error(`universe host: island "${m.islandId}" is here already`);
    const island = decodeIsland(this.islandDeps, m.bytes);
    if (island.tick !== m.tick) throw new Error(`universe host: the bytes of island "${m.islandId}" are of tick ${island.tick}, not of ${m.tick}`);
    island.recordOps = this.recordOps;
    const h: HostedIsland = { id: m.islandId, island, clockId: m.clockId, journal: [], replan: new Set(m.replan), stepRun: 0, opSeq: m.opSeq, behind: false, upkeepTick: m.upkeepTick, terrainWait: false, terrainHold: false, terrainText: null };
    this.islands.set(h.id, h);
    this.islandsVersion++;
    for (const [id, order] of m.orders) if (!this.orders.has(id)) this.orders.set(id, order);
    this.arrivals = Math.max(this.arrivals, ...m.orders.map(([, order]) => order + 1), 0);
    for (const id of m.clones) {
      const member = island.member(id);
      if (member) this.clones.add(member.vessel);
    }
    this.tell('islandOpened', h.id, h.clockId, 'migrated');
    return h;
  }

  /** The host is let go (a shard that drains, a universe that ends): every island and far set gives back what it held of the terrain. */
  dispose(): void {
    for (const h of this.islands.values()) h.island.dispose();
    for (const far of this.fars.values()) far.dispose();
    this.islands.clear();
    this.fars.clear();
  }

  private farTick(far: FarSet): number {
    let tick = 0;
    for (const o of far.objects) if (!o.removed) tick = Math.max(tick, o.reducedTick);
    return tick;
  }

  /** The neighbourhood of an island above its vessel budget is closed to new arrivals (7.2): its pilots and those near are told. */
  private keepOut(h: HostedIsland): void {
    const rec = this.u.islands.get(h.id);
    if (!rec) return;
    const accountIds: string[] = [];
    for (const p of this.u.pilots.values()) if (p.vesselId !== null && rec.vessels.has(p.vesselId)) accountIds.push(p.accountId);
    this.tell('effect', { kind: 'notice', accountIds: accountIds.sort(), notice: 'keepOut', text: 'KEEP OUT: this island is above its vessel budget and runs behind', vesselIds: [...rec.vessels].sort(), untilUpMs: null });
  }
}

/** The report of an advance that was not made because an object of the island's clock waits for its body. */
function heldReport(): AdvanceReport {
  return { events: [], ops: [], commands: [], departures: [], arrivals: [], replan: [], incompleteTerrain: false, held: true, frameChange: null };
}

/**
 * Replay a journal on the island of a checkpoint (ARCHITECTURE 15.3, 28.2 "Replay"): the calls of the rows,
 * in order. Throws when a rails advance does not land on its recorded tick. Returns the island; compare
 * `hash()` with the live island's.
 */
export function replayJournal(deps: IslandDeps, checkpoint: Uint8Array, rows: readonly JournalRow[]): Island {
  const island = decodeIsland(deps, checkpoint);
  for (const row of rows) {
    switch (row.kind) {
      case 'input':
        island.applyInput(row.input as IslandInput);
        break;
      case 'step':
        while (island.tick < row.tick) island.step();
        break;
      case 'advance':
        island.advanceTo(row.tick);
        if (island.tick !== row.tick) throw new Error(`replay: a rails advance recorded as landing on tick ${row.tick} landed on ${island.tick}`);
        break;
      case 'add': {
        const add = row.input as { vessel: Vessel; options: AddOptions };
        island.add(cloneVessel(add.vessel), { ...add.options });
        break;
      }
      case 'remove': {
        const remove = row.input as { vesselId: string; reason: 'left' | 'removed' };
        island.remove(remove.vesselId, remove.reason);
        break;
      }
      case 'settle':
        island.settle((row.input as { vesselId: string }).vesselId);
        break;
      case 'margins':
        island.refreshMargins();
        break;
      case 'clearing': {
        const c = row.input as { a: string; b: string; on: boolean; sinceTick: number };
        island.setClearing({ a: c.a, b: c.b, sinceTick: c.sinceTick }, c.on);
        break;
      }
      case 'pose': {
        const p = row.input as { vesselId: string; r: Vec3; v: Vec3; q: Quat; w: Vec3 };
        const m = island.member(p.vesselId);
        if (!m) throw new Error(`replay: a pose correction of "${p.vesselId}" at tick ${row.tick}, which the island does not hold`);
        island.applyOp({ op: 'pose', slot: m.slot, r: p.r, v: p.v, q: p.q, w: p.w });
        break;
      }
    }
  }
  return island;
}
