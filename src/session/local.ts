/**
 * LocalSession over the in-process universe (docs/ARCHITECTURE.md 17.1; MIGRATION_V2 step 4.2): a directory
 * (`Universe`), its host of real islands (`UniverseHost`), no sockets, no lag, authoritative state presented
 * directly. It is what `createSession` returns since session-switch (step 4.3); the single-clock host `World`
 * that stood before it (src/sim/world) is gone.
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
 * What it took over from `World` unchanged: the view (`Presenter`, `Planning`, `PilotSeat`) of src/sim/view,
 * and beside this file the pacer, the warp ladder, the pilot's commands, the record of fates and the state hash
 * (pacing.ts, warpLadder.ts, commands.ts, debrisLog.ts, stateHash.ts), each of which takes the narrow interface
 * it reads (`PacedClock`, `LadderHost`, `CommandHost`, `DebrisLogHost`, `HashedSession`): this session is one of
 * each, with no cast. The objectives are the universe's observer
 * (`ObjectivesObserver` of src/universe/objectives.ts), attached to the craft the pilot flies.
 */
import type { CommandResult, ControlInputs, PlayerCommands } from '@/core/contracts/controls';
import { MAX_PHYSICS_WARP_INDEX, PHYSICS_DT, WARP_LEVELS, type DefLibrary, type ScenarioDef } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, TICKS_PER_SECOND, type AssemblyView, type CensusEntry, type FeedEvent, type LinkState, type LobbySummary, type PadState, type PresenceSummary, type Prompt, type RosterEntry, type ShipRecord, type TimeOffer, type UniverseRules } from '@/core/contracts/net';
import type { ClientStores, LaunchQueueEntry, LocalSession, PlanningService, SeatResult, SessionDebug, SpawnRequest, Subscriptions, UniverseCommands } from '@/core/contracts/session';
import { CONTROL_TICK_STEPS, type SimEvent, type SimSnapshot } from '@/core/contracts/sim';
import { padLimitsOf, padsOf as sitePads, padTitle } from '@/core/defs/sites';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { clockUpMsAt } from '@/core/contracts/universe';
import { v3, type Vec3 } from '@/core/math/vec3';
import { createBodySystem, type BodySystem } from '@/sim/bodies/bodySystem';
import { ceilTick, nearestTick, tickOfInstant, utOfTick } from '@/sim/clock';
import type { AdvanceReport, BodyFrames, FarSet, IntegrationCause, Island, IslandCounters, TerrainPolicy, TerrainRefusal } from '@/sim/island';
import { makeOrbit } from '@/sim/orbit';
import { warpFactor } from '@/sim/orbit/warp';
import { seededCraftIds, stagingInfo, structureOf, type CraftIdSource, type Vessel } from '@/sim/vessel';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { PATCH_REFRESH_STEPS, Planning } from '@/sim/view/planning';
import { Presenter, type HostBlocks, type PresentedHost } from '@/sim/view/presenter';
import { PilotSeat, type SeatHost } from '@/sim/view/seat';
import { comOf, situationOf } from '@/sim/view/snapshot';
import { awaitStartTerrain, placeStart, scenarioOf, settleLanded, settleRequests, warmStartSurface } from '@/sim/island/start';
import { UniverseHost, type HostFate, type HostedIsland } from '@/universe/host';
import { ObjectivesObserver, vesselOfCraft } from '@/universe/objectives';
import { ManualTime, MemoryStorage } from '@/universe/memory';
import { padsOf as directoryPads, usablePads } from '@/universe/pads';
import type { VehicleFacts } from '@/universe/records';
import { debugSetTick, debugSetVesselState, islandsOfClock, settleOutside } from '@/universe/sessionSupport';
import { Universe } from '@/universe/universe';
import { PILOT_ACCOUNT, type SessionStats } from './api';
import { makeCommands } from './commands';
import { DebrisLog, type DebrisFate } from './debrisLog';
import { FramePacer, type PacedClock } from './pacing';
import { createPlanningService } from './planning';
import { sessionStateHash } from './stateHash';
import { WarpLadder } from './warpLadder';
import { assemblyOf, censusEntryOf, feedEventOf, practicePad, SessionStore, shipRecordOf } from './stores';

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
const OK: CommandResult = { ok: true };
const refused = (reason: string): CommandResult => ({ ok: false, reason });
const NOBODY_ELSE = 'Nobody else is in this universe: Practice has one pilot';
const LOCAL_LINK: LinkState = { state: 'local', rttMs: null, inputMarginMs: null, graceRemaining: null, queuePosition: null, queueEtaSeconds: null, durableTick: null, reason: null };
/** Feed lines a session keeps (newest last). */
const FEED_LINES = 200;

/** The stores of a `LocalSession` as the session itself holds them (each can be told that it changed). */
interface LocalStores extends ClientStores {
  census: SessionStore<ReadonlyMap<string, CensusEntry>>;
  pads: SessionStore<readonly PadState[]>;
  ships: SessionStore<readonly ShipRecord[]>;
  assembly: SessionStore<AssemblyView | null>;
  roster: SessionStore<readonly RosterEntry[]>;
  rules: SessionStore<UniverseRules>;
  presence: SessionStore<{ lobbies: readonly LobbySummary[]; summary: PresenceSummary }>;
  feed: SessionStore<readonly FeedEvent[]>;
  prompts: SessionStore<readonly Prompt[]>;
  link: SessionStore<LinkState>;
  launchQueue: SessionStore<LaunchQueueEntry | null>;
}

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
  readonly debris: DebrisLog;
  /** Spawn, attach, detach, subscriptions, rename, abandon (`UniverseCommands`): Practice has its own pads and never queues. */
  readonly universe: UniverseCommands;
  /** Census, pads, ships, rules, link and the rest of `ClientStores`, from the in-process directory. */
  readonly stores: ClientStores;
  /** The in-process planning service over src/sim/orbit and src/sim/nav. */
  readonly planning: PlanningService;
  private readonly held_: LocalStores;
  private subscriptions: Subscriptions = {};
  private readonly feedLines: FeedEvent[] = [];
  private feedCount = 0;
  /** The pad each craft of the session was put on (the scenario's, and every spawned one), and whether the session has flown to it. */
  private readonly onPad = new Map<string, { site: string; pad: string; flown: boolean }>();
  /** Wall time the pilot last took the seat of a vessel, by vessel id. */
  private readonly lastFlown = new Map<string, number>();
  private spawning = false;
  /** A rate-0 hold of the pilot's clock (`PlayerCommands.hold`), the tick a `warpTo` stops at, and the offer a refused jump left. */
  private holding = false;
  private warpStop: number | null = null;
  private jumpOffer: TimeOffer | null = null;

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
  /** The session has no seat: the pilot left its craft (`detach`), or follows a piece nobody can be seated in. */
  private noSeat = false;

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
    // (`checkpoints: null`: a practice universe is never restored: its store keeps the newest batches and no state.)
    this.universeHost = new UniverseHost({ universe: this.directory, terrain: opts.terrain, padDuties: false, ownerOf: () => PILOT_ACCOUNT, checkpoints: null });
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
    this.debris = new DebrisLog(this, startPad);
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
      // Whatever else the directory decided (a row changed, a seat, a removal): the stores that state it are out of date.
      effect: () => this.storesChanged(),
    };
    this.held_ = this.makeStores();
    this.stores = this.held_;
    this.universe = this.makeUniverse();
    this.planning = createPlanningService({
      defs,
      system: this.system,
      rules: this.rules,
      ut: () => this.ut,
      vessel: (vesselId) => {
        const v = this.roster.find((x) => x.id === vesselId);
        const e = v ? this.view.entry(v) : null;
        if (!v || !e) return null;
        const com = comOf(e);
        return { bodyId: e.bodyId, r: com.r, v: com.v, revision: e.revision, nodes: v === this.active ? this.plan.nodes : [] };
      },
      targetRevision: (target) => (target.kind === 'body' ? (defs.bodies[target.id] ? 0 : null) : (this.directory.vessels.get(target.kind === 'vessel' ? target.id : target.vesselId)?.revision ?? null)),
      inFrame: (patches) => this.view.root.patchesInFrame(patches),
    });
    const seatCommands = makeCommands(this);
    this.commands = {
      ...seatCommands,
      // (Firing a stage is flying the craft: a spawned craft is no longer an unflown seat on its pad.)
      stage: () => {
        if (this.onPad.size > 0) this.flew();
        return seatCommands.stage();
      },
      cycleActiveVessel: (direction) => this.cycle(direction),
      ...this.timeCommands(),
    };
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

  /**
   * The pilot's island as the view, the seat, the commands and the objectives READ it: the island itself (the
   * last one when the pilot has none). What changes it goes through `inputs` (the host's journaled form, a
   * proxy: a read through it costs ten times a read of the island, and the view reads it at every step).
   */
  get island(): Island {
    if (!this.hosted) throw new Error('LocalSession: await session.ready before the first step, advance or snapshot');
    return this.hosted.island;
  }

  /** The pilot's island as the host journals it (`UniverseHost.journaled`): the seat's inputs and `settle` are journal rows. */
  get inputs(): Island {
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
    // (The scenario's craft is flown from the start: on a pad start it stands on the scenario's pad.)
    if (kind === 'pad') this.onPad.set(vessel.id, { site: sc.site, pad: this.startPad, flown: true });
    this.lastFlown.set(vessel.id, this.time.wallMs());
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
    for (const v of this.roster) this.inputs.settle(v.id);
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
    // (A session without a seat has nothing to steer: it left its craft, or follows a piece nobody can be seated in.)
    if (this.noSeat) return;
    this.seat.setControls(inputs);
  }

  /** A live control input ends rails warp and a hold, and is the session's flying to a craft it was seated in on a pad. */
  liveInput(): void {
    if (this.ladder.index > MAX_PHYSICS_WARP_INDEX) this.setWarpIndex(0, 'Control input');
    if (this.onPad.size > 0) this.flew();
    this.holding = false;
    this.warpStop = null;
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
    this.noSeat = !seat.ok;
    if (seat.ok) this.lastFlown.set(next.id, this.time.wallMs());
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
    if (held) {
      // (What is gone holds nothing: the far set lets go of a removed object's body when it is compacted, which the
      // host does at control ticks, and a held clock has none. Asked again without it.)
      this.far.compact();
      held = this.far.terrainHeld();
    }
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
    // (Before `ready` there is no start state to move: the craft enters the universe when its ground is in. A frame
    // loop that never awaits passes its frames and the clock stands, as it does while the session is held.)
    if (!this.started || this.held) return;
    const burnFrom = this.noSeat ? null : this.seat.beforeStep(this.tick % CONTROL_TICK_STEPS === 0);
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
    if (!this.noSeat) this.seat.afterStep(burnFrom);
    if (report?.incompleteTerrain) this.incompleteQueries++;
    this.revision++;
    this.stepCount++;
    this.lastAdvanceOnRails = false;
    this.railsWarpActive = false;
    this.afterAdvance(PHYSICS_DT, this.tick % CONTROL_TICK_STEPS === 0);
    if (this.view.focus().mode !== 'rails' && this.stepCount % PATCH_REFRESH_STEPS === 0) this.plan.patchesDirty = true;
    this.arrived();
    this.touch();
  }

  /** The clock has moved: an offer made at an earlier tick is void, and a `warpTo` that has reached its tick ends at 1x. */
  private arrived(): void {
    this.jumpOffer = null;
    if (this.warpStop !== null && this.tick >= this.warpStop) {
      this.warpStop = null;
      this.setWarpIndex(0, 'Arrived');
    }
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
    if (fate.reason === 'rolledBack' || fate.reason === 'recovered') {
      // Back to the hangar, or recovered from a keep-out (9.4): removed without debris. No fate of a piece of debris is recorded; the removal is said.
      this.view.push({ type: 'vesselRemoved', ut: fate.ut, vesselId: v.id, reason: fate.reason });
      this.policy.drop(`vessel:${v.id}`);
      this.policy.drop(`impact:${v.id}`);
    } else {
      const reason: DebrisFate['reason'] = fate.reason === 'burnedUp' || fate.reason === 'impact' || fate.reason === 'expired' || fate.reason === 'limit' ? fate.reason : fate.reason === 'pressure' ? 'limit' : 'lost';
      // An island tells of its own member's END in its events (burned up, an impact). What ends outside one is
      // announced here, AND SO IS EVERY REMOVAL THE DIRECTORY OR THE HOST DECIDES, WHEREVER THE VESSEL WAS (review 1,
      // finding 16): a fragment whose lifetime is over, the debris limit, the lost distance. A member the host's
      // fragment rule took out of its island is in no island event: the player was not told.
      const decided = fate.reason === 'expired' || fate.reason === 'limit' || fate.reason === 'pressure' || fate.reason === 'lost';
      this.debris.fate(v, fate.bodyId, reason, fate.ut, fate.from === 'outside' || decided);
    }
    this.gone.add(v);
    this.onPad.delete(v.id);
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
      if (!this.noSeat) this.seat.afterAdvance();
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
    // The stores: what flies has moved (stated again once a second of the clock and after a rails advance), and whoever listens is told.
    if (this.lastAdvanceOnRails || this.tick % TICKS_PER_SECOND === 0) this.storesChanged();
    this.flushStores();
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
    if (this.started && targetUt > this.ut) this.advanceRailsToTick(ceilTick(targetUt));
    return this.ut;
  }

  advanceRailsToTick(requestTick: number): void {
    if (!(requestTick > this.tick) || this.held) return;
    this.refresh();
    if (this.mustIntegrate()) return;
    const h = this.hostedIsland();
    let landing = requestTick;
    if (this.warpStop !== null) landing = Math.min(landing, Math.max(this.warpStop, this.tick + 1));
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
    this.arrived();
    this.touch();
  }

  advance(realDt: number, onControlTick?: () => void): void {
    this.policy.throwIfBroken();
    // A hold is rate 0 (`PlayerCommands.hold`): the frames go by and the clock stands. So it does before `ready`.
    if (this.holding || !this.started) return;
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
    const clock = this.ladder.blocks(this.tick, this.lastAdvanceOnRails);
    // (The time strip of a universe of one: the hold as rate 0, and the one offer a refused jump leaves.)
    if (this.holding || this.jumpOffer !== null) clock.time = { ...clock.time, rate: this.holding ? 0 : clock.time.rate, offers: this.jumpOffer ? [this.jumpOffer] : [] };
    return {
      ...clock,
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

  stats(): SessionStats {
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

  // -------------------------------------------------------------------------------------------- stores

  /** What the stores state of the universe may have changed: each is made again when it is next read. */
  private storesChanged(): void {
    const s = this.held_;
    s.census.invalidate();
    s.ships.invalidate();
    s.pads.invalidate();
    s.presence.invalidate();
    // (The assembly view changes with the vessel the pilot is aboard and with that vessel's craft.)
    const seated = this.directory.pilots.get(PILOT_ACCOUNT)?.vesselId ?? null;
    const row = seated !== null ? this.directory.vessels.get(seated) : null;
    const aboard = row ? `${row.id}:${row.crafts.length}:${row.revision}` : '';
    if (aboard !== this.aboardSeen) {
      this.aboardSeen = aboard;
      s.assembly.invalidate();
    }
  }
  private aboardSeen = '';

  /** The listeners of the stores are told of what changed (after a step, an advance, a command: never inside the directory's own work). */
  private flushStores(): void {
    const s = this.held_;
    s.census.flush();
    s.ships.flush();
    s.pads.flush();
    s.presence.flush();
    s.assembly.flush();
    s.feed.flush();
  }

  private say(kind: FeedEvent['kind'], text: string, vesselIds: string[]): void {
    // (One source of truth: the line a socket's `feed` message carries is made by the same function.)
    this.feedLines.push(feedEventOf(++this.feedCount, this.time.wallMs(), this.tick, kind, text, vesselIds, [PILOT_ACCOUNT], false));
    if (this.feedLines.length > FEED_LINES) this.feedLines.splice(0, this.feedLines.length - FEED_LINES);
    this.held_.feed.invalidate();
  }

  /** The craft of the session that stands on a pad now (held there since it was put on it), by `site/pad`. */
  private standing(): Map<string, { vessel: Vessel; flown: boolean }> {
    const out = new Map<string, { vessel: Vessel; flown: boolean }>();
    for (const v of this.roster) {
      const at = this.onPad.get(v.id);
      if (at && v.hold !== null && this.view.entry(v) !== null) out.set(`${at.site}/${at.pad}`, { vessel: v, flown: at.flown });
    }
    return out;
  }

  private makeStores(): LocalStores {
    const u = this.directory;
    const fixed = <T>(value: T): SessionStore<T> => new SessionStore<T>(() => value);
    return {
      census: new SessionStore<ReadonlyMap<string, CensusEntry>>(() => {
        const bodies = this.subscriptions.censusBodies;
        const out = new Map<string, CensusEntry>();
        for (const rec of u.vessels.values()) {
          if (rec.status === 'tombstone' || (bodies && !bodies.includes(rec.bodyId))) continue;
          out.set(rec.id, censusEntryOf(u, rec, PILOT_ACCOUNT, this.universeHost.vesselOf(rec.id)?.vessel.name ?? null));
        }
        return out;
      }),
      pads: new SessionStore<readonly PadState[]>(() => {
        const standing = this.standing();
        const out: PadState[] = [];
        for (const site of this.subscriptions.padSites ?? [this.scenario.site]) {
          if (!this.defs.sites[site]) continue;
          // (Practice has no shared range: nothing at rest is recovered, so nothing at rest closes a pad.)
          for (const base of u.padStates(site, null, false)) {
            const on = standing.get(`${site}/${base.padId}`) ?? null;
            out.push(practicePad(base, this.tick, on ? { vesselId: on.vessel.id, accountId: PILOT_ACCOUNT, callsign: u.callsignOf(PILOT_ACCOUNT), flown: on.flown } : null));
          }
        }
        return out;
      }),
      ships: new SessionStore<readonly ShipRecord[]>(() => {
        const out: ShipRecord[] = [];
        const seatedIn = u.pilots.get(PILOT_ACCOUNT)?.vesselId ?? null;
        for (const rec of u.vessels.values()) {
          if (rec.status === 'tombstone' || (rec.kind !== 'ship' && rec.kind !== 'assembly')) continue;
          const v = this.roster.find((x) => x.id === rec.id);
          const e = v ? this.view.entry(v) : null;
          if (!v || !e) continue;
          const ut = this.ut;
          const com = comOf(e);
          const body = this.frames.info(e.bodyId);
          const o = e.orbit ?? makeOrbit(e.bodyId, body.mu, com.r, com.v, ut);
          const rp = o.conic.p / (1 + o.conic.e);
          const closed = o.period !== null && v.hold === null;
          let deltaV = 0;
          for (let craft = 0; craft < v.crafts.length; craft++) for (const stage of stagingInfo(v, this.view.envOf(e), craft)) deltaV += stage.deltaVVac;
          for (const c of rec.crafts) {
            if (c.ownerId !== PILOT_ACCOUNT || c.parent !== null) continue;
            out.push(
              shipRecordOf(u, rec, c.craftId, PILOT_ACCOUNT, {
                name: v.name,
                situation: situationOf(this.frames, e, ut),
                orbit: closed ? { apoapsisAltitude: 2 / o.alpha - rp - body.radius, periapsisAltitude: rp - body.radius, inclination: o.conic.inc } : null,
                surface: rec.landed ? { latitude: rec.x, longitude: rec.y } : null,
                crew: structureOf(v).crew,
                deltaVRemaining: Number.isFinite(deltaV) ? deltaV : 0,
                nodesSaved: v === this.active ? this.plan.nodes.length : 0,
                flownHere: seatedIn === rec.id,
                lastFlownWallMs: this.lastFlown.get(rec.id) ?? 0,
              }),
            );
          }
        }
        return out;
      }),
      // (A vessel of several craft exists once contact-docking docks two: until then the pilot is aboard a single
      // craft and the view is null. The view is the one a socket's `assembly` message carries.)
      assembly: new SessionStore<AssemblyView | null>(() => assemblyOf(this.universeHost, PILOT_ACCOUNT).view),
      roster: fixed<readonly RosterEntry[]>([]),
      rules: fixed(this.rules),
      presence: new SessionStore(() => {
        const seated = u.pilots.get(PILOT_ACCOUNT)?.vesselId ?? null;
        const bodyId = seated !== null ? (u.vessels.get(seated)?.bodyId ?? null) : null;
        return { lobbies: [] as readonly LobbySummary[], summary: { online: 1, flying: seated !== null ? 1 : 0, byBody: bodyId !== null ? { [bodyId]: 1 } : {}, queued: 0 } };
      }),
      feed: new SessionStore<readonly FeedEvent[]>(() => this.feedLines.slice()),
      prompts: fixed<readonly Prompt[]>([]),
      link: fixed(LOCAL_LINK),
      // Practice never queues: no launch request of this session ever waits.
      launchQueue: fixed<LaunchQueueEntry | null>(null),
    };
  }

  // ------------------------------------------------------------------------------------------ universe

  /** True when the directory would seat the pilot in the vessel (U8b: a craft of the account with a command part). */
  private seatable(vesselId: string): boolean {
    const row = this.directory.vessels.get(vesselId);
    return row !== undefined && row.status !== 'tombstone' && row.crafts.some((c) => c.ownerId === PILOT_ACCOUNT && c.command);
  }

  /** The vessel the pilot is seated in; null when the session has no seat (it left it, or the vessel is gone). */
  private seatedIn(): string | null {
    return this.directory.pilots.get(PILOT_ACCOUNT)?.vesselId ?? null;
  }

  /** The session has flown to the craft it sits in (its first live input): a spawned craft is no longer an unflown seat on its pad. */
  private flew(): void {
    const at = this.onPad.get(this.active.id);
    if (!at || at.flown) return;
    at.flown = true;
    this.held_.pads.invalidate();
  }

  /**
   * `cycleActiveVessel`: the next vessel the pilot may take a seat in, among those within the rules' seat reach
   * of the pilot's own about the same body, WHICHEVER ISLAND HOLDS IT (the pilot's, another of the session's,
   * or none). A vessel nobody can be seated in is never offered.
   */
  private cycle(direction: 1 | -1): CommandResult {
    const reach = this.rules.claim.seatReach;
    const own = this.view.present ? this.view.entry(this.active) : null;
    const list = this.roster.filter((v) => {
      if (v === this.active) return true;
      if (!own || !this.controllable(v) || !this.seatable(v.id)) return false;
      const e = this.view.entry(v);
      return e !== null && e.bodyId === own.bodyId && e.heldOffset === null && v3.dist(e.r, own.r) <= reach;
    });
    const i = list.indexOf(this.active);
    if (list.length < 2 || i < 0) return refused('No other controllable vessel in range');
    this.takeVessel(list[(i + (direction === -1 ? list.length - 1 : 1)) % list.length]!);
    this.flushStores();
    return OK;
  }

  private makeUniverse(): UniverseCommands {
    const no = (reason: string, alternative: Extract<SeatResult, { ok: false }>['alternative'] = null): SeatResult => ({ ok: false, reason, alternative });
    const live = this.directory.live.id;
    return {
      spawn: (request) => this.spawn(request).catch((e: unknown) => no(e instanceof Error ? e.message : String(e))),
      // A LocalSession answers a spawn at once: nothing of it ever waits (session.ts, `cancelSpawn`).
      cancelSpawn: () => Promise.resolve(refused('No launch request is waiting: Practice has its own pads and answers a launch at once')),
      attach: (vesselId, clockId) => {
        const v = this.roster.find((x) => x.id === vesselId && this.view.entry(x) !== null);
        if (!v) return Promise.resolve(no('No such vessel of this account'));
        if (clockId !== undefined && clockId !== live) return Promise.resolve(no('Practice has one clock, the live clock', { clockId: live }));
        // U8b: an account is seated only in a craft of its own with a command part. A refusal leaves the seat the pilot has.
        if (!this.seatable(vesselId)) return Promise.resolve(no('Not a craft of this account with a command part'));
        if (this.seatedIn() !== vesselId) this.takeVessel(v);
        this.flushStores();
        return Promise.resolve(this.seatedIn() === vesselId ? { ok: true, vesselId, clockId: this.directory.pilots.get(PILOT_ACCOUNT)?.clockId ?? live } : no('The seat could not be taken'));
      },
      detach: () => {
        if (this.seatedIn() === null) return Promise.resolve(refused('The session has no seat'));
        // U16, an explicit leave: the throttle is closed at this tick; the craft goes passive where it coasts and flies on unattended where it cannot.
        this.directory.leave(PILOT_ACCOUNT);
        this.universeHost.settle();
        this.noSeat = true;
        this.follow();
        this.warpStamp = -1;
        this.mustStamp = -1;
        this.touch();
        this.flushStores();
        return Promise.resolve(OK);
      },
      subscribe: (change) => {
        this.subscriptions = { ...this.subscriptions, ...change };
        this.held_.census.invalidate();
        this.held_.pads.invalidate();
        this.flushStores();
      },
      rename: (craftId, name) => {
        const text = name.trim();
        const rec = [...this.directory.vessels.values()].find((r) => r.status !== 'tombstone' && r.crafts.some((c) => c.craftId === craftId && c.ownerId === PILOT_ACCOUNT));
        if (!rec || text === '') return Promise.resolve(refused(text === '' ? 'A craft needs a name' : 'No such craft of this account'));
        rec.crafts.find((c) => c.craftId === craftId)!.name = text;
        const held = this.universeHost.vesselOf(rec.id)?.vessel;
        const craft = held?.crafts.find((c) => c.craftId === craftId);
        if (craft) craft.name = text;
        // (A vessel of one craft carries its craft's name.)
        if (held && held.crafts.length === 1) held.name = text;
        this.directory.writeRow(rec);
        this.universeHost.settle();
        this.touch();
        this.flushStores();
        return Promise.resolve(OK);
      },
      abandon: (craftId) => {
        const done = this.directory.abandon(PILOT_ACCOUNT, craftId);
        this.universeHost.settle();
        this.touch();
        this.flushStores();
        return Promise.resolve(done ? OK : refused('No such craft of this account, or a pilot is seated in it'));
      },
    };
  }

  /**
   * `UniverseCommands.spawn` in Practice: the vehicle is assembled on a pad of the site and the pilot is seated
   * in it, at once. PRACTICE HAS ITS OWN PADS: no timetable, no slot, no hold and no queue; a pad is taken only
   * while one of the session's own craft stands on it. Refused, with the reason: an unknown site, pad or
   * vehicle; a slot that is not "now" (Practice has no cohort and no other clock); a vehicle too large for
   * the pad's class (9.3: the class limits of the rules; the alternative names a pad that takes it); every pad
   * that takes the vehicle occupied. The requested pad first; when a craft stands on it, the next free pad of
   * the site that takes the vehicle. A craft the session spawned and never flew to is rolled back to the hangar
   * first (its pad is free again); the seat the pilot has is left (U16) and its craft stays the account's.
   */
  private async spawn(request: SpawnRequest): Promise<SeatResult> {
    const no = (reason: string, alternative: Extract<SeatResult, { ok: false }>['alternative'] = null): SeatResult => ({ ok: false, reason, alternative });
    const u = this.directory;
    const defs = this.defs;
    const live = u.live.id;
    if (this.spawning) return no('A launch request of this session is being answered');
    const site = defs.sites[request.site];
    if (!site) return no(`No such site: ${request.site}`);
    const pad = sitePads(site).find((p) => p.id === request.pad);
    if (!pad) return no(`${site.name} has no pad ${request.pad}`);
    const vehicle = defs.vehicles[request.vehicleId];
    if (!vehicle) return no(`No such vehicle: ${request.vehicleId}`);
    if (request.slot.kind !== 'live') return no('Practice launches now: it has no cohort slots and no other clocks', { site: site.id, pad: pad.id, slot: { kind: 'live' } });
    // 9.3: a pad hosts its class and anything smaller; mass and diameter are the vehicle's own, the limits the rules'.
    const caps = analyzeVehicle(defs, vehicle, { rules: this.rules, launchBodyId: site.bodyId });
    const facts: VehicleFacts = { vehicleId: vehicle.id, massKg: caps.massWet, diameter: caps.diameter, radius: Math.max(caps.height, caps.diameter) / 2, command: true };
    const fitting = usablePads(u, site.id, facts);
    const elsewhere = (): Extract<SeatResult, { ok: false }>['alternative'] => {
      const other = [...directoryPads(u).values()].find((p) => p.siteId !== site.id && !p.withdrawn && facts.massKg <= p.maxLiftoffMass && facts.diameter <= p.maxDiameter);
      return other ? { site: other.siteId, pad: other.padId, slot: { kind: 'live' } } : null;
    };
    if (!fitting.some((p) => p.padId === pad.id)) {
      // (The limits of the pad's class in the rules, each replaced by the pad's own where the site states one.)
      const limit = padLimitsOf(pad, this.rules);
      const better = fitting[0];
      return no(
        `${vehicle.name} (${(facts.massKg / 1000).toFixed(1)} t, ${facts.diameter.toFixed(3)} m) is too large for ${padTitle(site, pad.id)}: this ${pad.class} pad takes ${(limit.maxLiftoffMass / 1000).toFixed(0)} t and ${limit.maxDiameter.toFixed(3)} m`,
        better ? { site: site.id, pad: better.padId, slot: { kind: 'live' } } : elsewhere(),
      );
    }
    this.spawning = true;
    try {
      // A craft the session spawned and never flew to goes back to the hangar: its pad is free again.
      this.rollBackUnflown();
      const standing = this.standing();
      const chosen = standing.has(`${site.id}/${pad.id}`) ? fitting.find((p) => !standing.has(`${site.id}/${p.padId}`)) : fitting.find((p) => p.padId === pad.id);
      if (!chosen) return no(`Every pad of ${site.name} that takes ${vehicle.name} has one of your craft standing on it`, elsewhere());
      const craftId = this.ids.next(vehicle.id);
      const scenario = (startUt: number): ScenarioDef => ({ ...this.scenario, id: `spawn:${craftId}`, name: request.name, vehicle: vehicle.id, site: site.id, start: { kind: 'pad' }, startUt, stagesAlreadyFired: 0, resources: undefined, milestones: [] });
      // The craft on the surface the terrain authority has now: what the terrain under the pad is asked for; then on the final surface.
      const first = placeStart(defs, this.frames, scenario(this.ut), chosen.padId, { craftId, ids: this.ids }, this.tick, false);
      try {
        await awaitStartTerrain(defs, this.frames, this.policy, this.rules, scenario(this.ut), chosen.padId, first.bodyId, first.vessel, this.ut);
      } catch (e) {
        // The terrain authority refused the ground under the pad for its byte budget (`settleRequests` asks before it waits): the launch is refused with its sentence.
        const said = e instanceof Error ? e.message : String(e);
        const prefix = `scenarios/spawn:${craftId}.json: `;
        this.policy.drop('pad');
        return no(`The ground under ${padTitle(site, chosen.padId)} could not be loaded: ${said.startsWith(prefix) ? said.slice(prefix.length) : said}`);
      }
      // (The clock may have moved while the terrain came in: the craft is put on the pad at the tick the launch is answered at.)
      const tick = this.tick;
      const sc = scenario(utOfTick(tick));
      const placed = placeStart(defs, this.frames, sc, chosen.padId, { craftId, ids: this.ids }, tick, true);
      settleLanded(this.frames, sc, placed, tick);
      const vessel = placed.vessel;
      const name = request.name.trim();
      if (name !== '') {
        vessel.name = name;
        for (const c of vessel.crafts) if (c.craftId === craftId) c.name = name;
      }
      // The seat the pilot has is left (U16); the new craft enters the universe by value and the pilot is seated in it (U8b, on the live clock).
      if (this.seatedIn() !== null) {
        u.leave(PILOT_ACCOUNT);
        this.universeHost.settle();
      }
      const prev = this.active;
      this.universeHost.enter(vessel, placed.bodyId, tick, live, { seated: true });
      const seat = u.attach(PILOT_ACCOUNT, vessel.id);
      this.universeHost.settle();
      if (!seat.ok) {
        u.remove(vessel.id, 'rolledBack', true);
        this.universeHost.settle();
        return no(`The craft could not be seated: ${seat.reason}`);
      }
      this.roster.push(vessel);
      this.noSeat = false;
      this.onPad.set(vessel.id, { site: site.id, pad: chosen.padId, flown: false });
      this.lastFlown.set(vessel.id, this.time.wallMs());
      this.active = vessel;
      this.view.regain();
      // The objectives go with the pilot, as they do when the pilot takes another craft; the mission time starts again with the new craft's lift-off.
      this.mission.attach(craftId);
      this.mission.liftoffUt = null;
      this.follow();
      this.seat.sendReference();
      warmStartSurface(this.frames, placed.bodyId, vessel, this.ut);
      if (this.hostedIsland()) this.inputs.settle(vessel.id);
      if (this.view.follow()) this.touch();
      this.plan.clear();
      this.plan.patchesDirty = true;
      this.plan.stageInfoDirty = true;
      this.setWarpIndex(0, 'Launch');
      this.holding = false;
      this.warpStop = null;
      this.warpStamp = -1;
      this.mustStamp = -1;
      this.view.push({ type: 'activeVesselChanged', ut: this.ut, vesselId: vessel.id, previousVesselId: prev.id });
      this.say('launch', `${vessel.name} stands on ${padTitle(site, chosen.padId)}`, [vessel.id]);
      this.storesChanged();
      this.touch();
      this.flushStores();
      return { ok: true, vesselId: vessel.id, clockId: live };
    } finally {
      this.spawning = false;
    }
  }

  /** Every craft the session spawned and has not flown to, still standing on its pad, is rolled back to the hangar (9.4: removed without debris, the pad free). */
  private rollBackUnflown(): void {
    for (const [key, on] of this.standing()) {
      if (on.flown) continue;
      const [siteId, padId] = key.split('/') as [string, string];
      this.directory.remove(on.vessel.id, 'rolledBack', true);
      this.universeHost.settle();
      this.onPad.delete(on.vessel.id);
      this.view.push({ type: 'padReleased', ut: this.ut, vesselId: on.vessel.id, siteId, padId, reason: 'rolledBack' });
    }
  }

  // --------------------------------------------------------------------------------------------- time

  /**
   * The time requests of `PlayerCommands` (U6 to U9) in a universe of one. The session owns up-time (D27), so a
   * request is carried out on the session's own clock: `warpTo` runs it at the highest rate its situation
   * admits and stops at the tick; `jump` takes a quiescent craft to a later tick on rails in one call, and is
   * refused, with the latest clean tick as the alternative (`TimeView.offers`), when an event lies before it;
   * `hold` stops the clock (rate 0) while the craft is quiescent. What needs another pilot is refused: there
   * is none.
   */
  private timeCommands(): Pick<PlayerCommands, 'warpTo' | 'jump' | 'hold' | 'link' | 'unlink' | 'follow' | 'meet' | 'replyProposal' | 'askAdvance'> {
    const whyNot = (): string => this.ladder.limitedBy ?? 'Cannot warp on rails while under acceleration, in an atmosphere or near terrain';
    return {
      warpTo: (tick: number): CommandResult => {
        if (!Number.isFinite(tick) || !(tick > this.tick)) return refused('The tick is not ahead of the clock');
        this.holding = false;
        this.warpStop = Math.ceil(tick);
        this.ensurePatches();
        this.warpStamp = -1;
        this.refreshWarp();
        if (this.ladder.max > this.ladder.index) this.setWarpIndex(this.ladder.max, null);
        this.warpStamp = -1;
        return OK;
      },
      jump: (to: { tick: number } | { clockId: string }): CommandResult => {
        if ('clockId' in to) return to.clockId === this.directory.live.id ? OK : refused('Practice has one clock, the live clock');
        const target = Math.ceil(to.tick);
        if (!Number.isFinite(target) || !(target > this.tick)) return refused('The tick is not ahead of the clock');
        if (this.held) return refused('Terrain data loading');
        this.refresh();
        if (this.mustIntegrate()) return refused(`Cannot jump: the craft is not quiescent (${whyNot()})`);
        // U8: no event of the craft or of anything the clock paces may lie before the arrival; the alternative is the latest clean tick.
        // (The events of the pilot's craft and of the session's islands, and the entry of a ship the clock paces outside them.)
        const run = this.far.nextRunTick();
        const event = Math.min(this.nextEventUt, Number.isFinite(run) ? utOfTick(run) : Infinity);
        if (event < utOfTick(target)) {
          const clean = Math.floor(event * TICKS_PER_SECOND) - Math.round(this.rules.time.jumpAlternativeLead * TICKS_PER_SECOND);
          this.jumpOffer = clean > this.tick ? { kind: 'jump', toTick: clean, toClockId: null, vesselId: null, inPhase: false, label: 'Jump to just before the next event' } : null;
          this.touch();
          return refused(`Cannot jump past an event ${(event - this.ut).toFixed(0)} s ahead${clean > this.tick ? `: the latest clean tick is ${clean}` : ''}`);
        }
        this.holding = false;
        for (let guard = 0; guard < 1024 && this.tick < target; guard++) {
          const before = this.tick;
          this.advanceRailsToTick(target);
          if (this.tick === before) break;
        }
        this.flushStores();
        return this.tick >= target ? OK : refused(`The jump stopped ${((target - this.tick) / TICKS_PER_SECOND).toFixed(1)} s short: ${whyNot()}`);
      },
      hold: (on: boolean): CommandResult => {
        if (!on) {
          this.holding = false;
          this.touch();
          return OK;
        }
        this.refresh();
        if (this.mustIntegrate()) return refused(`Cannot hold: the craft is not quiescent (${whyNot()})`);
        this.holding = true;
        this.setWarpIndex(0, 'Hold');
        this.touch();
        return OK;
      },
      link: () => refused(NOBODY_ELSE),
      unlink: () => refused(NOBODY_ELSE),
      follow: (accountId: string | null) => (accountId === null ? OK : refused(NOBODY_ELSE)),
      meet: () => refused(NOBODY_ELSE),
      replyProposal: () => refused('No proposal is open: Practice has one pilot'),
      askAdvance: () => refused(NOBODY_ELSE),
    };
  }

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
