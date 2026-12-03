Status: resolved (commit 592ce088 for the server; netcode-client's 86d2b000 for the client's harness)
From: contact-docking (builder 7, 2026-12-03)
Owner path: server/shard/core.ts (the `replicaLost` message of a gateway: line 786 of commit 4a4a87fb), and the same call of the client's harness (tests/net/client/harness/server.ts, `replicaLost(island, vesselId)`: netcode-client's)
Blocking: yes for "no state form is given after an outcome of its member that was not" (tests/unit/net/wreckStream.test.ts, the law of the form) on a link that lets a member go

## Problem
`Island.replicaLost(vesselId)` is called in TWO situations that are not one:
 (A) a session's budget LET AN OUTCOME GO (server/shard/core.ts, the gateway's `replicaLost` message): the replica
     is BEHIND - it missed a word;
 (B) a session was SENT THE ISLAND WHOLE (server/shard/core.ts:937, for every member of an `islandEnter`): the
     replica is AHEAD of every difference - it holds each member as the island's bytes have it.
The entry voids the member's twin (what a replica holds of a member the island follows through a contact), so the
next outcome is whole: right for both WHEN THERE IS A TWIN. WHEN THERE IS NONE - a member the island no longer
follows: a piece of debris is put right once, a second after it leaves its contact, and its twin is let go; a
member held on the body is told nothing for a contact - the two situations need opposite answers: in (B) the
replica holds the member to the bit and nothing is due; in (A) the replica missed the member's LAST word, nothing
would ever put it right, and at the member's next touch the island takes it for one a replica holds to the bit
and tells STATE FORMS against a state the replica never had.

## Evidence
`tests/unit/net/wreckStream.test.ts:514` on commit 4565507d (through at-head): "meridian-lunar~fairing: the state
form of tick 112588899836 was given after an outcome of the member that was not" (five such, of `~fairing` and
`~interstage-2`). The hole is older than the debris tolerance (a member that left a contact was always put right
once and let go); the tolerance made it common.

contact-docking's commit 4a4a87fb cured it INSIDE `replicaLost` - and so made (B) write A WHOLE OUTCOME OF EVERY
MEMBER WITHOUT A TWIN after every `islandEnter` (seed 1116 of the client's harness on that commit: one whole
outcome of 7.7 kB of the pilot's craft in the run's first second; an island of sixty members would be sent
whole twice). The commit after it takes that back: `replicaLost` is what it was, and the cure is its own entry.

## Requested change
`Island.outcomeLost(vesselId: string): void` (src/sim/island/api.ts, since contact-docking's commit after
4a4a87fb): as `replicaLost`, and a member without a twin (or held on the body) is DUE A WHOLE OUTCOME AT ONCE
(`Island.outcomePending` true until the next control tick writes it).
- (A), the gateway's message that a session's budget let a state form go: call `h.island.outcomeLost(m.vesselId)`
  where `h.island.replicaLost(m.vesselId)` stands (core.ts:786); the same in the client's harness
  (tests/net/client/harness/server.ts:404).
- (B), `islandEnter`: `replicaLost` for every member, as it stands. Nothing changes.

What it brings: on a link that lets members go, the piece whose last word was dropped gets one whole outcome at
the next control tick (it can travel at any rate: latest wins). Proven at the island's level:
`tests/unit/docking/grindingPair.test.ts` (the piece that parted: `replicaLost` of every member writes nothing,
`outcomeLost` one whole outcome, the replica at the server's hash), `tests/unit/docking/pile.test.ts` (24 seeded
wrecks, a sender that says a random member's outcome lost at 35 % of the ticks: 344 calls on a member followed
through a contact, 207 on one the island does not follow, each told whole by the next control tick, never a
state form).

ALSO, of the same file's case "A WRECK ON A LINK THAT CANNOT CARRY IT": on 4a4a87fb it fails at line 506,
`stateOutcomesLost > 0` - ITS OWN PRECONDITION. With the velocity tolerance of debris at 1 m/s (the lead's
decision) the falling stack's wreck is 3 whole and 72 state-form outcomes of 14 members and the link with no
burst and no reserve CARRIES IT (the replica was given all 75, the latest 225 ms after the island's report):
nothing is let go, so nothing can follow a gap. The case needs a wreck the link cannot carry again (a smaller
budget, or the tolerances stated small in its rules) to say anything of the law.

## Resolution
(server-persistence builder 14, 2026-12-03.) (A) THE SERVER'S DROPPED-FORM PATH CALLS `Island.outcomeLost`
(server/shard/core.ts, the gateway's `replicaLost` message; commit 592ce088); (B) `islandEnter` keeps
`replicaLost` for every member. The message's name on the link is what it was. The client's harness says the
same since netcode-client's 86d2b000.
THE CASE AT THE SHARD, tests/unit/server/outcomeLost.test.ts (new; the unit rig in one isolate, the compact
outcome on; the scenario's stack falls back on its pad; one member at a time said lost by the gateway's message
when nothing is due of it and it is in no contact): 10 members said lost, 4 DUE AT ONCE by the island's word,
each told WHOLE as the next thing the session is sent of it: the fairing, the escape tower and a booster that
the island no longer followed, AND A MEMBER HELD ON THE BODY, `meridian-lunar~clamp-1` (a launch clamp that
stands on the pad): the case this request's author had no scene for. No member said lost is told a state form
before a whole outcome. RED WITH THE OLD CALL (the same file on an export of cc8f3a51): "meridian-lunar~fairing:
the first outcome after it was said lost is a state form (+45 ticks)".
THE CASE "A WRECK ON A LINK THAT CANNOT CARRY IT" (tests/unit/net/wreckStream.test.ts) IS STILL RED AT HEAD AT
:506, its own precondition: its restatement (the link at half the rules' rate, 3 kB a second: 41 state forms of
12 members let go, the law whole, 6 of 6 in the file) is written and kept as a diff
(out/scratch/server-persistence/b14/wreckStream-restated.diff); the permission system refused its commit to the
builder, and it waits for the user (docs/handoff/server-persistence.md, the top).
