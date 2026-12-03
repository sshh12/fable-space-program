Status: IN PART (universe-directory F14, 2026-12-03). ITEM 3 IS BUILT, commit 95a4279f: `DirectoryDocuments.restarted()` and `TakeJoin.restarted(durableSeq)` keep what they hold for the sessions and place it before everything the new host's stream says (`durableSeq`: the `seq` of the store state the islands were restored from; what a session was told of a later batch and does not happen again is told as rolled back, once); in one isolate `HostMessages.rehost(host | stream, durableSeq?)`; `DirectoryDocuments.hostGone(gone)` tells the pilots of the held islands their clock while no host is there. ITEM 2, THE BATCH BEHIND A FLYING SESSION'S PASS, IS CURED AT d5c6ee43 (the server's two added sections below were right: 98017598 cured three marks and not the `chain` row, its case made its hundred messages with no pass between them): a document that asks the coast of a row an island flies (`clockMessageOf`, `censusEntryOf`, the relevant set's `coastAt`, all inside `UniverseCore.reading`) reads the kept chain where it reaches and else extends a copy that is never kept or written; a decision keeps and writes what it computed, as before; `tests/universe/clock-message-read.test.ts`: 100 passes of two sessions under thrust, each the other's target: batches behind the documents 0 (134 before), rows of `chain` 0 (266), every document the same. The server's batches a pass and its "one call of the door a pass" are its builder's to measure on it. BEFORE THAT, commit 98017598: making the clock's message marks nothing (`behind.rejoinOffer` and `clockPlan.maxRateOf` took the pilot and the clock through the accessors that mark a record for the next batch, and `clockPlan.mayLeave` took the island through `islandRec`, which marks `look/<island>`, a table written at every touch without a comparison; they read the tables now; `tests/universe/clock-message-read.test.ts`: a hundred messages leave nothing waiting and a flush writes no batch). The server's batch count on its flight log is its builder's to fly again. ITEM 1 ((a), (b), (c)): not begun. docs/handoff/universe-directory.md, section 0.00000000000000000.
From: server-persistence (builder 12, 2026-12-03; the real worker in the game process: the universe on the main thread, its islands in a worker, `server/shard/split.ts`)
Owner path: src/universe (`mirror.ts`: `MirrorPort`; `messages.ts`: `clockMessageOf`, `DirectoryDocuments`, `TakeJoin`)
Blocking: NO for the rows flown so far (the slice and the five-pilot suite are green with the islands in a worker); items 1 and 2 are what the main thread's share per client is made of, item 3 stands between a replaced worker and "nothing a session was told is dropped"

THE STREAM RUNS IN A WORKER (37f72bfb, 45f12e1b): one input log is the same 1,546 words to the byte in one isolate
and on two threads (tests/unit/server/split.test.ts), and on the stack the restart slice and the five-pilot suite
are green with `ISLAND_WORKERS=1`. What that showed of the universe's side, measured where the directory's
thread answers (out/scratch/server-persistence/b12/seamProfile.test.ts: four pilots under thrust, a lever sample
a pass each; and tests/net/server/five.test.ts on the stack, 21:05Z, server processes of 99d9f00d):

## 1. THE EXCHANGES A PILOT COSTS THE DIRECTORY'S THREAD: 6.8 A PASS, AND THREE OF THEM COULD BE ONE OR NONE

Per pilot under thrust and pass (the control rate): one `holder.report` (47 us on the directory's thread), ONE
`flush` A SESSION (34 us; `IslandStream.take` flushes through the port for every session of a pass, and after the
first of them the host has nothing to hand over and the directory nothing unwritten: the exchange is made all
the same), one `rangeSafety` while the craft is in the range's reach (18 us), and THREE FOR ONE LEVER SAMPLE:
`noteInput` (6 us), `holder.acceptInput` (5 us), `write` (2.5 us: the input's journal row, written alone); the
`plan` and a `sync` are one a pass for all. On the stack, five pilots under thrust: 24.7 ms a second inside
`DirectoryEndpoint.handle` and about as much again in the copies and posts of some 1,400 exchanges a second;
THE MAIN THREAD AT 11.3 % WHERE IT IS 3.8 % WITH THE UNIVERSE IN THE ISLANDS' ISOLATE (2.3 % of a core a pilot
under thrust against 0.8 %).

Asked, in the order of what it would save: (a) a `flush` with nothing to carry and nothing unwritten on either
side (the status says both) is answered by the mirror without an exchange; (b) the three calls of one input
travel as ONE exchange (the endpoint takes several calls already: 0.000000000000000.A, item 1); (c) the mirror's
scope (its "first optimisation": the records a worker's islands need, not every row).

## 2. MAKING THE OWN CLOCK'S MESSAGE MARKS THE DIRECTORY

`clockMessageOf(u, accountId, 'own')` (its `maxRate` or its `offers`: not traced further) leaves something for
the next batch. A gateway asks it for every session at every pass (to send the clock when its state is another
than the one the session holds: `DirectoryCore.tell`, as `ShardCore.tell` did), so a session that does nothing
makes a batch a pass. Shown on the flight log: with the message made only when the clock's STATE differs
(`clockState` alone compared), every session's messages are the same and the store's batches fall from 563 to
368. That change was taken back (what is written is not the server's to change by the way), and the message is
the larger half of what a session's pass costs the directory's thread (113 us with it, 70 us without).

Asked: a read of a document does not write; or the server is told that it may compare `clockState` alone.

## 3. A HOST THAT IS REPLACED: THE DOCUMENTS' QUEUE AND THE JOIN ARE IN THE DEAD HOST'S SEQUENCE

`DirectoryDocuments` keeps what the directory decided for a session with its place in the sequence of the host
that told it, and `TakeJoin` what the island said after a decision that waits. A host that replaces another
(the worker killed under the gateway: request -25 item (3); a migration to a new host, `ShardCore.migrate`
today) has a stream whose sequence and pass counts begin again, so the kept entries cannot be merged with it:
the server makes both objects anew (`DirectoryDoor.streamRenewed`), AND WHAT WAS DECIDED FOR A SESSION AND NOT
YET TOLD (a seat result, a notice, a launch-queue place waiting for its batch) IS DROPPED WITH THEM. One isolate
did the same at a migration (a new `HostMessages`).

Asked, with the rule for a host that is gone: a call by which the documents and the join keep what they hold
for the sessions and place it before everything the new host's stream says.

## ADDED BY BUILDER 13 (2026-12-03 22:40Z; counts of the unit rig pinned to 221e81c6, scratch `out/scratch/server-persistence/b13/`)

- ITEM 2, WHAT THE EXTRA BATCH HOLDS (`b13/batches.test.ts`, two pilots under thrust, one isolate): every batch of a
  pass after the first holds ONE row, `{ kind: 'row', table: 'chain', key: <the vessel>, row: { headTick, bodyId,
  r, v, asked: [<tick>] } }`; the flight log's 563 batches hold 409 `chain` rows, and 20 when the own clock's
  message is made only when it is sent (a cure written on the server's side, measured, and taken out again by
  the lead's word: the cure is the universe's). On pads the mark turns out unchanged at the next flush and
  makes no batch (0.05 batches a pass for five seated sessions).
- ITEM 2 HOLDS BACK ONE CALL OF THE DOOR A PASS: a server that makes every session's island part first and then
  tells all sessions in one call has no flush between two sessions' passes, so the mark of the first session's
  clock message stands when the second's `DirectoryDocuments.take` asks `provisionalNow`, and that session's
  clocks and prompts (part 3) are held, every pass, for as long as an earlier session is seated (traced:
  `b13/clocktrace-*.log`; in today's order the flush of the next session's `IslandStream.take` writes the mark
  or finds it unchanged and clears it). Built, kept aside (`b13/tellAll/`), in when a document read marks nothing.
- ITEM 1, PER PASS, FIVE SESSIONS (exchanges of the mirror): on their pads 8.10, of which `flush` 6.05 (one a
  session and one for the pass's `Told`), `plan` 1.02, `sync` 0.98; one under thrust 12.99; five under thrust
  32.61: `flush` 6.11, `holder.report` 5.00, `rangeSafety` 3.92, a lever sample 15.19 (`noteInput` 5.01,
  `holder.acceptInput` 5.01, `write` 5.17), `plan` 1.00, `sync` 0.99. (a) as the mirror could answer it: a
  `flush` whose `heartbeat` is not set and whose host has nothing to hand over (`rows` empty), while the last
  status said `unwritten: false` and the news cell stands where that status read it, changes nothing in the
  directory and answers `status.batchSeq` (it is what `MirrorPort.writeSeq` already concludes from the same two).
  Not answered in the server's transport: that would restate the status's rules outside the universe.

## ADDED BY BUILDER 13 AFTER 98017598 (2026-12-03 23:28Z)

ITEM 2 IS NOT GONE FROM THE STORE'S SIDE: on the server's f2f036f3 (it holds 98017598 and 39fdadd1) the unit rig
counts 4.30 batches a pass for five sessions under thrust and 1.69 for one, as before the cure, and the flight
log of tests/unit/server/flightLog.ts is 563 batches with 409 `chain` rows, as before it
(`out/scratch/server-persistence/b13/counts-final.json`, `record-final.json` against
`record-before-4565507d.json`: the same counts of every kind of write). The batch behind a flying session's
pass is the `chain` row named above (`{ table: 'chain', key: <the vessel>, row: { ..., asked: [<tick>] } }`),
written when the own clock's message reads the vessel's coast; the marks of the three accessors are not what
made it. While it is written, one call of the door a pass for all sessions stays out on the server's side.

## Workaround in place

1 and 2: none (measured, said in the hand-off, the one-isolate shape stays the default). 3: both objects are
made anew, as before the cut.
