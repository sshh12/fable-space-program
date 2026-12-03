/**
 * THE CLIENT MEETING THE PILE (review 1 of netcode-client, finding 5). Since contact-docking's 57c41887 an
 * authoritative island WELDS touching debris when a step's contact pairs are over its budget: on the wire the
 * welded piece's `remove` and the other piece's `replace` (it now has both pieces' parts), and should the two
 * part again a tick or a few later, a `split` that brings the piece back under the id it had.
 *
 * WHAT A WELD IS IN THE PICTURE (stated here and in tests/net/client/harness/world.ts, `Bot.rejoined`): two pieces
 * of wreckage become one body. The body that takes the other gains its parts, the vessel that was welded is
 * gone, and if the server splits them again the piece is back. NONE OF IT IS A REVERSAL, AND NOTHING VANISHES:
 * every part the server's island holds at a tick is drawn in the frame of that tick, in whichever body. The
 * zero-reversal harness counted a weld as "pieces rejoined" and a weld that was split again as "a vessel drawn
 * again"; it now holds the pieces on screen against what the server's island did (a join and an absence the
 * server made are the server's) and counts the parts.
 *
 * THE SCENE: seed 1116 of the zero-reversal line (the review's: a staging break-up at 0 ms whose wreck welds
 * twice and is split again within ticks) and seed 450 (builder 7's budget seed: a weld of three pieces).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { faultsOf, reversalRun, runOf, type RunResult } from '../../net/client/harness/reversalRuns';
import { library } from '../../net/client/harness/world';

let defs: DefLibrary;
const runs = new Map<number, RunResult>();

beforeAll(async () => {
  defs = await library();
  for (const seed of [1116, 450]) runs.set(seed, await reversalRun(defs, seed));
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
});
