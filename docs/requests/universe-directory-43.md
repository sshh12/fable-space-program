Status: BUILT AS AMENDED (A, B, D; C is the clock's: answered in docs/handoff/universe-directory.md section F19 item 1), BEHIND `MessagesOptions.carryInputs` - ON BY DEFAULT SINCE F20 (the client's harness flies this stream since netcode-client's 9ba228f2, request netcode-client-12 resolved; the shard states true since c9a3a855, request server-persistence-20; a receiver of protocol 9 states false) - universe-directory F19, the commit "universe-directory: (F19) PROTOCOL 10's CARRIER ..."; A QUEUED INPUT CARRIED WHEN IT IS QUEUED (what a receiver must tell apart for it: netcode-client-12); its cases tests/universe/input-carrier.test.ts, seat-craft.test.ts, replica-rule.test.ts, clearing.test.ts. The two-pilot dock with an undock of one's `sas` at one stamp: NOT WRITTEN at the universe's level (the seat-and-undock scene is; the `sas` with the undock at one stamp is the client's docking.test)
From: netcode-client (builder 13, 2026-12-08), by the lead's order (request netcode-client-8, item (d): the stream's half of protocol 10 is the universe's next round)
Owner path: src/universe/messages.ts (`IslandStream`: `journal`, `take`, `UNCARRIED`), tests/universe
Blocking: no (nothing breaks: until the stream sends the operation every such input costs the sessions aboard the island said again, as today); yes for request universe-directory-6's saving (and its case: the two pilots' enters 3 -> 1 and 2 -> 1; an admission into an island of 100 members costs its sessions an input, not the island)

## What protocol 10 gives (netcode-client, the commit "THE WIRE CHANGES: PROTOCOL 10")

`IslandOpBody` `{ op: 'input'; input: Uint8Array }`: one island input in the island's own encoding (`encodeIslandInput` of
src/sim/island), stamped at the input's tick (the codec refuses another: it reads the tick in the bytes' head), `vesselId` the
input's or '' for a kind that names none, `checksum` null, at most `MAX_ISLAND_INPUT_BYTES` (src/core/contracts/net.ts). The
client's replica applies it at its stamp, in `seq` order with the operations of that stamp, `applyInput(decodeIslandInput(..))`
- exactly what the authoritative island applied (src/client/net/replica.ts, the header).

## What the stream must send, exactly

1. WHICH: every input row the host journals (`JournalRow` kind 'input') THAT THE ISLAND TOOK - queued it, or applied it in the
   call (the receipt `accepted`; an input the island refused in the call changed nothing and is not sent) - whose kind
   `INPUT_REPLICATION` marks 'apply' and THAT NO OTHER MESSAGE CARRIES: `seat`, `helm`, `add`, `remove`, `reservation`,
   `timer`, `rate`, `mergeAt`, `protect`, `settle`, `clearing`, and every `command` but the helm's four (`sas`, `sasMode`,
   `rcs`, `fineControl`: the control frames carry them) and `stage` and `legs` (the events `stageFired`, `legsToggled`):
   `abort`, `lights`, `armPort`, `undock`, `controlPoint` (today all five are counted 'command abort' / 'command lights').
   NEVER: `controls` and `reference` (the control frames), a `destruct` (authoritative-only: its `destroy` operation tells
   it), any input of a kind marked 'authoritative' (the client refuses one and counts it).
2. WHEN, AND STAMPED AT WHAT: AT THE TICK THE ISLAND APPLIES IT, in the island's order. An input applied in the call (the
   island stands at or past its tick): stamped at the island's tick - THE INPUT RESTAMPED THERE when it came late (the bytes
   are of the input as applied: `{ ...input, tick: island.tick }`) - and put in the log BEFORE every operation its call made
   (its row is told before the call: push it in `journal`). A QUEUED input: when the island applies it - at the head of the
   advance that leaves its tick, or in a call at that tick that applies every due input (`applyInput` with due inputs queued)
   - stamped at its tick, AFTER the operations of the step that ended there and BEFORE the operations of the advance or call
   that applied it (the advance's `ops` come after: push it before `ops` / `advanced` of that advance tell anything). (contact-
   docking-8 allows a queued input to be sent when it is queued too; this client takes the one rule: as applied.)
3. TO WHOM: every session that holds the island, as every operation, BUT (a) NOT A SESSION WHOSE ISLAND BYTES WERE WRITTEN
   AFTER THE INPUT WAS QUEUED (an `islandEnter` taken after the queueing holds it in the island's queue: sent again it would
   be applied twice - a `lights` is two presses), and (b) NOT THE AUTHOR OF A COMMAND (her replica applies her own command,
   acknowledged), as the stream's rule for 'command abort' and 'command lights' is today.
4. IN PLACE OF THE ISLAND SAID AGAIN: `UNCARRIED` loses every 'input ...' and 'command ...' entry ('input settle' and
   'input clearing' with them: request universe-directory-41's change 3); 'add' (the host's `add` call, no input) and 'input
   unplaced' stay.
5. THE BUDGET CLASS (the server's case is server-persistence's): a CONTROL RECORD - an island operation that is no outcome
   (`operationRole` of src/net names the input's vessel or none), so the session layer's budget sends it AT ONCE, NEVER
   SUPERSEDED, NEVER HELD FOR THE CAP, as it sends a `remove` or a `stepped` record (tests/unit/net/outcomeOrder.test.ts
   holds that class for the `stepped` record). Its cost, with the corpus's short ids (tests/unit/net/corpus/protocol10-input.json): 53 B a
   `lights` or an `abort` command, 57 B a seat or a protect, 55 B a rate, 59 B a reservation in a frame of other messages; an
   `add` its vessel's bytes and about 65 B; the universe's longer ids add their length.

## The case that proves it

THE CLIENT'S HARNESS SERVER DOES EXACTLY THIS (tests/net/client/harness/server.ts, the stream it makes, `CarrierStream`), and
the client's cases are flown against it: tests/unit/client/carrier.test.ts (every kind of 1 given to the server's island where
the host gives it, at once and queued: the session's replica, fed the wire alone, is the server's island at the first landing
after the input, the next control tick and a second later, and no island is sent for it); tests/unit/client/docking.test.ts
(the two pilots: Ann's enters 3 -> 1, Bob's 2 -> 1). THE UNIVERSE'S CASE (tests/universe): the same for its stream - for every
kind of 1, at once and queued, a replica fed the stream alone (tests/universe/replica.ts) is the island's hash at every
control tick compared and `entersOf` holds no reason but 'entered'; a session that entered between the queueing and the tick
is not sent the input; an author is not sent her own command; an admission into an island of 100 members costs each of its
sessions one `input` operation (a reservation, about 60 B) and no `islandEnter`.

## AMENDED 2026-12-08 by netcode-client builder 14: THE HELM'S FOUR COMMANDS ARE CARRIED TOO, AND "THE ISLAND'S ORDER" IS THE CANONICAL ORDER

The text above was wrong in item 1 and incomplete in item 2, and the client's harness stream with it (its first multi-pilot
flight, tests/unit/client/docking.test.ts's two pilots, red since 84876910: BOB 2,351 OF 3,199 CONTROL TICKS UNEXPLAINED from
..396, no resync, nothing asked). These two changes replace what they name; the rest stands.

A. ITEM 1: `sas`, `sasMode`, `rcs` and `fineControl` ARE CARRIED as the `input` operation like every other command (not to their
   author). Only the levers and the reference (`controls`, `reference`) stay with the control frames, and `stage` / `legs` with
   their events. THE TRACE (probe `out/scratch/netcode-client/b14/probes/dockProbe.test.ts`, `b14/dock-probe-1.txt`): at ..384 Ann
   gave for ..392 `rcs` #2, `sas` #3, `controlPoint` #4, `armPort` #5, `undock` #6 (one stamp). The server's island applied them at
   ..392 in that order: the pair's SAS on, THEN the undock - both pieces hold SAS on (a division gives the vessel's SAS, RCS and
   fine control to both). The stream carried #4 to #6; the four's state came as Ann's control frame of ..392, which names her helm
   by its slot (the pair) and which a replica can only set AFTER the operations of its tick (a frame is the state a tick leaves):
   there the pair was gone, so Bob's replica parted it with SAS off and switched the ferry's on from the next frame. From ..396 on:
   the station's `sas.enabled` false (the server's true), the ferry's SAS target, RCS pulses and pitch not the server's. (Before
   the carrier the undock cost Bob the island again, which hid it.) The levers and the reference are not so: they are latched in
   the helm's SEAT, which goes with its craft at a division. The control frames still state the four (they foretell a queued
   one): a replica derives from a frame only what its island differs in (src/client/net/wire.ts `inputsOfControlState`), so where
   its log holds the command the frame derives nothing; before the command arrives the frame is a prediction, replayed away.
   GREEN WITH THE CHANGE (`b14/dock-probe-3-*.txt`), BOTH STREAMS: Ann 0 of 3,205, Bob 0 of 3,199, enters `{ entered: 1 }` each.
B. ITEM 2: "IN THE ISLAND'S ORDER" IS THE CANONICAL ORDER (tick, account id, sequence: `Island.applyInput`, `inputOrder` of
   src/sim/island/island.ts), NOT THE ORDER THE HOST WAS GIVEN THEM. The inputs queued for a tick that an advance applies at its
   head are carried in that order; A CALL MADE WHERE INPUTS ARE QUEUED FOR THE ISLAND'S TICK applies them TOGETHER WITH THE GIVEN
   ONE in that order (the given one by its own tick), and they are carried together so, each stamped at the island's tick (the
   given one restamped). CASE: tests/unit/client/carrier.test.ts "two rates of one stamp, given against the canonical order"
   (bob's rate 3 given before amy's rate 2 for one tick: the island runs at 3; carried as given, the replica ran at 2 - RED on the
   harness of f4a0b3a5 queued, all three compared ticks differ, `b14/carrier-order-before.log`; green after).
THE CASE THAT PROVES IT for the universe: as above, and a `sas` of one pilot with her `undock` at one stamp (the two pilots'
scene), and two inputs of two accounts queued for one tick in the reverse of the canonical order.

## AMENDED 2026-12-08 by netcode-client builder 14 (2): THE CLOCK'S WORD AND THE `rate` INPUT, BY THE LEAD'S RULING

THE RULING: one fact, one authority; an announcement of it is no second path only if the two can never disagree. The island's
rate is its `rate` input (carried); the pilot's clock message (`tick0`, `rate`) announces it. THE CLIENT NOW HOLDS THEM TOGETHER
(src/client/net/replica.ts `checkRateWords`, `ReplicaStats.rateWords`; cases tests/unit/client/carrier.test.ts "the clock's word of
a rate against the carried rate input of its tick" - agreed / contradicted / no input): once the stream has come one control tick
past a word's `tick0` (at or below the physics warp), the last rate input carried for that tick must be the word's rate; none or
another is counted and THE ISLAND IS ASKED FOR with the reason.

C. FOUND BY IT (tests/unit/client/warp.test.ts, "the replica follows its clock through a slow-down and back"; probe
   `out/scratch/netcode-client/b14/probes/wordsProbe.test.ts`, `b14/words-probe.txt`): THE BACK-TO-1x OF AN ISLAND'S OWN CLOCK NAMES A
   TICK THE ISLAND HAS PASSED. The own clock `c3` re-anchored at tick0 ..984, rate 1 (the session's word); the host gave island i2
   the rate input stamped ..984 when the island stood at ..986: it was applied LATE, at ..986, and the stream carried it there (as
   applied). The word and the island disagree by 2 ticks (the island ran at 0.5 over ..984 to ..986 where the clock says 1). The
   client asks for the island there (one resync; the case states it). ASKED: the plan of a clock whose island stands past the
   plan's tick re-anchors at the tick the island applies the rate at (`planClock`'s `now` and `stamp(island, max(island.tick,
   now))` must be one tick: src/universe/clockPlan.ts:573 against clock.ts `reanchor`), so that every word names the tick and the
   rate of the input it announces.
D. CARRIED WHEN THE ISLAND TAKES IT (this replaces item 2's "as the island applies it" FOR A QUEUED INPUT): an input the island
   takes INTO ITS QUEUE, stamped ahead, is carried WHEN IT IS QUEUED, with its stamp (its operation in the log at the queueing),
   so that it reaches every replica before its tick whenever its lead is longer than the trip; the replica gives it to its own
   island's queue, which applies it at its tick in the canonical order as the server's does (item B). An input applied in the
   call stays as item 2 says. THE LEAD A RATE CHANGE HAS TODAY (src/universe, read): NONE. `planClock` re-anchors the clock at the
   plan's tick (`reanchor(clock, u.up, now, rate, ...)`: tick0 = now) and gives every island of the clock its rate input stamped
   at that same tick, or at the island's own if it stands later (clockPlan.ts:571-573) - the change takes effect at the tick it is
   decided at. So it does NOT cover the one-way trip at 300 ms (150 ms, 18 ticks at 120 a second): every replica, which predicts a
   margin AHEAD of the server, hears both the word and the input after their tick and replays from it (cause 'rate' / 'op'). With
   no lead, carrying the queued input at once still makes the input and the word leave in the same pass, and the word stops being
   ahead of it - which is all the replica needed the word for (builder 13: without it the ring held 426 states, bound 184, because
   the word came a one-way trip and more before the carried input). For a replica to need no prediction at all the change must be
   stamped ahead by more than the trip: a lead of the clock's own (not asked here: the clock's).
WHEN THE HOST CARRIES A QUEUED INPUT WHEN IT IS QUEUED AND EVERY WORD NAMES ITS INPUT'S TICK (C and D), `clockRate` GOES: the
replica takes the island's rate from the carried input alone, and the clock's word only above the physics warp, where no island
input is carried.
