/**
 * THE IN-PROCESS SERVER of the client's suites (brief `netcode-client`: "an in-process UniverseHost wrapped in
 * the SERVER HALF of the session layer of src/net"): a directory (`Universe`), its host of real islands
 * (`UniverseHost`), the assembler of its messages (`HostMessages`), and per socket the REAL gateway session
 * (`ServerDriver` + `ServerSession`: the handshake, the resume, the stamp windows, the input buffer, the
 * downstream budget), on one virtual clock (`ManualScheduler`): directory up-time IS the scheduler's time.
 *
 * What is this file's own and not the wire layer's is the glue a gateway process has (server-persistence builds
 * the real one): the account check, `forward` (an input sample into `host.input` at its stamp, a command, a
 * time request, a seat request), the loop of `HostMessages.take` per control tick with a key a second and a
 * delta between, and `setClock` / `setOwnSlot`. Identity is not checked here (any signature is taken).
 *
 * `pump()` is the shard's executor for one slice of up-time: it awaits terrain (`runAwaited`) and is therefore
 * called by the suites' loop (./world.ts), never from inside a timer.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, TICKS_PER_SECOND, type ClientMessage, type ClockState, type IslandOpMessage, type ServerMessage, type UniverseRules, type WireCommand } from '@/core/contracts/net';
import type { JournalRow } from '@/core/contracts/universe';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { nearAttitude, quantizePose, ServerDriver, type IdentityProof, type Scheduler, type ServerHost, type Transport } from '@/net';
import { createBodySystem, type BodySystem } from '@/sim/bodies/bodySystem';
import { tickOfInstant, utOfTick } from '@/sim/clock';
import { awaitStartTerrain, placeStart, scenarioOf, settleLanded, warmStartSurface } from '@/sim/island/start';
import { encodeIslandInput, INPUT_REPLICATION, type AdvanceReport, type AppliedOp, type Island, type IslandInput } from '@/sim/island';
import { seededCraftIds, type CraftIdSource, type Vessel } from '@/sim/vessel';
import { UniverseHost, type SeatInput } from '@/universe/host';
import { MemoryStorage } from '@/universe/memory';
import { clockMessageOf, commandResultOf, controlsOfWire, DirectoryDocuments, HostMessages, islandNumber, islandOpOf, IslandStream, timeResultOf, type SessionFrames, type SessionKey, type StreamTake } from '@/universe/messages';
import { localDirectory } from '@/universe/port';
import { Universe } from '@/universe/universe';

export interface ServerOptions {
  defs: DefLibrary;
  terrain: TerrainProvider;
  /** The clock of the directory's up-time: a virtual one in the suites, the real one in a page (labs/net hosts this server in a worker). */
  scheduler: Scheduler;
  /** The tick of the live clock at up-time 0 (the lobby epoch). */
  epochTick: number;
  rules?: UniverseRules;
  build?: string;
  defsHash?: string;
  serverId?: string;
  /** True while this gateway refuses every Hello with 'standby' (a stage move). */
  standby?: boolean;
  /**
   * The stream's rule of request universe-directory-29 (`MessagesOptions.followOut`, the universe's c9848dc8): a
   * session whose pilot's vessel the island has ended is still handed the operation that ended it and what the
   * island reports up to the control tick that follows. Absent: `followOutSetting()` (`NET_FOLLOW_OUT=1` or `=0`
   * for a whole run; else the universe's own default, as the servers fly).
   */
  followOut?: boolean;
}

interface Gate {
  /** The gateway the socket arrived at, and the server's end of it. */
  gateway: string;
  transport: Transport;
  driver: ServerDriver;
  accountId: string | null;
  token: string | null;
  key: SessionKey | null;
  /** Host input number -> the wire sample it was (null: a command), the tick it was applied at, and its route (`InputFate` 'atOnce': applied in the call, no step made for it). */
  applied: Map<number, { wireSeq: number | null; tick: number; atOnce: boolean }>;
  /**
   * Host input number -> the client's number of every input the universe told QUEUED (a lever sample's wire
   * number, a command's id), kept until its stamp has passed: an input that waits in an island's queue when its
   * vessel leaves the island is never applied, and the universe says so once more (`HostMessages.dropped`,
   * request universe-directory-17 item 1; the session layer's lines: request server-persistence-5, B).
   */
  queuedOf: Map<number, { wireSeq: number | null; cmdId: number | null; stampTick: number }>;
  lastWireSeq: number;
  lastDurableAt: number;
  lastSlowAt: number;
  lastNearAt: number;
  lastFarAt: number;
  lastRelevantAt: number;
  closed: boolean;
}

/**
 * The near tier and the relevant set as a gateway sends them (ARCHITECTURE 14, tiers B and C1). EVERY NUMBER
 * IS THE RULES DOCUMENT'S (`UniverseRules.limits`, protocol 8: `nearReach`, `nearBand`, `nearRate`,
 * `nearFarRate`, `nearWarmTau`, `relevantDistance`); a suite switches the tier on with `{}`. `reach` raises the
 * tier's reach over the rule's for the one line that follows a spent stage to its impact (past the rule's
 * reach a stage is carried by its fate's worldline, which no server sends yet: the line says so).
 */
export interface NearTierOptions {
  reach?: number;
}

/** A pose of every member of an island at a tick, as the server held it (the bots compare what they drew with it). */
export interface ServerPose {
  r: { x: number; y: number; z: number };
  v: { x: number; y: number; z: number };
  bodyId: string;
  thrusting: boolean;
  /** How many parts the vessel had there (the bots hold the pieces they draw against it: a weld of the server is no rejoining). */
  parts: number;
  /**
   * What the island holds a replica's copy of this member to in position while the member is IN CONTACT there
   * (`Island.contactTolerance`, m: a quarter of a metre for a piece of debris since contact-docking's 4565507d,
   * the reconciliation tolerance for a piloted or a targeted craft); null: not in contact at this tick.
   */
  tol: number | null;
}

/**
 * THE CONTACT STREAM THE HARNESS FLIES WHEN NOTHING IS SAID (`NET_CONTACT` unset), as a list of the settings that
 * are on: THE SERVERS' DEFAULT. Stated by `NET_CONTACT=compact,withhold` (the compact contact outcome with both
 * withheld-pose rules) or `NET_CONTACT=stated` (every outcome a whole member, every pose stated: the stream
 * before the lead's word of 2026-12-03).
 */
export const CONTACT_DEFAULT = '';

/**
 * The contact stream's settings of this process (`InProcessServer.contact`). A PAGE HAS NO `process`: the lab's
 * server worker hosts this server in Chrome (labs/net/server.worker.ts), where the stream is the default's
 * (review 1, finding 1: read unguarded, this line threw in the worker and no flight page came up).
 */
export function contactSettings(): { compact: boolean; withhold: boolean } {
  const stated = typeof process !== 'undefined' && process.env ? process.env['NET_CONTACT'] : undefined;
  const list = (stated ?? CONTACT_DEFAULT).split(',');
  return { compact: list.includes('compact'), withhold: list.includes('withhold') };
}

/**
 * THE STREAM THE SUITES FLY ON FOR A SESSION WHOSE PILOT'S VESSEL IS GONE IS THE PRODUCT'S: the universe's own
 * default of `MessagesOptions.followOut`, which is ON since the universe's a7ba3fed (the session is handed the
 * operation that ended its pilot's craft and what the island reports up to the control tick that follows; the
 * shard has the rule from that commit). The harness states the option only when a run or a test does:
 * `NET_FOLLOW_OUT=1` / `NET_FOLLOW_OUT=0` in the environment of a run, or `ServerOptions.followOut` (the two
 * arms of tests/unit/client/ownGone.test.ts). Unset, and in a page: undefined, the universe's default.
 * (Until builder 8's 8269c406 the harness stated `false` itself, as every server had it then.)
 */
export function followOutSetting(): boolean | undefined {
  const stated = typeof process !== 'undefined' && process.env ? process.env['NET_FOLLOW_OUT'] : undefined;
  return stated === '1' ? true : stated === '0' ? false : undefined;
}

/**
 * THE SUITES' SERVER LANDS ITS ISLANDS ON THE CANONICAL CUT, AS THE HOST OF A SHARED UNIVERSE (the lead's decision of
 * 2026-12-08 on contact-docking's review 2, finding 5; contact-docking's 0563925c and 27d08111; the host's side is request
 * universe-directory-40), and the sessions it serves land by it (`NetSessionOptions.canonicalCut`): the two switch together.
 * `NET_CUT=stamps` flies both on the stamps' cut (as before the decision), for a comparison; anything else, the cut.
 */
export function cutSetting(): boolean {
  const stated = typeof process !== 'undefined' && process.env ? process.env['NET_CUT'] : undefined;
  return stated !== 'stamps';
}

/**
 * THE SUITES' STREAM CARRIES THE ISLAND'S INPUTS (protocol 10; the lead's decision on requests universe-directory-6 and
 * netcode-client-8: one `input` operation in the island's own encoding, in place of the island said again), AS THE HOST'S
 * STREAM IS ASKED TO (request universe-directory-43, the universe's next round): `CarrierStream`. `NET_CARRIER=enter` flies
 * the stream as the universe's is today (every such input costs the sessions aboard the island again), for a comparison.
 */
export function carrierSetting(): boolean {
  const stated = typeof process !== 'undefined' && process.env ? process.env['NET_CARRIER'] : undefined;
  return stated !== 'enter';
}

/**
 * THE KINDS THE `input` OPERATION CARRIES (request universe-directory-43, 1, and its section of builder 14): every kind
 * `INPUT_REPLICATION` marks 'apply' but the levers and the reference (the control frames: they live in the helm's seat, which
 * goes with its craft) and `stage` and `legs` (the events `stageFired`, `legsToggled`); never an authoritative-only kind (a
 * destruct: its `destroy` operation). THE HELM'S FOUR COMMANDS (`sas`, `sasMode`, `rcs`, `fineControl`) ARE CARRIED TOO
 * (builder 14, the two pilots' trace): the control frames state the helm's SAS, RCS and fine control as the state a tick
 * leaves, which a replica can only set after the operations of that tick; the island applies the command in its order among
 * the inputs of the stamp, and these are the VESSEL's (a division gives them to both pieces). Ann's `sas` and her `undock` at
 * one stamp: the server's island switched the pair's SAS on and then parted it (both pieces hold it), Bob's replica parted it
 * and then had no pair to switch on - 2,351 of 3,199 ticks unexplained. The frames still foretell them; where the log holds
 * the command the frame's state is the island's already and nothing is derived from it.
 */
export function carriedByInput(input: IslandInput): boolean {
  if (INPUT_REPLICATION[input.kind].replica !== 'apply' || input.kind === 'controls' || input.kind === 'reference') return false;
  if (input.kind !== 'command') return true;
  const k = input.command.kind;
  return k !== 'stage' && k !== 'legs';
}

/** The island's canonical order of inputs (ARCHITECTURE 6.1; `inputOrder` of src/sim/island/island.ts): tick, account id, sequence. */
export const islandInputOrder = (a: IslandInput, b: IslandInput): number => a.tick - b.tick || (a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0) || a.seq - b.seq;

/** What of the universe's stream the carrier reaches (its log's operations and uncarried calls: the universe keeps them private). */
interface StreamLog {
  ops: { push(m: IslandOpMessage): void };
  uncarried: { readonly end: number; items: unknown[] };
}

/** A carried input queued for a later tick: sent when the island applies it (`CarrierStream`). */
interface QueuedCarried {
  input: IslandInput;
  /** The count of the queueings when it was queued (a session whose island was taken after it holds it: `enteredAt`). */
  queuedAt: number;
  /** Seen in the island's queue after the call that gave it (one the call refused never is: it is not sent). */
  seen: boolean;
}

/**
 * THE HOST'S STREAM WITH THE CARRIER (request universe-directory-43, built here as the universe is asked to build it): the
 * universe's `IslandStream`, and for every input row the host journals that the operation carries (`carriedByInput`):
 *  - NO ISLAND SAID AGAIN for it: the stream's own mark of it (`UNCARRIED`) is taken back as it is made;
 *  - AN `input` OPERATION AS THE ISLAND APPLIES IT, in the island's log with its operations (one `seq` count): an input applied
 *    in the call (the island stands at or past its tick) at once, stamped at the island's tick (the input restamped there),
 *    before every operation its call makes; a queued one when the island has applied it (no longer in its queue, the island at
 *    or past its tick: at the head of the advance from its tick, or in a call at that tick), stamped at its tick, before any
 *    operation of that advance or call - each tap of the host is looked at for that first. One the call refused (never queued)
 *    and one dropped from the queue before its tick (its vessel left) are not sent;
 *  - TO WHOM: not to a session whose island was taken after the input was queued (its bytes hold it), not to the author of a
 *    command (her replica applies her own).
 */
export class CarrierStream extends IslandStream {
  private readonly queued = new Map<string, QueuedCarried[]>();
  private queueings = 0;
  /** The count of the queueings when each session was last handed its island. */
  private readonly enteredAt = new Map<string, number>();
  /** Of every operation the carrier made: its input's author when it is a command, and the queueing it was (null: applied in the call). */
  private readonly made = new WeakMap<IslandOpMessage, { author: string | null; queuedAt: number | null }>();
  /** Told of every carried input the island queued, from the tick it stood at to the input's: its bytes hold one input more than a replica's there (`InProcessServer.queuedSpans`). */
  onQueued: ((islandId: string, from: number, to: number) => void) | null = null;
  /** The carried inputs by kind, applied in the call and queued (a line's count). */
  readonly counts = { atOnce: 0, queued: 0, refusedInCall: 0, dropped: 0, notToAuthor: 0, heldByIsland: 0, byKind: {} as Record<string, number> };

  private logOf(islandId: string): StreamLog | null {
    return (this as unknown as { logs: Map<string, StreamLog> }).logs.get(islandId) ?? null;
  }

  /** (Not `carry`: the universe's `IslandStream` takes that name for its own carrier, request universe-directory-43.) */
  private carryInput(islandId: string, input: IslandInput, queuedAt: number | null): void {
    const h = this.host.islands.get(islandId);
    const log = this.logOf(islandId);
    if (!h || !log) return;
    const body = { op: 'input' as const, input: encodeIslandInput(input) };
    const m = islandOpOf(this.host, islandId, { tick: input.tick, vesselId: 'vesselId' in input ? input.vesselId : '', body, checksum: null } as unknown as AppliedOp, ++h.opSeq);
    log.ops.push(m);
    this.made.set(m, { author: input.kind === 'command' ? input.accountId : null, queuedAt });
    const name = input.kind === 'command' ? `command ${input.command.kind}` : input.kind;
    this.counts.byKind[name] = (this.counts.byKind[name] ?? 0) + 1;
  }

  /** The queued carried inputs of an island the island has applied since the last look: sent now, before whatever the host tells next. */
  private look(islandId: string): void {
    const list = this.queued.get(islandId);
    const h = this.host.islands.get(islandId);
    if (!list || list.length === 0) return;
    if (!h) {
      this.queued.delete(islandId);
      return;
    }
    const inQueue = this.inQueue(h.island);
    const left: QueuedCarried[] = [];
    const applied: QueuedCarried[] = [];
    for (const q of list) {
      if (inQueue(q.input)) {
        q.seen = true;
        left.push(q);
      } else if (!q.seen) this.counts.refusedInCall++;
      else if (h.island.tick < q.input.tick) this.counts.dropped++;
      else applied.push(q);
    }
    this.queued.set(islandId, left);
    // IN THE ISLAND'S ORDER: it applied them in the canonical order, not in the order they were given (builder 14).
    applied.sort((a, b) => islandInputOrder(a.input, b.input));
    for (const q of applied) this.carryInput(islandId, q.input, q.queuedAt);
  }

  private inQueue(island: Island): (i: IslandInput) => boolean {
    const queue = (island as unknown as { queue: readonly IslandInput[] }).queue;
    return (i) => queue.some((q) => q.kind === i.kind && q.tick === i.tick && q.accountId === i.accountId && q.seq === i.seq);
  }

  override journal(islandId: string, row: JournalRow): void {
    this.look(islandId);
    const input = row.kind === 'input' ? (row.input as IslandInput) : null;
    if (input === null || !carriedByInput(input)) {
      super.journal(islandId, row);
      return;
    }
    const before = this.logOf(islandId)?.uncarried.end ?? 0;
    super.journal(islandId, row);
    const log = this.logOf(islandId);
    // (The island said again in its place is not: the stream's mark of this call is taken back as it is made.)
    if (log && log.uncarried.end === before + 1) log.uncarried.items.pop();
    const h = this.host.islands.get(islandId);
    if (!h) return;
    if (input.tick <= h.island.tick) {
      this.counts.atOnce++;
      // A CALL WHERE INPUTS ARE QUEUED FOR THE ISLAND'S TICK APPLIES THEM TOGETHER WITH THE GIVEN ONE, in the canonical order
      // (`Island.applyInput`; the given one by its own tick): carried so, each at the island's tick (builder 14).
      const inQueue = this.inQueue(h.island);
      const list = this.queued.get(islandId) ?? [];
      const due = list.filter((q) => q.input.tick <= h.island.tick && inQueue(q.input));
      if (due.length === 0) this.carryInput(islandId, { ...input, tick: h.island.tick }, null);
      else {
        this.queued.set(islandId, list.filter((q) => !due.includes(q)));
        const all: { input: IslandInput; queuedAt: number | null }[] = [...due, { input, queuedAt: null }];
        all.sort((a, b) => islandInputOrder(a.input, b.input));
        for (const q of all) this.carryInput(islandId, q.queuedAt === null ? { ...q.input, tick: h.island.tick } : q.input, q.queuedAt);
      }
    } else {
      this.counts.queued++;
      const list = this.queued.get(islandId) ?? [];
      list.push({ input, queuedAt: ++this.queueings, seen: false });
      this.queued.set(islandId, list);
      this.onQueued?.(islandId, h.island.tick, input.tick);
    }
  }

  override ops(islandId: string, ops: readonly AppliedOp[]): void {
    this.look(islandId);
    super.ops(islandId, ops);
  }

  override advanced(islandId: string, report?: AdvanceReport): void {
    this.look(islandId);
    super.advanced(islandId, report);
  }

  override take(accountId: string, frames: SessionFrames | null = null): StreamTake {
    for (const islandId of this.queued.keys()) this.look(islandId);
    const out = super.take(accountId, frames);
    if (out.entries.some((e) => e.message.type === 'islandEnter')) this.enteredAt.set(accountId, this.queueings);
    const entered = this.enteredAt.get(accountId) ?? -1;
    const entries = out.entries.filter((e) => {
      const of = e.message.type === 'islandOp' ? this.made.get(e.message) : undefined;
      if (!of) return true;
      if (of.author === accountId) {
        this.counts.notToAuthor++;
        return false;
      }
      if (of.queuedAt !== null && of.queuedAt <= entered) {
        this.counts.heldByIsland++;
        return false;
      }
      return true;
    });
    return { ...out, entries };
  }
}

export class InProcessServer implements ServerHost {
  readonly defs: DefLibrary;
  readonly rules: UniverseRules;
  readonly system: BodySystem;
  readonly u: Universe;
  readonly host: UniverseHost;
  readonly feed: HostMessages;
  readonly storage: MemoryStorage;
  readonly ids: CraftIdSource;
  readonly build: string;
  readonly defsHash: string;
  readonly serverId: string;
  standby: boolean;
  /** The server's hash of every island at every control tick it stood at, by `<islandId>@<tick>` (before any input of the tick). */
  readonly hashes = new Map<string, string>();
  /** The residue (in a control tick's steps) of the tick each island stood at when the last pump ended: the grid its keys, deltas and `islandSlow` are made on. */
  private readonly pumpResidue = new Map<string, number>();
  /** The centre-of-mass state about its body of every member at every tick an island stood at, by `<vesselId>@<tick>`; kept for `poseSeconds`. */
  readonly poses = new Map<string, ServerPose>();
  poseSeconds = 30;
  /** How many parts every island held in all at every tick it stood at, by `<islandId>@<tick>` (a bot's picture holds no fewer: no part the server has may be missing from it). */
  readonly islandParts = new Map<string, number>();
  /** The ticks at which a member of an island was counting its time at rest on the server (`<islandId>@<tick>`): its hash there is not a predicting replica's (`Bot.hashes.resting`). */
  readonly resting = new Set<string>();
  /**
   * The ticks at which the server's island FOLLOWED A MEMBER THROUGH A CONTACT (`<islandId>@<tick>`; `Island.inContact`,
   * read as `contactTolerance` beside each pose): a replica holds such a member as it stepped it alone, the server's
   * within the reconciliation tolerances and NOT TO THE BIT ("whoever compares a replica with its server compares a
   * member in contact by these", src/sim/island/api.ts), so the island's hash there is not a replica's
   * (`Bot.hashes.inContact`). Two craft of the docking scenes within the pair pass's margin of each other are such
   * members from before the latches meet.
   */
  readonly contactTicks = new Set<string>();
  /**
   * WHAT THE ISLANDS DID TO THEIR PIECES (the pile, contact-docking's 57c41887: an island welds a piece of debris
   * into the piece it touches, and may split the two again): every time a member GAINED parts (`welded`: the
   * vessel that took another, the tick, its parts after), and every time a vessel ceased to be a member
   * (`ended`: welded into another, destroyed, departed). A bot's picture is held against these: a join and an
   * absence that the server made, shown at that tick or later, are the server's.
   */
  readonly welded: { vesselId: string; tick: number; parts: number }[] = [];
  readonly ended: { vesselId: string; tick: number }[] = [];
  /**
   * A WELD THE ISLAND BROKE AGAIN: a member that came into being at a tick at which a body a weld had made lost
   * parts (the body, the new piece, the tick, and how many ticks after that body's last weld). Since
   * contact-docking's 3a66d9f1 a weld RETIRES the welded piece's id and the piece that breaks off bears an id of
   * its own (`alpha~vela-2v~2`); before it the piece came back under the id it had. Counted by what the island's
   * members do, not by what an id reads: nothing here takes an id apart.
   */
  readonly brokeOff: { fromId: string; vesselId: string; tick: number; afterWeldTicks: number }[] = [];
  /** The ids an island retired (`Island.retiredIds`: a weld's welded piece), by `<islandId>|<vesselId>`, with the tick it was first seen retired at; and how often a member of that island bore such an id afterwards (never: a retired id does not return). */
  readonly retired = new Map<string, number>();
  retiredBorneAgain = 0;
  private readonly membersOf = new Map<string, Map<string, number>>();
  /** Time requests that reached the universe (every one counts against the account's rate limit). */
  timeRequests = 0;
  /** Lever samples the gateway session let through and the host accepted. */
  inputsApplied = 0;
  /** The next this many new lever samples are dropped as a gateway drops a sample it cannot place: nothing is applied, nothing is said (and the samples dropped so far). */
  dropLevers = 0;
  readonly leversDropped: number[] = [];
  /** True: a sample that is not applied is dropped without a word (the gateway of protocol 6). False, the default: its client is told (`inputDropped`, reason 'refused'). */
  dropSilently = false;
  /** Lever samples the universe did not take, told to their client. */
  inputsRefused = 0;
  /** `resync` messages answered with the island (protocol 7). */
  resyncs = 0;
  /** THE LAUNCH QUEUE, SCRIPTED: the spawn requests that arrived, the withdrawals, and the test's hand on the directory's side (`queued`: a place stated; `answer`: seated or refused). */
  readonly spawns: { accountId: string; reqId: number; request: import('@/core/contracts/session').SpawnRequest }[] = [];
  readonly spawnCancels: { accountId: string; reqId: number }[] = [];
  onSpawn: ((accountId: string, reqId: number, directory: { queued(q: { position: number; etaSeconds: number; padClass: import('@/core/contracts/net').PadClass; reason?: import('@/core/contracts/net').LaunchDelay | null }): void; answer(result: import('@/core/contracts/session').SeatResult): void }) => void) | null = null;
  /** The place each account's waiting request holds (stated again in the welcome of a resume). */
  private readonly queued = new Map<string, Omit<import('@/core/contracts/net').SpawnQueuedMessage, 'type'>>();
  /** Non-null: every session is sent the near tier and the relevant set (`NearTierOptions`); null, the default: neither, as the suites before the observed flight were flown. */
  nearTier: NearTierOptions | null = null;
  private farNotedTick = -Infinity;
  /**
   * THE CONTACT STREAM'S SETTINGS (`NET_CONTACT=compact,withhold`; both off by default, as every server has them
   * until the lead turns them on together). `compact`: the islands report a contact that changed nothing but a
   * member's state in the codec's STATE FORM (`Island.compactOutcomes`, contact-docking's 9788028f), with the
   * shard's glue (server/shard/core.ts, 33a7cda1): the switch on every island the host holds, and the island is
   * told that it no longer knows what a replica holds (`Island.replicaLost`) of every member of an island that
   * a session is sent whole and of a member whose state form the session's budget let go. `withhold`: BOTH
   * withheld-pose rules: the host states no pose of a member whose outcome is due (`MessagesOptions.withholdDuePoses`,
   * the universe's 0a3bc5f7) and no pose of a member leaves while an outcome of it is unsent to the session
   * (`ServerConfig.withholdPoses`, with the key's members named by id, `setKeyMembers`: the server's 53c733bb).
   */
  readonly contact: { compact: boolean; withhold: boolean };
  /** THE CANONICAL CUT on every island the host runs (`cutSetting`; `pump`), and on the sessions it serves (`Bot`). */
  readonly cut: boolean = cutSetting();
  /** THE CARRIER (`carrierSetting`): the stream sends the island's inputs as the `input` operation; its stream, null without it. */
  readonly carrier: boolean = carrierSetting();
  readonly carrierStream: CarrierStream | null = null;
  /** The stream follows a session out of the island that ended its pilot's vessel (`ServerOptions.followOut`); undefined: the universe's own default. */
  readonly followOut: boolean | undefined;
  /** Members the island was told it no longer knows a replica's state of (`Island.replicaLost`, and `Island.outcomeLost` below), counted. */
  replicasLost = 0;
  /** Of those, the members a session's budget let a state form of go, told by `Island.outcomeLost` (the dropped-form path, `replicaLost`): `RunResult.outcomesLost`. */
  outcomesLost = 0;
  /** Keys handed to a session's server half, with the vessel ids each stated and the slot of each (as the host made the key: the session layer may leave members out of what it sends). */
  readonly keysSent: { tick: number; vesselIds: readonly string[]; slots: readonly number[] }[] = [];
  /** Events the host told of, in order. */
  readonly events: { tick: number; event: import('@/core/contracts/sim').SimEvent }[] = [];
  /**
   * The hard docks the host told of (`docked`): the island, the assembly the merge made and its tick, and whether the
   * island followed a member through a contact in the ticks before it (`contactTicks`): the merged vessel is then made of
   * two members a replica holds to the tolerances on the stated-pose stream (`Bot.hashes.afterMerge`).
   */
  readonly merges: { islandId: string; vesselId: string; tick: number; afterContact: boolean }[] = [];
  private readonly gates = new Set<Gate>();
  private readonly byAccount = new Map<string, Gate>();
  private readonly byToken = new Map<string, string>();
  /** The answers to the commands of each account, by `<account>/<cmdId>` (a command sent again on another socket is not applied again). */
  private readonly answered = new Map<string, import('@/core/contracts/net').CommandResultMessage>();
  private tokens = 0;
  private readonly scheduler: Scheduler;
  private readonly terrain: TerrainProvider;

  constructor(opts: ServerOptions) {
    this.defs = opts.defs;
    this.scheduler = opts.scheduler;
    this.terrain = opts.terrain;
    this.rules = opts.rules ?? DEFAULT_UNIVERSE_RULES;
    this.build = opts.build ?? 'build-test';
    this.defsHash = opts.defsHash ?? 'defs-test';
    this.serverId = opts.serverId ?? 'gate-a';
    this.standby = opts.standby ?? false;
    this.contact = contactSettings();
    this.system = createBodySystem(opts.defs);
    this.ids = seededCraftIds();
    this.storage = new MemoryStorage(Infinity, null, true);
    const time = { upMs: () => this.scheduler.now(), wallMs: () => WALL0 + this.scheduler.now() };
    this.u = new Universe({ defs: opts.defs, system: this.system, rules: this.rules, time, storage: this.storage, epochTick: opts.epochTick, craftIds: this.ids });
    this.host = new UniverseHost({ universe: this.u, terrain: opts.terrain, recordOps: true, padDuties: false });
    // (The host's own withheld-pose rule is its option since the universe's 0a3bc5f7: on with the session layer's.)
    this.followOut = opts.followOut ?? followOutSetting();
    const streamOptions = { withholdDuePoses: this.contact.withhold, ...(this.followOut !== undefined ? { followOut: this.followOut } : {}) };
    if (this.carrier) {
      // THE CARRIER (`carrierSetting`): the universe's stream with the `input` operation, made as `HostMessages` makes its own.
      const documents = new DirectoryDocuments(localDirectory(this.host));
      this.carrierStream = new CarrierStream(this.host, { ...streamOptions, told: (e, at) => documents.effect(e, at) });
      // (A carried input waits in the island's queue until its tick, sent as applied: the hashes of that span are not the replica's to match.)
      this.carrierStream.onQueued = (islandId, from, to) => void this.queuedSpans.push({ islandId, from, to });
      this.feed = new HostMessages(this.carrierStream, documents);
    } else this.feed = new HostMessages(this.host, streamOptions);
    this.host.taps.push({
      // (THE CANONICAL CUT on an island the host opens within a pass, before its first advance: `pump`.)
      islandOpened: (islandId) => {
        const h = this.host.islands.get(islandId);
        if (h && this.cut) h.island.canonicalCut = true;
      },
      advanced: (islandId) => {
        const h = this.host.islands.get(islandId);
        if (!h) return;
        const island = h.island;
        // (Its control ticks, and the ticks of its residue at which a pump ends: the grid its frames are made on, which is the grid a replica's ring holds.)
        if (island.tick % 4 === 0 || island.tick % 4 === this.pumpResidue.get(islandId)) this.hashes.set(`${islandId}@${island.tick}`, island.hash());
        this.notePoses(island);
      },
      events: (source, events) => {
        for (const event of events) {
          this.events.push({ tick: source.tick, event });
          if (event.type === 'docked' && source.islandId !== null) {
            let afterContact = false;
            for (let t = source.tick - 4; t < source.tick; t++) if (this.contactTicks.has(`${source.islandId}@${t}`)) afterContact = true;
            this.merges.push({ islandId: source.islandId, vesselId: event.vesselId, tick: source.tick, afterContact });
          }
        }
      },
    });
  }

  private notePoses(island: Island): void {
    let parts = 0;
    // (What the island did to its pieces since it last stood: a member with more parts was welded into, one that is no member any more was ended.)
    const before = this.membersOf.get(island.id);
    const now = new Map<string, number>();
    for (const m of island.members) now.set(m.vessel.id, m.vessel.parts.length);
    if (before) {
      // (The bodies a weld made that lost parts in this step, each with the tick of its last weld: the newest first.)
      const broken: { id: string; weldTick: number }[] = [];
      for (const [id, n] of now) {
        const had = before.get(id);
        if (had === undefined || n >= had) continue;
        const weld = this.welded.reduce<number | null>((a, w) => (w.vesselId === id && (a === null || w.tick > a) ? w.tick : a), null);
        if (weld !== null) broken.push({ id, weldTick: weld });
      }
      broken.sort((a, b) => b.weldTick - a.weldTick);
      for (const [id, n] of now) {
        if ((before.get(id) ?? n) < n) this.welded.push({ vesselId: id, tick: island.tick, parts: n });
        // (A member that was none before, at a tick at which a welded body lost parts: a weld that was broken again.)
        if (!before.has(id) && broken.length > 0) this.brokeOff.push({ fromId: broken[0]!.id, vesselId: id, tick: island.tick, afterWeldTicks: island.tick - broken[0]!.weldTick });
      }
      for (const id of before.keys()) if (!now.has(id)) this.ended.push({ vesselId: id, tick: island.tick });
      if (this.welded.length > 4096) this.welded.splice(0, 2048);
      if (this.ended.length > 4096) this.ended.splice(0, 2048);
    }
    this.membersOf.set(island.id, now);
    for (const id of island.retiredIds()) {
      const key = `${island.id}|${id}`;
      if (!this.retired.has(key)) this.retired.set(key, island.tick);
      if (now.has(id)) this.retiredBorneAgain++;
    }
    let contact = false;
    for (const m of island.members) {
      const s = island.stateOf(m.vessel.id);
      if (!s) continue;
      const v = m.vessel;
      parts += v.parts.length;
      const tol = island.contactTolerance(v.id)?.position ?? null;
      if (tol !== null) contact = true;
      // (The vessel's origin about the island's body: `Island.stateOf`, which is what a client's replica answers too.)
      this.poses.set(`${v.id}@${island.tick}`, { r: { ...s.r }, v: { ...s.v }, bodyId: island.bodyId, thrusting: v.thrust > 0, parts: v.parts.length, tol });
    }
    this.islandParts.set(`${island.id}@${island.tick}`, parts);
    if (contact) this.contactTicks.add(`${island.id}@${island.tick}`);
    if (this.contactTicks.size > this.poseSeconds * TICKS_PER_SECOND * 2) {
      let n = this.contactTicks.size - this.poseSeconds * TICKS_PER_SECOND;
      for (const k of this.contactTicks) {
        if (n-- <= 0) break;
        this.contactTicks.delete(k);
      }
    }
    // (THE SERVER'S REST COUNT: a member that stands on the ground with nothing firing counts its time at rest towards
    // 'asleep', a threshold outcome. A predicting island does not count: at these ticks its bytes are not the server's.)
    if (island.members.some((m) => m.vessel.restTimer > 0)) this.resting.add(`${island.id}@${island.tick}`);
    if (this.resting.size > this.poseSeconds * TICKS_PER_SECOND * 2) {
      let n = this.resting.size - this.poseSeconds * TICKS_PER_SECOND;
      for (const k of this.resting) {
        if (n-- <= 0) break;
        this.resting.delete(k);
      }
    }
    if (this.islandParts.size > this.poseSeconds * TICKS_PER_SECOND * 2) {
      let n = this.islandParts.size - this.poseSeconds * TICKS_PER_SECOND;
      for (const k of this.islandParts.keys()) {
        if (n-- <= 0) break;
        this.islandParts.delete(k);
      }
    }
    if (this.poses.size > this.poseSeconds * TICKS_PER_SECOND * 8) {
      const drop = this.poses.size - this.poseSeconds * TICKS_PER_SECOND * 4;
      let n = 0;
      for (const k of this.poses.keys()) {
        if (n++ >= drop) break;
        this.poses.delete(k);
      }
    }
  }

  /**
   * The craft of a scenario, placed as the scenario says and entered into the universe as a craft of `owner`
   * (a session then takes its seat with `attach`). Returns its vessel id. `owners`: the owner of each craft of a
   * vehicle that is more than one (craft mated port to port in its file), in the vessel's order; a craft it does
   * not name is `owner`'s (tests/unit/client/docking.test.ts: a second pilot's station on the ferry's port).
   */
  async addScenarioCraft(scenarioId: string, owner: string, options: { name?: string; seated?: boolean; owners?: readonly string[] } = {}): Promise<{ vesselId: string; bodyId: string; vessel: Vessel }> {
    const { scenario, startPad } = scenarioOf(this.defs, scenarioId);
    const tick = Math.max(this.u.liveTick(), tickOfInstant(scenario.startUt, `scenarios/${scenarioId}.json: startUt`));
    const craftId = this.ids.next(scenario.vehicle);
    const frames = this.host.frames;
    let placed = placeStart(this.defs, frames, scenario, startPad, { craftId, ids: this.ids }, tick, false);
    await awaitStartTerrain(this.defs, frames, this.host.policy, this.rules, scenario, startPad, placed.bodyId, placed.vessel, utOfTick(tick));
    const kind = scenario.start.kind;
    if (kind === 'pad' || kind === 'landed') {
      placed = placeStart(this.defs, frames, scenario, startPad, { craftId, ids: this.ids }, tick, true);
      settleLanded(frames, scenario, placed, tick);
    }
    const { vessel, bodyId } = placed;
    if (options.name) vessel.name = options.name;
    vessel.crafts.forEach((c, i) => {
      c.ownerId = options.owners?.[i] ?? owner;
      this.u.account(c.ownerId);
    });
    this.u.account(owner);
    // (`seated`, the default: the craft is its pilot's whether or not it has command authority yet, as a session's own start craft is.)
    this.host.enter(vessel, bodyId, tick, this.u.live.id, { seated: options.seated ?? true });
    if (kind === 'pad' || kind === 'landed') warmStartSurface(frames, bodyId, vessel, utOfTick(tick));
    this.host.settle();
    return { vesselId: vessel.id, bodyId, vessel };
  }

  /** The gateways in front of the one universe, by name: in standby (every Hello refused 'standby': a stage move), or stopped (no socket is taken). */
  readonly gateways = new Map<string, { standby: boolean; stopped: boolean }>();

  gateway(name: string): { standby: boolean; stopped: boolean } {
    let g = this.gateways.get(name);
    if (!g) this.gateways.set(name, (g = { standby: this.standby, stopped: false }));
    return g;
  }

  /** A gateway stops (the old service of a stage move): its sockets end as a process's do, and it takes no new one. */
  stopGateway(name: string): void {
    this.gateway(name).stopped = true;
    for (const gate of this.gates) {
      if (gate.gateway !== name || gate.closed) continue;
      this.lost(null, gate.driver);
      gate.transport.close(1001, 'the gateway stopped');
    }
  }

  /** A client's socket arrives (the server end of a transport) at the gateway `gateway`. */
  accept(transport: Transport, gateway = 'a'): void {
    const at = this.gateway(gateway);
    if (at.stopped) {
      transport.close(1006, 'unreachable');
      return;
    }
    const gate: Gate = { gateway, transport, driver: null as unknown as ServerDriver, accountId: null, token: null, key: null, applied: new Map(), queuedOf: new Map(), lastWireSeq: 0, lastDurableAt: -Infinity, lastSlowAt: -Infinity, lastNearAt: -Infinity, lastFarAt: -Infinity, lastRelevantAt: -Infinity, closed: false };
    gate.driver = new ServerDriver({
      transport,
      scheduler: this.scheduler,
      config: { build: this.build, defsHash: this.defsHash, serverId: this.serverId, rules: this.rules, nonce: () => nonceOf(++this.tokens), standby: at.standby, withholdPoses: this.contact.withhold },
      upMs: () => this.scheduler.now(),
      wallMs: () => WALL0 + this.scheduler.now(),
      host: this,
    });
    this.gates.add(gate);
  }

  /**
   * A session's budget let go of a state-form outcome of this member (`ServerHost.replicaLost`, the session layer's
   * name for it): THE SENDER DID NOT DELIVER AN OUTCOME, which the island is told by `Island.outcomeLost` since
   * contact-docking's d3dced20 (request server-persistence-16) - as `replicaLost`, the member's next outcome is
   * whole, AND a member the island no longer follows (a piece that left its contact, was put right once and let
   * go) is due a whole outcome at once. `Island.replicaLost` is "the replica's copy is void", said of every
   * member when a session is sent the island whole; with it a piece whose last word was dropped was told state
   * forms at its next touch against a state the replica never had.
   */
  replicaLost(island: number, vesselId: string): void {
    for (const h of this.host.islands.values()) {
      if (islandNumber(h.id) !== island) continue;
      h.island.outcomeLost(vesselId);
      this.replicasLost++;
      this.outcomesLost++;
    }
  }

  private gateOf(driver: ServerDriver): Gate {
    for (const g of this.gates) if (g.driver === driver) return g;
    throw new Error('a driver this server never accepted');
  }

  private liveClock(accountId: string): ClockState {
    return clockMessageOf(this.u, accountId, 'live')!.clock;
  }

  // ------------------------------------------------------------------------------- the gateway's host

  verifyAuth(req: IdentityProof, driver: ServerDriver): void {
    const gate = this.gateOf(driver);
    const accountId = req.accountId;
    // One session per account flies at a time: attaching elsewhere takes the flight over.
    const old = this.byAccount.get(accountId);
    if (old && old !== gate && !old.closed) {
      old.closed = true;
      old.driver.enter((s) => s.takeOver());
    }
    this.u.connect(accountId, accountId.toUpperCase());
    this.host.settle();
    const token = `tok-${accountId}-${++this.tokens}`;
    gate.accountId = accountId;
    gate.token = token;
    this.byAccount.set(accountId, gate);
    this.byToken.set(token, accountId);
    // AS THE SHARD DOES WHEN A SESSION OPENS (server/shard/core.ts: "whatever replica the client holds is not the
    // server's island any more: its next messages hold the island"): a session of an account that sits in a craft
    // is sent that craft's island. Without it a second session of the account was sent keys and deltas and never
    // an island (review 1, finding 8: the take-over was proven as two link states only).
    this.feed.resync(accountId);
    const liveClock = this.liveClock(accountId);
    driver.authResult({ ok: true, accountId, callsign: accountId.toUpperCase(), session: token, liveClock, serverMs: WALL0 + this.scheduler.now(), upMs: this.scheduler.now() });
    driver.enter((s) => s.setClock(this.ownClock(accountId) ?? liveClock));
  }

  private ownClock(accountId: string): ClockState | null {
    return clockMessageOf(this.u, accountId, 'own')?.clock ?? null;
  }

  resume(req: IdentityProof & { session: string; relevantSeq: number | null }, driver: ServerDriver): void {
    const gate = this.gateOf(driver);
    const accountId = this.byToken.get(req.session);
    const pilot = accountId !== undefined ? this.u.pilots.get(accountId) : null;
    if (accountId === undefined || accountId !== req.accountId || !pilot) {
      driver.resumeResult({ ok: false, reason: 'resume', text: 'The session is not known here.' });
      return;
    }
    const old = this.byAccount.get(accountId);
    if (old && old !== gate) {
      old.closed = true;
      gate.applied = old.applied;
      gate.queuedOf = old.queuedOf;
      gate.lastWireSeq = old.lastWireSeq;
    }
    const token = `tok-${accountId}-${++this.tokens}`;
    gate.accountId = accountId;
    gate.token = token;
    this.byAccount.set(accountId, gate);
    this.byToken.delete(req.session);
    this.byToken.set(token, accountId);
    this.u.socketBack(accountId);
    // A resumed session is sent its island again (docs/handoff/universe-directory.md 0.A).
    this.feed.resync(accountId);
    const liveClock = this.liveClock(accountId);
    driver.resumeResult({ ok: true, accountId, callsign: accountId.toUpperCase(), session: token, liveClock, serverMs: WALL0 + this.scheduler.now(), upMs: this.scheduler.now(), seat: { vesselId: pilot.vesselId, queued: this.queued.get(accountId) ?? null, clockId: pilot.clockId, relevantSeq: null, lastInputSeq: gate.lastWireSeq } });
    driver.enter((s) => s.setClock(this.ownClock(accountId) ?? liveClock));
  }

  lost(_info: unknown, driver: ServerDriver): void {
    const gate = this.gateOf(driver);
    if (gate.closed) return;
    gate.closed = true;
    if (gate.accountId !== null && this.byAccount.get(gate.accountId) === gate) this.u.socketLost(gate.accountId);
  }

  error(e: unknown): void {
    throw e instanceof Error ? e : new Error(String(e));
  }

  forward(message: ClientMessage, driver: ServerDriver): void {
    const gate = this.gateOf(driver);
    const accountId = gate.accountId;
    if (accountId === null) return;
    const pilot = this.u.pilots.get(accountId);
    switch (message.type) {
      case 'attach': {
        const answer = this.u.attach(accountId, message.vesselId, message.clockId);
        this.host.settle();
        if (answer.ok) this.u.flownTo(accountId);
        driver.enter((s) => s.seatResult(message.reqId, answer.ok ? { ok: true, vesselId: message.vesselId, clockId: answer.clockId } : { ok: false, reason: answer.reason, alternative: null }));
        const clock = this.ownClock(accountId);
        if (clock) driver.enter((s) => s.setClock(clock));
        return;
      }
      case 'detach': {
        const answer = this.u.leave(accountId);
        this.host.settle();
        driver.enter((s) => s.commandResult(message.reqId, answer.ok, answer.ok ? this.u.liveTick() : null, answer.ok ? null : (answer.reason ?? 'Refused')));
        return;
      }
      case 'input': {
        const vesselId = pilot?.vesselId;
        if (!vesselId) return;
        for (const sample of message.samples) {
          // (A sample that is not applied: `dropLevers` stands for a sample the universe does not take. Since protocol 7
          // its client is told at once, `inputDropped`; `dropSilently` is the gateway of before, which said nothing.)
          if (this.dropLevers > 0 && sample.seq > gate.lastWireSeq) {
            this.dropLevers--;
            this.leversDropped.push(sample.seq);
            if (!this.dropSilently) driver.enter((s) => void s.inputRefused(sample.seq));
          }
          if (this.leversDropped.includes(sample.seq)) continue;
          const a = this.host.input(accountId, { kind: 'controls', vesselId, controls: controlsOfWire(sample), sasHold: sample.sasHold }, sample.applyTick);
          if (a.acceptance.accepted && a.receipt && a.fate !== 'refused') {
            // THE ROUTE IS TOLD (request server-persistence-5, A): queued for its stamp, or applied at once in the call.
            gate.applied.set(a.seq, { wireSeq: sample.seq, tick: a.receipt.appliedTick, atOnce: a.fate === 'atOnce' });
            if (a.fate === 'queued') gate.queuedOf.set(a.seq, { wireSeq: sample.seq, cmdId: null, stampTick: a.receipt.appliedTick });
            this.inputsApplied++;
          } else if (!this.dropSilently) {
            // The universe did not take it (the vessel is no island's, the holder refused): the gateway says so (server/gate/gateway.ts).
            driver.enter((s) => void s.inputRefused(sample.seq));
            this.inputsRefused++;
          }
          if (a.receipt) this.noteQueued(vesselId, a.receipt.appliedTick);
          if (sample.seq > gate.lastWireSeq) gate.lastWireSeq = sample.seq;
        }
        return;
      }
      case 'command': {
        // A request sent again after a resume is answered once ACROSS sockets (wire-protocol hand-off 4: the gateway
        // session remembers per socket; the universe's side must across them): the answer of the first time.
        const had = this.answered.get(`${accountId}/${message.cmdId}`);
        if (had) {
          driver.enter((s) => s.commandResult(had.cmdId, had.ok, had.appliedTick, had.reason, had.alternative));
          return;
        }
        const vesselId = pilot?.vesselId;
        const input = vesselId ? seatInputOf(vesselId, message.command) : null;
        if (!input) {
          driver.enter((s) => s.commandResult(message.cmdId, false, null, vesselId ? 'This command is not built on this server' : 'Not aboard a vessel'));
          return;
        }
        const a = this.host.input(accountId, input, message.tick);
        if (a.acceptance.accepted && a.receipt) gate.applied.set(a.seq, { wireSeq: null, tick: a.receipt.appliedTick, atOnce: a.fate === 'atOnce' });
        if (a.fate === 'queued' && a.receipt) gate.queuedOf.set(a.seq, { wireSeq: null, cmdId: message.cmdId, stampTick: a.receipt.appliedTick });
        if (a.receipt) this.noteQueued(vesselId!, a.receipt.appliedTick);
        const r = commandResultOf(message.cmdId, a);
        this.answered.set(`${accountId}/${message.cmdId}`, r);
        if (this.answered.size > 4096) this.answered.delete(this.answered.keys().next().value as string);
        driver.enter((s) => s.commandResult(r.cmdId, r.ok, r.appliedTick, r.reason, r.alternative));
        return;
      }
      case 'time': {
        this.timeRequests++;
        const r = timeResultOf(this.u, accountId, message.cmdId, this.u.timeRequest(accountId, message.tick, message.request));
        this.host.settle();
        driver.enter((s) => s.commandResult(r.cmdId, r.ok, r.appliedTick, r.reason, r.alternative));
        return;
      }
      case 'resync': {
        // (As the shard does: one that names an island or an epoch the session is no longer in is dropped; else the island is in the session's next frame.)
        const hosted = pilot?.vesselId ? this.host.islandOfMember(pilot.vesselId) : null;
        if (!hosted || islandNumber(hosted.id) !== message.island || this.u.islands.get(hosted.id)?.epoch !== message.epoch) return;
        this.feed.resync(accountId);
        this.resyncs++;
        return;
      }
      case 'spawn': {
        // (This harness places no craft for a spawn: a test scripts the directory's side of the launch queue.)
        this.spawns.push({ accountId, reqId: message.reqId, request: message.request });
        this.onSpawn?.(accountId, message.reqId, {
          queued: (q) => {
            const m = { reqId: message.reqId, serverMs: WALL0 + this.scheduler.now(), reason: null, ...q };
            this.queued.set(accountId, m);
            this.byAccount.get(accountId)?.driver.enter((s) => s.spawnQueued(m));
          },
          answer: (result) => {
            this.queued.delete(accountId);
            this.byAccount.get(accountId)?.driver.enter((s) => s.seatResult(message.reqId, result));
          },
        });
        return;
      }
      case 'spawnCancel':
        this.spawnCancels.push({ accountId, reqId: message.reqId });
        this.queued.delete(accountId);
        return;
      case 'target':
        this.u.setTarget(accountId, message.ref && message.ref.kind !== 'body' ? (message.ref.kind === 'vessel' ? message.ref.id : message.ref.vesselId) : null);
        return;
      default:
        return;
    }
  }

  /**
   * An input waits in an island's queue from the tick the island stood at when it arrived until its stamp: the
   * island's bytes, and so its hash, hold it meanwhile (a replica that predicts ahead holds its own copy at
   * other ticks, so the two hashes are not comparable in that span).
   */
  readonly queuedSpans: { islandId: string; from: number; to: number }[] = [];

  private noteQueued(vesselId: string, appliedTick: number): void {
    const h = this.host.islandOfMember(vesselId);
    if (!h || appliedTick <= h.island.tick) return;
    this.queuedSpans.push({ islandId: h.id, from: h.island.tick, to: appliedTick });
    if (this.queuedSpans.length > 4096) this.queuedSpans.splice(0, 2048);
  }

  /** True when an input stood in the island's queue at `tick` (`queuedSpans`). */
  inputQueuedAt(islandId: string, tick: number): boolean {
    for (let i = this.queuedSpans.length - 1; i >= 0; i--) {
      const s = this.queuedSpans[i]!;
      if (s.islandId === islandId && tick > s.from && tick <= s.to) return true;
    }
    return false;
  }

  // ------------------------------------------------------------------------------------ the executor

  /** One slice of the shard's work at the scheduler's time: every island to its plan, then every session its messages. */
  async pump(): Promise<void> {
    // (The compact contact outcome is the island's switch, set as the shard sets it: on every island the host holds.)
    if (this.contact.compact) for (const h of this.host.islands.values()) if (!h.island.compactOutcomes) h.island.compactOutcomes = true;
    // THE CANONICAL CUT (`cutSetting`): `Island.canonicalCut` on every island the host runs, before its pass, and on every
    // island it opens within one (`islandOpened`), as the host of a shared universe sets it (request universe-directory-40).
    // (A setting, not state: an island the host decodes or receives has it unset until here.)
    if (this.cut) for (const h of this.host.islands.values()) if (!h.island.canonicalCut) h.island.canonicalCut = true;
    await this.host.runAwaited({ upMs: this.scheduler.now() });
    for (const [id, h] of this.host.islands) this.pumpResidue.set(id, h.island.tick % 4);
    if (this.nearTier) this.noteFar();
    this.send();
  }

  private send(): void {
    const now = this.scheduler.now();
    for (const gate of this.gates) {
      const accountId = gate.accountId;
      if (gate.closed || accountId === null || gate.driver.session.phase !== 'online') continue;
      this.tellDropped(gate, accountId);
      const batch = this.feed.take(accountId, gate.key ? { key: gate.key, quantise: quantizePose } : null);
      for (const m of batch) this.pass(gate, m);
      const pilot = this.u.pilots.get(accountId);
      const hosted = pilot?.vesselId ? this.host.islandOfMember(pilot.vesselId) : null;
      if (hosted) {
        const tick = hosted.island.tick;
        const delta = gate.key !== null && tick - gate.key.message.tick < TICKS_PER_SECOND && tick > gate.key.message.tick ? this.feed.delta(accountId, gate.key, quantizePose) : null;
        if (delta) gate.driver.push(delta);
        else if (gate.key === null || tick !== gate.key.message.tick) {
          const key = this.feed.key(accountId);
          gate.key = key;
          if (key) {
            gate.driver.enter((s) => {
              s.setOwnSlot(key.ownSlot);
              // (The members of the key by id: a member whose outcome waits is found by it, whatever its slot has become.)
              s.setKeyMembers(key.vesselIds);
            });
            gate.driver.push(key.message);
            this.keysSent.push({ tick: key.message.tick, vesselIds: key.vesselIds, slots: key.message.vessels.map((v) => v.slot) });
            if (this.keysSent.length > 4096) this.keysSent.splice(0, 2048);
          }
        }
      } else gate.key = null;
      // (2 Hz, at most the shard's count of values a message: server/shard/core.ts.)
      if (now - gate.lastSlowAt >= 500) {
        gate.lastSlowAt = now;
        const slow = this.feed.slow(accountId, 24);
        if (slow) gate.driver.push(slow);
      }
      if (now - gate.lastDurableAt >= 1000) {
        gate.lastDurableAt = now;
        const d = this.feed.durable(accountId);
        if (d) gate.driver.push(d);
      }
      // THE NEAR TIER AND THE RELEVANT SET (no gateway sends them yet: server-persistence's hand-off, section 0;
      // this is the glue the client was proven against). The near band at 10 Hz, the far band at 2 Hz, each
      // its own message; the reference orbits that are new to the session before the samples that use them;
      // the relevant set at 1 Hz, in full the first time and after a resume.
      const tier = this.nearTier;
      if (tier) {
        const limits = this.rules.limits;
        const reach = tier.reach ?? limits.nearReach;
        const near = now - gate.lastNearAt >= 1000 / limits.nearRate - 1e-6;
        const far = now - gate.lastFarAt >= 1000 / limits.nearFarRate - 1e-6;
        if (near || far) {
          // (The band and the warm-up are the rules' and the host reads them itself since ee535ed1, request
          // netcode-client-3; the reach is stated because a test may widen a session's.)
          const n = this.feed.near(accountId, { reach, attitude: nearAttitude });
          for (const o of n.origins) gate.driver.push(o);
          if (near) {
            gate.lastNearAt = now;
            if (n.near) gate.driver.push(n.near);
          }
          if (far) {
            gate.lastFarAt = now;
            if (n.far) gate.driver.push(n.far);
          }
        }
        if (now - gate.lastRelevantAt >= 1000 - 1e-6) {
          const first = gate.lastRelevantAt === -Infinity;
          gate.lastRelevantAt = now;
          const r = this.feed.relevant(accountId, Math.max(limits.relevantDistance, reach), first);
          if (r) gate.driver.push(r);
        }
      }
    }
  }

  /** Inputs the universe told queued and then dropped, told to their clients (lever samples; commands). */
  inputsDroppedQueued = 0;
  commandsDroppedQueued = 0;

  /**
   * THE INPUT THAT IS NEVER APPLIED (request universe-directory-17 item 1, built by the universe in 2e3cded7;
   * the session layer's lines: request server-persistence-5, B, by polling as the shard does). An input the
   * universe told QUEUED whose vessel left its island before the island came to the stamp (a rate above the
   * physics warp hands the craft to the directory) is handed out once by `HostMessages.dropped`: a lever
   * sample is told dropped in the client's number (`inputDropped`, reason 'refused': the session layer takes a
   * sample it holds as applied), a command's `commandResult` is said again, not ok, with the sentence.
   */
  private tellDropped(gate: Gate, accountId: string): void {
    for (const d of this.feed.dropped(accountId)) {
      const q = gate.queuedOf.get(d.seq);
      gate.queuedOf.delete(d.seq);
      // (Its acknowledgement, where it still waits for its durable batch, is not said: only the drop is.)
      gate.applied.delete(d.seq);
      if (!q || this.dropSilently) continue;
      if (q.wireSeq !== null) {
        const seq = q.wireSeq;
        gate.driver.enter((s) => void s.inputRefused(seq));
        this.inputsDroppedQueued++;
      } else if (q.cmdId !== null) {
        const r = { type: 'commandResult' as const, cmdId: q.cmdId, ok: false, appliedTick: null, reason: 'The craft left its island before the command was applied', alternative: null };
        this.answered.set(`${accountId}/${q.cmdId}`, r);
        gate.driver.enter((s) => s.commandResult(r.cmdId, r.ok, r.appliedTick, r.reason, r.alternative));
        this.commandsDroppedQueued++;
      }
    }
    // (An input whose stamp has long passed is not dropped any more: the newest few hundred are kept.)
    while (gate.queuedOf.size > 512) gate.queuedOf.delete(gate.queuedOf.keys().next().value as number);
  }

  /** The state of every object outside the islands at the ticks since the last slice, as the directory has it (`UniverseHost.farStateAt`): the truth a client's near tier is compared with. */
  private noteFar(): void {
    const tick = Math.floor(this.u.liveTick());
    const from = Math.max(this.farNotedTick + 1, tick - 8);
    // An island that did not stand at these ticks (it rests: its craft coast, or stand on their body) has its
    // members where their conics or their body have them (`UniverseHost.memberStateAt`, exact for those).
    for (const h of this.host.islands.values()) {
      for (const m of h.island.members) {
        for (let t = from; t <= tick; t++) {
          const key = `${m.vessel.id}@${t}`;
          if (this.poses.has(key)) continue;
          const s = this.host.memberStateAt(h, m, t);
          if (s.exact) this.poses.set(key, { r: { ...s.r }, v: { ...s.v }, bodyId: h.island.bodyId, thrusting: false, parts: m.vessel.parts.length, tol: null });
        }
      }
    }
    // (The live clock's set: the suites fly on the live clock.)
    const far = this.host.far(this.u.live.id);
    for (const o of far.objects) {
      if (o.removed) continue;
      for (let t = from; t <= tick; t++) {
        const s = this.host.farStateAt(far, o, t);
        this.poses.set(`${o.vessel.id}@${t}`, { r: { ...s.r }, v: { ...s.v }, bodyId: o.bodyId, thrusting: false, parts: o.vessel.parts.length, tol: null });
      }
    }
    this.farNotedTick = tick;
  }

  private pass(gate: Gate, m: ServerMessage): void {
    if (m.type === 'inputAck') {
      // The universe's acknowledgement names ITS input numbers: the gateway session is told the wire's sample of each.
      const told = (seq: number): void => {
        const a = gate.applied.get(seq);
        gate.applied.delete(seq);
        if (a && a.wireSeq !== null) gate.driver.enter((s) => s.inputApplied(a.wireSeq!, a.tick, a.atOnce));
      };
      for (const r of m.stamped) for (let seq = r.from; seq <= r.to; seq++) told(seq);
      for (const l of m.late) told(l.seq);
      return;
    }
    if (m.type === 'clock' && m.role === 'own') gate.driver.enter((s) => s.setClock(m.clock));
    if (m.type === 'islandEnter') {
      gate.key = null;
      // (A state form is a difference against what a replica holds, and this session's replica is a new one: the
      // island reports each of these members whole next. The shard's line: server/shard/core.ts.)
      if (this.contact.compact) {
        const h = this.host.islands.get(m.islandId);
        if (h) {
          for (const id of m.members) h.island.replicaLost(id);
          this.replicasLost += m.members.length;
        }
      }
    }
    gate.driver.push(m);
  }

  /** The socket of an account's session, cut as a network cuts it (the tests of reconnects). */
  gateOfAccount(accountId: string): { driver: ServerDriver } | null {
    return this.byAccount.get(accountId) ?? null;
  }
}

/** Wall time of the virtual server at up-time 0, ms (2029-09-24T18:26:58Z: any fixed instant will do). */
const WALL0 = 1_884_968_818_000;

function nonceOf(n: number): Uint8Array {
  const out = new Uint8Array(16);
  new DataView(out.buffer).setUint32(0, n, true);
  return out;
}

/** The island input of a wire command of the seat; null for a command whose mechanics this wave's island does not have. */
function seatInputOf(vesselId: string, c: WireCommand): SeatInput | null {
  switch (c.kind) {
    case 'stage':
    case 'abort':
    case 'legs':
    case 'lights':
      return { kind: 'command', vesselId, command: { kind: c.kind } };
    case 'sas':
    case 'rcs':
    case 'fineControl':
      return { kind: 'command', vesselId, command: { kind: c.kind, on: c.on } };
    case 'sasMode':
      return { kind: 'command', vesselId, command: { kind: 'sasMode', mode: c.mode } };
    // (Docking, as the shard has it since the server's 4d0f6f94, `ISLAND_COMMANDS`: the island executes the three for the pilot at the helm.)
    case 'armPort':
      return { kind: 'command', vesselId, command: { kind: 'armPort', portId: c.portId, armed: c.armed } };
    case 'undock':
      return { kind: 'command', vesselId, command: { kind: 'undock', portId: c.portId } };
    case 'controlPoint':
      return { kind: 'command', vesselId, command: { kind: 'controlPoint', partKey: c.partKey } };
    case 'velocityReference':
      return { kind: 'reference', vesselId, reference: c.reference };
    default:
      return null;
  }
}
