Status: open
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
