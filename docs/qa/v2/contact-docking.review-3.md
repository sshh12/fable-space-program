# contact-docking: independent review 3

Reviewed state: commit `302569c9d13d` (the export `out/scratch/at-head/302569c9d13d/tree` made by `tools/dev/at-head.mjs`).
HEAD moved many times during the review (e3604546 at its start, af5978940789 at the last run); every run was on the export
of 302569c9d13d through the gate, class cpu, one job at a time, none on the working tree. Two things filed or built
after that commit were told to me by the lead during the review and are named where they belong: request
contact-docking-13 (finding 4) and island codec version 7 (not in the export, not reviewed). Reviewer: independent, built
nothing of it. Order of work: review 2 and its probes, the builders' account (docs/handoff/contact-docking.md 18 to 23 and
its STATE lines, the lead's decisions), the code, then probes of my own; the account held against the runs row by row.

Terms used below (review 2's). An ISLAND is a group of vessels simulated together at 120 ticks a second; the AUTHORITATIVE
island (the server's) solves contact, a REPLICA (a client's) solves none and follows the server's log. A STEP integrates
every member for one tick; a RAILS ADVANCE moves every member along its orbit over many ticks at once; the tick an advance
ends at is its LANDING. THE CANONICAL CUT is the rule of where an island on rails may land in a shared universe (a grid
of the control interval, four ticks, times the island's rate; every tick it steps; every tick its log names). The HELM is
the one seat whose levers a vessel takes. A WELD makes one vessel of two pieces of debris; a LINEAGE is the launched craft
a piece descends from. A SHARED HOST is a host of the shared universe (`HostOptions.shared`): what the server's shard is
since a3a91553.

Probes and logs: `out/scratch/contact-docking-review-3/` (git-ignored). Every probe runs on the export through the gate:

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=302569c9d13d -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-review-3/vitest.config.ts <probe name>

`n-*` and `r1-*` are review 2's and review 1's probes with two changes only (the export's path, the directory they write
to); `p-*` and `n-pilot5` are new. Each writes `<name>.out.txt` beside itself; the lines quoted below are from those files.

## VERDICT: NOT READY

ONE FAULT MAKES IT SO (finding 1): A CRASH OF CRAFT OF ONE VEHICLE, ENTERED THROUGH A HOST UNDER THE RULES' OWN NUMBERS,
THROWS IN THE EXECUTOR'S CALL - the directory's "vessel id ... was issued before (ids are never reused)" - within the
first second of the crash: in 6 of 20 seeded flights with sixteen craft, 8 of 10 with twenty-four and 1 of 20 with six
larger craft (none in 20 with ten craft, none in 80 with two, three and four larger craft); under vessel budgets of 12
and 24 in 11 of 50 with six and ten craft. The island had issued, for a craft, the id of another
craft that an impact had just destroyed: "an issued id is never issued again for another craft", the law island codec
version 6 was built for, holds only for an id a weld ended.

What holds is much. Review 2's three faults of an ordinary docked flight (a pilot who stages while docked; a pilot not at
the helm and her own craft; `stage`, `abort`, `controlPoint` and the seat's craft) are cured, each from the side review 2
flew and from another. The docking pilot's three faults are cured. The schedule's law holds under the canonical cut in
48 seeded flights of mine with every applied kind of input, rate changes, merge ticks, restores and rejoins (115,373
landings held, none not the server's). The host's bound is in effect on a shared host. The capture envelope is exact at
every limit. The golden flight stands (38 of 39, `d534fd6218d2189d` at 596,915 steps); the package's suites and
tests/universe are green (1,541 passed, 0 failed).

WHAT WOULD CHANGE THE VERDICT. To READY WITH CONDITIONS: finding 1 cured in the island and in the directory, `p-ids4`'s
flights flown through a host without a throw and `p-ids3`'s without an id that names two craft. The conditions that
then remain (findings 2 to 4; each a builder's order or a decision of the lead):

- B. (finding 2) The bound that cures review 2's finding 4 slows ORDINARY contact: on a shared host one collision of two
  ferries leaves the pilot's island behind real time for the 90 s flown (3,862 ticks short at 80 s, 3,681 at the end)
  while the pass costs 1.1 ms of its 100; three ferries docking at one station at once run at 69 % of real time.
- C. (finding 3) The law of the hard landing as the lead wrote it is not what the code judges: sideways a part meets
  the ground at any speed (a capsule skids on flat ground at 1,600 m/s, crew alive), and vessel against vessel a part is
  whole after 1.5 to 2 times its crash tolerance. A decision: the sentence, or the code.
- D. (finding 4; request contact-docking-13, filed after this commit) A step is not a function of the island's bytes
  while a craft rests on collapsed legs: found on this export, with where it comes from.

LINES FOR THE LEAD:

- A. THE BLOCKER. The island issues an id only when it can know that id free: way 2 covers an id a weld ended; an id
  whose bearer was destroyed or left needs a rule too, counted generations included (or the derived id must not depend
  on a part's NAME where the part came from another lineage). With the cases of `p-ids` I1 and I2, of
  `pileTheWeldRuleTakes` with the panel of another wreck, and of `p-ids3` / `p-ids4`'s seeds. And the directory: a birth
  under an issued id must not throw inside a pass (universe-directory).
- B. (universe-directory, with contact-docking for the unit) the allowance and the unit of a pair in the contact regime
  measured on what they bound: wall time. Today 3 pairs in contact are over the allowance (3 x 32 units against 69) and
  cost a hundredth of a tick. With the cases: one collision of two ferries holds real time once its first seconds are
  over; three ferries dock at one station in real time; the pile of 200 launched craft stays bounded.
- C. The lead's sentence or the code (finding 3), and whichever stands gets cases sideways, lying down, on water and
  vessel against vessel around the tolerance (the package has none).
- D. A collapsed leg's pad is placed from the vessel's state at every step, not left where the structure cache last put
  it (finding 4), with the case of an encode, decode and step at every tick of a craft resting on crushed legs.
- E. A seat that is not at the helm holds no lever (finding 5), and the smaller things of findings 6 and 7.

## FINDINGS, most severe first

### 1. BLOCKER - an issued vessel id IS issued again for another craft, and a host's pass throws at it

Repro: `p-ids` (I1, I2; I3 the control), `p-ids2` (by flight of the package's own scene), `p-ids3` (plain crashes at
the island; `STACK=1` the same with the host rig's craft), `p-dir` (the directory's side), `p-ids4` (THROUGH A HOST;
`DEFAULT=1` under the rules' own vessel budget, `BIG=1` few large craft).

What the builders say (hand-off 21.2, tests/unit/docking/islandBytes.test.ts): "AN ISSUED VESSEL ID IS NEVER ISSUED AGAIN
FOR ANOTHER CRAFT"; way 2: "the vessels that can derive an ended id are those that hold a craft of its lineage, and every
one of them keeps its record".

What is wrong. The id of a piece is `<lineage>~<name of its root part>`. Way 2 remembers such an id only where A WELD
ENDED it and a member holds a craft of the lineage. A part of the same NAME from another launch of the same vehicle (two
Kestrels have the same instance names) that is welded into a piece of the lineage and breaks off again derives the id of
the lineage's OWN part of that name. That id is another craft's: free in this island when its bearer left the island (it
lives in another island, or is a passive row of the directory) or was destroyed here - no weld ended it, so nobody keeps
it. The same holds of a counted generation: `<id>~2` is issued, its bearer is destroyed, and `<id>~2` is issued again
(the count kept is the highest generation a weld ENDED, not the highest issued).

What I saw (`p-ids`; the tower of wreck alpha, the apex cover of wreck beta welded into it under a vessel budget of one,
the cover's part then cut off by the `split` a collision makes; alpha's own cover not a member):

    I1 in island i-2 lives alpha~apex-cover (craft alpha.apex-cover)
    I1 welds at the first control tick: [{"v":"beta~apex-cover","into":"alpha~les","craft":"beta.apex-cover","renamed":[]}]
    I1 THE PIECE BROKEN OFF alpha's tower (the part that was beta's cover) IS ISSUED: "alpha~apex-cover" - the id borne in island i-2 by another craft: true
    I1 the real alpha~apex-cover enters island i-1 by the host's add -> refused (Already a member); members alpha~apex-cover, alpha~les
    I1 the broken-off piece moved by value into island i-2 (Island.add) -> THROWS island i-2: vessel "alpha~apex-cover" is already a member
    I2 alpha~apex-cover destructed -> true; members alpha~les; retiredIds []
    I2 THE PIECE BROKEN OFF IS ISSUED: "alpha~apex-cover" - the id the destroyed cover bore in this island: true
    I3 with alpha's own cover a member: the piece is issued "alpha~apex-cover~2"

By flight, no operation by hand (`p-ids2`): the package's own shared scene `pileTheWeldRuleTakes`, its panel a piece of
another wreck ('other') instead of the tower's ('pile'). The scene's guarantee "the panel again, as
`pile~fairing#panel0~2`" holds only because all its pieces are of one wreck:

    [panel of "pile"]  vessels born in the flight: ... +10: pile~fairing#panel0~2 (craft pile.les.fairing#panel0; ...)
    [panel of "other"] welds: +3: other~fairing#panel0 into pile~les (contact)
    [panel of "other"] vessels born in the flight: ... +10: pile~fairing#panel0 (craft pile.les.fairing#panel0; parts fairing#panel0)
    [panel of "other"] members at the end: ... pile~fairing#panel0(pile.les.fairing#panel0) ended [] ...; retiredIds []

The directory's side, run (`p-dir`, a shared host's universe; `Universe.born` is what the host's `absorb` calls for a
birth with no row, src/universe/host.ts:3069):

    cover-1 destroyed: remove -> removed; its row is deleted
    (a) Universe.born in Ann's island under the id of the destroyed vessel -> THROWS: universe: vessel id "cover-1" was issued before (ids are never reused)
    (b) Universe.born under the id of a vessel whose row stands elsewhere -> THROWS: universe: vessel id "cover-2" was issued before (ids are never reused)

In the host a birth under a row that stands is passed over before `born` is asked (src/universe/host.ts:3066, "a vessel
whose row stands is said again in the same words: nothing to enter"): the island then holds a member that shares the row
of another craft, read not run. A birth under a deleted row's id (a destroyed vessel's) reaches `born` and throws
inside the pass: flown, below.

How likely. It takes two craft of one vehicle, a weld across their wrecks (the weld rules take the lightest piece into
what it touches, whatever its wreck), a later break of that weld's joint, and the lineage's own piece of that name gone
or away. IT HAPPENS IN PLAIN CRASHES: `p-ids3` flew 60 seeded crashes of ferries of one vehicle about one point (40 s
each, the island's own rules, nothing made by hand) and recorded every vessel id with the craft it names:

    6 ferries of one vehicle crashed about one point, vessel budget 12, 40 s: 30 flights, 1353 vessels born, 981 welds; FLIGHTS IN WHICH A VESSEL ID NAMED A SECOND CRAFT: 1
       seed 229651: "fa~sc-lyra-a" named fa.sc-lyra-a [parts sc-lyra-a] (impact at +25) THEN fa.sc-sm.sc-lyra-a [parts sc-lyra-a] (welded into fb~sc-sm at +87)
    10 ferries of one vehicle crashed about one point, vessel budget 24, 40 s: 20 flights, 1565 vessels born, 920 welds; FLIGHTS IN WHICH A VESSEL ID NAMED A SECOND CRAFT: 3
       seed 15838: "ff~sc-quad-2" named ff.sc-quad-2 [parts sc-quad-2] (impact at +38) THEN ff.sc-lyra-a.sc-quad-2 [parts sc-quad-2] (a member)
       seed 55433: "fj~sc-quad-3+2~2" named fj.sc-sm.sc-quad-3+2 [parts sc-quad-3+2] (impact at +147) THEN fj.sc-sm.sc-lyra-a.sc-quad-3+2 [parts sc-quad-3+2] (welded into fj~sc-lyra-a+2~2 at +167)
    16 ferries of one vehicle crashed about one point, vessel budget 64, 40 s: 10 flights, 1098 vessels born, 142 welds; FLIGHTS IN WHICH A VESSEL ID NAMED A SECOND CRAFT: 0

In each the first bearer was destroyed by an impact and the id went to another craft (the last line of the second set: an
id of a counted generation, `~2`, issued twice - the count is kept only for what a weld ended). With the host rig's
craft (the Meridian stack, four stages fired; `STACK=1`) 4 of 30, 12 of 20 and 1 of 10, e.g.

    seed 7919: "fa~lyra-a" named fa.lyra-a [parts lyra-a] (impact at +1) THEN fa.lyra-d.lyra-a [parts lyra-a] (welded into fa~lyra-d at +7)
    seed 87109: "fe~lyra-a~2" named fe.descent-stage.lyra-a [parts lyra-a] (impact at +75) THEN fe.ascent-stage.lyra-a [parts lyra-a] (welded into fe~lyra-d~3 at +79)

In review 1's three seeded flights (`r1-probe-determinism`, pieces of several wrecks) "a vessel id that named two craft:
none".

THE TWO HALVES JOINED IN ONE HOST (`p-ids4`: the same seeded crashes entered through a `UniverseHost` by value, a pilot in
her capsule 150 m off, the executor in passes of 100 ms; a flight ends at its first throw; the craft are the host rig's,
the Meridian stack with four stages fired, which the probe's lines call ferries):

    6 ferries of one vehicle crashed about one point beside a pilot's capsule, THROUGH A HOST, vessel budget 12, 40 s in passes of 100 ms: 30 flights, 2820 vessels born, 1981 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 4; ...
       seed 87109, pass 6 (0.6 s): universe: vessel id "fe~lyra-a~2" was issued before (ids are never reused)
       seed 190056, pass 5 (0.5 s): universe: vessel id "fa~payload-adapter~2" was issued before (ids are never reused)
    10 ferries ..., vessel budget 24 ...: 20 flights, 2737 vessels born, 1689 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 7; ...
       seed 7919, pass 0 (0.0 s): universe: vessel id "fa~lyra-a" was issued before (ids are never reused)
    UNDER THE RULES' OWN VESSEL BUDGET (`DEFAULT=1`):
    10 ferries ..., vessel budget 64 ...: 20 flights, 2047 vessels born, 26 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 0; ...
    16 ferries ..., vessel budget 64 ...: 20 flights, 3433 vessels born, 770 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 6; ...
       seed 55433, pass 9 (0.9 s): universe: vessel id "fa~stage-separator" was issued before (ids are never reused)
    24 ferries ..., vessel budget 64 ...: 10 flights, 2208 vessels born, 1072 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 8; ...
       seed 31676, pass 4 (0.4 s): universe: vessel id "ff~payload-adapter~2" was issued before (ids are never reused)

The ids thrown at are the ids that named two craft at the bare island in the same seeds (7919 `fa~lyra-a`, 87109
`fe~lyra-a~2`, 190056 `fa~payload-adapter~2`). It needs wreckage enough for the weld rules to work while the craft are
still breaking (over the vessel budget, 64 members: ten such craft do not reach it, sixteen do). With FEW LARGER CRAFT
under the rules' own numbers (`BIG=1`: the same stack with two stages fired, more parts a craft): two, three and four
craft 0 of 80 flights (0, 11 and 11 welds in all), six craft 1 of 20:

    6 STACKS (two stages fired) ..., vessel budget 64 ...: 20 flights, 2516 vessels born, 234 welds; FLIGHTS IN WHICH A CALL OF THE EXECUTOR THREW: 1; ...
       seed 110866, pass 6 (0.6 s): universe: vessel id "fb~m3-rcs-pod-b" was issued before (ids are never reused)

So today it takes a pile-up of six or more craft of one vehicle, or a lower vessel budget; and nothing in the rule keeps
it to the first second (a debris field that welds, breaks and loses pieces does the same later). `p-ids4`'s hosts are
not shared (no bound: the crash runs in real time); on a shared host the island makes the same steps more slowly.

Code: src/sim/island/island.ts:719 `issuedId`, :729 `endedThrough` (only a record of the same lineage and root, only
where a weld made one); src/sim/vessel/ended.ts (the rule); src/sim/vessel/ids.ts:180 `singleCraftVesselId`. The hand-off's
own "what is not covered" names an id ENDED in another island; this is an id that was never ended.

What a cure must hold: no island issues, for a craft, a vessel id that names or named another craft anywhere - whatever
became of the first (welded, destroyed, departed, in another island); a replica issues the same from the same
operations; no existing id of a stored island or row changes; and the directory's pass does not throw on a birth.

### 2. MAJOR for a player on the server - the bound that cures review 2's finding 4 slows ordinary contact

Repro: `p-host` (a shared host: `hostRig(.., { shared: true })`, no option of the caller's, as server/shard/core.ts:494 and
:561 and server/shard/seam.ts:315 make theirs), `p-work` (what the host's measure counts a step of this package's own
scenes at; `RECORD=1` the same with `recordOps`), `pileCost-review.log` (the builders' tool on review 2's scenes).

What is right. The bound is in effect on the server's kind of host: the rules' `contact.islandWorkPerTick` (69 a tick),
kept in a bucket, read where the caller states none (src/universe/host.ts:4156, :4216-4231, :4287-4293). In every flight
of `p-host` no call threw and the other pilot's island was behind in 0 passes. The pile is bounded by it: 15 collisions
(a wreck of up to 210 members) made 1 step a pass with the pass at 1.6 ms median, 43.9 ms the largest; unbounded the
same wreck holds real time here at 11.6 ms a pass (p99 24.4, the largest 67.1). The pile's own cost is what it was
(`pileCost-review.log`: 400 pieces, the four steps to the first control tick 507 ms, then 2.50 ms median; 200 launched
craft 33.3 ms a step).

What is wrong. The measure (`workOf`, src/universe/host.ts:234) counts every pair of members in the contact regime at
`subSteps x solverIterations` = 4 x 8 = 32 units, and the allowance is 69: THREE PAIRS IN CONTACT ARE OVER IT. The
allowance was set from "12.0 us a unit, the dearest unit measured" (src/core/contracts/net.ts:336-341). On this machine
(`p-work`) a unit that is a free vessel step costs 4 to 10 us, and the 32 units of a pair in the contact regime about
1 us each (a ferry docking: 0.055 ms a step for 34 units): the pair's units are some ten times dearer than its time.

`p-host`, ONE collision of two ferries at 150 m/s (tests/universe/step-work.test.ts's scene), 900 passes of 100 ms:

    1 collisions at 150 m/s, A SHARED HOST (the rules' bound, 69 a tick), 900 passes of 100 ms: members of Ann's island at the most 14; THE WALL TIME OF A PASS from the 11th on: median 1.1 ms, p99 4.8 ms, the largest of all 22.1 ms (pass 2); the island's steps a pass median 7 (12 asked), its work a pass median 770 / largest 820; behind in 867 passes, at the end 3681 ticks short of the live clock; said to Ann: "Behind: this island cannot hold real time"; BOB's island behind in 0 passes ...; no call threw
       THE WORK'S MAKE-UP from the 11th pass on, a step: 6981 steps; free vessel steps 9.7, probe sub-steps 0.0, pair sub-steps 4.0, pairs in the contact regime 2.55 (x 4 x 8 units each); how far behind: 10 s: 468 ticks short, 14 members; 20 s: 1218 ...; 40 s: 2101 ...; 60 s: 3212 ...; 80 s: 3862 ticks short, 14 members
    1 collisions at 150 m/s, a host that is not shared (no bound), 300 passes of 100 ms: ... THE WALL TIME OF A PASS from the 11th on: median 1.8 ms, p99 2.5 ms, the largest of all 3.3 ms; the island's steps a pass median 12 (12 asked) ...; behind in 0 passes

A wreck of fourteen pieces with two or three pairs resting on each other is behind real time for as long as they rest
(behind in 867 of the 900 passes; 30 s short of the live clock after 90 s), with 99 % of the pass unused. `p-work`, the
measure on the bare island's scenes:

    DOCKING, 1 ferry at one station ...: WORK A STEP median 34 ... (within the allowance)
    DOCKING, 2 ferries at one station ...: WORK A STEP median 67, p90 67, largest 67 ... (the allowance 69): 0 steps over it
    DOCKING, 3 ferries at one station ...: WORK A STEP median 100 ...: 617 steps over it; THE DEAREST SECOND'S MEAN 100.0 a step = 69 % OF REAL TIME on a shared host; wall time a step median 0.085 ms ... = 0.8 us a unit at the median
    DOCKING, 4 ferries at one station ...: WORK A STEP median 133 ... = 52 % OF REAL TIME on a shared host; wall time a step median 0.107 ms

Two visitors docking at one station at the same time are two units under the allowance; a third puts the station's
island behind while a step costs a tenth of a millisecond. (Free flight costs a unit a vessel: "the bound costs an
ordinary flight nothing" is true of a flight without contact, and tests/universe/pad-bound.test.ts holds that.)

Expected: the lead's decision on request universe-directory-36, "the bound must bound the worker's wall-clock share".
It bounds a count that is 5 to 15 times dearer than the wall time of these scenes, and the price is the pilot's: U18's
"Behind" in every collision that leaves pieces touching.

What a cure must hold: a collision of two craft and three craft docking at one station hold real time on a shared host
of the production class; the pile of 200 launched craft and the 400-piece blast stay bounded a pass; the measure stays a
count of the island's own (no clock). Whose: the allowance is the universe's rules number, the unit of a pair is what
this package's pass costs.

### 3. MAJOR for the law (a decision) - "a part that meets the ground, or anything, faster than its crash tolerance is destroyed or breaks off" is judged along the normal only, and vessel against vessel by an energy rule

Repro: `p-land` (271 flights on the vessel's own ground model, `stepVessel` on the suites' analytic ground as
tests/unit/sim-vessel/crushedGear.ts flies it: sets A flat Moon, B flat Earth-sized body, C slopes of 10 to 45 degrees,
D sideways and lying down, E water; the lander at touchdown mass and the capsule), `p-blast` B2 (vessel against vessel).

BY THE SPEED ALONG THE SURFACE'S NORMAL - what the code judges (src/sim/dynamics/contact.ts:358-374, a probe's first
contact, `closing > pr.crash`) - THE LAW HOLDS IN ALL 271: no part that met the surface over its tolerance (the tick
before and the tick of the meeting both over) was left whole and attached. The legs hold to 3.5 m/s and collapse from 4.0
on both bodies; the capsule holds to 8.5 m/s and is destroyed from 9.0 (its tolerance 9); on water to 10 and from 12 (12).
c4a1810e's band (4 to 6 m/s whole on crushed legs) is gone: at 4.0 to 7.5 m/s on the Moon the gear is destroyed in the
touchdown tick and the descent stage at +30 to +16.

BY THE PART'S WHOLE SPEED AGAINST THE GROUND (the sentence as written: "meets ... faster than") IT DOES NOT HOLD IN 28:

    MOON flat capsule sink 1 m/s lateral 50 m/s: touchdown at 50.01 m/s; destroyed 0 of 2 parts []; ... 2p asleep; crew alive
    MOON flat capsule sink 1 m/s lateral 500 m/s: touchdown at 500.00 m/s; destroyed 0 of 2 parts []; ... 2p MOVING; crew alive
    MOON flat capsule sink 1 m/s lateral 1600 m/s: touchdown at 1600.00 m/s; destroyed 0 of 2 parts []; ... 2p MOVING; crew alive ... BY WHOLE SPEED BROKEN: capsule(capsule#11: normal 3.06->2.87, speed 1584.3, tol 9; now in the craft)
    SEA capsule sink 3 m/s lateral 100 m/s: splash at 100.09 m/s; destroyed 0 of 2 parts []; ... crew alive

A capsule that meets flat ground at orbital speed with a sink rate under its tolerance skids on, crew alive; the
`touchdown` event itself states the whole speed (1,600 m/s). Only a standing leg is judged sideways
(`LEG_LATERAL_TOLERANCE_RATIO`, contact.ts:365). A probe that stays in contact is not judged again when the ground rises
under it (the first-contact rule), so on real terrain what ends a skid is the next probe's first touch or the g load,
not the speed. The rule is of the first vessel model (caf6ecac), older than this package; the sentence and the last two
changes of those lines (c4a1810e, 9efd7186) are this package's.

VESSEL AGAINST VESSEL (`p-blast` B2; src/sim/contact/damage.ts:134-152: above the floor of the tolerance a part is
destroyed when its half of the energy lost exceeds 1/2 m tol^2):

    B2 the cover: 1 part(s), 60.0 kg, crash tolerance 6 m/s
    B2 cover against the station at 9 m/s: collision at 9.00 m/s destroying []; parts destroyed 0; the cover IS A MEMBER STILL
    B2 cover against the station at 10 m/s: collision at 10.00 m/s destroying [wreck-a.apex-cover/apex-cover]; ...
    B2 two covers head on at 12 m/s closing: collision at 12.00 m/s destroying []; parts destroyed 0; members left 2
    B2 two covers head on at 14 m/s closing: ... destroying [wreck-a.apex-cover/apex-cover,wreck-b.apex-cover/apex-cover]

The same cover is destroyed by the ground at 6 m/s. Stated in damage.ts's header as the design; not what the sentence
says ("or anything").

What must be held, whichever is decided: one statement of when a part is lost that is true on the ground, on water and
between vessels, and cases at the tolerance for a meeting sideways, lying down, on a slope, on water and between two
vessels (tests/unit/docking/hardFall.test.ts flies straight down at a pole on flat ground only: every flight of it passes
with a part skidding at 1,600 m/s).

Also seen in `p-land`, none a break of the law:
- THE BLAST. A remnant is thrown by its own stage's explosion at up to 60 m/s a blast (`EXPLOSION_MAX_DELTA_V`,
  src/sim/dynamics/failure.ts:25, 129: the cap is per exploding tank and per piece; the impulse is 150 N s a kg of
  propellant left, shared by presented area): the lander at 8 m/s on the Moon loses its gear at +1, the descent stage
  at +16, and its capsule is thrown 835 m up and destroyed when it comes back at +7781 (65 s). The energy is the
  propellant's (4 MJ a kg stated with the event; the capsule's 60 m/s is far under it). It is bounded per blast, not per
  step: two tanks in one step are two caps.
- THE OUTCOME IS NOT MONOTONIC IN THE SPEED: on the Moon the crew is lost at every touchdown from 8 to 40 m/s (thrown up,
  destroyed coming back) and ALIVE AT 60 m/s ("destroyed 6 of 9 parts ...; at the end 1 vessel(s) 3p asleep; crew
  alive; highest after the touchdown 9 m"): the two blasts under the capsule take its 60 m/s away. The same on water at
  60 m/s. A capped blast as a brake: a thing to know, not a fault of the rule.
- A BYSTANDER (`p-blast` B1; src/sim/island/island.ts:2932 `blast`): a capsule held asleep on the ground is not moved at
  15, 30 or 60 m (a vessel held on the body is skipped, :2939); one in the air beside the pad is pushed 4.4 m/s at 8 m,
  2.1 at 15 m, 0.7 at 30 m, 0.2 at 60 m and loses nothing. At 8 m on the ground the lander's gear lands ON it: destroyed
  by the collision, not the blast.
- SINKING: the deepest any part stood in the ground in 248 land flights is 41.8 cm (the capsule's heat-shield probe at
  8.5 m/s on the Earth-sized body, for a few ticks) - the builders' stated give of one probe (0.43 m). Upright on flat
  ground the lander's parts stood 10.8 cm in at the most. On slopes of 30 and 45 degrees and lying down, parts stood
  26 to 36 cm in for some ticks (the stage separator 36.2 cm on the 45 degree slope at 10 m/s; the capsule's side probe
  31 cm lying down at 8 m/s): over the builders' 0.25 m, which their cases hold upright on flat ground and on 10
  degrees. Nothing fell through. On a 45 degree slope pieces slide on for good (friction 0.7 under the slope's
  tangent): 25 flights end "MOVING", all on slopes, sideways or afloat.

### 4. MAJOR for the law (known since, in motion: request contact-docking-13) - a step is not a function of the island's bytes while a craft rests on collapsed legs

Repro: `p-step` (a bare island; at EVERY tick of 21 falls the island's bytes are decoded into a second island, both step
once, the two are held byte for byte; before the step the vessel's own numbers and its structure's are held too).

    MOON scenario lander from 2 m: ... ONE STEP FROM THE DECODED BYTES IS NOT THE SERVER'S STEP AT 0 TICKS
    MOON scenario lander from 2.5 m: ... AT 69 TICKS (the first 26 and the last 270 ticks after the touchdown; 69 of them with the craft in ground contact before the step)
    MOON scenario lander from 3 m: ... AT 245 TICKS (the first 22 and the last 303 ...)
    MOON scenario lander from 3.5 m: ... AT 138 TICKS;  from 4 m: ... AT 226 TICKS;  from 4.5 m: ... AT 268 TICKS
    EARTH scenario lander at 3.12 m/s: ... AT 90 TICKS (the first 14 and the last 201 ...)
    MOON scenario lander from 10, 20, 22, 26, 30, 100 m; touchdown lander from 1 and 3 m; capsule; Earth 2, 3.5, 6, 8 m/s: AT 0 TICKS
       first: tick 252 (+22 after the touchdown; in ground contact before the step: true): faller: 6 leaves, e.g. .properAccel.z: 0.5398120693562062 / 0.5398120693562061 | .q.w: ... | .v.y: 0.017775846862867838 / 0.01777584686286785 | .w.x: ...
       tick +22: before the step the vessel's own leaves differ at 0; ITS STRUCTURE'S LEAVES DIFFER AT 150: ... struct.legs[0].probes[0].y: -8.600000000000001 / -8.6 | ... struct.legs[0].probes[1].y: -8.600000000000001 / -8.6 | ...

HOW WIDE. Exactly the flights in which the struts pass their stroke, the legs collapse and the craft RESTS ON WHAT IS LEFT
OF THEM (the scenario lander from 2.5 to 4.5 m on the Moon, 3.12 m/s on the Earth), from the tick after the collapse until
the craft sleeps; the last bits of v, w, q and the proper acceleration. Not where the legs hold, not where the gear is
destroyed at the touchdown (10 m and up, the request's own 20, 22 and 26 m on a bare island), not the capsule. A server
restored from those bytes and flown on ended in the server's hash in all six restores of each flight (the sleep takes the
difference away). The request's own flights (through a session, over a pile) I did not fly.

WHERE IT COMES FROM (shown by the probe, then read). Before a differing step the two vessels' own numbers are the same
and their structures are not: the pad of a collapsed leg stands at y = -8.600000000000001 in the flying island's structure
cache and at -8.6 in one built anew. Since c4a1810e `updateLegs` no longer places the probe of a broken leg
(src/sim/vessel/modules/legs.ts:48, "its pad stays at the deployed foot": it stays where the cache had it, which the
step before the collapse computed by `partPoint(part, legFootLocal(..))`), and a structure made anew (a decode, a rebuild)
places it by another sum. `Vessel.struct` is stated "derived ... holds no state of its own" (src/sim/vessel/types.ts:319):
for a collapsed leg it holds the pad's place.

What a cure must hold: `decodeIsland(encode(island))` steps as `island` does at every tick of a craft on collapsed legs
(the request's case), and so does an island whose structure was rebuilt between two steps; the soft touchdowns' digests
and the golden flight do not move.

### 5. MINOR - a lever latched before a dock steers the craft again at its pilot's undock

Repro: `p-own` O4. Ann flies her ferry to Sam's station (Sam at its helm); two ticks before the hard dock her RCS is off
and her translation lever is held forward. Docked, she is not at the helm; she lets the lever go; ten seconds later she
undocks and touches nothing.

    O4 docked, Ann lets the lever go (neutral controls) -> refused(Not at the helm); latched now {"pitch":0,"yaw":0,"roll":0,"translate":{"x":0,"y":1,"z":0},"throttle":0}
    O4 Ann undocks -> ok events helmChanged[a-ferry->pilot-a],undocked
    O4 +1.00 s after the undock, no key touched: her ferry's rcs true; speed between ferry and station 0.050 m/s; latched translate {"x":0,"y":1,"z":0}
    O4 +5.00 s after the undock, no key touched: ...; speed between ferry and station 0.143 m/s; ...
    O4 events in the 5 s after the undock: rcsPulse x4

Her seat keeps the levers it had when she lost the helm (the inputs that would neutral them are refused, as the table
says: src/sim/island/island.ts:3731), the assembly's RCS switch is the station's (on), and at the undock she is at her
ferry's helm with that lever: the ferry thrusts back at the port it left. Whether the client sends her levers again at
once when she takes a helm I did not look at; at the island nothing does. What must hold: a seat that is not at a helm
steers nothing later with what it held before (its levers neutral when it loses the helm, or kept current while aboard).

### 6. MINOR - who is at the helm, three edges

- THE PILOT AT THE HELM OF AN ASSEMBLY WHOSE OWN CAPSULE IS DESTROYED KEEPS THE HELM (`p-own` O3; the operation a
  collision makes): "helm craft a-ferry part sc-apex-cover", her levers "ACCEPTED", "3 s of her pitch lever: the vessel's
  body rate 0.00668 -> 0.03543 rad/s" - she turns the station and Bob's ferry; Bob (alive, aboard) cannot take the helm
  (the hand-over is the holder's alone; he can undock). The rule as written ("no command part left: the piece that holds
  her craft"); what the universe does with her seat at `crewLost` I did not look at.
- THE `helm` INPUT TAKES ANY CRAFT AND ANY PART OF THE VESSEL (`p-own` O5; island.ts:3827-3834): the holder handed the
  helm to himself "at Bob's craft, Bob's capsule -> accepted", then to Ann "at Bob's craft and Sam's core -> accepted"
  (helm craft b-ferry, part sc-core). No stack is staged by it (`stage` fired the seat's craft's, "Module separation" of
  the station for Sam: finding 3 of review 2 is cured), and the undocks after it left every pilot in her craft. No
  package sends a `helm` input (grep over src and server: the type and the island's handling only): the deliberate
  hand-over has no sender, so a pilot aboard a flown station still cannot be given its helm.
- `vessel.helm.accountId` IS STALE (`p-own` O5, "acct pilot-a" on the station after the helm had passed by rule and "acct
  null" on vessels whose pilot holds the helm): only the `helm` input writes it (island.ts:3834); `giveHelm` and `reseat`
  keep whatever it was. It is in the vessel's bytes (src/sim/vessel/codec.ts:708) and in the facade; `IslandMember.pilot`
  is the truth. One of the two should go or follow.
- A `seat` INPUT THAT NAMES ANOTHER'S CRAFT IS ACCEPTED BY THE ISLAND (`p-own` O6: Ann seated "in" the station fires its
  "Module separation", arms its port, undocks Bob). The universe names the craft from ownership (`seatCraftOf`,
  src/universe/sessions.ts:430), not the client: by reading. Where a pilot owns no craft with a command part in an
  assembly others own, `seatCraftOf` gives null and the island seats her in the HELM'S craft (another's): read, not flown.

### 7. NOTES

- THE CANONICAL CUT'S PRICE AT THE HOST (`p-cost`; the universe's F19 names "the journal under the cut" as in work). Ann
  alone in her capsule, coasting, ten seconds: without the cut "1 rails advances (0.1 a second) ...; JOURNAL ROWS 1 ...;
  writes given to the store 26 (2.6 a second ...)"; ON A SHARED HOST "300 rails advances (30.0 a second) and 0 steps;
  JOURNAL ROWS 300 (30.0 a second: advance 300); writes given to the store 626 (62.6 a second, about 7930 characters a
  second as JSON); wall time of the passes 0.144 ms a pass". With a ship 2 km off the same. Thirty journal rows a second
  for every island that coasts with a pilot aboard, where the directory's design had 0.2 (its hand-off's "a lobby of 40,
  idle: 8.0 rows/s"); it is what the law costs while a landing is a journal row.
- THE CAPTURE ENVELOPE IS EXACT AT EVERY LIMIT (`p-envelope`): at 0.97 of each limit (lateral 0.2 m, angle 6 deg, roll 6
  deg, closing 0.03 to 0.3 m/s, lateral speed 0.08 m/s, rate 0.6 deg/s) a capture and a hard dock in 5.2 to 10.5 s; at
  1.03 "captureLost(envelope:<that limit>)" and no dock; at 3 and 10 times the closing ceiling a collision at 0.9 and 3.0
  m/s (2 parts lost at 3.0: the ports, tolerance 2.5). Each of the 18 scenes flown twice and from its bytes: one hash.
- A PILOT'S STAGE WHILE DOCKED LEAVES A PIECE OF HER CRAFT ON THE STATION'S PORT (`p-own` O2: "crafts
  station+a-ferry.sc-apex-cover+b-ferry"): the apex cover and its port stay hard-docked, a craft of nobody; the station's
  owner can undock it (one side of the link is his). Right by the rules; said because nothing tells him.
- THE DOCKING PILOT that has given up stays given up when the cause goes away (`n-pilot5` R: the port disarmed 3 m off and
  armed again 2 s later: "GIVEN UP ... backed off to 7.7 m"): stated design, in words.
- `n-bytes` AS REVIEW 2 WROTE IT reads the fixtures with the day's library and now reports "vessel bytes differ" for every
  member (the events match: `docked@+670`): the comparison's fault that builder 15 traced (20.1), not the decode's. The
  package's fixture cases (V1 to V6b under `fixtureLibrary`) are green in the suite run; I did not write the probe again.

## REVIEW 2's FINDINGS, each looked for again

| review 2 | state | its probe on the export | a new probe from another side |
|---|---|---|---|
| 1 a pilot who stages while docked is left in the station | CURED | `n-nascent` V3: after the second press `visitor[1 parts; crafts visitor; pilot pilot-a; helm craft visitor]`, seat `{"v":"visitor","c":"visitor"}`, the station's helm vacant | `p-own` O2: Ann NOT at the helm (Sam flies his station, Bob docked too) stages twice: "helmChanged[a-ferry->pilot-a]", she is in `a-ferry` at its helm, Sam at his; her levers on Sam's vessel "Not at the helm". O2b, O2c: an abort at the helm and not at it decouples the seat's craft's module only |
| 2 a pilot not at the helm cannot undock her own craft | CURED | `n-sovereignty` S2, S3: "ANN (aboard, Sam at the helm) undock -> ok events helmChanged,undocked"; "pilot-b (not at the helm) undock own -> ok" (the probe's later lines send to a vessel she has left: its script, not the island) | `p-own` O1, each command on a fresh assembly of three craft: her port and the station's port she is docked to undock; her port arms; her stack fires "Service module jettison"; her abort, control point, lights; another's port, link and part refused in words; `sas`, `sasMode`, `rcs`, `fineControl`, her levers and her reference "Not at the helm" |
| 3 `stage`, `abort`, `controlPoint` act on the helm's craft | CURED | `n-sovereignty` (as above; its host `helm` input is now refused "Not at the helm": the rule changed) | `p-own` O5: Sam, the helm handed to himself at Bob's craft, presses stage: "stageFired[Module separation]" - his station's stack, Bob's and Ann's unmoved |
| 4 the pile's cost; the host's bound not passed by the server | THE BOUND IS IN EFFECT AND HOLDS THE PILE; ITS PRICE IS FINDING 2 | `pileCost-review.log` (the island's cost unchanged, as the builders say), `n-protect` (the cap: 0 and 1 protected as before, the others "Protection cap: 8 pieces of debris protected already") | `p-host`, `p-work` |
| 5 a replica's rails advances and the server's landings | CURED AT THE ISLAND UNDER THE CUT | `n-schedule` as written flies WITHOUT the cut (it is the host's option) and shows what it showed (T1 every fifth pass: 20 of 20 differ; T1c the piece's attitude) | `p-cut`: 48 seeded flights of 30 s under the cut - a turning capsule, an Armed piece, one piece entering and one leaving the armed margin; passes of 1 to 120 real ticks; the replica following at seeded intervals; 715 inputs of 11 kinds given through `encodeIslandInput` / `decodeIslandInput` at once and queued off the grid (levers and references of the helm and of a seat not at it, commands, seats, protect, rate 1 to 3, a merge tick set and withdrawn, add, remove, settle, timers), 117 restores of the server from its bytes and 91 replicas made again in flight: THE LAW HELD in all 48, 115,373 landings, none the replica missed, none it made alone. Its price: note 7, first item |
| 6 the docking pilot's three faults | CURED | `n-pilot` M "DONE ... RCS PROPELLANT USED 1.04 %" (was FAILURE "spent 20.9 %"); N 10.95 % (was -36.4 %); C, C2 "GIVEN UP: the closing rate nulled, backed off to 7.8 m ... collisions 0" (was a collision); E, E2 "is not armed by its owner (disarmed during the approach) ... backed off to 7.7 m" | `n-pilot5`: the target begins to turn 0.3 m off (Q) and its port is disarmed 0.25 m off (S): backed off, no collision; 0.6 % of propellant and a turning target (Y): no collision, said in words; the target shoved 0.3 m/s at the ferry 2 m off (V): docked; shoved 1.0 m/s from 4 m (W): one collision at 1.1 m/s, no part lost, given up in words |

What held in reviews 1 and 2 and holds again on this export: `r1-probe-tunnel` (384 flights, tunnelled 0);
`r1-probe-determinism` (three seeded flights of 2,000 ticks: beside the island decoded at every tick the same report and
hash; members in the reverse order one hash; `recordOps` and `compactOutcomes` on beside off one hash; "a vessel id that
named two craft: none"); `r1-probe-replica` (17 seeded runs with outcomes really dropped: "THE LAW after the drops: held
at every control tick" in 17); `r1-probe-physics` P1 (2.4 and 2.5 m/s nothing destroyed, 3 m/s the port);
`r1-probe-physics2` Q3 (the weld: mass to the last digit, angular momentum 1.68e-16 relative) and Q1 (no part destroyed
together and by neither alone); Q2 stops, as in review 2, where the station's port is destroyed (its measure needs that
port); `n-nascent` V1, V2, V4 to the digit of review 2 (deepest 108.7 mm with the throttle alone, 353.8 mm with the
pitch reversed, 420.3 mm with the assembly under thrust; the band at speed as many parts lost nascent as ordinary);
`r1-probe-readout` as before.

## WHAT IS NEW SINCE REVIEW 2, by the builders' claims

| claim | what I did | what I saw |
|---|---|---|
| "an issued id is never issued again for another craft" (way 2) | `p-ids`, `p-ids2`, `p-ids3`, `p-dir`, `p-ids4` | NOT TRUE: finding 1, the blocker. True where a weld ended the id and a member holds the lineage (I3; the package's cases) |
| "a welded piece moved to another island by value and broken off there is `~2`" | read; the package's case green | as said, for a piece of its own wreck |
| "no existing id changes"; "a vessel that keeps none has the old body byte for byte" | the corpus and the fixture cases (V1 to V6b, the pins) in the suite run | green; UNCHECKED by a probe of mine beyond that |
| `settle` and `clearing` as journaled inputs; `INPUT_REPLICATION` | `p-cut` gives 59 settles and every other applied kind through the island's own encoding | a replica fed only the bytes was the server at every landing; `clearing` and `destruct` were not in my flights (the package's inputCarrier.test.ts has both: green) |
| order within a stamp; an input queued before a session entered; a refused input | `p-cut`: inputs applied at once after the operations of their tick; replicas made from the server's bytes in flight (91, the queue in them); 56 inputs refused at once, queued ones refused at their tick | held. Two inputs that ARRIVE at one tick are applied in the order of arrival (island.ts:3603-3610): the carrier must keep that order - read |
| the hard landing (c4a1810e, 9efd7186) | `n-landing`, `p-land`, `p-blast`, `p-step` | the sinking and the 4 to 6 m/s band are cured (`n-landing`: "ticks with every part still there and the origin more than 2 cm under its resting height: 0" at 12.8, 19.8 and 26.8 m/s, 1 at 33.8); findings 3 and 4 |
| the step schedule's `stepped` records | `p-cut` (the replica steps where the runs say) | held |
| the shared scenes (tests/unit/docking/wreckScenes.ts) | the scenes' own cases in the suite run; `p-ids2` | they hold what they say AS BUILT; `pileTheWeldRuleTakes`'s "`pile~fairing#panel0~2`" is a property of its pieces being of one wreck (finding 1) |
| the protection cap | `n-protect` | 8 protected, the ninth refused in words; with 0 and 1 protected 8 pairs a step, p99 3.3 ms |

## THE GOLDEN FLIGHT

`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=302569c9d13d -- npm run -s test:mission`, once,
never with MISSION_UPDATE_GOLDEN (log `mission-302569c9.log`): 38 of 39 in 109.5 s. The one red is
`tests/mission/full-mission.test.ts:526`, the tile-identity line (earth `2344143b520fd3c4`, moon `76a83c421fcae8c9` flown;
`f5e6ef420bda7cea`, `597c5d666b132450` recorded). It stands after lines 524 and 525, which hold the step count and the state
hash against tests/mission/golden.json (596,915 steps, `d534fd6218d2189d`): those passed. As the builders expected.

## THE PACKAGE'S OWN SUITES

- `... -- npx vitest run tests/unit/docking tests/unit/sim-island tests/unit/sim-vessel` (log `suites-unit-302569c9.log`):
  92 files, 662 passed, 0 failed, 125.4 s.
- `... -- npx vitest run tests/universe` (log `suites-universe-302569c9.log`): 77 files passed and 1 skipped, 879 passed, 3
  skipped, 0 failed, 108.8 s.
The red list is empty on this export for these four directories. (The builders' "known red" rows are of other
directories - tests/unit/client, tests/unit/server, tests/net - which I did not run.)

## THE TESTS THEMSELVES

Cases that would still pass with the thing they hold broken, and what has no case:

- `tests/unit/docking/hardFall.test.ts` (39 flights) and `tests/unit/sim-vessel/crushedGear.test.ts`: every flight comes
  STRAIGHT DOWN, upright, on flat ground (hardFall at a pole, where the ground does not move sideways); the law is held by
  the speed along the normal. A part that skids at any speed, a craft lying down, water, a slope steeper than 10 degrees:
  no case (finding 3). `hardFall.ts`'s verdict 'EDGE' (over the tolerance the tick before, under it the tick of the
  meeting, the part whole) is not asserted: a band of about a metre a second above each tolerance is not held by it.
- `tests/unit/docking/islandBytes.test.ts` "an issued vessel id is never issued again for another craft",
  `retiredGrowth.test.ts`, `wreckScenes.test.ts`'s re-broken panel: every piece of every one of them is of ONE wreck
  ('alpha', 'pile'). The cross-wreck weld that finding 1 is made of has no case, and the title's sentence is wider than
  what the cases hold.
- No case decodes an island and steps it beside the original WHILE A CRAFT RESTS ON COLLAPSED LEGS (finding 4); the
  decoded-island cases of tests/unit/sim-island and the state copy's rings fly no such landing.
- `tests/universe/step-work.test.ts` and `step-bound.test.ts` hold that a wreck over the allowance falls behind and that
  another island does not; `pad-bound.test.ts` that a flight without contact is not slowed. None holds that ORDINARY
  contact (a collision of two craft once its pieces are apart or at rest, several craft docking) keeps real time
  (finding 2): the suite is green with a two-ferry wreck behind for the 90 s I flew it.
- No case holds a seat's levers across the time it is not at the helm (finding 5); `ownCraft.test.ts` and
  `seatGoesWithCraft.test.ts` check who is seated where and whose stack fires, with levers given at the helm only.
- `tests/unit/docking/canonicalCut.test.ts` does not restore its server from bytes nor make its replica again in flight,
  and gives one kind of input a flight; `p-cut` did both with eleven kinds and the law held - a gap of the case, not of
  the code.
- Review 2's list: cured as the builders say (the fixtures' continuations are held under their own definitions and do not
  skip; `nascentParts` :145, :205, :207 and `sovereignty` :79, :86 restated) - read, and green in the run.

## KNOWN OPEN OR IN MOTION (what I saw of them)

- A pilot's jump under the cut (request contact-docking-9; island codec version 7 is of 66b3bf75, after this commit): not
  in the export, not looked at.
- The client's two-pilot case, the product's stream not sending the `input` operation (request universe-directory-43):
  not looked at; `p-cut` feeds the replica the inputs itself.
- Request contact-docking-12 (a scene of a welded body that breaks again through a host): open; my host probes fly no
  re-break (see below).
- Request contact-docking-13: finding 4.
- The server's two contact-stream settings off by default: not looked at.

## WHAT I DID NOT LOOK AT

- WHAT A SHARD DOES AFTER THE THROW OF FINDING 1 (server/shard: whether the pass, the worker or the island survives it,
  and what the island's pilots are told): not looked at; `p-ids4` stops a flight at its first throw. Finding 1 on a
  SHARED host: `p-ids4`'s hosts are not shared (no bound, so the crash runs in real time); the birth's path is the same.
  A birth under the id of a craft that LIVES elsewhere (passed over by the host, the member then sharing another craft's
  row): read, not flown.
- The client's replica (src/client/net): read in two places only (how a frame off the cut is treated; `hold`); none of
  its suites run. Whether the client sends a pilot's levers again when she takes a helm (finding 5).
- tests/net, tests/unit/client, tests/unit/server, tests/unit/session, the browser: not run. The builders' "known red"
  rows there are unchecked.
- The universe's side of the seats (lend policies, a seat after `crewLost`, a reconnect), U4/U5 with welds, the mirror.
- Finding 2 on the production machine class: every time above is of this shared development machine with other jobs
  running; the counts (work, steps, ticks behind) are exact.
- Finding 3 on real terrain tiles (the ground of `p-land` is analytic: flat, a plane, still water); air; a hard landing
  through a session.
- Request contact-docking-13's own flights (20, 22, 26 m over a pile through a session).
- Islands of versions 1 to 5 flown on by a probe of mine (the package's fixture cases stand for it); `clearing` and
  `destruct` through the carrier in my own flights; a `rate` above the physics warp; a merge of two islands (only the
  merge tick).
- A ring of three craft, ports of two types docking to each other, propellant transfer: not flown.
