Status: open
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
  to its due tick in the same pass. At the control-rate passes (4 ticks) such an island makes at least one step a
  pass; the review's 200 craft and 400 pieces at the host (tests/universe/step-bound.test.ts) make 17 steps in 30
  passes (14 % of real time; 103 ticks behind after 120).
- A STEP IS NEVER CUT: one step of the review's 200 launched craft costs about 34 ms on the development core
  (about 85 ms derated 2.5x): the pass that holds it is late on the wall clock by that much for every island of
  the worker, however few steps it is given. That is the island's own cost (contact-docking), not the host's.
- An island of more than 69 members that must integrate every tick (a vessel step each) is behind for as long as
  it must: the rules' vessel budget (64) sits under the bound.
- Your server's own measures (a pass's ms, `slow`) are the place to see it; the cloud run's `wreckStream` scenes
  (the server's piles) will now fall behind where they cost more.

## Proof asked

A case of yours that the shard's host is made `shared` (for example: the default rules, a pile entered by value
beside a pilot elsewhere, the pile's island behind and told, the other at its due tick); and the golden flight is
not yours to fly for it (`LocalSession` never passes `shared`).
