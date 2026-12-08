Status: open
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
