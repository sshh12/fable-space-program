# What a kill costs a player in flight: the persistence promise as measured (server-persistence, 2026-12-08)

HOST STACK NUMBERS (Windows development host, Node 24, embedded PostgreSQL 18, combined shape; other agents' jobs ran
beside every run). Never a pinned-image or deployed number. ARCHITECTURE 15.4 / 16 state the row: "at most 250 ms of
flight lost per island".

**AT A KILL A PLAYER LOSES AT MOST A QUARTER OF A SECOND OF FLIGHT IN 99 OF 100 BATCHES; THE LARGEST SEEN ON THE
DEVELOPMENT HOST IS 263 ms.**

What that sentence rests on:

- What a kill rolls back of a flight is the age of the oldest batch not yet durable when the process dies, plus the
  control tick its own pass stepped (33.3 ms). The writer begins its turn when that batch is 250 ms old less its reserve
  (a control tick, the largest commit of the last 128, the 99th percentile of its own timer's lateness on the host;
  server/db/reserve.ts).
- THE 99 IN 100 (`tests/net/server/tail.test.ts`, asserted: a batch's age when durable against 250 ms less a control
  tick, 216.67 ms, read from at least 1,000 ages of one run): 207.0 ms (worker shape, 1,296 ages, served d779bd7e),
  208.4 ms (one isolate, 1,300 ages, 452738b6), 207.4 ms (one isolate, 1,307 ages, 86a1a9e3). With the control tick,
  240 to 242 ms.
- THE LARGEST (reported, not asserted - a commit can always be slower than every one before it, and a timer later
  than any before it): with the control tick 254.9 ms (worker shape, d779bd7e: one commit of 23.6 ms where the
  window's p99 was 6.4), **262.5 ms** (one isolate, 452738b6: the writer's turn fired about 19 ms late on this host's
  timers, then a commit of 15.2 ms), 254.4 ms (one isolate, 86a1a9e3: waited 214.2 = a reserve of 50 ms and the turn
  14.1 ms late, commit 6.9 ms). 262.5 is the 263 of the sentence.
- THE KILL ROW ITSELF (`tests/net/server/kill.test.ts`, each kill's loss asserted against 250 ms): seeds 0 to 59 on
  HEAD of 2026-12-08 (4a9e22a9, 86b3b51e, dfb1823b): 60 of 60 green, re-run at most 200 ms; the five reservation
  points 49, 106, 124, 148, 175 (ebcc4c4b): 33 to 200 ms.

Sources: docs/handoff/server-persistence.md (builder 18's item 3, builder 19's item 4), the runs' records under
`out/scratch/server-persistence/b18/` and `b19/` (git-ignored).
