/**
 * THE HARNESS OF THE SUITE THAT DECIDES WHETHER A UNIVERSE WITH REAL ISLANDS SURVIVES A RESTART (review 1,
 * finding 3; ./host-restore.test.ts). A FLIGHT is a script driven through the public surface of the directory
 * and its host in slices of a tenth of a second: the operations of the slice (each followed by a batch), the
 * executor (`runAwaited`), then what every session is sent (`HostMessages.take`). It is flown once and never
 * stopped; everything that can be compared is recorded with WHERE THE SCRIPT STOOD WHEN EACH BATCH WAS WRITTEN:
 *
 *   batches     every batch the store was handed, as the store keeps it (its own copy);
 *   lines       the transcript: the answer of every operation, and everything the host tells whoever listens
 *               (every effect of the directory, every event, operation, acknowledgement, fate, island made or
 *               dropped), in order;
 *   hashes      every island's hash at every control tick it stood at, by island and tick;
 *   slices      at the end of every slice: where every island and clock stands and the next timer's up-time.
 *
 * A RESTORE POINT is a batch: a second universe is made from the batches up to it and nothing else
 * (`restoreUniverse`, `restoreHost`: a new process), the script goes on from where it stood when that batch
 * was written, and `compare` holds it to the flight that never stopped: the same batches from there on (every
 * write of the directory and the host, to the bit), the same transcript, the same hash at every control tick
 * of every island, the same slices. (The one thing that is told AFTER a batch about what is IN it is the
 * host's `advanced`, which is not in the transcript.)
 */
import { expect } from 'vitest';
import type { UniverseRules } from '@/core/contracts/net';
import type { StoredUniverse } from '@/core/contracts/universe';
import type { HostListener, HostOptions } from '@/universe/host';
import { HostMessages } from '@/universe/messages';
import { applyBatch, copyBatch, copyStored, emptyStored, type Batch } from '@/universe/stored';
import { hostRig, type HostRig } from './hostRig';
import { storedDiff } from './storage-contract';

/** One operation of a script: something done through the public surface; `say` puts its answer in the transcript. */
export type Operation = (f: Flight, say: (line: string) => void) => void;

/** The operations before slice `k` (a pure function of `k`: both universes are asked). */
export type Script = (k: number) => Operation[];

/** Where the script stood when a batch was written. */
export interface Mark {
  slice: number;
  /** `op`: by the batch that follows operation `index`; `run`: inside the executor's pass; `take`: by the take of session `index`. */
  phase: 'op' | 'run' | 'take';
  index: number;
  /** Transcript lines told before the batch. */
  lines: number;
  /** False for a batch written INSIDE an operation: the script cannot go on from the middle of one. */
  whole: boolean;
}

export interface Flight {
  rg: HostRig;
  feed: HostMessages;
  rules: UniverseRules;
  options: Partial<Omit<HostOptions, 'universe'>>;
  /** The accounts whose sessions are taken at the end of every slice, in this order. */
  sessions: string[];
  batches: Batch[];
  marks: Mark[];
  lines: string[];
  hashes: Map<string, string>;
  slices: string[];
  /** Per slice: the count of batches, of lines when it ended. */
  ends: { batches: number; lines: number }[];
  /** The first slice this universe flew (0 for the flight that never stopped). */
  from: number;
  cursor: { slice: number; phase: Mark['phase']; index: number; inOp: boolean };
  /** What each session was handed by `take`, per slice (the tests of the messages read it). */
  taken: Map<string, unknown[][]>;
  onTake?: (accountId: string, messages: ReturnType<HostMessages['take']>, slice: number) => void;
}

const short = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x instanceof Uint8Array ? `bytes(${x.length})` : typeof x === 'number' && !Number.isFinite(x) ? String(x) : x));

/** The listener that writes the transcript. */
function recorder(f: Flight): HostListener {
  const say = (line: string): void => void f.lines.push(line);
  return {
    events: (source, events) => say(`events ${source.islandId ?? '-'} ${source.clockId} ${source.bodyId} ${source.tick} ${short(events)}`),
    born: (islandId, vesselId, from) => say(`born ${islandId} ${vesselId} of ${from}`),
    gone: (fate) => say(`gone ${fate.vesselId} ${fate.reason} ${fate.bodyId} ${fate.ut} ${fate.latitude} ${fate.longitude} ${fate.from}`),
    islandOpened: (islandId, clockId, reason) => say(`opened ${islandId} ${clockId} ${reason}`),
    islandClosed: (islandId) => say(`closed ${islandId}`),
    inputApplied: (accountId, islandId, seq, stampTick, appliedTick) => say(`ack ${accountId} ${islandId} ${seq} ${stampTick} ${appliedTick}`),
    effect: (e) => say(`effect ${short(e)}`),
    ops: (islandId, ops) => say(`ops ${islandId} ${short(ops.map((o) => [o.tick, o.vesselId, o.body.op, o.checksum]))}`),
    advanced: (islandId) => {
      const h = f.rg.host.islands.get(islandId);
      if (h && h.island.tick % 4 === 0) f.hashes.set(`${islandId}@${h.island.tick}`, h.island.hash());
    },
  };
}

/** The rig's store tells the flight of every batch it is handed. */
function watch(f: Flight): void {
  const storage = f.rg.storage;
  const inner = storage.write.bind(storage);
  storage.write = (batch: Batch): void => {
    inner(batch);
    f.batches.push(copyBatch(batch));
    f.marks.push({ slice: f.cursor.slice, phase: f.cursor.phase, index: f.cursor.index, lines: f.lines.length, whole: !f.cursor.inOp });
  };
}

function listen(f: Flight): void {
  f.feed = new HostMessages(f.rg.host);
  f.rg.host.taps.push(recorder(f));
  watch(f);
}

export async function newFlight(rules: UniverseRules, options: Partial<Omit<HostOptions, 'universe'>>, sessions: string[]): Promise<Flight> {
  const rg = await hostRig(rules, { recordOps: true, ...options });
  const f: Flight = { rg, feed: null as unknown as HostMessages, rules, options, sessions, batches: [], marks: [], lines: [], hashes: new Map(), slices: [], ends: [], from: 0, cursor: { slice: 0, phase: 'op', index: -1, inOp: false }, taken: new Map() };
  listen(f);
  return f;
}

/** Where every island and clock stands, and the next timer: one line a slice. */
function sliceLine(f: Flight): string {
  const u = f.rg.u;
  const islands = [...f.rg.host.islands.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((h) => `${h.id}@${h.island.tick}=${h.island.hash()}/${h.clockId}/${h.behind ? 'behind' : ''}${h.terrainHold ? 'terrain' : ''}`);
  const clocks = [...u.clocks.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((c) => `${c.id}:${u.tickOf(c)}x${c.rate}`);
  return `${islands.join(' ')} | ${clocks.join(' ')} | timer ${u.nextDueUpMs()} | rows ${u.vessels.size}`;
}

/**
 * Fly the script from where `start` says to the end of slice `to - 1`. `start`: the mark of the batch a
 * universe was restored at (the script goes on after it), or null for the beginning.
 */
export async function fly(f: Flight, script: Script, to: number, start: Mark | null = null): Promise<void> {
  const first = start ? start.slice : f.ends.length + f.from;
  for (let k = first; k < to; k++) {
    const resumed = start !== null && k === start.slice ? start : null;
    const say = (line: string): void => void f.lines.push(line);
    if (!resumed || resumed.phase === 'op') {
      const ops = script(k);
      for (let i = resumed ? resumed.index + 1 : 0; i < ops.length; i++) {
        f.cursor = { slice: k, phase: 'op', index: i, inOp: true };
        ops[i]!(f, say);
        // (Every operation is followed by its batch: "one batch after an input's acknowledgement" is a restore point.)
        f.cursor.inOp = false;
        f.rg.u.flush();
      }
    }
    if (!resumed || resumed.phase !== 'take') {
      f.cursor = { slice: k, phase: 'run', index: 0, inOp: false };
      // (A universe restored at a batch of this pass stands at the pass's up-time: the pass goes on.)
      if (!resumed || resumed.phase === 'op') f.rg.time.advance(100);
      await f.rg.host.runAwaited({ upMs: f.rg.time.upMs() });
    }
    for (let j = resumed && resumed.phase === 'take' ? resumed.index : 0; j < f.sessions.length; j++) {
      f.cursor = { slice: k, phase: 'take', index: j, inOp: false };
      const accountId = f.sessions[j]!;
      const messages = f.rg.u.pilots.has(accountId) ? f.feed.take(accountId) : [];
      let list = f.taken.get(accountId);
      if (!list) f.taken.set(accountId, (list = []));
      list[k] = messages;
      f.onTake?.(accountId, messages, k);
    }
    f.cursor = { slice: k + 1, phase: 'op', index: -1, inOp: false };
    f.slices[k] = sliceLine(f);
    f.ends[k - f.from] = { batches: f.batches.length, lines: f.lines.length };
  }
}

/** What the store held when batch `index` (0-based) of the flight was durable, as a restart reads it. */
export function storedAt(f: Flight, index: number, cache?: { stored: StoredUniverse; next: number }): StoredUniverse {
  const c = cache && cache.next <= index + 1 ? cache : { stored: emptyStored(), next: 0 };
  for (; c.next <= index; c.next++) applyBatch(c.stored, f.batches[c.next]!);
  if (cache) {
    cache.stored = c.stored;
    cache.next = c.next;
  }
  return copyStored(c.stored);
}

/**
 * A universe restored at batch `index` of `a` (a new process: nothing but the batches up to it), with the
 * script standing where it stood then. `fly(b, script, to, b.start)` goes on with it.
 */
export async function restoredAt(a: Flight, index: number, stored: StoredUniverse = storedAt(a, index)): Promise<Flight & { start: Mark }> {
  const mark = a.marks[index]!;
  if (!mark.whole) throw new Error(`host restore: batch ${index + 1} was written inside an operation: the script cannot go on from there`);
  const rg = await hostRig(a.rules, { recordOps: true, ...a.options });
  await rg.restore(stored);
  const b: Flight & { start: Mark } = { rg, feed: null as unknown as HostMessages, rules: a.rules, options: a.options, sessions: a.sessions, batches: a.batches.slice(0, index + 1), marks: a.marks.slice(0, index + 1), lines: [], hashes: new Map(), slices: [], ends: [], from: mark.slice, cursor: { slice: mark.slice, phase: mark.phase, index: mark.index, inOp: false }, taken: new Map(), start: mark };
  listen(b);
  return b;
}

/** The same universe killed again where it stands and restored from its own store (a restore of a restore): the flight goes on in the new one. */
export async function restoredAgain(b: Flight & { start: Mark }): Promise<void> {
  const mark: Mark = { slice: b.cursor.slice, phase: 'op', index: -1, lines: b.lines.length, whole: true };
  await b.rg.restore();
  listen(b);
  b.start = mark;
}

/** The first difference between a flight that never stopped and one restored at batch `index` of it, over what the restored one flew; null when there is none. */
export function firstDifference(a: Flight, b: Flight & { start: Mark }, index: number): string | null {
  const mark = a.marks[index]!;
  // (a) every island's hash at every control tick the restored universe stood at.
  for (const [key, hash] of b.hashes) {
    const was = a.hashes.get(key);
    if (was !== hash) return `the hash of ${key} is ${hash}; the universe that never stopped had ${was ?? 'no such island at that tick'}`;
  }
  // (b) the transcript from the batch on.
  for (let i = 0; i < b.lines.length; i++) {
    const was = a.lines[mark.lines + i];
    if (was !== b.lines[i]) return `transcript line ${i} after the restore: "${b.lines[i]}"; the universe that never stopped: "${was ?? '(nothing more)'}"`;
  }
  const last = b.from + b.ends.length - 1;
  if (last >= b.from) {
    const told = a.ends[last]!.lines - mark.lines;
    if (b.lines.length !== told) return `the restored universe told ${b.lines.length} lines to the end of slice ${last}; the one that never stopped ${told}: "${a.lines[mark.lines + b.lines.length] ?? ''}"`;
  }
  for (let k = b.from; k <= last; k++) if (a.slices[k] !== b.slices[k]) return `at the end of slice ${k}: ${b.slices[k]}; the universe that never stopped: ${a.slices[k]}`;
  // The batches: every write of the directory and of the host after the restore.
  for (let i = index + 1; i < b.batches.length; i++) {
    const was = a.batches[i];
    const now = b.batches[i]!;
    if (!was) return `batch ${i + 1} of the restored universe; the universe that never stopped wrote none`;
    if (was.upMs !== now.upMs || was.wallMs !== now.wallMs) return `batch ${i + 1} was written at up-time ${now.upMs}, wall ${now.wallMs}; the universe that never stopped: ${was.upMs}, ${was.wallMs}`;
    const n = Math.max(was.writes.length, now.writes.length);
    for (let w = 0; w < n; w++) {
      const x = short(was.writes[w] ?? null);
      const y = short(now.writes[w] ?? null);
      if (x !== y) return `write ${w} of batch ${i + 1} (slice ${b.marks[i]?.slice}, ${b.marks[i]?.phase}): ${y.slice(0, 400)}; the universe that never stopped: ${x.slice(0, 400)}`;
    }
    // (Bytes, to the bit: the text above shows only their length.)
    for (let w = 0; w < n; w++) if (!sameBytes(was.writes[w], now.writes[w])) return `write ${w} of batch ${i + 1}: the bytes differ (${short(now.writes[w])})`;
  }
  return null;
}

function sameBytes(x: unknown, y: unknown): boolean {
  if (x instanceof Uint8Array || y instanceof Uint8Array) return x instanceof Uint8Array && y instanceof Uint8Array && x.length === y.length && x.every((v, i) => v === y[i]);
  if (typeof x !== 'object' || x === null || typeof y !== 'object' || y === null) return true;
  for (const k of Object.keys(x)) if (!sameBytes((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k])) return false;
  return true;
}

/** What the two stores hold at the end of the last slice the restored universe flew: empty when the same. */
export function storesDiffer(a: Flight, b: Flight): string[] {
  const last = b.from + b.ends.length - 1;
  const stored = emptyStored();
  for (let i = 0; i < a.ends[last]!.batches; i++) applyBatch(stored, a.batches[i]!);
  b.rg.u.flush();
  return storedDiff(stored, b.rg.storage.read()!);
}

export function expectSame(a: Flight, b: Flight & { start: Mark }, index: number, what: string): void {
  expect(firstDifference(a, b, index), `${what}: restored at batch ${index + 1} (slice ${a.marks[index]!.slice}, ${a.marks[index]!.phase} ${a.marks[index]!.index})`).toBeNull();
}
