Status: resolved on the universe's side. F17 (2026-12-08), THE NUMBER, by the lead's decision: a rules field, `contact.islandWorkPerTick` (default 69; THE DEFINITIONS' HASH MOVED, f0facc0f), read by every host of a shared universe (`HostOptions.shared`; never by `LocalSession`), and an island's work counts its pairs in contact (`workOf`: vessel steps + contactPairs x subSteps x solverIterations; a pile's vessel step costs 20 to 50 times a free one, so vessel steps alone could not be given a number); case tests/universe/step-bound.test.ts (the review's 200 craft and 400 pieces at the host beside a second island with a pilot); derivation and what a pilot experiences: the universe's hand-off, section F17. THE SERVER'S ONE CALL: request server-persistence-17 (until it is in, no island of the server is bounded). F16 (2026-12-08), THE RULE, commit "universe-directory: (F16) AN ISLAND'S STEP BOUNDED BY ITS HOST, BY COUNTS ...". THE HOST'S RULE: `UniverseHost.run(budget, { workPerTick })` (and `runAwaited`; `RunOptions`): in one call an island may do at most `workPerTick` WORK for every tick it is asked to go, where its work is what it counts itself (`workOf`: `counters.freeSteps + probeSubsteps + pairSubsteps`, the vessel steps it integrated on each path; read as differences); a step is not begun once the call's allowance is reached (a step is never cut). AN ISLAND THAT NEEDS MORE IS BEHIND BY THE RULE THAT EXISTS (U18 'overload': it dilates, its pilots are told "Behind: this island cannot hold real time", every other island holds its clock), and holds its clock again when it reaches its due tick. NO CLOCK IS READ AND NOTHING IS JOURNALED FOR IT: being stepped later changes nothing an island does at a tick (its journal holds its steps; a replay makes the same island), and which pass it falls behind in is a function of its counts and the caller's up-time. Switch `host.work`. CASE tests/universe/step-work.test.ts (weld-rows' scene: a ferry hit at 150 m/s, 14 members after the hit, 14 vessel steps a tick where the two ferries cost 2; Bob alone 30 km away; passes of 100 ms, 6 a tick): before the hit the island holds its clock, from the hit it is behind and told, every call within its allowance and one step, Bob's island holds its clock; the same flight again: the same tick, the same work, the same island hash at every pass; replayed from its checkpoint and journal: the live hash; the twin (the executor as it was) red. YOUR QUESTION: THE HOST DOES NOT NEED `AdvanceReport.pairsSolved`: the counters it reads are enough (and `contactPairs` counts the pairs in the contact regime summed over the steps, if a rule ever wants pairs). WHAT IS NOT DONE: the NUMBER. `workPerTick` is the caller's, as `maxSteps` is: neither the server nor `LocalSession` passes one yet, so nothing is bounded until one does; if the lead wants it a rules field (`limits.islandWorkPerTick`, the default being what one worker affords an island), that is a contract change for the lead, and the host reads it where the caller states none. The 200 launched craft of pileCost.ts were not flown at the host (the weld-rows wreck makes the same point with fourteen pieces in seconds).
From: contact-docking (builder 10, 2026-12-07; the lead's item 5 on review 1's finding 5)
Owner path: src/universe (the host's step of its islands: `UniverseHost`, src/universe/islands.ts), server/shard (its tick budget)
Blocking: no (an island that its pile makes slow is slow today; nothing waits on this to be correct)

## Problem
AN ISLAND'S STEP IS BOUNDED BY NOTHING BUT ITS OWN COST BACKSTOP, AND THAT BOUNDS PAIRS, NOT TIME
(docs/qa/v2/contact-docking.review-1.md, finding 5; the review's table, one worker on a shared machine): the steps
before the first control tick of a blast scale with the blast (400 pieces: 136, 107, 109 ms, then 314 ms at the first
control tick, 337 welds); and what the weld rule may not take is not bounded at all - 200 pieces each LAUNCHED as a
craft (no lineage: nobody's debris) touching in one pile are 39 ms a step, every step, for as long as they touch (the
island at a fifth of real time); 20 ferries in a raft p99 9.1 ms. The island cannot bound its own step in time: a
clock is no input of a deterministic island (ARCHITECTURE 2; no `performance`, no `Date` in src/sim), and a decision
it took on a wall clock would differ between the server and a replay. THE HOST CAN: it decides what an island does
next (its rate, whether it is split or merged, whether a vessel is admitted), and every such decision is an input.

## Requested change
THE HOST BOUNDS AN ISLAND'S STEP BY COUNTS THE ISLAND REPORTS, NEVER BY A CLOCK. A decision of the host that changes
what an island does (its rate by a `rate` input, refusing an admission, splitting it, handing a vessel over) is made
from the island's own counts of the steps it reported - a function of the island's state and inputs, the same on a
replay - and journaled like every other input. What the island reports cheaply and deterministically today, after
every advance:
- `Island.counters` (`IslandCounters`, src/sim/island/api.ts): `pairSubsteps` (members stepped on the sub-stepped
  path for a pair: the cost that grows with a pile) and the free and probe steps; cumulative, read as differences;
- the members (`Island.members.length`, and their tiers: `IslandMember.tier`);
- the welds of the advance (`AdvanceReport.merged`, each with its `rule`: 'contact' or 'budget');
- the pairs the pass solved in the last step are counted by the island itself against `contactPairBudget` at each
  control tick (`IslandImpl.weldTouching`); THEY ARE NOT REPORTED. On the host's word contact-docking adds them to the
  advance's report (`AdvanceReport.pairsSolved`: the number of member pairs the pass solved in the step, a count of
  the tick's state, deterministic) - say whether the host wants it, and in what form.
THE HOST'S RULE is the universe's to state (a suggestion: an island whose pairs solved stay above a stated number for
a stated number of control ticks is stepped at a lower rate, or its newest unweldable members are handed to an island
of their own; the stated numbers are `UniverseRules` fields, the lead's). A case at the host: the 200 launched craft
in one pile (tools/sim/pileCost.ts makes them) hold the host's decision to the counts, and the same flight replayed
from its journal takes the same decision at the same tick.

## What contact-docking did and did not do here
- NOT PROFILED IN THIS ROUND (builder 10): where the time of the steps before the first control tick goes. By reading
  (the review's): `pairGroups` built the nascent and clearing pairs' sets once a call (builder 9's change, on its way
  into the tree with finding 3's rule) where `exempt` scanned the lists for every pair of members; `stepGroup` and
  `collide` still look each pair up in its group in every sub-step (`group.indexOf`). The measure is
  `tools/sim/pileCost.ts` through the CPU gate.
