/**
 * The island codec (docs/ARCHITECTURE.md 7.2, "The island has state of its own, and it is whole too").
 *
 * Besides its vessels (blobs of the vessel codec, version 6 - 5 in an island of version 6 or 7, 4 in one of version 1 to 5 - written WITHOUT their LABELS block) an island
 * blob carries: the tick and the frame body; the reference orbit; the member list in slot order with each
 * member's mode (the tier flag is the mode 'armed'), its conic and next event, its seat and attendance, its
 * tick of birth, the threshold-watch and terrain-regime flags, the coast timer; the anchor; nascent pairs;
 * U5 pairs with their clearing timers; capture constraints with their timers; admitted copies with their
 * old heads and reservation state; the pending merge tick; per pilot the latched controls, the hold
 * direction, the velocity reference (in versions 1 to 8 the tick her socket was lost) and the craft she sits in;
 * in versions 2 to 5 the vessel ids the island has retired (from version 6 its members' vessels keep them); and the inputs queued for ticks
 * the island has not reached. It carries NO clock base and no phase of the control tick
 * or of the sun sample: those are fixed functions of the tick (src/sim/clock.ts).
 *
 * Layout: `FSPI`, u16 version, the defsHash it was written under, the island's id, the BODY as one length-prefixed block,
 * then the NAMES block (the names of every vessel and of its craft, in slot order; absent when written
 * without names). `islandHash` is the hash of the body: it does not cover the header or the names, so two
 * replicas that call a craft differently, or run another build of the same definitions, are the same state.
 *
 * Not carried, because it is not state: the step mode (a replica reads a server checkpoint in predict
 * mode), the previous pose of presentation interpolation (the first frame after a restore is not
 * interpolated), terrain requests (they are issued again at the next control tick) and counters.
 */
import type { ControlInputs } from '@/core/contracts/controls';
import type { Vec3 } from '@/core/math/vec3';
import { hashLibrary } from '@/core/defs/hash';
import { TICKS_PER_SECOND } from '../clock';
import { decodeVessel, encodeVessel, endedRecordsOf, hashBytes, libraryResolver, rebuildStructure, VesselDecodeError, type DefResolver, type Vessel } from '../vessel';
import { Reader, Writer } from '../vessel/codec';
import { poseLeaves, sameLeaf, setVesselLeaves, vesselLeaves } from '../vessel/leaves';
import type { IslandCommand, IslandDeps, IslandInit, IslandInput, IslandTimer, MemberMode, NascentOrigin, ReservationState, StepMode } from './api';
import { isStateOutcome } from './api';
import { inputOrder, jumpAccepted, type IslandImpl, type Rec, type Seat } from './island';
import { IslandOpError } from './ops';
import type { RailsEvent, RailsEventKind } from './rails';
import { orbitOf } from './rails';

/**
 * VERSION 2 (contact-docking, 2026-12-03; request contact-docking-2): every seat states THE CRAFT SHE SITS IN
 * (`craftId`, after `latchOpenTick`), a queued `seat` input the craft it names, and after the seats come THE
 * RETIRED VESSEL IDS (a count and the ids, sorted: `Island.retiredIds`). A reader of this build takes versions 1
 * and 2: a version-1 body is an island that has retired nothing and whose seats are each in the craft of the helm
 * of the vessel they are in (what a seat made at that moment states).
 *
 * VERSION 3 (contact-docking, 2026-12-07; the lead's decisions on review 1's notes and finding 3): after each member's
 * items, THE HOST'S PROTECTION of it (`IslandMember.protected`, one byte: the result of a `protect` input, which a
 * queued input of version 3 may be: its kind is appended to the list); after each nascent pair's two ids, HOW IT WAS
 * BORN (`NascentOrigin`, one byte: 0 a separation, 1 an undock). A reader of this build takes versions 1, 2 and 3: a
 * version-1 or -2 body is an island that protects nothing and whose nascent pairs were born of a separation (what every
 * nascent pair was treated as then). An island is WRITTEN in version 3 only: one that was read from an older blob has,
 * from then on, the hash of its version-3 body, not that blob's. (A member's outcome blob, which has no version of its
 * own, states the protection too, as it states the reservation; the state form states it from form 3.)
 *
 * VERSION 4 (contact-docking, 2026-12-08; request contact-docking-5): a member's RESERVATION may be 'committed' (its
 * byte 4, appended to the states; in the island body, in a queued `reservation` input, in the state copy and in every
 * member outcome blob): the directory committed the admitted copy, and only a committed copy may be welded
 * (`Island.weldable`). THE LAYOUT IS VERSION 3'S; WHAT CHANGED IS WHAT A BYTE MEANS: under version 3 the directory's
 * commit was told as 'none' (universe-directory's 24388539), so a version-3 copy that is 'none' is a committed copy OR
 * one admitted and never reserved, and nothing in the bytes tells which. A reader of this build takes versions 1 to 4
 * and READS A VERSION-3 'none' AS 'none' - such a copy is not welded until the directory says 'committed' (the safe
 * side: a weld of a passive vessel's copy puts the parts of the directory's row into another vessel, which the
 * directory refuses to follow; a weld not made costs pairs, which the host bounds by the island's counts). A body of an
 * older version cannot state 'committed' (`encodeIsland` refuses to write one that has a committed member).
 *
 * VERSION 5 (contact-docking, 2026-12-08; the lead's decision on review 2's findings 2 and 3: a pilot's commands of her
 * own craft are hers whether or not she is at the helm, `controlPoint` among them): every seat states HER CONTROL POINT
 * (`Seat.controlPart`, an optional part key after the craft she sits in): the part of her craft she flies it from, null
 * for her craft's command part. A reader of this build takes versions 1 to 5: a seat of an older body states none (null:
 * her craft's command part). An island with a seat that states one is not written in an older version (refused).
 * VERSION 5 IS ONE VERSION FOR THE WHOLE OF REVIEW 2'S FIX ROUND (the lead's word of 2026-12-08: nothing has stored
 * version-5 bytes yet - no deployment, no checkpoint outside the day's tests): what a later item of that round adds to the
 * island's bytes goes into 5, not into 6; the version-5 fixture is written from an export when the round's last change of
 * the bytes is in.
 *
 * VERSION 6 (contact-docking builder 16, 2026-12-08; the lead's order of this date, request contact-docking-8 item 3): TWO
 * INPUT KINDS, `settle` and `clearing` (the host's calls `Island.settle` and `Island.setClearing` before; both change state
 * in the island's bytes, and what is state in the bytes goes by an input), appended to the kinds (their index is in the
 * bytes of a queued input). AND THE RETIRED IDS ARE THE MEMBERS' (way 2 of docs/handoff/contact-docking.md 17.3c, the lead's
 * decision of 2026-12-08): the body has NO retired list; every member's vessel is written in VESSEL CODEC VERSION 5, whose
 * vessel keeps the ids a weld ended that it can derive again (`Vessel.endedIds`, src/sim/vessel/ended.ts) - they go with it
 * and away with it, and the island keeps none of its own. A reader of this build takes versions 1 to 6. A BODY OF VERSION 2
 * TO 5: its retired list is distributed - each id to every member that holds a craft of its lineage (`Island.retire`) - and
 * an id no member can derive (a launched craft's own, an assembly's, one of a lineage no member holds) is dropped and named
 * (`Island.retiredDroppedOnRead`). WRITTEN IN AN OLDER VERSION, an island's members are vessels of version 4 and its retired
 * list states what they keep, as ids; a queued `settle` or `clearing` is not written in an older version (refused).
 * (Version 6 is one version for the lead's whole step of 2026-12-08: its items went in by two commits, nothing stored the
 * bytes between; its fixture is written from an export when the step's last change of the bytes is in.)
 *
 * VERSION 7 (contact-docking builder 19, 2026-12-08; request contact-docking-9, the lead's decision: A CLOCK'S JUMP IS ONE
 * LANDING, TOLD AS AN ISLAND INPUT): ONE INPUT KIND, `jump` (its index appended to the kinds: a queued input's bytes), and
 * after the pending merge tick in the body THE JUMP IN FORCE (`Island.jumpTo`, an optional tick as the merge tick is written).
 * A reader of this build takes versions 1 to 7: a body of version 1 to 6 has no jump in force. WRITTEN IN AN OLDER VERSION:
 * refused for an island with a jump in force or one queued (an older version cannot state it), as for its input alone.
 * (island-v6.bin and island-v6b.bin record what version 6 held before this step: its queued settle and clearing, the ended
 * ids, and an island on rails under warp.)
 *
 * VERSION 8 (contact-docking builder 22, 2026-12-08; request contact-docking-14, the design approved by the lead: VESSEL AND
 * CRAFT IDS UNIQUE BY CONSTRUCTION, src/sim/vessel/ident.ts): NO LAYOUT OF ITS OWN CHANGES. Every member's vessel is written
 * in VESSEL CODEC VERSION 6 (its parts' origins and counts, its craft's solo ids, where each is not what its place says; the
 * ended ids are gone). The version moves because a member's blob states its own codec version inside the body: a reader of
 * 7 must refuse an island it cannot read rather than meet a vessel of 6 inside one it thinks it can. A reader of this build
 * takes versions 1 to 8: the members of a body of version 6 or 7 are vessels of version 5, read by the vessel codec (their
 * ENDED records raise the counts of the parts they name; one that names no part of its vessel is dropped and named in
 * `Island.retiredDroppedOnRead` as `<lineage>~<root> through <n> (<vessel id>)`); the retired list of a body of version 2 to
 * 5 raises the counts of the parts of every member it names (`Island.retire`; an id that names none is dropped and named).
 * WRITTEN IN 6 OR 7: vessels of version 5 (their counts as ENDED records); IN 1 TO 5: vessels of version 4 and the retired
 * list made of the members' counts (`endedRecordsOf`); a vessel that states what that version cannot (an origin, a solo id
 * that is not its own id) is refused.
 *
 * VERSION 9 (contact-docking builder 25, 2026-12-15; request contact-docking-20, the lead's ruling 5 of netcode-client-17:
 * EVERYTHING IN THE ISLAND'S HASH REACHES A REPLICA, OR IS NOT IN THE HASH): A SEAT STATES NO TICK OF AN OUTAGE. Versions 1 to
 * 8 wrote, after a seat's velocity reference, `latchOpenTick` (an optional tick: when her socket was lost) - the server's
 * bookkeeping of an outage, which nothing in the island read (the latch's and the dead-man timers run on up-time in the
 * directory, and what they do comes as their own inputs) and which a replica could not hold (the pilot whose socket is lost
 * is the one whose replica is told nothing): after a reconnect every settled tick of her replica differed from its server's
 * island by that one value. The field is gone from the seat, from the state copy and from the body; the `timer` inputs
 * 'socketLost' and 'socketBack' change no state (their kind and index stay: a queued one's bytes). A reader of this build
 * takes versions 1 to 9: A SEAT OF A BODY OF 1 TO 8 HAS ITS TICK READ AND DROPPED (an island with a latch open is read as
 * the island without it; fixtures/island-v8b.bin). WRITTEN IN AN OLDER VERSION: every seat states none (what a seat whose
 * socket was never lost stated). Nothing else of the layout changes - an island with no seat has version 8's body to the
 * byte, and so its hash; the version moves because a reader of 8 must not read a seat of 9 as the start of a tick.
 */
export const ISLAND_CODEC_VERSION = 9;
/** The first version this build reads. */
export const ISLAND_CODEC_FIRST_VERSION = 1;
const MAGIC = [0x46, 0x53, 0x50, 0x49]; // "FSPI"

const utf8 = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

const MODES: readonly MemberMode[] = ['landed', 'rails', 'armed', 'integrated'];
const EVENT_KINDS: readonly RailsEventKind[] = ['soiEnter', 'soiExit', 'atmosphere', 'impact', 'recheck', 'terrain'];
/** (Appended to, never reordered: the index is in the bytes. 'committed' came with version 4.) */
const RESERVATIONS: readonly ReservationState[] = ['none', 'requested', 'granted', 'denied', 'committed'];
const TIMERS: readonly IslandTimer[] = ['socketLost', 'socketBack', 'latchEnd', 'deadManRotation', 'deadManThrottle', 'graceEnd'];
/** (Appended to, never reordered: the index is in the bytes of a queued input. `protect` came with version 3, `settle` and `clearing` with version 6, `jump` with version 7.) */
const INPUT_KINDS: readonly IslandInput['kind'][] = ['controls', 'reference', 'command', 'seat', 'helm', 'add', 'remove', 'reservation', 'destruct', 'timer', 'rate', 'mergeAt', 'protect', 'settle', 'clearing', 'jump'];
/** The births of a nascent pair in the order of their byte (version 3). */
const ORIGINS: readonly NascentOrigin[] = ['separation', 'undock'];
/** (Appended to, never reordered: the index is in the bytes of a queued input. `armPort`, `undock` and `controlPoint` came with contact-docking.) */
const COMMAND_KINDS: readonly IslandCommand['kind'][] = ['stage', 'abort', 'sas', 'sasMode', 'rcs', 'legs', 'lights', 'fineControl', 'armPort', 'undock', 'controlPoint'];
const SAS_MODES: readonly string[] = ['stability', 'prograde', 'retrograde', 'normal', 'antinormal', 'radialOut', 'radialIn', 'maneuver', 'target', 'antiTarget', 'portAlign'];

const indexIn = <T>(list: readonly T[], x: T, what: string): number => {
  const i = list.indexOf(x);
  if (i < 0) throw new Error(`island codec: unknown ${what} "${String(x)}"`);
  return i;
};
const fromIndex = <T>(list: readonly T[], i: number, what: string): T => {
  const x = list[i];
  if (x === undefined) throw new IslandOpError('format', `unknown ${what} ${i}`);
  return x;
};

function wStr(w: Writer, s: string): void {
  const b = utf8.encode(s);
  w.uint(b.length);
  w.bytes(b);
}
function rStr(r: Reader): string {
  return utf8Decoder.decode(r.bytes(r.uint()));
}
function wOptStr(w: Writer, s: string | null): void {
  w.bool(s !== null);
  if (s !== null) wStr(w, s);
}
const rOptStr = (r: Reader): string | null => (r.bool() ? rStr(r) : null);
function wVec(w: Writer, v: Vec3): void {
  w.f64(v.x);
  w.f64(v.y);
  w.f64(v.z);
}
const rVec = (r: Reader): Vec3 => ({ x: r.f64(), y: r.f64(), z: r.f64() });
function wOptTick(w: Writer, t: number | null): void {
  w.bool(t !== null);
  if (t !== null) w.f64(t);
}
const rOptTick = (r: Reader): number | null => (r.bool() ? r.f64() : null);
function wControls(w: Writer, c: ControlInputs): void {
  w.f64(c.pitch);
  w.f64(c.yaw);
  w.f64(c.roll);
  wVec(w, c.translate);
  w.f64(c.throttle);
}
const rControls = (r: Reader): ControlInputs => ({ pitch: r.f64(), yaw: r.f64(), roll: r.f64(), translate: rVec(r), throttle: r.f64() });
function wBytes(w: Writer, b: Uint8Array): void {
  w.uint(b.length);
  w.bytes(b);
}
const rBytes = (r: Reader): Uint8Array => r.bytes(r.uint()).slice();

function wInput(w: Writer, i: IslandInput, version: number): void {
  w.u8(indexIn(INPUT_KINDS, i.kind, 'input kind'));
  w.f64(i.tick);
  wStr(w, i.accountId);
  w.f64(i.seq);
  switch (i.kind) {
    case 'controls':
      wStr(w, i.vesselId);
      wControls(w, i.controls);
      w.bool(i.sasHold !== null);
      if (i.sasHold !== null) wVec(w, i.sasHold);
      break;
    case 'reference':
      wStr(w, i.vesselId);
      w.bool(i.reference === 'orbit');
      break;
    case 'command':
      wStr(w, i.vesselId);
      w.u8(indexIn(COMMAND_KINDS, i.command.kind, 'command'));
      if (i.command.kind === 'sas' || i.command.kind === 'rcs' || i.command.kind === 'fineControl') w.bool(i.command.on);
      if (i.command.kind === 'sasMode') w.u8(indexIn(SAS_MODES, i.command.mode, 'SAS mode'));
      if (i.command.kind === 'armPort' || i.command.kind === 'undock') wStr(w, i.command.portId);
      if (i.command.kind === 'armPort') w.bool(i.command.armed);
      if (i.command.kind === 'controlPoint') wOptStr(w, i.command.partKey);
      break;
    case 'seat':
      wStr(w, i.vesselId);
      w.bool(i.aboard);
      if (version >= 2) wOptStr(w, i.craftId ?? null);
      break;
    case 'helm':
      wStr(w, i.vesselId);
      wOptStr(w, i.pilot);
      wOptStr(w, i.craftId);
      wOptStr(w, i.controlPartKey);
      break;
    case 'add':
      wBytes(w, i.vessel);
      w.f64(i.bornTick);
      wOptTick(w, i.admittedFromHead);
      break;
    case 'remove':
      wStr(w, i.vesselId);
      w.bool(i.reason === 'removed');
      break;
    case 'reservation':
      wStr(w, i.vesselId);
      w.u8(indexIn(RESERVATIONS, i.state, 'reservation state'));
      break;
    case 'destruct':
      wStr(w, i.vesselId);
      break;
    case 'timer':
      wStr(w, i.vesselId);
      w.u8(indexIn(TIMERS, i.timer, 'timer'));
      break;
    case 'rate':
      w.f64(i.rate);
      break;
    case 'mergeAt':
      wOptTick(w, i.mergeTick);
      break;
    case 'protect':
      wStr(w, i.vesselId);
      w.bool(i.on);
      break;
    case 'settle':
      wStr(w, i.vesselId);
      break;
    case 'clearing':
      wStr(w, i.a);
      wStr(w, i.b);
      w.bool(i.on);
      w.f64(i.sinceTick);
      break;
    case 'jump':
      w.f64(i.toTick);
      break;
  }
}

function rInput(r: Reader, version: number): IslandInput {
  const kind = fromIndex(INPUT_KINDS, r.u8(), 'input kind');
  const base = { tick: r.f64(), accountId: rStr(r), seq: r.f64() };
  switch (kind) {
    case 'controls':
      return { ...base, kind, vesselId: rStr(r), controls: rControls(r), sasHold: r.bool() ? rVec(r) : null };
    case 'reference':
      return { ...base, kind, vesselId: rStr(r), reference: r.bool() ? 'orbit' : 'surface' };
    case 'command': {
      const vesselId = rStr(r);
      const c = fromIndex(COMMAND_KINDS, r.u8(), 'command');
      let command: IslandCommand;
      if (c === 'sas' || c === 'rcs' || c === 'fineControl') command = { kind: c, on: r.bool() };
      else if (c === 'sasMode') command = { kind: c, mode: fromIndex(SAS_MODES, r.u8(), 'SAS mode') as Extract<IslandCommand, { kind: 'sasMode' }>['mode'] };
      else if (c === 'armPort') command = { kind: c, portId: rStr(r), armed: r.bool() };
      else if (c === 'undock') command = { kind: c, portId: rStr(r) };
      else if (c === 'controlPoint') command = { kind: c, partKey: rOptStr(r) };
      else command = { kind: c };
      return { ...base, kind, vesselId, command };
    }
    case 'seat': {
      const seat: Extract<IslandInput, { kind: 'seat' }> = { ...base, kind, vesselId: rStr(r), aboard: r.bool() };
      // (Version 2: the craft the input names; an input that names none has no such field, as it was given.)
      const craftId = version >= 2 ? rOptStr(r) : null;
      if (craftId !== null) seat.craftId = craftId;
      return seat;
    }
    case 'helm':
      return { ...base, kind, vesselId: rStr(r), pilot: rOptStr(r), craftId: rOptStr(r), controlPartKey: rOptStr(r) };
    case 'add':
      return { ...base, kind, vessel: rBytes(r), bornTick: r.f64(), admittedFromHead: rOptTick(r) };
    case 'remove':
      return { ...base, kind, vesselId: rStr(r), reason: r.bool() ? 'removed' : 'left' };
    case 'reservation':
      return { ...base, kind, vesselId: rStr(r), state: fromIndex(RESERVATIONS, r.u8(), 'reservation state') };
    case 'destruct':
      return { ...base, kind, vesselId: rStr(r) };
    case 'timer':
      return { ...base, kind, vesselId: rStr(r), timer: fromIndex(TIMERS, r.u8(), 'timer') };
    case 'rate':
      return { ...base, kind, rate: r.f64() };
    case 'mergeAt':
      return { ...base, kind, mergeTick: rOptTick(r) };
    case 'protect':
      return { ...base, kind, vesselId: rStr(r), on: r.bool() };
    case 'settle':
      return { ...base, kind, vesselId: rStr(r) };
    case 'clearing':
      return { ...base, kind, a: rStr(r), b: rStr(r), on: r.bool(), sinceTick: r.f64() };
    case 'jump':
      return { ...base, kind, toTick: r.f64() };
  }
}

/** What an island input states that the island codec version `version` cannot say (the version it came with); null = nothing. */
function unsayable(i: IslandInput, version: number): string | null {
  if (version < 2 && i.kind === 'seat' && (i.craftId ?? null) !== null) return 'a seat input that names her craft (it came with version 2)';
  if (version < 3 && i.kind === 'protect') return 'a protect input (it came with version 3)';
  if (version < 4 && i.kind === 'reservation' && i.state === 'committed') return "a reservation 'committed' (it came with version 4)";
  if (version < 6 && (i.kind === 'settle' || i.kind === 'clearing')) return `a ${i.kind} input (it came with version 6)`;
  if (version < 7 && i.kind === 'jump') return 'a jump input (it came with version 7)';
  return null;
}

/** The island codec versions an encoder of this build writes (each for what was recorded in it; the newest by default). */
export type IslandCodecVersion = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/**
 * ONE ISLAND INPUT AS BYTES, STANDING ALONE: THE ISLAND'S OWN INPUT ENCODING (request contact-docking-8; the lead's decision on
 * request universe-directory-6: the wire carries an island input it has no carrier of its own for as ONE operation `{ op:
 * 'input'; input: bytes }`, these bytes, in place of saying the whole island again to every session). The blob: THE ISLAND
 * CODEC VERSION it is written in (u16, as an island blob's header states it), then the input EXACTLY AS AN ISLAND BLOB OF THAT
 * VERSION WRITES A QUEUED INPUT (`wInput`: its kind, tick, account, sequence and fields) and nothing after it. So there is ONE
 * encoding of an input: the queue in an island's bytes (a checkpoint's, the journal's), and the wire's.
 * WRITTEN IN `ISLAND_CODEC_VERSION` (9: its input layout is 7's). `version` writes an older one (for what was recorded in them, as `encodeIsland`),
 * refusing ('format') what that version cannot state: a seat that names her craft (2), a `protect` (3), a reservation
 * 'committed' (4), a `settle` or a `clearing` (6), a `jump` (7). Nothing of an island's own bytes changes by this.
 */
export function encodeIslandInput(input: IslandInput, version: IslandCodecVersion = ISLAND_CODEC_VERSION): Uint8Array {
  const cannot = unsayable(input, version);
  if (cannot !== null) throw new IslandOpError('format', `${cannot} is not written in version ${version}`);
  const w = new Writer();
  w.u16(version);
  wInput(w, input, version);
  return w.done();
}

/**
 * The island input `encodeIslandInput` wrote. A READER OF THIS BUILD TAKES THE VERSIONS THE ISLAND CODEC READS
 * (`ISLAND_CODEC_FIRST_VERSION` to `ISLAND_CODEC_VERSION`, as `decodeIsland`), each as it meant then (a version-1 seat names
 * no craft: she sits in the craft of the vessel's helm; a version-3 reservation 'none' is 'none'). Throws `IslandOpError`:
 * 'version' for a version this build does not read; 'format' for bytes that are not one input of their version, whole (cut
 * short, an unknown kind or value, bytes after it, or what that version cannot state).
 */
export function decodeIslandInput(bytes: Uint8Array): IslandInput {
  let input: IslandInput;
  let version: number;
  try {
    const r = new Reader(bytes);
    version = r.u16();
    if (version < ISLAND_CODEC_FIRST_VERSION || version > ISLAND_CODEC_VERSION) throw new IslandOpError('version', `island codec version ${version} is not one this build reads (${ISLAND_CODEC_FIRST_VERSION} to ${ISLAND_CODEC_VERSION})`);
    input = rInput(r, version);
    if (r.left !== 0) throw new IslandOpError('format', `the input is followed by ${r.left} bytes its version does not read`);
  } catch (e) {
    if (e instanceof IslandOpError) throw e;
    throw new IslandOpError('format', `the input does not read: ${e instanceof Error ? e.message : String(e)}`);
  }
  const cannot = unsayable(input, version);
  if (cannot !== null) throw new IslandOpError('format', `${cannot} in an input of version ${version}`);
  return input;
}

const defsHashCache = new WeakMap<object, string>();
function defsHashOf(deps: IslandDeps): string {
  let h = defsHashCache.get(deps.defs);
  if (h === undefined) {
    h = hashLibrary(deps.defs);
    defsHashCache.set(deps.defs, h);
  }
  return h;
}

/**
 * The whole island as bytes. `names` false leaves the NAMES block out (the body, and so the hash, is the same).
 * (`version` 1: the body as it was written before the seats stated a craft and the island retired ids; 2: before the
 * members stated their protection and the nascent pairs their birth; 3: before a reservation could be 'committed'; kept
 * for what was recorded in them and for the proof that this build reads them. Each says nothing of what came after it,
 * and an island with a committed member is not written in one: refused; nor one with a queued input its version cannot state.)
 */
export function encodeIsland(island: IslandImpl, names: boolean, version: IslandCodecVersion = ISLAND_CODEC_VERSION, form: IslandForm = 'authoritative'): Uint8Array {
  if (version < 7 && (island.jumpTo !== null || island.queue.some((i) => i.kind === 'jump'))) {
    throw new IslandOpError('format', `an island with a jump ${island.jumpTo !== null ? 'in force' : 'queued'} is not written in version ${version} (it came with version 7)`);
  }
  if (version < 6) {
    const later = island.queue.find((i) => i.kind === 'settle' || i.kind === 'clearing');
    if (later) throw new IslandOpError('format', `an island with a ${later.kind} input queued is not written in version ${version} (it came with version 6)`);
  }
  if (version < 4 && (island.recs.some((r) => r.reservation === 'committed') || island.queue.some((i) => i.kind === 'reservation' && i.state === 'committed'))) {
    throw new IslandOpError('format', `an island with a committed copy is not written in version ${version} (a reservation 'committed' came with version 4)`);
  }
  if (version < 5 && [...island.seats.values()].some((s) => s.controlPart !== null)) {
    throw new IslandOpError('format', `an island with a seat that states her control point is not written in version ${version} (it came with version 5)`);
  }
  const defsHash = defsHashOf(island.deps);
  const b = new Writer();
  b.f64(island.tick);
  wStr(b, island.bodyId);
  b.f64(island.rate);
  wOptTick(b, island.mergeTick);
  // The jump in force (version 7).
  if (version >= 7) wOptTick(b, island.jumpTo);
  b.bool(island.railsWarp);
  const ref = island.reference;
  b.bool(ref !== null);
  if (ref !== null) {
    wVec(b, ref.r0);
    wVec(b, ref.v0);
    b.f64(ref.tick);
  }
  b.uint(island.recs.length);
  for (const rec of island.recs) wMember(b, rec, defsHash, version >= 3, form, version);
  const anchor = island.anchorId;
  b.uint(anchor === null ? 0 : island.recs.findIndex((r) => r.vessel.id === anchor) + 1);
  b.uint(island.nascentPairs.length);
  for (const p of island.nascentPairs) {
    wStr(b, p.a);
    wStr(b, p.b);
    // How it was born (version 3).
    if (version >= 3) b.u8(indexIn(ORIGINS, p.origin, 'nascent origin'));
  }
  b.uint(island.clearingPairs.length);
  for (const p of island.clearingPairs) {
    wStr(b, p.a);
    wStr(b, p.b);
    b.f64(p.sinceTick);
  }
  b.uint(island.captures.length);
  for (const c of island.captures) {
    wStr(b, c.a);
    wStr(b, c.b);
    b.uint(c.aPort);
    b.uint(c.bPort);
    wBytes(b, c.state);
    b.f64(c.clampTicks);
    b.f64(c.ageTicks);
    b.f64(c.dwellTicks);
  }
  const seats = [...island.seats.values()].sort((x, y) => (x.accountId < y.accountId ? -1 : x.accountId > y.accountId ? 1 : 0));
  b.uint(seats.length);
  for (const s of seats) {
    wStr(b, s.accountId);
    wStr(b, s.vesselId);
    wControls(b, s.controls);
    b.bool(s.sasHold !== null);
    if (s.sasHold !== null) wVec(b, s.sasHold);
    b.bool(s.reference === 'orbit');
    // (Versions 1 to 8: the tick her socket was lost - none, written in one of them; version 9 states no such tick.)
    if (version < 9) wOptTick(b, null);
    if (version >= 2) wOptStr(b, s.craftId);
    if (version >= 5) wOptStr(b, s.controlPart);
  }
  // The retired vessel ids, sorted (versions 2 to 5): from version 6 the members' vessels state them (their counts, from
  // version 8); an older version states the generations their counts say ended, as ids.
  if (version >= 2 && version < 6) {
    const retired = retiredListOf(island);
    b.uint(retired.length);
    for (const id of retired) wStr(b, id);
  }
  // The queue in the canonical order of inputs: the order they arrived in is no state.
  const queue = island.queue.slice().sort(inputOrder);
  b.uint(queue.length);
  for (const i of queue) wInput(b, i, version);

  const out = new Writer();
  for (const m of MAGIC) out.u8(m);
  out.u16(version);
  wStr(out, defsHash);
  wStr(out, island.id);
  out.block(b);
  if (names) {
    const n = new Writer();
    for (const rec of island.recs) {
      wStr(n, rec.vessel.name);
      n.uint(rec.vessel.crafts.length);
      for (const c of rec.vessel.crafts) wStr(n, c.name);
    }
    out.bool(true);
    out.block(n);
  } else out.bool(false);
  return out.done();
}

function openIsland(bytes: Uint8Array): { version: number; defsHash: string; id: string; body: Reader; names: Reader | null } {
  try {
    const r = new Reader(bytes);
    for (const m of MAGIC) if (r.left < 1 || r.u8() !== m) throw new IslandOpError('format', 'not an island blob (the magic bytes are missing)');
    const version = r.u16();
    if (version < ISLAND_CODEC_FIRST_VERSION || version > ISLAND_CODEC_VERSION) throw new IslandOpError('version', `island codec version ${version} is not one this build reads (${ISLAND_CODEC_FIRST_VERSION} to ${ISLAND_CODEC_VERSION})`);
    const defsHash = rStr(r);
    const id = rStr(r);
    const body = r.block();
    const names = r.bool() ? r.block() : null;
    return { version, defsHash, id, body, names };
  } catch (e) {
    if (e instanceof VesselDecodeError) throw new IslandOpError('format', e.message);
    throw e;
  }
}

/** One member as the codec writes it: its vessel (without labels) and everything the island keeps about it (`stated`: its protection with it, `wMemberItems`). */
/**
 * THE TWO FORMS OF AN ISLAND'S BYTES (the lead's word on builder 12's finding, 2026-12-08: docs/handoff/contact-docking.md
 * 17.3a). 'authoritative': the island's own bytes, as every encoding of it (`encode`, the journal, a checkpoint, a
 * migration, the golden flight) has always been. 'replicated': the same bytes with WHAT OF A MEMBER'S RECORD IS THE
 * AUTHORITATIVE ISLAND'S ALONE written as a fixed value - what a replica and its server compare (`Island.replicatedHash`,
 * `Island.replicatedMember`). No reader ever sees the replicated form: it is for comparing, never for decoding.
 */
export type IslandForm = 'authoritative' | 'replicated';

/**
 * WHAT OF A MEMBER'S RECORD IS THE AUTHORITATIVE ISLAND'S ALONE, IN THIS ONE PLACE, with the value the replicated form
 * writes for it:
 *  - `thresholdWatch` (false): derived at every control tick (`IslandImpl.watchThresholds`) from the members' states, a
 *    COLLISION AHEAD among them; the other member of such a pair may be one the server FOLLOWS through a contact, which a
 *    replica holds within the tolerances and not to the bit, so a replica cannot derive it for a member no contact
 *    follows. It decides which followed members the server keeps shadows of (`stepShadows`) and what its host reports
 *    (`thresholdWatch()`): nothing a replica steps by (a replica's `following()` is false).
 */
export const AUTHORITATIVE_ONLY: { readonly thresholdWatch: boolean } = { thresholdWatch: false };

/**
 * The vessel codec version a member's vessel is written in: this build's (6) in an island of version 8 and in a member's
 * outcome blob; 5 (the counts as ENDED records) in an island of version 6 or 7; 4 in an island of an older version, which
 * states the counts in its retired list (`encodeIsland`).
 */
function vesselVersionIn(islandVersion: number): number | undefined {
  return islandVersion >= 8 ? undefined : islandVersion >= 6 ? 5 : 4;
}

/** A vessel as an island of version 1 to 5 writes it: its parts' counts are its island's retired list, not its own. */
function withoutCounts(v: Vessel): Vessel {
  if (!v.parts.some((p) => p.rooted !== undefined)) return v;
  return {
    ...v,
    parts: v.parts.map((p) => {
      const q = { ...p };
      delete q.rooted;
      return q;
    }),
  };
}

/** The retired list an island of version 2 to 5 states: the generations its members' counts say ended (`endedRecordsOf`), as ids, sorted and unique. */
function retiredListOf(island: IslandImpl): string[] {
  const ids = new Set<string>();
  for (const r of island.recs) {
    for (const e of endedRecordsOf(r.vessel)) {
      ids.add(`${e.lineage}~${e.root}`);
      for (let n = 2; n <= e.through; n++) ids.add(`${e.lineage}~${e.root}~${n}`);
    }
  }
  return [...ids].sort();
}

function wMember(b: Writer, rec: Rec, defsHash: string, stated: boolean, form: IslandForm = 'authoritative', islandVersion: number = ISLAND_CODEC_VERSION): void {
  const version = vesselVersionIn(islandVersion);
  wBytes(b, encodeVessel(version === 4 ? withoutCounts(rec.vessel) : rec.vessel, version === undefined ? { defsHash, labels: false } : { defsHash, labels: false, version }));
  wMemberItems(b, rec, stated, form);
}

/**
 * Everything the island keeps about a member, as the codec writes it after the member's vessel. `stated`: THE HOST'S
 * PROTECTION too, the last byte (island codec version 3, a member's outcome blob, the state form from form 3). `form`:
 * 'replicated' writes `AUTHORITATIVE_ONLY`'s values in place of the record's.
 */
function wMemberItems(b: Writer, rec: Rec, stated: boolean, form: IslandForm = 'authoritative'): void {
  b.u8(indexIn(MODES, rec.mode, 'mode'));
  b.bool(rec.attended);
  wOptStr(b, rec.pilot);
  b.f64(rec.bornTick);
  b.f64(rec.revision);
  b.bool(form === 'replicated' ? AUTHORITATIVE_ONLY.thresholdWatch : rec.thresholdWatch);
  b.bool(rec.terrainRegime);
  b.bool(rec.trackHold);
  b.f64(rec.coastTime);
  b.bool(rec.forceIntegrate);
  b.bool(rec.nearOther);
  wOptTick(b, rec.admittedFromHead);
  b.u8(indexIn(RESERVATIONS, rec.reservation, 'reservation state'));
  b.bool(rec.orbit !== null);
  if (rec.orbit !== null) {
    wVec(b, rec.orbit.r0);
    wVec(b, rec.orbit.v0);
    b.f64(rec.orbit.t0);
  }
  const ev = rec.railsEvent;
  b.bool(ev !== null);
  if (ev !== null) {
    b.f64(ev.ut);
    b.u8(indexIn(EVENT_KINDS, ev.kind, 'event kind'));
    wOptStr(b, ev.nextBodyId);
  }
  if (stated) b.bool(rec.protected);
}

/** What `wMember` wrote. */
interface MemberState {
  vessel: Vessel;
  mode: Rec['mode'];
  attended: boolean;
  pilot: string | null;
  bornTick: number;
  revision: number;
  thresholdWatch: boolean;
  terrainRegime: boolean;
  trackHold: boolean;
  coastTime: number;
  forceIntegrate: boolean;
  nearOther: boolean;
  admittedFromHead: number | null;
  reservation: Rec['reservation'];
  orbit: Rec['orbit'];
  railsEvent: RailsEvent | null;
  /** The host's protection; null = not stated (an island body of version 1 or 2, a state form of form 1 or 2). */
  protected: boolean | null;
}

function rMember(island: IslandImpl, r: Reader, resolver: DefResolver, stated: boolean, dropped?: string[]): MemberState {
  const { vessel, report } = decodeVessel(rBytes(r), { resolver });
  // (A vessel of version 5: the ENDED records that named no part of it, named.)
  if (dropped) for (const e of report.endedDropped) dropped.push(`${e.lineage}~${e.root} through ${e.through} (${vessel.id})`);
  return { vessel, ...rMemberItems(island, r, stated) };
}

/** What `wMemberItems` wrote. */
function rMemberItems(island: IslandImpl, r: Reader, stated: boolean): Omit<MemberState, 'vessel'> {
  const mode = fromIndex(MODES, r.u8(), 'mode');
  const attended = r.bool();
  const pilot = rOptStr(r);
  const bornTick = r.f64();
  const revision = r.f64();
  const thresholdWatch = r.bool();
  const terrainRegime = r.bool();
  const trackHold = r.bool();
  const coastTime = r.f64();
  const forceIntegrate = r.bool();
  const nearOther = r.bool();
  const admittedFromHead = rOptTick(r);
  const reservation = fromIndex(RESERVATIONS, r.u8(), 'reservation state');
  let orbit: Rec['orbit'] = null;
  if (r.bool()) {
    const r0 = rVec(r);
    const v0 = rVec(r);
    orbit = orbitOf(island.frames, island.bodyId, { r: r0, v: v0 }, r.f64());
  }
  let railsEvent: RailsEvent | null = null;
  if (r.bool()) {
    railsEvent = { ut: r.f64(), kind: fromIndex(EVENT_KINDS, r.u8(), 'event kind'), nextBodyId: null };
    railsEvent.nextBodyId = rOptStr(r);
  }
  const prot = stated ? r.bool() : null;
  return { mode, attended, pilot, bornTick, revision, thresholdWatch, terrainRegime, trackHold, coastTime, forceIntegrate, nearOther, admittedFromHead, reservation, orbit, railsEvent, protected: prot };
}

/** Put what the codec carries of a member into its record (the vessel is set by the caller). */
function setMember(rec: Rec, m: Omit<MemberState, 'vessel'>): void {
  rec.bornTick = m.bornTick;
  rec.mode = m.mode;
  rec.tier = m.mode === 'armed' ? 'armed' : 'full';
  rec.thresholdWatch = m.thresholdWatch;
  rec.terrainRegime = m.terrainRegime;
  rec.trackHold = m.trackHold;
  rec.coastTime = m.coastTime;
  rec.forceIntegrate = m.forceIntegrate;
  rec.nearOther = m.nearOther;
  rec.admittedFromHead = m.admittedFromHead;
  rec.reservation = m.reservation;
  rec.orbit = m.orbit;
  rec.railsEvent = m.railsEvent;
  // (Not stated: the member keeps the protection it has.)
  if (m.protected !== null) rec.protected = m.protected;
}

/**
 * One member in the island codec's own form (an `outcome` operation's blob): the vessel and every item the
 * island keeps about it, as `encode` writes them, its protection included. THE MEMBER AT THE ISLAND'S TICK: an Armed
 * member's vessel is brought to the tick first (`IslandImpl.fresh`: it is not stepped, and stands where it was last
 * looked at) - a blob of an earlier tick under the island's stamp is one every holder refuses ('tick').
 */
export function encodeMember(island: IslandImpl, rec: Rec, form: IslandForm = 'authoritative'): Uint8Array {
  island.fresh(rec);
  const b = new Writer();
  wMember(b, rec, defsHashOf(island.deps), true, form);
  return b.done();
}

// ------------------------------------------------------------------------ the state-only outcome

/**
 * THE FORM OF A STATE OUTCOME, its second byte. Form 1 (9788028f): the tick, the island's items, the shape's
 * mark, the leaves. Form 2: the same with THE VESSEL'S SURFACE STATE, one byte, after the island's items. FORM 3
 * (written from here on; island codec version 3): the island's items end with the member's PROTECTION. A reader of
 * this build takes all three; a form-1 blob states no surface and leaves the member's, a form-1 or -2 blob states no
 * protection and leaves the member's.
 */
const STATE_FORM = 3;
const STATE_FORM_FIRST = 1;
/** The surface states in the order the form's byte counts them (the form's own list: the vessel codec's is its own). */
const FORM_SURFACES: readonly Vessel['surface'][] = ['none', 'prelaunch', 'landed', 'splashed'];

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * THE STATE-ONLY OUTCOME of a member (the `state` operation; docs/requests/server-persistence-9.md): what makes
 * a replica's copy the server's member TO THE BIT when a contact changed nothing but what a step changes.
 * `twin` is what a replica holds of the member (the island's shadow). The blob: the form, the island's tick,
 * the island's items about the member, the mark of the vessel's shape and the number of its leaves
 * (`vesselLeaves`), and the leaves stated, each by the gap to the one before with its float64: the thirteen
 * of the pose ALWAYS (a replica that a pose put right meanwhile differs from the twin in the pose alone),
 * every other leaf where the member differs from the twin.
 *
 * AND THE SURFACE STATE, always (form 2: one byte after the island's items). `Vessel.surface` is a string, no
 * leaf, and it is the one string a step changes that A REPLICA CANNOT ARRIVE AT BY ITSELF: a piece that lies on
 * a vessel held on the body is 'landed' on the server because the pair pass tells its step it is in contact
 * with the ground through its support; a replica solves no contact, steps the piece alone and has 'none'. Until
 * form 2 every such piece was told whole (835 B) at every control tick it was due. The holder takes the stated
 * surface BEFORE its vessel's shape is held against the sender's mark (the mark covers every string, the
 * surface among them): the twin here, a replica's member in `applyStateBytes`.
 *
 * EXACT BY THE CODEC'S OWN MEASURE: the blob is applied to the twin here, and it is returned only when the
 * twin's vessel then encodes to the member's bytes. Null when the two have another shape (the whole member is
 * sent) or the bytes differ (then the twin is no longer what a replica holds: the caller makes it again).
 */
export function encodeStateOutcome(island: IslandImpl, rec: Rec, twin: Vessel, form: 1 | 2 | 3 = STATE_FORM): Uint8Array | null {
  const mine: number[] = [];
  const theirs: number[] = [];
  const shape = vesselLeaves(rec.vessel, mine);
  // The twin takes the member's surface state as a replica takes it from the form, then the shapes are compared.
  // (`form` 1 and 2: the forms as they were written before the surface state, and the protection, were stated; kept
  // for what was recorded in them.)
  const had = twin.surface;
  if (form >= 2) twin.surface = rec.vessel.surface;
  if (vesselLeaves(twin, theirs) !== shape || theirs.length !== mine.length) {
    twin.surface = had;
    return null;
  }
  const pose = poseLeaves(rec.vessel);
  const indices: number[] = [];
  const values: number[] = [];
  let p = 0;
  for (let i = 0; i < mine.length; i++) {
    const isPose = p < pose.length && pose[p] === i;
    if (isPose) p++;
    if (!isPose && sameLeaf(mine[i]!, theirs[i]!)) continue;
    indices.push(i);
    values.push(mine[i]!);
  }
  const b = new Writer();
  // (A whole member's blob begins with the length of its vessel's, never 0: `isStateOutcome`.)
  b.u8(0);
  b.u8(form);
  b.f64(island.tick);
  wMemberItems(b, rec, form >= 3);
  if (form >= 2) b.u8(indexIn(FORM_SURFACES, rec.vessel.surface, 'surface state'));
  b.f64(shape);
  b.uint(mine.length);
  b.uint(indices.length);
  let last = -1;
  for (let k = 0; k < indices.length; k++) {
    b.uint(indices[k]! - last - 1);
    b.f64(values[k]!);
    last = indices[k]!;
  }
  // The proof, before it is reported: the twin with these leaves IS the member, in the vessel codec's bytes.
  setVesselLeaves(twin, indices, values);
  // (And its structure is made again of them, as `applyStateBytes` makes a replica's: what it holds from here.)
  rebuildStructure(twin);
  const defsHash = defsHashOf(island.deps);
  if (!sameBytes(encodeVessel(twin, { defsHash, labels: false }), encodeVessel(rec.vessel, { defsHash, labels: false }))) return null;
  return b.done();
}

/** Apply a state-only outcome to a member (`encodeStateOutcome`). Refused, changing nothing, at another tick ('tick') and on a member of another shape ('format'). */
export function applyStateBytes(island: IslandImpl, rec: Rec, bytes: Uint8Array): void {
  let tick: number;
  let items: Omit<MemberState, 'vessel'>;
  let shape: number;
  let count: number;
  /** The surface state the form states (form 2); null = none stated (form 1): the member's stands. */
  let surface: Vessel['surface'] | null = null;
  const indices: number[] = [];
  const values: number[] = [];
  try {
    const r = new Reader(bytes, 1);
    const form = r.u8();
    if (form < STATE_FORM_FIRST || form > STATE_FORM) throw new IslandOpError('format', `a state outcome of form ${form}: this build reads forms ${STATE_FORM_FIRST} to ${STATE_FORM}`);
    tick = r.f64();
    items = rMemberItems(island, r, form >= 3);
    if (form >= 2) surface = fromIndex(FORM_SURFACES, r.u8(), 'surface state');
    shape = r.f64();
    count = r.uint();
    let at = -1;
    for (let n = r.uint(); n > 0; n--) {
      at += r.uint() + 1;
      indices.push(at);
      values.push(r.f64());
    }
  } catch (e) {
    if (e instanceof IslandOpError) throw e;
    throw new IslandOpError('format', `the state outcome does not read: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (tick !== island.tick) throw new IslandOpError('tick', `the state outcome of "${rec.vessel.id}" is its state at tick ${tick}, the island stands at ${island.tick}`, tick);
  island.opAccess.wake(rec);
  // The member here must have the sender's shape: the same leaves at the same places, under the surface state the
  // form states (the mark covers it; refused, the member keeps the surface state it had).
  const have: number[] = [];
  const was = rec.vessel.surface;
  if (surface !== null) rec.vessel.surface = surface;
  if (vesselLeaves(rec.vessel, have) !== shape || have.length !== count) {
    rec.vessel.surface = was;
    throw new IslandOpError('format', `the state outcome of "${rec.vessel.id}" is of a vessel of another shape (${count} numbers there, ${have.length} here)`);
  }
  setVesselLeaves(rec.vessel, indices, values);
  // THE STRUCTURE IS MADE AGAIN OF THE NEW LEAVES, as a decoded vessel's is (its carried state is kept: it has the
  // structure's lengths). The cache is derived from the parts AND from leaves a threshold changes (a crew that
  // was lost counts for no command authority, no seat): a holder that kept the old one stepped another vessel
  // than the sender's from here (found by island-core's seeded entries when the form first carried `crewLost`).
  rebuildStructure(rec.vessel);
  rec.previous = null;
  rec.revision = items.revision;
  setMember(rec, items);
  if (items.mode === 'armed') island.opAccess.relist();
}

/** A vessel as an operation carries it (`add`, `replace`): the vessel codec's blob under the island's definitions, with its labels. */
export function encodeVesselBlob(island: IslandImpl, vessel: Vessel): Uint8Array {
  return encodeVessel(vessel, { defsHash: defsHashOf(island.deps) });
}

/** The vessel of a member blob (`encodeMember`): what a holder that takes the blob has of the member from there. */
export function memberVessel(island: IslandImpl, bytes: Uint8Array): Vessel {
  return rMember(island, new Reader(bytes), island.deps.resolver ?? libraryResolver(island.deps.defs), true).vessel;
}

/** Make a member what `encodeMember` wrote of it on another island in the same state otherwise: its vessel and the island's items about it. Who sits where is not touched. */
export function restoreMemberBytes(island: IslandImpl, rec: Rec, bytes: Uint8Array): void {
  // (The state-only form of an outcome: the leaves by which the sender's member differs, not the member.)
  if (isStateOutcome(bytes)) {
    applyStateBytes(island, rec, bytes);
    return;
  }
  let m: MemberState;
  try {
    m = rMember(island, new Reader(bytes), island.deps.resolver ?? libraryResolver(island.deps.defs), true);
  } catch (e) {
    if (e instanceof IslandOpError) throw e;
    throw new IslandOpError('format', `the member blob does not read: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (m.vessel.id !== rec.vessel.id) throw new IslandOpError('ids', `the blob holds vessel "${m.vessel.id}", the slot holds "${rec.vessel.id}"`);
  // The blob is the member at ONE tick: its age counts from its tick of birth (`Vessel.age` of a member is the island's
  // time since then). On an island that stands at another tick it would lay an old state over a later one (parts that
  // have left since, a place it has flown on from): refused, with the tick it belongs to.
  const of = m.bornTick + Math.round(m.vessel.age * TICKS_PER_SECOND);
  if (of !== island.tick) throw new IslandOpError('tick', `the member blob of "${m.vessel.id}" is its state at tick ${of}, the island stands at ${island.tick}`, of);
  island.opAccess.wake(rec);
  // THE NAMES STAY THE MEMBER'S (the lead's word, 17.3a): a member blob holds no labels (`encodeMember`), and a vessel read
  // without them is called as its vehicle - a piece told whole would bear its parent's name ("Meridian / Heron / Kestrel
  // lunar stack" for "Meridian M-3 third stage"). The member's names were given at its birth by the server's rule: the
  // replica's own split of the same operation names a piece as the server does (`pieceName` of its parts, split.ts), and an
  // `add` or a `replace` carries them; an outcome changes no name.
  m.vessel.name = rec.vessel.name;
  for (const c of m.vessel.crafts) {
    const was = rec.vessel.crafts.find((x) => x.craftId === c.craftId);
    if (was) c.name = was.name;
  }
  rec.vessel = m.vessel;
  rec.previous = null;
  rec.revision = m.revision;
  setMember(rec, m);
  // The blob may state the Armed tier: the lists that follow the modes are made again.
  if (m.mode === 'armed') island.opAccess.relist();
}

/** Hash of island codec bytes (16 hex digits): the body, which is every byte but the header and the names. */
export function islandHash(bytes: Uint8Array): string {
  const o = openIsland(bytes);
  return hashBytes(o.body.bytes(o.body.left));
}

/** Restore an island from its bytes. `make` builds the empty island of the same kind the encoder had. */
export function decodeIslandInto(make: (init: IslandInit) => IslandImpl, deps: IslandDeps, bytes: Uint8Array, mode: StepMode | undefined): IslandImpl {
  const o = openIsland(bytes);
  const id = o.id;
  const resolver = deps.resolver ?? libraryResolver(deps.defs);
  try {
    const r = o.body;
    const tick = r.f64();
    const bodyId = rStr(r);
    if (!deps.defs.bodies[bodyId]) throw new IslandOpError('frame', `the island is about body "${bodyId}", which the library does not have`);
    const island = make({ id, tick, bodyId, mode, rate: r.f64() });
    island.mergeTick = rOptTick(r);
    // (Version 7 states the jump in force - never at or behind the island's tick; an older body has none.)
    if (o.version >= 7) {
      const jumpTo = rOptTick(r);
      if (jumpTo !== null && !jumpAccepted(jumpTo, tick)) throw new IslandOpError('format', `the jump in force (tick ${jumpTo}) is not after the island's tick ${tick}`);
      island.jumpTo = jumpTo;
    }
    island.railsWarp = r.bool();
    if (r.bool()) island.setReference({ r0: rVec(r), v0: rVec(r), tick: r.f64() });
    const count = r.uint();
    const dropped: string[] = [];
    for (let k = 0; k < count; k++) {
      const m = rMember(island, r, resolver, o.version >= 3, dropped);
      const rec = island.restoreMember(m.vessel, { bornTick: m.bornTick, revision: m.revision, pilot: m.pilot, attended: m.attended });
      setMember(rec, m);
    }
    island.relist();
    const anchorSlot = r.uint();
    const anchor = island.anchorId;
    if ((anchorSlot === 0 ? null : (island.recs[anchorSlot - 1]?.vessel.id ?? '?')) !== anchor) throw new IslandOpError('format', 'the anchor the blob states is not the anchor of its members');
    // (Version 3 states how each nascent pair was born; an older one's were all treated as born of a separation.)
    for (let n = r.uint(); n > 0; n--) island.nascentPairs.push({ a: rStr(r), b: rStr(r), origin: o.version >= 3 ? fromIndex(ORIGINS, r.u8(), 'nascent origin') : 'separation' });
    for (let n = r.uint(); n > 0; n--) island.clearingPairs.push({ a: rStr(r), b: rStr(r), sinceTick: r.f64() });
    for (let n = r.uint(); n > 0; n--) island.captures.push({ a: rStr(r), b: rStr(r), aPort: r.uint(), bPort: r.uint(), state: rBytes(r), clampTicks: r.f64(), ageTicks: r.f64(), dwellTicks: r.f64() });
    for (let n = r.uint(); n > 0; n--) {
      const accountId = rStr(r);
      const seat: Seat = { accountId, vesselId: rStr(r), craftId: null, controlPart: null, controls: rControls(r), sasHold: r.bool() ? rVec(r) : null, reference: r.bool() ? 'orbit' : 'surface' };
      // (Versions 1 to 8 state the tick her socket was lost: read and dropped - the outage is the directory's, version 9.)
      if (o.version < 9) rOptTick(r);
      if (o.version >= 2) seat.craftId = rOptStr(r);
      else {
        // (Version 1 states no craft: the craft of the helm of the vessel she is in, as a seat made now would state it.)
        const rec = island.rec(seat.vesselId);
        seat.craftId = rec ? island.helmCraftId(rec) : null;
      }
      // (Version 5 states her control point; an older seat's is her craft's command part.)
      if (o.version >= 5) seat.controlPart = rOptStr(r);
      island.seats.set(accountId, seat);
    }
    // THE RETIRED IDS OF A BODY OF VERSION 2 TO 5 RAISE THE COUNTS OF THE PARTS THEY NAME (`Island.retire`, in every member);
    // those that name none are dropped, and named (`retiredDroppedOnRead`) - as the members' ENDED records of a body of version
    // 6 or 7 that named no part of their vessel.
    if (o.version >= 2 && o.version < 6) {
      const ids: string[] = [];
      for (let n = r.uint(); n > 0; n--) ids.push(rStr(r));
      island.retiredDroppedOnRead = island.retire(ids);
    } else if (dropped.length > 0) island.retiredDroppedOnRead = dropped;
    for (let n = r.uint(); n > 0; n--) island.queue.push(rInput(r, o.version));
    if (r.left !== 0) throw new IslandOpError('format', `the body has ${r.left} bytes this version does not read`);
    if (o.names) {
      const nr = o.names;
      for (const rec of island.recs) {
        rec.vessel.name = rStr(nr);
        const crafts = nr.uint();
        if (crafts !== rec.vessel.crafts.length) throw new IslandOpError('format', `the names block names ${crafts} craft of "${rec.vessel.id}", which has ${rec.vessel.crafts.length}`);
        for (const c of rec.vessel.crafts) c.name = rStr(nr);
      }
    }
    return island;
  } catch (e) {
    if (e instanceof VesselDecodeError) throw new IslandOpError(e.problem === 'format' ? 'format' : 'vessel', e.message);
    throw e;
  }
}
