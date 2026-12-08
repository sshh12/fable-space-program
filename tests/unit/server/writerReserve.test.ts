/**
 * WHAT THE WRITER KEEPS OF ITS INTERVAL, BUILT FROM WHAT IS MEASURED (server/db/reserve.ts `WriterReserve`; the
 * lead's decisions of 2026-12-08 on `tail`'s red, and on builder 17's miss 1): a control tick + THE LARGEST COMMIT OF
 * THE WINDOW + the 99th percentile of the lateness of the writer's own turns, never less than the margin of the
 * setting and the commits' 95th percentile (the reserve as it was: the floor), never more than half the interval.
 *
 *   EXACT TIMERS      a host whose turns fire within a millisecond keeps what it kept before, to the bit
 *   A LATE TIMER      the reserve grows by the lateness over what the floor's grain held
 *   SHRINKS BACK      once the late turns have left the window, back to the floor
 *   NEVER UNDER       whatever is measured (nothing, zeros, a timer early by a rounding), never under the floor
 *   CAPPED            a host whose turns are very late: half the interval
 *   ONE STRAY TURN    one turn late by a spawn's pass among 128 moves nothing (the 99th is the second largest)
 *   THE WORST COMMIT  ONE slow commit among 128 is reserved for, whole, until it has left the window
 *   THE PROBE         the host's timer measured at start: a sample a timer, each at or past its delay (not timed)
 *
 * The numbers are the store's own (a series of commits and lateness given), no clock is read but the probe's.
 */
import { describe, expect, it } from 'vitest';
import { probeTimerLateness, RESERVE_WINDOW, WriterReserve } from '../../../server/db/reserve';

const TICK = 1000 / 30;
const make = (marginMs: number | null = 50): WriterReserve => new WriterReserve({ intervalMs: 250, marginMs, tickMs: TICK });
/** The reserve as it was until server/db/reserve.ts: the margin and the 95th percentile of the last 64 commits, at most half the interval. */
function asItWas(commits: readonly number[], marginMs = 50): number {
  const recent = commits.slice(-64).sort((a, b) => a - b);
  const commit = recent.length === 0 ? 0 : recent[Math.min(recent.length - 1, Math.floor(recent.length * 0.95))]!;
  return Math.min(125, marginMs + commit);
}
/** Commits of 3 to 9 ms, a slow one in twenty (the stack's: commit p50 3 to 4 ms, p99 7 to 11). */
const commitsOf = (n: number): number[] => Array.from({ length: n }, (_, i) => (i % 20 === 19 ? 9 : 3 + (i % 4)));

describe('the writer\'s reserve, built from what is measured on the host', () => {
  it('EXACT TIMERS: turns within a millisecond keep the reserve as it was, to the bit, at every commit', () => {
    const r = make();
    const commits = commitsOf(300);
    r.seed(Array.from({ length: 32 }, (_, i) => (i % 3) * 0.4));
    for (const [i, c] of commits.entries()) {
      r.commit(c);
      r.late((i % 5) * 0.2);
      expect(r.reserveMs(), `after commit ${i}`).toBe(asItWas(commits.slice(0, i + 1)));
    }
    const p = r.parts();
    expect(p.measuredMs).toBeLessThan(p.floorMs);
  });

  it('A LATE TIMER: the reserve grows by what the turns\' lateness passes the floor\'s grain; ONCE THE LATE TURNS HAVE LEFT THE WINDOW IT IS BACK AT THE FLOOR; NEVER UNDER IT', () => {
    const r = make();
    for (const c of commitsOf(RESERVE_WINDOW)) r.commit(c);
    for (let i = 0; i < RESERVE_WINDOW; i++) r.late(0.5);
    const floor = r.parts().floorMs;
    expect(r.reserveMs()).toBe(floor);
    // THIS HOST'S TIMER: late by 0 to 15.6 ms, and where a pass holds the thread more (builder 15: turns 7 to 20 ms late).
    for (let i = 0; i < RESERVE_WINDOW; i++) r.late((i * 7.3) % 21);
    const late = r.parts();
    expect(late.lateP99).toBeGreaterThan(19);
    expect(late.reserveMs).toBeCloseTo(TICK + late.commitMax + late.lateP99, 9);
    expect(late.reserveMs).toBeGreaterThan(floor + 5);
    // Back to exact turns: as they replace the late ones the reserve comes down, never under the floor, and is the floor once none is left.
    let previous = late.reserveMs;
    for (let i = 0; i < RESERVE_WINDOW; i++) {
      r.late(0.5);
      const now = r.reserveMs();
      expect(now).toBeLessThanOrEqual(previous);
      expect(now).toBeGreaterThanOrEqual(floor);
      previous = now;
    }
    expect(r.reserveMs()).toBe(floor);
  });

  it('NEVER UNDER THE FLOOR, whatever is measured: nothing at all, zeros, a turn early by a rounding (counted as 0); and NO MARGIN STATED: the commits\' 95th percentile alone, nothing measured, as before', () => {
    expect(make().reserveMs()).toBe(50);
    const r = make();
    r.seed([]);
    for (const c of commitsOf(40)) {
      r.commit(c);
      r.late(-0.3);
      expect(r.reserveMs()).toBeGreaterThanOrEqual(r.parts().floorMs);
      expect(r.reserveMs()).toBeGreaterThanOrEqual(50);
    }
    const none = make(null);
    for (const c of commitsOf(100)) {
      none.commit(c);
      none.late(30);
    }
    expect(none.reserveMs()).toBe(asItWas(commitsOf(100), 0));
  });

  it('CAPPED at half the interval: turns late by 200 ms keep 125 ms of the 250', () => {
    const r = make();
    for (const c of commitsOf(64)) r.commit(c);
    for (let i = 0; i < 10; i++) r.late(200);
    expect(r.reserveMs()).toBe(125);
  });

  it('ONE STRAY TURN (a spawn\'s pass of 60 ms on the thread) among 128 moves nothing; two do, until they leave', () => {
    const r = make();
    for (const c of commitsOf(RESERVE_WINDOW)) r.commit(c);
    for (let i = 0; i < RESERVE_WINDOW; i++) r.late(i === 40 ? 60 : 1);
    expect(r.reserveMs()).toBe(r.parts().floorMs);
    r.late(60);
    expect(r.parts().lateP99).toBe(60);
    expect(r.reserveMs()).toBeCloseTo(TICK + r.parts().commitMax + 60, 9);
  });

  it('THE WORST COMMIT OF THE WINDOW IS RESERVED FOR, WHOLE (builder 17\'s tail: one commit of 25 ms where the p99 was 7, the largest age 259 ms): among 128 commits of 3 to 9 ms one of 25 raises the reserve by what it passes the largest of the others, on a late timer and on an exact one; it stays while the commit is in the window and is back where it was once it has left', () => {
    for (const lateMs of [15.6, 0.5]) {
      const r = make();
      for (const c of commitsOf(RESERVE_WINDOW)) r.commit(c);
      for (let i = 0; i < RESERVE_WINDOW; i++) r.late(lateMs);
      const before = r.parts();
      expect(before.commitMax).toBe(9);
      r.commit(25);
      const slow = r.parts();
      // (The percentiles do not see it: the p95 and the p99 are those of the commits around it.)
      expect(slow.commitP99).toBe(before.commitP99);
      expect(slow.commitMax).toBe(25);
      expect(slow.measuredMs).toBeCloseTo(TICK + 25 + lateMs, 9);
      expect(slow.reserveMs, `late by ${lateMs} ms`).toBeCloseTo(Math.max(slow.floorMs, TICK + 25 + lateMs), 9);
      expect(slow.reserveMs).toBeGreaterThan(before.reserveMs);
      // In the window for 127 commits more; gone at the 128th.
      const ordinary = commitsOf(RESERVE_WINDOW);
      for (let i = 0; i < RESERVE_WINDOW - 1; i++) {
        r.commit(ordinary[i]!);
        expect(r.parts().commitMax, `commit ${i} after the slow one`).toBe(25);
      }
      r.commit(ordinary[RESERVE_WINDOW - 1]!);
      expect(r.parts().commitMax).toBe(9);
      expect(r.reserveMs()).toBeCloseTo(before.reserveMs, 9);
    }
  });

  it('THE PROBE AT START: one lateness a timer, none early; seeded, it is the window until the writer\'s turns replace it', async () => {
    const lateness = await probeTimerLateness(16, 5);
    expect(lateness).toHaveLength(16);
    for (const ms of lateness) expect(ms).toBeGreaterThanOrEqual(-1);
    const r = make();
    r.seed(lateness);
    expect(r.parts().lateSamples).toBe(16);
    expect(r.parts().probed).toBe(16);
    for (let i = 0; i < RESERVE_WINDOW; i++) r.late(0);
    expect(r.parts().probed).toBe(0);
    expect(r.parts().lateP99).toBe(0);
  });
});
