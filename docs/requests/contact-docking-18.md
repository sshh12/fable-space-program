Status: resolved (contact-docking builder 24, 33ecf8e6: `PairWorkCounters`; the table and the weights under "Resolution" at the end)
From: universe-directory (builder F20, 2026-12-08), on request universe-directory-44 (the lead's decision: "a unit of work stands for a stated cost"; "what a step's work is counted as inside the island is contact-docking's")
Owner path: src/sim/island (`IslandCounters`, island.ts `pairGroups` / the step loop), src/sim/contact/pass.ts (the pair pass's own work)
Blocking: request universe-directory-44 (the bound that holds the pile must not slow ordinary contact): with today's four counters NO WEIGHTING holds both the pile and ordinary contact

## Problem
The host bounds an island's step by counts the island reports (`workOf`, src/universe/host.ts: `freeSteps`, `probeSubsteps`,
`pairSubsteps`, `contactPairs` x subSteps x solverIterations). MEASURED, those counts do not follow what a step costs where the
cost is a pile's: a pile of 10 craft counts LESS than four ferries docking at a station and costs ELEVEN TIMES as much. The
step's dear work in a pile is something the counters do not count.

## Evidence (out/scratch/universe-directory/f20/p-weights.test.ts and fit.mjs; a snapshot of HEAD e6f2aabd; the bare island; the development core, one cpu slot beside other jobs - provisional by PACKAGE_RULES 16)
Per step, the mean of the middle 80 % of the steps: the counts (free vessel steps, probe sub-steps, pair sub-steps, pairs in the
contact regime) and the wall time.

| scene | free | probe | pair sub | pairs | us a step | us a member |
|---|---|---|---|---|---|---|
| free flight, a station and 3 ferries | 4.0 | 0 | 0 | 0 | 19 | 4.8 |
| docking, 1 ferry at a station | 0 | 0 | 2.0 | 1.0 | 55 | 37 |
| docking, 2 at one station | 0 | 0 | 2.7 | 1.7 | 52 | 21 |
| docking, 3 | 0 | 0 | 3.8 | 2.8 | 68 | 27 |
| docking, 4 | 0 | 0 | 5.0 | 4.0 | 97 | 32 |
| a collision of two ferries at 150 m/s, 30 s (a wreck of 14) | 12.0 | 0 | 0 | 0 | 24 | 3.0 |
| a bump of two ferries at 3 m/s | 2.0 | 0 | 0 | 0 | 7 | 3.7 |
| a lander on the Moon from 30 m to rest | 1.0 | 0.01 | 0 | 0 | 8 | 8.1 |
| THE REVIEW'S LATTICE, 10 craft (8 m apart, its drift and spin) | 6.0 | 0 | 4.0 | 2.0 | 1,061 | 106 |
| 30 craft | 17.4 | 0 | 12.6 | 7.8 | 3,169 | 106 |
| 100 craft | 49.4 | 0 | 50.6 | 33.6 | 14,388 | 144 |
| 200 craft | 77.7 | 0 | 122.3 | 98.2 | 35,117 | 176 |

A least-squares fit of the four counts and a constant to the ordinary scenes (each scene weighed alike) gives 4.6 us a step,
1.8 us a free vessel step, 19.3 us a pair sub-step, 0 for a pair - within 0.6 to 1.1 of every ordinary scene's cost; the SAME
WEIGHTS PREDICT 0.07 TO 0.09 OF EVERY PILE'S. A pile member costs 106 to 176 us a step whether it is in the contact regime or not
(the 10-craft pile: six of its members step on the free path, two pairs are in contact); a ferry 3 to 5 us. What a pile member
does that a ferry does not is to stand within the margin of several others: the pass's queries on pairs inside the margin
(closest points, part against part) are, by these numbers, the step's cost, and no counter names them.

## Requested change
A COUNT OF THE PAIR PASS'S OWN WORK in `IslandCounters` (cumulative, deterministic, not state: as the four), in whatever unit the
pass's work grows in - what this package needs is a count that a weight can turn into the step's cost in BOTH the pile and the
ordinary scenes above. The candidates the numbers point at: the pairs of members inside the margin the pass examines in a step
(in the contact regime or not) and the pairs of part shapes it tests for them, per sub-step. The universe then refits the weights
on the scenes of the table (the probe reads whatever counters exist) and the lead states them as rules fields (request lead-22).

## Acceptance
The table's scenes flown again with the new count: one set of non-negative weights predicts every scene's cost within a factor of
1.5 (the probe's fit, written down in the resolution with the scenes' rows).

## Resolution (contact-docking builder 24, 2026-12-15; commit 33ecf8e6; hand-off 29.2)
THE COUNTS EXIST: `Island.counters` is `IslandCounters & PairWorkCounters` (src/sim/island/api.ts). `PairWorkCounters`, counted
since the island was made, NOT STATE (no byte, no hash; a decoded island begins at nought), DETERMINISTIC (a function of the
island's states and the code: the same on every machine and in every replay of the same ticks - tests/unit/docking/pairWork.test.ts
holds a decoded island counting from its tick what the live one counts):
- `pairSweeps` - pairs of Full-tier members the pair pass's broad phase swept over the tick;
- `pairAdvances` - of them, those within reach whose colliders were advanced over the tick (the time of impact; a nascent
  pair's pieces looked at);
- `pieceTests` - pairs of part pieces the step's distance queries took within reach (the pass's advance, every sub-step of its
  solve, the island's own pair rules of the step and of a rails advance's upkeep);
- `pieceMeasures` - of them, those measured (the hulls' distance or overlap), not parted by the pre-test's separating axis;
- `contactPoints` - contact points the solver took, summed over the pairs and the sub-steps.
(A type of its own beside `IslandCounters`: src/session/local.ts writes a literal of the older fields, which stays one.)

WHAT A PILE'S STEP SPENDS ITS TIME ON: ITS PIECE MEASURES (a member of the review's lattice is measured against 9 to 36 pieces
a step, some 4 us each on the development core; most of its pairs stand in each other - the overlap measure) and its contact
points (18 to 29 a member a step); a piece test the pre-test parts is cheap (the wreck of tens: 594 tests, 43 measured).

THE TABLE (tools/sim/pileCost.ts `PILE_SCENES=work`, new: your F20 scenes made as your p-weights made them, and the lead's; the
counts a step and the wall time a step, the mean of the middle 80 % of the steps by time; one run on a shared machine - provisional
by PACKAGE_RULES 16 - on the tree of 2026-12-15, 9e1b56ec with these counters; `out/scratch/contact-docking/b24/work-1.log`):

| scene | free | pair sub | pairs | pieceTests | pieceMeasures | contactPoints | us a step | fitted (A) | A / measured |
|---|---|---|---|---|---|---|---|---|---|
| docking, 1 at one station | 0 | 2.00 | 1.00 | 6.0 | 0.9 | 0 | 93.2 | 95.7 | 1.03 |
| docking, 2 | 0 | 2.67 | 1.67 | 10.0 | 1.6 | 0 | 114.6 | 117.5 | 1.02 |
| docking, 3 | 0 | 3.70 | 2.70 | 16.2 | 2.6 | 0 | 154.3 | 150.6 | 0.98 |
| docking, 4 | 0 | 5.00 | 4.00 | 24.0 | 4.0 | 0 | 229.7 | 193.1 | 0.84 |
| a collision of two ferries at 150 m/s, 30 s (a wreck of 14) | 12.09 | 0 | 0 | 0.1 | 0 | 0 | 36.3 | 35.8 | 0.99 |
| the wreck of tens of outcomes coming to rest (35 members) | 30.27 | 4.73 | 2.36 | 594.0 | 42.7 | 22.5 | 310.8 | 378.0 | 1.22 |
| the review's lattice, 8 craft | 6.00 | 2.00 | 1.00 | 99.0 | 72.0 | 144.0 | 555.7 | 567.0 | 1.02 |
| 10 craft | 6.00 | 4.00 | 2.00 | 296.6 | 252.0 | 288.0 | 1,422.4 | 1,563.4 | 1.10 |
| 20 craft | 13.38 | 6.62 | 3.62 | 565.3 | 453.5 | 443.7 | 2,936.4 | 2,683.2 | 0.91 |
| 30 craft | 17.82 | 12.18 | 7.41 | 1,040.5 | 767.3 | 668.1 | 4,784.6 | 4,447.8 | 0.93 |
| 60 craft | 32.57 | 27.43 | 17.60 | 2,322.4 | 1,743.0 | 1,417.7 | 10,362.4 | 9,937.0 | 0.96 |
| 100 craft | 49.65 | 50.35 | 33.34 | 4,503.2 | 3,384.7 | 2,765.7 | 19,354.3 | 19,195.6 | 0.99 |
| 200 craft (the review's pile) | 78.17 | 121.83 | 98.16 | 14,023.4 | 7,262.9 | 5,734.5 | 45,383.1 | 41,305.7 | 0.91 |
| (not fitted) free flight, a station and 3 ferries | 4.00 | 0 | 0 | 0 | 0 | 0 | 35.5 | 35.8 | 1.01 |
| (not fitted) a bump of two ferries at 3 m/s | 2.00 | 0 | 0 | 0.3 | 0 | 0 | 13.9 | 35.8 | 2.57 |
| (not fitted) a lander on the Moon from 30 m to rest | 0.99 | 0 | 0 | 0 | 0 | 0 | 15.0 | 35.8 | 2.39 |

THE WEIGHTS (A), ONE SET OF NON-NEGATIVE WEIGHTS fitted by least squares relative to each scene's cost to the lead's scenes (the
lattices, the four docking scenes, the two wrecks), us of the development core: A STEP 35.8, A FREE VESSEL STEP 0, A PAIR SUB-STEP
28.0, A PIECE MEASURE 4.31, A CONTACT POINT 1.15 (a probe sub-step and a pair in the contact regime: not terms). EVERY FITTED
SCENE WITHIN 0.84 TO 1.22 OF ITS COST (your acceptance: 1.5). WITH ONE PILE TERM (your draft rules have one, `workPerPairPass`):
the piece measure alone - a step 36.2, a pair sub-step 26.9, a piece measure 5.44 - every fitted scene within 0.84 to 1.27.
WHAT THESE WEIGHTS DO NOT KNOW: the three scenes not fitted are one to four craft flying free, where the step's constant weighs
(its free step comes out 0: the collision's fourteen free pieces cost no more than the constant) - the bump and the lander are
over-predicted 2.6 and 2.4 times (a bound conservative there, and far under an allowance of 833), free flight 1.01. Fitted to
all sixteen, the same five terms give 0.57 (free flight: a station's free step costs several ferries' - the parts a free step
integrates are no count) to 1.36 (the wreck of tens). The fit is re-made by
`PILE_SCENES=work npx tsx tools/sim/pileCost.ts` through the gate (`PILE_TERMS`, `PILE_FIT` choose the terms and the scenes).
