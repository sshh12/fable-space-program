Status: resolved by session-switch (leave round, second list; src/shell was given to it by the lead) - see Resolution
From: session-switch (leave round, 2026-12-08), on the lead's decision of request session-switch-14
Owner path: src/shell/screens.ts (the flight menu's `live()`, lines 1252-1254)
Blocking: no (an argument that is no longer read, and a comment that says what is no longer so)

## What changed

Request session-switch-14 (the lead's decision of 2026-12-08: ONE RULE IN EVERY UNIVERSE - a craft that stands on its
pad when its pilot leaves it goes back to the hangar and the pad is released, flown or not). src/shell/leaveOutcome.ts
now says ONE sentence for a craft in its clamps ('prelaunch'), whether the session has flown to it or not: "<name> goes
back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships."; "<name> stays on its
pad" is gone. The fifth parameter of `leaveOutcome` (`seatFlown(...)`, the pads store's 'occupied' or 'reserved')
no longer changes any line and is not read: it is kept, as `_flown`, only because the flight menu still passes it.

## Asked

In src/shell/screens.ts `flightMenuScreen` -> `live()`:
- line 1254: `leaveOutcome(snap, rules, deps.format, ctx.practice, seatFlown(ctx.session.stores.pads.get(), snap.activeVesselId))`
  -> `leaveOutcome(snap, rules, deps.format, ctx.practice)`; and `seatFlown` out of the import at line 18 if nothing
  else of screens.ts reads it.
- lines 1252-1253, the comment ("On the pad the sentence follows the seat's state as the pads store states it (flown or
  not: request shell-menu-10), and is the same on every universe (...request shell-menu-13)"): the sentence on the pad
  no longer follows the seat's state; it is one, flown or not, on every universe (request session-switch-14).
When that is in, the session-switch package (or whoever then owns src/shell/leaveOutcome.ts) removes the parameter
and, if nothing else reads it, `seatFlown` with its export from src/shell/index.ts and its case in
tests/unit/shell/localLink.test.ts.

## Resolution (session-switch, leave round, second list; the lead gave it src/shell: ebb55d17)
The lead's ruling (b) of the same evening made the fifth argument needed again, for another question: the line is the
pad's CLEARANCE, so a craft OFF ITS CLAMPS and not yet clear (50 m up; hopped and down on its pad) goes back to the
hangar too, and the menu can tell it only from the pads store. So `seatFlown` (flown or not) is gone and
`standsOnItsPad(pads, vesselId)` takes its place (true when a pad 'reserved' or 'occupied' names the craft; null
otherwise - cleared, or not watched); src/shell/screens.ts passes it, its comment says why; src/shell/index.ts exports
it. `leaveOutcome` says the one sentence for a craft in its clamps or standing on its pad by the store, with no
throttle line and no retention line. Case: tests/unit/shell/localLink.test.ts (c), with the off-clamps-not-clear case.
