# contact-docking: review 4, a targeted re-review of 87f85248

VERDICT: READY for "two pilots can rendezvous, dock, undock, collide and wreck, and the server's island stays one
lawful state through all of it" - with one fault of the directory to cure (N1: a row left standing after a chain of
budget welds, seen in wrecks of six and of sixteen craft, not of two) and one question to answer (N2: a host that dies
with its last writes unwritten). Every finding of review 3 is cured by my own probe flown again, and nothing I flew at
the scale of two pilots breaks the sentence.

WHAT WOULD CHANGE IT: the universe's builder answering N2 with "yes, a host can die so" (then NOT READY until a
restored island cannot throw out of a pass); N1 shown in a wreck of two craft (I flew the row check on six craft and
more; the mechanism needs the budget's weld, which a wreck of two does not reach at the default budget of 64 - not
checked by a row sweep of such a flight); a scene of ordinary contact that the bound slows again when its weights are
fitted anew (N3).

Reviewer: the writer of review 3 (docs/qa/v2/contact-docking.review-3.md, NOT READY, of 302569c9d13d), 2026-12-15.
Subject: commit `87f85248a344` and nothing later. Every run was made on its export
(`out/scratch/at-head/87f85248a344/tree`) through the gate, class cpu, one queued job of mine at a time (beside the
one that did not end: section 6). No product or test file was changed. Probes, logs and outputs: `out/scratch/contact-docking-review-4/` (git-ignored).

ABOUT `jump` FIRST, because I raised an alarm on it during this review and it was wrong: A JUMP DOES NOT STALL THE
HOST. Measured, a `jump` is one landing, under a millisecond, in every tier, seated or not, on the server and on a
replica, thirty days included (section 3.3). One probe job of mine did not end; that says nothing of the product
(section 6).

## 1. How this was done

- REVIEW 3's PROBES WERE RE-POINTED, NOT REWRITTEN. The old export of 302569c9 is gone. The probes were copied
  unchanged into the review-4 directory and my vitest config rewrites, as each is loaded, the import path
  `../at-head/302569c9d13d/tree` to the export of 87f85248 and the output directory to review 4's. One copy was
  edited: `p-land` (set A now runs under a list of sets; a set F and a body rate were added).
- NEW PROBES: `q-crash` (the crash law between vessels), `q-ids` (the identity scheme at the island), `q-asm`
  (assemblies), `q-host` (a wreck through a host, with kills), `q-pile` (the bound and a pile), `q-jump` and `q-jump2`
  (the `jump` input).
- MUTATE AND SEE. To ask whether a builder's case holds a finding, my config's transform changes ONE line of one
  source file of the export as it is loaded (no file is written) and the builders' own cases are run against it
  (`mutations.json`, `mutations.applied.log`). Unmutated, under my config, those cases pass: 14 files, 224 tests
  (`c5-control.log`). A result is reported only for a run whose log says the mutation was applied: my first runs of
  `legs` and `origin` (`c6`, `c7`) passed because nothing had been changed (no line in the log) and were flown again
  with a cache directory of the mutation's own (`d3`, `d4`). Six mutations over the six findings: every one is
  caught by a builders' case.
- The golden flight on the export: 38 of 39; :524 (596,915 steps) and :525 (`d534fd6218d2189d`) pass; the one red is
  :526, the tile identity.

## 2. Review 3's findings, each by my probe flown again

| # | finding of review 3 | now | by |
|---|---|---|---|
| 1 | BLOCKER: an issued vessel id reissued for another craft; the host's executor threw | CURED | `p-ids` .. `p-ids4`, `p-dir`, `q-ids`, `q-asm`, `q-host` |
| 2 | the bound slowed ordinary contact | CURED; the bound now understates a wreck and a pile (section 4) | `p-host`, `p-work`, `q-pile` |
| 3 | the hard-landing law judged along the normal only | CURED, on the ground and between vessels | `p-land` (292 flights), `p-blast`, `q-crash` |
| 4 | hidden state: a collapsed leg's pad (contact-docking-13) | CURED | `p-step` |
| 5 | a stale lever fired after an undock | CURED | `p-own` O4 |
| 6 | the helm's edges | CURED; one dead field left (section 5, N4) | `p-own` O1, O3, O5, O6 |

1. THE ID REISSUE: CURED. `p-ids` I1, I2: the piece that review 3 saw issued under the id of another craft's cover is
   now `beta~apex-cover~2` (craft `alpha.beta@apex-cover@2`): "borne in island i-2 by another craft: false"; the real
   `alpha~apex-cover` enters by `add` and the piece moves by value. `p-ids2`: a foreign panel is `other~fairing#panel0~2`,
   an own one `pile~fairing#panel0~2`. `p-ids3`: 0 of 60 flights with a vessel id that names a second craft (1,853
   welds). `p-ids4`, through a host at budgets 12 and 24: 0 of 50 flights threw (4,241 welds), 0 births refused.
   `p-dir`: `Universe.born` under a destroyed vessel's id and under a standing row's id answers `null`, no throw.
   The builders' cases under the mutation `origin` (a piece named by its present craft and part, not by its part's
   origin): 16 cases FAIL in three files - tests/unit/docking/crashIds.test.ts (8), uniqueIds.test.ts (7),
   idFuzz.test.ts (1). They hold the finding. (islandBytes, wreckScenes and tests/universe/refused-birth pass under
   it: they are of the bytes, of the scenes and of the backstop.)
2. THE BOUND: CURED FOR ORDINARY CONTACT. `p-host`, the scene the universe's builder flew: one collision on a shared
   host, behind in 0 of 900 passes, 12 steps a pass, a pass 3.2 ms at the median (p99 10.1, the largest 40.5); 7
   collisions (64 members) 0 behind; 15 collisions (135 members) 0 of 120 behind. `p-work`, units a step against the
   allowance of 833: free flight 11.8; docking with one to four ferries 43 to 101; docked 6.4; an undock under thrust
   at most 45; two ferries colliding 26.8 at the mean, 64.8 at the most; a lander 4.6 to 6.4. No step over the
   allowance anywhere. The builders' case under the mutation `pair` (a pair in the contact regime weighed 400 units):
   tests/universe/step-cost.test.ts FAILS, 3 of its 4 cases ("ordinary contact keeps real time", "the number",
   "the review's collision on a shared host"). It holds the finding.
3. THE CRASH LAW: CURED. `p-land`, 271 flights of review 3 and 21 new: the law by the whole speed holds in all. A
   capsule at sink 1 m/s and 50, 500, 1,600 m/s across is destroyed and its crew lost (review 3: it slid away whole);
   a lander at 60 m/s straight down loses its crew. At the edge (set F): a capsule sinking at 0.5 is whole at 8.9 m/s
   across and gone at 9.2 (tolerance 9); a lander's legs hold at 3.8 across and collapse at 4.2 (4); a capsule
   spinning at 6 rad/s about its axis is destroyed at sink 1, a lander turning at 0.8 rad/s loses its legs - the speed
   a part meets counts its own turning. Between vessels, `p-blast` B2: a cover of 60 kg (tolerance 6) is destroyed
   against the station at 6.5 m/s and above; two covers are whole at 12 and both gone at 14. The builders' cases under
   the mutations `normal` (the ground judged by the normal speed again) and `vv` (the share between vessels scaled by
   0.6): under `normal` tests/unit/docking/hardFall.test.ts FAILS in 8 cases (7 of its SIDEWAYS, 1 of its SLOPES);
   under `vv` 8 cases FAIL in three files (damage.test.ts, hardFall.test.ts "vessel against vessel",
   toleranceEdge.test.ts). They hold the finding on both sides. (crushedGear.test.ts passes under both: it is of
   another matter.)
4. THE HIDDEN STATE: CURED. `p-step`, an encode, decode and step at every tick of 21 falls: 21 of 21 "at 0 ticks".
   The builders' sweep under the mutation `legs` (a collapsed leg's pad not placed, the fault as it was):
   tests/unit/docking/roundTripFalls.test.ts FAILS in 6 cases (the lander's hard falls on the Earth and the Moon, the
   request's pile at 20, 22 and 26 m). It holds the finding. (roundTripScenes.test.ts passes: its scenes collapse no
   leg.)
5. THE STALE LEVER: CURED. `p-own` O4: a neutral lever is accepted while docked; after the undock nothing fires and
   the speed stays 0.071 m/s.
6. THE HELM'S EDGES: CURED. O3: a dead capsule's pilot has her levers recorded and steers nothing (`rcs` refused "Not
   at the helm"; three seconds of pitch lever leave the body rate at 0.00668). O5: `helm` to another's craft or part
   is refused "Not her craft", by one who does not hold it "Not at the helm". O6: a seat naming the station is refused
   "Another pilot's craft". The builders' case under the mutation `lever` (a lever refused to one not at the helm, as
   before): tests/unit/docking/helmEdges.test.ts FAILS, 2 of 4 (its O3 and O4). It holds the finding.

Regression, flown again and unchanged: `p-cut` 48 of 48 flights hold the cut's law; `p-envelope` 18 of 18 on one hash,
twice and from bytes.

## 3. The cures as new code

### 3.1 The identity scheme (contact-docking-14: a part's origin and a count)

- A WRECK OF A WRECK, AND IDS ACROSS A HAND-OVER BY VALUE AND A RESTORE FROM BYTES: `q-ids`. Two islands of craft of
  one vehicle crashed about a point; every 7th tick a seeded act - a vessel moved by value to the other island
  (remove, encode, decode, add), an island restored from its own bytes, a vessel destructed. Five sets, 70 flights of
  30 s: 8,878 vessels born, 4,281 welds, 5,837 moves by value, 15,856 restores, 1,865 destructs, counts up to `~9`.
  Checked every tick: no single-craft vessel id ever names a second craft; no craft id in two vessels; no two live
  parts of one origin; every piece's id is `soloIdFor(origin, count)` of its root and reads back by `parseSoloId`;
  `idGuard` 0. FAULTS: 0 of 70.
- AN UNDOCK AT THE TICK OF A BREAK: `q-asm`. A station with three piloted ferries hard-docked; the core destroyed;
  an undock and the destruction at one tick in both orders; two undocks and the destruction. In all six: ids once,
  an assembly id exactly where a vessel holds two craft, every pilot with her capsule; a replica decoded from the
  bytes of before and given the same input makes the same ids and the server's hash; decoded after, one hash; two
  seconds flown on, lawful.
- THROUGH A HOST: `q-host`, six to 24 craft crashed beside a pilot's capsule, 62 flights at budgets 12, 24 and 64:
  0 flights threw, 0 births refused, `idGuard` 0. What it found in the directory is finding N1 (section 5).
- ACROSS A KILL AND A RESTORE OF THE HOST: `q-host` with KILL=1 FLUSH=1. The same crashes, the host killed at seeded
  passes while the craft break (everything written first, as the package's own cases of a host that is gone do it),
  its islands restored by another, the flight flown on: 40 flights, 314 kills and restores, 5,074 vessels born, 3,310
  welds - 0 flights threw, 0 births refused, 0 rows at odds, `idGuard` 0. (With the last pass's writes withheld: see
  N2.)
- NOT FLOWN: a dock of two assemblies each born of a split (section 7).

### 3.2 The crash law by the whole speed (contact-docking-15)

`q-crash`, two pieces of debris met face to face, the island against the law (`dv_own = |v_rel| x m_other / (m_own +
m_other)` against the part's tolerance):

- GRAZING: two covers at 20 and at 100 m/s across with 0.1 to 3 m/s along the normal: both destroyed, every line. A
  cover on a tower at 8, 20 and 100 m/s across: the cover destroyed, the tower whole.
- OBLIQUE: two covers at a whole speed of 11 m/s (5.5 each, under 6) from head-on to 88 degrees: both whole at every
  angle; at 13 and at 20: both destroyed at every angle. The direction does not enter.
- VERY DIFFERENT MASSES: cover, tower and adapter pairs from 5 to 150 m/s: the island's outcome is the law's in every
  line in which the two touched.
- MY PROBE'S MISSES, NOT FAULTS: 9 lines "never touched" and the 8 "mismatch" lines they make are a panel my
  placement flies past. They say nothing about the law.
- Read, not flown: a vessel held on the body counts the mass it carries, not the body's (damage.ts).

### 3.3 The `jump` input (island codec 7; the host's side 4be55f3e)

- THE LAW OF THE CUT WITH JUMPS: `q-jump`, review 3's `p-cut` with a `jump` among the host's seeded acts. Near and
  Armed company, jumps to 400 and 7,200 ticks: 48 of 48 flights hold the law (every landing of the server a landing
  of the replica on one hash), with restores and rejoins. The capsule alone, the same seeded flights with every jump
  capped at ten minutes: 24 of 24, up to 377 jumps a flight (16 of the 24 were ended by my probe's own budget of
  40,000 calls, and held to the law as far as they flew).
- WHAT ONE JUMP COSTS: `q-jump2`. The server's island, given a jump and advanced as host.ts `land` does: ONE rails
  advance at every length - 1, 3, 10, 30 minutes, 1 hour, 6 hours - for the capsule alone with its pilot (and 30 days:
  0.6 ms), two seated capsules 5 km apart, a lander asleep on the Moon seated and not, the capsule with an Armed piece
  2 km off, the capsule with nobody aboard, and both Armed. At most 0.6 ms. The one thing that grows with the length
  is the Armed tier's sweeps: 2 at ten minutes, 13 at an hour, 78 at six hours (one per 277 s in low orbit:
  armed.ts:551), microseconds each. A REPLICA decoded from the bytes of before and given the same input follows in one
  advance on the server's hash, 0.1 to 0.5 ms, 30 days included.
- WHO GIVES ONE: host.ts:3020 in `land` only (the directory's account, to the tick the directory holds the island
  at). Nothing bounds its length and the work bound does not stand between it and `island.advanceTo`; by the
  measurement nothing needs to.
- WHERE A JUMP IS NOT A LANDING, BY ITS OWN RULE (`q-jump2` with NEAR=1; the run's exit code 1 is an empty suite of
  mine, its 4 cases pass): (a) an island that must integrate. The capsule, seated or not, with a piece at rest 85 m
  off (inside the Armed tier's margin): both are integrated, the jump stays in force and every call is one step - 300
  calls, 300 ticks. host.ts `land` then answers false and the island "comes forward by its steps"; whether the
  directory lets a clock jump over such an island (its screen, U10) I did not check. (b) a jump replaced. A jump to
  +72,000 in force and a second one queued ten ticks on, to +50: both accepted, the island moves 10, 40, then 2 and 4
  ticks a landing - the later jump is the one in force, and past it none is. The product's only giver stamps its jump
  where the island stands, so it queues none; said because it is what my own probe ran into (section 6).

### 3.4 Also new and looked at

- A LANDING THE RULE IMPLIES IS NOT JOURNALED (9148220d): `p-cost`. A coasting island under the cut: 300 rails
  advances in 10 s and 0 journal rows, 0 writes (review 3: 30 rows a second).
- NOT EXAMINED: tests/unit/docking/followedEnds.test.ts (9e1b56ec), readNoWrite.test.ts (1723e91a) beyond their
  passing in the suite's own runs.

## 4. The bound as it stands at 87f85248

The allowance is 833 units a tick; the weights in force count a step, a free step and a pair sub-step, and weigh a
pair in the contact regime and a pair pass 0 (the first fit).

- ORDINARY CONTACT IS NOT SLOWED (section 2, item 2).
- A WRECK IS NOT BOUNDED BY IT. 15 collisions, 135 members, shared host: a pass's work 1,846 units at the median and
  7,942 at the most, of 9,996 allowed; its wall time 12.7 ms at the median, 57.8 at p99, 113.1 ms at the most - a
  pass of 100 ms. The other pilot's island was behind in 0 passes.
- A PILE (`q-pile`, one island, per step):

  | scene | units a step | wall a step | under the bound |
  |---|---|---|---|
  | 200 launched craft 8 m apart | 2,571 | 37 ms | 32 % of real time; those steps cost 1,440 ms a second here |
  | 60 launched craft 8 m apart | 604 | 8.4 ms | 100 % of real time, at 101 % of a core |
  | 400 pieces of debris 8 m apart | 5,784 for four steps (84 to 314 ms each), then 330 with 64 members | 2.9 ms | real time after the budget's welds |
  | 200 launched craft 30 m apart | 366 | 1.6 ms | real time, 19 % of a core |

  A unit of pile work costs 14 microseconds here, a unit of the other scenes 4 to 9. So the bound does slow a pile of
  200, but to a rate that still asks more than a core; and a pile of 60 passes it whole while taking a core. What a
  pile does under the bound as it stands: it takes the host's thread. That is the open matter the lead named
  (docs/requests/lead-26.md); my numbers are one more scene for the fit, and say the pile's own term cannot stay 0.

## 5. New findings, ranked

N1. A ROW LEFT STANDING IN THE DIRECTORY AFTER A CHAIN OF BUDGET WELDS IN ONE REPORT (the universe's side, a5d87181's
ground). `q-host`, no kills: at the end of the flight a row says a vessel is in the island and the island has no such
member - in 3 of 24 flights at vessel budget 12, 0 of 16 at 24, and 1 OF 22 AT THE DEFAULT BUDGET OF 64 (16 craft
crashed). No call threw and the island itself is lawful. The mechanism, from the island's own reports of the flight
at the default: `fp~apex-cover`, a row since pass 4, is welded by the budget into `ff~capsule-adapter`; that piece was
BORN, TOOK THREE PIECES AND WAS ITSELF WELDED INTO `ff~ascent-stage` WITHIN THE SAME REPORT, so it never had a row
(host.ts:3400, "never had a row: there is nothing to follow"); `lineage.weld` refuses a weld whose `into` has no row
(lineage.ts:182); the host logs "is not followed by the directory: the two are not both vessels of island i2" and the
first piece's row stands, unattended, for good (in the same flights with the host killed and restored along the way
no such row is left at the end: 0 of 40). host.ts:3396 says what such a row does: it goes back to the directory
as a vessel where it last was when the island closes - a vessel whose parts are in another vessel. I did not fly what
becomes of it then.
A CURE MUST HOLD: every piece a report says was welded ends as a tombstone that names the vessel holding its parts AT
THE END OF THAT REPORT - the chain followed through pieces that never had a row - or with no successor where the
holder is gone in the same report; a case of exactly this chain (a piece with a row welded into a piece born and
welded on in one report); and, at the end of every wreck flown through a host, the check my probe makes: every row
that names an island is a member of it and every member has its row.

N2. A HOST THAT DIES WITH ITS LAST WRITES UNWRITTEN, IN A WRECK: A QUESTION, NOT A FINDING. With every kill flushed
first the restore is lawful (3.1: 0 of 40). In my first run half the kills were made WITHOUT the flush - the store a
pass behind a directory that lives and has already taken that pass's births and ends - and then 12 of 40 flights
threw out of a pass (2 of the 6 printed are my harness, "nothing was ever written"; 4 are the universe's "head of X
would decrease (U1)") and 192 births were refused in words, each piece taken out of the island. I made that state by
hand in the rig and cannot say the product reaches it: the package's own cases always flush before the host dies.
WHAT WOULD SETTLE IT: the universe's builder saying whether a host can die between a report the directory absorbed
and the write of its journal; if it can, this is a throw out of a pass of review 3's class, and a cure must hold a
restored island replaying to the directory's tick before it reports, with a wreck in progress.

N3. THE BOUND COUNTS A WRECK AND A PILE TOO CHEAPLY (section 4; known to the lead and open). A cure must hold: over the
scenes of the fit and a pile of launched craft, a step's units times one constant is its wall time within a stated
factor; a pile at the allowance costs under a stated share of a core; and `p-host`'s ordinary scenes still hold real
time (review 3's finding must not come back by the weights).

N4. A DEAD FIELD (minor). `vessel.helm.accountId` is `null` with a pilot at the helm (`p-own`); nothing sets it
(island.ts copies it to itself at :4268, :4440, :4497; codec.ts:723 carries it) and facade.ts:143 reads it. A cure:
take it out of the state, or set it where the helm is given and hold it by a case that reads it with a pilot seated.

## 6. The job of mine that did not end

WHAT IT SAYS OF THE PRODUCT: NOTHING. My first run of `q-jump` (started 08:17Z, pid 54768) had not ended when this
was written. The fault is my probe's: its loop went on asking the island for the tick of a jump that a later, shorter
jump of the same seeded flight had replaced, and the island walked its grid toward it, lawfully, 4 ticks a landing,
under bounds of mine that a 30-day target turns into hours. I tried to stop the job by its process id; the permission
system refused; I tried no other way and told the lead. The probe now has budgets that end it and its jumps are
capped (the capped flights are the ones reported in 3.3).

## 7. Left on review 3's ground, and not checked

LEFT ON THE OLD GROUND (review 3 found them right, nothing I know of has touched them): review 2's findings as review
3 judged them; the capture envelope beyond `p-envelope`; the tunnelling, determinism and replica probes (`n-*`,
`r1-*`); the package's whole suite (only the 14 files of the mutation runs were run here).

NOT CHECKED:
- a dock of two assemblies each born of a split;
- bytes of before the scheme (the design's assumption A3) beyond the package's own fixtures;
- a jump through the universe (the directory's screen U10, a pilot's offer); only the island's input and the host's
  one call site were measured and read;
- the client (src/client/net) beyond `followSchedule` on a replica island;
- followedEnds.test.ts and readNoWrite.test.ts as cases (not mutated);
- a machine of the production's class: every time here is this machine's.
