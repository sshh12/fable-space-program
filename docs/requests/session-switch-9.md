Status: open
From: session-switch (round 3, 2026-12-03)
Owner path: src/sim (contact-docking: the pair pass of c6404a10, "VESSEL-TO-VESSEL CONTACT IS REAL IN EVERY ISLAND"); the list of designed differences in tests/unit/session/viewReference.test.ts is session-switch's and is NOT touched until the owner or the lead says the difference is meant
Blocking: the session's gate command (tests/unit/session/viewReference.test.ts: 3 of its 4 tests red at HEAD since c6404a10); nothing of round 3

## Problem

Since c6404a10 A CRAFT AND THE PIECE IT HAS JUST SHED STAND 15 cm FURTHER APART 72 STEPS AFTER A STAGING, WITH THE
SAME VELOCITIES. The view reference (the session's snapshots against the wave-3 World's at 200 recorded states)
names it at its first differing state: `sample 43 (qa-leo, after cycle, snapshot): block "activeVessel" differs`.
It is not this round's (`followedVesselId`, the start of kind 'none', the launch in slices): the suite was red
on 40aa276c, the commit before round 3's first, and home-by-role bisected it to c6404a10 (request
home-by-role-8, item 1: 9c22bf0a 4 of 4, c6404a10 1 of 4).

What differs in that state, as values (the drive of `qa-leo` to its sample 19, "after cycle": the second
staging at 1x, 12 steps, a cycle that finds no other vessel to take, 60 steps; the craft is the lunar stack,
9 parts, 56.8 t, orbiting, integrated, thrust 0; the vessel it shed is `meridian-lunar~payload-adapter`):

| | at 9c22bf0a (before) | at HEAD (7d927906) |
|---|---|---|
| the craft's position | (-6539203.2583, -598656.0052, 290008.1145) m | (-6539203.2527, -598656.0936, 290008.0809) m: 9.47 cm away |
| the craft's velocity | | equal within 2.0e-8 m/s; its rotation rate within 7e-18 rad/s |
| the adapter's position | | 5.53 cm away; its velocity within 1.6e-8 m/s |
| distance craft to adapter | 10.172 m | 10.322 m |
| blocks of the snapshot that differ | | activeVessel, otherVessels, navball, readouts, staging (the thrust-to-weight of two stages, by the local gravity), patches |

A displacement with no change of velocity is not a force: it reads as the pair pass moving two vessels apart
whose colliders overlap at the instant of separation (the adapter stands about the craft it leaves). The
mission's own stagings are not moved by it (the golden flight is `d534fd6218d2189d` at HEAD).

## Evidence

`node tools/dev/at-head.mjs --commit=<sha> -- npx tsx C:/dev/fable-space-game/out/scratch/session-round3/viewDiff.ts <label>`
(git-ignored: it drives `qa-leo` with the suite's own driver and writes the snapshot of that sample as values;
`jsonDiff.mjs` beside it lists the 37 members that differ). `node tools/dev/at-head.mjs -- npx vitest run
tests/unit/session/viewReference.test.ts`: 1 of 4.

## Requested change

contact-docking says which it is:
1. MEANT (two vessels whose colliders overlap at a separation are put apart): then the session's owner states
   it in the suite's `BY_DESIGN` list on the lead's word, with the six blocks of sample 43 and of every later
   state of `qa-leo` that follows from it (the suite stops at the first difference: the rest is not known
   yet), and the recording stays as it is; or
2. NOT MEANT (a craft is displaced by 9 cm at a staging, in orbit, with nothing touching it): the pass leaves
   a pair alone that has just separated, as it leaves the mission's stagings alone, and the suite is green
   again without a word changed in it.
