Status: open
From: netcode-client (builder 16, 2026-12-08), by the lead's order (item 1: "`PILE_OVER_H=22` ... the count of unexplained ticks at 20, 22 and 26 m after 70564adc - it should be 0; if it is not, the first differing tick, member and field")
Owner path: src/sim/island (what a replica is told of a member the island followed through a contact when the contact ends: `outcome`, `contactTolerance`, the legs' break in a ground contact)
Blocking: no for the session (no resync, no reversal); yes for the line "every settled control tick of a replica is its server's, or held to the tolerances by the island's word" in the pile

# Request contact-docking-19: a member that leaves a ground contact with its replica's copy not the server's is told nothing, and is held to the bit from the next tick

## Problem
THE DETERMINISM OF 70564adc HOLDS (the server's own bytes of each tick decoded and stepped are its next bytes, at every tick
looked at). What is left in builder 17's pile (out/scratch/server-persistence/b17/pileTrace.test.ts, read) is another thing: the
island follows the lower lander `meridian-lunar` (no pilot; the pile's base) through a GROUND contact - `contactTolerance` non-null,
so a replica's copy is held to the tolerances there - and while it does, the replica's copy drifts from the server's (as it may).
WHEN THE CONTACT ENDS the island's word is null again - the member is held to the bit - but NO OUTCOME OF IT IS SENT, on either
stream: the replica's copy stays where it drifted to. At 20 m on the stated stream the server's island has BROKEN TWO LEGS of the
member inside that contact (by the law of 9fbf205a) and the replica's copy keeps them whole: a structural difference that no
tolerance covers and nothing ever corrects.

## Evidence (b16/probes/pileProbe.test.ts flying the pile, `PILE_OVER_H` 20 / 22 / 26, `PILE_TAG=nc-b16-...`; out/scratch/netcode-client/b16/pile-h*-*-{e7d4c6d6,bd8c5507}.txt; the same counts on e7d4c6d6 and on bd8c5507 - the identity scheme 7ba4d2f0 and your cure 4d02154f in)
- Unexplained settled control ticks of ann's replica: 20 m stated 15 of 190, compact 11 of 190; 22 m stated 39 of 176, compact
  0 of 187; 26 m 0 of 1,504 each stream (builder 14 before 70564adc: 22 m compact 61 of 1,504, stated 92 of 1,478).
- 20 m, STATED, first `i1@112624036176`, member `meridian-lunar`: the server's contact ticks end at ..175; at ..172 (server | replica)
  `vessel.parts.8.modules.0.broken.2` true | false, `broken.3` true | false, `contact.2/3` false | true, `compression.2`
  0.685 | 0.552, `state.v.x` -2.1907 | -2.2123 m/s, `state.v.z` 0.1931 | 0.2181, `vessel.w.z` -0.01063 | -0.01973,
  `contact.maxForce` 18,418 | 19,377 N, the probes of the broken legs `inContact` false | true. The operations of the island
  in ticks [..116, ..176] that reached the replica: one `outcome` of `meridian-lunar-2` (..172); none of `meridian-lunar`.
- 22 m, STATED, first `i1@112624036356`, `meridian-lunar`: contact ticks end at ..355; at ..352 `state.v.x` -1.74157 | -1.73963,
  `v.z` 0.05210 | 0.05135, `w.z` 0.01228 | 0.01178, the legs' compression (no break). Outcomes told: of `meridian-lunar-2` only.
- 20 m, COMPACT, first `i1@112624036500`, `meridian-lunar`: contact ticks end at ..495; at ..496 `r.x` -6.0853 | -6.0766 m,
  `v.x` -1.79992 | -1.80895, the legs' compression 0.254 | 0.236. Outcomes told: of `meridian-lunar-2` only (..456 to ..496).
- At each: the server's bytes of ..t-4 to ..t-1 decoded (predict, authoritative, the host's own deps) and stepped to t are the
  server's bytes of t.

## Requested change
When the island stops following a member through a contact (its `contactTolerance` goes from a value to null), a replica's copy
of it is made the server's: the member's outcome is due then (whole on the stated stream, the state form where exact on the
compact one), unless the island knows the copy is exact. And a structural change made inside a contact (a leg broken, a part
destroyed) is told whatever the tolerance: no copy is held "within tolerance" of a vessel of another shape.

## The case that proves it
The pile at 20 and 22 m (or the bare island of your 70564adc reduction: a lander on another, legs collapsing and breaking): a
replica fed only the island's reports, compared at every tick at which the island's word is null - the same bytes; and at 20 m
the replica's legs broken where the server's are.

## Workaround in place
None. The client counts these ticks as unexplained (tests/net/client/harness/world.ts `Bot.compare`); nothing is asked for and
nothing is reversed in the flight.
