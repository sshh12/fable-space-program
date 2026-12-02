/**
 * The in-process implementations of what a universe is given (src/core/contracts/universe.ts): a time
 * source its owner advances, and a store that keeps the write-ahead batches in memory. A `LocalSession`,
 * the tests and the load model use them; a server gives its own.
 */
import type { DirectoryWrite, UniverseStorage, UniverseTimeSource } from '@/core/contracts/universe';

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

/** A store that keeps every batch, durable at once. `limit` keeps only the newest batches (a long model run). */
export class MemoryStorage implements UniverseStorage {
  readonly batches: { seq: number; upMs: number; writes: DirectoryWrite[] }[] = [];
  durableSeq = 0;
  /** Writes taken in all, by kind. */
  readonly counts = new Map<string, number>();

  constructor(private readonly limit = Infinity) {}

  write(batch: { seq: number; upMs: number; writes: DirectoryWrite[] }): void {
    for (const w of batch.writes) this.counts.set(w.kind, (this.counts.get(w.kind) ?? 0) + 1);
    this.batches.push(batch);
    if (this.batches.length > this.limit) this.batches.splice(0, this.batches.length - this.limit);
    this.durableSeq = batch.seq;
  }

  /** Every write of a kind, oldest first. */
  writes<K extends DirectoryWrite['kind']>(kind: K): Extract<DirectoryWrite, { kind: K }>[] {
    const out: Extract<DirectoryWrite, { kind: K }>[] = [];
    for (const b of this.batches) for (const w of b.writes) if (w.kind === kind) out.push(w as Extract<DirectoryWrite, { kind: K }>);
    return out;
  }
}
