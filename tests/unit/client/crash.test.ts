/**
 * THE PICTURE OF A CRASH AT 150 ms (the lead's decision of 2026-12-03; docs/handoff/netcode-client.md, "The
 * picture of a crash"): three seeded runs of the zero-reversal line (tests/net/client/harness/reversalRuns.ts),
 * one of each kind, held to what a player sees.
 *
 * The replica never decides a threshold outcome. Under the island's threshold watch the session lets its
 * picture fall back to where the server's outcomes arrive (`NetSession.drain`), so a craft that meets the
 * ground or falls back on its pad breaks AS THE PICTURE COMES TO THE TICK IT BROKE AT: it does not stand whole
 * for the lead and the way back, and the wreck is not somewhere else (before: 200 to 250 ms whole, then 5 to
 * 14 m away in one frame). A watch that arms as the outcome is made cannot drain: a canopy staged into the
 * flow fails on screen a lead and a way after the server failed it, and nothing moves.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { faultsOf, reversalRun, runOf, type RunResult } from '../../net/client/harness/reversalRuns';
import { library } from '../../net/client/harness/world';

let defs: DefLibrary;
const runs = new Map<number, RunResult>();

/** Seeds 6, 7, 8: the stack falling back on its pad, the capsule overheating, the hard landing, each at 150 ms. */
const SEEDS = [6, 7, 8] as const;

beforeAll(async () => {
  defs = await library();
  for (const seed of SEEDS) runs.set(seed, await reversalRun(defs, seed));
}, 300_000);

const text = (r: RunResult): string => `seed ${r.seed} (${r.kind} at ${r.profile}): ${JSON.stringify(r.crash)}; ${r.corrections} corrections, largest ${r.maxCorrection.toFixed(3)} m, ${r.resynced} RESYNCED; faults ${JSON.stringify(faultsOf(r))}`;

describe('the picture of a crash at 150 ms', () => {
  it('the seeds are the three kinds at 150 ms, and none has a fault of the zero-reversal line', () => {
    expect(SEEDS.map((s) => `${runOf(s).kind}/${runOf(s).profile}`)).toEqual(['staging/rtt150', 'overheat/rtt150', 'landing/rtt150']);
    for (const r of runs.values()) expect(faultsOf(r), text(r)).toEqual([]);
  });

  it.each([6, 8])('seed %i: the craft breaks as the picture comes to the tick it broke at: it neither stands nor jumps, and nothing reads RESYNCED', (seed) => {
    const r = runs.get(seed)!;
    console.log(text(r));
    expect(r.crash, text(r)).not.toBeNull();
    // Within two frames either way of the frame that first drew the tick of the break.
    expect(Math.abs(r.crash!.heldMs), text(r)).toBeLessThanOrEqual(34);
    // Nothing on screen moved by more than half a metre in the frame of the outcome, or in the break-up after it.
    expect(r.crash!.jump, text(r)).toBeLessThan(0.5);
    expect(r.crash!.later, text(r)).toBe(0);
    expect(r.resynced, text(r)).toBe(0);
  });

  it('seed 7, the fallback: a canopy staged into the flow fails a lead and a way after the server failed it, and nothing moves', () => {
    const r = runs.get(7)!;
    console.log(text(r));
    expect(r.crash, text(r)).not.toBeNull();
    expect(r.crash!.type, text(r)).toBe('chuteFailed');
    expect(r.crash!.heldMs, text(r)).toBeGreaterThan(100);
    expect(r.crash!.heldMs, text(r)).toBeLessThanOrEqual(300);
    expect(r.crash!.jump, text(r)).toBeLessThan(0.5);
    expect(r.resynced, text(r)).toBe(0);
  });
});
