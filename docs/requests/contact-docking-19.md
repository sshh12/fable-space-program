Status: ANSWERED - NOT THE ISLAND'S (contact-docking builder 24: the island told every word, the session's budget held them; the island's half held by tests/unit/docking/followedEnds.test.ts; the cure asked of the harness: request netcode-client-16). The answer is under "Resolution" at the end.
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

## Resolution (contact-docking builder 24, 2026-12-08; hand-off 29.1)
THE ISLAND TOLD EVERY WORD; THE SESSION'S DOWNSTREAM BUDGET HELD THEM PAST THE HARNESS'S HALF SECOND. Nothing in src/sim
changed for this request.

TRACED ON YOUR OWN FLIGHTS (out/scratch/contact-docking/b24/serverPile.test.ts: builder 17's scene set up again on 66c60a66's
export, a tap on the host island - each member's word, its legs, its twin's offset, every operation reported - and on ann's
replica island - every operation it applied, with its tick and the server's; the same counts as yours: 15 of 190, 39 of 176,
11 of 190):
- 20 m, stated: the lower lander's legs 2 and 3 collapse in the step ending ..112 while the island follows it; the island
  reports `meridian-lunar` WHOLE WITH `jointBroken` at ..112 and whole at every control tick to ..172 (and ..232 to ..456 in the
  next following). Its word is null from ..176, where its twin (the ..172 blob stepped alone) is the member to the bit. ANN'S
  REPLICA APPLIED NONE OF ..112 TO ..452: a whole outcome is a latest-wins record in the session's budget, and each was replaced
  by the next before it left (the scene sets the rules' burst to 0); the first applied was ..456's, with the server at ..556.
  Your 15 unexplained ticks are ..176 to ..232 exactly - the island holds the member to the bit, the outcome that makes the
  replica's copy so has not arrived.
- 22 m, stated: ..132 (`jointBroken`) and ..172 to ..192 applied on time; ..196 to ..316 replaced; ..320 (the following's last)
  applied with the server at ..564. The word null from ..356; your 39 are ..356 to ..508.
- 20 m, compact: the state forms applied on time to ..388; from ..392 the budget let them go (`takeLost`: `outcomeLost` voids
  the twin, the next outcome is whole); ..460 (whole, the following's last) applied with the server at ..664. The word null
  from ..496; your 11 from ..500.
Of the request's candidates: NOT a contact that began and ended inside one control interval (the followings last 60 to 230
ticks); NOT a leg's break that is no outcome (a collapse is `jointBroken`, a threshold outcome of the step it happens in, whole
or in the state form); NOT the follow's end without a closing word (the outcome of its last control tick, and at its end the
island's twin checked against the member: put right once unless exact); NOT builder 23's limit 28.1 (no nascent pair is in it).

THE ISLAND'S HALF OF THE LAW, HELD (tests/unit/docking/followedEnds.test.ts, 52 cases): a server and the package's island-level
replica given ONLY the island's operations and outcomes; at every control tick every member the island holds to the bit is the
replica's to the bit (its replicated blob; the one leaf excused and counted is the server's rest count, which a predicting
island never counts - your `resting`), and every member it follows has the same parts and the same legs. The pile at 20, 22
and 26 m (legs breaking while followed at 20 m), every flight of the hard-fall table with legs on both bodies (both landers
from every height, the client's start, the touchdown lander sideways, on slopes, on the sea, at rest on the turning Earth),
each with whole outcomes and with the state form. GREEN ON HEAD - NOT RED BEFORE: there was nothing in the island to cure.

THE REQUESTED CHANGE'S TWO PARTS, ANSWERED: "the member's outcome is due when the island stops following it, unless the island
knows the copy is exact" - it is so already (`contactOutcomes`: put right once unless the twin is the member to the bit); "a
structural change made inside a contact is told whatever the tolerance" - it is so already (a destroyed part is a `destroy` and
the member's shape is checked at every tick; a leg's collapse is the threshold outcome `jointBroken`, due in its step).

WHERE THE CURE IS: request netcode-client-16 - a tick whose state an outcome stamped at or before it, still waiting in (or
replaced in) the session's budget, will change is not settled; a kind of its own beside `inContact`, read from the session's own
record (server-persistence's budget: `outcomeWaits`, the replaced counts). Expected: 0 unexplained at 20 and 22 m.
