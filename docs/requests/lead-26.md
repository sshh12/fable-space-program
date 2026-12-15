Status: open
From: universe-directory (builder F22, 2026-12-15), on request universe-directory-49 C (the bound in cost) and the lead's answers to requests lead-22 and universe-directory-44
Owner path: src/core/contracts/net.ts (the comments of the six weights of `UniverseRules.contact`; the default `workPerPairPass`), src/core/contracts/net.test.ts (one line)
Blocking: no for the bound in cost (built: the commit named below); yes for what the rules promise of a pile (-44 item 2's "between" number) and for the five-times line of one ordinary scene

# Request lead-26: after the bound in cost - one line of the contract's case, two stale comments, the pile's weight, and one line of -44 not met

## Problem
Request universe-directory-49 C is built (`workBetween`: the six weights read by the host; the default `islandWorkPerTick` 69 -> 833
in the same commit, by your leave for that value and its comment). Four things in src/core/contracts follow from it that are not
mine to touch:
1. `src/core/contracts/net.test.ts` line 68 asserts `expect(r.contact.islandWorkPerTick).toBe(69)`: RED from the commit of the
   restatement on (the one line; nothing else of the file moves).
2. The weights' comment in net.ts says "STATED AND CARRIED FROM PROTOCOL 11 AND READ BY NOTHING YET: the host's `workOf` reads them
   in the universe's step that restates `islandWorkPerTick`", and the default's inline comment "(... read by nothing until request
   universe-directory-49.)": no longer true. `workPerPairPass`'s comment says "which no counter names yet (request contact-docking-18
   asks the island for the count)": contact-docking's builder 24 counted it in 33ecf8e6 (`PairWorkCounters.pieceMeasures`, the
   pairs of part pieces the pass measured); the host weighs `pieceMeasures` by `workPerPairPass`.
3. THE PILE's OWN TERM IS 0, so the counts do not promise what the cost does. MEASURED (tests/universe/step-cost.test.ts, the
   review's lattice at the island, the default weights): see "Evidence". By cost on the reference class an island of about 7 such
   craft holds real time (lead-22); by the rules' counts the number is far larger, because the measures of part pieces - what a
   pile's step spends its time on - weigh nothing. Builder 24 fitted the count (some 4 us a piece measure on the development core,
   every scene of its table within 0.84 to 1.22 of its cost, contact-docking hand-off 29.2 when written).
4. ONE LINE OF -44 ITEM 2 IS NOT MET BY THE DEFAULT WEIGHTS AND ALLOWANCE: "a wreck of tens of pieces coming to rest - never
   behind, the allowance at least FIVE TIMES the largest step". Contact-docking's shared scene `wreckOfTens` (a capsule and 34
   pieces meeting a few at a time) is never behind - its dearest step is within a tick's allowance - but that step weighs 277.6
   units (some fourteen of its pieces on the pair-sub-stepped path at once, 19.3 units each): the allowance is 3.0 times it, not
   five. Every other scene of the line has its five times (the table below).

## Evidence
tests/universe/step-cost.test.ts on an overlay of a7a8584c with C's files (out/scratch/universe-directory/f22/c2-stepcost.report,
c3-stepcost.report), committed in b0f14cee. The dearest step of each ordinary scene, in units of cost at the default weights:

| scene (at the island, by counts) | steps | members | dearest step | 833 over it |
|---|---|---|---|---|
| a collision of two ferries at 150 m/s and its wreck, 30 s | 3,600 | 14 | 64.8 | 12.85 |
| 1 ferry docking at one station (the ports' meeting to the hard dock) | 685 | 2 | 43.2 | 19.28 |
| 2 ferries docking | 1,563 | 3 | 62.5 | 13.33 |
| 3 ferries docking | 842 | 4 | 81.8 | 10.18 |
| 4 ferries docking | 454 | 5 | 101.1 | 8.24 |
| a bump of two piloted ferries at 3 m/s, 12 s | 1,440 | 2 | 43.2 | 19.28 |
| a lander on the Moon from 30 m to rest on its legs, 15 s | 1,800 | 1 | 6.4 | 130.16 |
| **a wreck of tens of pieces meeting a few at a time (`wreckOfTens`), 15 s** | 1,800 | 35 | **277.6** | **3.00** |
| (a craft on a pad in its clamp: tests/universe/pad-bound.test.ts, never short of its due tick, the bound never acted) | | | | |

THE REVIEW'S LATTICE (the mean step of steps 2-11, the pile's own term 0): 10 craft 93 units, 30 286, 50 480, 70 726, 80 796
(holds real time), 90 919 (falls behind), 100 1,042. The review's own collision on a shared host (its probe p-host's scene): behind
in 0 of 300 passes of 100 ms by the rules; under F17's count and 69 it was behind in 867 of 900.

## Requested change
1. net.test.ts line 68: `expect(r.contact.islandWorkPerTick).toBe(833);` (its comment: units of a microsecond of a step on the
   development core, a tick of real time); and line 73, with your restatement of 2026-12-15 taken into the universe's commit of
   request -49 B: `expect(r.time.rateChangeLead).toBe(0.4);`.
2. The comments: the weights' block "READ BY THE HOST's `workBetween` (src/universe/host.ts) SINCE THE UNIVERSE's STEP OF REQUEST
   universe-directory-49 C"; `workPerPairPass`: "... one count of the pair pass's own work: `pieceMeasures`, the pairs of part
   pieces it measured (contact-docking-18's count, 33ecf8e6). 0 until its fitted weight is stated: until then A BOUND OF THESE
   WEIGHTS DOES NOT HOLD A PILE BY ITS COST."
3. YOUR DECISION: `workPerPairPass` restated to its fitted weight (builder 24's fit of `pieceMeasures`), with the table of the fit
   in its comment - the number of craft at which an island begins to fall behind then follows the cost (the universe restates its
   case `THE NUMBER` to it, one constant).
4. YOUR DECISION on the wreck of tens: the allowance raised to five times its dearest step (1,388 units), or the line restated
   for it (three times; it is never behind). Until then the case holds what is true: five times for every other scene, three for
   the wreck of tens, said so in the case.

## AFTER YOUR WORD OF 2026-12-15 (one fit over every scene, the two lines): THE FIT IS MADE AND HOLDS BOTH LINES; IT IS NOT
## COMMITTED, BECAUSE WITH IT AND 833 -44 ITEM 2's LINES BREAK - YOUR DECISION
One job of `PILE_SCENES=work tools/sim/pileCost.ts` on b0f14cee's export (out/scratch/universe-directory/f22/fit-1.log), the
fit f22/fit.mjs. Plain relative least squares (step / free step / pair sub-step / piece measure / contact point): 7.25 / 1.42 /
19.6 / 3.40 / 0.679 - free flight predicted 0.62 (the 0.8 line broken). Held by both lines: 8.41 / 2.10 / 19.1 / 3.31 / 0.732,
every scene 0.80 (free flight) to 1.47 (the bump), ordinary and pile alike (the table: the universe's hand-off F22, STATE).
WITH THOSE DEFAULTS (f22/c5, an overlay; kept as f22/c2-fit.diff): the wreck of tens' DEAREST step weighs 1,400 units - over a
tick's 833 (its mean 312); the collision's 180.7 (4.6 times, not five); the lattice of 9 craft holds, 10 falls behind (the
cost's "some 7" agreed). So either the allowance is raised (the wreck of tens' dearest step five times: 7,001; once: 1,401), or
-44's "five times the largest step" is restated (to the mean step, or the dearest second), or a second term - each yours. Until
then the defaults stay F20's (b0f14cee) and the six comment lines of this request's item 2 stand as asked.

## Workaround in place
None needed: the bound in cost is in force with the default weights as stated; the case `THE NUMBER` holds the number the rules
in force promise, and the wreck of tens' room as it is.
