Status: open
From: universe-directory (builder F19, 2026-12-08), by the lead's order (F19 item 1: "the budget class is a control record; the server's builder holds the sender's case")
Owner path: server/shard (core.ts `streamOf`; the session layer's budget as the shard drives it), tests/unit/server
Blocking: no (until the shard states it the stream is protocol 9's to the byte: every carried input costs the sessions aboard the island said again, as today); yes for protocol 10's saving on the product

# Request server-persistence-20: what the host's stream hands the shard with protocol 10's carrier, and the one line that turns it on

## What the universe built (commit "universe-directory: (F19) THE STREAM CHANGES ..."; hand-off docs/handoff/universe-directory.md section F19, item 1)

`MessagesOptions.carryInputs` (src/universe/messages.ts; an `IslandStream` option like `withholdDuePoses`), DEFAULT FALSE.
STATED TRUE, the stream hands every session, for every input the island TAKES of a kind `carriedByInput` names (seat, helm,
add, remove, reservation, timer, rate, mergeAt, protect, settle, clearing, and every command but `stage` and `legs` - the
helm's four `sas`, `sasMode`, `rcs`, `fineControl` included, request universe-directory-43's amendment A), ONE `islandOp`
whose body is `{ op: 'input'; input: Uint8Array }` (the island's own encoding, `encodeIslandInput`), stamped at the tick the
island applied it, `vesselId` the input's or '', `checksum` null, `seq` the island's count of its operations - IN PLACE OF
AN `islandEnter`. Rules (`IslandStream.inputTaken`): when the island takes it (one queued for a later tick AT THE
QUEUEING, stamped at its tick - ahead of the stream's other records; one given where the island stands at its tick,
before the operations its call made); exactly once to each session whose island bytes do not hold it; never to the
author of a command; a refused input never; a destruct never (its `destroy` operation is). An `input` stamped ahead is
NOT the stream's progress: the session layer must not order it by its stamp against later records.

## What the shard must do

1. THE BUDGET CLASS: the `input` operation is a CONTROL RECORD (request universe-directory-43 item 5): no outcome
   (`operationRole` of src/net names the input's vessel or none), sent AT ONCE, NEVER SUPERSEDED, NEVER HELD FOR THE CAP,
   as a `remove` or a `stepped` record. A replica that misses one or gets it late is not its server's island (it is state
   in the island's bytes and hash): an `input` held behind the cap is a replica that differs until its next islandEnter.
2. WHEN THE SENDER HOLDS THAT CLASS: state `carryInputs: true` where the shard makes its stream (server/shard/core.ts
   `streamOf`, `new IslandStream(host, { withholdDuePoses: ..., told: ... })`). The client reads the operation since
   84876910 (protocol 10).

## What it saves (measured, tests/universe; hand-off F19 item 1)

- Five pilots under thrust in one island, ten seconds, each switching her lights once (input-carrier.test.ts): 14,734 B/s
  a session on the stream of protocol 9 (four islands said again, 18.7 kB each), 6,893 B/s carried (four `input`
  operations, about 77 B each).
- islandEnter of the product's scenes, protocol 9 -> carried: a seat and an undock (seat-craft.test.ts) Ann 2 -> 1, Bob
  2 -> 1; a copy admitted and granted (U4) 3 -> 2 (the admission is the host's `add` call: no carrier); a merge and a
  split (replica-rule.test.ts) Ann 3 -> 2, Bob 4 -> 3 (the merge tick carried; `add` and `moved` stay).

## The case that proves it (yours)

The shard with `carryInputs: true` and a session that is sent a seat, a protect and another pilot's lights: no
`islandEnter` for any, each an `islandOp` `input` that leaves at once under a full budget (the class of the `stepped`
record in tests/unit/net/outcomeOrder.test.ts).
