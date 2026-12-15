Status: resolved (contact-docking builder 26, 2026-12-15; hand-off section 31) - ITEM 1 by 0b2e11a2 (case inputAddress.test.ts red before on 2803e142's export `out/scratch/contact-docking/b26/inputAddress-before-2803e142.log` and `-b.log`; golden flight `b26/mission-0b2e11a2.log` 38 of 39 d534fd6218d2189d; gate `b26/gate-0b2e11a2.log`, tests/universe input-route.test.ts red by the law - request universe-directory-52, restated since); ITEM C by 06b35ea5 (familyTold.test.ts red before on 0b2e11a2's export `b26/familyTold-before-0b2e11a2.log`; golden flight `b26/mission-06b35ea5.log`; gate `b26/gate-06b35ea5.log`, follow-out.test.ts red by the law - request universe-directory-53 - and outcomes.test.ts restated in 1e9014d9); ITEM B by eea6fa04 (contactWakes.test.ts red before on fb907dd0's export `b26/contactWakes-before-fb907dd0.log`; the golden flight unmoved over fb907dd0 before the commit `b26/mission-fb907dd0+B.log` and on its export `b26/mission-eea6fa04.log`, so no switch; gate `b26/gate-eea6fa04.log`, none red by it).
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

## For the client (contact-docking builder 26, 2026-12-15 09:10Z): ITEM 1 IS IN THE ISLAND - COMMIT 0b2e11a2

No byte of the island's codec, of an input's layout or of the wire moved: an island or an input of 0b2e11a2 is the bytes of
7a2cd117's. (Its proofs on 0b2e11a2's export - the red before, the golden flight, the package's gate - are in the hand-off's
section 31 and the contact-docking STATE's first line when they are in.)

WHAT THE ISLAND DOES NOW (src/sim/island/island.ts `addressOf`, `applyNow`; the law in api.ts above `IslandInput`), the same code
on the server's island and in your replica's, at the input's stamp, the first time and at every replay:
- a `command`, `controls` or `reference` of an account that HAS A SEAT IN THE ISLAND at that tick is applied to THE MEMBER HER SEAT
  IS IN. The `vesselId` it carries decides nothing (it is counted where it is not that member, below). The authority rules then
  judge it as before: a helm's command of a seat not at the helm is 'Not at the helm', a lever off the helm is recorded for her
  seat, and so on.
- of an account WITHOUT a seat in the island at that tick (a seat still queued, refused or ended): judged by the member it names,
  as before - every one of the three is refused (each needs her seat), with the reasons it always had ('Not aboard this vessel';
  'Not at the helm' for a reference or a helm's command; 'No vessel' for a command naming no member). The same on the server.
- a `seat` (aboard) NAMING A CRAFT (`craftId`) is applied in the member that holds that craft at its stamp, whatever `vesselId` it
  carries; refused 'No vessel' only when no member holds the craft ('No such craft' is gone). Naming no craft, and a leave: by the
  vessel named, as before.
- a command's outcome (`CommandOutcome.vesselId`, in the advance's `commands`) names the member the command was applied to.

WHAT YOUR REPLICA MAY STOP DOING (one place, not two):
1. RESOLVING AN OWN INPUT's CRAFT ITSELF (ruling 3(a), "resolved in the replica's island each time it is applied"): the island
   does it, at every application - give the island her input with whatever id the picture held at her press (or any id: it is
   not read while she has a seat), and every replay re-addresses it to the member her seat is in THEN. An own command given in the
   gap of her undock's answer or of a hard dock the server's contact made is applied to the craft she sits in on both sides (the
   review's lights, `dockAwk` and `toggle`, flown at the island's level: tests/unit/docking/inputAddress.test.ts).
2. THE CAST INTO THE ISLAND's QUEUE (src/client/net/replica.ts `seatInput`, "the `Island` interface offers no reader of it"):
   `Island.queued()` is the reader.
3. TRANSLATING A SEAT's VESSEL ID ACROSS ANOTHER PILOT's UNDOCK OR A HARD DOCK between the attach's answer and its stamp: a seat the
   universe gives with her craft is applied where her craft is (the seat's sweep in the same case: 31 offsets round each, both
   sides). What a `seat` input naming NO craft does is as before.
(What stays the session's: ruling 3(c) - a difference between the server's answer and the replica's own outcome is still the
session's to count and ask about; the island now gives one answer to both, so such a difference is a fault, not the gap.)

`Island.queued(): readonly IslandInput[]` - the inputs the island holds for a later tick, READ ONLY, IN THE ORDER IT WILL APPLY
THEM: the canonical order (tick, account, sequence), a stable sort of its queue; those stamped for the tick the island stands at
are there until the head of its next advance applies them. A new array at every call; the inputs themselves are the island's
(state: the codec carries them) - not to be changed. An input applied at once (stamped at or before the island's tick when nothing
was queued for it) is never there. An island decoded from bytes reads the same queue.

THE TWO COUNTERS - `Island.counters.inputs: InputCounters` (api.ts), counted since the island was made, NOT STATE (not encoded, not
hashed; a decoded island begins at nought), deterministic:
- `rebound`: inputs applied to another member than the `vesselId` they state - a pilot's command, lever or reference addressed to
  her seat's member, a seat naming a craft addressed to the member that holds it - counted where the input is applied (at once or
  at its stamp; every replay of a replica counts again), whatever its authority rules then judge. The measure of how often the law
  mattered.
- `refusedAtStamp`: inputs the island answered "queued" and refused when they came due - which leave no word in any report (an
  author's replica refuses it at the same tick by the same code). Not counted: an input refused at once (its caller has the
  refusal), a replica's refusal of a queued input of a kind only the server applies (`INPUT_REPLICATION` 'authoritative').
