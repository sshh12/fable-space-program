/**
 * WHAT THE WRITER KEEPS OF ITS INTERVAL (server/db/store.ts `PgStore.arm`): THE RESERVE, BUILT FROM WHAT IS MEASURED
 * ON THIS HOST (the lead's decision of 2026-12-08 on `tail`'s red, builder 15's item 2).
 *
 * A batch may be `intervalMs` old (250) when it is durable, counted from its hand-over, and the batch holds the step
 * of one control tick besides: the writer's line is a batch's age when durable at most `intervalMs` less a control
 * tick (216.67 ms). The writer's turn is a timer armed for `intervalMs - reserve - age`; the age when durable is that,
 * plus how late the timer fired, plus the commit. So the reserve must hold A CONTROL TICK, THE COMMIT AND THE TIMER'S
 * LATENESS:
 *
 *   measured = control tick + THE LARGEST of the recent commits + p99 of the recent lateness of the writer's own turns
 *   floor    = the margin of the setting (`BATCH_MARGIN_MS`, 50: a control tick and 16.7 ms of a timer's grain) +
 *              p95 of the last 64 commits - THE RESERVE AS IT WAS until this file
 *   reserve  = min(cap, max(floor, measured)),   cap = half the interval (125 ms), as before
 *
 * THE COMMIT AT ITS LARGEST, NOT A PERCENTILE (the lead's decision of 2026-12-08 on builder 17's miss 1: `tail`'s p99
 * green in both shapes from some 1,300 ages, its LARGEST age red by one event each time, 253 and 259 ms against the
 * 250 a player may lose - one commit of 25 ms where the commits' p99 was 7): A PROMISE ABOUT THE WORST IS KEPT BY
 * RESERVING FOR THE WORST SEEN. The window is the last `RESERVE_WINDOW` commits (some 30 s of the writer's four a
 * second): one slow commit raises the reserve until it has left the window, and the writer turns that much sooner
 * (fewer batches a transaction, more transactions a second) meanwhile. The timer's lateness stays at its 99th
 * percentile (the second largest of 128: one stray pass moves nothing).
 *
 * ON A HOST WHOSE TIMERS ARE EXACT (lateness about 1 ms: a Linux container) `measured` is under the floor (33.3 +
 * the commits' p99 + 1 against 50 + their p95) and the writer keeps what it kept before, to the bit: its
 * transactions begin when they did and the write rate does not change. On a host whose timer is late by its grain
 * (this Windows host: 0 to 15.6 ms on an idle loop, more where a pass or a spawn holds the thread) `measured` is over
 * it, and the turn begins that much sooner. The lateness is MEASURED AT START (`probeTimerLateness`, seeded before
 * the first turn) and KEPT CURRENT (every turn of the writer says how late it fired); the measured windows are the
 * last 128 samples, so their 99th percentile is the second largest: one stray pass moves nothing, two in half a
 * minute do, and the reserve comes back down as they leave the window.
 *
 * A writer with no margin stated (`marginMs` null: a store of a suite whose interval is the wait for a turn alone)
 * keeps the commits' 95th percentile and nothing measured, as before.
 */

/** The samples a measured percentile is taken of (the newest; the 99th is then the second largest). */
export const RESERVE_WINDOW = 128;
/** The commits the floor's 95th percentile is taken of (the reserve as it was). */
const FLOOR_WINDOW = 64;

export interface ReserveOptions {
  /** The age a batch may reach before it is durable, ms (`BATCH_MS`, 250). */
  intervalMs: number;
  /** The margin of the setting (`BATCH_MARGIN_MS`, 50): with the commits' 95th percentile, the floor. Null: none stated, nothing measured. */
  marginMs: number | null;
  /** The control tick whose step a batch holds, ms (the contract's: 4 ticks of 120 a second). */
  tickMs: number;
}

/** The reserve and its parts, ms (for /ops.json and a suite's report). */
export interface ReserveParts {
  reserveMs: number;
  floorMs: number;
  measuredMs: number;
  capMs: number;
  commitP95: number;
  commitP99: number;
  /** The largest commit of the window (`RESERVE_WINDOW`), ms: the commit's share of `measuredMs`. */
  commitMax: number;
  lateP99: number;
  /** How many lateness samples the window holds, and how many of them came from the probe at start. */
  lateSamples: number;
  probed: number;
}

const pct = (sorted: readonly number[], q: number): number => (sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!);
const sorted = (xs: readonly number[]): number[] => [...xs].sort((a, b) => a - b);

export class WriterReserve {
  private readonly commits: number[] = [];
  private readonly lates: number[] = [];
  /** The probe's samples still in the window. */
  private probed = 0;

  constructor(private readonly o: ReserveOptions) {}

  /** A transaction's commit, ms. */
  commit(ms: number): void {
    this.commits.push(ms);
    if (this.commits.length > RESERVE_WINDOW) this.commits.shift();
  }

  /** How late one turn of the writer's timer fired past the delay it was armed for, ms (never counted under 0). */
  late(ms: number): void {
    this.lates.push(Math.max(0, ms));
    if (this.lates.length > RESERVE_WINDOW) {
      this.lates.shift();
      if (this.probed > 0) this.probed--;
    }
  }

  /** The lateness of the host's timers measured at start (`probeTimerLateness`): the window's first samples, until the writer's turns replace them. */
  seed(lateness: readonly number[]): void {
    for (const ms of lateness.slice(-RESERVE_WINDOW)) this.late(ms);
    this.probed = Math.min(this.lates.length, lateness.length, RESERVE_WINDOW);
  }

  parts(): ReserveParts {
    const commitP95 = pct(sorted(this.commits.slice(-FLOOR_WINDOW)), 0.95);
    const all = sorted(this.commits);
    const commitP99 = pct(all, 0.99);
    const commitMax = all.length === 0 ? 0 : all[all.length - 1]!;
    const lateP99 = pct(sorted(this.lates), 0.99);
    const capMs = this.o.intervalMs / 2;
    if (this.o.marginMs === null) return { reserveMs: Math.min(capMs, commitP95), floorMs: commitP95, measuredMs: 0, capMs, commitP95, commitP99, commitMax, lateP99, lateSamples: this.lates.length, probed: this.probed };
    const floorMs = this.o.marginMs + commitP95;
    const measuredMs = this.o.tickMs + commitMax + lateP99;
    return { reserveMs: Math.min(capMs, Math.max(floorMs, measuredMs)), floorMs, measuredMs, capMs, commitP95, commitP99, commitMax, lateP99, lateSamples: this.lates.length, probed: this.probed };
  }

  /** What the writer keeps of the interval, ms. */
  reserveMs(): number {
    return this.parts().reserveMs;
  }
}

/**
 * THE HOST'S TIMER, MEASURED: `count` timers armed at once for 1, 2, ... `count` times `stepMs` (5 ms: 5 to 160 ms,
 * the order of the writer's own delays), each one's lateness past its delay, ms. Resolves when the last has fired
 * (about `count` x `stepMs` and a grain).
 */
export function probeTimerLateness(count = 32, stepMs = 5): Promise<number[]> {
  const t0 = performance.now();
  return Promise.all(
    Array.from({ length: count }, (_, i) => {
      const delay = (i + 1) * stepMs;
      return new Promise<number>((resolve) => setTimeout(() => resolve(performance.now() - t0 - delay), delay));
    }),
  );
}
