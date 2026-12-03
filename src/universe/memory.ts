/**
 * The in-process implementations of what a universe is given (src/core/contracts/universe.ts): a time
 * source its owner advances, and a store that keeps the write-ahead batches in memory. A `LocalSession`,
 * the tests and the load model use them; a server gives its own.
 */
import type { DirectoryWrite, StoredUniverse, UniverseStorage, UniverseTimeSource } from '@/core/contracts/universe';
import { applyBatch, copyBatch, copyStored, emptyStored, type Batch } from './stored';

/** Up-time and wall time as two counters the owner moves. The wall clock moves with up-time unless `down` moves it alone. */
export class ManualTime implements UniverseTimeSource {
  private up: number;
  private wall: number;

  constructor(upMs = 0, wallMs = 0) {
    this.up = upMs;
    this.wall = wallMs;
  }

  upMs(): number {
    return this.up;
  }

  wallMs(): number {
    return this.wall;
  }

  /**
   * A CPU clock for the budget of 26 (`limits.replanCpuBudget`), when its owner sets one: a real one (a
   * measurement), or `cpuPerRead`, which makes every time request cost that many ms (a model: the clock is
   * read twice about a request). Unset: nothing is charged.
   */
  cpuMs?: () => number;

  /** Make every read of the CPU clock `ms` later than the one before: each time request then costs `ms`. */
  cpuPerRead(ms: number): void {
    let now = 0;
    this.cpuMs = () => (now += ms);
  }

  /** The universe runs for `ms`: both clocks move. */
  advance(ms: number): void {
    if (ms < 0) throw new Error('ManualTime: time only moves forward');
    this.up += ms;
    this.wall += ms;
  }

  /** The universe is down for `ms`: only the wall clock moves (up-time is frozen, U19). */
  down(ms: number): void {
    if (ms < 0) throw new Error('ManualTime: time only moves forward');
    this.wall += ms;
  }
}

/**
 * A store that keeps every batch, durable at once, and what the batches add up to (`read`: the reference
 * `applyBatch` of ./stored.ts and nothing else). `limit` keeps only the newest batches and NO state (a long
 * run that is never restored: a `LocalSession`): `read` then answers null.
 *
 * `lag()` makes it a store that takes a batch and makes it durable LATER (`settle`): what a database does.
 * A batch that was taken and is not durable is in `batches` and is not in `read()`.
 */
export class MemoryStorage implements UniverseStorage {
  readonly batches: Batch[] = [];
  durableSeq = 0;
  /** Writes taken in all, by kind. */
  readonly counts = new Map<string, number>();
  private readonly state: StoredUniverse | null;
  /** Batches taken that are not durable yet (`lag`). */
  private readonly taken: Batch[] = [];
  private lagging = false;

  /**
   * `from`: what the store already holds (a store that was read at a restart and goes on taking the batches of
   * the restored directory). `apart`: the store keeps its own copy of every document, journal input and run of
   * bytes it is handed (`copyBatch`), as a database does, and refuses what no document keeps: what is read
   * back shares no object with the universe that wrote it. (Off by default: a copy of every write is work a
   * `LocalSession` that never reads has no use for.)
   */
  constructor(private readonly limit = Infinity, from: StoredUniverse | null = null, private readonly apart = false) {
    this.state = limit === Infinity ? (from ? copyStored(from) : emptyStored()) : null;
    if (from) this.durableSeq = from.seq;
  }

  write(given: Batch): void {
    const batch = this.apart ? copyBatch(given) : given;
    for (const w of batch.writes) this.counts.set(w.kind, (this.counts.get(w.kind) ?? 0) + 1);
    this.batches.push(batch);
    if (this.batches.length > this.limit) this.batches.splice(0, this.batches.length - this.limit);
    if (this.lagging) {
      this.taken.push(batch);
      return;
    }
    if (this.state) applyBatch(this.state, batch);
    this.durableSeq = batch.seq;
  }

  /** From now on a batch is taken at `write` and durable only at `settle`. */
  lag(on = true): void {
    if (!on) this.settle();
    this.lagging = on;
  }

  /** The batches taken up to `seq` (all of them by default) are durable now. */
  settle(seq = Infinity): void {
    while (this.taken.length > 0 && this.taken[0]!.seq <= seq) {
      const batch = this.taken.shift()!;
      if (this.state) applyBatch(this.state, batch);
      this.durableSeq = batch.seq;
    }
  }

  /**
   * THE STORE LOSES WHAT IT TOOK AND HAD NOT MADE DURABLE (`lag`): a store that failed before it committed. The
   * batches are gone from what a restart reads for good; how many. (What a test of 15.1's `provisional` stands on:
   * something a session was shown of a batch that never became durable.)
   */
  lose(): number {
    const n = this.taken.length;
    this.taken.length = 0;
    return n;
  }

  /** What is durable, as a restart reads it; null when nothing was written, or when this store keeps no state (`limit`). The answer is the caller's own copy. */
  read(): StoredUniverse | null {
    return this.state && this.state.seq > 0 ? copyStored(this.state) : null;
  }

  /** Every write of a kind, oldest first. */
  writes<K extends DirectoryWrite['kind']>(kind: K): Extract<DirectoryWrite, { kind: K }>[] {
    const out: Extract<DirectoryWrite, { kind: K }>[] = [];
    for (const b of this.batches) for (const w of b.writes) if (w.kind === kind) out.push(w as Extract<DirectoryWrite, { kind: K }>);
    return out;
  }
}
