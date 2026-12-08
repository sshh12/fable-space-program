Status: resolved (contact-docking builder 22: 0c217bce, 7ba4d2f0, 02b03479, 8d723610, ebcc4c4b, 49994f30, b0f76f0d; the answer is under "Resolution" at the end)
From: the lead (2026-12-08, 17:50Z), on the independent review 3 of contact-docking (docs/qa/v2/contact-docking.review-3.md, finding 1, BLOCKER: an issued vessel id is issued again for another craft and a host's executor throws at it)
Owner path: src/sim/vessel (the parts' state, `separateVessel`, the codec), src/sim/island (the naming of pieces, the codec), with requests to src/core/defs, src/universe and netcode-client as the design lists them
Blocking: the review's verdict

# Request contact-docking-14: vessel and craft ids unique by construction

THE DESIGN IS docs/requests/contact-docking-14.design.md (written on the lead's order by a designer who built nothing;
commit a6131826; its probes, read-only, under out/scratch/contact-docking-design-14/: `d-names`, `d-fixtures`, `d-fuzz`).
It is APPROVED AS THE SCHEME TO BUILD:
1. Every part has an ORIGIN (the craft it was launched in and its name there), set once when the part comes into being
   and never written again.
2. Every part has a COUNT of the pieces it has rooted, raised in `separateVessel` each time a new craft is made with that
   part as root. Both are the part's own state, in the vessel's bytes, and go wherever the part goes.
3. A piece is named by its root part: `<origin craft>~<origin name>` the first time, `<origin craft>~<origin name>~<count>`
   after. Nobody remembers an id and nothing is looked up; `ended.ts`, the ended records, `shareEnded` and `endedTo` go.
4. A craft that never welds is named exactly as today, with no byte to state it: THE GOLDEN FLIGHT's HASH STANDS
   (d534fd6218d2189d at 596,915 steps) - shown on the flight, not believed (the design names the launch clamps' cut and
   re-weld in one stage action as the place where a count would otherwise be stated).
5. Vessel codec 6 (one optional block, written only by a vessel with something to state; version 5's ENDED block goes),
   island codec 8 (no layout of its own; its members are vessels of version 6).

## THE LEAD'S DECISIONS ON WHAT THE DESIGN LEFT OPEN
- CRAFT IDS IN THE SAME STEP: YES. The same state cures them (the designer found two wrecks' covers through one tower
  both alive as one vessel id AND one craft id, and a craft's record changing hands; the reviewer's own check was blind
  to both). One identity scheme, right by construction for vessels and for crafts, in one codec step: the proposed form
  for a re-rooted piece, the reserved `@`, the two prefix lookups (`findPartOfLineage`, `seatPart`) going by `parent`,
  the one test restated. A craft id no longer grows with history: its bound is stated and held by a case.
- BYTES OF BEFORE THAT ALREADY HOLD THE FAULT: older bytes do not say where a part came from; a part welded across wrecks
  before the step is read under the name it has. No fixture holds such a pair and no store of the product holds welded
  debris. THE DIRECTORY's REFUSAL STAYS AS THE BACKSTOP (a birth under an id it has issued is refused without a throw, the
  fault counted and logged - the universe's builder F20 has that as its item 2); nothing is removed at the switch.
- JOURNALS THAT STRADDLE THE STEP: a build that changes how a piece is named is rolled out through a DRAIN - every island
  is checkpointed by the old build and the new one restores from checkpoints with no tail to replay. That is the rollout's
  rule for this step (the server's hand-off states it); a crash across a version switch is not a case.

## What must hold (the design's acceptance, section 6, with these added)
- The reviewer's probes `p-ids`, `p-ids2`, `p-ids3`, `p-ids4`, `p-dir` (out/scratch/contact-docking-review-3/) and the
  designer's `d-names` as cases: no id of a vessel or of a craft issued twice; `p-ids4`'s flights through a host with no
  refusal counted at all.
- THE FUZZ THAT WOULD HAVE FOUND IT (the designer's `d-fuzz`: on today's code a vessel id is reissued in 32 of 40
  flights, the first at operation 30 at the median) kept as a test of the package with a counted bound: N craft of one
  vehicle, seeded collisions, welds, breaks, moves by value between two islands, destructions and restores - every vessel
  id and every craft id ever issued anywhere distinct; a replica names every piece as its server does.
- Nothing that exists changes its name: all 62 members of the nine stored fixtures read to the ids they have (the design's
  table), version by version; fixtures owed before and after as the design lists (island-v7b.bin BEFORE any byte changes).
- The round-trip-every-tick sweep (tests/unit/docking/roundTrip.ts) green; the golden flight on the export of every
  commit that touches src/sim.
- The requests the design lists to other owners are written by the builder with the exact change each needs (the
  alphabet in src/core/defs; the scenes' `debrisOf`; the stream and the state form with netcode-client; the universe's
  lineage and host).

## Resolution
BUILT AS DESIGNED (contact-docking builder 22; hand-off section 27). NO CONTRADICTION OF THE DESIGN WAS FOUND IN THE CODE. What
the design left to the builder, and one change of the design's own text:
- THE STATE (src/sim/vessel/ident.ts; S1 to S8, R1 to R5): `PartRuntime.originCraft` / `.originName` / `.rooted`,
  `CraftRuntime.solo`, each held ONLY WHERE IT IS NOT WHAT ITS PLACE SAYS, in memory as in the bytes - so a vessel that never
  welded has the leaves and the shape's mark it had (the state form, the state copy and the client's ring see nothing new).
- VESSEL CODEC 6, ISLAND CODEC 8 (7ba4d2f0, one commit with the scheme): the IDENT block only when something is stated; reading
  1-5 by R1-R5; written in 5 as ENDED records, in 1-4 nothing; island 8 no layout of its own, reads 1-8.
- THE GUARD (S8) gives a piece the division made the craft id of its new solo id too (else bytes of before holding two parts of
  one origin would make one craft id twice: island-v7b's twins). Counted in `Island.idGuard`; 0 in every case and flight.
- `Island.retiredIds()` is always empty; `Island.retire` reads ids of before into counts; the identity is of a state copy's vessel
  shape.
- THE ALPHABET: '@' refused in issued ids and '#' in launch names by the vessel package; NOT the craft id 'a' (tests of other
  packages name a craft 'a'): request lead-24.
THE PROOFS: THE GOLDEN FLIGHT on the export of both commits that touched src/sim: 38 of 39, 596,915 steps, d534fd6218d2189d.
island-v7b.bin BEFORE any byte changed (0c217bce); every stored fixture reads to the ids it has (fixtureV1-V7b; v5b drops five
records that name no part, as the design's table; v6 written again byte for byte; v7b's two records without their part dropped
and named, its eight divisions the writer's vessel ids). The corpus in vessel codec 6 (8d723610), island-v8.bin (ebcc4c4b). THE
ACCEPTANCE: the reviewer's p-ids I1-I3, p-ids2, p-ids3 (both craft, her three sets) and p-ids4 (through a host, her seven sets:
no throw, refusedBirths 0), the designer's d-names N2-N4 and way 5 (tests/unit/docking/uniqueIds.test.ts, crashIds.test.ts); THE
FUZZ (idFuzz.test.ts, 40 x 400 operations, a replica of each island): 0 flights with a finding, 40 of 40 on 45b43990 (29 with a
vessel id issued again); the round-trip sweep green. Requests: lead-24, universe-directory-48, netcode-client-14,
server-persistence-23. NOT TAKEN: the lead's note on `linkCarried` (the carried block a read gives a vessel): a successor's.
