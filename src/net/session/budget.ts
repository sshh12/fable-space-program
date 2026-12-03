/**
 * The per-client downstream budget (ARCHITECTURE 13.6, 29.2), with the lead's decisions of 2026-11-16 and of
 * 2026-12-01.
 *
 * ONE BUCKET. `bytesPerSecond` (6 kB/s) is the SUSTAINED average per client, not an instantaneous cap: while
 * records of the island or of the near-tier message wait, the bucket refills at `burstBytesPerSecond`
 * (24 kB/s), for at most `burstSeconds` (60 s) in any `burstWindowSeconds` (600 s). An `islandEnter` is outside
 * the bucket up to `islandEnterFreeBytes` (256 kB); the excess is charged.
 *
 * A SHARE OF THAT BURST ALLOWANCE IS RESERVED FOR STRUCTURE (`burstStructureShare`; lead decision of
 * 2026-12-01): the ordinary burst is that much shorter, and what the share is worth beyond the sustained rate
 * (share x `burstSeconds` x (`burstBytesPerSecond` - `bytesPerSecond`), in any window) can be drawn only by
 * the records of level 1 below, the operations that are no outcome and the outcomes pinned before them, and,
 * since 2026-12-03, by the outcomes that wait for their turn (level 1b: a break-up IS its outcomes). Never by a
 * delta or class 3. So an island whose ordinary burst is spent
 * still has the bytes of a break-up, and the allowance of a window is what it was. A record of level 1 is
 * paid from the bucket while the bucket holds its bytes (or the ordinary burst is there to repay a debt), else
 * from the reserve, and only when that is used up on credit.
 *
 * WHAT GOES FIRST: the floors are held by priority. `take(now)` goes down this list and stops at the first
 * record that is due and cannot be paid, so a lower level never spends what a waiting higher level needs:
 *
 *   0  control (session, results, events, clocks, handles)                    may borrow one second of budget
 *   1  operations: every island operation that is not an `outcome`, in the     may borrow
 *      order offered; before each, the waiting outcome of a member it names
 *   1b the outcomes that wait, by round and rank, from the upper half of       the reserve only
 *      the structure reserve while it holds the one whose turn it is
 *   2  the island's own records: enter, keys, input acknowledgements,          may borrow
 *      `durable`, `islandSlow`
 *   3  NEAR deltas at `deltaRateFloor` (10 Hz)                                 may borrow
 *   4  class 3 (the relevant set and the view models) up to its floor credit    may borrow half as deep
 *      (`relevantFloorShare`)
 *   5  FAR deltas and the near-tier messages at `deltaFarRateFloor` (2 Hz)      may borrow half as deep
 *   6  outcomes up to their floor credit (`outcomeFloorShare`), one member      may borrow half as deep
 *      after another
 *   7  what is left, in this order: NEAR deltas up to the target rate (30 Hz; 60 Hz in the exact contact
 *      form while the burst allowance lasts), class 3, FAR deltas up to the target rate, the near-tier
 *      messages, outcomes
 *
 * So when the budget binds, the sender sheds in this order: the outcome blobs (the latest of a member takes
 * the waiting one's place: their rate falls to their floor share), the far members' delta rate (to its
 * floor), the refresh of class 3 (to its floor), and last the near members' delta rate, which does not fall
 * under its floor while levels 0 to 2 leave it the bytes. A level that may borrow takes the bucket into
 * debt: levels 0 to 3 to at most one second of budget, the floors of levels 4 to 6 to at most half a second.
 * So a record of level 0 to 3 is never held up by what a lower level spent, a floor is paid when it is due,
 * and the sustained rate holds over any span (the debt is bounded, and it is repaid before level 7 gets a
 * byte).
 *
 * NEAR and FAR are the two parts a gateway session cuts an island delta into (src/net/session/server.ts): the
 * pilot's own vessel and the members within `deltaNearDistance` of it under the key `islandDelta:<island>`,
 * the other members under `islandDeltaFar:<island>`.
 *
 * OPERATIONS AND OUTCOMES (`OfferInfo.op`). An operation that is not an outcome is never dropped. An
 * `outcome` is the whole member, so a later outcome of the same member takes the place of one that still
 * waits: IN PLACE, with its queue position and its age, so a member that keeps breaking is not sent to the
 * back by its own newer outcomes. But an operation that names a member applies to the state the member's
 * waiting outcome establishes: when one is offered, that outcome is PINNED: it moves to level 1, right before
 * the operation, and nothing replaces it any more (a later outcome of the member starts a new turn). A
 * released outcome carries no key: a sender queue behind this budget never drops one.
 *
 * OUTCOMES AT A BREAK-UP (the lead's decision of 2026-12-03, with real contact in every island: a break-up
 * reports some thirty outcomes at one or two ticks, and while they left one by one the frames did not wait, so a
 * key stated a member's pose AFTER a contact whose outcome its session had not been sent). Three rules:
 *   - THE ORDER OF THE OUTCOMES IS THEIR RANK, never their arrival (`OfferInfo.rank`, lower first; the session
 *     gives its pilot's own craft the first turn, then the members by their distance from it, debris last).
 *     THE THREE ARE TIERS (`OUTCOME_TIER`): the own craft's outcome goes before every other one whenever it is
 *     offered, a member's before any debris'. WITHIN A TIER an earlier ROUND (the outcomes first offered within
 *     `OUTCOME_ROUND_MS` of one another) goes before a later one, so every member of a tier still has its
 *     turn, and within a round the nearer member first; an outcome that takes a waiting one's place keeps its
 *     age and its round and takes the new rank;
 *   - THE STRUCTURE RESERVE PAYS A WAITING OUTCOME AS IT PAYS AN OPERATION (level 1b: after the operations, before
 *     the island's own records, without a byte of the bucket), so the first second of a break-up is not starved:
 *     DOWN TO HALF OF THE RESERVE of the window (27 kB of the default 54), the other half staying the operations'
 *     and the pinned outcomes' alone; beyond it the outcomes are back on their floor share (level 6) and on what
 *     the burst leaves (level 7);
 *   - `outcomeWaits(member)` says whether a member's outcome is still unsent: the session offers NO POSE of such
 *     a member (src/net/session/server.ts: its slot is left out of the keys and deltas made after the outcome).
 *     An outcome that an operation pinned needs no such care: it is in the operations' lane, and nothing offered
 *     after it is released before it.
 *
 * THE OWN CRAFT (`OfferInfo.own`; the lead's rule of 2026-12-03 after the client's trace of its own craft's break
 * shown 5 to 9 ticks late: the own craft's state forms of the second before it had been let out in bunches behind
 * forty other members' records, and the `destroy` behind them). AN OPERATION OR AN OUTCOME OF THE SESSION'S OWN
 * CRAFT LEAVES IN THE FLUSH THAT FOLLOWS ITS OFFER: it is the smallest and the most important part of a break-up's
 * bytes. Two things make it so. ITS PLACE: in the operations' lane it stands ahead of every other member's outcome
 * that waits there, whatever the round (`aheadOfOthers`: never ahead of an operation, a frame or a control frame
 * that was offered before it, nor of an outcome of a member it names: the order of the stream is untouched; a
 * WHOLE outcome of the own craft stays a latest-wins record whose tier is the first, paid by the outcomes' own
 * bytes, and is let out past other members' outcomes that wait in the lane: `payOwnWhole`). ITS BYTES, for a
 * state form and for an operation that is no outcome: when the ordinary rules of level 1 cannot pay the head of the lane, the own
 * craft's record is released with what must precede it and nothing else (`forceOwn`), from the structure reserve
 * while it holds the bytes, else from an allowance of its own beside the bucket (`OWN_CREDIT_S` seconds of the
 * sustained budget, filled at `OWN_CREDIT_SHARE` of the sustained rate; the account's, like the bucket): no
 * other lane loses a byte to it, and a craft that grinds on past it is back on the ordinary rules.
 *
 * CONTROL FRAMES AND THE ORDER OF THE STREAM (protocol 7). A control frame (`OfferInfo.controlFrame`: a delta
 * that carries one member's control state alone, perhaps for a tick ahead of the island) is a reliable record
 * of level 1: it keeps its place among the operations, is never replaced and never shed, and is paid like an
 * operation but for the structure reserve, which stays the operations'. And no frame crosses an operation of
 * its island: when an operation that is no outcome is offered, the island's deltas that still wait are
 * dropped and its own records that still wait (an enter, a key, a slow message: `OfferInfo.frame`) go into
 * level 1 ahead of it, so a client reads every slot in the member list as it stands where the frame arrives.
 *
 * THE ACCOUNT'S PART (`BudgetAccount`, `adopt`): the bucket, the burst intervals and the draws on the structure
 * reserve belong to the account and outlive the socket.
 *
 * Records with a supersede key (keys, deltas, the near-tier message, the view models) replace a waiting
 * record of the same key IN PLACE; a key of an island removes the waiting deltas it obsoletes. Records
 * without a key are never dropped and keep their order. The driver's age cap (`sendQueueAge`) is held
 * against the records that nothing replaces (`oldestWaitMs`): a stream this budget keeps waiting is stale,
 * not a queue; a client that does not read is caught behind the budget, in the sender (driver.ts).
 */
import type { WireMessage } from '@/core/contracts/net';
import { WIRE_LIMIT_DEFAULTS } from '@/core/contracts/net';
import type { OperationRole } from '../codec/messages';

export type BudgetClass = 0 | 1 | 2 | 3;

/** The class a server message is sent in: 0 control, 1 the pilot's island, 2 the near-tier message, 3 the relevant set and the view models. */
export function budgetClassOf(m: WireMessage): BudgetClass {
  switch (m.type) {
    case 'islandEnter':
    case 'islandOp':
    case 'islandKey':
    case 'islandDelta':
    case 'islandSlow':
    case 'inputAck':
    case 'inputDropped':
    case 'durable':
      return 1;
    case 'near':
    case 'nearOrigin':
      return 2;
    case 'relevantFull':
    case 'relevantDelta':
    case 'worldline':
    case 'conjunctions':
    case 'pads':
    case 'ships':
    case 'assembly':
    case 'roster':
    case 'prompts':
    case 'feed':
    case 'rules':
      return 3;
    default:
      return 0;
  }
}

interface Waiting {
  record: Uint8Array;
  /** The supersede key; for an outcome that may still be replaced, the key of its member. */
  key: string | null;
  cls: BudgetClass;
  since: number;
  /** Bytes charged to the bucket (less than the record for an island enter). */
  cost: number;
  /** A near delta with a vessel in the exact contact form. */
  contact: boolean;
  /** An `outcome` operation (waiting for its member's turn, or pinned among the operations). */
  outcome: boolean;
  /** The island whose member list this record is read in (an enter, a key, a delta, a slow message): it does not cross an operation of that island. Null for every other record. */
  frameOf: number | null;
  /** May be paid from the structure reserve of the burst (an operation, an outcome): never a frame that travels in the operations' lane. */
  reserve: boolean;
  /** The turn of an outcome among the outcomes of its round (lower first; equal ranks by age). 0 for every other record. */
  rank: number;
  /** The round an outcome was first offered in (`OUTCOME_ROUND_MS`): an earlier round goes first, whatever the ranks. 0 for every other record. */
  round: number;
  /** A STATE-FORM outcome (a difference against what the replica holds): reliable, in the operations' lane; and the member it is of. */
  state: boolean;
  member: string | null;
  /** An operation's island and stamp (null for every other record). */
  opIsland: number | null;
  opTick: number | null;
  /** A record OF THE SESSION'S OWN CRAFT (`OfferInfo.own`): it leaves in the flush that follows its offer ("THE OWN CRAFT" in the module comment). */
  own: boolean;
  /** The members an operation that is no outcome names (`OperationRole.names`); null for every other record. */
  names: readonly string[] | null;
}

export interface BudgetStats {
  /** Bytes released per class. */
  sentBytes: [number, number, number, number];
  /** Records dropped because a newer one with the same key replaced them (or a key obsoleted them), per class; outcomes replaced count in class 1. */
  superseded: [number, number, number, number];
  /** Longest time a record that nothing replaces waited, ms. */
  maxReliableWaitMs: number;
  /** NEAR deltas released, and how many of them in the last second, Hz. */
  deltas: number;
  deltaRateHz: number;
  /** FAR deltas released. */
  farDeltas: number;
  /** Outcomes released, and how many of them were pinned before an operation that names their member, with their bytes. */
  outcomes: number;
  pinned: number;
  pinnedBytes: number;
  /** Bytes of operations and pinned outcomes paid from the structure reserve of the burst allowance (all time). */
  structureReserveBytes: number;
  /** Burst time used, s (all time). */
  burstSeconds: number;
  /** THE ORDER OF THE STREAM: deltas dropped because an operation of their island was offered while they waited, and the island's own records (an enter, a key, a slow message) sent ahead of such an operation. */
  framesDropped: number;
  framesPinned: number;
  /** THE ORDER OF THE NEAR TIER: `near` samples dropped because a `nearOrigin` was offered while they waited. */
  nearDropped: number;
  /** Outcomes paid from the structure reserve (level 1b), and their bytes. */
  outcomesFromReserve: number;
  outcomeReserveBytes: number;
  /** Poses the session left out of a key or a delta because the member's outcome was still unsent (counted by the session: one per member per frame). */
  posesWithheld: number;
  /** State-form outcomes taken into the operations' lane, and those let go because too many waited (their member is told to the host: `takeLost`). */
  stateOutcomes: number;
  stateOutcomesLost: number;
  /** Outcomes dropped because their island was sent whole at a later tick than their stamp. */
  outcomesDeadAtEnter: number;
  /** Records of the session's own craft that left ahead of other members' outcomes that had been offered before them, and the records the ordinary rules would have held that left for one (the own craft's and what had to precede it), with their bytes. */
  ownAhead: number;
  ownForced: number;
  ownForcedBytes: number;
}

export interface BudgetOptions {
  bytesPerSecond?: number;
  burstBytesPerSecond?: number;
  burstSeconds?: number;
  burstWindowSeconds?: number;
  islandEnterFreeBytes?: number;
  relevantFloorShare?: number;
  deltaRateTarget?: number;
  deltaRateFloor?: number;
  deltaFarRateFloor?: number;
  /** Share of the sustained rate the outcomes are guaranteed while one waits, 0..1 (`limits.outcomeFloorShare`). */
  outcomeFloorShare?: number;
  /** Share of the burst allowance that only operations and pinned outcomes may draw, 0..1 (`limits.downstreamBurstStructureShare`). */
  burstStructureShare?: number;
}

/** What a record is, for the budget's rules. */
export interface OfferInfo {
  /** Waiting records with one of these keys become useless (removed). */
  obsoletes?: readonly string[] | null;
  islandEnter?: boolean;
  /** An island delta with a vessel in the exact contact form. */
  contact?: boolean;
  /** An island operation: what it is in the queue (`operationRole` of the message). */
  op?: OperationRole | null;
  /** The island of an operation (`op`) or of a frame (`frame`). */
  island?: number | null;
  /** The stamp of an operation, or the tick of an `islandEnter`: an island sent whole at a tick makes the outcomes of that island stamped before it useless (`offer`). */
  tick?: number;
  /** A record read in the member list of `island` as it stands where the record arrives (an enter, a key, a delta, a slow message): it never crosses an operation of that island. */
  frame?: boolean;
  /** A control frame (`isControlFrame`): reliable, in the operations' lane in the order offered; it draws no structure reserve. */
  controlFrame?: boolean;
  /** A `nearOrigin`: the `near` samples that wait were made against the orbit it replaces, and none crosses it. */
  nearOrigin?: boolean;
  /** The turn of an `outcome` among the waiting outcomes (lower first; absent: 0, the order of arrival among equals). */
  rank?: number;
  /** The `outcome` is in the STATE FORM (its member blob begins with a zero byte: `isStateOutcome`): never replaced, never dropped, in the operations' lane. */
  stateOutcome?: boolean;
  /** An operation or an outcome OF THE SESSION'S OWN CRAFT: it is never held behind another member's outcome nor for the bucket ("THE OWN CRAFT" in the module comment). */
  own?: boolean;
}

/** Records released, in the order to send them, each with the key a sender queue may still supersede it under. */
export interface Released {
  record: Uint8Array;
  key: string | null;
}

const CONTACT_RATE_HZ = 60;
/** How long a round of outcomes is open from its first, ms: three control ticks (the outcomes of one break-up are stamped at one or two). */
const OUTCOME_ROUND_MS = 100;
/**
 * THE TIERS OF A RANK (`OfferInfo.rank`): a rank's tier is `floor(rank / OUTCOME_TIER)`, and A LOWER TIER GOES
 * BEFORE A HIGHER ONE WHATEVER THE ROUNDS. The session's tiers: 0 the pilot's own craft, 1 the other members, 2
 * debris; within a tier the rest of the rank is the member's distance from the own craft, m. (The lead's word of
 * 2026-12-03, after the client measured its own craft's outcome 85 ticks behind a backlog of earlier rounds:
 * the own craft is first whenever it comes, debris last whenever it came.)
 */
export const OUTCOME_TIER = 1e15;
/** How much of state-form outcomes may wait, in seconds of the sustained budget, before a member's are let go and the island is told (`offerStateOutcome`). */
const STATE_BACKLOG_S = 2;
/**
 * THE OWN CRAFT'S ALLOWANCE (`forceOwn`): bytes BESIDE the bucket that pay a record of the session's own craft (and
 * what must precede it) when the ordinary rules pay nothing. It holds `OWN_CREDIT_S` seconds of the sustained
 * budget and fills at `OWN_CREDIT_SHARE` of the sustained rate: a break-up's own records (a state form is a few
 * hundred bytes) leave at their ticks for seconds on a spent burst, a craft that grinds on is back on the
 * ordinary rules, and no other lane loses a byte to it. What a client may be sent over any long span is the
 * sustained rate and this share of it.
 */
const OWN_CREDIT_S = 4;
const OWN_CREDIT_SHARE = 0.25;
const NEAR_DELTA = 'islandDelta:';
const FAR_DELTA = 'islandDeltaFar:';

/**
 * WHAT OF A DOWNSTREAM BUDGET IS THE ACCOUNT'S and outlives a socket (the brief's lead note 2): the bucket, the
 * burst intervals of the window and the draws on the structure reserve. A gateway keeps one per account for at
 * least the burst's window and hands it to every session of the account with the auth or resume answer
 * (`DownstreamBudget.adopt`), so a client that reconnects, resumes or is taken over goes on where the account
 * stood: a reconnect gets no second bucket, no second burst and no second structure reserve. The queues, the
 * delta schedules and the floor credits (shares of the same bucket, never extra bytes) are the socket's.
 * Times are the gateway's clock, ms: one clock for every session of the account.
 */
export class BudgetAccount {
  /** Bytes in the bucket (negative: in debt); null until a budget first uses the account. */
  tokens: number | null = null;
  /** When the bucket was last refilled, ms; null before the first `take`. */
  last: number | null = null;
  /** Burst intervals [start, end] in the window, ms. */
  bursts: [number, number][] = [];
  bursting = false;
  /** What was drawn of the structure reserve: [time, bytes]. */
  structureDraws: [number, number][] = [];
  /** The own craft's allowance, bytes (`DownstreamBudget.forceOwn`); null until a budget first uses the account. */
  ownCredit: number | null = null;
}

export class DownstreamBudget {
  readonly bytesPerSecond: number;
  readonly burstBytesPerSecond: number;
  /** The ordinary burst allowance, s in any window: what the structure reserve leaves of `burstSeconds`. */
  private readonly burstSecondsMax: number;
  private readonly burstWindowMs: number;
  /** The structure reserve, bytes in any window. */
  private readonly structureReserve: number;
  /** The account's part: this budget's own until `adopt` hands it the account's. */
  private acct = new BudgetAccount();
  private readonly enterFree: number;
  private readonly floorShare: number;
  private readonly outcomeShare: number;
  private readonly rateTarget: number;
  private readonly rateFloor: number;
  private readonly farFloor: number;
  /** One second of the sustained rate: the bucket's size, and the debt limit of the levels that may borrow. */
  private readonly bucket: number;
  /** Floor credit of class 3 and of the outcomes, bytes. */
  private censusCredit: number;
  private outcomeCredit: number;
  /** The lanes: control, operations (with pinned outcomes), the island's own records, near deltas, far deltas, the near-tier messages, class 3, outcomes (one turn per member). */
  private readonly control: Waiting[] = [];
  private readonly ops: Waiting[] = [];
  private readonly island: Waiting[] = [];
  private readonly near: Waiting[] = [];
  private readonly far: Waiting[] = [];
  private readonly tier: Waiting[] = [];
  private readonly census: Waiting[] = [];
  private readonly outcomes: Waiting[] = [];
  private readonly lanes: readonly Waiting[][] = [this.control, this.ops, this.island, this.near, this.far, this.tier, this.census, this.outcomes];
  /** The schedule of every rate-bound key (deltas, the near-tier messages): the time its last release counts from, ms. */
  private readonly lastRelease = new Map<string, number>();
  /** The near delta streams that are running: the size and the time of the last delta released of each key. */
  private readonly nearStreams = new Map<string, { cost: number; at: number; contact: boolean }>();
  /** The round of the outcomes offered now, and when its first outcome was offered, ms. */
  private round = 0;
  private roundAt = -Infinity;
  /** Members whose state-form outcomes were let go (`takeLost`). */
  private readonly lost: string[] = [];
  /** The last time a near delta that was due had to wait for its bytes, ms. */
  private nearShortAt = -Infinity;
  /** Release times of the near deltas of the last second, ms. */
  private readonly nearTimes: number[] = [];
  readonly stats: BudgetStats;

  constructor(opts: BudgetOptions = {}) {
    const d = WIRE_LIMIT_DEFAULTS;
    this.bytesPerSecond = opts.bytesPerSecond ?? d.downstreamBytesPerSecond;
    this.burstBytesPerSecond = opts.burstBytesPerSecond ?? d.downstreamBurstBytesPerSecond;
    const burstSeconds = opts.burstSeconds ?? d.downstreamBurstSeconds;
    const structureShare = opts.burstStructureShare ?? d.downstreamBurstStructureShare;
    this.burstSecondsMax = burstSeconds * (1 - structureShare);
    this.structureReserve = burstSeconds * structureShare * Math.max(0, this.burstBytesPerSecond - this.bytesPerSecond);
    this.burstWindowMs = (opts.burstWindowSeconds ?? d.downstreamBurstWindow) * 1000;
    this.enterFree = opts.islandEnterFreeBytes ?? d.islandEnterFreeBytes;
    this.floorShare = opts.relevantFloorShare ?? d.relevantFloorShare;
    this.outcomeShare = opts.outcomeFloorShare ?? d.outcomeFloorShare;
    this.rateTarget = opts.deltaRateTarget ?? d.deltaRateTarget;
    this.rateFloor = opts.deltaRateFloor ?? d.deltaRateFloor;
    this.farFloor = opts.deltaFarRateFloor ?? d.deltaFarRateFloor;
    this.bucket = this.bytesPerSecond;
    this.acct.tokens = this.bucket;
    this.censusCredit = this.bucket * this.floorShare;
    this.outcomeCredit = this.bucket * this.outcomeShare;
    this.stats = { sentBytes: [0, 0, 0, 0], superseded: [0, 0, 0, 0], maxReliableWaitMs: 0, deltas: 0, deltaRateHz: 0, farDeltas: 0, outcomes: 0, pinned: 0, pinnedBytes: 0, structureReserveBytes: 0, burstSeconds: 0, framesDropped: 0, framesPinned: 0, nearDropped: 0, outcomesFromReserve: 0, outcomeReserveBytes: 0, posesWithheld: 0, stateOutcomes: 0, stateOutcomesLost: 0, outcomesDeadAtEnter: 0, ownAhead: 0, ownForced: 0, ownForcedBytes: 0};
  }

  // The account's part, read and written where it stands (this budget's own account until `adopt`).
  private get tokens(): number {
    return this.acct.tokens ?? this.bucket;
  }
  private set tokens(v: number) {
    this.acct.tokens = v;
  }
  private get last(): number | null {
    return this.acct.last;
  }
  private set last(v: number | null) {
    this.acct.last = v;
  }
  private get bursts(): [number, number][] {
    return this.acct.bursts;
  }
  private set bursts(v: [number, number][]) {
    this.acct.bursts = v;
  }
  private get bursting(): boolean {
    return this.acct.bursting;
  }
  private set bursting(v: boolean) {
    this.acct.bursting = v;
  }
  private get structureDraws(): [number, number][] {
    return this.acct.structureDraws;
  }
  private set structureDraws(v: [number, number][]) {
    this.acct.structureDraws = v;
  }

  /**
   * Go on with the ACCOUNT's bucket (`BudgetAccount`): from here on this budget spends and refills what every
   * session of the account shares. An account never used takes this budget's state as it stands; one that
   * was used is first brought to `nowMs` at the SUSTAINED rate (the time nobody was connected refills the
   * bucket and is no burst), and what this socket has spent so far (its handshake) is charged to it.
   */
  adopt(account: BudgetAccount, nowMs: number): void {
    const own = this.acct;
    if (account === own) return;
    if (account.tokens === null) {
      account.tokens = own.tokens;
      account.last = own.last;
      account.bursts = own.bursts;
      account.bursting = own.bursting;
      account.structureDraws = own.structureDraws;
      account.ownCredit = own.ownCredit;
    } else {
      if (account.last !== null && nowMs > account.last) account.tokens = Math.min(this.bucket, account.tokens + ((nowMs - account.last) / 1000) * this.bytesPerSecond);
      account.last = account.last === null ? own.last : Math.max(account.last, nowMs);
      account.bursting = false;
      account.tokens -= this.bucket - (own.tokens ?? this.bucket);
    }
    this.acct = account;
  }

  /** The lane of a record that is no operation. */
  private laneOf(cls: BudgetClass, key: string | null): Waiting[] {
    if (cls === 0) return this.control;
    if (cls === 2) return this.tier;
    if (cls === 3) return this.census;
    if (key !== null && key.startsWith(FAR_DELTA)) return this.far;
    if (key !== null && key.startsWith(NEAR_DELTA)) return this.near;
    return this.island;
  }

  /**
   * Offer a record in a class. `key` non-null makes it replace a waiting record with that key, in place.
   * `info.op` says an island operation (class 1): an outcome replaces the waiting outcome of its member in
   * place; any other operation pins the waiting outcomes of the members it names before itself.
   */
  offer(record: Uint8Array, cls: BudgetClass, key: string | null, nowMs: number, info: OfferInfo = {}): void {
    for (const gone of info.obsoletes ?? []) {
      for (const q of [this.near, this.far]) {
        for (let i = q.length - 1; i >= 0; i--) {
          if (q[i]!.key === gone) {
            q.splice(i, 1);
            this.stats.superseded[cls]++;
          }
        }
      }
    }
    const w: Waiting = { record, key, cls, since: nowMs, cost: info.islandEnter ? Math.max(0, record.length - this.enterFree) : record.length, contact: info.contact ?? false, outcome: false, frameOf: info.frame && info.island !== undefined ? info.island : null, reserve: false, rank: info.rank ?? 0, round: 0, state: false, member: null, opIsland: info.op ? info.island ?? null : null, opTick: info.op ? info.tick ?? null : null, own: cls === 1 && info.op !== null && info.op !== undefined && info.own === true, names: null };
    // AN ISLAND SENT WHOLE AT A TICK MAKES ITS OLDER OUTCOMES DEAD WEIGHT (the lead's word of 2026-12-03, from the
    // client's line: nine islands were sent again in a run, and each whole member that still waited from before
    // was paid for nothing and arrived after the island it no longer belonged to): the outcomes of that island
    // that wait for their turn and are stamped before the enter's tick are dropped here. Those in the operations'
    // lane (pinned ones, state forms) leave BEFORE the enter, in order, and stay.
    if (info.islandEnter && info.island !== undefined && info.island !== null && info.tick !== undefined) {
      for (let i = this.outcomes.length - 1; i >= 0; i--) {
        const o = this.outcomes[i]!;
        if (o.opIsland === info.island && o.opTick !== null && o.opTick < info.tick) {
          this.outcomes.splice(i, 1);
          this.stats.superseded[1]++;
          this.stats.outcomesDeadAtEnter++;
        }
      }
    }
    if (cls === 1 && info.controlFrame) {
      // A control frame: nothing replaces it, and it keeps its place among the operations (the slot it names
      // is read in the member list they leave).
      w.key = null;
      this.ops.push(w);
      return;
    }
    if (cls === 1 && info.op) {
      if (info.op.outcomeOf !== null && info.stateOutcome) this.offerStateOutcome(w, info.op.outcomeOf, nowMs);
      else this.offerOperation(w, info.op, info.island ?? null);
      return;
    }
    const q = this.laneOf(cls, key);
    if (info.nearOrigin) {
      // THE ORDER OF THE NEAR TIER (request server-persistence-4, item 2): a `near` sample is an offset from its
      // island's reference orbit, and says no more of the orbit than the island's number. A sample that still
      // waits was made against the orbit this record replaces: it is dropped (a latest-wins record: the next of
      // its band is a period away). What is offered from here on is queued BEHIND the origin (nothing is left
      // for it to replace in place) and the lane releases nothing past a keyless record that cannot be paid: a
      // sample never arrives before the origin it was made against, nor an older one after it.
      for (let i = q.length - 1; i >= 0; i--) {
        if (q[i]!.key === null) continue;
        q.splice(i, 1);
        this.stats.superseded[cls]++;
        this.stats.nearDropped++;
      }
    }
    if (key !== null) {
      const i = q.findIndex((x) => x.key === key);
      if (i >= 0) {
        // In place: a newer key or sample takes the older one's turn (never moves behind what followed it).
        w.since = q[i]!.since;
        q[i] = w;
        this.stats.superseded[cls]++;
        return;
      }
    }
    q.push(w);
  }

  /**
   * THE ORDER OF THE STREAM (protocol 7). An operation that is no outcome changes what a slot means, so a frame
   * of its island that was made before it must not arrive after it: the deltas of the island that still wait
   * are dropped (latest-wins records: the next is a control tick away), and what waits of the island's own
   * records (an enter, a key, a slow message) goes into the operations' lane ahead of it, in its order, and is
   * nobody's to replace any more. The other direction holds by the levels: nothing offered after an operation
   * is released while the operation waits.
   */
  private framesBefore(island: number): void {
    for (const q of [this.near, this.far]) {
      for (let i = q.length - 1; i >= 0; i--) {
        if (q[i]!.frameOf === island) {
          q.splice(i, 1);
          this.stats.superseded[1]++;
          this.stats.framesDropped++;
        }
      }
    }
    for (let i = 0; i < this.island.length; ) {
      const f = this.island[i]!;
      if (f.frameOf !== island) {
        i++;
        continue;
      }
      this.island.splice(i, 1);
      f.key = null;
      this.ops.push(f);
      this.stats.framesPinned++;
    }
  }

  /**
   * A STATE-FORM OUTCOME (contact-docking's compact contact outcome, request server-persistence-9: an `outcome`
   * whose member blob is the island codec's state form, a few hundred bytes, A DIFFERENCE AGAINST WHAT THE REPLICA
   * HOLDS). The rule that differs from a whole member's: IT MUST NOT BE DROPPED, and a member's must arrive in
   * their order. So it is a reliable record of the operations' lane, paid as an operation is (the bucket, the
   * burst, the structure reserve, on credit): nothing replaces it, it replaces nothing, and no frame offered
   * after it leaves before it, which is "no pose ahead of an outcome" by construction for this form. Among the
   * state outcomes of its round at the lane's tail it takes its place BY RANK (the session's own craft first,
   * then by distance, debris last), never ahead of an earlier one of its own member or of any other record.
   *
   * THE ONE WAY OUT: when the state outcomes that wait already hold more than `STATE_BACKLOG_S` seconds of the
   * budget (a wreck that journals faster than the link carries), this member's waiting state outcomes and the
   * new one are let go and the member is named in `takeLost`: the host tells the island (`replicaLost`), whose
   * next outcome of the member is WHOLE, which the latest-wins rule can carry at any rate.
   */
  private offerStateOutcome(w: Waiting, member: string, nowMs: number): void {
    w.key = null;
    w.outcome = true;
    w.state = true;
    w.member = member;
    w.reserve = true;
    let backlog = 0;
    for (const o of this.ops) if (o.state) backlog += o.cost;
    if (backlog + w.cost > STATE_BACKLOG_S * this.bytesPerSecond) {
      for (let i = this.ops.length - 1; i >= 0; i--) {
        if (this.ops[i]!.state && this.ops[i]!.member === member) {
          this.ops.splice(i, 1);
          this.stats.stateOutcomesLost++;
        }
      }
      this.stats.stateOutcomesLost++;
      if (!this.lost.includes(member)) this.lost.push(member);
      return;
    }
    // (A WHOLE outcome of the member that still waits for its turn is what this difference is against: it goes
    // first, in the operations' lane, and is nobody's to replace any more.)
    const whole = this.outcomes.findIndex((x) => x.key === member);
    if (whole >= 0) {
      const o = this.outcomes.splice(whole, 1)[0]!;
      o.key = null;
      this.ops.splice(o.own ? this.aheadOfOthers(this.ops.length, null) : this.ops.length, 0, o);
      this.stats.pinned++;
    }
    if (nowMs - this.roundAt > OUTCOME_ROUND_MS) {
      this.round++;
      this.roundAt = nowMs;
    }
    w.round = this.round;
    this.stats.stateOutcomes++;
    let at = this.ops.length;
    while (at > 0) {
      const o = this.ops[at - 1]!;
      if (!o.state || o.round !== w.round || o.member === member || o.rank <= w.rank) break;
      at--;
    }
    // THE OWN CRAFT's goes ahead of every other member's outcome that waits in the lane, whatever its round.
    if (w.own) at = this.aheadOfOthers(at, null);
    this.ops.splice(at, 0, w);
  }

  /**
   * THE PLACE OF A RECORD OF THE SESSION'S OWN CRAFT IN THE OPERATIONS' LANE, at or before `at`: ahead of the
   * outcomes of other members that wait there, and behind the last record that is no outcome (an operation, a
   * frame, a control frame: the order of the stream is theirs), that is the own craft's, or that is an outcome of
   * a member the record names (`names`: an operation applies to the state those outcomes establish). An outcome
   * may arrive after an operation of a higher `seq` that names other vessels (the wire contract, `IslandOpMessage.
   * seq`), so nothing here changes what a receiver may be sent.
   */
  private aheadOfOthers(at: number, names: readonly string[] | null): number {
    const from = at;
    while (at > 0) {
      const o = this.ops[at - 1]!;
      if (!o.outcome || o.own || (o.member !== null && names !== null && names.includes(o.member))) break;
      at--;
    }
    if (at < from) this.stats.ownAhead++;
    return at;
  }

  /**
   * THE OWN CRAFT'S WHOLE OUTCOME WHILE THE OPERATIONS' LANE WAITS FOR ITS BYTES. A whole member is latest-wins and
   * large (a stack of 42 parts is more than a second of budget): it keeps the outcomes' own bytes and no others
   * (their half of the structure reserve, then their floor credit: a whole member every control tick must not
   * take the near members' floor, lead decision 1 (b) of 2026-12-01), but it is NOT HELD BEHIND OTHER MEMBERS'
   * OUTCOMES that wait in the lane: when the lane holds nothing but those, it is paid here, where the levels below
   * the lane are not reached. It does not pass an operation, a frame or a record of the own craft in the lane.
   */
  private payOwnWhole(nowMs: number, out: Released[]): void {
    const o = this.outcomes[0];
    if (!o || !o.own || this.ops.some((x) => !x.outcome || x.own)) return;
    if (o.cost <= this.structureLeft(nowMs) - this.structureReserve / 2) {
      this.stats.outcomesFromReserve++;
      this.stats.outcomeReserveBytes += o.cost;
      this.release(o, nowMs, out, true);
    } else if (this.outcomeCredit >= o.cost && this.floorPays(o)) {
      this.outcomeCredit -= o.cost;
      this.release(o, nowMs, out);
    } else return;
    this.outcomes.shift();
    this.stats.ownAhead++;
  }

  /**
   * THE OWN CRAFT IS NOT HELD FOR THE BUCKET. The head of the operations' lane cannot be paid by the ordinary rules
   * and a record of the session's own craft waits in the lane: that record leaves now, with what must precede it
   * and nothing else: every record before it that is no outcome (operations in their order; before a frame or a
   * control frame everything, because it is read in the member list those records leave), and the outcomes of the
   * members those name. The other members' outcomes stay where they are. Paid from the structure reserve while it
   * holds the bytes, else from THE OWN CRAFT'S ALLOWANCE (`OWN_CREDIT_S`, `OWN_CREDIT_SHARE`: bytes beside the
   * bucket, so no other lane is starved by it). When the allowance is spent the own craft waits like everybody (a
   * wreck that grinds for seconds on a spent burst), and its state forms meet the backlog rule
   * (`offerStateOutcome`). False: nothing left.
   */
  private forceOwn(nowMs: number, out: Released[]): boolean {
    const k = this.ops.findIndex((o) => o.own);
    if (k < 0) return false;
    const needed: number[] = [k];
    const named = new Set<string>();
    const note = (o: Waiting): void => {
      if (o.member !== null) named.add(o.member);
      for (const n of o.names ?? []) named.add(n);
    };
    note(this.ops[k]!);
    let all = false;
    for (let i = k - 1; i >= 0; i--) {
      const o = this.ops[i]!;
      if (!all && o.outcome && !(o.member !== null && named.has(o.member))) continue;
      needed.push(i);
      if (!o.outcome && !o.reserve) all = true;
      note(o);
    }
    needed.reverse();
    let reserve = this.structureLeft(nowMs);
    let credit = 0;
    const fromReserve: boolean[] = [];
    for (const i of needed) {
      const o = this.ops[i]!;
      const pays = o.reserve && o.cost <= reserve;
      if (pays) reserve -= o.cost;
      else credit += o.cost;
      fromReserve.push(pays);
    }
    const allowance = this.acct.ownCredit ?? OWN_CREDIT_S * this.bytesPerSecond;
    if (credit > allowance) return false;
    this.acct.ownCredit = allowance - credit;
    needed.forEach((i, n) => {
      const o = this.ops[i]!;
      this.release(o, nowMs, out, fromReserve[n]);
      // (From the own craft's allowance, not from the bucket: `release` took it from the bucket.)
      if (!fromReserve[n]) this.tokens += o.cost;
      this.stats.ownForced++;
      this.stats.ownForcedBytes += o.cost;
    });
    for (let n = needed.length - 1; n >= 0; n--) this.ops.splice(needed[n]!, 1);
    return true;
  }

  /** The members whose state-form outcomes were let go since the last call (`offerStateOutcome`): the host tells the island that it no longer knows what a replica holds of each. */
  takeLost(): string[] {
    return this.lost.splice(0);
  }

  private offerOperation(w: Waiting, role: OperationRole, island: number | null): void {
    w.reserve = true;
    if (role.outcomeOf !== null) {
      w.key = role.outcomeOf;
      w.outcome = true;
      w.member = role.outcomeOf;
      const i = this.outcomes.findIndex((x) => x.key === role.outcomeOf);
      if (i >= 0) {
        // The newest blob in the waiting one's place: its age stays (a member that keeps breaking is not sent
        // to the back by its own newer outcomes), and its turn is its rank as it is stated now.
        w.since = this.outcomes[i]!.since;
        w.round = this.outcomes[i]!.round;
        this.stats.superseded[1]++;
        if (this.outcomes[i]!.rank === w.rank) {
          this.outcomes[i] = w;
          return;
        }
        this.outcomes.splice(i, 1);
      } else {
        // A ROUND is what is offered within `OUTCOME_ROUND_MS` of its first outcome (a break-up reports its
        // outcomes at one or two ticks). Within a round the turn is the rank; an earlier round goes first, so a
        // member that keeps breaking (the pilot's own craft, whose rank is the first) has one turn a round and
        // every other member has its own (lead decision 1 (b) of 2026-12-01 stands).
        if (w.since - this.roundAt > OUTCOME_ROUND_MS) {
          this.round++;
          this.roundAt = w.since;
        }
        w.round = this.round;
      }
      // BY TIER, THEN BY ROUND, THEN BY RANK, never by arrival: before the first that waits in a higher tier, or
      // in the same tier and a later round, or in the same round with a higher rank, or with the same rank and a
      // later age. (The pilot's own craft is a tier of its own: first whenever it is offered.)
      let at = this.outcomes.length;
      for (let k = 0; k < this.outcomes.length; k++) {
        const o = this.outcomes[k]!;
        const to = Math.floor(o.rank / OUTCOME_TIER);
        const tw = Math.floor(w.rank / OUTCOME_TIER);
        if (to > tw || (to === tw && (o.round > w.round || (o.round === w.round && (o.rank > w.rank || (o.rank === w.rank && o.since > w.since)))))) {
          at = k;
          break;
        }
      }
      this.outcomes.splice(at, 0, w);
      return;
    }
    if (island !== null) this.framesBefore(island);
    // The operation applies to the state a waiting outcome of a member it names establishes: that outcome goes
    // first, in order with the operations, and is no longer anybody's to replace.
    for (let i = 0; i < this.outcomes.length; ) {
      const o = this.outcomes[i]!;
      if (o.key !== null && role.names.includes(o.key)) {
        this.outcomes.splice(i, 1);
        o.key = null;
        this.ops.push(o);
        this.stats.pinned++;
      } else i++;
    }
    w.key = null;
    w.names = role.names;
    // (THE OWN CRAFT's operation: ahead of the other members' outcomes that wait in the lane and that it does not name.)
    this.ops.splice(w.own ? this.aheadOfOthers(this.ops.length, role.names) : this.ops.length, 0, w);
  }

  /**
   * Whether an `outcome` of `member` (`OperationRole.outcomeOf`: island and vessel) waits for its turn: it is
   * UNSENT, and a pose of the member made after it must not leave before it. False once it was released, and for
   * one an operation pinned (it leaves in the operations' lane, ahead of everything offered after it).
   */
  outcomeWaits(member: string): boolean {
    for (const o of this.outcomes) if (o.key === member) return true;
    return false;
  }

  /** How many outcomes wait for their turn. */
  get outcomesWaiting(): number {
    return this.outcomes.length;
  }

  /** NEAR deltas released in the last second, Hz: what the budget leaves them, between the floor and the target. */
  deltaRate(nowMs: number): number {
    while (this.nearTimes.length > 0 && this.nearTimes[0]! <= nowMs - 1000) this.nearTimes.shift();
    this.stats.deltaRateHz = this.nearTimes.length;
    return this.stats.deltaRateHz;
  }

  /** Bytes waiting per class, and in all. */
  waitingBytes(cls?: BudgetClass): number {
    let n = 0;
    for (const q of this.lanes) for (const w of q) if (cls === undefined || w.cls === cls) n += w.record.length;
    return n;
  }

  get waitingCount(): number {
    return this.lanes.reduce((n, q) => n + q.length, 0);
  }

  /**
   * Age of the oldest waiting record that nothing replaces, ms (0 when none waits): what the driver holds
   * against the rules' `sendQueueAge`. A record with a supersede key and an outcome that a later one of its
   * member may replace are not counted: each is ONE record however long its stream waits (the near-tier
   * message behind a breaking island, the turn of a member that keeps breaking), so its age is no sign of a
   * queue that grows; what such records hold is bounded by the byte cap.
   */
  oldestWaitMs(nowMs: number): number {
    let oldest = nowMs;
    for (const q of this.lanes) for (const w of q) if (w.key === null) oldest = Math.min(oldest, w.since);
    return nowMs - oldest;
  }

  /** Age of the oldest waiting record that a newer one would replace, ms (0 when none waits): how stale the latest-wins streams are. */
  oldestLatestWaitMs(nowMs: number): number {
    let oldest = nowMs;
    for (const q of this.lanes) for (const w of q) if (w.key !== null) oldest = Math.min(oldest, w.since);
    return nowMs - oldest;
  }

  /** Burst seconds left in the window. */
  burstLeft(nowMs: number): number {
    const from = nowMs - this.burstWindowMs;
    this.bursts = this.bursts.filter(([, e]) => e > from);
    let used = 0;
    for (const [s, e] of this.bursts) used += (Math.min(e, nowMs) - Math.max(s, from)) / 1000;
    return this.burstSecondsMax - used;
  }

  /** Bytes of the structure reserve left in the window. */
  structureLeft(nowMs: number): number {
    const from = nowMs - this.burstWindowMs;
    this.structureDraws = this.structureDraws.filter(([at]) => at > from);
    let drawn = 0;
    for (const [, bytes] of this.structureDraws) drawn += bytes;
    return this.structureReserve - drawn;
  }

  /** Everything waiting, at once (the socket is about to close: its last words go out), operations before the outcomes after them. */
  takeAll(): Released[] {
    const out: Released[] = [];
    for (const q of this.lanes) {
      for (const w of q) out.push({ record: w.record, key: w.outcome ? null : w.key });
      q.length = 0;
    }
    return out;
  }

  /** Whether a record of a level that may borrow can go: the bucket ends no deeper than one second in debt (a record of more than two seconds of budget waits for a full bucket). */
  private mayBorrow(w: Waiting): boolean {
    return w.cost <= 2 * this.bucket ? this.tokens - w.cost >= -this.bucket : this.tokens >= this.bucket;
  }

  /**
   * Whether a record of a FLOOR under the near deltas (levels 4 to 6) can go: the bucket ends no deeper than
   * half a second in debt, so a floor is paid when it is due and not when the levels above have left the bucket
   * some bytes, and the deeper half of the debt stays with the levels above (a record of more than a second and
   * a half of budget waits for a full bucket).
   */
  private floorPays(w: Waiting): boolean {
    return w.cost <= 1.5 * this.bucket ? this.tokens - w.cost >= -this.bucket / 2 : this.tokens >= this.bucket;
  }

  /**
   * What the levels under the near deltas may spend of what is left. NOTHING while the near members are short
   * of their target rate (within the last second a near delta that was due had to wait for its bytes): then
   * everything under them stays at its floor. Otherwise the bytes that still leave the next near delta of
   * every running stream payable when it comes due.
   */
  private spareOfNear(nowMs: number): number {
    if (nowMs - this.nearShortAt < 1000) return -Infinity;
    const rate = this.bursting ? this.burstBytesPerSecond : this.bytesPerSecond;
    let reserved = 0;
    for (const [key, stream] of this.nearStreams) {
      if (nowMs - stream.at >= 1000) {
        this.nearStreams.delete(key);
        continue;
      }
      // The delta that waits, or the like of the one that has just left and whose next is not offered yet.
      const waiting = this.near.find((w) => w.key === key);
      const target = stream.contact && this.burstLeft(nowMs) > 0 ? CONTACT_RATE_HZ : this.rateTarget;
      const wait = Math.max(0, this.dueAt(key, target) - nowMs) / 1000;
      reserved += Math.max(0, (waiting ? waiting.cost : stream.cost) - wait * rate);
    }
    for (const w of this.near) if (w.key === null || !this.nearStreams.has(w.key)) reserved += w.cost;
    return this.tokens - reserved;
  }

  /**
   * What the outcome whose turn it is has of its floor credit beyond what it may borrow: these bytes stay in
   * the bucket while the credit adds up, so the outcome is paid when its credit is whole and not some seconds
   * later, when the bytes have been gathered as well (a 42-part stack is more than a second of budget).
   */
  private reservedForOutcome(): number {
    const head = this.outcomes[0];
    return head ? Math.min(this.bucket, Math.max(0, Math.min(this.outcomeCredit, head.cost) - this.bucket / 2)) : 0;
  }

  /** Whether `spare` bytes cover a record (a record larger than the bucket waits for a full one). */
  private affords(w: Waiting, spare: number): boolean {
    return w.cost <= spare || (w.cost > this.bucket && spare >= this.bucket);
  }

  /** When a rate-bound key is due at `hz`, ms. */
  private dueAt(key: string | null, hz: number): number {
    return key === null ? -Infinity : (this.lastRelease.get(key) ?? -Infinity) + 1000 / hz;
  }

  private targetOf(w: Waiting, nowMs: number): number {
    return w.contact && this.burstLeft(nowMs) > 0 ? CONTACT_RATE_HZ : this.rateTarget;
  }

  /** Records to send now, in order. */
  take(nowMs: number): Released[] {
    if (this.last !== null && nowMs > this.last) {
      const dt = (nowMs - this.last) / 1000;
      // While records of the island or of the near-tier message wait and the allowance lasts, refill at the burst rate.
      const pressed = this.ops.length + this.island.length + this.near.length + this.far.length + this.tier.length + this.outcomes.length > 0 && this.tokens < this.bucket;
      const burst = pressed && this.burstLeft(nowMs) > 0;
      if (burst) {
        const lastB = this.bursts[this.bursts.length - 1];
        if (this.bursting && lastB && lastB[1] === this.last) lastB[1] = nowMs;
        else this.bursts.push([this.last, nowMs]);
        this.stats.burstSeconds += dt;
      }
      this.bursting = burst;
      this.tokens = Math.min(this.bucket, this.tokens + dt * (burst ? this.burstBytesPerSecond : this.bytesPerSecond));
      if (this.acct.ownCredit !== null) this.acct.ownCredit = Math.min(OWN_CREDIT_S * this.bytesPerSecond, this.acct.ownCredit + dt * this.bytesPerSecond * OWN_CREDIT_SHARE);
      // The floors are shares of the SUSTAINED rate, taken from the same bucket, never extra bytes. An outcome
      // larger than the bucket gathers its own size.
      this.censusCredit = Math.min(this.bucket, this.censusCredit + dt * this.bytesPerSecond * this.floorShare);
      const head = this.outcomes[0];
      this.outcomeCredit = Math.min(Math.max(this.bucket, head ? head.cost : 0), this.outcomeCredit + dt * this.bytesPerSecond * this.outcomeShare);
    }
    this.last = nowMs;
    const out: Released[] = [];

    // 0: control, into a debt of at most one second of budget.
    while (this.control.length > 0 && this.tokens > -this.bucket) this.release(this.control.shift()!, nowMs, out);
    if (this.control.length > 0) return out;
    // 1: operations in order, each pinned outcome before the operation that names its member: from the bucket
    // while it holds the bytes (or the ordinary burst is there to repay a debt), else from the structure reserve,
    // else on credit; and when none of that pays the head, the own craft's record that waits in the lane (`forceOwn`).
    while (this.ops.length > 0) {
      const w = this.ops[0]!;
      if (w.cost <= this.tokens || (this.burstLeft(nowMs) > 0 && this.mayBorrow(w))) this.release(w, nowMs, out);
      else if (w.reserve && w.cost <= this.structureLeft(nowMs)) this.release(w, nowMs, out, true);
      else if (this.mayBorrow(w)) this.release(w, nowMs, out);
      else if (this.forceOwn(nowMs, out)) continue;
      else break;
      this.ops.shift();
    }
    if (this.ops.length > 0) {
      // (The lane waits for its bytes; the own craft's WHOLE outcome does not wait behind other members' outcomes.)
      this.payOwnWhole(nowMs, out);
      return out;
    }
    // 1b: THE OUTCOMES THAT WAIT, BY RANK, FROM THE STRUCTURE RESERVE while it holds the bytes of the one whose turn
    // it is (a break-up's first second: the reserve covers contact outcomes as it covers structural operations).
    // Not a byte of the bucket: the levels below have what they had.
    // DOWN TO HALF OF THE RESERVE and no further: the other half stays the operations' and the pinned outcomes'
    // (a wreck that keeps journalling cannot use up what the next split or dock needs).
    while (this.outcomes.length > 0 && this.outcomes[0]!.cost <= this.structureLeft(nowMs) - this.structureReserve / 2) {
      const w = this.outcomes.shift()!;
      this.stats.outcomesFromReserve++;
      this.stats.outcomeReserveBytes += w.cost;
      this.release(w, nowMs, out, true);
    }
    // 2: the island's own records, in order.
    while (this.island.length > 0 && this.mayBorrow(this.island[0]!)) this.release(this.island.shift()!, nowMs, out);
    if (this.island.length > 0) return out;
    // 3: the near deltas that are due at the floor rate.
    if (!this.takeDue(this.near, () => this.rateFloor, (w) => this.mayBorrow(w), nowMs, out)) return out;
    // 4: class 3 while its floor credit covers its head record (the bytes are kept for it until it fits).
    while (this.census.length > 0) {
      const w = this.census[0]!;
      const credit = Math.min(w.cost, this.bucket);
      if (this.censusCredit < credit) break;
      if (!this.floorPays(w)) return out;
      this.censusCredit -= credit;
      this.release(this.census.shift()!, nowMs, out);
    }
    // 5: the far deltas and the near-tier messages that are due at the far floor.
    if (!this.takeDue(this.far, () => this.farFloor, (w) => this.floorPays(w), nowMs, out)) return out;
    if (!this.takeDue(this.tier, () => this.farFloor, (w) => this.floorPays(w), nowMs, out)) return out;
    // 6: outcomes while their floor credit covers the member whose turn it is.
    while (this.outcomes.length > 0) {
      const w = this.outcomes[0]!;
      if (this.outcomeCredit < w.cost) break;
      if (!this.floorPays(w)) return out;
      this.outcomeCredit -= w.cost;
      this.release(this.outcomes.shift()!, nowMs, out);
    }
    // 7: what is left: near deltas up to the target, class 3, far deltas up to the target, the near-tier messages, outcomes.
    if (!this.takeDue(this.near, (w) => this.targetOf(w, nowMs), (w) => this.affords(w, this.tokens - this.reservedForOutcome()), nowMs, out)) return out;
    // Under the near deltas: only what leaves the next of them payable as well.
    const spend = (q: Waiting[], due: (w: Waiting) => boolean): boolean => {
      for (let i = 0; i < q.length; ) {
        const w = q[i]!;
        if (!due(w)) {
          i++;
          continue;
        }
        if (!this.affords(w, this.spareOfNear(nowMs) - (w.outcome ? 0 : this.reservedForOutcome()))) return false;
        q.splice(i, 1);
        if (w.key !== null && !w.outcome) {
          const at = this.dueAt(w.key, this.rateTarget);
          this.lastRelease.set(w.key, nowMs - at < 1000 / this.rateTarget ? at : nowMs);
        }
        this.release(w, nowMs, out);
      }
      return true;
    };
    if (!spend(this.census, () => true)) return out;
    if (!spend(this.far, (w) => this.dueAt(w.key, this.rateTarget) <= nowMs)) return out;
    if (!spend(this.tier, () => true)) return out;
    spend(this.outcomes, () => true);
    return out;
  }

  /**
   * Release the records of a rate-bound lane that are due at `hz` (a record without a key is always due) and
   * that `pays` says can go. False when one is due and cannot be paid: the levels below wait for it.
   */
  private takeDue(q: Waiting[], hz: (w: Waiting) => number, pays: (w: Waiting) => boolean, nowMs: number, out: Released[]): boolean {
    for (let i = 0; i < q.length; ) {
      const w = q[i]!;
      const rate = hz(w);
      const due = this.dueAt(w.key, rate);
      if (due > nowMs) {
        i++;
        continue;
      }
      if (!pays(w)) return false;
      q.splice(i, 1);
      // A near delta that waited a target period or more past the time it was due (and offered): the stream is short.
      if (q === this.near && nowMs - Math.max(due, w.since) >= 1000 / this.rateTarget) this.nearShortAt = nowMs;
      // The schedule counts from when the record was due (a release some send ticks later does not stretch the
      // period: a floor is a rate), unless it went a whole period late.
      if (w.key !== null) this.lastRelease.set(w.key, nowMs - due < 1000 / rate ? due : nowMs);
      this.release(w, nowMs, out);
    }
    return true;
  }

  private release(w: Waiting, nowMs: number, out: Released[], fromReserve = false): void {
    if (fromReserve) {
      this.structureDraws.push([nowMs, w.cost]);
      this.stats.structureReserveBytes += w.cost;
    } else this.tokens -= w.cost;
    this.stats.sentBytes[w.cls] += w.record.length;
    if (w.key === null) this.stats.maxReliableWaitMs = Math.max(this.stats.maxReliableWaitMs, nowMs - w.since);
    if (w.key !== null && w.key.startsWith(NEAR_DELTA)) {
      this.stats.deltas++;
      this.nearStreams.set(w.key, { cost: w.cost, at: nowMs, contact: w.contact });
      this.nearTimes.push(nowMs);
      this.deltaRate(nowMs);
    } else if (w.key !== null && w.key.startsWith(FAR_DELTA)) this.stats.farDeltas++;
    if (w.outcome) this.stats.outcomes++;
    if (w.outcome && w.key === null) this.stats.pinnedBytes += w.record.length;
    // An outcome that had its turn is an ordinary reliable record from here on: no key.
    out.push({ record: w.record, key: w.outcome ? null : w.key });
  }
}
