/**
 * A SHARD'S CORE (docs/ARCHITECTURE.md 6.2, 15.4, 16.1): the universe of src/universe run on real time. It is
 * what a worker isolate holds (`./isolate.ts`), and nothing in it knows a thread, a socket or a database: it
 * is told things (`ToShard`), says things (`FromShard`), and is asked for one pass at a time. NO RULE OF THE
 * GAME IS HERE: the directory (`Universe`) decides, its host (`UniverseHost`) steps real islands and keeps the
 * journal, `HostMessages` words what each session must be sent; this file carries a client's messages to
 * those calls and their answers back, and moves up-time.
 *
 * WHERE THE DIRECTORY'S RECORDS LIVE. `UniverseHost` calls its directory in process and takes its answers at
 * once (a claim, an acceptance, a fence), so the records and the islands they decide about are in ONE isolate:
 * this one. The DIRECTORY ROLE of 16.1, the lease, the single writer and the read of a restart, is the
 * process's (`../dir/directory.ts`); it hands this core what the store held and is handed every batch.
 *
 * A PASS (`pass`): what arrived is carried out in the order it arrived; up-time is read once and stands for
 * the pass; `host.runAwaited` brings every island to its plan at that up-time (it awaits ground that is on its
 * way and never a refusal: a held island holds itself only); every session is handed what it must be sent
 * (`HostMessages.take`: written, then told), a delta of its island, and a key once a second; the batches the
 * directory made go out with it. Between passes the caller SLEEPS to the next control-tick boundary, or, when
 * nothing flies and nobody is connected, to the directory's earliest timer (the idle state of 6.2).
 */
import { CONTROL_TICK_STEPS } from '@/core/contracts/sim';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, TICKS_PER_SECOND, type CensusDocument, type ClientMessage, type ClockState, type FeedEvent, type ServerMessage, type UniverseRules, type WireCommand } from '@/core/contracts/net';
import type { SeatResult } from '@/core/contracts/session';
import { terrainRefusalText, type TerrainProvider } from '@/core/contracts/terrain';
import type { CheckpointCadence, StoredUniverse, UniverseStorage, UniverseTimeSource } from '@/core/contracts/universe';
import { padOf, padsOf as sitePads } from '@/core/defs/sites';
import { hashLibrary } from '@/core/defs/hash';
import { quat } from '@/core/math/quat';
import { v3 } from '@/core/math/vec3';
import { assembleFrame, canonicalPoseOp, decodeFrame, encodeMessage, HandleTableOut, nearAttitude, quantizePose } from '@/net';
import { createBodySystem, type BodySystem } from '@/sim/bodies/bodySystem';
import { utOfTick } from '@/sim/clock';
import { dirFromLatLon } from '@/sim/frames/bodyFrames';
import { ISLAND_CODEC_VERSION, type IslandCommand } from '@/sim/island';
import { BodyFrames } from '@/sim/island/frames';
import { placeStart, warmStartSurface } from '@/sim/island/start';
import { cloneVessel, type Vessel } from '@/sim/vessel';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { CODEC_VERSION } from '@/sim/vessel/codec';
import type { MigrationRegistry } from '@/sim/vessel/migrations';
import { restoreHost, UniverseHost, type SeatInput } from '@/universe/host';
import { anchorCraft, expiryOf, sweep, sweepDue } from '@/universe/expiry';
import { CensusBook, clockMessageOf, commandResultOf, controlsOfWire, HostMessages, islandNumber, nameInfoOf, padsMessageOf, presenceOf, rulesOf, shipsOf, timeResultOf, type SessionKey } from '@/universe/messages';
import { padsOf } from '@/universe/pads';
import type { VehicleFacts, VesselRec } from '@/universe/records';
import { ToldGate } from '@/universe/told';
import { restoreUniverse, Universe } from '@/universe/universe';
import type { SessionInput, StoreBatch } from '../db/store';
import type { CensusAnswer, FromShard, IslandLine, LiveAnswer, LobbyFacts, ShardMetrics, StatusAnswer, ToShard } from '../link/messages';
import { decodeSweep, type DecodeSweepReport } from './decodeSweep';
import { homeGround, ShardGround, type PadGround } from './ground';
import { LaneExecutor } from './lanes';
import { seedVessels } from './seed';

export interface ShardSettings {
  /** The rule set of the lobby, by its id in the library (`RULES`); `default` without a file is the contract's defaults. */
  rulesName: string;
  /** The rules document of a rehearsal, when the lobby's rules are not one of the library's sets (null: `rulesName` names a set of the library). */
  rulesDoc: UniverseRules | null;
  /** The lobby's epoch: the live tick at first start (a deployment setting on the tick grid; ARCHITECTURE 5.2). */
  epochTick: number;
  cadence: CheckpointCadence;
  /** Seconds between the heartbeat batches of an idle universe (what a crash loses of up-time while nothing flies). */
  idleHeartbeatS: number;
  /**
   * THE IDLE STATE (6.2), the WARM level's interval: seconds without an island, a session or a vessel on a clock
   * after which the shard RESTS: every residency but the launch bodies' pyramids is let go (`./ground.ts`).
   */
  idleReleaseS: number;
  /** How long before the directory's earliest timer a resting shard has its ground back, s (6.2: "ready 60 s before it"). */
  readyAheadS: number;
  /** The trailing lane's batch, ticks (`./lanes.ts`; it steps nothing in batches while `rules.time.lagCap` is 0, the default). */
  trailingBatchTicks: number;
  /** How often a connected pilot is sent its ships without a change of a seat, s (My Ships states the orbit): a deployment's setting (`SHIPS_EVERY_S`). */
  shipsEveryS: number;
  /** How far beyond a pad's blend radius the ground must be final before a craft is put on the pad, m: a deployment's setting of the terrain's residency (`PAD_GROUND_MARGIN_M`). */
  padGroundMarginM: number;
  /** THE COMPACT CONTACT OUTCOME (`COMPACT_OUTCOMES=on`): this shard's islands report state-form outcomes where they are exact (absent or false: every outcome is a whole member). */
  compactOutcomes?: boolean;
  /** NO POSE OF A MEMBER WHOSE OUTCOME IS DUE (`WITHHOLD_POSES`; the host's half of the setting: `MessagesOptions.withholdDuePoses`; the session layer's half is the gateway's). Absent or false: every pose is stated. */
  withholdPoses?: boolean;
}

export interface ShardDeps {
  defs: DefLibrary;
  terrain: TerrainProvider;
  settings: ShardSettings;
  /** A monotonic clock, ms, and the wall clock, ms since the Unix epoch. */
  now: () => number;
  wall: () => number;
  /** The migration registry the decode sweep reads stored vessels through (absent: the released one, as every decode of the build). */
  migrations?: MigrationRegistry;
  /** One batch of what the shard says (called at most once per pass, and once per answer outside a pass). */
  send: (messages: FromShard[]) => void;
  log: (event: string, fields?: Record<string, unknown>) => void;
}

/** Up-time and wall time as the universe reads them: they stand for the length of a pass. */
class PassTime implements UniverseTimeSource {
  private up = 0;
  private wallNow = 0;
  private base = 0;
  private t0 = 0;
  private stopped: number | null = null;

  constructor(
    private readonly now: () => number,
    private readonly wallClock: () => number,
  ) {}

  /** Up-time goes on from `upMs` (0 for a new universe; the store's last batch for a restored one). */
  start(upMs: number): void {
    this.base = upMs;
    this.t0 = this.now();
    this.sync();
  }

  sync(): void {
    if (this.stopped === null) this.up = Math.floor(this.base + (this.now() - this.t0));
    this.wallNow = Math.floor(this.wallClock());
  }

  /** Up-time stands (a freeze) at what the pass read: the up-time the islands were just brought to. `go` lets it run again from there. */
  stop(): void {
    this.stopped = this.up;
  }

  go(): void {
    if (this.stopped === null) return;
    this.base = this.stopped;
    this.t0 = this.now();
    this.stopped = null;
  }

  upMs(): number {
    return this.up;
  }

  wallMs(): number {
    return this.wallNow;
  }
}

/** The store as the universe sees it from a shard: a batch goes to the directory's writer, which says what is durable. */
class LinkStorage implements UniverseStorage {
  durableSeq = 0;
  readonly out: StoreBatch[] = [];
  batches = 0;

  write(batch: StoreBatch): void {
    this.out.push(batch);
    this.batches++;
  }

  read(): never {
    throw new Error('shard: the store is read by the directory role, which hands a shard what it held (`start`)');
  }
}

interface Session {
  n: number;
  accountId: string;
  token: string;
  key: SessionKey | null;
  /** The island tick the session was last sent a frame of. */
  frameTick: number;
  ownSlot: number | null | undefined;
  clock: string;
  /** Up-time of the last once-a-second work (the relevant set, `durable`, the pads, the ships). */
  secondAt: number;
  halfAt: number;
  /** Up-time of the last sample of each band of the near tier. */
  nearAt: number;
  farAt: number;
  sites: string[];
  relevantDistance: number;
  out: ServerMessage[];
  fullRelevant: boolean;
  shipsDue: boolean;
  shipsAt: number;
  /** The clocks the session was last sent, as text (own and live). */
  clocksSent: { own: string; live: string };
  /** The vessels the session's gateway was told are debris (`FromShard` `debris`). */
  debrisTold: Set<string>;
}

const CONTROL_MS = (CONTROL_TICK_STEPS * 1000) / TICKS_PER_SECOND;
const SLOW_VALUES = 24;
/** The lines `live.json` carries of the feed ticker (the newest), and how many builds of a sphere's census are kept for deltas. */
const TICKER_LINES = 50;
const CENSUS_KEEP = 64;
/** How long a sphere's census of the second is kept, ms of up-time (13.1: a document is built at most once a second). */
const CENSUS_CACHE_MS = 1000;
/** How many rows of the directory the operator's state shows, and how many long or late passes the metrics keep. */
const ROWS_SHOWN = 200;
const SLOW_PASSES_KEPT = 32;
/** How many vessel names a session's gateway is remembered to have been told are debris. */
const DEBRIS_TOLD_KEPT = 4096;
/** How many of an account's newest lever samples are remembered by the host's number (five seconds of sixty a second: the input buffer's span). */
const HOST_SEQS_KEPT = 300;
/** The commands of a seat the island executes (`IslandCommand`); the rest of `WireCommand` has no mechanics yet (contact-docking). */
// (`armPort` and `undock` since contact-docking's 505f6c08: docking inside one island. What a port does with them is the island's.
// `controlPoint`, "control from here", since request server-persistence-14: the helm's control part becomes a command part or a
// docking port of the craft the helm is on, null that craft's own command part; the island refuses a part that is neither.)
const ISLAND_COMMANDS = new Set(['stage', 'abort', 'sas', 'sasMode', 'rcs', 'legs', 'lights', 'fineControl', 'armPort', 'undock', 'controlPoint']);

export class ShardCore {
  readonly time: PassTime;
  readonly storage = new LinkStorage();
  private system!: BodySystem;
  private rules!: UniverseRules;
  private u!: Universe;
  private host!: UniverseHost;
  private feed!: HostMessages;
  private gate!: ToldGate<FromShard>;
  private lanes!: LaneExecutor;
  /** What every host of this isolate is made with (`migrate` makes a second). */
  private hostOptions!: { terrain: TerrainProvider; recordOps: boolean; canonicalPose: typeof canonicalPoseOp; checkpoints: CheckpointCadence; materialise: (rec: VesselRec) => Vessel | null };
  private migrations = 0;
  private frames!: BodyFrames;
  private ground!: ShardGround;
  private readonly padGrounds = new Map<string, PadGround[]>();
  /** What waited for ground that is in now (or was refused): carried out by the next pass, after what arrived. */
  private ready: (() => void)[] = [];
  /** Requests that wait for the ground of a site. */
  private groundWaits = 0;
  /** Up-time since when nothing flies, nobody is connected and no vessel is on a clock; null while something is. */
  private quietSinceUp: number | null = null;
  private readonly inbox: ToShard[] = [];
  private outbox: FromShard[] = [];
  private readonly sessions = new Map<number, Session>();
  private readonly byAccount = new Map<string, Session>();
  /**
   * The client's own number of the last input of an account whose journal row is durable, with the session
   * (its token) the numbering is of: what a resume retires (`ResumedSeat.lastInputSeq`). It is the store's across
   * a restart: every batch leaves with the numbers of the inputs it holds (`FromShard.batch.inputs`), the
   * directory role writes them in the batch's transaction and hands them back at `start`.
   */
  private readonly lastInput = new Map<string, { session: string; seq: number }>();
  /** Inputs taken by an island and not yet handed to the store: the batch each one's journal row is in (`at`), in order. */
  private inputRows: { at: number; accountId: string; session: string; seq: number }[] = [];
  /** The numbers that left beside a batch and are not durable yet. */
  private inputsSent: { at: number; input: SessionInput }[] = [];
  private readonly table = new HandleTableOut();
  private started = false;
  /** The decode sweep that keeps the lobby closed (null: it is open, or not started). */
  private closed: (DecodeSweepReport & { refusedCount: number }) | null = null;
  private frozen: 'drain' | 'recovering' | null = null;
  private freezeAsked: 'drain' | 'recovering' | null = null;
  private lastHeartbeatUp = 0;
  private lastMetricsAt = 0;
  private passMs: number[] = [];
  /** When the pass before asked to be woken (`deps.now`; null: by an arrival or never), the largest lateness since the last report, and the long or late passes kept (`ShardMetrics.slow`). */
  private dueAt: number | null = null;
  private lateMax = 0;
  private lateNow = 0;
  private readonly slow: ShardMetrics['slow'] = [];
  /** What this pass carried out that can take long (`ShardMetrics.slow`). */
  private readonly carried = new Set<string>();
  /** Members a gateway session was not sent a state-form outcome of, told to their island (`ToShard` `replicaLost`). */
  private replicasLost = 0;
  /** What a pad is asked to take of each vehicle on each launch body (`spawn`): measured once. */
  private readonly vehicleFacts = new Map<string, VehicleFacts>();
  /** What the last report said of `idle` and `frozen` (a change of either is reported at once). */
  private saidIdle = false;
  private saidFrozen = false;
  /** An advance of this pass asked for its journal to be committed at once (`watch`), and how often one did. */
  private flushNowAsked = false;
  private flushNows = 0;
  private passes = 0;
  private busyMs = 0;
  private wake: (() => void) | null = null;
  private inputsRefused = 0;
  private refusalLoggedUp = -Infinity;
  private readonly inputCounts = { applied: 0, noSession: 0, noSeat: 0, acksTold: 0, droppedQueued: 0, ackedThenDropped: 0, droppedCommands: 0 };
  /** Per account, the host's number of each command the island queued for its stamp -> the client's `cmdId` (the newest). */
  private readonly hostCmds = new Map<string, Map<number, number>>();
  /** Per account, the host's number of each lever sample the island took -> the client's own number of it (the newest `HOST_SEQS_KEPT`). */
  private readonly hostSeqs = new Map<string, Map<number, number>>();
  /** Acknowledgements withdrawn before they were told (`session:seq`), and per session the client's numbers that were told acknowledged (the newest). */
  private readonly withdrawn = new Set<string>();
  private readonly acksTold = new Map<number, Set<number>>();
  private readonly resyncs = { done: 0, stale: 0 };
  /** The isolate's time in its passes since it started, ms: in all, in the universe's stepping (`runAwaited`) and in what the sessions are handed (`tell`: the take, the key or the delta, the slow and the second's messages, their encoding). */
  private readonly totals = { busyMs: 0, stepMs: 0, tellMs: 0 };
  /** The public census (13.1), made at the first request for one. */
  private book: CensusBook | null = null;
  /** The newest lines of the feed the directory made for any connected pilot, oldest first: `live.json`'s ticker. */
  private readonly ticker: FeedEvent[] = [];
  /** Public documents answered, and the sweeps that ran before one (6.2) with what they removed. */
  private readonly documents = { asked: 0, sweeps: 0, swept: 0 };
  /** THE CENSUS'S BOUND (`censusOf`): per sphere the snapshot and the deltas of the second; whether this pass has made its one build; and what was built, answered from what was kept, and made to wait a pass. */
  private readonly censusKept = new Map<string, { atUp: number; snapshot: CensusDocument | null; deltas: Map<number, CensusDocument>; unknown: Set<number> }>();
  private censusBuiltInPass = false;
  private readonly censusCounts = { snapshots: 0, deltas: 0, fromKept: 0, waited: 0 };
  /** Sweeps the shard ran in a pass because a session was open and one was due (6.2). */
  private readonly sweeps = { inPass: 0 };
  /** The vessels the seeding step of this process's life made (`./seed.ts`; their craft carry the mark in their names for good). */
  private readonly seeded: string[] = [];

  constructor(private readonly deps: ShardDeps) {
    this.time = new PassTime(deps.now, deps.wall);
  }

  /** Something arrived: it is carried out by the next pass (`onWake` is told, so that an idle shard does not sleep on). */
  receive(messages: readonly ToShard[]): void {
    for (const m of messages) this.inbox.push(m);
    this.wake?.();
  }

  set onWake(fn: (() => void) | null) {
    this.wake = fn;
  }

  private say(m: FromShard): void {
    this.outbox.push(m);
  }

  /** The pilots' newest input numbers among the inputs whose journal rows are in the batches up to `seq` (and have not left yet). */
  private inputsUpTo(seq: number): SessionInput[] {
    let n = 0;
    const newest = new Map<string, SessionInput>();
    while (n < this.inputRows.length && this.inputRows[n]!.at <= seq) {
      const r = this.inputRows[n++]!;
      const have = newest.get(r.accountId);
      if (!have || have.session !== r.session || r.seq > have.seq) newest.set(r.accountId, { accountId: r.accountId, session: r.session, seq: r.seq });
    }
    if (n > 0) this.inputRows.splice(0, n);
    return [...newest.values()];
  }

  private flushOut(): void {
    // (A flush that an advance asked for: what the universe has not written yet is written now, and the batch
    // that holds it, the last of this pass, is marked.)
    if (this.flushNowAsked && this.started && !this.frozen) this.u.flush(true);
    const batches = this.storage.out.splice(0);
    for (const [k, batch] of batches.entries()) {
      const inputs = this.inputsUpTo(batch.seq);
      for (const input of inputs) this.inputsSent.push({ at: batch.seq, input });
      const now = this.flushNowAsked && k === batches.length - 1;
      if (now) {
        this.flushNowAsked = false;
        this.flushNows++;
      }
      this.outbox.push({ t: 'batch', batch, ...(inputs.length > 0 ? { inputs } : {}), ...(now ? { now: true as const } : {}) });
    }
    if (this.outbox.length === 0) return;
    const out = this.outbox;
    this.outbox = [];
    this.deps.send(out);
  }

  // ------------------------------------------------------------------------------------------ start

  private rulesOfLibrary(): UniverseRules {
    if (this.deps.settings.rulesDoc) return this.deps.settings.rulesDoc;
    const name = this.deps.settings.rulesName;
    const stated = this.deps.defs.rules?.[name];
    if (stated) return stated;
    if (name === 'default') return DEFAULT_UNIVERSE_RULES;
    throw new Error(`shard: the library has no rule set "${name}" (data/defs/rules)`);
  }

  /**
   * The pads of a site with ground under them: where each stands and the disc that must be final there for a
   * craft to be put on it (`./ground.ts` holds them from the first request that names the site until the shard
   * rests: a craft is put on its pad the moment the directory seats it, and a seat is not a thing that can wait
   * for a tile, so the REQUEST waits: `awaitGround`).
   */
  private padGround(siteId: string): PadGround[] {
    const known = this.padGrounds.get(siteId);
    if (known) return known;
    const out: PadGround[] = [];
    const site = this.deps.defs.sites[siteId];
    if (site && this.frames.base(site.bodyId).hasTerrain) {
      const pads = padsOf(this.u);
      for (const pad of sitePads(site)) {
        const at = pads.get(`${site.id}/${pad.id}`);
        if (at) out.push({ key: `${site.id}/${pad.id}`, bodyId: site.bodyId, dir: dirFromLatLon(at.latitude, at.longitude), radius: padOf(site, pad.id).blendRadius + this.deps.settings.padGroundMarginM });
      }
    }
    this.padGrounds.set(siteId, out);
    return out;
  }

  /** The ground of the sites on whose pads a row of the directory stands (a restored universe): in before any host takes such a row. */
  private async holdSeatedPads(): Promise<void> {
    const sites = new Set<string>();
    for (const rec of this.u.vessels.values()) if (rec.pad !== null && rec.pad !== undefined) sites.add(rec.pad.slice(0, rec.pad.indexOf('/')));
    for (const siteId of [...sites].sort()) {
      const r = await this.ground.site(siteId);
      if (!r.ok) throw new Error(`shard: the ground under the pads of "${siteId}", where a stored craft stands, is not in (${r.reason === 'overBudget' ? terrainRefusalText(r) : r.reason})`);
    }
  }

  /**
   * A request that names a site waits until the ground under the site's pads is in (true: it is carried out again
   * by a later pass, or refused with the authority's sentence when the budget does not hold the pads). Nothing
   * else waits with it: the passes go on.
   */
  private awaitGround(s: Session, m: Extract<ClientMessage, { type: 'spawn' | 'attach' }>, siteId: string): boolean {
    if (this.deps.defs.sites[siteId] === undefined || this.ground.siteIn(siteId)) return false;
    this.groundWaits++;
    const settle = (fn: () => void): void => {
      this.groundWaits--;
      this.ready.push(fn);
      this.wake?.();
    };
    this.ground.site(siteId).then(
      (r) =>
        settle(() => {
          if (this.sessions.get(s.n) !== s) return;
          if (!r.ok && r.reason === 'overBudget') this.seat(s, m.reqId, { ok: false, reason: terrainRefusalText(r), alternative: null });
          else this.client(s, m);
        }),
      (e: unknown) =>
        settle(() => {
          throw e instanceof Error ? e : new Error(String(e));
        }),
    );
    return true;
  }

  /** The craft of a row the directory seated on a pad and no host holds yet: built from its vehicle, on the pad's final surface, at the row's tick. */
  private materialise(rec: VesselRec): Vessel | null {
    if (rec.pad === null || rec.pad === undefined || !rec.landed || rec.crafts.length !== 1) return null;
    const craft = rec.crafts[0]!;
    const slash = rec.pad.indexOf('/');
    const siteId = rec.pad.slice(0, slash);
    const padId = rec.pad.slice(slash + 1);
    const site = this.deps.defs.sites[siteId];
    if (!site || !this.deps.defs.vehicles[craft.vehicleId]) return null;
    // (Never a height that is not the pad's: a path that seats a craft on a site nobody waited for is a fault that names itself.)
    if (!this.ground.siteIn(siteId)) throw new Error(`shard: a craft is seated on ${rec.pad} and the ground under the pads of "${siteId}" is not in`);
    const tick = rec.headTick;
    const sc: ScenarioDef = { id: `spawn:${craft.craftId}`, name: craft.name, vehicle: craft.vehicleId, site: siteId, pad: padId, startUt: utOfTick(tick), start: { kind: 'pad' }, stagesAlreadyFired: 0, target: null, suggestedLanding: null, milestones: [] };
    const placed = placeStart(this.deps.defs, this.host.frames, sc, padId, { craftId: craft.craftId, ids: this.u.craftIds }, tick, true);
    const vessel = placed.vessel;
    const name = craft.name.trim();
    if (name !== '') vessel.name = name;
    for (const c of vessel.crafts) {
      c.ownerId = craft.ownerId;
      if (c.craftId === craft.craftId && name !== '') c.name = name;
    }
    // The row stands where the craft does: the directory entered it at the pad's point, the craft's own origin
    // is above it by its build, and a host that takes a row's vessel in puts it where the row says.
    const fixed = quat.rotateInv(this.host.frames.orientAt(rec.bodyId, utOfTick(tick)), vessel.r);
    const radius = v3.len(vessel.r);
    this.u.setState(rec, tick, rec.bodyId, true, { x: Math.asin(fixed.z / radius), y: Math.atan2(fixed.y, fixed.x), z: radius - this.host.frames.info(rec.bodyId).radius }, { x: 0, y: 0, z: 0 });
    warmStartSurface(this.host.frames, rec.bodyId, vessel, utOfTick(tick));
    return vessel;
  }

  private async start(stored: StoredUniverse | null, buildChanged: boolean, inputs: readonly SessionInput[]): Promise<void> {
    const t0 = this.deps.now();
    for (const i of inputs) this.lastInput.set(i.accountId, { session: i.session, seq: i.seq });
    const defs = this.deps.defs;
    this.system = createBodySystem(defs);
    this.rules = this.rulesOfLibrary();
    this.time.start(stored ? stored.upMs : 0);
    if (stored) this.storage.durableSeq = stored.seq;
    const deps = { defs, system: this.system, rules: this.rules, time: this.time, storage: this.storage, epochTick: this.deps.settings.epochTick };
    const options = { terrain: this.deps.terrain, recordOps: true, canonicalPose: canonicalPoseOp, checkpoints: this.deps.settings.cadence, materialise: (rec: VesselRec) => this.materialise(rec) };
    this.hostOptions = options;
    // THE GROUND THE SIMULATION IS PROMISED (`./ground.ts`): which bodies are home is `BodyFrames`' statement of the
    // library, read here and decided nowhere in server/. Every home body is in before anything of the universe is made.
    this.frames = new BodyFrames(this.system, this.deps.terrain);
    this.ground = new ShardGround({ terrain: this.deps.terrain, ...homeGround(this.frames), pads: (siteId) => this.padGround(siteId), now: this.deps.now, log: this.deps.log });
    await this.ground.wake();
    let outageMs = 0;
    let restoredLines: IslandLine[] = [];
    // THE DECODE SWEEP (7.2, 15.4; `./decodeSweep.ts`): every stored vessel and island checkpoint decodes under this
    // build's library, or no universe is made of the store and the lobby stays closed with the rows named.
    let sweep: (DecodeSweepReport & { refusedCount: number }) | null = null;
    if (stored) {
      sweep = decodeSweep(defs, hashLibrary(defs), stored, { defs, system: this.system, terrain: this.deps.terrain, rules: this.rules }, this.deps.now, this.deps.migrations);
      if (!sweep.ok) {
        this.closed = sweep;
        this.deps.log('decode-sweep-refused', { refused: sweep.refusedCount, rows: sweep.refused.slice(0, 20), vessels: sweep.vessels, checkpoints: sweep.checkpoints });
        this.say({ t: 'closed', sweep, rules: this.rules, defsHash: hashLibrary(defs), codec: { vessel: CODEC_VERSION, island: ISLAND_CODEC_VERSION } });
        return;
      }
    }
    if (stored) {
      this.u = restoreUniverse(deps, stored);
      await this.holdSeatedPads();
      this.host = await restoreHost({ universe: this.u, ...options }, stored);
      this.feed = this.messagesOf(this.host);
      // (The islands as they were restored, before anything is said to them: what `ready` states, and what a
      // drain's `frozen` is compared with. The restart itself is an input: every pilot's socket is lost.)
      restoredLines = this.islandLines();
      // The restart, said once (15.4): the outage, the resume window, every session's socket lost.
      outageMs = this.u.restarted(buildChanged);
      this.host.settle();
    } else {
      this.u = new Universe(deps);
      this.host = new UniverseHost({ universe: this.u, ...options });
      this.feed = this.messagesOf(this.host);
    }
    this.gate = new ToldGate<FromShard>(this.u);
    this.lanes = new LaneExecutor(this.u, this.host, this.deps.settings.trailingBatchTicks);
    this.watch(this.host);
    if (this.host.restoredInexact.length > 0) this.deps.log('restore-inexact', { islands: this.host.restoredInexact });
    this.u.flush(true);
    this.lastHeartbeatUp = this.time.upMs();
    this.started = true;
    const live = clockMessageOf(this.u, '', 'live')!.clock;
    this.say({ t: 'ready', restored: stored !== null, restoreMs: this.deps.now() - t0, outageMs, rules: this.rules, defsHash: hashLibrary(defs), codec: { vessel: CODEC_VERSION, island: ISLAND_CODEC_VERSION }, liveClock: live, upMs: this.time.upMs(), islands: restoredLines, restoredInexact: [...this.host.restoredInexact], sweep });
  }

  /**
   * FLUSH NOW (ARCHITECTURE 7.4, 15.1; review 1, finding 12): an island's advance says so when a collision
   * destroyed a part or broke a joint between vessels of two owners (`AdvanceReport.flushNow`: the island's rule,
   * read here and decided nowhere in server/). The pass that hears it makes its batch at once and marks it: the
   * writer commits it without waiting for its interval (`FromShard` `batch.now`).
   */
  /** What words a host's sessions' messages, with the host's half of `WITHHOLD_POSES` (no pose of a member whose outcome is due: the universe's rule, a setting of this shard). */
  private messagesOf(host: UniverseHost): HostMessages {
    return new HostMessages(host, { withholdDuePoses: this.deps.settings.withholdPoses === true });
  }

  private watch(host: UniverseHost): void {
    // (A HOST KEEPS EVERY ISLAND'S JOURNAL IN MEMORY UNLESS IT IS TOLD NOT TO, `UniverseHost.retainJournal`: for a
    // caller that replays it, `journalOf`. Nothing of a shard does: the rows go to the store, and until builder 9
    // every row of every island stayed in the isolate for the island's life as well.)
    host.retainJournal = false;
    host.taps.push({
      advanced: (_islandId, report) => {
        if (report.flushNow) this.flushNowAsked = true;
      },
    });
  }

  private islandLines(): IslandLine[] {
    const out: IslandLine[] = [];
    for (const h of [...this.host.islands.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const members = h.island.members.map((m) => m.vessel.id);
      const pilots: IslandLine['pilots'] = [];
      for (const p of this.u.pilots.values()) if (p.vesselId !== null && members.includes(p.vesselId)) pilots.push({ accountId: p.accountId, connected: p.connected });
      out.push({ islandId: h.id, clockId: h.clockId, tick: h.island.tick, hash: h.island.hash(), members, behind: h.behind, held: (this.u.islands.get(h.id)?.heldFor.size ?? 0) > 0, pilots });
    }
    return out;
  }

  // ---------------------------------------------------------------------------------------- sessions

  private clockOf(accountId: string): ClockState {
    return (clockMessageOf(this.u, accountId, 'own') ?? clockMessageOf(this.u, accountId, 'live'))!.clock;
  }

  private open(m: Extract<ToShard, { t: 'open' }>): void {
    const u = this.u;
    const before = u.pilots.get(m.accountId);
    if (m.resume && (!before || before.sessionId !== m.token)) {
      this.say({ t: 'opened', session: m.session, ok: false, text: 'The session ended.' });
      return;
    }
    const old = this.byAccount.get(m.accountId);
    if (old) {
      this.sessions.delete(old.n);
      this.acksTold.delete(old.n);
    }
    // (A second session of the account takes the first over; a resume is the same session's socket back.)
    const pilot = u.connect(m.accountId, m.callsign, m.token);
    this.host.settle();
    const s: Session = { n: m.session, accountId: m.accountId, token: m.token, key: null, frameTick: -1, ownSlot: undefined, clock: '', secondAt: -Infinity, halfAt: -Infinity, nearAt: -Infinity, farAt: -Infinity, sites: [], relevantDistance: this.rules.limits.relevantDistance, out: [], fullRelevant: true, shipsDue: true, shipsAt: 0, clocksSent: { own: '', live: '' }, debrisTold: new Set() };
    this.sessions.set(s.n, s);
    this.byAccount.set(s.accountId, s);
    // Whatever replica the client holds is not the server's island any more: its next messages hold the island.
    this.feed.resync(m.accountId);
    const q = u.queue.find((e) => e.accountId === m.accountId);
    // (What a waiting request was last told; the directory states its place again, with the reason of a longer wait, now that the socket is back.)
    const queued = q ? { reqId: q.reqId, position: q.toldPosition, etaSeconds: Math.max(0, Math.round((q.toldReadyUpMs - this.time.upMs()) / 1000)), serverMs: this.time.wallMs(), padClass: q.padClass, reason: null } : null;
    const clock = this.clockOf(m.accountId);
    s.clock = JSON.stringify(clock);
    // (The numbering is the session's: a number of another session of the account retires nothing.)
    const last = this.lastInput.get(m.accountId);
    this.say({ t: 'opened', session: m.session, ok: true, liveClock: clockMessageOf(u, m.accountId, 'live')!.clock, upMs: this.time.upMs(), seat: { vesselId: pilot.vesselId, queued, clockId: pilot.clockId, relevantSeq: null, lastInputSeq: m.resume && last && last.session === m.token ? last.seq : 0 } });
    this.say({ t: 'clock', session: s.n, clock });
    if (!m.resume) this.lastInput.delete(m.accountId);
    s.out.push(rulesOf(u));
  }

  private lost(m: Extract<ToShard, { t: 'lost' }>): void {
    const s = this.sessions.get(m.session);
    if (!s) return;
    this.sessions.delete(m.session);
    this.acksTold.delete(m.session);
    if (this.byAccount.get(s.accountId) === s) this.byAccount.delete(s.accountId);
    if (m.over) return;
    // Declared at once (U16; D84, D89): the latches and the grace begin, a waiting launch request is passed over.
    this.u.socketLost(s.accountId);
    this.host.settle();
  }

  private seat(s: Session, reqId: number, result: SeatResult): void {
    s.shipsDue = true;
    this.gate.hold({ t: 'seat', session: s.n, reqId, result });
  }

  private spawn(s: Session, m: Extract<ClientMessage, { type: 'spawn' }>): void {
    const defs = this.deps.defs;
    const site = defs.sites[m.request.site];
    const vehicle = defs.vehicles[m.request.vehicleId];
    if (!site || !vehicle) {
      this.seat(s, m.reqId, { ok: false, reason: site ? `No such vehicle: ${m.request.vehicleId}` : `No such site: ${m.request.site}`, alternative: null });
      return;
    }
    // What a pad is asked to take is measured on the vehicle (9.3): the limits are the rules'. (The measure of a
    // vehicle on a launch body is a function of the library and the rules: made once, kept. A spawn's pass holds
    // every island of the isolate for as long as it lasts: what it took is in the metrics, `slow`.)
    const t0 = this.deps.now();
    const factsKey = `${vehicle.id}@${site.bodyId}`;
    let facts = this.vehicleFacts.get(factsKey);
    if (!facts) {
      const caps = analyzeVehicle(defs, vehicle, { rules: this.rules, launchBodyId: site.bodyId });
      facts = { vehicleId: vehicle.id, massKg: caps.massWet, diameter: caps.diameter, radius: Math.max(caps.height, caps.diameter) / 2, command: true };
      this.vehicleFacts.set(factsKey, facts);
    }
    const t1 = this.deps.now();
    const answer = this.u.spawn(s.accountId, m.reqId, m.request, facts);
    this.host.settle();
    this.carried.add(`spawn: the vehicle's measure ${(t1 - t0).toFixed(0)} ms, the directory and the craft on its pad ${(this.deps.now() - t1).toFixed(0)} ms`);
    if (answer.state === 'seated') this.seat(s, m.reqId, { ok: true, vesselId: answer.vesselId, clockId: answer.clockId });
    else if (answer.state === 'refused') this.seat(s, m.reqId, { ok: false, reason: answer.reason, alternative: answer.alternative });
    // (A request that waits is told its place by the directory's own effects, and its seat when its turn comes.)
  }

  private command(s: Session, m: Extract<ClientMessage, { type: 'command' }>): void {
    const pilot = this.u.pilots.get(s.accountId);
    const refuse = (reason: string): void => void this.gate.hold({ t: 'cmd', session: s.n, cmdId: m.cmdId, ok: false, appliedTick: null, reason, alternative: null });
    const c: WireCommand = m.command;
    if (c.kind === 'abandon') {
      const ok = this.u.abandon(s.accountId, c.craftId);
      this.host.settle();
      s.shipsDue = true;
      this.gate.hold({ t: 'cmd', session: s.n, cmdId: m.cmdId, ok, appliedTick: null, reason: ok ? null : 'That craft cannot be abandoned', alternative: null });
      return;
    }
    if (!pilot || pilot.vesselId === null) return refuse('Not aboard a vessel');
    let input: SeatInput;
    if (c.kind === 'velocityReference') input = { kind: 'reference', vesselId: pilot.vesselId, reference: c.reference };
    else if (ISLAND_COMMANDS.has(c.kind)) input = { kind: 'command', vesselId: pilot.vesselId, command: c as IslandCommand };
    else return refuse(`The command "${c.kind}" has no mechanics on this server yet`);
    this.flown(s.accountId);
    const answer = this.host.input(s.accountId, input, m.tick);
    const r = commandResultOf(m.cmdId, answer);
    this.gate.hold({ t: 'cmd', session: s.n, cmdId: m.cmdId, ok: r.ok, appliedTick: r.appliedTick, reason: r.reason, alternative: r.alternative });
    // (A command the island queued for its stamp: the host's number of it, for a drop the universe may still tell.)
    if (r.ok && answer.fate === 'queued') {
      let cmds = this.hostCmds.get(s.accountId);
      if (!cmds) this.hostCmds.set(s.accountId, (cmds = new Map()));
      cmds.set(answer.seq, m.cmdId);
      if (cmds.size > HOST_SEQS_KEPT) cmds.delete(cmds.keys().next().value!);
    }
  }

  /**
   * An input the directory or the island did not take (counted; logged once a second at most: a client can send
   * sixty a second). ITS CLIENT IS TOLD AT ONCE (`drop`: the session's `inputDropped`, protocol 7): the sample
   * will never be applied, and a predicting client flies on it until it hears.
   */
  private refusedInput(s: Session, seq: number, reason: string): void {
    this.inputsRefused++;
    this.say({ t: 'drop', session: s.n, seq });
    const up = this.time.upMs();
    if (up - this.refusalLoggedUp < 1000) return;
    this.refusalLoggedUp = up;
    this.deps.log('input-refused', { session: s.n, reason, refused: this.inputsRefused });
  }

  /** The session flies the craft it was seated in (its first input): the stay on the pad counts from here (9.4). */
  private flown(accountId: string): void {
    const pilot = this.u.pilots.get(accountId);
    if (pilot && !pilot.flown && pilot.vesselId !== null) this.u.flownTo(accountId);
  }

  private client(s: Session, m: ClientMessage): void {
    const u = this.u;
    switch (m.type) {
      case 'input': {
        const pilot = u.pilots.get(s.accountId);
        if (!pilot || pilot.vesselId === null) {
          this.inputCounts.noSeat += m.samples.length;
          for (const sample of m.samples) this.say({ t: 'drop', session: s.n, seq: sample.seq });
          return;
        }
        this.flown(s.accountId);
        for (const sample of m.samples) {
          const r = this.host.input(s.accountId, { kind: 'controls', vesselId: pilot.vesselId, controls: controlsOfWire(sample), sasHold: sample.sasHold }, sample.applyTick);
          // WRITTEN, THEN TOLD: the acknowledgement promises an applied tick, so it waits for the batch that holds
          // the input's journal row (`ToldGate`: the batch still to be made counts). It is told in the CLIENT's
          // number of the input: the host numbers an account's inputs itself, commands included.
          if (r.acceptance.accepted && r.receipt?.accepted) {
            this.inputCounts.applied++;
            // (The host's number of the sample, for what the universe says of it later: `dropped`.)
            let seqs = this.hostSeqs.get(s.accountId);
            if (!seqs) this.hostSeqs.set(s.accountId, (seqs = new Map()));
            seqs.set(r.seq, sample.seq);
            if (seqs.size > HOST_SEQS_KEPT) seqs.delete(seqs.keys().next().value!);
            this.inputRows.push({ at: this.u.writeSeq, accountId: s.accountId, session: s.token, seq: sample.seq });
            // (THE ROUTE, request server-persistence-5 A: `atOnce` = the island stood at the stamp or past it and applied the sample within the call; else it waits in the island's queue for its stamp.)
            this.gate.hold({ t: 'ack', session: s.n, seq: sample.seq, tick: r.receipt.appliedTick, atOnce: r.fate === 'atOnce' });
          } else this.refusedInput(s, sample.seq, r.acceptance.accepted ? r.receipt?.reason ?? 'not applied' : r.acceptance.reason);
        }
        return;
      }
      case 'command':
        this.command(s, m);
        return;
      case 'spawn':
        if (this.awaitGround(s, m, m.request.site)) return;
        this.carried.add('spawn');
        this.spawn(s, m);
        return;
      case 'spawnCancel':
        u.cancelSpawn(s.accountId);
        this.host.settle();
        return;
      case 'attach': {
        // (A craft that stands on a pad and no host holds is built on the pad's ground when its seat is taken.)
        const pad = u.vessels.get(m.vesselId)?.pad ?? null;
        if (pad !== null && this.awaitGround(s, m, pad.slice(0, pad.indexOf('/')))) return;
        this.carried.add('attach');
        const a = u.attach(s.accountId, m.vesselId, m.clockId);
        this.host.settle();
        this.seat(s, m.reqId, a.ok ? { ok: true, vesselId: a.vesselId, clockId: a.clockId } : { ok: false, reason: a.reason, alternative: null });
        return;
      }
      case 'detach': {
        const a = u.leave(s.accountId);
        this.host.settle();
        s.shipsDue = true;
        this.gate.hold({ t: 'cmd', session: s.n, cmdId: m.reqId, ok: a.ok, appliedTick: a.ok ? u.liveTick() : null, reason: a.ok ? null : a.reason ?? 'No seat to leave', alternative: null });
        return;
      }
      case 'time': {
        const answer = u.timeRequest(s.accountId, m.tick, m.request);
        this.host.settle();
        const r = timeResultOf(u, s.accountId, m.cmdId, answer);
        this.gate.hold({ t: 'cmd', session: s.n, cmdId: m.cmdId, ok: r.ok, appliedTick: r.appliedTick, reason: r.reason, alternative: r.alternative });
        return;
      }
      case 'target':
        u.setTarget(s.accountId, m.ref === null ? null : m.ref.kind === 'vessel' ? m.ref.id : m.ref.kind === 'port' ? m.ref.vesselId : null);
        return;
      case 'subscribe':
        if (m.change.padSites !== undefined) s.sites = [...m.change.padSites];
        if (m.change.relevantDistance !== undefined) s.relevantDistance = m.change.relevantDistance;
        s.secondAt = -Infinity;
        return;
      case 'names':
        s.out.push(nameInfoOf(u, m.vessels, m.accounts));
        return;
      case 'resync': {
        // The client's replica cannot be reconciled (protocol 7): the island is in the session's next frame. One
        // that names an island or an epoch the session is no longer in is dropped: the enter of the new one is
        // already on its way.
        const vesselId = u.pilots.get(s.accountId)?.vesselId ?? null;
        const islandId = vesselId !== null ? u.vessels.get(vesselId)?.islandId ?? null : null;
        if (islandId === null || islandNumber(islandId) !== m.island || u.islands.get(islandId)?.epoch !== m.epoch) {
          this.resyncs.stale++;
          return;
        }
        this.resyncs.done++;
        this.feed.resync(s.accountId);
        return;
      }
      default:
        // `plan` and `quick` are not carried by this server yet; pings and the time sync never leave the gateway.
        return;
    }
  }

  private carryOut(m: ToShard): void {
    switch (m.t) {
      case 'open':
        this.open(m);
        return;
      case 'client': {
        const s = this.sessions.get(m.session);
        const decoded = decodeFrame(m.frame, { source: 'client' });
        if (!s) {
          for (const c of decoded.messages as ClientMessage[]) if (c.type === 'input') this.inputCounts.noSession += c.samples.length;
          return;
        }
        for (const c of decoded.messages as ClientMessage[]) this.client(s, c);
        if (!decoded.ok) this.deps.log('link-frame-bad', { session: m.session, error: decoded.error.code });
        return;
      }
      case 'lost':
        this.lost(m);
        return;
      case 'durable':
        if (m.seq > this.storage.durableSeq) this.storage.durableSeq = m.seq;
        return;
      case 'replicaLost': {
        // A session was not sent a state-form outcome of this member (its budget let it go): the island is told
        // that it no longer knows what a replica holds of it, and reports the member whole next
        // (docs/requests/server-persistence-9.md). An island of a build without the compact outcome has no such
        // call and reports every outcome whole already. (Since contact-docking's 9788028f the island has the call.)
        for (const h of this.host.islands.values()) {
          if (islandNumber(h.id) !== m.island) continue;
          h.island.replicaLost(m.vesselId);
          this.replicasLost++;
        }
        return;
      }
      case 'freeze':
        // (Carried out when the islands of this pass stand at its up-time: `pass`.)
        if (!this.frozen) this.freezeAsked = m.reason;
        return;
      case 'thaw':
        if (this.frozen === 'recovering') {
          this.frozen = null;
          this.time.go();
        }
        return;
      case 'ask': {
        if (m.what === 'census') {
          // (The expiry sweep before the first document, then the census at its bounded cost: a request beyond the
          // pass's one build waits in the inbox for the next pass.)
          this.sweepBeforeDocument(m.what);
          const census = this.censusOf(m.soi ?? '', m.since ?? null);
          if (census === null) this.inbox.push(m);
          else {
            this.documents.asked++;
            this.say({ t: 'answer', id: m.id, data: census });
          }
          return;
        }
        this.say({ t: 'answer', id: m.id, data: m.what === 'islands' ? this.islandLines() : m.what === 'state' ? this.state() : this.document(m) });
        return;
      }
      case 'migrate':
        this.say({ t: 'answer', id: m.id, data: this.migrate() });
        return;
      case 'seed': {
        // THE SEEDING STEP (`./seed.ts`; the operator switch is the process's to check): refused while frozen.
        const answer = this.frozen ? { tick: Math.ceil(this.u.liveTick()), made: m.seeds.map(() => ({ ok: false as const, error: 'the universe is frozen' })) } : seedVessels({ defs: this.deps.defs, u: this.u, host: this.host, log: this.deps.log }, m.seeds);
        for (const made of answer.made) if (made.ok) this.seeded.push(made.vesselId);
        this.say({ t: 'answer', id: m.id, data: answer });
        return;
      }
      case 'start':
        return;
    }
  }

  /**
   * A PUBLIC DOCUMENT FOR THE PUBLISHER (13.1), built when it is asked for. THE EXPIRY SWEEP RUNS FIRST when it is
   * due (6.2: "skipped while no session is open and no document is requested and runs first, before the answer,
   * when the next request arrives"), and what it decided leaves with a batch of its own. A RESTING SHARD ANSWERS
   * WITHOUT ITS GROUND: the documents read the directory's rows, the pads' timetables and committed coasts, never
   * a surface (a request does not wake the terrain, and a menu left open does not keep a shard from resting).
   */
  /**
   * THE CENSUS OF A SPHERE, AT A BOUNDED COST TO THE THREAD THAT STEPS THE ISLANDS (review 1, finding 7: a build
   * walks the rows of its sphere, and one was made for every distinct base a reader named: at the lobby's object
   * cap 75 ms each, 2.3 ms at 2,000 rows, by the review's bench of the universe's `CensusBook` on this host).
   *
   *   - ONE SNAPSHOT A SECOND PER SPHERE, whatever is asked: the snapshot of the second is kept, and a request
   *     without a base, with a base the book no longer keeps, or beyond the pass's budget is answered by it (a
   *     snapshot is always a valid answer to a delta's question: 13.1);
   *   - A DELTA of a base is built once a second per sphere and base;
   *   - AT MOST ONE BUILD A PASS (a control tick): a request that needs a second one, with no snapshot of the
   *     second to answer it, waits for the next pass (null here: the caller asks again then).
   *
   * So THE WORST FRAME a census can cause is one snapshot build: 75 ms at the object cap in ONE sphere, once a
   * second per sphere somebody asks for; a delta's look at the cap is 10 ms, at most one a control tick. Shorter
   * needs the book itself to keep its sphere between looks: the universe's (said in the hand-off).
   */
  private censusOf(soi: string, since: number | null): CensusAnswer | null {
    if (this.deps.defs.bodies[soi] === undefined) return { document: null, kept: null };
    this.book ??= new CensusBook(this.u, 0, CENSUS_KEEP);
    const up = this.time.upMs();
    let c = this.censusKept.get(soi);
    if (!c || up - c.atUp >= CENSUS_CACHE_MS || up < c.atUp) this.censusKept.set(soi, (c = { atUp: up, snapshot: null, deltas: new Map(), unknown: new Set() }));
    const answer = (document: CensusDocument): CensusAnswer => ({ document, kept: { from: Math.max(0, document.seq - CENSUS_KEEP), to: document.seq } });
    if (since !== null && !c.unknown.has(since)) {
      const have = c.deltas.get(since);
      if (have) {
        this.censusCounts.fromKept++;
        return answer(have);
      }
      if (!this.censusBuiltInPass) {
        this.censusBuiltInPass = true;
        const delta = this.book.delta(soi, since);
        if (delta) {
          this.censusCounts.deltas++;
          c.deltas.set(since, delta);
          return answer(delta);
        }
        c.unknown.add(since);
      }
    }
    if (c.snapshot) {
      this.censusCounts.fromKept++;
      return answer(c.snapshot);
    }
    if (this.censusBuiltInPass) {
      this.censusCounts.waited++;
      return null;
    }
    this.censusBuiltInPass = true;
    this.censusCounts.snapshots++;
    c.snapshot = this.book.snapshot(soi);
    return answer(c.snapshot);
  }

  /** THE EXPIRY SWEEP BEFORE A DOCUMENT, when it is due (6.2): what it removed leaves with a batch of its own. Returns how many rows it removed. */
  private sweepBeforeDocument(what: string): number {
    const u = this.u;
    if (this.frozen || !sweepDue(u)) return 0;
    const report = sweep(u);
    const sweptNow = report.removed.length + report.accountsDeleted.length;
    this.documents.sweeps++;
    this.documents.swept += sweptNow;
    u.flush();
    if (sweptNow > 0 || report.lapsed.length > 0 || report.pressured.length > 0) this.deps.log('sweep-before-document', { what, removed: report.removed, lapsed: report.lapsed, pressured: report.pressured.length, accountsDeleted: report.accountsDeleted.length });
    return sweptNow;
  }

  private document(m: Extract<ToShard, { t: 'ask' }>): LiveAnswer | StatusAnswer {
    const u = this.u;
    this.documents.asked++;
    const sweptNow = this.sweepBeforeDocument(m.what);
    const presence = presenceOf(u);
    let shipsSaved = 0;
    let stations = 0;
    for (const rec of u.vessels.values()) {
      if (rec.status === 'tombstone') continue;
      for (const c of rec.crafts) {
        if (c.ownerId === null || !c.command) continue;
        shipsSaved++;
        if (c.station) stations++;
      }
    }
    const lobby: LobbyFacts = { online: presence.online, flying: presence.flying, queued: presence.queued, shipsSaved, stations, liveTick: u.liveTick(), rulesId: u.rules.id, rulesVersion: u.rules.version, passive: u.passiveCount, objectCap: u.rules.expiry.lobbyObjectCap, pressureStart: u.rules.expiry.pressureStart, sweptNow };
    if (m.what === 'status') return { lobby };
    return { summary: presence, feed: this.ticker.slice(), pads: padsMessageOf(u, Object.keys(this.deps.defs.sites).sort()).pads, lobby };
  }

  private state(): Record<string, unknown> {
    const u = this.u;
    return {
      documents: { ...this.documents },
      census: { ...this.censusCounts },
      lanes: { ...this.lanes.counts, lagCap: u.rules.time.lagCap, trailingBatchTicks: this.deps.settings.trailingBatchTicks, migrations: this.migrations },
      sweepsInPass: this.sweeps.inPass,
      flushNows: this.flushNows,
      replicasLost: this.replicasLost,
      seeded: [...this.seeded],
      passive: u.passiveCount,
      // (The rows that are not tombstones, with what the expiry rules look at: an operator's and a suite's reading; the first `ROWS_SHOWN` by id.)
      rows: [...u.vessels.values()]
        .filter((rec) => rec.status !== 'tombstone')
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, ROWS_SHOWN)
        .map((rec) => ({ id: rec.id, kind: rec.kind, status: rec.status, clockId: rec.clockId, islandId: rec.islandId, pad: rec.pad ?? null, anchor: rec.crafts.length > 1 ? anchorCraft(u, rec)?.craftId ?? null : null, expiry: expiryOf(u, rec), crafts: rec.crafts.map((c) => ({ craftId: c.craftId, ownerId: c.ownerId, name: c.name, command: c.command })) })),
      upMs: this.time.upMs(),
      liveTick: u.liveTick(),
      frozen: this.frozen,
      resting: this.resting,
      heldSites: this.ground.heldSites(),
      nextDueUpMs: this.u.nextDueUpMs(),
      islands: this.islandLines(),
      vessels: u.vessels.size,
      pilots: [...u.pilots.values()].map((p) => ({ accountId: p.accountId, connected: p.connected, vesselId: p.vesselId, clockId: p.clockId })),
      sessions: this.sessions.size,
      writeSeq: u.writeSeq,
      durableSeq: this.storage.durableSeq,
      terrainRefusals: this.host.terrainRefusals(),
    };
  }

  /**
   * MIGRATION BY VALUE BETWEEN TWO HOSTS OF THIS ISOLATE (7.3; the lanes' row of the brief): every island leaves
   * the host that holds it as its bytes in the island codec (`UniverseHost.emigrate`) and goes on in a NEW host
   * over the same directory (`immigrate`: the same tick, the same hash, its queue with it, its checkpoint in the
   * store the bytes that arrived); the vessels the directory holds outside islands are handed over as they stand.
   * All or nothing: while any island has a pair in contact or soft capture nothing moves (the universe refuses
   * such an island) and the islands that could not are named. Every session is sent its island whole next (its
   * replica is of the host that let go). WHICH worker an island should be on, and when, is the directory seam's
   * real worker's to decide: this is the move itself, behind the operator's hand until then.
   */
  private migrate(): { moved: { islandId: string; tick: number; hash: string; bytes: number }[]; refused: string[] } {
    const first = this.host;
    const refused = [...first.islands.values()].filter((h) => h.island.captures.length > 0 || h.island.members.some((m) => m.vessel.hold === null && m.vessel.contact.anyContact)).map((h) => h.id).sort();
    if (this.frozen || refused.length > 0) return { moved: [], refused: this.frozen ? [...first.islands.keys()].sort() : refused };
    first.settle();
    const second = new UniverseHost({
      universe: this.u,
      ...this.hostOptions,
      materialise: (rec: VesselRec) => {
        const at = first.vesselOf(rec.id);
        return at ? cloneVessel(at.vessel) : this.materialise(rec);
      },
    });
    const moved: { islandId: string; tick: number; hash: string; bytes: number }[] = [];
    for (const id of [...first.islands.keys()].sort()) {
      const m = first.emigrate(id);
      if (m === null) throw new Error(`shard: island "${id}" was refused its migration after it was found free to go`);
      const h = second.immigrate(m);
      moved.push({ islandId: id, tick: h.island.tick, hash: h.island.hash(), bytes: m.bytes.length });
    }
    first.dispose();
    this.host = second;
    this.watch(second);
    this.feed = this.messagesOf(second);
    this.lanes = new LaneExecutor(this.u, second, this.deps.settings.trailingBatchTicks);
    for (const s of this.sessions.values()) {
      s.key = null;
      s.frameTick = -1;
      this.feed.resync(s.accountId);
    }
    second.settle();
    this.migrations++;
    this.deps.log('migrated', { islands: moved.length, bytes: moved.reduce((n, m) => n + m.bytes, 0) });
    return { moved, refused: [] };
  }

  /**
   * The freeze of a drain or of a lost database (15.4): the islands stand at this tick boundary, each is
   * checkpointed, and a last batch holds this up-time. It is called when the pass has brought every island to its
   * up-time, and up-time stands THERE: a restored island is then where its clock is, and takes no step before
   * its clock runs again (an island frozen a pass behind its clock made that step at the restore, without its pilot).
   */
  private freeze(reason: 'drain' | 'recovering'): void {
    if (this.frozen) return;
    const t0 = this.deps.now();
    this.time.stop();
    this.frozen = reason;
    this.host.settle();
    this.host.checkpointAll();
    const seq = this.u.flush(true);
    this.say({ t: 'frozen', seq, freezeMs: this.deps.now() - t0, liveTick: this.u.liveTick(), islands: this.islandLines() });
  }

  // ------------------------------------------------------------------------------------------- a pass

  /** What a session is sent of this pass. */
  private tell(s: Session, second: boolean, half: boolean): void {
    const u = this.u;
    const out = s.out;
    let debris: string[] | null = null;
    for (const m of this.feed.take(s.accountId, s.key ? { key: s.key, quantise: quantizePose } : null)) {
      // (The acknowledgements of the pilot's inputs are this core's own, in the client's numbers: `client`.)
      if (m.type === 'inputAck') continue;
      if (m.type === 'clock') s.clocksSent[m.role] = JSON.stringify(m.clock);
      if (m.type === 'seatResult') s.shipsDue = true;
      // The island sent whole (entered, moved, a new epoch, asked for again by `resync`): the replica made from
      // it holds no key, so the frame of this pass is a KEY, never a delta against the key of the replica it replaces.
      if (m.type === 'islandEnter') {
        s.key = null;
        // THE STATE FORM IS A DIFFERENCE AGAINST WHAT A REPLICA HOLDS (docs/requests/server-persistence-9.md): a
        // session that is sent the island whole (it joined, it asked again, the island moved) holds another
        // replica than the one the island's differences are against, so the island is told that it no longer
        // knows what a replica holds of these members: each one's next outcome is whole.
        if (this.deps.settings.compactOutcomes) {
          const h = this.host.islands.get(m.islandId);
          if (h) for (const id of m.members) h.island.replicaLost(id);
        }
      }
      // An outcome of a vessel that is debris or a wreck by the directory's row: the session is told so before the
      // frame (its budget gives such an outcome its turn after every other member's; `ServerSession.setDebris`).
      if (m.type === 'islandOp' && m.body.op === 'outcome' && !s.debrisTold.has(m.vesselId)) {
        const kind = u.vessels.get(m.vesselId)?.kind;
        if (kind === 'debris' || kind === 'wreck') {
          if (s.debrisTold.size >= DEBRIS_TOLD_KEPT) s.debrisTold.clear();
          s.debrisTold.add(m.vesselId);
          (debris ??= []).push(m.vesselId);
        }
      }
      out.push(m);
    }
    if (debris !== null) this.say({ t: 'debris', session: s.n, ids: debris });
    // The clocks as they stand, when the session was last sent another (the end of the resume window moves the
    // live clock's schedule without an effect of its own): a client stamps by them, so it is told at once.
    for (const role of ['own', 'live'] as const) {
      const now = clockMessageOf(u, s.accountId, role);
      if (!now) continue;
      const text = JSON.stringify(now.clock);
      if (text === s.clocksSent[role]) continue;
      s.clocksSent[role] = text;
      out.push(now);
    }
    // The pilot's clock as the gateway's session measures stamps on it.
    this.setClock(s, this.clockOf(s.accountId));
    const pilot = u.pilots.get(s.accountId);
    const islandId = pilot?.vesselId ? u.vessels.get(pilot.vesselId)?.islandId ?? null : null;
    const h = islandId !== null ? this.host.islands.get(islandId) : null;
    if (h && h.island.tick !== s.frameTick) {
      const tick = h.island.tick;
      let delta = s.key !== null && tick - s.key.message.tick < TICKS_PER_SECOND ? this.feed.delta(s.accountId, s.key, quantizePose) : null;
      if (delta === null) {
        const key = this.feed.key(s.accountId);
        if (key) {
          if (key.ownSlot !== s.ownSlot) {
            s.ownSlot = key.ownSlot;
            this.say({ t: 'ownSlot', session: s.n, slot: key.ownSlot });
          }
          s.key = key;
          // (The key's members by id, said before the frame that carries it: the session withholds the poses of
          // a member whose outcome it has not sent BY THE MEMBER'S ID, read off this key; request server-persistence-8.)
          this.say({ t: 'keyMembers', session: s.n, ids: key.vesselIds });
          out.push(key.message);
        }
      } else out.push(delta);
      delta = null;
      s.frameTick = tick;
    } else if (!h) {
      s.key = null;
      s.frameTick = -1;
    }
    // THE NEAR TIER (14, tier B; request server-persistence-4): the vessels of the other islands of the pilot's
    // clock and the objects outside every island within the tier's reach of its vessel, the near band at 10 Hz
    // and the far band at 2 Hz, each its own message; EVERY NEW REFERENCE ORBIT FIRST (a sample is an offset from
    // its island's orbit: the gateway's queues keep that order to the socket, src/net/session/budget.ts). Every
    // number of it is the rules' (`UniverseRules.limits`, protocol 8).
    {
      const tier = this.rules.limits;
      const up = this.time.upMs();
      const nearDue = up - s.nearAt >= 1000 / tier.nearRate;
      const farDue = up - s.farAt >= 1000 / tier.nearFarRate;
      if ((nearDue || farDue) && pilot?.vesselId) {
        const n = this.feed.near(s.accountId, { reach: tier.nearReach, nearBand: tier.nearBand, warmTau: tier.nearWarmTau, attitude: nearAttitude });
        for (const o of n.origins) out.push(o);
        if (nearDue) {
          s.nearAt = up;
          if (n.near) out.push(n.near);
        }
        if (farDue) {
          s.farAt = up;
          if (n.far) out.push(n.far);
        }
      }
    }
    if (half) {
      const slow = this.feed.slow(s.accountId, SLOW_VALUES);
      if (slow) out.push(slow);
    }
    if (second) {
      const durable = this.feed.durable(s.accountId);
      if (durable) out.push(durable);
      const relevant = this.feed.relevant(s.accountId, s.relevantDistance, s.fullRelevant);
      s.fullRelevant = false;
      if (relevant) out.push(relevant);
      if (s.sites.length > 0) out.push(padsMessageOf(u, s.sites.filter((id) => this.deps.defs.sites[id] !== undefined)));
      // The feed ticker's lines the directory made for this pilot since the last second; the newest of anybody's are `live.json`'s.
      const feed = this.feed.feedOf(s.accountId);
      if (feed) {
        out.push(feed);
        for (const line of feed.events) if (!this.ticker.some((t) => t.id === line.id)) this.ticker.push(line);
        if (this.ticker.length > TICKER_LINES) this.ticker.splice(0, this.ticker.length - TICKER_LINES);
      }
      // The account's ships: after every change of a seat, and at the deployment's interval while it is connected (My Ships states the orbit).
      if (s.shipsDue || this.time.upMs() - s.shipsAt >= this.deps.settings.shipsEveryS * 1000) {
        s.shipsDue = false;
        s.shipsAt = this.time.upMs();
        out.push(shipsOf(this.host, s.accountId));
      }
    }
    if (out.length === 0) return;
    const records = out.map((m) => encodeMessage(m, this.table));
    const handles = this.table.takePending();
    this.say({ t: 'server', session: s.n, frame: assembleFrame(handles ? [encodeMessage(handles), ...records] : records) });
    s.out = [];
  }

  private setClock(s: Session, clock: ClockState): void {
    const text = JSON.stringify(clock);
    if (text === s.clock) return;
    s.clock = text;
    this.say({ t: 'clock', session: s.n, clock });
  }

  /** Whether nothing flies and nobody is connected: the tick loop may stop (6.2). */
  get idle(): boolean {
    return this.quiet && this.inbox.length === 0;
  }

  /**
   * Nothing flies, nobody is connected and nothing waits for ground: what the metrics state as `idle`. (Not the
   * inbox: a question of the operator's page that arrives while a pass awaits, a rest takes half a second, is in
   * the inbox when that pass's sample is made, and the sample of a resting shard is the heartbeat's only one.)
   */
  private get quiet(): boolean {
    return this.started && this.host.islands.size === 0 && this.sessions.size === 0 && this.ready.length === 0 && this.groundWaits === 0;
  }

  /** The shard rests (6.2, the warm level): only the launch bodies' pyramids are resident, and nothing is stepped. */
  get resting(): boolean {
    return this.started && !this.ground.awake;
  }

  /** A vessel is on a clock or paced by one (a piece in the air outside any island, a passive vessel whose fate a clock paces): its ground may be asked. */
  private onClock(): boolean {
    for (const rec of this.u.vessels.values()) if (rec.clockId !== null) return true;
    return false;
  }

  /** What the terrain authority says of itself, where it does (the baked authority; a stand-in has no account). */
  private terrainAccount(): ShardMetrics['terrain'] {
    const terrain = this.deps.terrain as TerrainProvider & { diagnostics?: () => { cache: { tiles: number; bytes: number; charged: number; budget: number }; collisionMemoBytes: Record<string, number>; residency: Record<string, { state: string; bytes: number }> } };
    if (typeof terrain.diagnostics !== 'function') return null;
    const d = terrain.diagnostics();
    const bodies: Record<string, { state: string; bytes: number }> = {};
    for (const [id, r] of Object.entries(d.residency)) if (r.state !== 'unloaded') bodies[id] = { state: r.state, bytes: r.bytes };
    return { tiles: d.cache.tiles, bytes: d.cache.bytes, charged: d.cache.charged, budget: d.cache.budget, memoBytes: Object.values(d.collisionMemoBytes).reduce((a, b) => a + b, 0), bodies };
  }

  /**
   * One pass. Returns how long the caller may sleep, ms: to the next control-tick boundary while anything
   * flies or anybody is connected, else to the directory's earliest timer or the idle heartbeat.
   */
  async pass(): Promise<number> {
    const t0 = this.deps.now();
    // (How late this pass begins against the boundary the pass before asked for: `ShardMetrics.lateMax`.)
    this.lateNow = this.dueAt === null ? 0 : Math.max(0, t0 - this.dueAt);
    if (this.lateNow > this.lateMax) this.lateMax = this.lateNow;
    const wait = await this.passOnce(t0);
    this.dueAt = Number.isFinite(wait) && !this.idle ? this.deps.now() + wait : null;
    return wait;
  }

  private async passOnce(t0: number): Promise<number> {
    if (this.closed) {
      // THE LOBBY IS CLOSED (the decode sweep): there is no universe to ask; a question is answered with the sweep.
      for (const m of this.inbox.splice(0)) if (m.t === 'ask' || m.t === 'seed' || m.t === 'migrate') this.say({ t: 'answer', id: m.id, data: { closed: true, sweep: this.closed } });
      this.flushOut();
      return Infinity;
    }
    if (!this.started) {
      const first = this.inbox.findIndex((m) => m.t === 'start');
      if (first < 0) return Infinity;
      const [m] = this.inbox.splice(first, 1) as [Extract<ToShard, { t: 'start' }>];
      await this.start(m.stored, m.buildChanged, m.inputs ?? []);
      this.flushOut();
      return 0;
    }
    this.time.sync();
    const up = this.time.upMs();
    const lead = this.deps.settings.readyAheadS * 1000;
    // A RESTING SHARD HAS ITS GROUND BACK BEFORE ANYTHING IS CARRIED OUT OR STEPPED: for what arrived (a socket),
    // and ahead of the directory's earliest timer (6.2: "a worker and the terrain it needs are ready 60 s before it").
    if (!this.ground.awake) {
      const due = this.u.nextDueUpMs();
      if (this.inbox.some((m) => m.t === 'open' || m.t === 'client' || m.t === 'lost' || m.t === 'seed') || (due !== null && due - up <= lead)) {
        await this.ground.wake();
        this.quietSinceUp = null;
        this.deps.log('ground-awake', { ms: Math.round(this.ground.counts.lastWakeMs), forTimer: due !== null && due - up <= lead });
      }
    }
    this.censusBuiltInPass = false;
    if (this.groundWaits > 0) this.carried.add('loading');
    for (const m of this.inbox.splice(0)) {
      if (m.t === 'open' || m.t === 'seed') this.carried.add(m.t);
      this.carryOut(m);
    }
    // (What waited for the ground of a site: in arrival order, after what arrived in this pass.)
    for (const fn of this.ready.splice(0)) {
      this.carried.add('ground');
      fn();
    }
    // (A resting shard steps nothing: no island, no session, no vessel on a clock and no timer within the lead.)
    if (!this.frozen && this.ground.awake) {
      const tStep = this.deps.now();
      // THE COMPACT CONTACT OUTCOME (`COMPACT_OUTCOMES`; contact-docking's 9788028f): the islands of this shard
      // report a contact that changed nothing but the member's state in the codec's state form. The island's
      // switch, set here on every island the host holds (a host's setting like `recordOps`; the universe's
      // `HostOptions` has no word for it yet).
      if (this.deps.settings.compactOutcomes) for (const h of this.host.islands.values()) if (!h.island.compactOutcomes) h.island.compactOutcomes = true;
      // (The lanes' executor: every island to its clock while `lagCap` is 0; a freeze that was asked brings them there in any lane.)
      await this.lanes.pass(up, this.freezeAsked !== null);
      // THE EXPIRY SWEEP WHILE A SESSION IS OPEN (6.2: it "is skipped while no session is open and no public document
      // is requested"): the universe runs it after an island's step, at a connect, a spawn and a census; a pilot in
      // the menu with nothing in the air is none of those, and what was past its date stood in My Ships until
      // somebody flew. When it is due and anybody is connected, it runs in the pass.
      if (this.sessions.size > 0 && sweepDue(this.u)) {
        const report = this.u.sweepIfDue();
        this.host.settle();
        if (report) this.sweeps.inPass++;
      }
      this.totals.stepMs += this.deps.now() - tStep;
    }
    // AN INPUT THAT WAS QUEUED FOR ITS TICK AND WHOSE VESSEL LEFT ITS ISLAND BEFORE IT IS NEVER APPLIED (request
    // server-persistence-5 B): the universe says so (`HostMessages.dropped`, in the host's numbers). A LEVER SAMPLE:
    // its acknowledgement that still waits for its batch is withdrawn, and the client is told `drop` in its own
    // number; one whose acknowledgement has left already is told dropped all the same (the later word is the
    // truth; counted: `ackedThenDropped`). A COMMAND: its `commandResult` is said again, not ok.
    for (const s of this.sessions.values()) {
      const dropped = this.feed.dropped(s.accountId);
      if (dropped.length === 0) continue;
      const seqs = this.hostSeqs.get(s.accountId);
      const cmds = this.hostCmds.get(s.accountId);
      for (const d of dropped) {
        const cmdId = cmds?.get(d.seq);
        if (cmdId !== undefined) {
          cmds!.delete(d.seq);
          this.inputCounts.droppedCommands++;
          this.gate.hold({ t: 'cmd', session: s.n, cmdId, ok: false, appliedTick: null, reason: 'The craft left its island before the command was applied', alternative: null });
          continue;
        }
        const seq = seqs?.get(d.seq);
        if (seq === undefined) continue;
        seqs!.delete(d.seq);
        if (this.acksTold.get(s.n)?.has(seq)) this.inputCounts.ackedThenDropped++;
        else this.withdrawn.add(`${s.n}:${seq}`);
        this.inputCounts.droppedQueued++;
        this.say({ t: 'drop', session: s.n, seq });
      }
    }
    // Written, then told: the answers of the calls that are durable now.
    for (const told of this.gate.release()) {
      if (told.t === 'ack') {
        if (this.withdrawn.delete(`${told.session}:${told.seq}`)) continue;
        this.inputCounts.acksTold++;
        let recent = this.acksTold.get(told.session);
        if (!recent) this.acksTold.set(told.session, (recent = new Set()));
        recent.add(told.seq);
        if (recent.size > HOST_SEQS_KEPT) recent.delete(recent.values().next().value!);
      }
      this.say(told);
    }
    // The input numbers whose batch is durable are what a resume retires from here (whether or not the session still stands).
    {
      const durable = this.storage.durableSeq;
      let n = 0;
      while (n < this.inputsSent.length && this.inputsSent[n]!.at <= durable) {
        const i = this.inputsSent[n++]!.input;
        const have = this.lastInput.get(i.accountId);
        // (A new session of the account since: its numbering is another, and what it retires is its own.)
        const open = this.byAccount.get(i.accountId);
        if (open && open.token !== i.session) continue;
        if (!have || have.session !== i.session || i.seq > have.seq) this.lastInput.set(i.accountId, { session: i.session, seq: i.seq });
      }
      if (n > 0) this.inputsSent.splice(0, n);
    }
    const second = (s: Session): boolean => (up - s.secondAt >= 1000 ? ((s.secondAt = up), true) : false);
    const half = (s: Session): boolean => (up - s.halfAt >= 500 ? ((s.halfAt = up), true) : false);
    const tTell = this.deps.now();
    for (const s of this.sessions.values()) this.tell(s, second(s), half(s));
    this.totals.tellMs += this.deps.now() - tTell;
    // The heartbeat (the contract: a restored universe goes on from the up-time of the store's last batch).
    const beat = (this.idle ? this.deps.settings.idleHeartbeatS : 1) * 1000;
    if (!this.frozen && up - this.lastHeartbeatUp >= beat) {
      this.u.flush(true);
      this.lastHeartbeatUp = up;
    }
    // A freeze that was asked: the islands stand at this pass's up-time and its sessions were told of it; the
    // freeze's batch is the last of the pass.
    if (this.freezeAsked !== null) {
      this.freeze(this.freezeAsked);
      this.freezeAsked = null;
    }
    // THE IDLE STATE (6.2): nothing flies, nobody is connected and no vessel is on a clock for the interval, and
    // the directory's earliest timer is farther than the lead: the shard rests.
    const release = this.deps.settings.idleReleaseS * 1000;
    if (this.ground.awake && !this.frozen) {
      if (this.idle && !this.onClock()) {
        this.quietSinceUp ??= up;
        const due = this.u.nextDueUpMs();
        if (up - this.quietSinceUp >= release && (due === null || due - up > lead)) {
          await this.ground.rest();
          this.deps.log('ground-rest', { ms: Math.round(this.ground.counts.lastRestMs), quietS: (up - this.quietSinceUp) / 1000 });
        }
      } else this.quietSinceUp = null;
    }
    this.metrics(t0);
    this.flushOut();
    // (Frozen: nothing moves until it is told to; what arrived while this pass awaited is carried out at once.)
    if (this.frozen) return this.inbox.length > 0 ? 0 : Infinity;
    if (!this.idle) return Math.max(0, (Math.floor(up / CONTROL_MS) + 1) * CONTROL_MS - (this.time.upMs() + (this.deps.now() - t0)));
    // ONE TIMER (6.2): the directory's earliest (a resting shard is back the lead before it), the heartbeat, and the rest itself.
    const due = this.u.nextDueUpMs();
    const timer = due === null ? Infinity : this.ground.awake ? due : Math.max(up, due - lead);
    const rest = this.ground.awake && this.quietSinceUp !== null ? this.quietSinceUp + release : Infinity;
    return Math.max(0, Math.min(timer, rest, this.lastHeartbeatUp + beat) - up);
  }

  private metrics(t0: number): void {
    const now = this.deps.now();
    const ms = now - t0;
    this.passMs.push(ms);
    this.busyMs += ms;
    this.passes++;
    this.totals.busyMs += ms;
    // (A pass that was long or late by more than half a control tick is kept with what it carried out.)
    if (ms > CONTROL_MS / 2 || this.lateNow > CONTROL_MS / 2) {
      this.slow.push({ upMs: this.time.upMs(), passMs: ms, lateMs: this.lateNow, what: [...this.carried].sort() });
      if (this.slow.length > SLOW_PASSES_KEPT) this.slow.shift();
    }
    this.carried.clear();
    // A report a second, and AT ONCE WHEN THE SHARD GOES IDLE OR IS FROZEN (or leaves either): the process watches
    // for an isolate that has work and reports nothing (review 1, finding 14), and "has work" is the last report's word.
    if (now - this.lastMetricsAt < 1000 && this.quiet === this.saidIdle && (this.frozen !== null) === this.saidFrozen) return;
    this.saidIdle = this.quiet;
    this.saidFrozen = this.frozen !== null;
    const span = this.lastMetricsAt === 0 ? 1000 : now - this.lastMetricsAt;
    const sorted = this.passMs.slice().sort((a, b) => a - b);
    const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
    const heap = process.memoryUsage();
    const metrics: ShardMetrics = {
      upMs: this.time.upMs(),
      liveTick: this.u.liveTick(),
      islands: this.host.islands.size,
      sessions: this.sessions.size,
      passes: this.passes,
      passP50: at(0.5),
      passP99: at(0.99),
      passMax: sorted[sorted.length - 1] ?? 0,
      lateMax: this.lateMax,
      slow: this.slow.slice(),
      // (A report made at once after another, at an idle flip: no interval to divide by.)
      busy: span > 0 ? this.busyMs / span : 0,
      idle: this.quiet,
      frozen: this.frozen !== null,
      heapUsedBytes: heap.heapUsed,
      heapTotalBytes: heap.heapTotal,
      batches: this.storage.batches,
      restoredInexact: this.host.restoredInexact.length,
      inputs: { applied: this.inputCounts.applied, refused: this.inputsRefused, noSession: this.inputCounts.noSession, noSeat: this.inputCounts.noSeat, acksTold: this.inputCounts.acksTold, acksWaiting: this.gate.waiting, droppedQueued: this.inputCounts.droppedQueued, ackedThenDropped: this.inputCounts.ackedThenDropped, droppedCommands: this.inputCounts.droppedCommands },
      resyncs: { ...this.resyncs },
      totals: { ...this.totals, passes: this.passes },
      ground: { awake: this.ground.awake, sites: this.ground.heldSites(), wakes: this.ground.counts.wakes, rests: this.ground.counts.rests, lastWakeMs: this.ground.counts.lastWakeMs, lastRestMs: this.ground.counts.lastRestMs, lastSiteMs: this.ground.counts.lastSiteMs, sitesRefused: this.ground.counts.sitesRefused, waiting: this.groundWaits },
      terrain: this.terrainAccount(),
    };
    this.say({ t: 'metrics', metrics });
    this.passMs = [];
    this.lateMax = 0;
    this.busyMs = 0;
    this.lastMetricsAt = now;
  }
}
