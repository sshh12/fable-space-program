Status: open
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
