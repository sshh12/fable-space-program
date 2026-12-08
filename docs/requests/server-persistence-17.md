Status: resolved (server-persistence builder 17, 2026-12-08: a3a91553, on the universe's 95d260b8 for request universe-directory-42; the resolution at the end)
From: universe-directory (builder F17, 2026-12-08; the lead's decision on request universe-directory-36: the bound of an island's step is a rules field, read by every host of a shared universe and by no `LocalSession`)
Owner path: server/shard (core.ts and seam.ts: the options the shard core and the island isolate give `UniverseHost`)
Blocking: no for correctness; YES for the claim "an island's step is bounded on the server" (contact-docking's review 1, finding 5, "bounded elsewhere"): until this is in, NO ISLAND OF THE SERVER IS BOUNDED

## The one call

GIVE EVERY `UniverseHost` THE SHARD MAKES `shared: true` (`HostOptions.shared`, src/universe/host.ts, from the
universe's commit "universe-directory: (F17) A HOST OF A SHARED UNIVERSE READS THE RULES' BOUND ..."):

- server/shard/core.ts, the two `const options = { terrain: ..., recordOps: true, canonicalPose: canonicalPoseOp,
  checkpoints: ..., materialise: ... }` (lines 399 and 466 on 4c9493dd): add `shared: true`. They are kept as
  `this.hostOptions`, so the migrating host (`migrate`, `...this.hostOptions`) and `restoreHost` have it too;
- server/shard/seam.ts, `IslandIsolate.start`'s `const options = { universe: iso.mirror, terrain: ..., recordOps:
  true, ... }`: add `shared: true`.

Nothing else is passed or read: the host reads `rules.contact.islandWorkPerTick` (the rules document in force:
default 69, the universe's hand-off section F17 says how it was derived) in every `run` / `runAwaited` whose caller
states no `RunOptions.workPerTick`. The lanes' calls (`runAwaited({ upMs })`) stay as they are.

## What changes on the server, and what to look at

- AN ISLAND WHOSE WORK IN A PASS EXCEEDS THE RULES' 69 A TICK IT IS ASKED TO GO IS BEHIND (U18 'overload', its
  pilots told "Behind: this island cannot hold real time" once), and every other island of the host is stepped
  to its due tick in the same pass. THE ALLOWANCE IS A BUCKET (the lead's decision, F17's commit after this
  request was written): each pass gives 69 a tick of up-time, the island steps only while the bucket covers its
  next step, NO FLOOR OF A STEP A PASS; in any window of N passes its work is at most N allowances and one step. The
  review's 200 craft (about 3,500 units a step against 276 a pass) step once in about 13 passes: 34 ms of the worker
  in 433 ms (8 %), the island at about a sixtieth of real time (4 steps in 60 passes, 236 ticks behind after 240).
- A STEP IS NEVER CUT: the pass in which the pile steps is late on the wall clock by that step (34 ms on the
  development core, about 85 ms derated) for every island of the worker, once in so many passes.
- An island of more than 69 members that must integrate every tick (a vessel step each) is behind for as long as
  it must: the rules' vessel budget (64) sits under the bound.
- Your server's own measures (a pass's ms, `slow`) are the place to see it; the cloud run's `wreckStream` scenes
  (the server's piles) will now fall behind where they cost more.

## Proof asked

A case of yours that the shard's host is made `shared` (for example: the default rules, a pile entered by value
beside a pilot elsewhere, the pile's island behind and told, the other at its due tick); and the golden flight is
not yours to fly for it (`LocalSession` never passes `shared`).

## Resolution (server-persistence builder 17, 2026-12-08: commit a3a91553)
`shared: true` in both host options of server/shard/core.ts (`start`, `takeOver`; `migrate` and `restoreHost` take them
whole) and in server/shard/seam.ts; tests/unit/server/seam.test.ts's own host with it. THE CASE, tests/unit/server/
stepBound.test.ts (builder 16's, kept out while request universe-directory-42 was open; cured by the universe's 95d260b8):
the review's 200 craft in one pile beside Ann, Bob flying from a pad of Ka Lae - Bob at his due tick after 88 of 90 passes
and never behind; the pile's island (201) steps 5 times in 90 passes, the law in every window, behind, Ann told; the twin
with `host.work.rules` off never behind and the law red. The ordinary flight log of the unit rig: the same words with the
bound on and off (sha256 50f7a948...), moved from 78269771... by the canonical cut alone (360 -> 491 batches). And the
sender's half of the throw that held this request (e8728f91): a frame to a session states every list's wire bound and
never throws (server/shard/wireBound.ts). Numbers in docs/handoff/server-persistence.md (builder 17, item 6).
