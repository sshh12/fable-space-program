/**
 * LocalSession over the in-process universe (docs/ARCHITECTURE.md 17.1; MIGRATION_V2 step 4.2): a directory
 * (`Universe`), its host of real islands (`UniverseHost`), no sockets, no lag, authoritative state presented
 * directly. It stands BESIDE the single-clock host `World` of src/sim/world, which `createSession` still
 * returns until session-switch (step 4.3).
 *
 * ONE PILOT ON THE LIVE CLOCK, AND THE SESSION OWNS UP-TIME. The universe is given a time source the session
 * moves (`ManualTime`): whenever the pilot's island has reached a tick, up-time is moved to where the live
 * clock reads that tick. So the pilot is on the live clock at 1x, at 4x and through rails warp alike
 * (`TimeView` of a solo session: relation 'live', offset 0), and warp is the session moving time, bounded
 * by v1's warp ladder: the local rules make a solo flight behave as v1 did.
 *
 * What is the universe's here and was `World`'s own: the vessels the session does not fly are rows of the
 * directory, held by value in the far set of the live clock; formation about the pilot's island is the
 * host's (U4 admit, the hand-over to passive, the Reduced tier); every UNATTENDED COMMANDABLE SHIP that meets
 * air, or that the pilot left while it could not coast, runs in ITS OWN ISLAND at full fidelity whatever body
 * it is about, stepped with the pilot's clock: the pilot's rails warp is bounded by it, and the refusal names
 * the craft and the reason. Another craft's loss does not fail the objectives of the pilot's craft.
 *
 * What is shared with `World`: the view (`Presenter`, `Planning`, `PilotSeat`) of src/sim/view, and of
 * src/sim/world the pacer, the warp ladder, the pilot's commands, the record of fates and the state hash,
 * each of which takes the narrow interface it reads (`PacedClock`, `LadderHost`, `CommandHost`, `DebrisHost`,
 * `HashedSession`): this session is one of each, with no cast. The objectives are the universe's observer
 * (`ObjectivesObserver` of src/universe/objectives.ts), attached to the craft the pilot flies.
 */
import type { ControlInputs, PlayerCommands } from '@/core/contracts/controls';
import { MAX_PHYSICS_WARP_INDEX, PHYSICS_DT, WARP_LEVELS, type DefLibrary, type ScenarioDef } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import type { LocalSession, SessionDebug } from '@/core/contracts/session';
import { CONTROL_TICK_STEPS, type SimEvent, type SimSnapshot } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { clockUpMsAt } from '@/core/contracts/universe';
import { v3, type Vec3 } from '@/core/math/vec3';
import { createBodySystem, type BodySystem } from '@/sim/bodies/bodySystem';
import { ceilTick, nearestTick, tickOfInstant, utOfTick } from '@/sim/clock';
import type { AdvanceReport, BodyFrames, FarSet, IntegrationCause, Island, IslandCounters, TerrainPolicy, TerrainRefusal } from '@/sim/island';
import { warpFactor } from '@/sim/orbit/warp';
import { seededCraftIds, type CraftIdSource, type Vessel } from '@/sim/vessel';
import { PATCH_REFRESH_STEPS, Planning } from '@/sim/view/planning';
import { Presenter, type HostBlocks, type PresentedHost } from '@/sim/view/presenter';
import { PilotSeat, type SeatHost } from '@/sim/view/seat';
import { PILOT_ACCOUNT, type WorldStats } from '@/sim/world/api';
import { makeCommands } from '@/sim/world/commands';
import { Debris, type DebrisFate } from '@/sim/world/debris';
import { FramePacer, type PacedClock } from '@/sim/world/pacing';
import { awaitStartTerrain, placeStart, scenarioOf, settleLanded, settleRequests, warmStartSurface } from '@/sim/world/start';
import { sessionStateHash } from '@/sim/world/stateHash';
import { WarpLadder } from '@/sim/world/warpLadder';
import { UniverseHost, type HostFate, type HostedIsland } from '@/universe/host';
import { ObjectivesObserver, vesselOfCraft } from '@/universe/objectives';
import { ManualTime, MemoryStorage } from '@/universe/memory';
import { debugSetTick, debugSetVesselState, islandsOfClock, settleOutside } from '@/universe/sessionSupport';
import { Universe } from '@/universe/universe';

export interface LocalSessionOptions {
  /** The terrain authority the simulation collides with. */
  terrain: TerrainProvider;
  /** Where craft ids come from. Default: the local universe's seeded counter, so a session is reproducible. */
  ids?: CraftIdSource;
  /** The render root of the snapshots: the active vessel's SOI body (default), or the library's root body, never replaced. */
  renderRoot?: 'soiBody' | 'rootBody';
}

/** What another vessel is doing that holds the pilot's clock, in the words of the refusal that names it. */
const HOLDS_THE_CLOCK: Record<IntegrationCause, string> = {
  staging: 'is in a stage sequence',
  engine: 'has an engine burning',
  thrusters: 'is firing its thrusters',
  contact: 'is on the ground or in the water',
  chute: 'is under a parachute',
  atmosphere: 'is in an atmosphere',
  terrain: 'is close to the ground',
  margin: 'is close to another vessel',
  entry: 'is about to enter an atmosphere or to meet the ground',
};

const NO_ISLANDS: readonly Island[] = [];
const NO_COUNTERS: IslandCounters = { steps: 0, railsAdvances: 0, freeSteps: 0, probeSubsteps: 0, pairSubsteps: 0, armedTests: 0, armedSweeps: 0 };

export class LocalUniverseSession implements LocalSession, PresentedHost, PacedClock, SeatHost {
  readonly defs: DefLibrary;
  readonly scenario: ScenarioDef;
  readonly ready: Promise<void>;
  readonly commands: PlayerCommands;
  readonly debug: SessionDebug;
  readonly system: BodySystem;
  readonly frames: BodyFrames;
  readonly rules: UniverseRules;
  readonly terrain: TerrainProvider;
  readonly policy: TerrainPolicy;
  readonly plan: Planning;
  readonly view: Presenter;
  readonly seat: PilotSeat;
  readonly ladder: WarpLadder;
  /** The objectives of the craft the pilot flies (the scenario's craft; the craft of the vessel the pilot takes). */
  readonly mission: ObjectivesObserver;
  readonly debris: Debris;

  /** The in-process universe: the directory, its host of islands, and the time and the store it was given. */
  readonly directory: Universe;
  readonly universeHost: UniverseHost;
  readonly time: ManualTime;
  readonly storage: MemoryStorage;

  private readonly pacer: FramePacer;
  private readonly ids: CraftIdSource;
  private readonly startPad: string;
  private readonly startCraftId: string;
  private readonly startTick: number;
  private placed: { vessel: Vessel; bodyId: string };
  /** The pilot's island as the seat and the view hold it (journaled), and the hosted island behind it; the last one when the pilot has none. */
  private pilotIsland: Island | null = null;
  private hosted: HostedIsland | null = null;
  private readonly retired: IslandCounters = { ...NO_COUNTERS };
  /** The tick of the session's clock (the pilot's island's while there is one). */
  private clockTick: number;
  private started = false;
  private wasHeld = false;
  private wasGrounded = false;
  /** The vessel that held the objectives' craft when last asked (the first row looked at the next time). */
  private craftVessel: string | null = null;

  /** Every vessel of the session in the order it came into being (the order of the snapshot and of the state hash). */
  roster: Vessel[] = [];
  active: Vessel;
  /** Vessels that are gone since the last control tick (they leave the roster there). */
  readonly gone = new Set<Vessel>();

  revision = 0;
  stepCount = 0;
  private lastAdvanceOnRails = false;
  railsWarpActive = false;
  private railsAdvances = 0;
  stateSerial = 0;
  warpStamp = -1;
  mustStamp = -1;
  private mustCached = false;
  cheatCounter = 0;
  incompleteQueries = 0;
  terrainWarpClamps = 0;

  constructor(defs: DefLibrary, scenarioId: string, opts: LocalSessionOptions) {
    const { scenario, startPad } = scenarioOf(defs, scenarioId);
    this.startPad = startPad;
    this.defs = defs;
    this.scenario = scenario;
    this.terrain = opts.terrain;
    this.rules = defs.rules?.['local'] ?? DEFAULT_UNIVERSE_RULES;
    this.system = createBodySystem(defs);
    this.ids = opts.ids ?? seededCraftIds();
    this.startCraftId = this.ids.next(scenario.vehicle);
    this.startTick = tickOfInstant(scenario.startUt, `scenarios/${scenarioId}.json: startUt`);
    this.clockTick = this.startTick;
    // The local universe: its epoch is the scenario's start (ARCHITECTURE 7.7), its time the session's to move.
    this.time = new ManualTime(0, 0);
    this.storage = new MemoryStorage(8);
    this.directory = new Universe({ defs, system: this.system, rules: this.rules, time: this.time, storage: this.storage, epochTick: this.startTick, craftIds: this.ids });
    this.universeHost = new UniverseHost({ universe: this.directory, terrain: opts.terrain, padDuties: false, ownerOf: () => PILOT_ACCOUNT });
    this.universeHost.retainJournal = false;
    this.frames = this.universeHost.frames;
    this.policy = this.universeHost.policy;
    this.mission = new ObjectivesObserver(defs, scenario, this.startCraftId, {
      frames: this.frames,
      terrain: opts.terrain,
      ut: () => this.ut,
      vesselOf: (craftId) => (this.craftVessel = vesselOfCraft(this.directory.vessels, craftId, this.craftVessel)),
      islandOf: (vesselId) => this.universeHost.islandOfMember(vesselId)?.island ?? null,
      patches: () => {
        this.ensurePatches();
        return this.plan.patches.current;
      },
      facts: () => ({ incompleteQueries: this.incompleteQueries, terrainWarpClamps: this.terrainWarpClamps, vesselCount: this.roster.length }),
      resting: (bodyId, exceptVesselId) => this.restingOn(bodyId, exceptVesselId),
      emit: (event) => this.view.push(event),
    });
    this.debris = new Debris(this, startPad);
    this.plan = new Planning(this.frames);
    this.plan.targetBodyId = scenario.target && defs.bodies[scenario.target] ? scenario.target : null;
    this.plan.onPatches = () => this.relimit();
    this.ladder = new WarpLadder(this.system);
    this.view = new Presenter(this, opts.renderRoot ?? 'soiBody');
    this.seat = new PilotSeat(this, PILOT_ACCOUNT);
    this.pacer = new FramePacer(this);
    this.universeHost.protect = (v) => this.plan.targetCraft?.vesselId === v.id;
    this.universeHost.clockDriver = (clockId, tick) => this.driveClock(clockId, tick);
    this.universeHost.listener = {
      events: (source, events) => this.heard(source.islandId, source.bodyId, events),
      gone: (fate) => this.lost(fate),
    };
    this.commands = makeCommands(this);
    this.debug = this.makeDebug();
    // The scenario vessel on the surface the terrain authority has before its tiles are in: what the start's
    // terrain is asked for. A pad or landed start is placed again on the final surface (`initialise`).
    const placed = placeStart(this.defs, this.frames, scenario, startPad, { craftId: this.startCraftId, ids: this.ids }, this.startTick, false);
    this.placed = placed;
    this.active = placed.vessel;
    this.ready = this.initialise();
    // A caller that never awaits `ready` still gets its errors through the next step.
    this.ready.catch(() => undefined);
  }

  // ---------------------------------------------------------------------------------------- the clock

  get tick(): number {
    return this.clockTick;
  }

  get ut(): number {
    return utOfTick(this.clockTick);
  }

  /** The pilot's island (journaled: every call of the seat and the view that changes it is a journal row). */
  get island(): Island {
    if (!this.pilotIsland) throw new Error('LocalSession: await session.ready before the first step, advance or snapshot');
    return this.pilotIsland;
  }

  /** The objects of the session's clock outside its islands. */
  get far(): FarSet {
    return this.universeHost.far(this.directory.live.id);
  }

  touch(): void {
    this.stateSerial++;
  }

  /**
   * Every other island the session sees beside the pilot's (`PresentedHost.islands`): the islands of its clock
   * (a ship of the pilot's that flies unattended in an island of its own). The snapshot lists their members.
   */
  get islands(): readonly Island[] {
    const all = this.universeHost.islands;
    if (all.size === 0 || (all.size === 1 && this.hostedIsland() !== null)) return NO_ISLANDS;
    const out: Island[] = [];
    for (const h of islandsOfClock(this.universeHost, this.directory.live.id)) if (h !== this.hosted) out.push(h.island);
    return out;
  }

  /** The cached command-authority flag of a vessel, as its island (the pilot's or another of the session) or the far set keeps it. */
  controllable(v: Vessel): boolean {
    const h = this.hostedIsland();
    const mine = h ? h.island.member(v.id) : null;
    if (mine) return mine.controllable;
    return this.universeHost.islandOfMember(v.id)?.island.member(v.id)?.controllable ?? this.far.find(v.id)?.controllable ?? false;
  }

  /** The place of a vessel in the order the session's vessels came into being. */
  orderOf(v: Vessel): number {
    return this.universeHost.orderOf(v.id);
  }

  /** The session's clock is the live clock: up-time is moved to where it reads the tick an island has reached. */
  private driveClock(clockId: string, tick: number): void {
    const live = this.directory.live;
    if (clockId !== live.id) return;
    const at = clockUpMsAt(live, tick);
    const now = this.time.upMs();
    if (at !== null && at > now) this.time.advance(at - now);
  }

  /** The island that holds the pilot's vessel now, as the host has it; null when the pilot has none. */
  private hostedIsland(): HostedIsland | null {
    const h = this.hosted;
    return h && this.universeHost.islands.get(h.id) === h ? h : null;
  }

  /** Follow the pilot's vessel to the island that holds it (a seat taken, an island re-formed about another vessel). */
  private follow(): void {
    const id = this.directory.vessels.get(this.active.id)?.islandId ?? null;
    const h = id !== null ? this.universeHost.islands.get(id) ?? null : null;
    if (!h || h === this.hosted) return;
    if (this.hosted) for (const k of Object.keys(this.retired) as (keyof IslandCounters)[]) this.retired[k] += this.hosted.island.counters[k];
    this.hosted = h;
    this.pilotIsland = this.universeHost.journaled(h.id);
    this.clockTick = h.island.tick;
  }

  // ------------------------------------------------------------------------------------- start state

  private async initialise(): Promise<void> {
    const sc = this.scenario;
    const kind = sc.start.kind;
    const tick = this.startTick;
    await awaitStartTerrain(this.defs, this.frames, this.policy, this.rules, sc, this.startPad, this.placed.bodyId, this.placed.vessel, utOfTick(tick));
    if (kind === 'pad' || kind === 'landed') {
      // Placed on the final surface (pad elevation 'terrain' resolved; the landed vessel set down).
      const placed = placeStart(this.defs, this.frames, sc, this.startPad, { craftId: this.startCraftId, ids: this.ids }, tick, true);
      settleLanded(this.frames, sc, placed, tick);
      this.placed = placed;
    }
    const { vessel, bodyId } = this.placed;
    // The craft enters the universe by value and the session takes its seat (U8b: on the live clock).
    const u = this.directory;
    this.universeHost.enter(vessel, bodyId, tick, u.live.id, { seated: true });
    u.connect(PILOT_ACCOUNT, PILOT_ACCOUNT);
    const seat = u.attach(PILOT_ACCOUNT, vessel.id);
    if (!seat.ok) throw new Error(`LocalSession: the scenario's craft could not be seated: ${seat.reason}`);
    this.universeHost.settle();
    u.flownTo(PILOT_ACCOUNT);
    this.roster = [vessel];
    this.active = vessel;
    this.follow();
    const body = this.frames.info(bodyId);
    this.view.reset(bodyId);
    this.plan.resetNavball(v3.len(this.island.stateOf(vessel.id)!.r) - body.radius, body.def.navballSwitchAltitude);
    this.seat.sendReference();
    if (kind !== 'pad') this.mission.liftoffUt = sc.startUt;
    if (kind === 'pad' || kind === 'landed') warmStartSurface(this.frames, this.island.bodyId, this.active, this.ut);
    // The island has the ground of its body before it is read: the body of an away world the craft starts within reach of is asked for and awaited.
    if (this.held) {
      await settleRequests(this.policy, `scenarios/${this.scenario.id}.json`);
      void this.held;
    }
    for (const v of this.roster) this.island.settle(v.id);
    this.plan.patchesDirty = true;
    this.plan.stageInfoDirty = true;
    this.warpStamp = -1;
    this.mustStamp = -1;
    this.far.stampAges(this.tick);
    this.view.clearEvents();
    this.started = true;
    this.touch();
  }

  // -------------------------------------------------------------------------------------- the pilot

  setControls(inputs: ControlInputs): void {
    this.seat.setControls(inputs);
  }

  /** A live control input ends rails warp. */
  liveInput(): void {
    if (this.ladder.index > MAX_PHYSICS_WARP_INDEX) this.setWarpIndex(0, 'Control input');
  }

  /** The plan changed: the warp limits are looked at again before the next advance. */
  relimit(): void {
    this.warpStamp = -1;
  }

  /**
   * Move the pilot to another vessel: the seat ends on the one it was in (U16, an explicit leave: the vessel
   * goes passive where it coasts, and flies on unattended in its island where it cannot) and is taken on the
   * next (U8b). A vessel nobody can be seated in (debris) is followed without a seat.
   */
  takeVessel(next: Vessel): void {
    const prev = this.active;
    const u = this.directory;
    const held = this.hostedIsland() ? this.island.seatOf(PILOT_ACCOUNT)?.controls : undefined;
    if (u.pilots.get(PILOT_ACCOUNT)?.vesselId) u.leave(PILOT_ACCOUNT);
    this.universeHost.settle();
    this.active = next;
    this.view.regain();
    // (U8b (iii): a vessel the directory holds is seated on the live clock from its head; the head is where its far set has it now.)
    settleOutside(this.universeHost, next.id, this.tick);
    const seat = u.attach(PILOT_ACCOUNT, next.id);
    this.universeHost.settle();
    // The objectives are those of the craft the pilot flies.
    this.mission.attach(next.crafts[next.helm.craft]?.craftId ?? next.id);
    this.follow();
    if (seat.ok && this.hostedIsland()) {
      if (held) this.seat.input({ kind: 'controls', vesselId: next.id, controls: held, sasHold: null });
      this.seat.sendReference();
    }
    if (this.view.follow()) this.touch();
    this.plan.clear();
    this.warpStamp = -1;
    this.mustStamp = -1;
    this.view.push({ type: 'activeVesselChanged', ut: this.ut, vesselId: next.id, previousVesselId: prev.id });
    this.touch();
  }

  /** Where every other vessel of the session that is held on the surface of `bodyId` stands (the objectives' "left on the surface"). */
  private *restingOn(bodyId: string, exceptVesselId: string): Iterable<Vec3> {
    for (const v of this.roster) {
      if (v.id === exceptVesselId || v.hold === null) continue;
      const e = this.view.entry(v);
      if (e && e.bodyId === bodyId) yield v.r;
    }
  }

  /** The active vessel is gone: the nearest survivor takes over, a controllable one first, else the heaviest piece. */
  private handOver(): void {
    let next: Vessel | null = null;
    for (const v of this.roster) {
      if (this.gone.has(v)) continue;
      if (!next) next = v;
      else if (this.controllable(v) !== this.controllable(next)) next = this.controllable(v) ? v : next;
      else if (v.mp.mass > next.mp.mass) next = v;
    }
    if (next) this.takeVessel(next);
    else this.view.keepWreck();
  }

  // ---------------------------------------------------------------------------------------- stepping

  get needsIntegration(): boolean {
    return this.mustIntegrate();
  }

  /** The islands of the session beside the pilot's (a ship of the pilot's that flies unattended in its own). */
  private otherIslands(): HostedIsland[] {
    const out: HostedIsland[] = [];
    for (const h of this.universeHost.islands.values()) if (h !== this.hosted) out.push(h);
    return out;
  }

  /** True when any vessel of the session must be integrated: in the pilot's island, or in another of the session's. */
  mustIntegrate(): boolean {
    if (this.mustStamp !== this.stateSerial) {
      this.mustStamp = this.stateSerial;
      const h = this.hostedIsland();
      this.mustCached = (h !== null && h.island.mustIntegrate()) || this.otherIslands().some((o) => o.island.mustIntegrate());
    }
    return this.mustCached;
  }

  ensurePatches(): void {
    this.plan.ensurePatches(this.view.subject());
  }

  /**
   * The clock may not move: an island of the session, or an object outside them, needs ground that is not in
   * memory yet (`Island.terrainHeld`, `FarSet.terrainHeld`: the body of an away world a vessel is within reach
   * of). A step or an advance asked of the session then does nothing; a caller that awaits `terrainPending()`
   * before each never meets it. (The question itself asks the terrain authority for what is needed.)
   */
  get held(): boolean {
    let held = this.far.terrainHeld();
    for (const h of this.universeHost.islands.values()) if (h.island.terrainHeld()) held = true;
    // The pilot's craft has the ground of its body, or has it no more: the plan is made again on the surface it now has.
    const mine = this.hostedIsland();
    const grounded = mine !== null && this.view.present && this.frames.awayGround(mine.island.bodyId) && mine.island.hasGround(this.active.id);
    if (grounded !== this.wasGrounded) this.plan.patchesDirty = true;
    if (held !== this.wasHeld || grounded !== this.wasGrounded) this.touch();
    this.wasGrounded = grounded;
    return (this.wasHeld = held);
  }

  /** The terrain authority's refusal that holds the clock (over its byte budget), null = none. */
  terrainRefusal(): TerrainRefusal | null {
    for (const h of this.universeHost.islands.values()) {
      const refused = h.island.terrainRefusal();
      if (refused !== null) return refused;
    }
    return this.far.terrainRefusal();
  }

  step(): void {
    this.policy.throwIfBroken();
    if (this.held) return;
    const burnFrom = this.seat.beforeStep(this.tick % CONTROL_TICK_STEPS === 0);
    const ut0 = this.ut;
    const h = this.hostedIsland();
    let report: AdvanceReport | null = null;
    if (h) {
      report = this.universeHost.step(h.id);
      this.clockTick = h.island.tick;
    } else {
      // The pilot has no vessel: the clock goes on with what is left of the session.
      this.clockTick++;
      this.universeHost.tickFar(this.directory.live.id, this.clockTick, false);
    }
    this.others();
    if (report) this.absorbView(report, ut0);
    this.seat.afterStep(burnFrom);
    if (report?.incompleteTerrain) this.incompleteQueries++;
    this.revision++;
    this.stepCount++;
    this.lastAdvanceOnRails = false;
    this.railsWarpActive = false;
    this.afterAdvance(PHYSICS_DT, this.tick % CONTROL_TICK_STEPS === 0);
    if (this.view.focus().mode !== 'rails' && this.stepCount % PATCH_REFRESH_STEPS === 0) this.plan.patchesDirty = true;
    this.touch();
  }

  /** Every other island of the session is brought to the clock's tick: stepped while it must be integrated, on rails otherwise. */
  private others(): void {
    const host = this.universeHost;
    for (const o of this.otherIslands()) {
      for (let guard = 0; host.islands.get(o.id) === o && o.island.tick < this.clockTick; guard++) {
        if (!o.island.mustIntegrate() && host.advanceTo(o.id, this.clockTick) !== null) continue;
        if (host.step(o.id) === null) break;
      }
    }
  }

  /** Events of an island's advance or of the objects outside the islands, as the session keeps them: the view's queue, the plan, the objectives. */
  private heard(islandId: string | null, bodyId: string, events: readonly SimEvent[]): void {
    if (islandId === null) {
      for (const e of events) this.view.push(e);
      return;
    }
    const mine = this.hosted !== null && islandId === this.hosted.id;
    // (The positions of an island's events are in that island's frame: the view is told whose they are.)
    this.view.pushAll(events, bodyId, mine ? undefined : this.universeHost.islands.get(islandId)?.island);
    if (mine) for (const ev of events) this.plan.noteEvent(ev);
    // The objectives are those of the pilot's craft: the observer keeps the events of that craft's vessel and no other's.
    this.mission.heard(events);
  }

  /** A vessel of the session is gone for good: its fate on record, out of the roster at the next control tick. */
  private lost(fate: HostFate): void {
    // (A member the directory removed by its own rule leaves its island before the host reads it: the fate then
    // names the vessel only, and the vessel is the session's own. Hand-off 1.L states the host's gap.)
    const v = fate.vessel ?? this.roster.find((x) => x.id === fate.vesselId) ?? null;
    if (!v || this.gone.has(v)) return;
    const reason: DebrisFate['reason'] = fate.reason === 'burnedUp' || fate.reason === 'impact' || fate.reason === 'expired' || fate.reason === 'limit' ? fate.reason : fate.reason === 'pressure' ? 'limit' : 'lost';
    // (An island tells of its own member's end in its events; what ends outside one, or by the directory's rules, is announced here.)
    this.debris.fate(v, fate.bodyId, reason, fate.ut, fate.from === 'outside');
    this.gone.add(v);
    // The pilot's own vessel, gone by the directory's rule (beyond the lost distance, rolled back): nothing is left to fly.
    if (v === this.active && this.view.present && this.view.entry(v) === null) this.view.lose({ vesselId: v.id, name: v.name, vessel: v, bodyId: fate.bodyId, ut: fate.ut, reason: 'destroyed', latitude: fate.latitude, longitude: fate.longitude, revision: 0 });
  }

  /**
   * What an input of the seat that was applied at once did (a staging command: `makeCommands` hands its
   * report here): the directory learns of the vessels born, then the session does.
   */
  absorb(report: AdvanceReport, ut0: number): void {
    const h = this.hostedIsland();
    if (h) this.universeHost.took(h.id, report);
    this.absorbView(report, ut0);
  }

  /** What an advance of the pilot's island did, as the session sees it: new vessels, lost vessels, a new frame. (Its events came through `heard`.) */
  private absorbView(report: AdvanceReport, ut0: number): void {
    const activeId = this.active.id;
    for (const a of report.arrivals) {
      const at = this.universeHost.vesselOf(a.vesselId);
      if (!at || this.roster.includes(at.vessel)) continue;
      this.roster.push(at.vessel);
      if (a.fromVesselId === activeId) this.mission.noteSeparation(ut0);
      this.plan.stageInfoDirty = true;
    }
    for (const d of report.departures) {
      this.gone.add(d.vessel);
      if (d.vessel === this.active) this.view.lose(d);
    }
    if (report.replan.includes(activeId)) this.plan.patchesDirty = true;
    if (report.frameChange && this.view.present) {
      const f = report.frameChange;
      if (this.view.follow()) this.touch();
      this.mission.noteSoiChange(f.fromBodyId, f.toBodyId, f.ut, this.seat.frameChanged(f.fromBodyId, f.toBodyId));
      this.warpStamp = -1;
    }
  }

  /** Bookkeeping after a physics step (dt > 0) or a rails advance (dt = 0); `due`: at the control-tick cadence. */
  private afterAdvance(dt: number, due: boolean): void {
    if (this.view.present) {
      this.seat.afterAdvance();
      this.mission.observe(dt, due);
    }
    if (due) this.upkeep();
  }

  /** Control-tick cadence, the session's part (formation, the fragments and the budgets are the host's): the roster, the hand-over of the pilot, the mission state. */
  private upkeep(): void {
    if (this.gone.size > 0) {
      if (!this.view.present) this.handOver();
      this.roster = this.roster.filter((v) => !this.gone.has(v));
      this.gone.clear();
    }
    this.follow();
    if (!this.mission.failed && !this.roster.some((v) => this.controllable(v))) this.mission.fail('Every command part was lost');
  }

  /**
   * A further craft of the session's account enters its universe by value at the clock's tick, given in BCI
   * of `bodyId`: a passive row of the directory, held in the far set of the live clock like every vessel the
   * pilot is not flying (a second ship left parked, a scene of a lab or a test).
   */
  addVessel(vessel: Vessel, bodyId: string): void {
    this.universeHost.enter(vessel, bodyId, this.tick);
    if (!this.roster.includes(vessel)) this.roster.push(vessel);
    this.warpStamp = -1;
    this.mustStamp = -1;
    this.touch();
  }

  /** Formation about the pilot's island, now (the host's rule: ARCHITECTURE 7.3). */
  form(): void {
    const h = this.hostedIsland();
    if (h) this.universeHost.form(h);
    this.universeHost.settle();
  }

  // ------------------------------------------------------------------------------- the clock's advance

  advanceRails(targetUt: number): number {
    this.policy.throwIfBroken();
    if (targetUt > this.ut) this.advanceRailsToTick(ceilTick(targetUt));
    return this.ut;
  }

  advanceRailsToTick(requestTick: number): void {
    if (!(requestTick > this.tick) || this.held) return;
    this.refresh();
    if (this.mustIntegrate()) return;
    const h = this.hostedIsland();
    let landing = requestTick;
    if (this.ladder.event) landing = Math.min(landing, ceilTick(this.ladder.event.ut));
    const islandEvent = h ? h.island.nextEvent() : null;
    landing = Math.min(landing, islandEvent ? islandEvent.tick : Infinity, this.far.nextRunTick());
    for (const o of this.otherIslands()) {
      const e = o.island.nextEvent();
      if (e) landing = Math.min(landing, e.tick);
    }
    if (!(landing > this.tick)) {
      // An event is due: time can only move on by integrating.
      this.setWarpIndex(Math.min(this.ladder.index, MAX_PHYSICS_WARP_INDEX), this.ladder.dueReason(this));
      return;
    }
    this.seat.hintImpact();
    const ut0 = this.ut;
    const from = this.tick;
    let report: AdvanceReport | null = null;
    if (h) {
      // (The island may land before `landing`: on the tick an Armed member leaves its tier, or of its hand-over.)
      report = this.universeHost.advanceTo(h.id, landing);
      this.clockTick = h.island.tick;
      if (this.tick > landing || this.tick < from) throw new Error(`rails advance: the island landed on tick ${this.tick}, the clock asked for ${landing}`);
    } else {
      this.clockTick = landing;
      this.universeHost.tickFar(this.directory.live.id, landing, true);
    }
    this.others();
    if (report) this.absorbView(report, ut0);
    if (this.tick === from) return;
    this.railsWarpActive = true;
    this.revision++;
    this.railsAdvances++;
    this.pacer.lag = 0;
    this.lastAdvanceOnRails = true;
    this.afterAdvance(0, true);
    this.touch();
  }

  advance(realDt: number, onControlTick?: () => void): void {
    this.policy.throwIfBroken();
    this.pacer.advance(realDt, onControlTick);
  }

  // --------------------------------------------------------------------------------------------- warp

  get warpIndex(): number {
    return this.ladder.index;
  }

  setWarpIndex(index: number, reason: string | null): void {
    const idx = Math.max(0, Math.min(WARP_LEVELS.length - 1, Math.round(index)));
    if (idx === this.ladder.index) return;
    this.ladder.index = idx;
    this.view.push({ type: 'warpChanged', ut: this.ut, vesselId: this.active.id, index: idx, factor: warpFactor(idx), reason });
    this.touch();
  }

  /** Recompute the highest allowed warp level, why, and the next warp-limiting event; step down if needed. */
  refreshWarp(): void {
    if (this.warpStamp === this.stateSerial) return;
    this.ladder.refreshFor(this);
    this.nameTheHolder();
    if (this.ladder.index > this.ladder.max) {
      if (this.ladder.terrainClampActive) this.terrainWarpClamps++;
      this.setWarpIndex(this.ladder.max, this.ladder.limitedBy);
    }
    this.warpStamp = this.stateSerial;
  }

  /**
   * The pilot's rails warp is bounded by the minimum over the pilot's own craft: when it is a ship in ANOTHER
   * island of the session that must be integrated (it flies its entry, or its burn, unattended), the refusal
   * names that craft and says why.
   */
  private nameTheHolder(): void {
    const h = this.hostedIsland();
    // (A clock that is held for ground that is not in says that, and the terrain authority's refusal behind it: `time.limitedBy`, kind 'held'.)
    if (!this.view.present || this.ladder.limitKind === 'held' || (h !== null && h.island.mustIntegrate())) return;
    for (const o of this.otherIslands()) {
      for (const m of o.island.members) {
        const cause = o.island.integrationCause(m.vessel.id);
        if (cause === null) continue;
        this.ladder.max = Math.min(this.ladder.max, MAX_PHYSICS_WARP_INDEX);
        this.ladder.limitedBy = `Cannot warp on rails: ${m.vessel.name} ${HOLDS_THE_CLOCK[cause]} (about ${this.frames.info(o.island.bodyId).def.name})`;
        this.ladder.limitKind = 'physics';
        this.ladder.limitVessels = [m.vessel.id];
        this.ladder.event = null;
        return;
      }
    }
  }

  /** The plan and the warp limits brought up to date. */
  refresh(): void {
    this.ensurePatches();
    this.refreshWarp();
  }

  get nextEventUt(): number {
    this.refresh();
    let ut = this.ladder.event ? this.ladder.event.ut : Infinity;
    const h = this.hostedIsland();
    const events = [h ? h.island.nextEvent() : null, ...this.otherIslands().map((o) => o.island.nextEvent())];
    for (const e of events) if (e) ut = Math.min(ut, e.ut);
    return ut;
  }

  terrainPending(): Promise<void> | null {
    // What the islands and the objects outside them need now is asked for by the question itself (`held`).
    void this.held;
    return this.policy.pending();
  }

  // ------------------------------------------------------------------------- snapshot and diagnostics

  /** The blocks of the snapshot that are this host's: its clock, the scenario, the terrain protocol, the objectives. */
  blocks(): HostBlocks {
    return {
      ...this.ladder.blocks(this.tick, this.lastAdvanceOnRails),
      scenario: { id: this.scenario.id, startKind: this.scenario.start.kind, stagesAlreadyFired: this.scenario.stagesAlreadyFired },
      surfaceTargets: this.mission.surfaceTargets,
      terrain: { finalAt: (bodyId, dir) => this.policy.isFinalAt(bodyId, dir), pending: this.policy.pending() !== null, incompleteQueries: this.incompleteQueries },
      milestones: this.mission.milestones.records,
      mission: this.mission.state,
      cheatCounter: this.cheatCounter,
      liftoffUt: this.mission.liftoffUt,
    };
  }

  snapshot(): SimSnapshot {
    return this.view.snapshot(this.pacer.lag);
  }

  peek(): SimSnapshot {
    return this.view.peek();
  }

  stateHash(): string {
    return sessionStateHash(this);
  }

  debrisLog(): readonly DebrisFate[] {
    return this.debris.fates;
  }

  stats(): WorldStats {
    const c = this.hosted ? this.hosted.island.counters : NO_COUNTERS;
    const r = this.retired;
    return { steps: this.stepCount, railsAdvances: this.railsAdvances, patchRefreshes: this.plan.patchRefreshes, terrainRequests: this.policy.requests, terrainWarpClamps: this.terrainWarpClamps, freeSteps: r.freeSteps + c.freeSteps, probeSubsteps: r.probeSubsteps + c.probeSubsteps, pairSubsteps: r.pairSubsteps + c.pairSubsteps };
  }

  clearance(vesselIdA: string, vesselIdB: string): number | null {
    return this.view.clearance(vesselIdA, vesselIdB);
  }

  /** True once `ready` has resolved. */
  get isStarted(): boolean {
    return this.started;
  }

  // --------------------------------------------------------------------------------------------- debug

  /** After a debug mutator: the pilot's island may have been made anew, and everything the view derived of the old state is void. */
  private afterDebug(): void {
    this.follow();
    if (this.view.present && this.hostedIsland()) {
      this.seat.sendReference();
      if (this.view.follow()) this.touch();
    }
    this.far.stampAges(this.tick);
    this.plan.patchesDirty = true;
    this.warpStamp = -1;
    this.mustStamp = -1;
    this.touch();
  }

  /**
   * The debug mutators (`SessionDebug`: tests and scenario capture; every call counts as a cheat). The teleport
   * and the time jump are the universe's (`src/universe/sessionSupport.ts`): the row of the directory, the
   * island record, the island and the far set move with the vessel, and the live clock's mapping with the
   * clock. They exist in an in-process universe only: the universe refuses them unless the caller owns the
   * time it runs on and is alone in it, and a network session has no `debug` at all.
   */
  private makeDebug(): SessionDebug {
    return {
      setVesselState: (vesselId: string, bodyId: string, r: Vec3, v: Vec3): void => {
        const vessel = this.roster.find((x) => x.id === vesselId && this.view.entry(x) !== null);
        if (!vessel || !this.defs.bodies[bodyId] || !v3.isFinite(r) || !v3.isFinite(v)) throw new Error('debug.setVesselState: unknown vessel or body, or a state that is not finite');
        debugSetVesselState(this.universeHost, this.time, this.tick, vesselId, bodyId, r, v);
        this.cheatCounter++;
        this.afterDebug();
      },
      setResource: (vesselId: string, partInstanceId: string, resource: string, kg: number): void => {
        const vessel = this.roster.find((x) => x.id === vesselId && this.view.entry(x) !== null);
        const part = vessel?.parts.find((p) => p.instanceId === partInstanceId);
        const k = part ? (part.def.resources ?? []).findIndex((x) => x.resource === resource) : -1;
        if (!vessel || !part || k < 0 || !Number.isFinite(kg) || kg < 0) throw new Error('debug.setResource: unknown vessel, part or resource');
        this.cheatCounter++;
        part.resources[k] = kg;
        this.plan.stageInfoDirty = true;
        this.touch();
      },
      setUt: (ut: number): void => {
        if (!Number.isFinite(ut)) throw new Error('debug.setUt: invalid time');
        // The clock stays on the tick grid: the time is set to the whole tick nearest to the request.
        const tick = nearestTick(ut);
        const from = this.ut;
        debugSetTick(this.universeHost, this.time, this.tick, tick);
        this.cheatCounter++;
        this.clockTick = tick;
        // The plan moves with the clock.
        for (const n of this.plan.nodes) n.ut += utOfTick(tick) - from;
        this.afterDebug();
      },
    };
  }
}
