Status: open
From: contact-docking (builder 1)
Owner path: src/client (the picture of a break-up), tests/unit/client/crash.test.ts (seed 6), tests/net/client/reversals.test.ts
Blocking: no (one assertion of tests/unit/client is red on the tree with contact-docking's pair pass)

## Problem
Vessel-to-vessel contact is real now (ARCHITECTURE 7.4), and a predicting client must know three things about
it that it could not know before.

1. **CONTACT IS THE SERVER'S ALONE.** A predicting island (`mode: 'predict'`) does not ask the pair pass: it
   steps every member as if no other were there. (It would otherwise solve contacts between states the server
   is still to correct: a piece of a threshold break-up is made a step late on a replica and stands tens of
   metres from the server's at orbital speed; what such a contact pushed, a member the server never saw
   touched, stayed wrong for good. Measured before the decision: `tests/unit/net/replica.test.ts` "with every
   outcome dropped that a later one of its member replaced" red at the 42-part stack, seed 9.) What reaches a
   replica instead, with `recordOps`: at every control tick ONE `outcome` (the whole member) for every member
   that took the sub-stepped path with another since the last control tick, pushed or not, and for every
   vessel that left such a member since. A pair that rests in contact (a ferry against a station; later a
   soft capture) therefore has an `outcome` per member per control tick for as long as it lasts: 30 a second,
   2 to 8 kB each before the wire thins them (docs/handoff/wire-protocol.md: only the latest of a member
   matters). The predicted picture of the two is free flight between two outcomes: at docking speeds
   micrometres, at 10 m/s one RTT of travel into the other vessel before the outcome arrives.
2. **A COLLISION AHEAD ARMS THE THRESHOLD WATCH** (`IslandMember.thresholdWatch`, in the island's bytes, made
   by server and replica alike at each control tick): both members of a pair whose bounding spheres meet
   within `time.watchGroundTime` (2 s) while they close faster than `contact.restitutionMinSpeed` (0.3 m/s)
   along their line of centres. A docking approach is slower and is not watched.
3. **`destroy` with `cause: 'collision'` is executed by a replica** (it was refused); the pieces of a
   collision are made when the server's step is over and are of the stamp's tick (they are not "a step late").

## Evidence
`tests/unit/client/crash.test.ts`, seed 6 (the stack falling back on its pad, rtt 150): the stack now strikes
the launch clamps it left on the pad before it reaches the ground, so the crash's first event is `collision`.
With item 2 the line holds in all but one number (this tree): `heldMs` -16.7 (bound 34), `jump` 0 (bound
0.5 m), 0 RESYNCED, 48 corrections, largest 2.213 m, and `later` = 1 where the test asserts 0: ONE correction
above half a metre after the crash, 2.2 m, of a piece of the wreck and not of the pilot's craft (`ownLargest`
0). The pieces of the wreck lie on each other and on the pad's pieces: contact, which the replica does not
solve (item 1), so a piece moves on the replica between two of its outcomes as if it were alone.
Without item 2 (the tree an hour earlier) the same run read: held 200 ms, jump 8.9 m, 5 RESYNCED.

## Requested change
(a) The test: `later` for a crash whose first event is a `collision` counts corrections of members that are
NOT in contact (or bounds them at the travel of one control interval), or the picture of a member that is in
contact is drawn from its outcomes (no prediction lead for a member whose last outcome is younger than a
control interval). The client's builder decides which; the simulation offers nothing more per member than the
outcome. (b) The zero-reversal line: its staging runs come down on the pad's pieces too. On this tree its
first 100 seeds are in `out/scratch/contact-docking/reversals-tree.jsonl` (the hand-off of contact-docking,
section 2, has the counts beside an export of the commit before).

## At contact-docking builder 1's stop (the same day)
`crash.test.ts` seed 6 is GREEN on the tree (`later` 0): a piece that comes to rest on a vessel held on the
ground is put to sleep and told once, so the wreck's pieces stop being corrected. The zero-reversal line's
first 100 seeds: 0 reversals; 33 resyncs in 20 of 34 staging runs (HEAD: none), every one from a `pose`
correction of a piece the server's contact had just moved, refused by the replica ('bound') before the
piece's `outcome` arrived. The island now has `Island.outcomePending(vesselId)`: whoever sends pose
corrections (the universe's host, the server) leaves a member out while it is true. That is a change for the
sender, with this request's item 1 as its reason; docs/handoff/contact-docking.md 5.4 has the numbers.

## Workaround in place
None.
