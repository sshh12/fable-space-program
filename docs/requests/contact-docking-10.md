Status: resolved (commit 9074a58a; contact-docking builder 17: `pileAHostWelds`, "A PILE A HOST WELDS", in tests/unit/docking/wreckScenes.ts, held by wreckScenes.test.ts on a bare island and through a host). The answer is under "Resolution" at the end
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

## Resolution

contact-docking, builder 17, 2026-12-08. Commit 9074a58a (tests only; no byte of the island or of a vessel changed).

THE SCENE: `pileAHostWelds(s, pieces, rules?)` in tests/unit/docking/wreckScenes.ts, a `WeldScene` (a `SharedScene` with
`welds`, `meets`, `startGap`, `closing`). `rules` defaults to the default document with `contactPairBudget` stated at
`PILE_PAIR_BUDGET` (1); give it the rules your universe is made with (`server.u.rules`) when they are those. Members: the
piloted capsule `alpha` (`pilot: PILOT`) and `WELD_PAIRS` (3) pairs of apex covers of 60 kg (`shedPieces(s)[0]`), each cover a
piece of a wreck of its own (`weld-a<k>~apex-cover`, `weld-b<k>~apex-cover`: debris with a lineage), face to face across the
orbit's plane (their axis along BCI z), the pairs side by side along the orbit, the capsule behind the first pair. Every
number is the rules': YOUR FIVE POINTS, AS HELD:

1. APART, ON CLOSING PATHS: every two members at least `startGap` = `claim.materialiseClearance` + 1 m (6 m) apart AS U5
   MEASURES IT - `u5Gap(a, b)`, exported: the distance between the centres of mass less both `rowRadius` (the first pair
   exactly that, every other two more) - and no two come nearer during the flight except the covers of a pair (each moves
   across the plane only, on the circular orbit's own velocity there). The covers of a pair close at `closing` = half
   `contact.restitutionMinSpeed` (0.15 m/s): A RESTING CONTACT, no bounce - they come to rest on each other (at the end the
   pair not welded lies -0.00 mm apart at 0.000 mm/s) - and under every part's crash tolerance (asserted part by part).
   The pairs touch at `meets` = 45.60, 46.60, 47.60 s (`WELD_EVERY` = 1 s apart).
2. WELDED BY THE PAIR BUDGET: one pair in contact is within the budget; each later pair makes two and the slowest pair of
   covers that touch is welded, rule 'contact', a `remove` and a `replace`: AT LEAST `welds` = `WELD_PAIRS` - the budget = 2
   WELDS within `ticks`. Measured: on a bare island at steps 5,579 and 5,699; through a host at 5,580 and 5,700 from the
   entry tick, AFTER the commits the host made on the touch (`UniverseHost.firstTouch`: each pair at 5,464, 5,584, 5,704 -
   the weld at a pair's arrival takes the pair before it, which is committed).
3. THE PILOTED CRAFT: never in a collision, never in contact (looked at every tenth of a second), there at the end.
4. Outcome bytes a second: at most 922 (bare) and 1,442 (through a host) against half the rules' rate, 3,000.
5. `ticks` = ceil((`meets[2]` + `WELD_EVERY`) x 120) = 5,833 (48.6 s FROM THE ENTRY). NO OUTCOME IS REPORTED BEFORE THE
   FIRST PAIR TOUCHES (seconds 0 to 44: 0 B): a case that flies "until the first operation, then `watchS`" (your `fly`)
   must watch at least `ticks` / 120 - `meets[0]` = 3.0 s if its first operation is that touch (the last weld is 1.2 s
   before the end); flown `ticks` from the entry it holds by construction.

HOW IT WAS ENTERED (wreckScenes.test.ts `flyHosted`, the form of your 517bd7a2 diff): `hostRig(rules, { recordOps: true,
padDuties: false, shared: true })`; the scene made of `setup(rg.defs)`; `u.account('ann')`, the capsule's crafts owned by
'ann'; at ONE tick (`u.liveTick()`) `host.enter(vessel, earth, tick, u.live.id, { seated: vessel === capsule })` for every
member; `host.settle()`; ann seated in `alpha` (`u.connect`, `u.attach`); her island `compactOutcomes = true`; flown
`ticks` / 120 s in slices of 0.1 s. Every cover is admitted to her island as a copy, granted, and committed by the host on
its touch; NO U5 PAIR among the members at any slice (the directory's record and the island's `clearingPairs`). Flown
twice: every operation of the island in its order (digest afa93c3db77fdc47), the island's hash at the end (9c5ea24d91c37f50)
and the welds the same. AND AS THE CLIENT'S HARNESS HOLDS ITS HOST (`shared: false`, the island's `canonicalCut` set after
the seat; added in this round's last commit, hand-off 22.3): the same welds, commits, bytes, digest and hash. HOLD THE SCENE
BEFORE YOU ENTER IT: the host takes its vessels and flies them.

THE PROOF: `npx vitest run tests/unit/docking/wreckScenes.test.ts --reporter=verbose` (4 cases, about 4 s; the two new ones
print the welds, the commits and the bytes a second). The other two scenes are unchanged; `pileTheWeldRuleTakes` cannot be
entered through a host (the file's header says why).
