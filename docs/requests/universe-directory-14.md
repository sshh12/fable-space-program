Status: BUILT, commit dc591b42 (universe-directory fix builder F8, 2026-12-03; one piece with universe-directory-12 item 3). FOR SERVER-PERSISTENCE'S NEXT BUILDER: the `it.fails` marker "REQUEST universe-directory-14: after a restart a flight in progress is held ..." of tests/unit/server/shardCore.test.ts is red from that commit on and must go. What a shard sees: after `Universe.restarted` the island's record has `heldFor: 'pilots'` (your island line's `held: true`) until every pilot aboard has resumed (`socketBack`) or its reconnect grace has ended; while the resume window holds the live clock the island stays on it; at the window's end an island still held is moved onto a private clock of its own, behind (`fallBehind`, rate 0, the `seat` effects name the new clock and the notice says "Behind: held for its pilots"); at its release it steps at 1x from the recovered tick (on the live clock when released inside the window, else on its own clock, `behind`, with the rejoin offered when quiescent). The latch and the dead-man timers of U16 are not started by the restart for a pilot of a held island. The case here: tests/universe/restart-hold.test.ts (resume at 12 s, at 45 s, never; a quiescent island).
From: server-persistence (builder 2, 2026-12-03)
Owner path: src/universe/universe.ts (`restarted`), src/universe/sessions.ts, src/universe/scheduler.ts, src/universe/islands.ts (the lead, until contact-docking starts; F8 holds universe-directory-12 item 3, which presupposes this)
Blocking: YES for the acceptance rows of server-persistence that say "held for its client" / "flights held for their clients" (the rollout row, the kill-point row) whenever a pilot needs longer than the resume window to come back; NO for a pilot who resumes inside the window (what the slice does today).

## Problem

ARCHITECTURE 15.4, "Flights in progress" (both columns): "A non-quiescent island starts **held on its own clock**
until every pilot attached before the outage has resumed or the reconnect grace has ended, then steps at 1x from
the recovered tick. If that is after the resume window it is `behind` and rejoins by the one-key jump when
quiescent. U16's timers start at the pilot's resume or at the end of the grace." And the result row: "no burn
flown without its pilot".

What the universe does after `Universe.restarted`: the live clock is held for the resume window and every
session's socket is declared lost; NOTHING HOLDS AN ISLAND FOR ITS PILOTS. `IslandRec.heldFor` is typed
`Set<'reservation' | 'terrain' | 'pilots' | 'merge'>` (src/universe/records.ts) and no line of src/universe adds
`'pilots'`. While the live clock stands the island stands with it; when the resume window ends (30 s) the island
steps at 1x with the live clock, its pilot's socket still gone, 90 s inside the reconnect grace (120 s). From
there U16 runs as after any lost socket: the solo latch closes the throttle and the craft falls.

The lead's decision on universe-directory-12 item 3 ("after a restart the timers of U16 of a HELD island start at
its pilot's resume or at the end of the reconnect grace") is about the timers of such an island; this request is
that the island is held at all.

## Evidence (the failing case, in this package's suite as `it.fails`: it turns the suite red the day it is mended)

`tests/unit/server/shardCore.test.ts`, "REQUEST universe-directory-14: after a restart a flight in progress is
held for its pilot past the resume window, inside the reconnect grace"
(`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server`): `meridian-lunar` spawned on
`ka-lae/lc-1` through `Universe.spawn`, full throttle and the first stage, six seconds of flight, a drain's
freeze, a restore from the store twenty seconds later (same island tick and hash: asserted), then 45 s of
up-time without a resume. Expected: one island at its recovered tick, its pilot not connected, nothing removed.
Measured on HEAD (ce8fdc17 in): the island stands for the 30 s of the resume window, then follows the live
clock tick for tick (`held: false` on the island's line all the while); about 40 s after the restart the vehicle
is destroyed (`removed`: `meridian-lunar~m1-retro`, `~landing-legs`, `meridian-lunar` itself, reason
`destroyed`), with its pilot still 80 s inside the reconnect grace.

## What the server does meanwhile

Nothing: the hold is a rule and server/ holds none. The slice's client resumes about 4 s after its network is
back, inside the resume window, so the slice is green; the kill-point harness will assert the hold only for
pilots that resume inside the window until this is mended, and says so.

## Request

After `restarted`, an island that is not quiescent and has a pilot seated whose socket is lost by the restart is
held for its pilots (`heldFor: 'pilots'`) until each of them has resumed (`socketBack`) or its reconnect grace
has ended, whichever comes first; it then steps from the recovered tick on its own clock (`behind` when the
live clock has moved on). The timers of U16 of its pilots start there (universe-directory-12, item 3).
