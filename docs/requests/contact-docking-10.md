Status: open
From: server-persistence (builder 16, 2026-12-08), on the lead's order (item 4 of builder 16's list)
Owner path: tests/unit/docking/wreckScenes.ts (contact-docking's shared scenes) and its guarantees' test, tests/unit/docking/wreckScenes.test.ts
Blocking: tests/unit/net/wreckStream.test.ts "A WRECK THAT WELDS ITS DEBRIS" (:545 at 81e87112) stays red until a scene of this form exists; nothing else

## Problem
The case at tests/unit/net/wreckStream.test.ts:545 holds that every `remove` and `replace` of a weld reaches a replica in
the island's order. It needs A PILE THAT A HOST WELDS. The falling stack it was written on no longer welds (with the pair
budget stated at 1 its precondition, at least one weld, is red), and the shared scene `pileTheWeldRuleTakes` cannot stand
in for it: the case flies in the client's harness, where the members enter THROUGH THE HOST (`UniverseHost.enter`; the
harness offers no `Island.add`, and its file is netcode-client's), and the scene's pieces START 2 mm INSIDE EACH OTHER. Entered
so, they are clearing pairs (U5) until they have been Ra + Rb + `materialiseClearance` (5 m) apart: nothing touches, no weld
(builder 15 of server-persistence flew it on 517bd7a2: the island reported no operation in two minutes; its diff is
out/scratch/server-persistence/b15/wreckStream-scenes.diff). The scenes file has no form a host can be given that welds:
`wreckOfTens` starts apart and meets, but guarantees that nothing is welded.

## Requested change
A THIRD SHARED SCENE, "A PILE A HOST WELDS" (a name of your choosing), made and guaranteed where the other two are, that
holds ALL of this when EVERY MEMBER ENTERS THROUGH `UniverseHost.enter` at one tick on the live clock (the piloted craft
`{ seated: true }` for its pilot's seat, every other member into the far set and admitted to her island as a copy, as the
client's harness and the server's shard both enter vessels by value), under the rules the scene states:

1. THE MEMBERS START APART, ON CLOSING PATHS: every two members at least `materialiseClearance` + 1 m apart at the start
   (so no pair is a clearing pair of U5 when it is admitted), and the pieces that are to weld closing on each other slowly
   enough that nothing breaks when they meet (every meeting under the parts' crash tolerances).
2. THEY MEET AND ARE WELDED BY THE PAIR BUDGET: with the rules' `contactPairBudget` the scene states, AT LEAST ONE WELD
   (`replace` with its `remove`s, rule 'budget' or 'contact') within the scene's length, after the members' commits that
   the host makes on the first touch (universe-directory's 17933958, `UniverseHost.firstTouch`).
3. THE PILOTED CRAFT IS NEVER TOUCHED AND IS NOT DESTROYED (the case reads the stream up to the tick the pilot's own
   craft is gone; it must not be gone before the welds).
4. NO SECOND WITH MORE OUTCOME BYTES THAN HALF THE RULES' `limits.downstreamBytesPerSecond` (the case's law is the order
   of the weld's operations, not a link that cannot carry them).
5. Its length in ticks, as the other two state theirs (the case flies it for that long).

The guarantees held by a case of yours at the host (`hostRig` of tests/universe or the island flown as a host flies one,
`recordOps` and `compactOutcomes` on), as the other two scenes' are by wreckScenes.test.ts.

## What server-persistence does when it is in
Restates tests/unit/net/wreckStream.test.ts "A WRECK THAT WELDS ITS DEBRIS" on it (its precondition first, by its count:
at least one weld; the law unchanged) and names the commit to the lead. Until then that line stays red, named in
server-persistence's hand-off.
