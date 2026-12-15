Status: open
From: the lead (2026-12-15): a design, on ruling 3(b) of request netcode-client-17 (review 2 of netcode-client, finding 2),
on request contact-docking-22 (the client's builder 18) and on builder 25's answers and open calls (hand-off section 30)
Owner path: src/sim/island (island.ts `applyInput`, `applyNow`, the queue, the seats; api.ts `Island`), src/sim/dynamics
(the sleep rule, the wake), tests/unit/docking
Blocking: yes for two pilots at a dock (a command given while a craft changes its id is refused; the server's island and
the pilot's replica then differ to the flight's end)

# Request contact-docking-23: a pilot's input is addressed to her seat - the island resolves it when it applies it

## What is so today (builder 25, from the code; hand-off 30.0)

`applyInput` queues an input as given. A hard dock (`absorbed`) and a `renamed` rewrite the seats and the pair lists and
never the queue. At its stamp `applyNow` resolves the id the input names and refuses: 'No vessel' for a command, 'Not
aboard this vessel' for controls, 'Not at the helm' for a reference; and a `seat` input whose vessel id is gone at its
stamp is refused though it also names its craft (`craftId`) and a member holds that craft (request -22). A replica
refuses the same way; a refused queued command leaves no word.

## THE LAW

A PILOT's INPUT IS HERS, NOT A VESSEL ID's. The island applies it AT ITS STAMP to the member that THEN holds what she
sits in, however the member's id changed between her press, the server's take and that tick - the same code on the
server's island and in every replica, so both are right by construction and neither translates.

## The design (no byte moves: the rule lives in `applyNow`)

1. `seat` (aboard): applied in the member that holds its `craftId` at the stamp; refused 'No vessel' only when no
   member holds that craft; a seat with no `craftId` as now. (Request -22 item 2: granted as asked.)
2. `command`, `controls`, `reference`: when THE AUTHOR HAS A SEAT IN THIS ISLAND at the stamp, the input is applied to
   the member her seat is in. The seat is the address; `absorbed`, `renamed` and a split already move the seat with
   her craft, so nothing else needs rewriting - the queue is NOT rewritten. After the address is resolved the
   island's authority rules judge it exactly as today (a pilot not at the helm is still refused as not at the helm).
   Refused 'Not aboard' when the author has no seat in this island at the stamp.
3. THE STATED `vesselId` IS THE SENDER's BELIEF AT HER PRESS. It decides nothing for an author with a seat. Where it
   differs from the member the island resolved, a counter that is not state counts it (`inputs.rebound`, beside the
   pair pass's counters): the client's and the tests' measure of how often the law mattered. The field leaves the
   input's bytes with the next protocol step (recorded in docs/STATUS.md; not now: no codec step, no wire step for this).
4. AN AUTHOR WITHOUT A SEAT in the island (the universe's own inputs - `rate`, `jump`, the timers, range safety - and
   whatever a LocalSession sends if its pilot holds no seat): resolved by what the input names, as today. SAY FIRST, FROM
   THE CODE, WHAT A LocalSession's PILOT IS: if she has a seat, one path serves both universes and that is the build;
   if she has none, the two paths are stated side by side in `applyNow`'s comment with which inputs take which.
5. `Island.queued()` (request -22 item 1: granted): the inputs the island holds for a later tick, read only, in the
   order it will apply them. The client's cast into the class's field goes when this lands (its builder's edit).
6. A refused queued input still leaves no word in the report: with the law above its author's replica refuses it at the
   same tick by the same code. It IS counted (`inputs.refusedAtStamp`, not state).

## Proof

- THE REVIEW's FLIGHTS AT THE ISLAND's LEVEL (a server island and the island-level replica given the same operations,
  as followedEnds.test.ts does): the two-pilot dock (undock, back away, capture, hard dock, stay, undock) with the
  docked pilot's lights, fine control, SAS and RCS given every 3, 5, 7 and 11 control ticks, EACH INPUT QUEUED n TICKS
  AHEAD for n = 0, 1, 4, 12, 30 - the replica the server's island TO THE BYTE at every tick, `inputs.refusedAtStamp` 0,
  `inputs.rebound` above 0 (or the case does not fly the gap). RED BEFORE on the parent's export.
- THE SEAT's SWEEP: a second pilot's attach at every tick offset round the other pilot's undock AND round a hard dock:
  the seat applied wherever a member holds the craft.
- A pilot who leaves between a command's take and its stamp: refused 'Not aboard' on both sides, counted.
- THE GOLDEN FLIGHT UNMOVED (38 of 39, d534fd6218d2189d, 596,915 steps) and the package's gate; tests/universe 0 red.

## Builder 25's open calls - the lead's answers

A. THE WAKE BY A LEVER IS A RULE BOTH SIDES RUN: ACCEPTED as built (7a2cd117), and my brief's "decides neither" is
   restated: A PREDICTING ISLAND DECIDES ONLY WHAT FOLLOWS FROM INPUTS IT APPLIES AT THE SAME TICK AND FROM STATE IT HOLDS
   TO THE BIT. A sleeping craft is held to the bit once its sleep is told; a pilot's lift-off must not wait a round trip.
B. A CONTACT MUST WAKE A SLEEPER. Today nothing in the island wakes a held craft by a contact and a held craft takes
   nothing from one: a second lander coming down on a sleeping lander's legs breaks ITSELF while the sleeper stays whole
   and asleep. That is not a collision, it is a craft hitting scenery. THE RULE: a held craft WAKES at the tick an
   awake craft's contact with it would act on it above the rest rule's own threshold - woken BEFORE the pair is solved,
   so both take the response and the crash law judges both by the whole speed each meets. What rests ON a sleeper
   below the threshold (a settled piece, a docked or clamped neighbour) does not wake it. It is a threshold the
   server decides: told at its tick like the sleep. THE GOLDEN FLIGHT MUST NOT MOVE: if this rule moves it (a stage
   leaving a sleeping stage, the lander's ascent), STOP at the commit before it, and tell me the tick and what
   differs - its re-record is the project owner's to make and the rule then waits for it behind a switch that is off.
C. THE FAMILY STILL TOLD ONE CONTROL TICK LATE (`splashed`, `crewLost`, `chuteFailed`, a leg's collapse: hand-off 30.3):
   told AT THEIR TICK, as the sleep and the wake now are, by the same means. The authoritative island's behaviour
   does not change, so the golden flight cannot move; the case is restTold.test.ts's form for each.

## Order

1 (the design above), then C, then B. For the client: a dated section here saying what its replica may now stop doing
(its own resolution of a command's craft, built under ruling 3(a), goes when the island resolves - one place, not two).
