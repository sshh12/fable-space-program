/**
 * A DELIVERY CUT BETWEEN THE TWO OPERATIONS OF A WELD (builder 11; the cause of builder 10's red in
 * tests/unit/client/lostWord.test.ts, seed 171 on the compact stream: at ..899884 the server's island welded the landing
 * legs into the descent stage - `remove` of the legs, `replace` of the stage with their part - and the 3 kB/s budget cut
 * the delivery between the two, 4.27 s apart; the replica applied the `remove` and drew the descent stage a part short of
 * the server's until the rest came).
 *
 * THE RULE (src/client/net/replica.ts, the header: THE OPERATIONS OF ONE TICK ARE ONE EVENT IN THE PICTURE): the replica
 * applies the operations stamped k only when the stream has come past k (a frame of k or later, an operation or a record
 * of a later stamp, an island sent); until then it stands as if none of them had arrived, and replays from k when the
 * stream comes past it.
 *
 * THE SCENE: seed 1116 of the zero-reversal line (a staging break-up at 0 ms whose wreck welds), flown once to learn the
 * ticks of the server's welds, and once more with THE STREAM CUT RIGHT AFTER THE `remove` OF THE FIRST WELD WHOSE WELDED
 * PIECE THE REPLICA HOLDS when the weld's `replace` arrives (builder 12: under the canonical cut the replica at the first
 * weld, ..796, still stood before the staging that makes the landing legs a piece - its picture the whole craft, 45 parts,
 * waiting for the server's frame of the staging - so that weld's `remove` named a piece it did not hold yet): the weld's
 * `replace` and everything the stream hands after it (operations, records, keys, deltas, control states, `islandSlow`)
 * are held back for `CUT_FRAMES` frames, then handed on in their order. Held, frame by frame through the cut: the welded
 * piece is a member of the replica's island (its parts are somewhere on screen), and the line's own count of the pieces
 * (`Bot.partsMissing`: a frame with fewer parts than the server's island held) is 0 at the end. Red on b4b5bd3a (the
 * replica applied the `remove` it had: the piece gone, its parts on no vessel).
 */
import { describe, expect, it } from 'vitest';
import type { IslandOpMessage } from '@/core/contracts/net';
import { faultsOf, reversalRun, type RunResult } from '../../net/client/harness/reversalRuns';
import { contactSettings } from '../../net/client/harness/server';
import { library } from '../../net/client/harness/world';

const SEED = 1116;
/** How many frames the stream is held back for (a quarter of a second at 60 frames a second: under the session's wait for an overdue word, `EVENT_WAIT_MS`). */
const CUT_FRAMES = 15;

describe(`a delivery cut between the two operations of a weld (${contactSettings().compact ? 'the compact stream' : 'the stated-pose stream'})`, () => {
  it(`seed ${SEED}: the weld's replace and everything after it held back ${CUT_FRAMES} frames - the welded piece stays a member of the replica's island through the cut, no frame draws a part fewer than the server held, nothing is reversed and no island is asked for`, async () => {
    const defs = await library();
    // THE FIRST FLIGHT: the tick of the server's first weld.
    const first: RunResult = await reversalRun(defs, SEED);
    const weldTicks = first.pile!.weldTicks!;
    const weldAt = Math.min(...weldTicks);
    expect(Number.isFinite(weldAt), 'the seed welds').toBe(true);

    // THE SECOND FLIGHT, the same, with the stream cut after the weld's `remove`.
    const cut = { welded: null as string | null, at: NaN, startTick: NaN, frames: 0, held: 0, released: false, memberThrough: [] as boolean[], partsThrough: [] as number[] };
    const second = await reversalRun(defs, SEED, {
      watch: (_world, bot) => {
        const replica = bot.session.replica;
        const queue: (() => void)[] = [];
        let holding = false;
        let lastRemove: IslandOpMessage | null = null;
        // Every way the stream reaches the replica, in its order: held while the cut lasts.
        const hold = <A extends unknown[]>(name: 'op' | 'key' | 'pose' | 'controlState' | 'frame' | 'slow' | 'commandEvent'): void => {
          const r = replica as unknown as Record<string, (...args: A) => void>;
          const fn = r[name]!.bind(replica);
          r[name] = (...args: A): void => {
            if (holding) {
              queue.push(() => fn(...args));
              cut.held++;
              return;
            }
            fn(...args);
          };
        };
        for (const name of ['key', 'pose', 'controlState', 'frame', 'slow', 'commandEvent'] as const) hold(name);
        const op = replica.op.bind(replica);
        replica.op = (m) => {
          // (At the first weld whose welded piece the replica holds when the weld's `replace` arrives: a piece the picture
          // does not hold yet - the staging that makes it still waits for the server's frame, as the replica that lands by
          // the canonical cut stood at seed 1116's first weld, builder 12 - is not one the cut could take out of it.)
          if (!holding && !cut.released && cut.welded === null && weldTicks.includes(m.tick) && m.body.op === 'replace' && lastRemove !== null && lastRemove.tick === m.tick && replica.island?.member(lastRemove.vesselId) != null) {
            // THE CUT: the weld's `remove` is in, its `replace` and everything after it wait.
            holding = true;
            cut.welded = lastRemove.vesselId;
            cut.startTick = replica.tick;
            cut.at = m.tick;
          }
          if (holding) {
            queue.push(() => op(m));
            cut.held++;
            return;
          }
          lastRemove = m.body.op === 'remove' ? m : null;
          op(m);
        };
        return () => {
          if (!holding) return;
          cut.frames++;
          // (The welded piece, and every part on screen, as the frame drew them: the `remove` is in the log, its `replace` is not.)
          cut.memberThrough.push(replica.island!.member(cut.welded!) !== null);
          cut.partsThrough.push(replica.island!.members.reduce((n, x) => n + x.vessel.parts.length, 0));
          if (cut.frames < CUT_FRAMES) return;
          holding = false;
          cut.released = true;
          for (const call of queue.splice(0)) call();
        };
      },
    });
    const line = `seed ${SEED}: the server's welds at ticks ${[...new Set(weldTicks)].join(', ')} (the first ${weldAt}); the cut at the weld of tick ${cut.at}, after the remove of "${cut.welded}" with the replica at ${cut.startTick}, ${cut.frames} frames, ${cut.held} calls held; the welded piece a member through the cut ${JSON.stringify(cut.memberThrough)}, the replica's parts ${JSON.stringify(cut.partsThrough)}; partsMissing ${second.partsMissing}, partsDoubled ${second.partsDoubled}, rejoined ${second.rejoined}, reappeared ${second.reappeared}, reversals ${second.reversals}, resyncs asked ${second.resyncsAsked} (the first flight ${first.resyncsAsked}); faults ${JSON.stringify(faultsOf(second))}`;
    console.log(`[weld cut] ${line}`);
    // THE CASE IS ONE: the cut fell between the weld's two operations, and frames were drawn through it.
    expect(cut.welded, line).not.toBeNull();
    expect(cut.released, line).toBe(true);
    expect(cut.frames, line).toBe(CUT_FRAMES);
    // THROUGH THE CUT: the welded piece is not taken out before its parts are in the other.
    expect(cut.memberThrough.every((x) => x), line).toBe(true);
    // AND THE LINE: no frame with a part fewer than the server held, nothing reversed, no island asked for.
    expect(second.partsMissing, line).toBe(0);
    expect(second.reversals, line).toBe(0);
    // (No island asked for that the flight without the cut did not ask for: on the stated-pose stream the island is asked for
    // where its known fault takes it, and the cut moves the stream's timing - 3 against 4 at a4b47578.)
    expect(second.resyncsAsked, line).toBeLessThanOrEqual(first.resyncsAsked);
    expect(second.rejoined, line).toBe(0);
    expect(second.reappeared, line).toBe(0);
  }, 300_000);
});
