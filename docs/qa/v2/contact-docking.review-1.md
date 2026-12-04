# contact-docking: independent review 1

Reviewed state: commit `791e4a8d` (the package's paths; HEAD moved during the review, the package's paths did not:
`git diff --stat 791e4a8d HEAD -- src/sim src/session src/pilot src/universe tests/unit/docking tests/unit/sim-island tools/sim data/defs`
is empty at every HEAD the review saw). Reviewer: independent, built nothing of it.

Every result below names the commit it is of. "at-head 791e4a8d" = run through
`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=791e4a8d -- <command>` on the export of that commit.
My probes are in `out/scratch/contact-docking-review/` (git-ignored) and run against the export's sources with

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=791e4a8d -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-review/vitest.config.ts <probe name>

(a config of the review's own: the repository's `vitest.config.ts` does not include a file outside the tree, so "address the
probe by its absolute path" finds no test file; the config sets `@` to the export's `src` and the probes import the export's
test scenes). Each probe writes what it found to `<probe name>.out.txt` beside itself.

## VERDICT: (draft - the review is still running; the verdict line is final in the last commit of this file)

NOT READY as it stands: findings 1 to 3 are faults of the damage and contact rules that a player meets in an ordinary
crash or an ordinary undock, and finding 4 is a sibling of the `replicaLost` hole that goes live with request
server-persistence-16.

## FINDINGS, most severe first

### 1. MAJOR - a part the damage rule destroys SURVIVES when the same collision breaks a joint above it, and the `collision` event tells both players it was destroyed

What is wrong. `IslandImpl.applyPlan` (src/sim/island/island.ts:2524) takes the part KEYS of the parts to destroy
(`partKeyOf(v, i)`: `<craft id>/<instance id>`) BEFORE it cuts the joints the g rule breaks, then cuts
(`separateVessel`), then looks for each key on the vessel and on every cut-off piece (`findPartByKey(piece, k)`) to destroy
the part where it now is (`later`). But a cut-off piece is a NEW CRAFT (`<parent craft>.<root instance>`, the lead's craft
identity note), so the part's key on the piece is no longer the key that was taken: `findPartByKey` answers -1, nothing is
put into `later`, and the part is never destroyed. The `collision` event of both parties was already made from the plan
and names it in `partsDestroyed`.

Evidence (at-head 791e4a8d, probe `probe-physics2`, block Q1; `probe-physics2.out.txt`). A ferry (solstice-kestrel) into the
station's wall at 30 m/s, nose and docking port first (the port's crash tolerance is 2.5 m/s):

    Q1   A alone: ... collisions ferry-a x station @30.0 [ferry-a/sc-port, station/sc-core]
    Q1   named destroyed by a collision event and no partDestroyed event of it in the step: [ferry-a/sc-port]
    Q1     "ferry-a/sc-port" after the step is a part of: ferry-a~sc-apex-cover

The port that struck at twelve times its tolerance flies on, whole, as a part of the piece `ferry-a~sc-apex-cover` (the
apex cover's joint broke by the g rule; the port hangs on the cover). The same at 20, 30 and 40 m/s (`probe-physics`, P2:
"named in a collision event and not destroyed: [ferry-a/sc-port]").

Reproduce: the command above with `probe-physics2`; Q1 lines.

Severity: MAJOR. Every crash that both destroys a part and breaks a joint between that part and its craft's root leaves the
destroyed part alive (the acceptance line "the regime and the destroyed parts match the rule tables" does not hold for
it), and the event the two players and the feed are given ("identical numbers for both parties") is false. Deterministic
and the same on a replica (no desync).

### 2. MAJOR - a vessel in two pairs in one tick: the second pair's damage is judged and made on THE WRONG PART (a stale part index)

What is wrong. The pass records an impact by the two parts' INDICES in their vessels' part lists (`ImpactRecord.partA/B`).
`IslandImpl.collide` (island.ts:2484) goes through the group's pairs in order and, per pair, plans (`planCollision` reads
`a.parts[im.partA]`) and applies the plan at once (`applyPlan`: `destroyParts` and `separateVessel` rebuild the part
list). For the next pair of the same vessel the recorded indices are of the list as it was before: the tolerance, the
mass and the destruction are those of whatever part stands at that index now.

Evidence (at-head 791e4a8d, `probe-physics2`, Q1). The station's part list is `0:sc-core 1:sc-fwd-port 2:sc-c-port-1 ...`.
Ferry A strikes the core at 30 m/s on one side; ferry B strikes the core on the other side in the same tick:

    Q1 A 30 / B 5 along 4/0
    Q1   A alone:  station parts destroyed [quads 2,3,4, station/sc-core]
    Q1   B alone:  station parts destroyed []
    Q1   together: station parts destroyed [quads 2,3,4, station/sc-core, station/sc-fwd-port]
                   collisions ... ferry-b x station @17.0 [ferry-b/sc-port, station/sc-fwd-port]

B's impact is on the core (index 0), which A's pair destroyed a moment before in the same loop; index 0 of the station
is then `sc-fwd-port`, a port on the station's forward end that neither ferry touched, and that is what B's pair destroys
(four cases of five; with both at 30 m/s also `sc-aft-port`). With a craft whose list has a command part at the stale
index this is a crew lost to an impact that was somewhere else.

Reproduce: `probe-physics2`, Q1.

Severity: MAJOR for a player in any pile-up (a wreck is exactly the case of a vessel with several pairs in one tick): parts
that were not struck are destroyed, struck parts are judged with another part's tolerance and mass. Deterministic, the
same on a replica.

### 3. MAJOR - an undock (or a stage separation) under thrust: the craft flies THROUGH the vessel it left

What is wrong. A pair that has just undocked is a nascent pair and is exempt from contact until its colliders have been
5 cm apart (`exempt`, `clearNascent`; ARCHITECTURE 7.4 "born overlapping"). Nothing ends the exemption when the two
close again before they ever were 5 cm apart. The undock spring gives an 11 t ferry about 5 cm/s; its main engine gives it
5.4 m/s^2.

Evidence (at-head 791e4a8d, `probe-physics2`, Q2). The ferry docks to the station through the capture and the hard dock,
undocks by the command, and its pilot opens the throttle (nose toward the station):

    Q2 [ferry thrusts after the undock] t=0.250 s: face gap -0.017 m, colliders' clearance -0.019 m, nascent 1
    Q2 [ferry thrusts after the undock] t=1.000 s: face gap -1.574 m, colliders' clearance -1.104 m, nascent 1
    Q2 [ferry thrusts after the undock] t=2.000 s: face gap -8.153 m, colliders' clearance -3.338 m, nascent 1
    Q2 [ferry thrusts after the undock] t=4.000 s: face gap -35.805 m, colliders' clearance 24.094 m, nascent 0
    Q2 [...] END: the least face gap was -237.935 m; ferry parts 10, station parts 13

The ferry passes through the station's hull and comes out of the far side with every part of both intact: no collision
event, no contact. The same when the assembly was already under thrust at the undock (`Q2 [assembly under thrust at the
undock]`: -274 m). With RCS translation alone it does not happen (the spring wins: `probe-physics` P3, the pair is 7.8 cm
apart after 1 s and the thrusters then press the ferry against the hull, where it stays).

Reproduce: `probe-physics2`, Q2.

Severity: MAJOR. "Never pass through each other" is the package's own acceptance; a pilot who undocks with the throttle
open (or presses stage with an engine of the lower stage still burning) meets it, and it is an exploit (a way through a
station). The born-overlapping rule is the architecture's; what is missing is its end: the exemption should hold only
while the pair's penetration is not growing (or for the port/decoupler parts only).

### 4. MAJOR (latent until request server-persistence-16 is built; then live) - `Island.outcomeLost` on a member in the ARMED tier writes an outcome every replica refuses

What is wrong. `outcomeLost` (island.ts:2307) puts a member without a twin into `outcomes`; the control tick's step
writes `encodeMember(this, rec)` for it. An Armed member's vessel is not at the island's tick (it is brought to the tick
only by `fresh`, which `member()`, `members` and `encode()` call and `encodeMember` does not): the blob is the member at
the tick it was last looked at, stamped with the island's tick. `restoreMemberBytes` on the replica refuses it
(`IslandOpError` 'tick').

Evidence (at-head 791e4a8d, `probe-physics`, P5): a piece of debris 2 km from a piloted craft; after 62 steps it is Armed on
the server and on the replica (one hash); the sender says `outcomeLost` of it:

    P5 after outcomeLost: outcomePending true, tier armed
    P5 the server reports outcome of the piece at tick +3, 907 B, state form false
    P5 ... the replica REFUSED: island: the member blob of "wreck-x~apex-cover" is its state at tick 112588900105, the island stands at 112588900108

Why it is reachable: the word comes from a gateway's session budget through the shard link (`server/gate/gateway.ts`
`replicaLost` -> `ToShard` -> `server/shard/core.ts:779`), ticks after the form was let go; a piece of debris that left
its contact is on rails after `coastTimeToRails` (0.5 s) and Armed at the next control tick when nothing is within 200 m.
The builders' cases of `outcomeLost` are a followed member, a member no longer followed (integrated) and none for a held
or an Armed one. Today the server still calls `replicaLost` (which does nothing here), so no stream shows it yet.

The same stale read is in `contactOutcomes` (`shadowExact(r, s)` and the outcome written after it read `r.vessel` of a
member that may be Armed while its twin is still followed for `outcomeFollowTime`): READ ONLY, I did not get a followed
member Armed inside its follow second in a scene (`probe-physics2` Q4: the survivor stayed in the Full tier).

Reproduce: `probe-physics`, P5.

Severity: MAJOR for an operator once the server calls `outcomeLost`: an operation the client can never apply; what the
client then does (ask for the island again, several kB, or stop) is the client's.

### 5. MINOR - exactly at the tolerance a part IS destroyed

The lead's rule: no contact destroys a part while the closing speed at the part is AT or under its tolerance. A ferry
closing on the station's wall at 2.4 m/s loses nothing; at exactly 2.5 m/s (its port's tolerance) the port is destroyed
(`probe-physics` P1: `closing 2.5: ... destroyed [ferry/sc-port]`). The comparison in `planCollision` is `im.speed > tol`,
and the speed the pass records is the closing speed after the sub-step's forces are added (`bodyOfRun`), a rounding above
the stated speed. Nobody flies at exactly 2.5; stated because the edge was asked for.

(More findings follow as the review goes on.)

## WHAT HOLDS (my numbers beside the builders')

- The package's own suites, at-head 791e4a8d: `npx vitest run tests/unit/docking tests/unit/sim-island`: 45 files, 255 passed
  (the builders: 45 files, 255 passed on the working tree).
- A weld conserves mass, linear momentum and angular momentum, also for pieces that spin (`probe-physics2` Q3; a 1.5 t fairing
  panel and a 3.8 t escape tower, at rest, slow, at 1 rad/s and at 5 rad/s with 2.3 m/s between them; against the same
  island under a budget that welds nothing, at the tick of the weld): mass equal to the last digit; linear momentum
  relative difference 0 (6.6e-28 at rest); angular momentum about the common centre of mass 1.6e-16 to 4.6e-16 relative;
  the centre of mass moved at most 2.8e-14 m. The kinetic energy about the centre of mass falls (762.8 kJ apart, 81.5 kJ
  welded at 5 rad/s): a weld is a perfectly inelastic collision, at whatever speed the two meet.
- The crash-tolerance floor below the tolerance: the ferry on the station's wall at 1.0, 2.0 and 2.4 m/s loses nothing and
  breaks no joint (`probe-physics` P1); from 2.5 to 6.0 m/s it loses its docking port (tolerance 2.5) and nothing else, and
  the station nothing.
- An undock with RCS translation held against the station: no pass-through, the ferry rests on the hull (`probe-physics` P3).
- THE REPLICA'S TRUTH UNDER A SENDER THAT REALLY DROPS OUTCOMES (at-head 791e4a8d, `probe-replica`; the builders' fuzz says
  `outcomeLost` and still delivers every operation - here a dropped outcome IS NOT DELIVERED, the word reaches the island
  0 to 30 ticks later, structural operations are always delivered). Scene A, the stack that comes down on what it left
  on its pad (25 members, the pilot's craft in the wreck, members held on the body, `outcomeLost` also said of held
  members at random), 6 seeded runs: 113 to 214 outcomes a run, 13 to 116 of them not delivered (6 to 35 state forms),
  36 to 76 words of a member held on the body, two runs with the island sent whole in the middle of the wreck
  (`replicaLost` of every member). Scene B, a seeded wreck in orbit with the pilot's capsule inside it, thrusting, 10
  runs: 103 to 412 outcomes, 31 to 152 not delivered (18 to 69 state forms). IN ALL 16: no operation refused by the
  replica; from two seconds after the last drop the builders' law (`replicaAgrees`) held at every control tick; at the
  end every member the server does not follow is the server's leaf for leaf and hold for hold; scene A ends on one hash
  (scene B's wrecks still touch at the end: 2 to 4 members followed, inside the tolerances). The one way I found to
  break it is finding 4.
- THE GOLDEN FLIGHT (working tree at HEAD `ccb11f0f`, whose package paths are those of 791e4a8d; `npm run test:mission`
  through the gate, once; it does not start through at-head): 38 of 39; the one red is
  `tests/mission/full-mission.test.ts:526`, the tile-identity line (earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`
  flown against `f5e6ef420bda7cea`, `597c5d666b132450` recorded), which stands AFTER the two lines that hold the step
  count and the state hash against `tests/mission/golden.json` (`d534fd6218d2189d`): those passed.

## WHAT I COULD NOT CHECK

(Filled at the end.)
