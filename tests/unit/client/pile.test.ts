/**
 * THE CLIENT MEETING THE PILE (review 1 of netcode-client, finding 5). Since contact-docking's 57c41887 an
 * authoritative island WELDS touching debris when a step's contact pairs are over its budget: on the wire the
 * welded piece's `remove` (reason 'removed') directly followed by the other piece's `replace` at the same tick
 * (it now has both pieces' parts). Since contact-docking's 3a66d9f1 A WELD RETIRES THE WELDED PIECE'S ID: should
 * the two part again, the piece that breaks off is a new vessel under an id of its own generation
 * (`alpha~vela-2v~2`), and the retired id is never borne again, by the server or by a replica.
 *
 * WHAT A WELD IS IN THE PICTURE (stated here and in tests/net/client/harness/world.ts, `Bot.rejoined`): two pieces
 * of wreckage become one body, AND THE TWO OPERATIONS ARE ONE EVENT: the body that takes the other gains its
 * parts in the frame in which the welded vessel is gone, and no frame stands between the two (which would draw
 * the welded piece's parts in neither body, or in both). The welded vessel's id is not drawn again. If the
 * server breaks the body again the piece is on screen under its new id from the tick it came into being. NONE
 * OF IT IS A REVERSAL, AND NOTHING VANISHES OR IS DRAWN TWICE: no frame draws fewer parts than the server's
 * island holds at its tick and held through the second before, nor more than it held through that second.
 *
 * WHAT THE CASE WAS BEFORE 3a66d9f1 (the lead's word): "a welded piece came back under its id at least once" was
 * the case's own precondition, AND THAT WAS THE FAULT ITSELF: one id for two craft. It is restated to what is
 * now true and stronger.
 *
 * WHY "THROUGH THE SECOND BEFORE" (found by the thousand seeds on 039f659d, where the count was held at the tick
 * alone: seeds 66 and 123, staging behind a stalled link): the one thing that ADDS parts to an island is a
 * fairing jettisoned into its panels, by the pilot's own stage; a structural command is shown where the
 * server's answer says (the presentation rule: a re-time), and behind a stall the answer comes after the
 * picture has drawn the tick. Those frames drew the fairing whole where the server held four panels: nothing
 * that was drawn is gone. They are counted apart (`partsLate`), not held.
 *
 * THE SCENE: seed 1116 of the zero-reversal line (the review's: a staging break-up at 0 ms whose wreck welds
 * twice and is broken again within ticks), seed 171 (a weld of three pieces behind 300 ms, broken again four
 * seconds later) and seed 66 (a stage behind a stalled link at 150 ms).
 *
 * THE SCENE OF THE SECOND CASE CHANGED AND THE LAW DID NOT (the lead's word on contact-docking's 78693abb). It was
 * seed 450, builder 7's budget seed: its wreck welded only because a part a collision named destroyed flew on
 * in a cut-off piece and bounced on a clamp for five seconds (the fault 78693abb cured: what the event says
 * destroyed IS destroyed). On that tree seed 450 welds nothing. EVERY CASE ASSERTS ITS SCENE FIRST, BY ITS COUNT
 * (the server welded; an id was retired; a welded body was broken again where the case needs it): a wreck that
 * the simulation changes fails there and says so, and the picture's assertions are never vacuous.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { faultsOf, reversalRun, runOf, type RunResult } from '../../net/client/harness/reversalRuns';
import { library } from '../../net/client/harness/world';

let defs: DefLibrary;
const runs = new Map<number, RunResult>();

beforeAll(async () => {
  defs = await library();
  for (const seed of [1116, 171, 66]) runs.set(seed, await reversalRun(defs, seed));
}, 300_000);

const lineOf = (r: RunResult): string =>
  `seed ${r.seed} (${r.kind} at ${r.profile}): the server welded ${r.pile!.welded} time(s) and retired ${JSON.stringify(r.pile!.retired)}; ${r.pile!.brokeOff} piece(s) broke off a body a weld had made (the soonest ${r.pile!.soonestBreakTicks} ticks after the weld): ${JSON.stringify(r.pile!.pieces)}; a retired id borne again on the server ${r.pile!.retiredBorneAgain} time(s), drawn again on screen ${JSON.stringify(r.pile!.retiredDrawnAfter)}; ON SCREEN: pieces rejoined that the server had not welded ${r.rejoined}, vessels the server held that vanished and came back ${r.reappeared}, frames with fewer parts than the server's island ${r.partsMissing}, with more ${r.partsDoubled}; reversals ${r.reversals}; ${JSON.stringify(r.pieceFaults)}`;

describe('the client meeting the pile', () => {
  it('seed 1116: the wreck welds, and a welded body is broken again within a few ticks; A RETIRED ID NEVER RETURNS, the piece that breaks off is on screen under a NEW id of its generation, THE WELD IS ONE EVENT IN THE PICTURE (no part missing and none drawn twice in any frame); nothing is reversed', () => {
    const r = runs.get(1116)!;
    console.log(`[pile] ${lineOf(r)}`);
    expect(`${runOf(1116).kind}/${runOf(1116).profile}`).toBe('staging/rtt0');
    const pile = r.pile!;
    // THE CASE IS ONE: welds, each of which retired an id, and a body a weld had made that the server broke again at once.
    expect(pile.welded, lineOf(r)).toBeGreaterThanOrEqual(2);
    expect(pile.retired!.length, lineOf(r)).toBeGreaterThanOrEqual(2);
    expect(pile.brokeOff, lineOf(r)).toBeGreaterThanOrEqual(1);
    expect(pile.soonestBreakTicks, lineOf(r)).toBeLessThanOrEqual(8);
    // A RETIRED ID NEVER RETURNS: no member of the server's island bears one again, and the picture draws none of them
    // in a frame of a tick more than a second after its weld (a weld is shown when its operations arrive).
    expect(pile.retiredBorneAgain, lineOf(r)).toBe(0);
    expect(pile.retiredDrawnAfter, lineOf(r)).toEqual([]);
    // THE PIECE THAT BREAKS OFF BEARS A NEW ID WITH A GENERATION (the island's rule: `<retired id>~<n>`, n from 2, when
    // the id the vessel package derives for it is retired), and it is ON SCREEN under that id, from no tick before the
    // one it came into being at.
    const reborn = pile.pieces!.filter((p) => pile.retired!.some((id) => p.id.startsWith(`${id}~`) && /^[0-9]+$/.test(p.id.slice(id.length + 1)) && Number(p.id.slice(id.length + 1)) >= 2));
    expect(reborn.length, lineOf(r)).toBeGreaterThanOrEqual(1);
    const shown = reborn.filter((p) => p.drawnFirst !== null);
    expect(shown.length, lineOf(r)).toBeGreaterThanOrEqual(1);
    for (const p of shown) expect(p.drawnFirst!, lineOf(r)).toBeGreaterThanOrEqual(p.tick);
    // THE PICTURE: the weld's two operations are one event (no frame between them: none with parts missing, none with
    // parts drawn twice), no piece rejoins that the server did not weld, no vessel the server holds vanishes.
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(r.partsDoubled, lineOf(r)).toBe(0);
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.reversals, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });

  it('seed 171, behind 300 ms: three pieces are welded into one in one tick and one breaks off again seconds later; the body that takes them gains their parts with the weld, their ids are retired and not drawn again, the piece that breaks off is on screen under a new id from its tick, and nothing else of the line is touched', () => {
    const r = runs.get(171)!;
    console.log(`[pile] ${lineOf(r)}`);
    expect(`${runOf(171).kind}/${runOf(171).profile}`).toBe('staging/rtt300');
    // THE SCENE, FIRST, BY ITS COUNT: a weld that ended two ids, and a body a weld had made that was broken again.
    expect(r.pile!.welded, lineOf(r)).toBeGreaterThanOrEqual(1);
    expect(r.pile!.retired!.length, lineOf(r)).toBeGreaterThanOrEqual(2);
    expect(r.pile!.brokeOff, lineOf(r)).toBeGreaterThanOrEqual(1);
    // THE PICTURE.
    for (const p of r.pile!.pieces!) if (p.drawnFirst !== null) expect(p.drawnFirst, lineOf(r)).toBeGreaterThanOrEqual(p.tick);
    expect(r.pile!.pieces!.some((p) => p.drawnFirst !== null), lineOf(r)).toBe(true);
    expect(r.pile!.retiredBorneAgain, lineOf(r)).toBe(0);
    expect(r.pile!.retiredDrawnAfter, lineOf(r)).toEqual([]);
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(r.partsDoubled, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });

  it("seed 66: a stage behind a stalled link is shown where the server's answer says; the frames between drew the fairing whole where the server held its panels (counted apart), and no part that was drawn is missing in any frame", () => {
    const r = runs.get(66)!;
    console.log(`[pile] ${lineOf(r)}; frames without parts the server's island had gained within the second before ${r.partsLate}; structural commands re-timed ${r.retimed}`);
    expect(`${runOf(66).kind}/${runOf(66).profile}`).toBe('staging/rtt150-stalls');
    // THE CASE IS ONE: a structural command was shown later than the tick the server made it at, and frames drew the tick without it.
    expect(r.retimed, lineOf(r)).toBeGreaterThan(0);
    expect(r.partsLate!, lineOf(r)).toBeGreaterThan(0);
    expect(r.partsLate!, lineOf(r)).toBeLessThan(60);
    // THE PICTURE.
    expect(r.partsMissing, lineOf(r)).toBe(0);
    expect(r.partsDoubled, lineOf(r)).toBe(0);
    expect(r.rejoined, lineOf(r)).toBe(0);
    expect(r.reappeared, lineOf(r)).toBe(0);
    expect(r.reversals, lineOf(r)).toBe(0);
    expect(faultsOf(r), lineOf(r)).toEqual([]);
  });
});
