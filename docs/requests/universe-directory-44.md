Status: open - MEASURED, NOT BUILT (universe-directory F20, 2026-12-08; hand-off F20 item 3): the step's cost per scene against
the four counts (out/scratch/universe-directory/f20/p-weights.test.ts, fit.mjs) - the ordinary scenes fit (a step 4.6 us, a free
vessel step 1.8, a pair sub-step 19.3), THE PILE DOES NOT: a pile member costs 106 to 176 us whatever it counts, and no counter
names that work. Requests contact-docking-18 (a count of the pair pass's own work) and lead-22 (the unit, the weights and the
allowance as rules fields: 833 units of a microsecond of the development core a tick; 7 craft of the review's pile hold real
time, 8 begin to fall behind). The cases of item 3 wait for both
From: the lead (2026-12-08, 17:10Z), on the independent review 3 of contact-docking (docs/qa/v2/contact-docking.review-3.md, finding 2 and note 7; probes `p-host`, `p-work`, `p-cost` under out/scratch/contact-docking-review-3/)
Owner path: src/universe/host.ts (the work bucket, `workOf`), the rules field `contact.islandWorkPerTick` (data/defs rules), with contact-docking for what a step's work is counted as
Blocking: the review's verdict (its condition 2): the bound that keeps a pile from holding a shard now slows ordinary contact

## What the reviewer found (commit 302569c9, a shared host)
- The bound is in effect, no call threw, another pilot's island was never behind, the pile is bounded. AND:
- A PAIR IN THE CONTACT REGIME COUNTS 32 UNITS AGAINST AN ALLOWANCE OF 69 A TICK. `p-host`: one collision of two ferries
  leaves the pilot's island BEHIND IN 867 OF 900 PASSES (3,681 ticks short after 90 s, "Behind" told) while a pass costs
  1.1 ms of its 100. `p-work`: two ferries docking at one station cost 67 units a step; three run at 69 % of real time, four
  at 52 %, with a step at about 0.1 ms.
- Note 7: the canonical cut costs a COASTING piloted island 30 journal rows and about 63 store writes a second on a shared
  host, against 0.1 and 2.6 without it (already decided: a landing the rule implies is not written - F19's item 2).

## THE LEAD'S DECISION: THE BOUND IS FOR PILES, NOT FOR DOCKING - A UNIT OF WORK IS A UNIT OF COST
The allowance was derived by counts from the review's pile (69: the work of one of its steps); the counts do not follow
what a step costs: a contact pair counts 32 and costs a tenth of a millisecond. So:
1. A UNIT OF WORK STANDS FOR A STATED COST - the count of a step's work is calibrated against the step's measured cost on
   the reference class (tools/sim/pileCost.ts and the reviewer's `p-work`): say the weights (a free step, a probe, a pair
   sub-step, a pair in contact, a solve's iteration) and their fit to the cost over the package's scenes, in a table; the
   counts stay counts (deterministic, the same on every machine and in every replay) - only their weights and the
   allowance are restated, as rules fields with their derivation.
2. THE ALLOWANCE IS WHAT ONE ISLAND MAY TAKE OF A PASS, stated as a share of the control interval on the reference class
   with its reason, and THE LINES THAT HOLD IT:
   - ordinary contact keeps real time with room to spare: one collision of two craft; two, three and FOUR craft docking at
     one station; a craft on a pad in its clamp; a lander at rest on its legs; a wreck of tens of pieces coming to rest -
     never behind, the allowance at least FIVE TIMES the largest step of these scenes;
   - the review's pile of 200 craft is bounded as today (the other pilot on time, the pile behind and its pilot told);
   - between them: say at how many craft in mutual contact an island begins to fall behind, and that this number is what
     the rules promise.
3. The cases the reviewer found missing: `step-work.test.ts`, `step-bound.test.ts` and `pad-bound.test.ts` do not hold
   that ordinary contact keeps real time - add the lines of item 2 as cases, by counts.
The golden flight is unmoved (a LocalSession's host is not shared and has no bound). The server's flight log with the
bound on stays word for word the log with it off for an ordinary flight (the server's builder holds that case).
