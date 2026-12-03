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
 * member here is reached by nothing. A member is added by adding it here, and then the mirror has to carry it.
 *
 * What is NOT on the port, by decision: the directory's own-side forms of a holder's calls (`admit`, `release`,
 * `toPassive`, ...: a holder says them through `holder`, with its epoch); everything a session says (`connect`,
 * `attach`, `timeRequest`, `spawn`, ...: the directory's own callers); the documents `HostMessages` assembles of
 * the directory's records (census, ships, pads, roster, clocks, prompts: `directoryOf`, below).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { UniverseRules } from '@/core/contracts/net';
import type { BodySystem } from '@/sim/bodies/bodySystem';
import type { ClockRec, Effect, IslandRec, PadRec, PilotRec, VesselRec } from './records';
import { Universe, type HeldUniverse, type HolderCalls } from './universe';

/**
 * THE CALLS (27): methods of `Universe` a host calls, with `Universe`'s own signatures (the type below is
 * `Pick<Universe, ...>` of this list, so a signature that changes there changes here).
 *
 *   the polls of a settle        `timersDue`, `run`, `drainEffects`, `sweepIfDue`
 *   the batch                    `write`, `flush`
 *   the executor                 `plan`
 *   one way, about a vessel      `addPassive`, `remove`, `setState`, `fateBegan`, `atHorizon`, `reportReduced`,
 *                                `beginReservation`, `noteInput`, `effect`
 *   the shared range (9.4)       `padCleared`, `rangeSafety`, `recoverResting`
 *   answers from the records     `islandRec`, `liveTick`, `tickOf`, `ownersOf`, `pilotsAboard`, `stateAt`,
 *                                `chainOf` (through `clockPlan.localState`)
 *   through `pads.padsOf`        `touch` (the timetable of a pad the host's first look made says its changes)
 */
export const DIRECTORY_PORT_CALLS = [
  'addPassive',
  'atHorizon',
  'beginReservation',
  'chainOf',
  'drainEffects',
  'effect',
  'fateBegan',
  'flush',
  'islandRec',
  'liveTick',
  'noteInput',
  'ownersOf',
  'padCleared',
  'pilotsAboard',
  'plan',
  'rangeSafety',
  'recoverResting',
  'remove',
  'reportReduced',
  'run',
  'setState',
  'stateAt',
  'sweepIfDue',
  'tickOf',
  'timersDue',
  'touch',
  'write',
] as const;

/** THE CALLS OF A HOLDER (14 of the 15 of `HolderCalls`; a host never says `commit`: the directory commits a reservation itself): each with the epoch at which the host holds the island. */
export const DIRECTORY_PORT_HOLDER_CALLS = ['absorb', 'acceptInput', 'admit', 'born', 'completeMerge', 'decideMerge', 'fallBehind', 'holdsAgain', 'release', 'report', 'reserve', 'split', 'toPassive', 'toReduced'] as const;

/** THE TABLES AND FIELDS (18): what a host reads of the directory's records, and the three it sets (`hostJournals`, `hostWrites`, and the pads a first look makes: `pads.padsOf`). */
export const DIRECTORY_PORT_FIELDS = ['chains', 'clocks', 'decided', 'defs', 'effects', 'holder', 'hostJournals', 'hostWrites', 'islands', 'live', 'pads', 'pilots', 'rules', 'shellSeq', 'shells', 'system', 'vessels', 'wanderers'] as const;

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
  readonly islands: ReadonlyMap<string, IslandRec>;
  readonly vessels: ReadonlyMap<string, VesselRec>;
  readonly clocks: ReadonlyMap<string, ClockRec>;
  readonly pilots: ReadonlyMap<string, PilotRec>;
  /** The live clock. */
  readonly live: ClockRec;
  /** The passive index a neighbour scan walks (7.3): by body the rows on an orbit that is clear for ever, the rows that are not, and the count of entries to the shells. */
  readonly shells: ReadonlyMap<string, ReadonlySet<string>>;
  readonly wanderers: ReadonlySet<string>;
  readonly shellSeq: number;
  /** The forecast chains: a host only discards one (the row it wrote the state of is not where its forecast said). */
  readonly chains: { delete(vesselId: string): boolean };
  /** The pads (`pads.padsOf` makes them of the site files at the first look). */
  readonly pads: Map<string, PadRec>;
  /** What the directory decided and has not handed out (a host asks only whether there is any). */
  readonly effects: readonly Effect[];
  /** Something waits for the next batch that is not what a stepped island's report moves (`UniverseCore.decided`). */
  readonly decided: boolean;
  /** Set by a host: it writes the islands' journals; and what it hands over at the head of every `flush`. */
  hostJournals: boolean;
  hostWrites: { write(): void; unwritten(): boolean; stateless?: boolean } | null;
  /** What a holder says of an island it holds, each call with its epoch (6.1). */
  readonly holder: Pick<HolderCalls, (typeof DIRECTORY_PORT_HOLDER_CALLS)[number]>;
}

/** THE PORT: exactly the members above. `Universe` is one as it is. */
export interface DirectoryPort extends Pick<Universe, (typeof DIRECTORY_PORT_CALLS)[number]>, DirectoryPortFields {}

// (The two lists and the interface are one surface: each of these lines fails to compile when they differ.)
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const FIELDS_ARE_THE_LIST: Same<keyof DirectoryPortFields, (typeof DIRECTORY_PORT_FIELDS)[number]> = true;
const MEMBERS_ARE_THE_LISTS: Same<keyof DirectoryPort, (typeof DIRECTORY_PORT_CALLS)[number] | (typeof DIRECTORY_PORT_FIELDS)[number]> = true;
const UNIVERSE_IS_A_PORT: (u: Universe) => DirectoryPort = (u) => u;
void FIELDS_ARE_THE_LIST;
void MEMBERS_ARE_THE_LISTS;
void UNIVERSE_IS_A_PORT;

/**
 * THE DIRECTORY ITSELF, WHERE IT STANDS IN THIS ISOLATE (the port of the host IS the `Universe`): what the
 * in-process callers beside a host take it by (`HostMessages`' documents of the directory, ./sessionSupport.ts,
 * a suite). Null for a host over a mirror: the directory's records are on the main thread, and what is
 * assembled of them is assembled there.
 */
export function directoryOf(host: { readonly u: DirectoryPort }): HeldUniverse | null {
  return host.u instanceof Universe ? (host.u as HeldUniverse) : null;
}

/** `directoryOf` for a caller that cannot do without it (it throws over a mirror). */
export function localDirectory(host: { readonly u: DirectoryPort }): HeldUniverse {
  const u = directoryOf(host);
  if (!u) throw new Error('universe: the directory does not stand in this isolate (the host speaks to a mirror); its documents are assembled where it stands');
  return u;
}
