/**
 * THE CLIENT MEETING THE PILE (review 1 of netcode-client, finding 5). Since contact-docking's 57c41887 an
 * authoritative island WELDS touching debris when a step's contact pairs are over its budget: on the wire the
 * welded piece's `remove` and the other piece's `replace` (it now has both pieces' parts), and should the two
 * part again a tick or a few later, a `split` that brings the piece back under the id it had.
 *
 * WHAT A WELD IS IN THE PICTURE (stated here and in tests/net/client/harness/world.ts, `Bot.rejoined`): two pieces
 * of wreckage become one body. The body that takes the other gains its parts, the vessel that was welded is
 * gone, and if the server splits them again the piece is back. NONE OF IT IS A REVERSAL, AND NOTHING VANISHES:
 * no frame draws fewer parts than the server's island holds at its tick and held through the second before, in
 * whichever body. The zero-reversal harness counted a weld as "pieces rejoined" and a weld that was split again
 * as "a vessel drawn again"; it now holds the pieces on screen against what the server's island did (a join and
 * an absence the server made are the server's) and counts the parts.
 *
 * WHY "THROUGH THE SECOND BEFORE" (found by the thousand seeds on 039f659d, where the count was held at the tick
 * alone: seeds 66 and 123, staging behind a stalled link): the one thing that ADDS parts to an island is a
 * fairing jettisoned into its panels, by the pilot's own stage; a structural command is shown where the
 * server's answer says (the presentation rule: a re-time), and behind a stall the answer comes after the
 * picture has drawn the tick. Those frames drew the fairing whole where the server held four panels: nothing
 * that was drawn is gone. They are counted apart (`partsLate`), not held.
 *
 * THE SCENE: seed 1116 of the zero-reversal line (the review's: a staging break-up at 0 ms whose wreck welds
 * twice and is split again within ticks), seed 450 (builder 7's budget seed: a weld of three pieces) and seed
 * 66 (a stage behind a stalled link at 150 ms).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { faultsOf, reversalRun, runOf, type RunResult } from '../../net/client/harness/reversalRuns';
import { library } from '../../net/client/harness/world';

let defs: DefLibrary;
const runs = new Map<number, RunResult>();

beforeAll(async () => {
  defs = await library();
  for (const seed of [1116, 450, 66]) runs.set(seed, await reversalRun(defs, seed));
}, 300_000);

const lineOf = (r: RunResult): string =>
  `seed ${r.seed} (${r.kind} at ${r.profile}): the server welded ${r.pile!.welded} time(s), ${r.pile!.returned} welded piece(s) came back under their id (the soonest ${r.pile!.soonestReturnTicks} ticks after its end); ON SCREEN: pieces rejoined that the server had not welded ${r.rejoined}, vessels the server held that vanished and came back ${r.reappeared}, frames with fewer parts than the server's island ${r.partsMissing}; reversals ${r.reversals}; ${JSON.stringify(r.pieceFaults)}`;

describe('the client meeting the pile', () => {
  it('seed 1116: the wreck welds, and a weld is split again within a few ticks; on screen no piece rejoins that the server did not weld, no vessel the server holds vanishes, AND NO PART IS MISSING IN ANY FRAME; nothing is reversed', () => {
    const r = runs.get(1116)!;
    console.log(`[pile] ${lineOf(r)}`);
    expect(`${runOf(1116).kind}/${runOf(1116).profile}`).toBe('staging/rtt0');
    // THE CASE IS ONE: welds, and one that the server split again at once.
    expect(r.pile!.welded, lineOf(r)).toBeGreaterThanOrEqual(2);
    expect(r.pile!.returned, lineOf(r)).toBeGreaterThanOrEqual(1);
    expect(r.pile!.soonestReturnTicks, lineOf(r)).toBeLessThanOrEqual(8);
    // THE PICTURE.
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(r.reversals, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });

  it('seed 450: three pieces are welded into one in one tick; the body that takes them gains their parts in the frame of that tick and nothing else of the line is touched', () => {
    const r = runs.get(450)!;
    console.log(`[pile] ${lineOf(r)}`);
    expect(r.pile!.welded, lineOf(r)).toBeGreaterThanOrEqual(1);
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });

  it('seed 66: a stage behind a stalled link is shown where the server\'s answer says; the frames between drew the fairing whole where the server held its panels (counted apart), and no part that was drawn is missing in any frame', () => {
    const r = runs.get(66)!;
    console.log(`[pile] ${lineOf(r)}; frames without parts the server's island had gained within the second before ${r.partsLate}; structural commands re-timed ${r.retimed}`);
    expect(`${runOf(66).kind}/${runOf(66).profile}`).toBe('staging/rtt150-stalls');
    // THE CASE IS ONE: a structural command was shown later than the tick the server made it at, and frames drew the tick without it.
    expect(r.retimed, lineOf(r)).toBeGreaterThan(0);
    expect(r.partsLate!, lineOf(r)).toBeGreaterThan(0);
    expect(r.partsLate!, lineOf(r)).toBeLessThan(60);
    // THE PICTURE.
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.reversals, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });
});
