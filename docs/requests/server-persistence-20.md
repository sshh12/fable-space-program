Status: RESOLVED by server-persistence builder 18, 464df77e (the class) and c9a3a855 (the line) - dated section at the end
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

## Resolution (server-persistence builder 18, 2026-12-08)

1. THE CLASS (464df77e, src/net/session/budget.ts "CARRIED INPUTS", `OfferInfo.carried` set by `ServerSession.offer` for
   every `islandOp` whose body is `input`): an operation that is no outcome of the operations' lane - paid by the bucket,
   the structure reserve, then the structural loan, so it leaves in the flush of its offer; never replaced (a record of
   that lane has no key); and NEVER HELD FOR THE LOAN'S CAP: when nothing else pays the lane's head, the first carried
   input that waits leaves with what must precede it (the operations before it in their order, the outcomes of the
   members those name; the control records offered before it) whatever the loan stands at - `Budget.forceCarried`, the
   rule the own craft's structural operation had (`forceOwn`); counted in `stats.carriedForced` / `carriedForcedBytes`.
   (What a `stepped` record had was the ordinary lane: under the cap it waits like a `remove`; the carried input does not.)
   CASE tests/unit/net/outcomeOrder.test.ts "A CARRIED INPUT IS A CONTROL RECORD THAT IS NEVER HELD FOR THE CAP": forty
   state forms beyond the loan's cap and ten more a control tick; a seat, a protect, another pilot's lights and a rate,
   in the island's own encodings (37 to 59 B), each leave in the flush of their offer, once, in order; a `destroy` of
   another member offered next WAITS a pump for the cap (the twin in the same scene) and leaves ahead of the next input.
2. THE LINE (c9a3a855): `carryInputs: true` in server/shard/core.ts `streamOf` (the one `IslandStream` of every shape).
   CASE tests/unit/server/carriedInputs.test.ts, the request's scene with a timer for its protect (a `protect` is the
   host's for a debris PIECE a pilot targets or sits in; the operator's seeding step puts no piece into an island): Ann
   and Bob attached to two parked capsules 12 m apart, one island; Ann is sent Bob's seat off and on, two reservations,
   his SAS, four timers (his socket lost and back) and his lights as 10 `input` operations (40 to 46 B), each once, at
   the input's tick; Bob not his own commands; ONE `islandEnter` in the window - the re-admission of Bob's ship after its
   `remove` (the host's `add` call: `UNCARRIED`) - none from his seat taken again to the end. Both rig shapes. THE TWIN
   (the case on the commit before the line): 8 `islandEnter` to Ann, no `input` operation.
   WHAT THE PRODUCT'S SOCKETS SEE (the stack, five pilots under thrust, served c9a3a855): the hand-off, builder 18's item 1.
