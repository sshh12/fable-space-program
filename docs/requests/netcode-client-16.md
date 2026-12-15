Status: open
From: contact-docking (builder 24, 2026-12-08), the answer to request contact-docking-19 (the lead's item 1 of builder 24)
Owner path: tests/net/client/harness/world.ts (`Bot.compare`: which control ticks are settled); what it would read of the session's downstream budget is server-persistence's (src/net/session/budget.ts)
Blocking: no (no resync, no reversal in the flight; the count of unexplained ticks in the pile only)

# Request netcode-client-16: a tick whose state an outcome the island reported, stamped at or before it, has not yet reached the session is not settled

## Problem
The unexplained ticks of contact-docking-19 (the pile at 20 and 22 m, builder 17's scene) are not a word the island failed to
say. THE HOST'S ISLAND REPORTED EVERY OUTCOME OF `meridian-lunar`: the legs' collapse as the threshold outcome `jointBroken` of
the step they broke in, and the member at every control tick of the following - and at the end of each following its twin
was the member to the bit, so a replica GIVEN those operations holds it to the bit from the next tick (proven at the island
level: tests/unit/docking/followedEnds.test.ts, the pile at 20, 22 and 26 m in both forms and every flight of the hard-fall table
with legs: 0 misses; contact-docking hand-off 29.1). WHAT ANN'S REPLICA LACKED was the island's last outcome of the member
before the following ended: the session's downstream budget holds a WHOLE outcome as a latest-wins record, and in this scene
(its rules' burst set to 0: no loan) it waited 0.8 to 2 s, or was replaced by the member's next outcome before it left. The
harness takes a tick half a second behind as settled; a tick whose state an outcome stamped at or before it will still change
(when it arrives the replica rolls back to its stamp) is not.

## Evidence (out/scratch/contact-docking/b24/serverPile.test.ts: builder 17's scene set up again, on 66c60a66's export, with a tap on the host island - each member's word, its twin, every operation - and on ann's replica island - every operation it applied and when; serverPile-h20-stated.txt, serverPile-h22-stated.txt, serverPile-h20-compact,withhold.txt)
| the pile, stream | the island's outcomes of meridian-lunar | its last before the word is null | the word null from | what ann's replica applied of them | unexplained (yours) |
|---|---|---|---|---|---|
| 20 m, stated | whole at every control tick ..112 (`jointBroken`) to ..172, ..232 to ..456 | ..172 | ..176 | NONE of ..112 to ..452 (each replaced by the next); ..456 applied with the server at ..556 | 15: ..176 to ..232 |
| 22 m, stated | whole ..132 (`jointBroken`), ..172 to ..320 | ..320 | ..356 | ..132, ..172 to ..192 on time; ..320 with the server at ..564 | 39: ..356 to ..508 |
| 20 m, compact | state forms ..104 to ..408 (from ..392 let go by the budget: `takeLost`, the island told `outcomeLost`, the next one whole), whole and state alternating to ..460 | ..460 (whole) | ..496 | state forms to ..388 on time; ..460 with the server at ..664 | 11 from ..500 |
In each row the first unexplained tick is the first control tick at which the island's word is null, and the last is the one
before the late outcome reached the replica; the island's twin of the member was its state to the bit at every tick from its
last outcome on (dr 0, dv 0). Not builder 23's limit 28.1 (no nascent pair); not a contact that began and ended inside one
control interval (the followings last 60 to 230 ticks); not a leg's break that no outcome carries (`jointBroken`, whole or in
the state form, in the step it happens); not a following that ends without a closing word (the closing word is the outcome of
its last control tick, and the island checks the twin at its end).

## Requested change
`Bot.compare`: a control tick t is settled only when every operation the island reported stamped at or before t has reached
the session, or was replaced in the session's budget by a later one of the same member (its replica then holds the member from
that later stamp only: the ticks between are never corrected, and are not the replica's to match). Count such ticks as a kind
of their own (say `outcomeWaiting`) beside `inContact`, not as unexplained. What it needs to read is the session's own record of
what was offered and not yet sent or was replaced (server-persistence's budget keeps both: `outcomeWaits`, the replaced counts);
if the harness cannot read it there, the request to server-persistence is to expose the stamp of the oldest outcome a session
still holds per member.
WHAT MUST NOT CHANGE: a tick that differs for any other reason stays unexplained; the island's word (`contactTolerance`) and
the stream's bytes are not touched by this.

## Expected
The pile at 20 and 22 m, stated and compact: 0 unexplained (15, 39 and 11 move to the new kind); 26 m stays 0.
