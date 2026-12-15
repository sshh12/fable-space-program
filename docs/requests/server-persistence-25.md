Status: open
From: netcode-client (builder 19, 2026-12-15), the lead's question with request netcode-client-16 ("does any product flight's link
hold a whole outcome back for seconds under a burst of 0, or only that scene's rules?"), measured as the lead asked
Owner path: src/net/session/budget.ts (the downstream budget: the outcomes' lane, `OUTCOME_ROUND_MS`, the outcomes' floor and the
latest-wins rule of a WHOLE outcome); the rules' budget numbers (`limits.downstream*`, `src/core/contracts/net.ts`) are the lead's
Blocking: no for a flight (nothing reversed, no island asked for, the picture within millimetres on the dock); yes for the law
"every settled tick of a replica is its server's" on a product link whose burst is spent - the ticks a replaced outcome would have
corrected are never the replica's (the comparison now names them, kind `outcomeReplaced`, request netcode-client-16)

# Request server-persistence-25: on a product link whose burst is spent, a WHOLE outcome is held back for SECONDS, and most are never sent (replaced)

## What was measured (the harness's server and the product's session layer: `ServerDriver` with its budget; a link of the rules'
6 kB/s sustained, `downstreamBurstSeconds` 0 - a product link whose burst allowance of the window is spent; 50 or 150 ms round trip)
Per outcome the island reported (`HostListener.ops`), the time from its report to its arrival at the session, or - where it never
arrived - to the arrival of the later outcome of the same member that replaced it in the budget (tests/net/client/harness/holds.ts;
the cases tests/unit/client/hardFall.test.ts and out/scratch/netcode-client/b19/probes/budgetDock.test.ts; logs
out/scratch/netcode-client/b19/logs/ov-{unit,budget}-*-d400f835.log, the client's comparison of this round laid over d400f835):

| scene, stream | outcomes | delivered | replaced by a later one | never | median | 90th percentile | longest |
|---|---|---|---|---|---|---|---|
| the pile of contact-docking-19 from 20 m (Ann's lander falls on Bob's), stated | 252 | 25 | 197 | 30 | 825 ms | 3,758 ms | never ("meridian-lunar" stamped ..036792) |
| the same from 22 m, stated | 104 | 33 | 71 | 0 | 558 ms | 2,692 ms | 3,058 ms |
| the same from 20 m, compact | 239 | 179 | 42 | 18 | 25 ms | 792 ms | never |
| the same from 22 and 26 m, compact | 105, 30 | all | 0 | 0 | 25 ms | 25 ms | 25 ms |
| the two-pilot hard dock and undock (tests/unit/client/docking.test.ts's), stated, ANN | 218 | 42 | 176 | 0 | 608 ms | 1,875 ms | 5,675 ms (the dock's assembly, delivered) |
| the same, BOB | 218 | 53 | 165 | 0 | 442 ms | 6,708 ms | 7,408 ms ("t-dock-tandem", replaced) |

WHAT THE PILOT SEES MEANWHILE: on the dock the picture keeps every member within 3 mm of the server's (the stated poses: on the
stated stream a member's pose is sent while its whole outcome waits); in the pile the harness's watch reads a member drawn up to
82 m from the server's state at the same tick at 20 m on both streams - NOT YET CHECKED by me (the same figure on both streams,
which I doubt; the case now names the member and the frame of the worst, to be read on its next flight).

## Problem
`DownstreamBudget` keeps a WHOLE outcome as a latest-wins record in the outcomes' lane: a later outcome of the member takes its
place in place. With no burst left, the lane drains at what the bucket refills after the island's other records, so on a dock or a
pile (an outcome of each member in contact at every control interval) most whole outcomes are replaced before they leave and the
one that leaves has waited seconds. Nothing is lost for the eye where poses are stated; but every tick between a replaced outcome's
stamp and its replacement's is a tick the replica's copy of the member is not the server's and never will be (the replica rolls
back only to the stamp of the outcome it gets). On the compact stream the state forms are reliable and stay in the operations'
lane, so the pile at 22 and 26 m is delivered in 25 ms - but the whole forms (a threshold, the member after a state form was let
go) wait as on the stated stream (20 m: 42 replaced, 18 never).

## Requested
The budget's owner, with the lead for the rules: (1) say whether a product link reaches burst 0 in a flight the product flies (the
window is 60 s of burst in any 600 s: a dock or a landing after a long flight) - if it does, these are the product's numbers;
(2) a bound on how long a whole outcome may wait before it is sent (an outcome of a member in contact replaced for seconds is the
member's whole state never sent), or the classes restated (a whole outcome of a member in contact in the operations' lane, as the
state forms are, or a floor of the outcomes' class that a dock's rate fits in), with the figures above as the case;
(3) nothing of the client changes for it: the client's comparison counts the replaced ticks (`outcomeReplaced`, a ceiling per
flight) and does not settle a tick an outcome not yet delivered will change (request netcode-client-16).

## The lead's decision (2026-12-15, 15:25Z) on builder 20's proposal

Builder 20 could not measure it on the product's shard (its pile flight under the budget's tap did not end in 43 minutes)
and proposed from the code and the figures above. Decided:

1. WHAT ENDS OR CHANGES WHAT A MEMBER IS, IS A RECORD. The last outcome of a member before the island's word on it goes
   null (the end of a following: builder 20's `closing`), and every outcome that changes a member's structure (a weld, a
   break, a removal - whatever the compact stream already sends as a state form), is reliable and in order: kept in the
   operations' lane, never replaced by a later outcome, never let go by the backlog rule, paid as a carried input is
   (bucket, then the structure's reserve, then the loan, then forced past the loan's cap), leaving in the flush of its
   offer. BUILD (a) AS PROPOSED, and say for each kind of whole form that exists today ("a threshold", "the member after a
   state form was let go") whether it is a record by this sentence or a position; a kind you cannot place is a question
   to me with its smallest flight, not a guess.
2. WHAT ONLY SAYS WHERE A MEMBER IS NOW, IS LATEST-WINS AT THE FLOOR, as proposed (b); the floor is not raised (c): no
   share of 6 kB/s carries a whole member per control interval for every member in contact, and the rules' budget is the
   product's hosting cost.
3. WHAT A PILOT SEES MEANWHILE IS BOUNDED BY THE COMPACT STREAM, NOT BY THE BUDGET: on it the state forms are small and
   reliable and the same pile is delivered in 25 ms. The stated stream cannot afford an age bound and gets none. The
   product's default for that stream (`COMPACT_OUTCOMES`, `WITHHOLD_POSES` on: two lines of server/config.ts and a test)
   was refused to its builder by the session's permission system and waits for the project's owner; NOBODY MAKES THAT
   COMMIT ON A BUILDER's BEHALF. Until then every figure for this request is stated for both streams, and the product's
   line is the compact one's.
4. THE LINES, flown on the product's session layer with the burst spent, both streams: every record of (1) delivered,
   in order, within one flush of its offer (0 replaced, 0 never sent); on the compact stream the oldest position of a
   member in contact with the session's own craft that the replica draws is no older than 250 ms at the pile and at the
   two-pilot dock (the client's `outcomeReplaced` ceiling restated from its measure); the lander that stood 82.3 m off in
   the client's flight is within a metre at every drawn frame on the compact stream. A line not met is a finding with its
   flight, not a wider number.
5. THE MEASURE MUST END: a flight under the tap that does not end in ten minutes is cut down (a shorter watch, the dock
   before the pile) until it does, and the reason it did not end is found before any figure is believed - a pile that
   runs 43 minutes on the product's shard and seconds on the harness is itself a finding about the shard.

## 2026-12-15, server-persistence builder 21: points 5 and 1 done, point 4 flown in part

POINT 5 - WHY THE PILE DID NOT END: NOT THE SHARD. Builder 20's own summary (out/scratch/server-persistence/b20/burstSummary.ts)
read the first break on the world's up-time (about 1,170 ms) while the budget stamps every record with the gateway's WALL clock
(`ServerDriver` ticks its session with `wallMs()`; the rig's is 1.9e12 ms + up-time): its loop "second by second from the first
break" ran some 1.9e9 turns, whatever the watch. The flight itself, on the product's shard behind the product's gateway under the
tap (b21/pileCut.test.ts, c5ea09fc's export): 3.5 s of wall time for the world's 46.2 s with a 45 s watch (the shard's passes
1.8 s of it), the harness's own server 2.0 s; builder 20's test unchanged on its commit 8add94dd: the flight to the world's 24 s
in 2.9 s, then the summary for minutes (stopped). With that one line read on the budget's clock (b21/b20pileWall.test.ts) it
ends in 1.5 minutes with the export.

POINT 1 - BUILT, f9cb3138 (proven before its commit; src/net/session/budget.ts "RECORDS AND POSITIONS", server.ts `RECORD_KINDS`,
`setClosing`, server/shard/closing.ts). EACH KIND OF WHOLE FORM PLACED:
- "A THRESHOLD" (an outcome that names a kind): A RECORD when the kind changes what the member is - `partDestroyed`,
  `jointBroken` (a break), `crewLost`, `chuteFailed`, `splashed` (a decision about its own state), `asleep`, `awake` (its hold:
  held on the body or released; the island tells these at their tick for that reason); A POSITION when it names only
  `touchdown` or `splash` (events that change nothing of the member, src/sim/island api.ts).
- "THE MEMBER AFTER A STATE FORM WAS LET GO" (the island told `replicaLost`, its next outcome whole, no kind): A POSITION - it
  says where the member is, wholly; it is a record only when it is also one of the others.
- THE FIRST OUTCOME OF A VESSEL A SPLIT MADE (within a control tick of the split): A RECORD (what the break made of the piece).
- THE END OF A FOLLOWING (the last outcome before the island's word `contactTolerance` goes null, read by the shard where the
  islands are stepped and told before each frame; one that already waits is promoted): A RECORD.
- A CONTACT's DIFFERENCE BEYOND THE TOLERANCES (no kind, the member in contact): A POSITION.
A record leaves in the flush after its offer (bucket, reserve, loan, forced past the cap with what must precede it); a waiting
position of its member goes before it (the record is the member later).

POINT 4 - FLOWN AGAIN ON 3f2d6b4e's EXPORT (b21/p4b-3f2d6b4e.lines; the pile as below; THE TWO-PILOT DOCK = the client's
tests/unit/client/docking.test.ts "Ann's ferry on Bob's station" with NET_SERVER=rig, the burst and the structure reserve spent
in each account; the picture cut at `Bot.handed`):
- THE RECORDS, BOTH STREAMS, PILE AND DOCK: 0 later than the flush after their offer, 0 never sent, 0 replaced, 0 out of order
  among a member's own (one record of the own craft passed another member's in the stated pile: the own craft's rule). MET.
- THE OLDEST POSITION DRAWN, COMPACT: the dock - Ann 108 ms (90th 75), Bob 475 ms (a WHOLE form of Ann's ferry stamped
  ..5136; 90th 108); the pile 1,125 ms (a state form; 90th 825). NOT MET at the pile nor for Bob at the dock: the compact pile
  offers 18.5 kB/s of outcomes in a second that has any (48.4 kB in the busiest) against 6 kB/s with no burst and no reserve -
  the loan stood at 38.9 kB, 22 records waited for its cap, 29 state forms were let go; the dock's Bob forced 39.5 kB of
  records and what preceded them (the loan 73 kB). Stated: pile 2,225 ms, dock Ann 2,642 / Bob 7,442 ms. A FINDING FOR THE
  LEAD: at burst 0 the compact stream's state forms of a pile exceed the sustained rate three times over.
- THE LANDER: WITHIN A METRE WHILE THE SESSION IS HANDED THE ISLAND - 0.042 m (compact), 0.049 m (stated); the 82.317 m at tick
  ..7064 is AFTER the pilot's craft was gone (the island handed through ..6783): the picture's own prediction of a wreck the
  stream no longer tells, not the budget's. MET.
First flights (c9bffb34's export), kept for the record:
- THE RECORDS: stated stream 7 (1 named after its offer), compact 1 (named after its offer): 0 later than the flush after their
  offer, 0 never sent, 0 replaced; across members one record of the own craft passed another member's (the own craft's rule).
- THE OLDEST POSITION DRAWN of a member in contact within 30 m of the own craft: stated 2,225 ms (90th 1,925), COMPACT 1,125 ms
  (a state form of Bob's lander; 90th 825 ms): THE 250 ms LINE IS NOT MET ON THE COMPACT STREAM AT 20 m - a finding: at burst 0
  with no reserve the pile's state forms (200 in 8 s, 29 of them let go by the backlog rule) wait in the operations' lane for
  the bucket once the loan is at its cap. (The client's own measure at 20 m compact said the same: p90 792 ms, 18 never.)
- THE LANDER 82.3 m OFF: 82.317 m at tick ..7064 ON BOTH STREAMS - after the server had stopped handing the session the island
  (the pilot's craft gone; what the picture draws then is its own prediction, as the client's harness says of it): not the
  budget's; the measure is cut at `Bot.handed` in its next flight. NOT FLOWN YET: the two-pilot dock (its filter was split by the
  gate's command line).

## The lead's decision on builder 21's finding (2026-12-15, 16:55Z): at burst 0 a pile's state forms exceed the rate three times over

ACCEPTED AS BUILT: point 1 (records: 0 late, 0 never sent, 0 replaced, in order) and the placing of every whole form; the
lander's line (0.042 m while the island is handed; the 82.3 m was the picture's own prediction after the craft was gone).

THE 250 ms AGE LINE IS WITHDRAWN - an age is not a fault of the picture: the replica predicts between positions, and the
client's own word for the dock at burst 0 was "within millimetres". THE SUSTAINED RATE STAYS 6 kB/s AND THE BURST AS IT IS: a
pile of a dozen craft at a spent burst is the rare double case, and its far pieces may be a second old. In the age line's
place, WHAT A PILOT SEES, flown with the burst spent on the compact stream (the stated stream's figures beside them):
(a) THE OWN CRAFT is never late: its records and positions leave in the flush after their offer (state the measure).
(b) WHAT IS DRAWN OF A MEMBER IN CONTACT WITH THE OWN CRAFT is within 0.05 m of the server's at that tick at the two-pilot
    dock, and within 1 m at the pile for members within 30 m of the own craft - the DISTANCE between the drawn and the
    server's, at every drawn frame, not the age of the last position.
(c) AMONG POSITIONS THE BUDGET SERVES THE NEAREST TO THE OWN CRAFT FIRST: say that it does, with a case (two members, the
    far one's form offered first).
(d) WHEN THE CONTACT ENDS THE PICTURE IS THE SERVER's WITHIN A SECOND: every state form that was let go is superseded by a
    later whole form of its member - 0 members left stale; the case holds the time.
A line not met is a finding with its flight. A rate window of its own for `resync` (review 2's finding 8, the part not
built) needs a rules field and joins the next protocol step's list; until then the seat window's two a second stands and
each is charged in full.

## 2026-12-15, server-persistence builder 22: the four lines flown (19:41Z)

FLOWN on 63d9e61b's export (which holds f9cb3138's records and the pad's booking, dbb12ed3), as builder 21's p4b flights were:
the pile from 20 m (burst 0) and the two-pilot dock (tests/unit/client/docking.test.ts "Ann's ferry on Bob's station",
NET_SERVER=rig, burst AND structure reserve spent), each on the stated and the compact stream (NET_CONTACT; THE SERVER's
DEFAULTS NOT CHANGED). The measure: out/scratch/server-persistence/b22/measure.ts (builder 21's, with (a), (b), (d) added);
the chain b22/chainM.sh; the lines b22/m-63d9e61b.lines, the whole b22/m-{pile,dock}-{stated,compact}-63d9e61b.json.

(a) THE OWN CRAFT NEVER LATE - NOT MET, A FINDING. Measured as the pilot gets it: each outcome of her own craft, OR A NEWER ONE
OF IT THAT REPLACED IT, leaves in the take (the flush) after its offer. Compact: the dock 111 of 124 (Ann, the longest 33 ms)
and 102 of 105 (Bob; one was never carried, neither it nor a newer one, before the flight ended); the pile 49 of 76, the
longest 633 ms. Stated: the dock 11 of 113 (Ann, the longest 1,267 ms) and 19 of 104 (Bob, 733 ms); the pile's first flight
counted only the outcome itself (4 later, 93 replaced while waiting). THE CAUSE IS IN THE BUDGET's OWN RULE, read, not yet
traced: an own POSITION is latest-wins like any position (a newer one takes its place AND ITS AGE, src/net/session/budget.ts
`offerOperation`), and with the burst and the reserve spent it waits for the loan's cap behind the records it must follow -
"never held behind another member's outcome nor for the bucket" holds for its records (0 late, below), not for its positions
at a spent loan. For the lead: is the own craft's POSITION a record of its pilot (one a flush, paid as a carried input), or is
a wait at the loan's cap acceptable for it? Not changed by me.
(b) THE DISTANCE DRAWN of a member in contact within 30 m of the own craft, at every drawn frame while the island is handed -
MET on both streams: the dock 0.0023 m (Ann) and 0.0033 m (Bob) on each stream (line 0.05 m); the pile 0.0417 m compact,
0.0487 m stated (line 1 m).
(c) THE NEAREST POSITION FIRST - MET, with its case (tests/unit/net/outcomeOrder.test.ts "THE NEAREST POSITION FIRST", in
63d9e61b): two members, the far one's position offered first, a budget that binds: the near one leaves first. WITHIN A ROUND
(`OUTCOME_ROUND_MS`, 100 ms): a form offered a round earlier keeps its turn (the lead's decision 1 (b) of 2026-12-01).
(d) THE PICTURE THE SERVER's WITHIN A SECOND OF THE CONTACT's END. The picture: from a second after each member's last report
in contact, 0.0000 m on every flight that has such frames (both docks, both streams; the compact pile). The records: the
compact pile let 29 state forms go, ALL 29 superseded by a later whole form of their member that left, the longest 1,100 ms
counted FROM THE LET-GO FORM's OFFER (an upper bound: the letting go comes later than the offer); the compact dock let 2 go
(Bob's budget), 1 superseded in 333 ms, 1 of the station (t-dock-tandem-2) never superseded by a whole form before the flight
ended - its picture all the same 0.0000 m. The stated stream lets none go (it has no state forms).
THE RECORDS (point 1, builder 21's line): 0 late, 0 never, 0 replaced on every flight (b22/m-63d9e61b.lines, the RECORDS lines).

## The lead's decision on line (a) (2026-12-15, 20:25Z): the own craft's latest position is paid as a record is

Builder 22's figures: (b), (c), (d) MET (what is drawn within 0.0033 m at the dock and 0.049 m at the pile; the nearest
served first; every form let go superseded). (a) NOT MET: on the compact stream the own craft's position, or a newer one of
it, left in the take after its offer in 111 of 124 and 102 of 105 at the dock and in 49 of 76 at the pile (the longest 633
ms); it is latest-wins and waits at the loan's cap once the loan is spent.

DECIDED: THE OWN CRAFT's LATEST POSITION IS PAID AS A RECORD IS - bucket, reserve, loan, and FORCED PAST THE LOAN's CAP -
and stays LATEST-WINS AMONG ITS OWN (a newer position of the own craft replaces an older one that has not left; nothing
of another member ever replaces it or goes before it). It is the one craft whose pilot is steering by what she sees: she
does not wait at a cap for it. Line (a) is then met as written: on both streams, at the dock and at the pile with the
burst and the reserve spent, the own craft's position or a newer one of it leaves in the take after its offer, every time;
say what it costs the other members' positions in the pile's busiest second (the oldest position drawn of a member within
30 m, before and after), and (b) to (d) again on the same flights.
