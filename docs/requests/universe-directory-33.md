Status: resolved (universe-directory F16, 2026-12-08), commit "universe-directory: (F16) A PROMPT WAITS FOR THE BATCH THAT HELD ITS DECISION ...". PART 3 HAS PART 1's SHAPE: an effect that changes a session's own clock (`clock` of its clock, `seat`), the live clock (`clock` of the live clock) or its prompts (`prompt`) WORDS THE MESSAGE THERE, of the directory's records at that point of the host's sequence, and keeps it with `Universe.writeSeq` as it is then (the batch that holds everything the message states); a later one of the same batch replaces it. A take tells, OF EACH KIND, THE NEWEST WHOSE BATCH IS DURABLE (`durableSeq >= batch`) and drops the older; what was worded after it waits for its own batch. A new feed words both clocks at its making, held for `writeSeq` then. SO: a prompt waits for the batch of the decision that raised it (with the store one batch behind at every take, as the server's rig is while anything flies: told at the second pass after it was asked); a clock message waits for the batch of the decision that changed the clock (a seat, a rate, a plan); neither waits for batches after its own. THE LAW STAYS, AND IS A CASE (tests/universe/prompt-batch.test.ts; switch `documents.part3`, which puts back the wait for the directory as it stands): Ann flies, a batch every pass; Bob asks to link; the store durable to the batch before the prompt's for twenty passes: not told; durable to the prompt's batch with twenty after it not durable: told at the next take, once; then Ann, flying, asks Bob, who sits, the store one batch behind at every take: Bob is told at the second pass. On the commit before it the prompt is never told (the case's line 71: 0 against 1). The case is the server scratch case's shape (b15/promptHeld.test.ts) on the universe's own rig (`hostRig`, `HostMessages`, `MemoryStorage.lag`/`settle`), in tests/universe: tests/unit/server is not this package's path.
From: server-persistence (builder 15, 2026-12-08)
Owner path: src/universe/messages.ts (`DirectoryDocuments.take`, its part 3: the clocks and the prompts; `provisionalNow`)
Blocking: no for this package's rows; yes for "a pilot is shown another pilot's link, meet or warp request while anything of her shard flies"

## Problem
`DirectoryDocuments.take` tells part 3 (the own and live clock's messages, the prompts) only when
`provisionalNow(u)` is false, that is when the store's `durableSeq` has reached the directory's CURRENT
`writeSeq`. A shard's pass hands its own batch to the store BEFORE it tells its sessions (write, then tell: the
stream's take flushes), and the store says that batch durable after the pass's batches have left. An island in
flight writes a batch every pass (its report). So WHILE ANY ISLAND OF THE SHARD FLIES, EVERY SESSION'S TAKE IS
PROVISIONAL AND NO SESSION IS TOLD A PROMPT, whatever the prompt's own decision was and however long ago its batch
became durable. Part 1 does not have the fault: each decided message carries the number of the batch that held it
(`decided`, `queue[i].batch`) and waits for that batch alone.

## Evidence
The server's unit rig (tests/unit/server/rig.ts: every batch is durable when the pass that made it has said it),
two pilots on two pads of ka-lae; the first lifts off and flies; the first then asks to link with the second
(`time` `{ kind: 'link', accountId }`, answered ok). Scratch case
`out/scratch/server-persistence/b15/promptHeld.test.ts`, through the gate, logs `b15/promptHeld-head.log` (on
f2c3ee13, the server's order of one call a session) and `b15/promptHeld-ov2.log` (with the server's one call a
pass for all sessions): THE PROMPT IS NEVER TOLD TO THE SECOND PILOT in 210 passes (7 s) while the first's island
flies - 90 passes under thrust, 60 with the throttle closed, 60 with no sample; every take of those passes,
both sessions', finds `durableSeq` one or two behind `writeSeq` (184 of 184 takes under thrust, 120 of 120 with
the throttle closed, 122 of 122 with no sample). The same request made while both are on their pads is told by the third pass after it
(tests/unit/server/tellAll.test.ts, its first part). On a stack the store's word comes later still (a
transaction), so the same holds there; not flown on a stack.

(The server's frames hide it for the clocks: `DirectoryCore.tellOne` sends each session its two clock messages
whenever their text differs from what it was last sent, outside the take. A prompt has no such path.)

## Requested change
Part 3 waits for the batch that held the decision which raised it, not for the directory as it stands: when an
effect sets `ownClock`, `liveClock` or `prompts` of a feed, the feed keeps `writeSeq` as it was then (the largest
of those not told yet), and `take` tells part 3 when `durableSeq` has reached it. What must NOT change: a clock
or a prompt is never told before the batch that decided it is durable (15.1; review 1, finding 3); part 1 as it
is; the messages a take returns when nothing flies (tests/universe/messages.test.ts and the server's flight log,
`tests/unit/server/flightLog.ts`, whose words are compared to the byte across the server's two shapes).
