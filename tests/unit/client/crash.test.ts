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
import { contactFaultsOf, faultsOf, reversalRun, runOf, type RunResult } from '../../net/client/harness/reversalRuns';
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

  it('seed 8, the hard landing: the craft breaks as the picture comes to the tick it broke at: it neither stands nor jumps, and nothing reads RESYNCED', () => {
    const r = runs.get(8)!;
    console.log(text(r));
    expect(r.crash, text(r)).not.toBeNull();
    // Within two frames either way of the frame that first drew the tick of the break.
    expect(Math.abs(r.crash!.heldMs), text(r)).toBeLessThanOrEqual(34);
    // Nothing on screen moved by more than half a metre in the frame of the outcome, or in the break-up after it.
    expect(r.crash!.jump, text(r)).toBeLessThan(0.5);
    expect(r.crash!.later, text(r)).toBe(0);
    expect(r.resynced, text(r)).toBe(0);
  });

  /**
   * RESTATED BY BUILDER 6 (the lead's word of 2026-12-03 on request netcode-client-2). With vessel contact in the
   * island this scene is no longer a contact-free flight: the stack strikes the clamps it left on the pad, and
   * the pieces of the wreck then lie on each other. CONTACT IS THE SERVER'S ALONE: a replica steps a member as
   * if no other were there and is told the `outcome` of every member that touched another, so a piece that
   * rests in contact moves on the replica between two of its outcomes and is put back by the next (measured on
   * the tree with the pair pass: one such move of 2.2 m, of a piece of the wreck). What the line holds of the
   * scene is what a pilot must not see: the craft standing whole after it broke, HER OWN craft moving, a move
   * of the size that reads RESYNCED, a reversal. How a piece that the server holds at rest in contact is drawn
   * is the "at rest" tell the lead asked the island's builder for (not built: the hand-off, "what is left").
   */
  it('seed 6, the stack falling back on its pad: it breaks as the picture comes to the tick it broke at, the pilot\'s own craft never moves by half a metre, no piece moves by the size that reads RESYNCED', () => {
    const r = runs.get(6)!;
    console.log(text(r));
    expect(r.crash, text(r)).not.toBeNull();
    expect(Math.abs(r.crash!.heldMs), text(r)).toBeLessThanOrEqual(34);
    // In the frame of the first outcome nothing on screen moves by half a metre; in the break-up after it the pilot's own craft does not.
    expect(r.crash!.jump, text(r)).toBeLessThan(0.5);
    expect(r.crash!.ownJump, text(r)).toBeLessThan(0.5);
    expect(r.crash!.ownLargest, text(r)).toBeLessThan(0.5);
    // A PIECE OF THE WRECK MAY BE PUT BACK WHERE THE SERVER HAS IT (contact is the server's), BY WHAT ITS SPEED AND
    // THE LINK EXPLAIN AND NO MORE (the line as the lead restated it on 2026-12-03, `ContactBound`): outside a
    // stall's second never by more than the larger of 5 m and (the speed the correction changed it by) x 0.3 s;
    // the pilot's own craft never by more than half a metre. Nothing reads RESYNCED.
    console.log(`seed 6, the restated line: ${JSON.stringify(r.contact)}`);
    expect(contactFaultsOf(r), text(r)).toEqual([]);
    expect(r.contact!.ownBeyond, text(r)).toBe(0);
    expect(r.contact!.ownBreaksLate, text(r)).toBe(0);
    expect(r.contact!.pieceBeyond, text(r)).toBe(0);
    expect(r.resynced, text(r)).toBe(0);
  });

  /**
   * A FRAME AFTER A CONTACT WHOSE OUTCOME IS UNSENT (builder 7; the cause of the staging resyncs since vessel
   * contact is real: the hand-off's first section). Contact is the server's alone, and a member that touched
   * another is told whole by its `outcome`. The session's downstream budget lets the thirty-odd outcomes of
   * this break-up out over tens of ticks while the frames go on, so a frame states a member where the contact
   * left it BEFORE the session has been sent the outcome that says so: taken as a pose correction it is
   * beyond the island's bounds, and the island is asked for again (three times in this run). THE LINE IS THE
   * SERVER'S CURE (the session layer offers no pose of a member to a session while an outcome of that member
   * is queued and unsent for it; server-persistence, builder 8): no frame names such a member, and the run
   * asks for no island. EXPECTED TO FAIL UNTIL THAT COMMIT IS IN (counted at the replica's door,
   * `watchOutcomeOrder`): the marker goes with it. The client is not adapted to the stream as it is: the
   * outcome wait that tried (3efbd328) is taken out (94200e6c).
   */
  it.fails('seed 6: no frame states a member of which an outcome stamped at or before the frame has not been sent, and the island is never asked for again', () => {
    const r = runs.get(6)!;
    const order = r.outcomeOrder!;
    console.log(`seed 6: ${order.outcomes} outcomes heard, ${order.overtaken} of a member that a frame of the outcome's tick or a later one had stated first (by up to ${order.overtakenByTicks} ticks); ${r.resyncsAsked} resyncs asked: ${r.resyncReasons.join('; ').slice(0, 300)}`);
    expect(order.outcomes).toBeGreaterThan(10);
    expect(order.overtaken, text(r)).toBe(0);
    expect(r.resyncsAsked, text(r)).toBe(0);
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
