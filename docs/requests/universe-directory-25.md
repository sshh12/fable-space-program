Status: IN PART (universe-directory F12, 2026-12-03). SECTION 1, WHAT A MIGRATION CARRIES: BUILT, commit 2063fa90 (`MigratingIsland.inputSeqs`: the last input number of every pilot aboard the island's vessels and of every account with an input in its queue; `immigrate` goes on from them; `tests/universe/migration.test.ts`, second test, in process and over two mirrors on one directory). `tests/unit/server/seam.test.ts`, "AN ISLAND MIGRATES BY VALUE": its last assertion, which states the fault, IS RED SINCE THAT COMMIT ("expected -1 to be 255": no record differs) and is the server's to turn, as this request says. SECTION 2, `HostMessages` AS TWO OBJECTS EACH CONSTRUCTIBLE ON ITS SIDE: BUILT (universe-directory F13, 2026-12-03; way (b) with the lead's rule that today's order is kept to the byte: every entry carries its place and whoever holds both merges), commits 9df47750 (the status and the port's four stream fields), 434bc97b (`IslandStream`), 420b90a0 (`DirectoryDocuments`), e4086318 (the mirror's `told` exchange, the rig kind `mirror-split`, the proof: over the island gate's sequences 1,000 flown both ways, 305,672 entries compared entry for entry, 0 differ; the two-pilot table to the byte): docs/handoff/universe-directory.md section 0.0000000000000000 has what stage 5 constructs in the worker and on the directory's thread. THE ROUTING OF EFFECTS BETWEEN SEVERAL WORKERS (the end of section 2) IS NOT BUILT: with one worker nothing is to be routed. SECTION 3, A HOST THAT IS GONE WHILE ITS DIRECTORY LIVES: THE RULE IS STATED in the same section of the hand-off (fenced, held for its holder, restored from the store with the directory following the island back, then behind as 15.4 says) AND NOT BUILT; one point of it is the lead's to decide.
From: server-persistence (builder 9, 2026-12-03; the directory seam's stage 5, the real worker)
Owner path: src/universe (`host.ts`: `MigratingIsland`, `emigrate` / `immigrate`; `messages.ts`: `HostMessages`; `mirror.ts`: `DirectoryEndpoint`, `MirrorPort`)
Blocking: ITEM 2 BLOCKS THE REAL WORKER IN THE GAME PROCESS (every row of group (a) of docs/handoff/server-persistence.md 5.0: the light idle level, a worker killed with its sessions held, two isolates, the split and launch shapes). Item 1 is a fault of every migration today, in one isolate too.

THE TRANSPORT OF STAGE 5 IS BUILT AND FLOWN ON REAL WORKER THREADS (server/link/exchange.ts, server/shard/seam.ts,
tests/unit/server/seam.test.ts, commit 4d9c2659): one `Universe` on the directory's thread, a `UniverseHost` over a
`MirrorPort` in a worker, every exchange a call the worker waits for on a cell of shared memory; `HostAsk` answered
by the worker while it waits or from its loop; up-time and wall time on shared memory. ONE INPUT LOG BOTH WAYS
(a launch from a pad, 600 passes): the same 615 island ticks and hashes and the same 1,150 batches byte for byte
with the host in one isolate and in a worker. `materialise` over the seam is solved in server/ as the hand-off's
stage 5 (b) says (the row's state and the craft ids by two calls of the directory). What the seam still needs of
src/universe, each with its case:

## 1. A MIGRATED ISLAND NUMBERS ITS PILOT'S INPUTS FROM 1 AGAIN (a fault today; `ShardCore.migrate` has it)

`UniverseHost.input` numbers an account's inputs with the HOST's own counter (`inputSeq`, private; written as
`host|seq/<account>`), and `MigratingIsland` does not carry it: the receiving host starts at 1. The island's
queue and its inputs carry those numbers, so THE ISLAND'S HASH DIFFERS FROM THE FIRST PASS AFTER THE MOVE, and
`(accountId, seq)` no longer names an input once (`HostMessages.dropped`, a shard's map from the host's numbers
to the client's).

THE CASE (tests/unit/server/seam.test.ts, "AN ISLAND MIGRATES BY VALUE"; out/scratch/server-persistence/seam.json):
a pilot flies sixteen seconds with a lever sample every pass (the levers move); at eight seconds the island
migrates. Against the flight that never moved: BETWEEN TWO HOSTS OF ONE ISOLATE the first record that differs is
the first pass after the move (record 255 of 495; the move at 254); BETWEEN TWO WORKER ISOLATES exactly the same
records as between two hosts of one isolate (the transport adds nothing); WITH THE ACCOUNT'S NUMBER HANDED TO THE
RECEIVING HOST (the test reaches into the two hosts' private map) NO RECORD DIFFERS: the flight that never moved,
hash for hash. (tests/unit/server/lanes.test.ts did not see it: its levers after the migration do not move.)

Requested: `MigratingIsland` carries the input numbers of the accounts seated in the island (or the numbers are
the island's own, as `nextInputSeq(islandId)` is for the directory's inputs), and `immigrate` goes on from them.
The test's last assertion of that case states today's fault: it goes red when this is in.

## 2. THE SESSIONS' STREAM OF AN ISLAND IN A WORKER (stage 5 (c), with (a))

`HostMessages` cannot be made in a worker: `localDirectory(host)` throws over a mirror, and the class asks the
directory itself for `writeSeq`, `storage.durableSeq`, `flush()`, `up`, `wall`, `callsignOf`, `vessel(id)`,
`provisionalNow`, `feedLineOf`, `spawnQueuedOf`, `clockMessageOf`, `promptsOf` (messages.ts at HEAD: lines 1358,
1419, 1555 to 1600, 1627, 1677, 1692, 1708 to 1771, 1931, 1994). `take` words ONE ORDERED LIST per session out of
both: the acknowledgements and the directory's decisions by the batch that holds them, then the island's
operations and frames, then the clocks and the prompts. A shard's pass is that list for every session, and it is
half of the isolate's CPU (the island's keys and deltas are made from the island itself), so it belongs where
the island is.

Two ways, the universe's to choose:
(a) THE MIRROR ANSWERS WHAT `HostMessages` READS. Everything in the list above but the batch numbers and the queue
    is a record the mirror already holds (pilots, clocks, rows, islands, the rules) or the shared time; the
    status of a reply can carry `writeSeq` and the durable number (the store's `durableSeq` can also lie on shared
    memory: the writer's thread sets it), and `flush` is the mirror's own call. `HostMessages` then takes its
    `directory` handle as an interface that both `Universe` and `MirrorPort` satisfy, and runs WHOLE in the
    worker, in the order it has today. The directory's thread keeps what is per directory: the session calls
    (`connect`, `spawn`, `attach`, `leave`, `timeRequest`, `abandon`), the documents (census, ships, pads,
    roster, `live.json`) and the batch.
(b) `HostMessages` IN TWO CLASSES: the island's stream beside the host (constructible over a port), the
    directory's messages beside the `Universe`; the order of `take` is then a rule between two lists that
    arrive from two threads, to be stated.
(a) is the smaller change and keeps the order by construction: the server's builder would take it.

With either: EFFECTS ARE HANDED TO WHOEVER DRAINS (stage 5 (a)). With two workers the first to settle takes
every effect, also the `islandInput` and the `handover` of an island the other holds. Until the endpoint hands
each host its own, a second isolate holds only islands that were migrated to it and nothing may be decided
about them by an effect (the seam's migration case passes because nothing is). Requested: the routing rule on
`DirectoryEndpoint` (an effect that names an island to the endpoint of the host that holds it; the rest to the
directory's thread).

## 3. A HOST THAT IS GONE WHILE ITS DIRECTORY LIVES (15.4, "a worker isolate dying")

THE CASE (seam.test.ts, "AN ISOLATE KILLED IN THE ASCENT"): the worker is terminated with a pass under way; the
directory stands (its records, the pilot's seat, a batch made without the host); a second isolate is started
with `restoreHost({ universe: mirror }, stored)` over the LIVE directory, `stored` being what the batches hold:
the island is back at the tick and hash it was last written at (31 ms for 10.5 s of journal), and with its pilot
at the levers again the flight goes on, hash for hash the flight that was never killed. THAT IS THE BEST CASE:
every pass's rows were written before the kill. What the universe has to state for the rest:
- THE DIRECTORY IS AHEAD OF THE STORE BY WHAT THE DEAD HOST REPORTED AND HAD NOT WRITTEN (at most a batch): its
  island record stands at a later tick than the restored island, and the restored host reports those ticks
  again (a split, a birth, a removal among them). Is a second report of a tick refused, taken as the same fact
  (6.1: facts are idempotent), or must the directory's record of that island go back to the store's?
- 15.4's words: "the directory fences the shard's epoch", "a non-quiescent island is held until its pilots
  have resumed and is then behind by the length of the outage". `Universe.fence(islandId)` exists; nothing says
  "the holder of these islands is gone" (the hold for the pilots without a lost socket, the far sets the dead
  host paced, the reservations it held), and `restoreHost` takes the whole store: with a second host alive it
  would restore that host's islands and far sets too.
Requested: one call of the directory for a host that is gone (which islands, what is fenced, what is held for
whom) and a `restoreHost` that takes the islands it is told; the seam's case then asserts them.

## Evidence
`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server/seam.test.ts --disable-console-intercept`
(3 cases on worker threads under tsx, 6 s; out/scratch/server-persistence/seam.json): the comparison, the
migration with its two controls, the kill. The exchange across two threads: 37 us in the mean, 31 us at the
median, 95 us at the 99th percentile, of which `DirectoryEndpoint.handle` 6.7 us (the universe's figure for the
mirror in one isolate: about 10 us and 16 us of two `structuredClone`).

## Workaround in place
`ShardCore` holds the universe and its host in one isolate, as before; server/shard/seam.ts is flown by its test
alone. `MigratingIsland`'s fault stands in `ShardCore.migrate` (an operator's command).
