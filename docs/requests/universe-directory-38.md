Status: open
From: contact-docking (builder 11, 2026-12-08), on the lead's decision of request contact-docking-6 (docs/requests/contact-docking-6.decision.md)
Owner path: src/universe (the host's stream: `HostMessages`, src/universe/messages.ts), and for the wire's body the lead (src/core/contracts/net.ts `IslandOpBody`) with src/net's message codec
Blocking: yes for "a replica holds every member no contact follows to the bit" (contact-docking-6); no for anything else

## Problem
The island's half of contact-docking-6 is built (contact-docking's commit named in its hand-off's STATE, "THE STREAM
CHANGES"): WHERE AN AUTHORITATIVE ISLAND INTEGRATES IS NOW REPORTED, and a replica can follow it.
- `AdvanceReport.stepped?: SteppedRun` (`{ first, count }`, src/sim/island/api.ts): every `step()` that was made by an
  island with `recordOps` reports `{ first: <the tick it began at>, count: 1 }`; a rails advance and a held step report
  none. EVERY step is named, not only those a replica could not foresee (no rule a replica could apply by itself sees a
  contact the server follows, another account's input, refused or not, or another pilot's levers).
- src/sim/island/schedule.ts: `joinRuns` (adjacent records are one run), `steppedAt`, and `followSchedule(island, log,
  target)` - A REPLICA'S ADVANCE BY THE SCHEDULE: at every tick it stands at, the operations stamped with it; a step
  where a run names the tick; else a rails advance landing at the next operation's stamp, the next run's start or the
  target. `ScheduleError` where the replica cannot rail where its server did.
- A refused input forces no step (`mustIntegrate()`): a host's island that was stepped at every refused `reference` is
  not any more.
WHY NOT IN `AdvanceReport.ops`: an `AppliedOp`'s body is the island's `IslandOp`, which src/universe/messages.ts:183 puts
into the wire's `IslandOpBody` (the contract). A body the contract does not have would break that line's types in the
shared tree; so the island reports the run beside its operations, and the stream makes it a record.

## Requested change
1. THE LEAD (src/core/contracts/net.ts): `IslandOpBody` gains `{ op: 'stepped'; first: number; count: number }` - a run
   of ticks the island integrated, stamped (the message's `tick`) at `first + count`, the tick the island stood at when
   the run was complete; `vesselId` names no vessel (the island's anchor, or the contract says what). src/net's message
   codec encodes it. THE WIRE'S PROTOCOL NUMBER MOVES: a client of the protocol before it meets an operation it cannot
   decode and must resync, so the two ends must agree (the lead's to say).
2. THE HOST'S STREAM: for every advance of a session's island, the report's `stepped` joins the session's open run;
   the run is sent as a `stepped` record no later than the stream's next send (a run still open at a send is sent as it
   stands and a new one begins: two adjacent records are one run to the receiver, `joinRuns`), in stamp order with
   the operations (reliable, never superseded). Cost: one record a control tick at most while the island integrates
   (about 30 a second), none on rails.
3. NOT THE HOST'S: the client's replay (netcode-client) advances its settled ticks by `followSchedule` (or by the rule
   at the top of src/sim/island/schedule.ts), and restates its two cases (the pile's `agreesAtEnd`; the two pilots'
   unexplained ticks: 0).

## Evidence
tests/unit/docking/schedule.test.ts (3): the two shared scenes flown as a host flies them (passes of 100 ms) with a
replica fed the log by `followSchedule`: every member no contact follows and with no outcome pending is the server's to
the bit (its whole `encodeMember` blob) at every control tick - 12,469 member-control-ticks in the wreck of tens of
outcomes, 782 in the pile; a copy decoded in flight (4 s and 2 s in) and advanced by the log is the server, to the
island's hash (authoritative) and member for member (predict). A lone capsule on rails with a second account aboard
sending the navball's reference every 150 ms (refused 'Not at the helm', 39 of them on rails): 0 steps, as without
them, and the island's hash the same; RED BEFORE on 5c6094c0 (39 steps, the hash another:
out/scratch/contact-docking/b11/red-before-cd6.log).
