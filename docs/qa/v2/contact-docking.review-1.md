# contact-docking: independent review 1

Reviewed state: commit `791e4a8d` (the package's paths; HEAD moved during the review, the package's paths did not:
`git diff --stat 791e4a8d HEAD -- src/sim src/session src/pilot src/universe tests/unit/docking tests/unit/sim-island tools/sim data/defs`
was empty at every HEAD the review looked at). Reviewer: independent, built nothing of it. Order of work: the brief
and ARCHITECTURE 7.4 / 7.5 / 29.2, then the code, then my own probes, and only then the hand-off (the STATE line,
7, 9.6, 14.4, 14.5).

Every result names the commit it is of. "at-head 791e4a8d" = run through
`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=791e4a8d -- <command>` on the export of that commit.
My probes are in `out/scratch/contact-docking-review/` (git-ignored) and run against the export's sources with

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=791e4a8d -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-review/vitest.config.ts <probe name>

(a config of the review's own: the repository's `vitest.config.ts` does not include a file outside the tree, so a
probe "addressed by its absolute path" finds no test file; the config sets `@` to the export's `src`, and the probes
import the export's own test scenes). Each probe writes what it found to `<probe name>.out.txt` beside itself; the
lines quoted below are from those files.

## VERDICT: NOT READY

1. Three faults of what is built that a player meets in an ordinary hard crash or an ordinary undock (findings 1, 2,
   3), each shown by a probe: a part the damage rule destroys flies on whole while both players are told it was
   destroyed; in a pile-up a part nobody touched is destroyed in place of the one that was struck; a craft that
   undocks with its engine burning flies through the vessel it left.
2. One sibling of the `replicaLost` hole (finding 4): `Island.outcomeLost` of a member in the Armed tier writes an
   outcome every replica refuses. Latent today, live the day the server calls `outcomeLost` (request
   server-persistence-16).
3. The contact backstop bounds PAIRS, not time, and only among pieces that may be welded (finding 5): a pile of craft
   that were launched as craft is 39 ms a step for as long as it touches.
4. Against its brief the package is not complete, by its own hand-off (section "AGAINST THE BRIEF" below).

What would make it READY WITH CONDITIONS: findings 1, 2 and 4 mended with a case each (they are small); a decision of
the lead on 3 (the rule is the architecture's, its end is missing) and on 5 (what an unweldable pile may cost).

Much holds, and is listed with my numbers after the findings: the replica's truth under a sender that really drops
outcomes, determinism across every structural operation with a decode at every tick, the weld's conservation, the
golden flight.

## FINDINGS, most severe first

### 1. MAJOR - a part the damage rule destroys SURVIVES when the same collision breaks a joint between it and its craft's root; the `collision` event tells both players it was destroyed

What is wrong. `IslandImpl.applyPlan` (src/sim/island/island.ts:2524) takes the part KEYS of the parts to destroy
(`partKeyOf(v, i)` = `<craft id>/<instance id>`, line 2527) BEFORE it cuts the joints the g rule breaks, then cuts
(`separateVessel`, 2532), then looks for each key on the vessel and on every cut-off piece (`findPartByKey(piece, k)`,
2539) to destroy the part where it now is (`later`). A cut-off piece is A NEW CRAFT (`<parent craft>.<root instance>`,
the lead's craft-identity note of 2026-11-12), so on the piece the part's key is no longer the key that was taken:
`findPartByKey` answers -1, nothing goes into `later`, the part is never destroyed. The `collision` event of both
parties was made from the plan (2499, 2512) and names it in `partsDestroyed`.

Evidence (at-head 791e4a8d, `probe-physics2`, Q1). A ferry (solstice-kestrel) into the station's wall at 30 m/s, docking
port first (the port's crash tolerance: 2.5 m/s; its joint: 15 g; the apex cover it hangs on: 30 g):

    Q1   A alone: ... collisions ferry-a x station @30.0 [ferry-a/sc-port, station/sc-core]
    Q1   named destroyed by a collision event and no partDestroyed event of it in the step: [ferry-a/sc-port]
    Q1     "ferry-a/sc-port" after the step is a part of: ferry-a~sc-apex-cover

The port that struck at twelve times its tolerance flies on, whole, as a part of the piece `ferry-a~sc-apex-cover`. The
same at 20 and 30 m/s (`probe-physics` P2) and at 40 m/s (`probe-physics2` Q1). At 12 m/s, where the g rule does not yet
cut the cover's or the port's joint, the port is destroyed as the rule says (`probe-physics` P2): THE HARDER THE CRASH,
THE MORE OF WHAT IT DESTROYS SURVIVES.

Why the builders' gate does not see it: `tests/unit/docking/sweep.test.ts:101` (the acceptance line "the regime and the
destroyed parts match the rule tables") holds the `collision` EVENT'S list against the rule (`hits[0].partsDestroyed
.includes('ferry/sc-port')`), never whether the part is gone; its crash speed is 10 m/s, under the speed at which the
port's joint breaks.

Reproduce: `probe-physics2` (the Q1 lines of `probe-physics2.out.txt`).

Severity: MAJOR for a player (every crash hard enough to break a joint above a destroyed part: the wreck holds parts
the rule destroyed, and the event, the feed and the other player's event state a destruction that did not happen).
Deterministic, the same on a replica: no desync.

### 2. MAJOR - a vessel in two pairs in one tick: the second pair's damage is judged and made on THE WRONG PART (a stale part index)

What is wrong. The pass records an impact by the two parts' INDICES in their vessels' part lists
(`ImpactRecord.partA/B`, src/sim/contact/pass.ts). `IslandImpl.collide` (island.ts:2484) goes through the group's pairs
and, per pair, plans (`planCollision`: `a.parts[im.partA]`, src/sim/contact/damage.ts:128) and applies the plan AT ONCE
(`applyPlan`: `destroyParts` and `separateVessel` rebuild the part list). For the next pair of the same vessel the
recorded indices are of the list as it was: the tolerance, the mass and the destruction are those of whatever part
stands at that index now.

Evidence (at-head 791e4a8d, `probe-physics2`, Q1). The station's part list is `0:sc-core 1:sc-fwd-port 2:sc-c-port-1 ...`.
Ferry A strikes the core at 30 m/s; ferry B strikes the core from the other side in the same tick:

    Q1 A 30 / B 5 along 4/0
    Q1   A alone:  station parts destroyed [quads 2,3,4 (the fragment cap), station/sc-core]
    Q1   B alone:  station parts destroyed []
    Q1   together: station parts destroyed [quads 2,3,4, station/sc-core, station/sc-fwd-port]
                   collisions ... ferry-b x station @17.0 [ferry-b/sc-port, station/sc-fwd-port]
    Q1   DESTROYED TOGETHER AND BY NEITHER ALONE: [station/sc-fwd-port]

B's impact is on the core (index 0), which A's pair destroyed a moment before in the same loop; index 0 of what is
left is `sc-fwd-port`, a port on the station's forward end that neither ferry touched, and that is what B's pair
destroys (four of the five cases flown; with both at 30 m/s also `sc-aft-port`). In the single-ferry flights of those
four cases no station port is destroyed (A alone: the core, and the quads the fragment cap turns into effects; B alone:
nothing, or the core at 30 m/s). On a craft whose list has a command part at the stale index this is a crew lost to an
impact that was elsewhere.

Reproduce: `probe-physics2`, Q1.

Severity: MAJOR for a player in any pile-up (a wreck is the case of a vessel with several pairs in one tick): parts
that were not struck are destroyed, struck parts are judged by another part's tolerance and mass. Deterministic.

### 3. MAJOR - an undock under main-engine thrust: the craft flies THROUGH the vessel it left

What is wrong. A pair that has just undocked is a nascent pair and is exempt from contact until its colliders have been
5 cm apart (`exempt`, island.ts:2339; `clearNascent`, 2953; `adopt`, 2199; ARCHITECTURE 7.4 "born overlapping"). Nothing
ends the exemption when the two close again before they ever were 5 cm apart. The undock spring gives an 11 t ferry
about 5 cm/s; its engine gives it 5.4 m/s^2.

Evidence (at-head 791e4a8d, `probe-physics2`, Q2). The ferry docks to the station through the capture and the hard
dock, undocks by the command, and its pilot opens the throttle (the nose is toward the station):

    Q2 [ferry thrusts after the undock] t=0.250 s: face gap -0.017 m, colliders' clearance -0.019 m, nascent 1
    Q2 [ferry thrusts after the undock] t=1.000 s: face gap -1.574 m, colliders' clearance -1.104 m, nascent 1
    Q2 [ferry thrusts after the undock] t=2.000 s: face gap -8.153 m, colliders' clearance -3.338 m, nascent 1
    Q2 [ferry thrusts after the undock] t=4.000 s: face gap -35.805 m, colliders' clearance 24.094 m, nascent 0
    Q2 [...] END: the least face gap was -237.935 m; ferry parts 10, station parts 13

The ferry passes through the station and comes out of its far side, every part of both intact: no collision event, no
contact. The same when the assembly was under thrust at the undock (`Q2 [assembly under thrust at the undock]`). With
RCS translation alone it does NOT happen (`probe-physics` P3: the spring wins, the pair is 7.8 cm apart after 1 s, the
exemption ends, and the thrusters then press the ferry against the hull, where it stays). By reading, the same
exemption covers every separation (`adopt` makes the parent and each piece nascent pairs): a stage that separates with
an engine of the lower stage still burning was not flown.

Reproduce: `probe-physics2`, Q2.

Severity: MAJOR. "Never pass through each other" is the package's own acceptance; a pilot who undocks with the throttle
open meets it, and it is a way through a station. The born-overlapping rule is the architecture's; what is missing is
its end (for instance: the exemption holds only while the pair's overlap is not growing, or only between the parts that
were joined). A decision for the lead.

### 4. MAJOR (latent until request server-persistence-16 is built, then live) - `Island.outcomeLost` of a member in the ARMED tier writes an outcome every replica refuses

What is wrong. `outcomeLost` (island.ts:2307) puts a member without a twin into `outcomes`; the control tick's step
writes `encodeMember(this, rec)` for it (1643). An Armed member's vessel is not at the island's tick: it is brought to
the tick only by `fresh` (`member()`, `members`, `encode()` call it; `encodeMember`, src/sim/island/codec.ts:449, does
not). The blob is the member at the tick it was last looked at, under the stamp of the island's tick, and
`restoreMemberBytes` on a replica refuses it (`IslandOpError` 'tick').

Evidence (at-head 791e4a8d, `probe-physics`, P5): a piece of debris 2 km from a piloted craft is Armed after 62 steps
on the server and on the replica (one hash); the sender says `outcomeLost` of it:

    P5 after outcomeLost: outcomePending true, tier armed
    P5 the server reports outcome of the piece at tick +3, 907 B, state form false
    P5 ... the replica REFUSED: island: the member blob of "wreck-x~apex-cover" is its state at tick 112588900105, the island stands at 112588900108

Why it is reachable: the word comes from a gateway's session budget over the shard link (`server/gate/gateway.ts:438` ->
`ToShard` -> `server/shard/core.ts:779`), ticks after the form was let go; a piece that left its contact is on rails
after `coastTimeToRails` (0.5 s) and Armed at the next control tick when nothing is within 200 m. The builders' cases
of `outcomeLost` are a followed member and one no longer followed that is integrated; 14.4 says a held member has no
case (mine: it holds, below); an Armed one is not named. Today the server still calls `replicaLost` (which does nothing
here), so no stream shows it yet.

The same stale read is in `contactOutcomes` (`shadowExact(r, s)`, island.ts:1712, and the outcome written after it,
read `r.vessel` of a member that may be Armed while its twin is still followed for `outcomeFollowTime`): READ ONLY. I
did not get a followed member Armed inside its follow second in a scene (`probe-physics2` Q4: the survivors stayed in
the Full tier).

Reproduce: `probe-physics`, P5.

Severity: MAJOR for an operator once the server calls `outcomeLost`: an operation a client can never apply; what the
client then does (asks for the island again, several kB, or stops) is the client's.

### 5. MAJOR for an operator - the cost backstop bounds pairs, not milliseconds, and only among pieces that may be welded

(at-head 791e4a8d, `probe-cost`; one worker; a shared machine with two other jobs running: the counts are exact, the
times are this run's.)

| scene | pairs in the first step | the three steps before the first control tick | the first control tick | from the second control tick on: median / p99 / largest | the island's first second (120 steps) in wall time |
|---|---|---|---|---|---|
| the builders' dense cloud, 200 pieces + a piloted craft | 108 | 92, 61, 40 ms | 113 ms (137 welds) | 2.00 / 3.79 / 4.7 ms | 584 ms |
| a larger blast: 400 pieces | 267 | 136, 107, 109 ms | 314 ms (337 welds) | 3.71 / 6.55 / 7.1 ms | 1,167 ms |
| 600 pieces | 422 | 190, 198, 184 ms | 477 ms (537 welds) | 3.96 / 6.82 / 8.0 ms | 1,575 ms |
| two wrecks of 200, 400 m apart | 216 | 88, 77, 79 ms | 174 ms | 2.12 / 4.29 / 6.0 ms | 691 ms |
| three wrecks of 200 | 324 | 168, 136, 131 ms | 320 ms | 3.45 / 6.20 / 7.2 ms | 1,227 ms |
| NOTHING MAY BE WELDED: the same 200 pieces, each launched as a craft (no lineage) | 108 | 40, 38, 35 ms | 41 ms (0 welds) | **39.2 / 58.7 / 58.9 ms, every step over a tick** | **4,784 ms** |
| 100 such craft | 32 | 18, 15, 15 ms | 17 ms | 15.9 / 21.9 / 24.1 ms (237 of 237 steps over a tick) | 1,890 ms |
| 60 such craft | 18-21 | 10, 10, 8 ms | 9 ms | 8.95 / 10.3 / 14.1 ms (212 of 237 over a tick) | 1,080 ms |
| twenty ferries in a raft, touching (each somebody's ship) | 31 | 9, 3, 3 ms | 10 ms | 3.61 / 9.10 / 14.7 ms (11 of 477 over a tick) | 400 ms |
| a small wreck AT the budget: nine fairing panels in each other, welded to four lumps that all touch (6 pairs), never welded further | 36 -> 6 | 12, 5, 5 ms | 7 ms (5 welds) | 3.72 / 6.07 / 7.8 ms | 455 ms |

The builders' own numbers for the first row (46 to 76 ms before, 111 to 141 ms the first control tick, median 1.67, p99
5.42 after) are confirmed within the machine's noise. What the table adds:

- THE FIRST FOUR TICKS SCALE WITH THE BLAST: 0.31 s of wall time for 200 pieces, 0.67 s for 400, 1.05 s for 600 (33 ms
  of simulation); the island's first second is 1.2 and 1.6 seconds of wall time at 400 and 600. On a server that is one
  hitch of a second for every session of the island, once per blast; afterwards p99 is 6.5 to 6.8 ms, above the 6 ms
  line of ARCHITECTURE 29.2 and under one tick.
- WHAT MAY NOT BE WELDED IS NOT BOUNDED AT ALL (`mergeable`, island.ts:2750: never a craft that was launched as one, a
  piloted, attended, reserved or protected member, a vessel held on the body). 200 such pieces in one pile are 39 ms a
  step for as long as they touch: the island runs at a fifth of real time. 60 with some twenty pairs already fill the
  tick. The realistic end of it, twenty ships in a raft, is p99 9.1 ms. Whether more than twenty ships can be in one
  island is the admission cap's to say (16.2), not this package's.
- AT THE BUDGET THE COST STAYS: six pairs between four lumps of welded panels are 3.7 ms median, p99 6.07 ms, for
  ever (nothing more is welded at or under eight pairs). A pair of welded lumps costs what its pieces cost; the budget
  counts pairs. Two such wrecks in one island are over the line.

Not measured: where the time before the first control tick goes. By reading, `pairGroups` asks `exempt` (a linear scan
of the nascent and clearing lists) for every pair of members, and `stepGroup` / `collide` look every pair of the island
up in every group in every sub-step (`group.indexOf`); with many nascent pairs these grow as members squared times
pairs. No profile was taken.

Reproduce: `VITEST_MAX_WORKERS=1` and the command above with `probe-cost`.

Severity: MAJOR for an operator in the unweldable case (an island at a fifth of real time for as long as its ships lie
in each other, which players can arrange); a one-off hitch in the others.

### 6. MINOR - the docking pilot: no second approach after a miss, no target that turns faster than about 0.2 deg/s, no port off the nose

(at-head 791e4a8d, `probe-pilot`: a LocalSession flown through the snapshot, the levers and `PlayerCommands`, the loop
of the builders' own flight. `probe-pilot.run1.out.txt` is the first run, all six flights; `probe-pilot.out.txt` the
rerun of the two misses with the pilot's last words and the two craft's rates, `PILOT_ONLY=1` before the command.)

- BY READING it reads only the snapshot (`Readouts.docking`, `Readouts.target`, the navball's target marker, the parts'
  module states, the events) and the part definition of its own port (the dock node's direction), and acts only
  through `setControlPoint`, `setRcsEnabled`, `setSasEnabled`, `setSasMode`, `armPort`, `undock`, `setTarget` and the
  levers. No state is set, nothing is placed. It arms the port it is docked to (the target's) from the helm of the
  assembly before it undocks: allowed today because nothing checks whose craft a port is on (see "AGAINST THE BRIEF").
- The control (the builders' flight at the station): done in 98 s, one capture, one hard dock, 1.6 % of the RCS
  propellant (theirs: the same phases).
- A SECOND APPROACH AFTER A MISS, which the pilot's header promises ("sends it back to the stand-off for another
  approach, up to `attempts` times"): on the first approach a clumsy hand holds the forward lever inside 2.5 m. The
  miss itself is right: `captureLost (envelope: closing)` for both craft at 0.64 m/s, two `collision` events, the craft
  bounce, 12 parts before and after. THE PILOT THEN FAILS: `retreat: phase "retreat" timed out after 180 s`, 8.1 % of
  the propellant gone. At the end it stands 7.9 m off the port by the target card, where it wants to be, and the
  station turns at 1.75 deg/s from the bump (the ferry at 1.75 deg/s with it, its SAS on `portAlign`): it is AT the
  stand-off and never says so, for the reason of the next item. So every miss that bumps the target ends the flight.
  (A sideways lever held for two seconds inside 0.6 m did not make a miss: the latches closed all the same and the
  flight was done in 97 s.)
- A TARGET THAT TUMBLES SLOWLY (the mated pair is pitched with the levers before the pilot takes over, SAS off; the
  station keeps the rate after the undock): at 0.1 deg/s done in 99 s; at 0.3 and at 0.6 deg/s
  `depart: phase "depart" timed out after 180 s` - it never reports itself at the stand-off. Its test for "stopped"
  is the target card's relative velocity under 0.03 m/s (`depart`, src/pilot/dockingPilot.ts:282; `align`, 294): 8 m
  out on an axis that turns at 0.3 deg/s the stand-off point itself moves at 0.04 m/s. The capture envelope allows
  0.6 deg/s (type C): the island would dock what the pilot cannot reach.
- A PORT THAT IS NOT ON THE NOSE: refused by the pilot at its start, in words ("this pilot docks with a port on the
  nose"), as its header says. Not a flight.
- A dock where THE OTHER CRAFT IS PILOTED TOO could not be flown with the pilot: a LocalSession has one seat. At the
  island's level it is covered by the builders' `islandBytes.test.ts` (two piloted ferries dock, each leaves in her own
  craft; in the 255 that pass) and my `probe-determinism` docks a piloted ferry to a station in every run.

Severity: MINOR (a scripted pilot's limits; no craft is harmed in any of the flights). But the brief's acceptance for
the pilots (20 seeded starts from 5 km, 19 successes; the rendezvous pilot) is not built at all (below).

### 7. MINOR - `Readouts.docking` at the edges: true everywhere but tail-first; all six flags green behind the port

(at-head 791e4a8d, `probe-readout`: the pure read over two vessels placed by the builders' scene function.)

- Far: 150 m out the phase is 'approach', 250 m and 5 km out 'far'; the axial distance, the lateral offset and the
  closing speed are the stated ones to the millimetre at every range; at 5 km with 3 m of offset and 2 m/s the lateral
  and closing flags are out.
- Upside down: rolled 180 degrees the roll reads -60 (the nearest step of the type C port's 120 is 60 away), flag out;
  at 60 degrees, half way between two steps, it reads -60 (the tie goes to the next step), flag out.
- The own port turned away: at 90 and at 179 degrees the misalignment reads [90, 0] and [179, 0], flag out. AT EXACTLY
  180 DEGREES (tail first) THE TWO COMPONENTS READ [0.00, 0.00] while the flag says out: the rotation vector has no
  direction there (`sine > 1e-12 ? ... : v3.zero()`, src/sim/view/docking.ts:86). A needle that shows "aligned" beside
  a red lamp, at one attitude nobody holds exactly.
- BEHIND THE PORT (the own face 6 m, or 5 cm, behind the target's face on its axis, attitude as for a dock): the axial
  reads -6.000 and -0.050, which is true, and ALL SIX FLAGS ARE GREEN: the envelope has no limit on which side of the
  face one is. A pilot who reads the lamps and not the sign of the distance is told she is inside the envelope from
  inside the station. (The docking pilot reads the axial.)

### 8. MINOR - exactly at its tolerance a part IS destroyed

The lead's rule: no contact destroys a part while the closing speed at the part is AT or under its tolerance. The
ferry on the station's wall at 2.4 m/s loses nothing; at exactly 2.5 m/s (its port's tolerance) the port is destroyed
(`probe-physics` P1: `closing 2.5: ... destroyed [ferry/sc-port]`). The comparison is `im.speed > tol`
(damage.ts:136), and the speed the pass records is the closing speed with the sub-step's forces added (`bodyOfRun`): a
rounding above the stated one. Nobody flies at exactly 2.5; stated because the edge was asked for.

### 9. NOTES

- NO HOST CALLS `Island.protect` (grep over src and server at 791e4a8d: the only matches are other functions of that
  name). So what the rule says the host must keep apart (a piece some session targets or has selected, a row owned in
  a slot) is welded like any debris today. And `protect` decides structure (which pieces weld) from a set that is in
  neither the island's bytes nor its journal: a replay or a restore welds differently unless the host puts the same
  ids back at the same ticks. Read only.
- A TEST THAT CANNOT SEE FINDING 1: `sweep.test.ts:101` (above). And `replicaAgrees`
  (tests/unit/sim-island/helpers.ts) holds a followed member by its position, velocity, attitude and part count only
  (not its body rate), and, while any member is followed, every other member by its pose, its rates and the operation
  checksum (not its other leaves) and none of the island's own items (captures, nascent pairs, seats, retired ids). My
  probes held every member that is not followed leaf for leaf and hold for hold, and found nothing (below); the oracle
  is weaker than the law it is named after.
- The builders' fuzz of `outcomeLost` (pile.test.ts:432) says the word and still delivers every operation: it cannot
  see a state form applied over a state the replica never had. `probe-replica` really drops them (it holds).
- ONE ERROR PATH THAT SWALLOWS: `followOps` (island.ts:1977, `catch {`) takes ANY exception of the vessel code on a twin
  for "the twin did not take the operation" and tells the member whole. Safe for the stream; a real fault of
  `separateVessel` or `destroyParts` on a twin would show nowhere.
- UNBOUNDED BY THE ISLAND: `retired` grows by one string per weld for the island's life (in the bytes, the hash and
  every shape comparison); `kept` (`protect`) keeps an id whether or not a member bears it, until the host takes it
  back. Capture items, twins and outcomes are bounded by the members.
- A WELD IS MADE AT ANY RELATIVE SPEED once the step's pairs are over the budget: the two pieces of `probe-physics2` Q3
  met at 2.3 m/s with 5 rad/s between them and are one object at the control tick (762.8 kJ about the common centre of
  mass before, 81.5 kJ after). The lead's rule as ordered; said for what a pilot sees.
- No TODO, stub or placeholder in the package's sources; no `Date`, `performance`, `Math.random` or timer in src/sim,
  src/session, src/pilot (one doc comment in src/pilot/runner.ts names `performance.now` as a caller's);
  `tools/dev/boundaries.test.ts` and `tests/unit/session/rehearsal.test.ts`: 2 files, 98 passed (at-head 791e4a8d). No
  `it.fails`, `it.skip` or `it.todo` in tests/unit/docking or tests/unit/sim-island (the `describe.skipIf` there are
  for tiles that are not on disk).

## AGAINST THE BRIEF (the hand-off says so itself: 7, 9.6, 14.4; verified by reading where a line is given)

Not built at 791e4a8d, each an acceptance line or a scope item of the brief:

- craft sovereignty: no command checks whose craft it acts on. The pilot at the helm of an assembly can `undock` any
  link of it and arm or disarm any port, another owner's included (island.ts:3620-3629: the part is found by its key
  and acted on; src/session/commands.ts:87-98 adds no check). A ferry's pilot takes a station's vacant helm at the dock
  (by the rule) and can then release every other craft docked to it. READ, not flown;
- lend policies and docked free drift (the fields are carried by the vessel codec; nothing in the allocation reads
  them: "every armed engine of an assembly answers the helm's throttle today", 9.6), the helm request with its 30 s,
  the anchor's rules;
- propellant transfer and cross-feed (no command, no operation); the refuelled profile; the docked start of a
  scenario flown whole (Enceladus, Io or Mimas);
- the rendezvous pilot; the docking pilot's line (a kestrel to a parked atoll from 5 km behind, 20 seeded starts, 19
  successes): the one flight that exists starts docked and goes out 8 m;
- two islands at different ticks touching one passive station; the stage of pad 1 that hits pad 2's rocket; first-touch
  commit, the two-owner transitions, the clearing input of U5, the screenings of U8 and U11 (the universe's side);
- the cross-island share of "an issued id is never issued again": `Island.retire` exists and the host calls it in two
  places (src/universe/host.ts:1616, 4356); request universe-directory-32 is the host's and was not reviewed here.

## WHAT HOLDS (my numbers beside the builders')

- THE PACKAGE'S OWN SUITES, at-head 791e4a8d: `npx vitest run tests/unit/docking tests/unit/sim-island`: 45 files, 255
  passed (the builders: 45 files, 255 passed on the working tree).
- THE GOLDEN FLIGHT (working tree at HEAD `ccb11f0f`, whose package paths are those of 791e4a8d; `npm run test:mission`
  through the gate, once; it does not start through at-head): 38 of 39; the one red is
  `tests/mission/full-mission.test.ts:526`, the tile-identity line (earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`
  flown, `f5e6ef420bda7cea`, `597c5d666b132450` recorded), which stands AFTER the two lines that hold the step count
  and the state hash against `tests/mission/golden.json` (`d534fd6218d2189d`): those passed.
- DETERMINISM AND THE BYTES (at-head 791e4a8d, `probe-determinism`): three seeded flights of 2,000 ticks, each with a
  capture, a soft capture, a hard dock of a piloted ferry, her undock by the command and RCS after it, a second ferry
  that rams a 12 t piece at 14 to 22 m/s (parts destroyed, joints broken, a crew lost, the fragment rule), a pile of
  ten pieces under a pair budget of 2 that a 3.8 t piece comes through at 12 m/s (8 or 9 welds, as many retired ids).
  IN ALL THREE: the island beside the island DECODED FROM ITS BYTES AT EVERY TICK gives the same events, structural
  operations, departures, arrivals, lineage and hash after the next step, 2,000 times; the same members put in in the
  reverse order: one hash at every tick; `recordOps` and `compactOutcomes` on beside both off: one hash at every tick;
  no vessel id named two craft at any tick. (The `~2` of a welded piece that breaks off again was not reached by these
  flights; the builders' `islandBytes.test.ts:339` has it, in the 255.)
- THE REPLICA'S TRUTH UNDER A SENDER THAT REALLY DROPS OUTCOMES (at-head 791e4a8d, `probe-replica`; a dropped outcome
  IS NOT DELIVERED, the word reaches the island 0 to 30 ticks later, structural operations are always delivered).
  Scene A, the stack that comes down on what it left on its pad (25 members, the pilot's craft in the wreck, members
  held on the body, `outcomeLost` also said of held members at random), 6 seeded runs: 113 to 214 outcomes a run, 13
  to 116 not delivered (6 to 35 of them state forms), 36 to 76 words of a member held on the body, two runs with the
  island sent whole in the middle of the wreck (`replicaLost` of every member). Scene B, a seeded wreck in orbit with
  the pilot's capsule inside it, thrusting and turning, 10 runs: 103 to 412 outcomes, 31 to 152 not delivered (18 to 69
  state forms). IN ALL 16: no operation refused by the replica; from two seconds after the last drop the builders' law
  (`replicaAgrees`) held at every control tick; at the end every member the server does not follow is the server's
  leaf for leaf and hold for hold; scene A ends on one hash (scene B's wrecks still touch at the end: 2 to 4 members
  followed, inside the tolerances). The member held on the body said lost (no builder's case: 14.4) holds here. The
  one way I found to break it is finding 4.
- A WELD CONSERVES mass, linear and angular momentum, also for pieces that spin (`probe-physics2` Q3; a 1.5 t fairing
  panel and a 3.8 t escape tower: at rest, slow, at 1 rad/s and at 5 rad/s with 2.3 m/s between them; against the same
  island under a budget that welds nothing, at the tick of the weld): mass equal to the last digit; linear momentum
  relative difference 0 (6.6e-28 at rest); angular momentum about the common centre of mass 1.6e-16 to 4.6e-16
  relative; the centre of mass moved at most 2.8e-14 m.
- THE CRASH-TOLERANCE FLOOR below the tolerance: the ferry on the station's wall at 1.0, 2.0 and 2.4 m/s loses nothing
  and breaks no joint; from 2.5 to 6.0 m/s it loses its docking port (tolerance 2.5) and nothing else, the station
  nothing (`probe-physics` P1). A miss at the port at 0.64 m/s in a session bounces, names the limit and breaks nothing
  (finding 6).
- THE FRAGMENT RULE (the builders: "no collision of the tests makes thirteen"): the 30 m/s crash of `probe-physics2`
  makes more than twelve pieces, and the lightest (the station's thruster quads) are destroyed in the same step.
- AN UNDOCK WITH RCS HELD AGAINST THE STATION: no pass-through, the ferry rests on the hull (`probe-physics` P3).
- THE COST OF A PAIR (at-head 791e4a8d, `npx tsx tools/sim/contactCost.ts`): the regime of a pair at rest 0.8 m apart
  0.95 us a tick, of a pair 200 m apart 0.13 us; an island of 2 in contact 44.8 us a step, of 64 with one pair in
  contact 538 us. (The brief's 0.1 ms for a pair at arm's length holds; a pair IN contact is the 45 us here.)
- NOTHING TUNNELS, a small piece at a thin part (at-head 791e4a8d, `probe-tunnel`): an apex cover (a disc of 60 kg, 0.3 m
  thick) shot at the wall of a fairing panel (1.5 t, six wedges), straight through it and at 60 degrees to it, at 16
  phases of the step, without spin and with 20 rad/s on the cover and 2 rad/s on the panel, at 30, 100, 200, 249, 1,000
  and 7,800 m/s: 384 flights, the pair met (a collision event or the sub-stepped path) in 384, none crossed the wall
  without. (The builders' sweep is a ferry at a station's hull at 0.1, 10, 300, 7,800 and 15,600 m/s; this adds the thin
  part, the crash regime between 30 and 249 m/s and the spins. By reading, `advance` moves by true lower bounds of the
  time of impact and its guard of 4,000 advances answers "touching", never "free".)

## WHAT I COULD NOT CHECK, and what I only read

- A followed member that becomes Armed before its outcome is written (finding 4, second half): read, not produced.
- A stage separation with the lower stage's engine burning (finding 3 by reading), a ring closed by flying (the island
  judges ports of two different members only: `dockingHead`; a ring of three exists by value, `addLink`), a dock to a
  vessel held on the body, ports of two types (read: `portsCompatible` refuses them without an event, they meet as
  colliders).
- Craft sovereignty (read, not flown: no second account in a LocalSession).
- The state copy's ring with scenes of my own: I read `state.ts`'s rule and relied on the builders' ring proofs across
  the dock, the undock, the weld and the break, in both modes, which are in the 255 that pass at 791e4a8d. The
  version-1 fixture likewise (`fixtureV1.test.ts`, `islandBytes.test.ts:546`, in the 255).
- The suites of the other packages against this commit (tests/universe, tests/unit/net, tests/net, the client's): not
  run (14.4 item 5 of the hand-off stands as the builders left it).
- "A vessel asleep on another stays asleep when its support is taken away" (hand-off 7) and a pile on a pad that never
  comes to rest: not flown.
- Every time above is of a shared machine with other jobs running; the counts are exact.
