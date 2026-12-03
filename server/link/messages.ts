/**
 * THE ONE MESSAGE SCHEMA BETWEEN ROLES (docs/ARCHITECTURE.md 16.1): what the gateway and the directory's
 * writer say to a shard and what a shard says back, BATCHED: a role sends one batch per flush interval, a shard
 * one per pass, each batch one container (`../pack.ts`) on whatever carries it (`./port.ts`: a `MessagePort`
 * inside one process; the length-prefixed stream between services takes the same bytes).
 *
 * A client's messages and a session's messages travel INSIDE a batch as frames of the wire codec (src/net: the
 * session protocol exists once), encoded against the LINK's handle table (`LinkTables`): the gateway's session
 * encodes them again against its client's own table and budget.
 */
import type { ClockState, ResumedSeat, TimeOffer, UniverseRules } from '@/core/contracts/net';
import type { SeatResult } from '@/core/contracts/session';
import type { StoredUniverse } from '@/core/contracts/universe';
import type { SessionInput, StoreBatch } from '../db/store';

/** What a shard is told. `session` is the gateway's number of a socket's session: unique for the life of the gateway process. */
export type ToShard =
  /** The directory holds the lease and has read the store: the shard makes its universe from it (null: a new one). */
  /** `inputs`: the pilots' last durable input numbers the store held (`SessionInput`; absent: none). */
  | { t: 'start'; stored: StoredUniverse | null; buildChanged: boolean; inputs?: SessionInput[] }
  /** A socket passed the identity check (a new session, or a resume with `token`, which is the session's id in the universe). */
  | { t: 'open'; session: number; accountId: string; callsign: string; token: string; resume: boolean }
  /** Client messages of a session the gateway's session layer accepted, as one frame of the wire codec. */
  | { t: 'client'; session: number; frame: Uint8Array }
  /** The socket of a session is lost (declared, closed, refused): U16 applies to its pilot. `over`: another session of the account took it over. */
  | { t: 'lost'; session: number; over: boolean }
  /** The store's last durable batch moved. */
  | { t: 'durable'; seq: number }
  /** Freeze every clock at this tick boundary, write final checkpoints and a last batch, and say `frozen` (a drain; a Postgres restart). */
  | { t: 'freeze'; reason: 'drain' | 'recovering' }
  /** After a freeze of kind `recovering`: run again from where the clocks stood. */
  | { t: 'thaw' }
  /** An operator's question (answered by `answer` with the same `id`). */
  | { t: 'ask'; id: number; what: 'islands' | 'state' };

export interface IslandLine {
  islandId: string;
  clockId: string;
  tick: number;
  hash: string;
  members: string[];
  behind: boolean;
  held: boolean;
  /** The pilots seated in it, and whether each one's socket is there. */
  pilots: { accountId: string; connected: boolean }[];
}

export interface ShardMetrics {
  upMs: number;
  liveTick: number;
  islands: number;
  sessions: number;
  passes: number;
  /** Milliseconds of the passes since the last report: median, 99th percentile and maximum, and the share of the interval they took. */
  passP50: number;
  passP99: number;
  passMax: number;
  busy: number;
  idle: boolean;
  frozen: boolean;
  heapUsedBytes: number;
  heapTotalBytes: number;
  batches: number;
  restoredInexact: number;
  /**
   * The pilots' input samples the shard was handed, since it started: taken by an island (`applied`), refused by
   * the directory or the island (`refused`), of a session the shard no longer knows (`noSession`) or of a pilot
   * with no vessel (`noSeat`); and their acknowledgements: told, and waiting for their batch to be durable.
   */
  inputs: { applied: number; refused: number; noSession: number; noSeat: number; acksTold: number; acksWaiting: number };
  /** `resync` requests of the clients (protocol 7): carried out (the island is in the session's next frame), and dropped because the island or the epoch named was not the session's any more. */
  resyncs: { done: number; stale: number };
  /** The isolate's time in its passes SINCE IT STARTED, ms (two readings give any window's average exactly): all of it, the universe's stepping, what the sessions are handed; and the passes made. */
  totals: { busyMs: number; stepMs: number; tellMs: number; passes: number };
  /**
   * THE GROUND THE SHARD HOLDS (`../shard/ground.ts`): `awake` while every home body is held (false: the shard
   * RESTS, the idle state of 6.2), the sites whose pads are held, how often it woke and rested and how long the
   * last of each took, ms; and the terrain authority's own account where it gives one: the decoded tiles and
   * the collision memos charged to the cap, bytes, and per body its state and its bytes (the launch bodies'
   * pyramids alone while the shard rests).
   */
  ground: { awake: boolean; sites: string[]; wakes: number; rests: number; lastWakeMs: number; lastRestMs: number; lastSiteMs: number; sitesRefused: number; waiting: number };
  terrain: { tiles: number; bytes: number; charged: number; budget: number; memoBytes: number; bodies: Record<string, { state: string; bytes: number }> } | null;
}

/** What a shard says. */
export type FromShard =
  /** The universe stands (made new, or restored): what it runs on and how long the restore took. */
  | { t: 'ready'; restored: boolean; restoreMs: number; outageMs: number; rules: UniverseRules; defsHash: string; codec: { vessel: number; island: number }; liveClock: ClockState; upMs: number; islands: IslandLine[]; restoredInexact: string[] }
  /** The answer to `open`. */
  | { t: 'opened'; session: number; ok: true; liveClock: ClockState; upMs: number; seat: ResumedSeat }
  | { t: 'opened'; session: number; ok: false; text: string }
  /** Messages for a session, as one frame of the wire codec (a `handles` message of the link's table first when it grew). */
  | { t: 'server'; session: number; frame: Uint8Array }
  /** The session's pilot clock (stamped messages are measured on it), and the slot of its own vessel in its island's keys. */
  | { t: 'clock'; session: number; clock: ClockState }
  | { t: 'ownSlot'; session: number; slot: number | null }
  /** Input `seq` of the session (the client's own number) was applied at `tick` and is durable. */
  | { t: 'ack'; session: number; seq: number; tick: number }
  /** Input `seq` of the session (the client's own number) was NOT taken by the universe and never will be: the session tells its client at once (`inputDropped`, protocol 7). */
  | { t: 'drop'; session: number; seq: number }
  /** The answer to a spawn or an attach, and to a command, a time request or a detach (the session answers a repeated request from it). */
  | { t: 'seat'; session: number; reqId: number; result: SeatResult }
  | { t: 'cmd'; session: number; cmdId: number; ok: boolean; appliedTick: number | null; reason: string | null; alternative: TimeOffer | null }
  /** A batch of the directory's writes for the store; `inputs`: the pilots' last input numbers (the client's own) whose journal rows it holds, written in its transaction. */
  | { t: 'batch'; batch: StoreBatch; inputs?: SessionInput[] }
  /** The answer to `freeze`: every island stands at a tick boundary and is checkpointed; `seq` is the last batch (durable when the store says so). */
  | { t: 'frozen'; seq: number; freezeMs: number; liveTick: number; islands: IslandLine[] }
  | { t: 'metrics'; metrics: ShardMetrics }
  | { t: 'answer'; id: number; data: unknown }
  /** The shard cannot go on (an error of its pass): the process logs it and exits without draining. */
  | { t: 'fatal'; error: string };
