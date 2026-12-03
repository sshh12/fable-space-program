Status: open
From: netcode-client (builder 4, 2026-12-03; found by the observed flight: a burn watched from 5 km)
Owner path: src/universe/messages.ts (`HostMessages.near`), src/universe/host.ts (`memberStateAt`)
Blocking: YES for the near tier of a craft that has just stopped thrusting (ARCHITECTURE 13.5: "a near-tier craft within 1 m while coasting"): the watcher is shown the craft sliding back along its orbit at orbital speed. The failing case is `tests/unit/client/observed.test.ts`, "REQUEST universe-directory-19" (`it.fails`).

## THE NEAR TIER STATES A RESTING ISLAND'S INTEGRATED MEMBER WHERE IT WAS, UNDER THE TICK IT IS NOT AT

`HostMessages.near` places every member of another island with `host.memberStateAt(other, m, tick)`, `tick`
being the session's clock tick. `memberStateAt` answers exactly for a member on a conic (`m.orbit !== null`)
and for one at rest; for a member the island integrates it answers THE STATE AT THE ISLAND'S OWN TICK with
`exact: false` ("it is the caller's to allow for the difference"). `near` does not allow for it: it writes
that state into the sample and stamps the sample with `tick`.

That is right while the island is stepped to its clock in every pass (under thrust: measured 0.34 m at
7.7 km/s). It is wrong from the moment the engine stops: the island is quiescent, IT IS NOT STEPPED ANY MORE
(`mustIntegrate() === false`, its tick stands), and its member is still `mode: 'integrated'`, `orbit: null`
until something advances the island. Every sample from then on carries the same frozen state under a later
tick.

Measured (two landers on one low orbit 5 km apart, each with its pilot behind 150 ms; Ann burns her main
engine for ten seconds, Bob watches; `out/scratch/netcode-client/b4-burn.ts`):

```
13975 SRV mode integrated orbit false mustInt false islandTick 112624037648 live 112624037648   <- the engine is off
14225 near sample tick 112624037668, the island still at ...648: the state of ...648 stamped ...668
14425 near sample tick 112624037692, the island still at ...648
14625 near sample tick 112624037716, the island still at ...648          (and so on, for as long as it was watched)
```

A client that reads each sample as the osculating conic through its state at its tick (13.5) draws the craft
64 m further back per tick of difference: 1.5 km behind after the first sample, 7.7 km a second, in steps of
170 m a frame. (The client now sets ONE implausible sample aside, `NearSet.band`: a second one that says the
same is taken. That covers an island that missed one pass; it does not cover this.)

Asked for, one of: (a) `near` carries a state that is not exact on from the island's tick to the sample's
tick along its own conic (the member coasts: nothing else can be true of a quiescent island), or stamps the
sample with the tick its state is of (the wire's `near` has one tick per message: it would be a message per
island); or (b) `memberStateAt` does it for every caller (the merge rule and the approach horizon measure
against the same stale state). The same holds for the pieces of such an island.

The day it is built the `it.fails` of the client's test turns red and its marker goes.

## As built (universe-directory F10, 2026-12-03, a815a515): BUILT, form (a)

`UniverseHost.memberShownAt(h, m, tick)`, read by `HostMessages.near` for the session's own craft and for every
member of another island (switch `near.coast`; `tests/universe/messages-rest.test.ts`, "the near tier of a craft
whose engine has stopped"). A free member of an island that does not stand at the sample's tick is stated
- WHERE ITS CENTRE OF MASS IS on its conic at that tick: its own conic, or, while the island still holds it as
  integrated, the conic through its state at the island's tick (the one `Island.advanceTo` gives it);
- HOW IT IS TURNED: carried on at its body rate where the island's own advance carries it (a member on its conic
  that the island left turning; before that, a rate at or over the island's `ROTATION_WARP_LIMIT` with no SAS
  direction held), the vessel's origin round the centre of mass with it. THIS WAS THE SECOND HALF OF THE CLIENT'S
  CASE: with the conic alone its lander, turning at 5.6 deg/s with its origin 4.7 m from its centre of mass, was
  drawn 2.3 m from where its island landed after 5.4 s of rest (bound 1 m).
`memberStateAt` (form (b)) IS NOT CHANGED: the merge rule and the approach horizon allow for a state that is
not exact themselves, and their numbers decide fuzz seeds. Measured: every sample within 0.64 mm and 0.002 deg
of a copy of the island brought to the sample's tick, through the burn, the engine's run-down, 4 s of rest and
on its conic after. ONE LIMIT: a pilot's SAS in a mode that holds a direction is taken to hold it (the island
asks how far off that direction the craft points, which only the island can); a craft that turns at more than
0.5 deg/s with such a mode on and is more than the island's `SAS_TRACK_ERROR` off its direction is shown
frozen until its island next lands. A scratch copy of `tests/unit/client/observed.test.ts` without the marker
passes 3 of 3 of the 5 km burn: THE MARKER FAILS TO FAIL AND IS THE CLIENT'S TO REMOVE.
