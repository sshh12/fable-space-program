/**
 * THE RING ACROSS A WELD AND THE LATER BREAK, AT THE CLIENT'S LEVEL (the lead's word on contact-docking's 3a66d9f1:
 * "a correction that rewinds across a weld and across the later break"; the island's own ring across weld, break
 * and weld is proven on the island's side, tests/unit/docking/islandBytes.test.ts).
 *
 * Since 3a66d9f1 an island's SHAPE states the ids a weld retired (`IslandShape.retired`), and a piece that breaks
 * off a welded body is issued an id of its own generation from the members and the retired ids of that moment.
 * The session's ring is the island's state copy (`stateCopier` of src/client/net/replica.ts): a state restores
 * into the island that stands when its shape is the state's, and through the bytes of its shape when it is not
 * (`sameIslandShape`, which reads the retired ids too). So a correction that takes the replica back to a tick
 * BEFORE a weld must put back the members AND the retired ids of that tick, and the replay must then make the
 * weld and the break again with the ids the server issued: a retired set that stayed would issue the broken
 * piece another generation, and the server's operations would name a member the replica has not.
 *
 * THE SCENE: seed 1116 of the zero-reversal line (a staging break-up at 0 ms whose wreck welds and breaks again a
 * tick later), flown once to learn where the server's island welds and breaks, and once more with ONE POSE OF
 * THE SERVER FED LATE: the pilot's craft as the last key before the first weld stated it, 5 cm aside, given to
 * the replica once the piece that broke off is on screen. The replica restores the state of that key's tick and
 * replays to where it stood: across the weld and across the break.
 *
 * RED SINCE THE CANONICAL CUT (builder 12, a4b47578; on 907af177 with the host's cut, fde74d64): THE SCENE IS GONE - seed
 * 1116's welded body no longer breaks again (the pilot flies by the picture, and the picture lands by the cut: the
 * staging comes at other ticks, the pile is another). Searched at 907af177, seeds 1100 to 1199
 * (`out/scratch/netcode-client/b12/rev-stated-1100-907af177.jsonl`): 1116 and 1149 weld; 1149's welded body breaks again
 * (two RCS pods at ..900384) and the session never draws those pieces. The case says which (the pieces after the weld, the
 * ones drawn) and is not given another seed here: the successor's.
 */
import { describe, expect, it } from 'vitest';
import type { IslandKeyMessage } from '@/core/contracts/net';
import { faultsOf, reversalRun, type RunResult } from '../../net/client/harness/reversalRuns';
import { contactSettings } from '../../net/client/harness/server';
import { library } from '../../net/client/harness/world';

const SEED = 1116;

interface Seen {
  tick: number;
  rollbacks: number;
  deepest: number;
  members: string[];
  retired: string[];
  resync: string | null;
}

describe(`the session's ring across a weld and the later break (${contactSettings().compact ? 'the compact stream' : 'the stated-pose stream'})`, () => {
  it('seed 1116: a pose of a tick before the first weld, fed after the welded body broke again, takes the replica back across both; it stands again with the members and the retired ids it had, the broken piece under the generation the server issued, and the island is never asked for', async () => {
    const defs = await library();
    // THE FIRST FLIGHT: where the server's island welds, and where a welded body breaks again.
    const first: RunResult = await reversalRun(defs, SEED);
    const weldAt = Math.min(...first.pile!.weldTicks!);
    // (The pieces that broke off after the weld, in order: the case takes the first the second flight draws and holds.)
    const broken = first.pile!.pieces!.filter((p) => p.tick > weldAt).sort((a, b) => a.tick - b.tick);
    expect(first.pile!.retired!.length).toBeGreaterThanOrEqual(1);
    expect(broken.length, 'a welded body breaks again').toBeGreaterThan(0);
    let piece = broken[0]!;

    // THE SECOND FLIGHT, the same to that point, with the late pose.
    const got: { key: IslandKeyMessage | null; before: Seen | null; after: Seen | null; fedKeyTick: number } = { key: null, before: null, after: null, fedKeyTick: NaN };
    const seenDrawn = new Set<string>();
    const second = await reversalRun(defs, SEED, {
      watch: (_world, bot) => {
        const replica = bot.session.replica;
        const seen = (): Seen => ({
          tick: replica.tick,
          rollbacks: replica.stats.rollbacks,
          deepest: replica.stats.deepest,
          members: replica.island!.members.map((m) => m.vessel.id).sort(),
          retired: [...replica.island!.retiredIds()].sort(),
          resync: replica.needsResync,
        });
        return (tick) => {
          const held = replica.heldKey;
          if (got.before === null && held !== null && held.tick < weldAt) got.key = held;
          // (The piece that broke off is on screen, and a few frames have gone: the weld and the break are behind the replica.)
          for (const p of broken) if (bot.drawnIds.has(p.id)) seenDrawn.add(`${p.id}@${replica.island!.member(p.id) !== null ? 'member' : 'gone'}`);
          const drawn = got.before === null ? broken.find((p) => bot.drawnIds.has(p.id) && tick > p.tick + 12 && replica.island!.member(p.id) !== null) : undefined;
          if (got.before === null && got.key !== null && drawn !== undefined) {
            piece = drawn;
            // (The first member the key stated: its pose at the key's tick, 5 cm aside.)
            const v = got.key.vessels[0]!;
            got.before = seen();
            got.fedKeyTick = got.key.tick;
            replica.pose(got.key.tick, v.slot, { x: v.pos.x + 0.05, y: v.pos.y, z: v.pos.z }, v.vel, v.att, v.rate);
          } else if (got.before !== null && got.after === null && tick > got.before.tick) got.after = seen();
        };
      },
    });
    const { before, after, fedKeyTick } = got;
    expect(before, `the pose was fed (a key before the weld held: ${got.key !== null}; the first weld ${weldAt}; the pieces after it ${JSON.stringify(broken)}; drawn ${JSON.stringify([...seenDrawn])})`).not.toBeNull();
    expect(after, 'a frame was drawn after it').not.toBeNull();
    console.log(
      `[weld ring] seed ${SEED}: the first weld at tick ${weldAt}, "${piece.id}" broke off "${piece.from}" at ${piece.tick}; the pose of tick ${fedKeyTick} fed with the replica at ${before!.tick} (${before!.tick - fedKeyTick} ticks back, ${weldAt - fedKeyTick} before the weld); rollbacks ${before!.rollbacks} -> ${after!.rollbacks}, the deepest ${before!.deepest} -> ${after!.deepest} ticks; members ${after!.members.length}, retired ${JSON.stringify(after!.retired)}; resyncs asked ${first.resyncsAsked} in the first flight, ${second.resyncsAsked} in the second; faults ${JSON.stringify(faultsOf(second))}`,
    );
    // THE CASE IS ONE: the pose is of a tick before the weld, and the replica stood past the break when it was fed.
    expect(fedKeyTick).toBeLessThan(weldAt);
    expect(before!.tick).toBeGreaterThan(piece.tick);
    expect(before!.members).toContain(piece.id);
    expect(before!.retired.length).toBeGreaterThanOrEqual(1);
    // THE REWIND: one restore more, at least as deep as from where the replica stood back to the pose's tick.
    expect(after!.rollbacks).toBeGreaterThan(before!.rollbacks);
    expect(after!.deepest).toBeGreaterThanOrEqual(before!.tick - fedKeyTick);
    // IT STANDS AGAIN AS IT STOOD: the same members (the broken piece under the generation the server issued), the same
    // retired ids, and no island asked for.
    expect(after!.members).toEqual(before!.members);
    expect(after!.retired).toEqual(before!.retired);
    expect(after!.resync).toBeNull();
    expect(second.resyncsAsked).toBe(first.resyncsAsked);
    // AND THE FLIGHT HOLDS ITS LINE TO THE END: nothing reversed, no piece rejoined or vanished, no part missing or drawn
    // twice, no retired id drawn again.
    expect(second.pile!.retired).toEqual(first.pile!.retired);
    expect(second.pile!.retiredDrawnAfter).toEqual([]);
    expect(second.rejoined).toBe(0);
    expect(second.reappeared).toBe(0);
    expect(second.partsMissing).toBe(0);
    expect(second.partsDoubled).toBe(0);
    expect(second.reversals).toBe(0);
    expect(faultsOf(second)).toEqual([]);
  }, 300_000);
});
