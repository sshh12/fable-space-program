/**
 * THE DIRECTORY SEAM (docs/handoff/universe-directory.md, "THE DIRECTORY SEAM"; the lead's decision of
 * 2026-12-03): ONE `Universe`, one rule engine, one writer, one batch sequence, and `UniverseHost` speaks to it
 * through a `DirectoryPort`.
 *
 *   IN PROCESS    the port IS the `Universe` (`Universe` satisfies the interface as it is): no cache, no
 *                 message, the same calls in the same order. `LocalSession`, the single-player game and every
 *                 suite that hands a host its `Universe` have exactly what they had.
 *   IN A WORKER   the port is a MIRROR kept by the directory's replies (./mirror.ts): the host reads the
 *                 mirror's own records and its calls cross as encoded messages.
 *
 * THE SURFACE IS CLOSED: `DIRECTORY_PORT_MEMBERS` names every member, the interface is made of exactly those
 * (the two lists below and the assertion under them), `UniverseHost.u` is typed against it, and
 * tests/universe/port.test.ts fails when ./host.ts reaches a member of `Universe` that is not here, or when a
 * member here is reached by nothing (by the host; the four of `DIRECTORY_PORT_STREAM` by the island's stream).
 * A member is added by adding it here, and then the mirror has to carry it.
 *
 * What is NOT on the port, by decision: the directory's own-side forms of a holder's calls (`admit`, `release`,
 * `toPassive`, ...: a holder says them through `holder`, with its epoch); everything a session says (`connect`,
 * `attach`, `timeRequest`, `spawn`, ...: the directory's own callers); the documents `HostMessages` assembles of
 * the directory's records (census, ships, pads, roster, clocks, prompts: `directoryOf`, below).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { UniverseRules } from '@/core/contracts/net';
import type { Vec3 } from '@/core/math/vec3';
import type { BodySystem } from '@/sim/bodies/bodySystem';
import type { ClockRec, IslandRec, PilotRec, VesselRec } from './records';
import { Universe, type HeldUniverse, type HolderCalls } from './universe';

/**
 * A RECORD AS A HOST HAS IT (stage 2 of the seam): every member read-only, to any depth. A host changes no
 * record it read (over a mirror the change would stay in the mirror): what it has to say of one is a call of
 * the port, and the compiler names every statement that would write.
 */
export type Seen<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends ReadonlyMap<infer K, infer V>
    ? ReadonlyMap<K, Seen<V>>
    : T extends ReadonlySet<infer M>
      ? ReadonlySet<M>
      : T extends readonly (infer E)[]
        ? readonly Seen<E>[]
        : T extends object
          ? { readonly [K in keyof T]: Seen<T[K]> }
          : T;

/** The directory's records as a host reads them. */
export type PortIsland = Seen<IslandRec>;
export type PortVessel = Seen<VesselRec>;
export type PortClock = Seen<ClockRec>;
export type PortPilot = Seen<PilotRec>;

/**
 * THE CALLS (30): methods of `Universe` a host calls. All but the five that take or give a record have
 * `Universe`'s own signatures (`Pick<Universe, ...>` of this list, so a signature that changes there changes
 * here); those five are stated below with the record as a host has it (`DirectoryPortRecordCalls`).
 *
 *   the polls of a settle        `timersDue`, `run`, `drainEffects`, `sweepIfDue`
 *   the batch                    `write`, `flush`
 *   the executor                 `plan`
 *   one way, about a vessel      `addPassive`, `remove`, `fateBegan`, `atHorizon`, `reportReduced`,
 *                                `beginReservation`, `noteInput`, `effect`
 *   the shared range (9.4)       `padPoints`, `padCleared`, `rangeSafety`, `recoverResting`, `padWarm` (a pad's ground
 *                                is warm: the launch booked on it is seated, request universe-directory-45)
 *   answers from the records     `liveTick`, `tickOf`, `ownersOf`, `pilotsAboard`, `stateAt`, `localState`
 *   what a host says of a        `islandRec` (it marks the island for the next batch), `islandBody`,
 *   record it read               `nextInputSeq`, `rowSettled`, `clockHeldText`
 */
export const DIRECTORY_PORT_CALLS = [
  'addPassive',
  'atHorizon',
  'beginReservation',
  'clockHeldText',
  'drainEffects',
  'effect',
  'fateBegan',
  'flush',
  'islandBody',
  'islandRec',
  'liveTick',
  'localState',
  'nextInputSeq',
  'noteInput',
  'ownersOf',
  'padCleared',
  'padPoints',
  'padWarm',
  'pilotsAboard',
  'plan',
  'rangeSafety',
  'recoverResting',
  'remove',
  'reportReduced',
  'rowSettled',
  'run',
  'stateAt',
  'sweepIfDue',
  'tickOf',
  'timersDue',
  'write',
] as const;

/** The calls that take or give a record: stated with the record as a host has it. */
type RecordCall = 'islandRec' | 'localState' | 'ownersOf' | 'stateAt' | 'tickOf';

/** THE CALLS OF A HOLDER (all 19 of `HolderCalls`; `commit` since F16: the host says the first touch of a reserved copy, `UniverseHost.firstTouch`): each with the epoch at which the host holds the island. */
export const DIRECTORY_PORT_HOLDER_CALLS = ['absorb', 'acceptInput', 'admit', 'born', 'commit', 'completeMerge', 'decideMerge', 'docked', 'fallBehind', 'holdsAgain', 'release', 'report', 'reserve', 'restored', 'split', 'toPassive', 'toReduced', 'undocked', 'welded'] as const;

/**
 * THE TABLES AND FIELDS (20): what a host reads of the directory's records, the two it sets (`hostJournals`,
 * `hostWrites`), and THE FOUR THE ISLAND'S STREAM ASKS OF THE ONE WRITER AND OF ITS TIME (`DIRECTORY_PORT_STREAM`).
 */
export const DIRECTORY_PORT_FIELDS = ['clocks', 'decided', 'defs', 'durableSeq', 'effects', 'holder', 'hostJournals', 'hostWrites', 'islands', 'live', 'pilots', 'rules', 'shellSeq', 'shells', 'system', 'up', 'vessels', 'wall', 'wanderers', 'writeSeq'] as const;

/**
 * WHAT THE ISLAND'S STREAM READS WHERE THE HOST STANDS, AND THE HOST ITSELF DOES NOT (request
 * universe-directory-25, item 1; ./messages.ts): the number of the batch that holds, or will hold, what was
 * decided so far (an acknowledgement and a control tick's writes are kept with it), the last batch the store has
 * made durable (what is beyond it is provisional), and the directory's up-time and wall time (the margin of an
 * input; the date of a feed line). In process they are the `Universe`'s own; a mirror counts the batch from the
 * status of its replies and its own host, and reads the time off the source it was given.
 */
export const DIRECTORY_PORT_STREAM = ['durableSeq', 'up', 'wall', 'writeSeq'] as const;

/** Every member of the port, by name (the calls of a holder as `holder.<call>`). */
export const DIRECTORY_PORT_MEMBERS: readonly string[] = [...DIRECTORY_PORT_CALLS, ...DIRECTORY_PORT_FIELDS, ...DIRECTORY_PORT_HOLDER_CALLS.map((call) => `holder.${call}`)];

/** What a host reads and sets beside the calls: the records themselves in process, a mirror's own in a worker. */
interface DirectoryPortFields {
  /** The build's definitions and the bodies made of them: the same in every isolate of a build. */
  readonly defs: DefLibrary;
  readonly system: BodySystem;
  /** The rules in force (a document: `Universe.setRules` replaces it). */
  readonly rules: UniverseRules;
  /** The islands, the rows, the clocks and the sessions as the directory holds them. A host changes none of them: it says what it has to say through a call. */
  readonly islands: ReadonlyMap<string, PortIsland>;
  readonly vessels: ReadonlyMap<string, PortVessel>;
  readonly clocks: ReadonlyMap<string, PortClock>;
  readonly pilots: ReadonlyMap<string, PortPilot>;
  /** The live clock. */
  readonly live: PortClock;
  /** The passive index a neighbour scan walks (7.3): by body the rows on an orbit that is clear for ever, the rows that are not, and the count of entries to the shells. */
  readonly shells: ReadonlyMap<string, ReadonlySet<string>>;
  readonly wanderers: ReadonlySet<string>;
  readonly shellSeq: number;
  /** What the directory decided and has not handed out (a host asks only whether there is any). */
  readonly effects: { readonly length: number };
  /** Something waits for the next batch that is not what a stepped island's report moves (`UniverseCore.decided`). */
  readonly decided: boolean;
  /** The number of the batch that holds, or will hold, everything decided so far (`UniverseCore.writeSeq`), and the last batch the store has made durable. */
  readonly writeSeq: number;
  readonly durableSeq: number;
  /** The directory's up-time and wall time, ms (U19). */
  readonly up: number;
  readonly wall: number;
  /** Set by a host: it writes the islands' journals; and what it hands over at the head of every `flush`. */
  hostJournals: boolean;
  hostWrites: { write(): void; unwritten(): boolean; stateless?: boolean } | null;
  /** What a holder says of an island it holds, each call with its epoch (6.1). */
  readonly holder: Pick<HolderCalls, (typeof DIRECTORY_PORT_HOLDER_CALLS)[number]>;
}

/** The five calls that take or give a record (in process the record IS the directory's; a mirror's caller names its own by id). */
interface DirectoryPortRecordCalls {
  /** The island `id`, marked for the next batch (`UniverseCore.islandRec`: a host takes it so before it says something of it). */
  islandRec(id: string): PortIsland | undefined;
  /** Position and velocity of a row at `tick` in the root frame; null when it is not computed there. */
  stateAt(rec: PortVessel, tick: number): { r: Vec3; v: Vec3; bodyId: string } | null;
  /** State of a coasting row at `tick` in BCI of its body; null when it is not computed there. */
  localState(rec: PortVessel, tick: number): { bodyId: string; r: Vec3; v: Vec3 } | null;
  /** Owners of the owned craft of a row. */
  ownersOf(rec: PortVessel): string[];
  /** The tick the members of a clock are at for every interaction: its committed tick (U7). */
  tickOf(clock: PortClock): number;
}

/** THE PORT: exactly the members above. `Universe` is one as it is. */
export interface DirectoryPort extends Pick<Universe, Exclude<(typeof DIRECTORY_PORT_CALLS)[number], RecordCall>>, DirectoryPortRecordCalls, DirectoryPortFields {}

// (The lists and the interface are one surface: each of these lines fails to compile when they differ.)
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const FIELDS_ARE_THE_LIST: Same<keyof DirectoryPortFields, (typeof DIRECTORY_PORT_FIELDS)[number]> = true;
const RECORD_CALLS_ARE_STATED: Same<keyof DirectoryPortRecordCalls, RecordCall> = true;
const MEMBERS_ARE_THE_LISTS: Same<keyof DirectoryPort, (typeof DIRECTORY_PORT_CALLS)[number] | (typeof DIRECTORY_PORT_FIELDS)[number]> = true;
const UNIVERSE_IS_A_PORT: (u: Universe) => DirectoryPort = (u) => u;
void FIELDS_ARE_THE_LIST;
void RECORD_CALLS_ARE_STATED;
void MEMBERS_ARE_THE_LISTS;
void UNIVERSE_IS_A_PORT;

/**
 * THE DIRECTORY ITSELF, WHERE IT STANDS IN THIS ISOLATE (the port of the host IS the `Universe`): what the
 * in-process callers beside a host take it by (`HostMessages`' documents of the directory, ./sessionSupport.ts,
 * a suite). Null for a host over a mirror: the directory's records are on the main thread, and what is
 * assembled of them is assembled there.
 */
export function directoryOf(host: { readonly u: DirectoryPort }): HeldUniverse | null {
  return host.u instanceof Universe ? (host.u as HeldUniverse) : BESIDE.get(host.u) ?? null;
}

/** The directories that stand in this isolate beside a port that is not one (`directoryBeside`). */
const BESIDE = new WeakMap<DirectoryPort, HeldUniverse>();

/**
 * THE DIRECTORY STANDS IN THIS ISOLATE BESIDE A PORT THAT IS NOT IT (a mirror in the same isolate: the suites
 * that fly a host through messages, ./mirror.ts): the callers beside the host that need the directory itself
 * (`HostMessages`' documents, ./sessionSupport.ts) find it by `directoryOf`. The host does not: it has its port.
 */
export function directoryBeside(port: DirectoryPort, universe: Universe): void {
  BESIDE.set(port, universe as HeldUniverse);
}

/** `directoryOf` for a caller that cannot do without it (it throws over a mirror). */
export function localDirectory(host: { readonly u: DirectoryPort }): HeldUniverse {
  const u = directoryOf(host);
  if (!u) throw new Error('universe: the directory does not stand in this isolate (the host speaks to a mirror); its documents are assembled where it stands');
  return u;
}
