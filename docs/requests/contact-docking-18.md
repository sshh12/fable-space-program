Status: open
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
