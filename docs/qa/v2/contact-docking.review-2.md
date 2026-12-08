# contact-docking: independent review 2

Reviewed state: commit `1cc68a64` (the export `out/scratch/at-head/1cc68a64ed6c/tree` made by `tools/dev/at-head.mjs`).
HEAD moved three times during the review (27dd471b, 955764467b64, 713e428e03ec); `git diff --stat 1cc68a64 27dd471b`
touches `src/app/game.ts` and `src/app/menu.ts` only, and every probe ran on the export of 1cc68a64, not on the working
tree. Reviewer: independent, built nothing of it. Order of work: review 1 and its probes, then the code of the fix round,
then probes of my own, and the builders' account (docs/handoff/contact-docking.md 15 to 17) held against them row by row.

Terms used below. An ISLAND is a group of vessels simulated together at 120 ticks a second; the AUTHORITATIVE island (the
server's) solves contact, a REPLICA (a client's) solves none and follows the server's log. A STEP integrates every member
for one tick; a RAILS ADVANCE moves every member along its orbit over many ticks at once; the tick a rails advance ends
at is its LANDING. A CONTROL TICK is every fourth tick. A NASCENT PAIR is two vessels that were one a moment ago and have
not yet been 5 cm clear of each other. The HELM is the one seat whose levers and commands a vessel takes.

Probes and logs: `out/scratch/contact-docking-review-2/` (git-ignored). Every probe runs on the export through the gate:

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-review-2/vitest.config.ts <probe name>

`r1-probe-*.test.ts` are review 1's probes with two changes only: the path of the export they import the test scenes
from (`at-head/1cc68a64ed6c/tree`), and the directory they write to. `n-*.test.ts` are new. Each writes
`<name>.out.txt` beside itself; the lines quoted below are from those files.

## VERDICT: NOT READY

1. Three faults of what the fix round added, each met with ordinary keys in an ordinary docked flight (findings 1, 2,
   3): a pilot who presses the stage key while docked is left behind in the station while her capsule flies off with
   nobody at its helm; a pilot who is not at the helm cannot undock her own craft, and nothing in the product passes the
   helm; the stage, abort and control-point commands act on whichever craft the helm was last of, so a visitor's stage
   key fired the station's own stage.
2. Review 1's finding [5] (the cost of a pile) is not cured and the bound "elsewhere" is not in effect: the host's
   bound is an option (`RunOptions.workPerTick`) that no caller in `src` or `server` passes (finding 4).
3. The law decided for the step schedule is not met by what the log tells: a replica holds its members to the bit only
   when its rails advances land on the very ticks the server's landed on, and the log does not say where those were
   (finding 5).

What holds is much, and is listed after the findings: four of review 1's five majors are gone when looked for again,
the undock under thrust is stopped in fifteen flights with the levers worked, islands of codec versions 1, 2 and 3 fly
on to the bit of what their writing code made of them, the golden flight stands.

LINES FOR THE LEAD (each one a builder's order; the first three would make this READY WITH CONDITIONS):

- A. Re-seat on every division of a vessel that separates a seat's craft from the vessel object, not only on an
  `undocked` event (finding 1), with the case: docked, two stage presses, the pilot is in her capsule and at its helm.
- B. Accept, from a seat that is not at the helm, the commands ARCHITECTURE 7.5 says are always accepted for one's own
  craft (undock a link of her craft, arm her own port, her own stage stack and abort), or build the helm request; with
  the case of two visitors at an empty station where the second undocks first (finding 2).
- C. `stage`, `abort` and `controlPoint` act on the craft the seat sits in (`Seat.craftId`), as `armPort` and `undock`
  do since c5b034cf; with the case of the helm passed by a `seat` input onto a helm its holder left (finding 3).
- D. (server-persistence, universe-directory) pass `workPerTick` where the shard runs its host
  (`server/shard/lanes.ts:59,78,91`, `server/shard/seam.ts:400`), or say that finding [5] is not bounded (finding 4).
- E. A decision on the schedule's law (finding 5): either the log names the landings of the server's rails advances,
  or a rails advance and the Armed tier are made independent of where advances land (the attitude from an epoch; a
  member armed by rule at a tick that does not depend on the caller).
- F. The docking pilot's three small faults (finding 6) and the tests that cannot fail (the last section).

## FINDINGS, most severe first

### 1. MAJOR - a pilot who stages while docked is left behind in the station; her capsule flies off with nobody at its helm

Repro: `n-nascent`, the lines `V3` of `n-nascent.out.txt`.

What I did. The Kestrel ferry docked at the Atoll's side port by its own capture and hard dock, its pilot at the helm of
the assembly (helm craft `visitor`). Through the command input of her seat she presses the stage key twice, 1.25 s
apart: "Service module jettison", then "Drogues" (the stage that decouples the apex cover her docking port stands on).

What I saw, after the second press:

    members a~station~112588900689[15 parts; crafts station+visitor.sc-apex-cover; pilot pilot-a; helm craft station]
          | visitor[1 parts; crafts visitor; pilot null; helm craft visitor] | visitor~sc-capsule-adapter[7 parts ...]
    seat {"v":"a~station~112588900689","c":"visitor"}

The capsule she sits in is the member `visitor`, with no pilot. Her seat is in the station's vessel, she is that
vessel's pilot, and its helm is now THE STATION'S craft. Her throttle lever, still open from before the stage, drives
the station: the two members part at 1.8 m/s at the separation and at 9.3, 16.2 and 19.1 m/s three, six and nine
seconds later. Her next stage press would fire the station's stack (finding 3). She cannot fly her capsule home.

Why. An undock re-seats every pilot in the piece that holds her craft (`IslandImpl.reseat`). A stage action that
divides the vessel by a decoupler does not: `IslandImpl.command`, `case 'stage'` (src/sim/island/island.ts:3858) calls
`reseat` only when the events hold an `undocked`. The vessel object stays with the piece that holds the assembly's first
part (the station), and her seat with it. (Not docked, the same stage leaves her in the capsule: it is the craft's
root. Read, not flown.)

Expected: ARCHITECTURE 7.5, "Staging while docked separates the pieces physically; each departing piece is a new
craft"; the lead's rule of 2026-12-03, a pilot stays with her craft.

### 2. MAJOR - a pilot who is not at the helm cannot undock her own craft, and nothing in the product passes the helm

Repro: `n-sovereignty`, the lines `S2`, `S2b` and `S3` of `n-sovereignty.out.txt`.

What I saw. Two ferries at one station nobody is aboard (S3): the first to dock holds the helm; the second pilot's
`undock` of her own port is refused 'Not at the helm'. She leaves only after the first has undocked (the re-seating of
that undock then gives her the helm). With the station flown by its owner (S2), each visitor's `undock` of her own
port, `armPort` of her own port, `stage` and `abort` are refused 'Not at the helm'. When the pilot at the helm leaves
her seat (S2b) the helm is vacant and the visitors are still refused, until the host seats one of them again.
The helm passes by the host's `helm` input. No host sends one: `grep "kind: 'helm'"` over `src` and `server` of the
export finds the type's declaration (src/sim/island/api.ts:216) and the host's handling of one that arrives
(src/universe/host.ts:2031), no sender.

Expected: ARCHITECTURE 7.5, "Each owner's commands for their own craft are always accepted: fire their own stage
stack, abort, arm and release their own ports"; "A passenger who does not want to come along undocks, which is always
possible"; "either side of a port can always release it" (decision 34). The cure of c5b034cf built the refusals of
craft sovereignty (what a pilot may not do to another's craft) and not its other half (what she may always do to her
own). A second player at a station is held there by the first.

### 3. MAJOR - `stage`, `abort` and `controlPoint` act on the vessel's helm craft, not on the craft the seat sits in

Repro: `n-sovereignty`, the lines `S2` and `S2b`.

What is wrong. c5b034cf guards two commands by the seat's craft (`armPort`, `undock`). The three other commands that
name a craft read `vessel.helm.craft` (`fireNextStage(v, env)` and `abortVessel` default to it, src/sim/vessel/
staging.ts:433, 450; `controlPoint`, island.ts:3880). The helm craft stays the previous holder's when the helm passes
(a) by the host's `helm` input without a craft - which is how the package's own case passes it
(tests/unit/docking/sovereignty.test.ts:65, `craftId: null`) - or (b) by a `seat` input onto a helm its holder left
(island.ts:3616, "a vacant helm is taken at once": the pilot is set, the helm's craft is not). Finding 1 is a third way.

What I saw (the station with its last stage unfired, its owner at the helm, two visitors; the owner leaves his seat;
the host seats Ann again in her own craft, `craftId: 'a-ferry'`):

    S2b Ann seated again in her own craft: ...{crafts station+a-ferry+b-ferry; pilot pilot-a; helm craft station ...}
    S2b ANN armPort the station's -> no(Not a port of your craft)
    S2b stacks before: station: next stage 3/4 "Module separation"; a-ferry: next stage 4/7 "Service module jettison"; ...
    S2b ANN stage -> ok events stageFired[Module separation],decoupled
    S2b stacks after:  ...: station: next stage 4/4; a-ferry: next stage 4/7 "Service module jettison"; ... || station~sc-adapter: ...

Her stage key fired the station's "Module separation" (the stage that decouples its adapter and ignites its engine
three seconds later); her own stack did not move. With the helm passed by the `helm` input (S2) the same, and
`controlPoint` took the station's core and refused her own capsule ('No such part on this craft').

Expected: ARCHITECTURE 7.5, "every owner keeps their own stage stack"; the fix round's own rule, "a pilot arms or
disarms only a port of the craft her seat sits in".

The other commands of a seat, flown at the helm of an assembly (S1): `rcs`, `sas`, `lights`, `fineControl` set the one
switch of the whole vessel (the assembly's, by design: one helm); `legs` answers 'No landing legs' on these craft and,
by reading (src/sim/vessel/staging.ts:503), would fold or lower the legs of every craft of an assembly. `armPort` of
another's port, `undock` of another's link and of a port that is not docked are refused in words, before and after
undocks and docks changed the vessels (S3).

### 4. MAJOR for an operator (review 1's [5], NOT CURED) - the pile's cost is what it was, and the host's bound is not passed by the server

Repro: `PILE_SCENES=review node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npx tsx tools/sim/pileCost.ts`
(log `pileCost-review.log`; one run, other jobs on the machine: the counts are exact, the times are this run's).

| scene | the three steps before the first control tick | the first control tick | the four together | from the second control tick on: median / p99 / largest | 124 steps |
|---|---|---|---|---|---|
| 400 pieces of debris, 8 m apart | 122.8, 103.7, 77.7 ms | 262.4 ms (337 welds) | 567 ms | 2.95 / 5.35 / 5.83 ms | 941 ms |
| 200 pieces each launched as a craft (nothing may be welded) | 47.3, 37.7, 32.9 ms | 37.9 ms | 156 ms | 34.2 / 44.1 / 47.3 ms | 4,334 ms |

The builders' numbers (290 ms; 38 ms a step) are confirmed. Two things their sentence leaves out:

- "One step of 290 ms" is FOUR CONSECUTIVE STEPS of 78 to 262 ms, 567 ms of wall time for 33 ms of simulation: the three
  steps before the first control tick are not welded yet and cost 78 to 123 ms each.
- THE HOST'S BOUND IS NOT IN EFFECT ON THE SERVER. `UniverseHost.run` bounds an island's work only when its caller
  passes `RunOptions.workPerTick` (src/universe/host.ts:4023: "none: not bounded"). The shard calls
  `this.host.runAwaited({ upMs })` with no options (server/shard/lanes.ts:59, 78, 91; server/shard/seam.ts:400);
  `grep workPerTick` over `src` and `server` finds the option, its rule switch, and one test
  (tests/universe/step-work.test.ts). At this commit a shard steps such a pile to its due tick whatever it costs.

Judgement. For a server that steps islands for other players at 120 Hz (8.33 ms a tick; ARCHITECTURE 29.2 allows a
step 6 ms at p99): a blast of 400 pieces stalls every island of that worker for about 0.57 s, once; afterwards it is
inside the line (p99 5.35 ms). That is acceptable as a stated, one-off hitch. A pile of 200 craft that were launched
as craft costs four ticks of wall time for every tick it lives, for as long as it touches: without the bound the
worker cannot keep real time for anybody; with the bound passed (one step is never cut, so at least one 34 ms step a
pass) it costs a third of a 100 ms pass and its own pilots run at a twelfth of real time. Sixty such craft filled the
tick in review 1. What keeps players from making one is the admission cap, not this package. So: the hitch is
acceptable; the unbounded pile is not, until line D is done.

A related number (`n-protect`): the host protects a piece of debris a pilot targets or sits in
(`protectMembers`, src/universe/host.ts:3359), and a protected piece is never welded. In the dense cloud of 200 pieces, with 1 or 10
protected the backstop holds (8 pairs in contact a step, the budget); with 20 protected, 11 to 12 pairs and p99 8.0
ms; with 50, 35 pairs and 16.6 ms a step at the median (every step over a tick); with 100, 24.3 ms. One protected
piece does not block a pile; twenty pilots who each target a different piece of one pile do.

### 5. MAJOR for the law (cosmetic for a player) - a replica holds its members to the bit only if its rails advances land where the server's landed; the log does not say where

Repro: `n-schedule`, the lines `T1`, `T1b`, `T1c`, `T3` of `n-schedule.out.txt`.

The law (docs/requests/contact-docking-6.decision.md): "A replica that has been sent everything up to a tick advances to
that tick by the server's schedule and holds every member no contact follows TO THE BIT." What the log tells since
99ad1b1f is every tick the server STEPPED (`AdvanceReport.stepped`); `followSchedule` (src/sim/island/schedule.ts) steps
there and "advances on rails everywhere else".

What I did. The server is flown as a host flies it, in passes of 100 ms (12 ticks). The replica is fed the whole log and
follows it with `followSchedule` either after every pass (as tests/unit/docking/schedule.test.ts does) or after every
fifth pass (a client that hears from its server every half second and advances in one call). No contact, no input, no
step: 0 runs in every flight. Held: each member's whole blob in the island codec at every tick both stand at.

| scene | the replica follows after every pass | after every fifth pass |
|---|---|---|
| a piloted capsule that does not turn | the server's at 100 of 100 ticks | at 20 of 20 |
| the capsule turning at 0.03 rad/s (1.7 deg/s), SAS off | at 100 of 100 | DIFFERS AT 20 OF 20: the attitude's last bit (q.x 0.0074999296876977544 on the server, 0.007499929687697754 on the replica, at +60 ticks) |
| a still capsule and a piece of debris 2 km off turning at 0.22 rad/s (the piece goes into the Armed tier) | at 100 of 100 | DIFFERS AT 20 OF 20: the piece's attitude is another one (the server's has turned 0.0224 rad, the replica's 0.1118 rad, at +60 ticks) and its origin stands 0.36 mm elsewhere |

Why. (a) A rails advance carries a turning member's attitude on by its body rate times the advance's length
(`advanceTo`, island.ts:3402): two advances of 12 ticks and one of 24 are not the same bits. (b) The island's upkeep
runs at every landing (island.ts:3435), and a member is put into the Armed tier there (`refreshMargins`); an Armed
member's attitude stands (`IslandImpl.fresh`, island.ts:449: "attitude, body rate ... stand"). So WHEN a tumbling piece
stops turning is the tick of the first landing after it is alone: 12 ticks in on a server that advances by 100 ms, 60
ticks in on a replica that advances by 500 ms, and the two attitudes differ by the body rate times the difference, for
as long as the piece is Armed. (c) A server's rails advance also lands at the tick of every queued input, refused or
not (`nextEvent`, island.ts:1474): landings a replica is never told.

The package's case cannot see it: in tests/unit/docking/schedule.test.ts the server's passes end at every control tick
(:106) and the replica is advanced to the server's tick after every pass (:112), so the two always land together.

Severity. A player sees a distant tumbling piece at another attitude than the server's, corrected when a contact later
tells it: cosmetic. But the law is the lead's, three packages build on it (the wire's record is request
universe-directory-38, the client's replay comes after), and the client's "to the bit" lines cannot hold for a turning
craft unless the client lands exactly where the server landed. Line E.

Also in `n-schedule`, and holding: a refused or changeless input of a kind other than the levers and the reference (a
`protect` or a `reservation` of an id that is no member, a command of an account not at the helm, the helm's levers
or reference as they already are, `rate` 1, `protect` twice) makes the server step once at its due tick where it would
have coasted (12 inputs, 12 steps, 0 without them; the server's hash is not the hash without them), the step is in the
log, and the replica given none of the inputs is the server at 93 of 93 ticks. So "a refused input forces no step" is
true of two kinds of input only; the others cost a step and are told. A member that enters by the host's `add` and
leaves by its `remove` at ticks on rails: the replica that lands with the server is the server at 82 of 82 ticks. The
server decoded from its bytes inside a run and inside a coast writes the same runs from there (one scene, no
operations in it: a weak case).

### 6. MINOR - the docking pilot: three faults outside the builders' eight cases

Repro: `n-pilot` (`pilotHarness.ts`, `n-pilot1..4.test.ts`; 17 flights, the lines of `n-pilot.out.txt`). The loop is the
builders' (the snapshot to the pilot, its levers to a local session, four steps); a disturbance is a hand on the levers,
or a change of THE TARGET by value (its owner's act: a turn, a port disarmed), or the propellant the ferry starts with.

Docked inside the envelope, one approach each (lateral 0.020 to 0.042 m of the 0.2 m allowed, misalignment at most
0.70 degrees, closing 0.097 to 0.104 m/s, 0.6 to 1.3 % of the RCS propellant): a stand-off of 30 m; the side port with
the station's SAS off, rolled 60 degrees, from 20 m; the target beginning to turn at 0.4 deg/s when the face is 5 m
off, at 0.5 deg/s when it is 1 m off, the light buoy at 0.55 deg/s when it is 2 m off; the roll lever held 1.5 s inside
1 m; the pitch lever held 2 s inside 1.5 m. It acts through `PlayerCommands` and the levers only (read: its imports are
the contracts, the math and its own core).

The faults:

- THE PROPELLANT BUDGET IS MEASURED ACROSS THE UNDOCK BETWEEN TWO DIFFERENT VESSELS. `rcsAtStart` is the first look's
  `rcsFraction` (src/pilot/dockingPilot.ts:342): docked, that is the fraction of the whole assembly; after the undock it
  is the ferry's own. A ferry with 60 % of its propellant at a full station: `FAILURE "depart: spent 20.9 % of the RCS
  propellant, more than the 15 % one docking may"` 0.1 s after it undocked (it has spent nothing; it is left undocked,
  drifting at 0.096 m/s). The other way (the ferry full, the station at 10 %) the pilot reports -36.4 % used and the
  budget can never end a flight. The builders' scenes have both craft full.
- A PILOT THAT GIVES UP LEAVES ITS CRAFT CLOSING. The target begins to turn at 1.5 deg/s when the face is 5 m off: the
  failure is in words ("the target turns at 1.500 deg/s, faster than the 0.600 deg/s ... no approach") with "0.447 m/s
  against it", the levers go neutral, and within the next 60 s the craft meets the turning station: one `captureLost`
  and one `collision` (no part lost).
- A PORT DISARMED DURING THE APPROACH IS NOT SEEN. Disarmed by its owner when the face is 3 m off: the pilot flies to
  the face at 0.104 m/s, stays against it for five minutes and ends with "spent 15.0 % of the RCS propellant" at 325 s.
  The instrument it reads says the target is not armed; the pilot looks at that only at its start (:407).

### 7. NOTES

- THE NASCENT PAIR, what I tried and what held (`n-nascent`). An undock under main-engine thrust with the levers worked
  (15 flights of 40 s: the throttle alone, with each sense of pitch and yaw, with each lateral thruster direction, pitch
  and roll together, the pitch lever reversed every second, the throttle pulsed, and three with the assembly under
  thrust for 2 s before the undock): never through. The deepest two parts stood in each other with no contact between
  them: 108.7 mm with the throttle alone, 353.8 mm with the pitch reversed every second, 420.3 mm with the assembly
  under thrust (the capsule in the station's core, 2.4 s after the undock, out again within a second): the builders'
  stated limit, to the digit. The pair stays nascent 2.6 to 4.1 s. Two ferries nose to nose, the one that undocked
  thrusting through the other's centre of mass for 60 s: held at 56.8 to 62.1 mm for 10 s, then the two slide off each
  other (deepest 141.9 mm), no part lost. The band at speed, by value (the ferry sent back along her nose at the port
  she left three ticks before, the pair nascent): at 0.5, 2 and 6 m/s held at 49.8, 46.5 and 46.2 mm; at 12, 25, 60 and
  150 m/s a crash, with as many collisions and parts destroyed as the same flight with the pair an ordinary one at every
  one of the seven speeds (0, 0, 2, 2, 9, 9 and 11 parts): the band of 5 to 10 cm is not crossed unseen at any of them. No collider of the ferry or the station is thinner than
  0.25 m, so none can stand in another without ever being deeper than the 5 cm at which a contact begins (a craft with
  a plate thinner than 5 cm would pass it through the vessel it undocked from while the pair is nascent: read).
- WHAT A SEPARATION'S PAIR MEANS BETWEEN TWO OWNERS (not stated by the builders). A stage fired while docked gives a
  pair born of a separation between the jettisoned piece and THE WHOLE ASSEMBLY, the other owner's craft included
  (`V3`: `{"a":"a~station~...","b":"visitor~sc-capsule-adapter","origin":"separation"}`): skipped whole until 5 cm
  clear. In the flights here the decoupler parts them at 1.8 m/s and the pair is over in under a tenth of a second; I
  found no way to fly a piece back in that time through the controls (the jettisoned piece has no pilot; the capsule
  of finding 1 has none either). Were finding 1 cured, the capsule's pair with the station would be such a pair.
- A SECOND ITEM AN AUTHORITATIVE ISLAND DERIVES FROM MEMBERS IT FOLLOWS: READ, NOT PRODUCED. `nearOther` is written in
  both forms of a member's blob (src/sim/island/codec.ts:416) and is derived at every control tick and every landing
  from PAIRS of members (`refreshMargins`, `nearNow`, island.ts:599, 3121: the gap of the two against 200 m plus two
  seconds of closing speed), a followed member's among them. A replica holds a followed piece of debris within 0.25 m
  and 1 m/s (`debrisOutcomePositionTolerance`, `debrisOutcomeVelocityTolerance`), so it can find a third member inside
  the margin of that piece at another control tick than its server does; the flag decides whether the member is
  integrated, and with it `coastTime`, the mode and the orbit, all in the blob. The same construction as
  `thresholdWatch`, which `AUTHORITATIVE_ONLY` takes out. My probe (`n-replicated`: a pair of debris and a third piece
  drifting across the margin) did not get the pair into a lasting followed contact (0 control ticks with a member
  followed) and shows nothing either way.
- THE BYTES (`n-bytes`). The three fixtures decoded by this build and flown on for the ticks their records hold (720,
  600, 600): every member's vessel is the writing code's to the bit, as decoded and after the continuation, with the
  same events (version 1: `docked@+670`). The version-2 island's undock pair reads as born of a separation, which is how
  version 2 treated it. So a reader of 1, 2 and 3 gives an island that behaves as the old one did IN THESE SCENES: a
  dock (version 1) and two quiet coasts (versions 2 and 3, no event in 600 ticks). ONE BEHAVIOUR CHANGES ON READ, as the
  builders say: a version-3 copy the directory had committed reads 'none' and is not weldable (`old-a~apex-cover`:
  weldable under version 3's rule, not now), for the island's life unless the directory says 'committed' again;
  whether it does after a restore I did not look at.
- `protect` (`n-protect`, `n-schedule` T2): what un-protects is as written (read: the input with `on` false; the member
  ceasing to be one). A `protect` for an id that is no member is ACCEPTED AT THE QUEUE and refused at its due tick
  ('No vessel'); the island steps once at that tick (it is told in `stepped`). The host applies its own at the island's
  tick, where nothing is queued and nothing steps.
- THE TWO EVENTS OF ONE DESTROYED PART NAME IT DIFFERENTLY. After 78693abb a `collision` event names a part by the key
  it had at the impact (`ferry-a/sc-port`) and its `partDestroyed` event by the key it has on the piece the same tick
  cut off (`ferry-a.sc-apex-cover/sc-port`): `r1-probe-physics2` Q1 still reports "named destroyed by a collision event
  and no partDestroyed event of it in the step" for that reason. The part is gone (finding [1] is cured); a reader of
  the two events cannot join them by the string.

## REVIEW 1'S FINDINGS, each looked for again

| review 1 | state | probe | what I saw on 1cc68a64 |
|---|---|---|---|
| [1] a destroyed part survives a joint break above it | CURED | `r1-probe-physics2` Q1 | at 30 and 40 m/s `ferry-a/sc-port` "is a part of: no member" after the step |
| [2] a second pair's damage on the wrong part | CURED | `r1-probe-physics2` Q1 | "destroyed together and by neither alone": none in four of the five cases; in the fifth (both ferries at 30 m/s) the aft port, which A's own collision event names with her capsule |
| [3] an undock under thrust flies through the station | CURED, the stated limit confirmed (0.42 m for under a second) | `r1-probe-physics2` Q2 (clearance -0.057 to -0.060 m at 1 and 2 s; the probe then stops where the station's port is destroyed: its measure needs that port), `n-nascent` V1, V2, V4 | note 7, first item. The two known gaps of the builders (pieces of one craft pass through each other until 5 cm clear; a nascent pair is not inherited) stand as stated; I found no exploit of either through the controls |
| [4] `outcomeLost` of an Armed member | CURED | `r1-probe-physics` P5 | "the server reports outcome of the piece at tick +3, 908 B, state form false ... the replica took them; hashes equal true" |
| [5] the backstop bounds pairs, not time | NOT CURED; the bound elsewhere is not passed | finding 4 | |
| [6] the docking pilot | CURED for review 1's cases, WITH NEW FAULTS | `n-pilot` | finding 6 |
| [7] the read-out behind the port and tail first | CURED | `r1-probe-readout` | 6 m behind the face all six flags out; tail first reads 180.00; 5 cm behind the face all six in, which is where the island itself would capture |
| [8] a part exactly at its tolerance | CURED | `r1-probe-physics` P1 | at 2.4 and 2.5 m/s nothing destroyed; at 3 m/s the port |
| craft sovereignty ("against the brief") | HALF BUILT, WITH NEW FAULTS | `n-sovereignty`, `n-nascent` V3 | findings 1, 2, 3 |
| note: `protect` in neither the bytes nor the journal | CURED | `n-bytes`, `n-protect` | an input; the flag in the bytes (the version-3 fixture's station reads protected) |
| note: `retired` grows by one id a weld | DECIDED BY THE LEAD, NOT CURED | builders' `retiredGrowth.test.ts`, not re-measured | 19.7 bytes a weld for the island's life by their measure; the 400-piece blast of finding 4 makes 337 welds in its first control tick, which at that rate is about 6.6 kB in that island's bytes and hash input from then on. A cost in bytes, bounded by the number of welds; acceptable until the next codec version as decided |

What held in review 1 and holds again: `r1-probe-tunnel` (384 flights of a 60 kg cover at a 1.5 t panel at 30 to 7,800
m/s: the pair met in 384, tunnelled in 0); `r1-probe-determinism` (three seeded flights of 2,000 ticks with a dock, an
undock, a ram, a pile: the island beside the island decoded at every tick gives the same report and hash at every
tick; members put in in the reverse order one hash; `recordOps` and `compactOutcomes` on beside off one hash);
`r1-probe-replica` (16 seeded runs with outcomes really not delivered: no operation refused by the replica, the law
held at every control tick after the drops); the weld's conservation (`r1-probe-physics2` Q3: mass to the last digit,
angular momentum 1.6e-16 to 4.6e-16 relative). Review 1's `probe-pilot` and `probe-cost` were not run again: `n-pilot`
and the builders' `tools/sim/pileCost.ts` take their place.

## REQUEST contact-docking-7: the craft that falls on through the ground at a hard landing

Repro: `n-landing` (`BURNS=0.5,0.7,0.9,1.1,1.3,1.6` before the command for the second set; `n-landing.out.txt`,
`n-landing.hard.out.txt`). The lander of `qa-lunar-surface`, landed on the Moon on the suites' flat ground, is lifted by
its own engine through the throttle lever and let fall. Held: the height of the craft's origin above the ground against
its height at rest on its legs (8.941 m).

| touchdown at | what happens | ticks between the legs' `jointBroken` and the next event | how far the craft falls in those ticks (speed times time; 1.12 m below its resting height measured at 12.84 m/s) |
|---|---|---|---|
| 2.50 m/s | the legs take it (stroke 0.19 m) | - | - |
| 3.83 m/s | the legs take it (stroke 0.29 m) | - | - |
| 5.23 m/s | `touchdown`, four `jointBroken` (the legs) | 23 (192 ms) | about 1.0 m; the descent engine is destroyed and explodes |
| 7.99 m/s | the same | 15 (125 ms) | about 1.0 m |
| 12.84 m/s | the same | 10 (83 ms) | 1.12 m |
| 26.78 m/s | the same | 4 (33 ms) | about 0.9 m |

Reproduced. In those ticks the craft has all nine parts, `hold` null, and its vertical speed grows by gravity alone
(12.84 to 12.98 m/s over ten ticks): nothing carries it. The legs are still parts of the vessel and stand up to 1.1 m
under the ground; three ticks after the explosion they are a piece of their own and are destroyed.

Is it a fault of this package: NO. It is the rule of a collapsed leg in the per-vessel ground model:
`collapseLegs` (src/sim/dynamics/failure.ts:216) marks the leg broken, its probe then carries nothing
(`legActive`, src/sim/dynamics/contact.ts:93), and the leg stays a part. Both are of commit caf6ecac (2026-11-09, the
first vessel model); this package changed five lines of that file, for the cause 'collision'. Vessel-to-vessel contact
is not involved.

How severe: MINOR. It happens only at a touchdown faster than the legs bear (between 3.8 and 5.2 m/s for this lander),
where the craft is lost anyway, and lasts 33 to 192 ms: a player sees her lander sink about a metre into the Moon in
the instant before its engine explodes. It is not the simulation's intent as a picture (a broken leg is drawn through
the ground), and it is not a pass-through of the craft (the next part to reach the ground is judged there). For the
owner of src/sim/dynamics: let a collapsed leg leave as a piece at the tick it breaks, or keep a crushed length under
its probe.

## THE GOLDEN FLIGHT

`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npm run -s test:mission`, once,
never with MISSION_UPDATE_GOLDEN (log `mission-1cc68a64.log`): 38 of 39 in 137.6 s. The one red is
`tests/mission/full-mission.test.ts:526`, the tile-identity line (earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`
flown; `f5e6ef420bda7cea`, `597c5d666b132450` recorded). It stands after lines 524 and 525, which hold the step count
and the state hash against `tests/mission/golden.json` (596,915 steps, `d534fd6218d2189d`): those passed.

## THE PACKAGE'S OWN SUITES

`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npx vitest run tests/unit/docking tests/unit/sim-island`
(log `suites-1cc68a64.log`): 60 files, 318 passed, in 126.6 s. Green; what that green does not hold is the next section.

## THE TESTS THEMSELVES

- CASES THAT SKIP THEMSELVES AT THIS COMMIT (the three files run alone on the export, log `fixtures-1cc68a64.log`: 10
  passed, four lines "THE DEFINITIONS CHANGED"): `tests/unit/sim-island/fixtureV1.test.ts:101-103`, `fixtureV2.test.ts:103-105`
  and `fixtureV3.test.ts:145-147` print that line and return before they hold the fixture's continuation
  against the record of the code that wrote it; `fixtureV3.test.ts:113-121` likewise swaps the body's hash for a
  comparison of this build with itself. The library's hash on 1cc68a64 is `e44aba1d1d724d22`; the three records were
  written under `57d396c1188fa094`, `68b519d6c1dd68f9` and `68b82b43970510c7`: so on this commit none of the three holds
  that an old island behaves as it did. The guard is wider than what it guards: `n-bytes` makes the same comparison
  under the record's own hash label and it holds for all three.
- A FIXTURE WRITTEN FROM A TREE SHARED WITH OTHER BUILDERS: `tests/unit/sim-island/fixtures/island-v3.bin`, by its own
  header (`fixtureV3.test.ts:6`, "written on the working tree of commit e3c6f58b") and the hand-off ("its definitions
  hash is the working tree's of that hour"). No commit can be named whose library it was written under.
- A TOLERANCE TEN TIMES THE THING IT GUARDS: `tests/unit/docking/nascentParts.test.ts:145`, `expect(parts.least)
  .toBeGreaterThan(-0.5)` for a rule that holds parts 0.05 m inside each other (the measured worst is 0.42 m, and the
  line would pass a ferry half a metre inside a station).
- ROWS THAT CANNOT FAIL: `nascentParts.test.ts:205` and `:207` assert only when the gap is finite; at 20 and 40 m/s the
  struck cover is destroyed, the loop skips (`:184`), `through` stays false, and the rows titled "held as an ordinary
  pair is ... and is pushed out again" assert that the tower struck. `tests/unit/docking/sovereignty.test.ts:86` asserts
  only `if (stationSide)`.
- ASSERTIONS THAT STATE WHAT THE CODE DOES, NOT WHAT THE LAW REQUIRES: `nascentParts.test.ts:219` and `:294` hold the two
  known gaps as they are (they go red when a gap is cured: said by their titles). `sovereignty.test.ts:79` asserts that
  a pilot's undock of HER OWN port is refused 'Not at the helm', which is finding 2 held as a result; `:65` passes the
  helm by an input no host sends, with `craftId: null`, and never asks what `stage` then fires (finding 3).
- A HARNESS THAT CANNOT SEE ITS LAW'S LIMIT: `tests/unit/docking/schedule.test.ts:106-112` (finding 5).
- The docking pilot's cases set the target turning BEFORE the undock and fly with both craft full of propellant: none
  of finding 6's three can be seen by them.

## WHAT I DID NOT LOOK AT

- The wire's and the client's shares of the step schedule (requests universe-directory-38 and the client's replay),
  and whether the real client lands where its server lands.
- The universe's side of sovereignty: who may sit in an empty craft, the lend policies, how a session's seat is given
  again after a reconnect (finding 3's way (b) is shown at the island's inputs, not through a host).
- A second authoritative-only item (`nearOther`): read, not produced.
- Islands of versions 1 to 3 in scenes with a weld, a contact or a protected member in the continuation: the three
  fixtures hold none.
- A ring of three craft, a dock to a vessel held on the body, ports of two types, propellant transfer: not flown.
- The suites of the other packages (tests/universe, tests/net, the client's, the server's) on this commit; the builders'
  whole gate (249 files) was not run again.
- Every time above is of a shared machine with other jobs running; the counts are exact.
