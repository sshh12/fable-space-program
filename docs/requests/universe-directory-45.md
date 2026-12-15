Status: resolved in the universe (universe-directory F24: way (a) in d793d042 - the pad booked before the seat, queued first, the host told and asked; proofs on c8e418f1's export, which holds it: tests/universe 943 passed 0 red with the case pad-warm.test.ts and its twin, f24/D2-u-summary.log; the golden flight 38 of 39, d534fd6218d2189d at 596,915 steps; the island gate with shared hosts 1-1,000 0 failed). THE SERVER's HALF (stating `warmsPads`, `warmPad`; your case) is builder 20's: the dated section of 2026-12-15 at the end
From: server-persistence (builder 18, 2026-12-08), on the lead's decision on builder 17's miss 2 ("A PAD's COLLISION SURFACE IS WARMED WHEN THE PAD IS RESERVED, NOT WHEN THE CRAFT IS SPAWNED")
Owner path: src/universe (sessions.ts `takeSeat`, pads.ts the seat on a pad, host.ts the island of a seated row; or `HostOptions.materialise`)
Blocking: the lead's item 4 of server-persistence builder 18 (a spawn on a cold pad seated as fast as before builder 17's 6c12b057); nothing that runs today (the shard waits for the surface before the spawn instead, and no pass is long)

# Request universe-directory-45: the island of a craft seated on a pad and not yet flown to - let a host build it after its pad's ground is warm

## The finding (server-persistence builder 18; read in src/universe on HEAD of 2026-12-08)

THE PRODUCT HAS NO RESERVATION OF A PAD BEFORE ITS CRAFT IS BUILT. The briefing's hold of a pad (`pads.reservationHold`,
"through briefing and transit", the interval's phase 'reserved') begins AT THE SEAT, and the seat is the spawn's own call:
pads.ts books the interval and calls `takeSeat` in one call; `takeSeat` turns the passive row attended and OPENS ITS ISLAND
at once (sessions.ts: `if (rec.status === 'attended') openIsland(u, clock, [rec.id], tick, 'seat')`); the host builds the
craft in the `settle` that follows (the shard's `materialise`: the vehicle placed on the pad and `warmStartSurface`, which
builds the collision surface under it - 65 to 85 ms of this machine on a pad nobody stood on). So there is no moment at
which the server knows the pad and the craft is not yet wanted; "a spawn finds the surface warm" cannot be had by the
server alone.

What the server does since 6c12b057 (builder 17): the spawn request WAITS in the shard while the surface under its pad is
warmed a slice a pass (1,024 vertices, about 4.5 ms; some 16 slices), and is handed to the directory in the pass after the
last; no pass is long (69.4 -> 5.7 ms), and the seat comes 0.8 to 1.2 s after the request where it took 0.2 to 0.4 s.

## Requested change (one of the two, or the universe's own better way)

(a) A SEATED CRAFT ON A PAD THAT ITS SESSION HAS NOT FLOWN TO (`PilotRec.flown` false, the interval 'reserved') IS NOT
    YET IN AN ISLAND: its island is opened when the session flies to it (`flownTo`: its first input or its attach) or when
    the hold ends. Then the seat (the reservation) is answered at once, the shard warms the pad's surface during the
    briefing, and the island is built on a warm surface. The rule the universe states today ("an attended vessel is always
    held by an island, materialised before any control input is accepted") holds: the first control input is the flight.
(b) `HostOptions.materialise(rec)` MAY ANSWER "NOT YET" for a row seated on a pad (a third value beside a vessel and null):
    the host asks again at every `settle` / pass until it answers a vessel, the island holds the row as arriving meanwhile
    (as a move-in that waits for its body's ground), the session's inputs stamped for it wait or are answered
    'input unplaced' (the universe's choice). The shard would answer "not yet" while the pad's surface is cold and warm it
    a slice a pass meanwhile.

## The case that would prove it (the server's, once the change is in)

The unit rig, five pilots flying and a sixth spawning on a cold pad: the seat answered in the pass of the request (as before
6c12b057); the surface warmed a slice a pass from there; the craft built on a warm surface in a pass under 10 ms; the
longest pass of the run under 10 ms. A hold that expires (rolled back, `padReleased`) leaves the surface to the terrain's
own rule, which the server does not touch: the collision memo is bounded in tiles and evicts the least recently used by
its call sequence, and vertices computed on incomplete data are dropped when the body's resident data changes
(src/terrain/collision.ts).

## Workaround in place

6c12b057: the request waits for the surface; no long pass; a later seat (the lead's miss 2).

## 2026-12-15, universe F24: WAY (a) AS THE LEAD APPROVED IT IS BUILT IN THE UNIVERSE - FOR THE SERVER's BUILDER 20 (what to state, what the host is told and when, what the shard does)

COMMIT d793d042 (its proofs - tests/universe, the golden flight, the island gate - are on c8e418f1's export, which holds it: in
the status line above and in the universe's hand-off, section F24's STATE).

THE RULE (src/universe/pads.ts, its comment above `warmFirst`; switch `pad.warm`): A PAD's RESERVATION IS AN INTERVAL OF ITS
OWN, BOOKED BEFORE THE SEAT. On a directory that states it, a launch that gets a free pad (a `spawn`, or a waiting request when a
pad frees) BOOKS that pad - an interval of the pad's timetable, phase 'warming', no vessel, the account's - and stays FIRST IN
THE RULES' OWN QUEUE, served by that pad (`QueueEntry.pad`), until the host says the ground under the pad is warm. Then the
craft is built and seated on THAT interval (it becomes the seat's, its hold counted from the seat) and the session is answered
`seatResult` as any served request is. Nothing changes where it is not stated (a `LocalSession`; every rig of the suites).

WHAT THE SERVER STATES (both, or neither):
1. THE DIRECTORY: `UniverseDeps.warmsPads: true` (new; with `shared: true`), and the same in the deps of `restoreUniverse`.
2. THE SHARD's HOST: `HostOptions.warmPad(pad): boolean` (new; `pad` = `{ siteId, padId, bodyId, latitude, longitude, altitude }`,
   radians and metres as `PadRec`). It is asked once a pass, at the start of `UniverseHost.run` before any island flies, for every
   pad the host was told of and has not yet seen warm.

WHAT THE HOST IS TOLD, AND AT WHICH STEP:
- THE BOOKING, in the same call as the spawn (or the pad's freeing): the spawn is answered `{ state: 'queued', position: 1,
  etaSeconds: 0, reason: null }`, the effect `spawnQueued` says the same to the session, the pad shows 'reserved' on the pad
  screen (`padStates`), and the effects of the call hold `{ kind: 'padWarm', siteId, padId, bodyId, latitude, longitude,
  altitude }` - carried out by the host in the settle that follows (it keeps the pad; told to the listener as `effect`). In a
  split mirror the effect goes to the host of the outside (the host that opens the seat's island).
- EVERY PASS: `warmPad(pad)`; while it answers false nothing else happens (no row, no island, the request waits first in the
  queue). WHEN IT ANSWERS TRUE the host calls the directory: `padWarm('site/pad')` (a member of the port: `DIRECTORY_PORT_CALLS`,
  both sides of the mirror) - the directory seats the launch on the booked interval in that call (`seatResult` ok, the `seat`
  effect, `islandOpen`), and the host's settle right after it asks `materialise(rec)` for the new row and builds the island:
  THE CRAFT IS BUILT ON A WARM SURFACE, in the same pass as the word, before the islands fly.
- A CANCEL (`spawnCancel`), THE SESSION's END, a refusal of the rules or a withdrawn pad: the booking goes (the pad free, its
  request refused or waiting for another pad); the host is not told - it asks `warmPad` until it answers true and `padWarm` then
  answers false (nothing to seat). The warm surface stays to the terrain's own rule (the collision memo's eviction), as you wrote.
- A HOST THAT NEVER ANSWERS (gone, or warming nothing) holds nothing for ever: at `pads.reservationHold` (90 s) from the booking
  the launch is seated on it as the ground stands.
- A RESTART: the booking and the waiting request are in the store (the interval's and the queue's documents); the restored
  directory tells its host every such pad again (`padWarm` effects, `pads.tellWarming`): the restored host asks again. (The
  store's `padInterval` EVENT is not written for a booking before its seat: the contract's event names a seated interval's
  phases; it is written at the seat. Its state is the interval's document.)

WHAT THE SHARD DOES WITH IT: `warmPad` warms A SLICE of the collision surface under the pad at each call - what 6c12b057's wait
does today (1,024 vertices, about 4.5 ms, some 16 slices) - and answers true when the last slice is in. THE REQUEST NO LONGER
WAITS IN THE SHARD: the directory holds it (first in the queue), so 6c12b057's wait goes, and `materialise` finds the surface
warm (`warmStartSurface` over a warm memo).

WHAT A PILOT IS TOLD WHILE THE GROUND WARMS: `spawnQueued` position 1, an estimate of 0 s, no reason - the pad is hers now; the
contract's `LaunchDelay.kind` has no kind for "the ground is being prepared" and none is added (the lead's list for the next
protocol step). Then `seatResult` at the word, some 0.8 to 1.2 s later by your measure of 6c12b057.

THE UNIVERSE's CASE: tests/universe/pad-warm.test.ts (Ka Lae lc-1, a real Meridian built by `materialise`; the host's
`warmPad` answering warm at its Nth call): booked, not seated, the host asked once a pass, seated at the word and only then
built; a cancel frees the booking; a host that never answers - seated at the hold's end; a directory restored while the ground
warms - booking and request back, the new host asked again, seated at its word. Under every port of the rig (direct, mirror,
mirror-split, mirror-verify). YOUR CASE, as you wrote it: the unit rig, five pilots flying and a sixth spawning on a cold pad -
the spawn answered queued at once (position 1, 0 s); the surface warmed a slice a pass; `seatResult` in the pass of the last
slice; the craft built on a warm surface in a pass under 10 ms; the longest pass of the run under 10 ms.

## 2026-12-15, server-persistence builder 22: THE SERVER's HALF IS COMMITTED, dbb12ed3

`warmsPads: true` on the shard's directory; `HostOptions.warmPad` = the shard's `warmPadGround` (the site's ground, then a
slice of the pad's collision surface a pass over the widest disc of the vehicles the shard's sessions asked to launch); the
spawn no longer waits in the shard. PROOFS: on b15's overlay of 69255dcb before the commit - boundaries + tests/unit/server +
tests/unit/net 396 passed, the 3 known wreckStream reds; the hostile sweep 2,913 messages, 0 fatal; THE CASE
tests/unit/server/padSurface.test.ts with ONE pilot (queued at once at position 1 with 0 s, a slice a pass, the seat and the
craft in the pass of the last slice, no pass over a slice and the craft's own few). NOT BUILT: your case's five pilots flying
beside the sixth, and the pass under 10 ms (a time on this shared machine). THE KILL SUITE on commits holding it: 59 of 60 -
seed 40 killed inside a booking's warm-up; the restored directory re-warmed and SEATED the booking while the pilot was away, as
your restart rule says; the kill test's model restated in 63d9e61b (outcome BOOKED).
