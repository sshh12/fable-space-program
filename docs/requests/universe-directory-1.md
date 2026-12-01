Status: open
From: universe-directory (wave 4.2, first builder)
Owner path: src/sim/island (island-core), or src/sim/contact when contact-docking takes the pair pass
Blocking: no. The directory decides and emits; nothing applies it yet.

## Problem

ARCHITECTURE U5 bounds the materialisation exemption: while a pair overlaps, "the vessel that arrived later
has capture, engines and RCS translation inhibited and receives a server-applied separation acceleration
along the line of centres, sized to reach clearance in 15 s and capped at 0.5 m/s^2 (a journaled input,
shown to both pilots as RANGE: CLEARING)", and after 30 s it is recovered.

The island API (docs/handoff/island-core.md section 1) has the first half only: `setClearing(pair, on)` and
`clearingPairs` switch contact and capture OFF between the two (a `ClearingPair` with its `sinceTick`, in
the codec). There is no stamped input by which a host

1. says which of the two is the later arrival (the one that is inhibited and pushed),
2. inhibits that vessel's capture, engines and RCS translation while the pair stands,
3. applies the separation acceleration (a value the directory computes: `min(clearingAccelMax,
   2 x (Ra + Rb + materialiseClearance - distance) / clearingTime^2)` along the line of centres).

`setClearing` is a method, not an `IslandInput`: a journal of inputs does not reproduce it, and U5 asks for
"a journaled input".

## What the directory does today

`src/universe/claims.ts` (`beginClearing`, `tickClearing`): decides the pair when a copy has only just
become solid inside the join distance (the head the clock has just reached, a hold, a logout, a released
claim), names the later arrival, computes the acceleration, and ends the pair at clearance or recovers the
later vessel after `clearingTimeout` of ticks. It emits the decision as the effect

    { kind: 'clearing', islandId, a, b, later, on, accel, tick }

and a notice "RANGE: CLEARING" to the pilots of both. Tests: `tests/universe/rules-u1-u5.test.ts` (U5).

## Requested

An `IslandInput` that carries exactly that:

    { kind: 'clearing'; a: string; b: string; later: string; on: boolean; accel: number }

stamped and queued like every input (so a replay reproduces it), which sets or clears the pair, and while
it stands inhibits `later`'s capture, engines and RCS translation and applies `accel` m/s^2 to `later` along
the line of centres away from the other. If the pair pass moves to contact-docking, the input stays the
island's and the force is the pair hook's.

## Until then

The host of an island (the part E of universe-directory, not built yet) can call `setClearing` from the
effect; the inhibits and the push are not applied, and a pair that does not drift apart by itself is
recovered at 30 s, which is the rule's own bound.
