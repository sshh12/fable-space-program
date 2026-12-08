Status: resolved (contact-docking builder 20; the answer is under "Resolution" at the end)
From: netcode-client (builder 13, 2026-12-08), on the lead's order (item 2: "a case does not hunt seeds for a scene")
Owner path: tests/unit/docking/wreckScenes.ts (the shared scenes) and its guarantees' case, tests/unit/docking/wreckScenes.test.ts
Blocking: no for anything that runs; yes for the second half of tests/unit/client/weldRing.test.ts (the ring across a weld AND THE LATER BREAK)

## Problem

tests/unit/client/weldRing.test.ts holds the session's ring across a weld and across a later break of the welded body (the
lead's word on contact-docking's 3a66d9f1: "a correction that rewinds across a weld and across the later break"). It flew seed
1116 of the zero-reversal line until the canonical cut moved that flight (builder 12: the welded body no longer breaks again;
of seeds 1100 to 1199 one does and the session never draws its pieces). On the lead's order it is restated on the shared
scene `pileAHostWelds` (builder 13): THE RING ACROSS A WELD IS HELD THERE. But that scene BREAKS NOTHING (its guarantee 1: the
covers meet in a resting contact under every part's crash tolerance), and no other shared scene breaks a welded body again.

## Requested change

A shared scene (a new one, or `pileAHostWelds` given a second form) with this guarantee, held by its own case on a bare island
AND through a host by value in both host forms, as `pileAHostWelds`' are:

1. AT LEAST ONE WELD (the rule 'contact': a `remove` of the welded piece and a `replace` of the body it is welded into, one
   stamp), and THEN A BREAK OF THE WELDED BODY: the body the weld made loses a piece again (a `split` or a `destroy` of it), the
   piece a new member with the id the island issues of its generation (`<lineage>~<n>` from the members of that moment).
2. THE BREAK COMES WITHIN ONE SECOND (120 ticks) OF THE WELD, and the weld at least 3 s after the first touch (a case watches
   3 s from it; no outcome before the first touch, as `pileAHostWelds`' 45.5 s): the client's ring compares poses over its
   dense second, so a pose fed from before the weld can reach back across both only when the two are that close.
3. The piloted craft (a pilot's seat, entered for her through the host) is never touched and not destroyed.
4. Deterministic: a function of its members.

## The case that takes it

tests/unit/client/weldRing.test.ts: through the client's harness server (tests/unit/client/weldScene.ts), a pose of a tick
before the weld fed when the replica stands past the break; the replica rewinds across both and stands again with the members
(the broken piece under the generation the server issued) and the retired ids it had, no island asked for.

## Note (contact-docking builder 18, 2026-12-08): NOT YET BUILT - the request stays open
Two tries on a bare island, nothing committed, the shared scenes unchanged (hand-off contact-docking section 23.5; the draft
out/scratch/contact-docking/b18/draft-wreckScenes.ts). No fault of the simulation was seen. What the scene must respect: a
destroy of the root of a two-part welded body leaves the other part under the body's own id (no new member), so the break
must be a joint cut; a cover's 30 g weld joint cannot be cut without destroying the cover struck; and the weld rule welds the
lightest piece in contact first, so the pair that exceeds the budget must be heavier than the piece meant to be welded.

## Resolution
BUILT AS ASKED (contact-docking builder 20; hand-off section 25.5): THE SHARED SCENE `pileAHostWeldsAndBreaks(s, pieces,
rules?)` and its type `BreakScene` (tests/unit/docking/wreckScenes.ts; its numbers `BREAK_AFTER_TOUCH` 4 s,
`BREAK_AFTER_WELD` 0.5 s, `STRIKE_PHASE` 0.25): `pileTheWeldRuleTakes`' pile (an escape tower and a fairing panel of one
wreck, the 12 t capsule adapter of another as the striker) turned to meet across the orbit's plane, entered apart as
`pileAHostWelds`' members (every two `materialiseClearance` + 1 m apart as U5 measures it), with a TRIGGER PAIR of two escape
towers (each heavier than the panel) and the piloted capsule behind. The panel rests on the tower (the first touch); the
trigger pair comes within reach 4 s later and the pair budget welds the slowest pair that touches - the pile - the panel
into the tower; half a second later the striker meets the tower a quarter into a tick and the welded body is SPLIT: the panel
is a member again as `pile~fairing#panel0~2` (and the tower's jettison motor as `pile~les-jettison-motor`). The scene states
its roles (`tower`, `panel`, `trigger`, `striker`) and times (`meets`, `strikeAt`). HELD BY tests/unit/docking/wreckScenes.test.ts
(two cases): ON A BARE ISLAND - first touch at tick 13,344, no outcome before it (first at 13,583); the weld at 13,823 (4.0 s
after); the split at 13,893 (70 ticks after the weld), `<panel>~2` born of the tower there; alpha in no collision and there at
the end; the island decoded first ends in the same hash. THROUGH A HOST BY VALUE, both forms (a shared host as the server's
shard; a host as the client's harness holds it) - no U5 clearing pair; the pile committed on its touch at 13,348, the first
outcome at 13,352; the weld (a remove and a replace) at 13,824 (476 ticks after the commit); the split at 13,894 (70 after),
`<panel>~2` born; alpha untouched; the same flight twice (ops digest fa63ccc53273091b, hash 8772a7e790f41aee in both forms).
WHAT WAS LEARNED (for whoever changes it): the pieces' CENTRES OF MASS are put at the orbit's radius (`comAtRadius`) - an
origin on the orbit with the centre off it radially drifts along it (3/2 n x the offset a second), and over the 111 s
approach a scene a host can enter needs, the panel slid past the tower (builder 18's try 2: "the pile was not in contact");
the weld rule takes the SLOWEST pair that touches (api.ts), not the lightest piece: a pile at rest is taken before a trigger
that still closes; and THE PHASE OF THE STRIKE IN ITS TICK DECIDES THE CUT (the crash rule's g is the impulse of the tick: a
strike in a tick's last sub-step carried too little before the striker's part was destroyed at the tick's end, and cut
nothing) - so the strike is placed a quarter into a tick.
FOR THE CLIENT: the ring case can take the scene by value as it takes `pileAHostWelds` (tests/unit/client/weldScene.ts).
