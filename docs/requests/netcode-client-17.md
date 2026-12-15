Status: open
From: the lead (2026-12-15), on the second independent review of the package (docs/qa/v2/netcode-client.review-2.md,
on e8d0ce16: NOT READY; its probes and logs under out/scratch/netcode-client-review-2/)
Owner path: src/client/**, tests/net/client/**, tests/unit/client/** (netcode-client)
Blocking: yes for two pilots at a dock (the review's finding 1) and for the package's own proof (finding 4)

# Request netcode-client-17: the lead's rulings on review 2 - what is cured, in what order, and to which law

The review is the text; its "What a cure must hold" under each finding is the acceptance. This file says what I
decide where a finding leaves a choice, and the order. A cure is proven by A CASE THAT FLIES WHAT FOUND IT: the
reviewer's probe taken into the suite (its files are under out/scratch/netcode-client-review-2/probes/ and r1/), red
before the cure and green after, on the harness AND on the product's shard rig, on both streams.

## Order

1. Finding 1 (BLOCKER: the session throws in every frame for the rest of its life).
2. Finding 3 (a resync the gateway's window drops leaves the session deaf).
3. Finding 2 (a command given while her craft changes its id).
4. Finding 4 (the comparison that proves the rest).
5. Findings 5 and 5a (a craft the server lets rest or moves onto its rails; an item of the hash that never arrives),
   finding 11 (the picture's clock steps back under stalls at 300 ms): TRACED to their place first; cured where the
   cure is the client's, a request where it is not.
Findings 6, 7, 8, 9, 10, 12, 13: read; 10 is answered by rulings 3(c) and 6 below; nothing else is asked of them now.

## Rulings

1. A SESSION NEVER THROWS IN A FRAME, AND NEVER BY BEING GUARDED. A seat whose vessel is not in the replica's island
   at the tick the seat is applied (the other pilot's undock or a hard dock a frame or two away) is A STATE OF THE
   SEAT with a name - not yet applied, applied when its craft is there, told to the picture as such - and every
   reader of the seat's vessel (`departureOfOwn`, `PilotSeat.beforeStep`, and whatever else reads it: find them all)
   takes that state. No try/catch round the frame: a frame that would have thrown is a state somebody did not name.
   The case: the reviewer's sweep of the second pilot's attach over every frame offset round the other pilot's undock,
   AND THE SAME ROUND A HARD DOCK (which it did not sweep): 0 throws, the seat applied, the link online, the replica
   the server's by member afterwards.

2. A NEED IS ASKED UNTIL IT IS ANSWERED. A resync asked for has a deadline; one not answered by it is asked again,
   with a bounded back-off (the gateway's seat window of 2 a second stays as it is, and its `rateLimited` answer is
   one more reason to wait and ask again - the session does not need it to name the request). At most one request
   stands per island; needs that arrive while one stands are folded into the next. `resyncWaiting` is cleared by an
   answer or by its deadline, never only by an island entering. The case: three needs in one second, then a page stall
   of 5 s: every need answered, the count of requests within the window's rate, the replica the server's afterwards.

3. A PILOT's COMMAND IS ADDRESSED TO HER SEAT AND REACHES THE CRAFT THE SEAT HOLDS AT THE TICK IT IS APPLIED - the same
   on the server's island and in her replica's, however many commands are in flight and whatever became of the craft's
   id between her press and that tick.
   (a) THE CLIENT's PART, built now: an own command is kept as (stamp, seat, command) and its vessel is resolved in the
       replica's island EACH TIME IT IS APPLIED - the first time and at every replay - never from the picture's id at
       the press (`seatCommand`, netSession.ts 2284-2287 today). When her own undock's answer, or a dock made by the
       server's contact, arrives for an earlier tick, the replay re-applies her later commands to what her seat holds
       then. The reviewer's `dockAwk` cases (lights, fine control, SAS and RCS every 3, 5, 7 and 11 control ticks,
       through the two-pilot dock and through her own undock): the replica the server's BY MEMBER at every settled
       tick, the `queued` ticks included, on both streams, harness and rig.
   (b) THE SERVER's PART, answered by a case before anything is asked of anybody: the reviewer saw the server name the
       craft "by the seat when it TAKES the input". An input taken at island tick T and stamped at T + n, with the
       craft's id changing between the two (a hard dock by contact in those n ticks): is the queued input applied to
       the craft the seat holds at its stamp, or refused 'No vessel'? Fly it on the rig. If it is refused, the law is
       broken on the server's side and the cure is the island's - an input that names the SEAT and is resolved by the
       island at the tick it applies it: write it as a request to the island's owner (docs/requests/contact-docking-<n>.md)
       with the case; do not build it. If it is applied, say by what, with the line.
   (c) WHAT IS LOST IS COUNTED: a command of her own that her replica refused or applied to another craft than the
       server did is a difference the SESSION counts and asks about (the review: nothing in the product compares a
       member's switches with its server's). Until ruling 6 exists, the least that holds: the server's answer to a
       command and the replica's own outcome for it are compared where the answer allows it, and a difference asks for
       the island.

4. THE COMPARISON's LAW (the harness that says "0 unexplained"; it is the package's proof and the review found it
   skipping 90 % of an ascent): EVERY SETTLED TICK IS COMPARED, the ticks called `queued` included. A KIND EXPLAINS A
   NAMED DIFFERENCE, NOT A TICK: which fields, of which members, within which bound - and a tick is unexplained when
   anything differs that its kind does not name. EVERY KIND HAS A CEILING PER FLIGHT, held by a case (a kind that
   may explain without bound explains everything). A lost outcome and a lost carried input each move a line that a
   case holds at 0. `afterMerge` reads what the island holds, not position and velocity alone. Then the package's
   lines are flown again and said as they come out - a line that was 0 and is not is a finding and comes to me with
   its first tick, it is not explained away in the same commit.

5. WHAT THE SERVER DECIDES FOR A CRAFT AT A TICK, THE REPLICA HAS AT THAT TICK: a craft let to rest, a member moved
   onto its rails or off them. Either the decision is a rule of the island that a replica runs too (then find why
   it does not), or it is the host's and is told as an operation at its tick. And EVERYTHING IN THE ISLAND's HASH
   REACHES THE REPLICA, OR IS NOT IN THE HASH: the seat's `latchOpenTick` (the server's note of an outage) is the
   server's bookkeeping, not the island's state - my ruling is that it leaves the hash and the island's state; that
   is the island owner's or the universe's change: name the owner from the code and write the request with the
   reviewer's reconnect flight. The reviewer's two flights (a second pilot warping away and back; a reconnect in a
   burn) and its relaunch (a touchdown, a stand of ten seconds, a lift-off) held by cases with `different == 0`.

6. NOT THIS ROUND, RECORDED AS THE LEAD's INTENT: a check of the replica against the server's own hash of a settled
   tick on a grid (about once a second), a difference counted and answered by a resync of that island - the net under
   every cause not yet found. It is a field on the wire, so a protocol version, and it is turned on only when rulings
   3 to 5 have brought the known differences to zero (or it would ask without end). It gets a design of its own.

## What does not move

The golden flight (38 of 39, d534fd6218d2189d, 596,915 steps: the client changes no simulation file). Protocol 11's
contract as builder 17 committed it (9979c243): the universe's F22 is building its half on it today.
