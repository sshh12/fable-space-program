# netcode-client: independent review 2

(The final copy. An interim copy was committed as 9d720364 while the last jobs stood in the gate's line; this one
replaces it: its addenda are filled, finding 2 is traced to its place, finding 5a is new.)

Reviewer: independent (built none of it; builds nothing). Begun 2026-12-08, cut off that evening by the account's spend
limit, finished 2026-12-15 on the same commit.

WHAT WAS REVIEWED. Commit `e8d0ce16f544` (builder 16's FINAL) and nothing after it: `src/net` (the wire's codec and session
layer), `src/client/net` (the client's session and predicting replica), their suites and harness (`tests/net/client`,
`tests/unit/client`, `tests/unit/net`). Every run is on the export of that commit, through the gate, class cpu
(`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=e8d0ce16f544 -- <command>`). The reviewer's
probes: `out/scratch/netcode-client-review-2/probes/` (git-ignored), run by `.../vitest.config.ts` (root: the export);
review 1's probes, copied unchanged, in `.../r1/`; logs in `.../logs/` (named with each finding).

## VERDICT

**NOT READY.** The replica is its server's island wherever the builders' own flights look, and the wire's codec held
against everything I threw at it. But three things a player meets, none of them in the builders' account, were found by
flights the package does not fly, and the proof "0 unexplained" stands on a comparison that skips most of a flown flight:

1. A SESSION THROWS IN EVERY FRAME, FOR GOOD, when the vessel its seat was taken in ceases to exist before its island comes
   to the seat's stamp: a second pilot who takes her seat in a mated pair inside a window of one to two frames around the
   other pilot's undock (finding 1; on the harness's server and on the product's shard).
2. A COMMAND A PILOT GIVES WHILE HER CRAFT CHANGES ITS ID (in the round trip after her own undock; in the lead after a
   hard dock) IS APPLIED BY HER SERVER AND REFUSED BY HER REPLICA, which is then not her server's island for the rest of
   the flight, and nothing counts it or asks: 254 to 1,131 settled control ticks unexplained by the package's own harness
   in four of six two-pilot docking flights of mine and in three of eight undocks, on both streams, on the harness and on
   the shard; traced to its place (finding 2).
3. A `resync` THE GATEWAY'S SEAT WINDOW DROPS LEAVES THE SESSION DEAF TO ITS OWN REPLICA FOR GOOD (finding 3).

WHAT WOULD CHANGE IT: findings 1, 2 and 3 cured, each with a case that flies what found it (a seat swept across another
pilot's undock; a toggle pressed every few control ticks through a two-pilot dock; three needs of the island inside a
second); and the comparison of finding 4 made to hold what it says (a member-by-member comparison at the ticks it skips or
explains, or a stated bound on each kind). Findings 5 to 13 are conditions or notes, not blockers; of them 5a (a pilot
whose neighbour warps away, and a pilot after a reconnect: review 1's own probes now end with the harness's own count
above zero where review 1 read 0) and 11 (the picture's clock stepping back at 300 ms with stalls) are the ones to settle
first.

KNOWN AND OPEN, SEEN AGAIN, NOT THIS VERDICT'S SURPRISES: lead-25 (the frame rule's uncovered input: on the shard it is not
"one in nine" - finding 12); the rate change at the tick it is decided (one island asked for at the return to 1x on the
shard, counted and asked: finding 9); contact-docking-19 (not flown: see "not looked at"); the browser batch (class gpu:
not mine to fly).

## How the checks were run

- The builders' lines first, as they run them (`base.sh`), then probes of my own, most of them several to a gated job
  (`bundle.sh`, `kjobs.sh`: one vitest run, a worker a probe file, each file its own stream and server) because the gate's
  line was long (a cpu job waited twenty to forty minutes behind the quiet GPU jobs on both days).
- THE STRICT LAYER (`probes/strict.ts`): beside the harness's own comparison (`Bot.compare`), at the same moments and on the
  same settled line, it keeps the server's island bytes of every tick the server hashed and, for every tick the harness
  does not count as equal - the ticks it skips as `queued` and the ticks it explains - DECODES BOTH ISLANDS and compares
  member by member (`Island.replicatedMember`): equal; in contact (against `Island.contactTolerance`, read at the server);
  resting (which paths differ beside `restTimer`); or FREE (no rule excuses it). It also counts the server's hashed ticks the
  comparison never visited.
- A FRAME THAT THROWS is caught by the probes, counted with its stack, and the flight goes on (`dockAwk.test.ts` `guard`).
- FOUR THINGS OF METHOD TO KNOW: (a) nine four-line scratch files (`probes/mut*.test.ts`) were first written by a shell
  loop, and on the last day one extension of my own `probes/strict.ts` (the lights trace) by a node script, and not with
  the Write and Edit tools (slips of mine, twice; no file of the repository was touched so); (b) on 2026-12-15 the
  export of the commit, six days old, was deleted under my first job by another agent's `at-head` (its clean-up of exports
  older than twelve hours): that job's nine failed files are the tool's, the job was flown again on a fresh export;
  (c) my detector of "a vessel drawn going back" read vessel objects the session hands again and found nothing in the first
  sixty runs: those zeros are void; the corrected detector's numbers are the ones stated (finding 11); (d) one job (`K5`) was
  queued about a minute before the one before it had ended (I read a wait's bound for the job's end): for that minute two
  jobs of mine were at the gate, one running and one waiting, against the rule of one. No job was cancelled, none ran
  twenty minutes (the longest 7.3 minutes), none ran ungated.

## Findings, most severe first

(1 a blocker; 2 and 3 major; 4 major for the proof; 5 and 5a major for the law and nothing for the eye; 6, 7, 10 and 11
minor; 8, 9, 12 and 13 right, or notes. The numbers are as first written and cited: 10 and 11 stand after two notes.)

### 1. A SESSION THROWS IN EVERY FRAME FOR THE REST OF ITS LIFE WHEN ITS SEAT'S VESSEL IS GONE BEFORE THE SEAT IS APPLIED (blocker for two pilots at a dock: the second pilot's client is dead, `seated` true, the link online)

- What was flown (`dockAwk.test.ts`, case `enter`; logs `K1.log`, first seen in `A1.log`; flown again on the fresh export,
  `K5.log`: the same three offsets, 443, 446 and 444 of 570 frames): the mated pair of
  tests/unit/docking/dockSession.ts, Ann at the helm behind 150 ms. Ann gives rcs, sas, control point, arm and undock at one
  control tick; Bob's `attach` to the pair is given from 150 ms before to 350 ms after that instant, a frame apart.
- What happens, ON THE HARNESS'S SERVER at +66.7 ms (one offset of 31), ON THE PRODUCT'S SHARD (the rig) at +100 and +125 ms
  (two of 21, steps of 25 ms): the attach is answered OK; THE SERVER'S DIRECTORY SEATS BOB IN ANN'S FERRY (`the seats on the
  server: ann t-dock-tandem, bob t-dock-tandem`) while the island holds no seat of his; and his session:
  `bob: *** 443 OF 570 FRAMES THREW, the first at 2613 ms, the last at 9980 ms: TypeError: Cannot read properties of
  undefined (reading 'id') [NetSession.departureOfOwn (src/client/net/netSession.ts:1401:41) < NetSession.syncRoster (:1356)
  < NetSession.took (:1430) < NetSession.advance (:1064)] (the session then: activeVesselId a~t-dock-tandem~112588898261,
  seated true, the replica's island at ..565 with members t-dock-tandem, t-dock-tandem-2; her seat there null)`;
  on the rig `446 OF 570 FRAMES THREW ... [PilotSeat.get vacant (src/sim/view/seat.ts:77:33) < PilotSeat.gone (:84) <
  PilotSeat.beforeStep (:251) < NetSession.advance (src/client/net/netSession.ts:1096:52)] (activeVesselId null, seated
  true ...)`. Before the first throw the same TypeError was met inside `entered` and taken for an island that cannot be
  read (`resyncs 1 ["... the island the server sent could not be read (Cannot read properties of undefined (reading
  'id'))"]`): the island was asked for again and the frames threw from then to the end of the flight (7.4 s later, when I
  stopped). At the neighbouring offsets the attach is seated in the station, or refused "The vessel is gone": right.
- The code's place: `NetSession.syncRoster` (netSession.ts 1345-1356) calls `departureOfOwn(island, held !== null ?
  held.vessel : this.active)` when the view is present, `activeId` names no member and `this.active` was never set (the
  seat's answer named the pair, which the undock had ended before the island came to the seat's stamp);
  `this.seat.beforeStep` (1096) is reached the same way. Nothing in `advance` holds a session whose seat is in no island.
- For a player: the second pilot's app throws in its frame loop from the first island on. It does not heal (the island sent
  again is the same island).
- What a cure must hold: (i) a session whose seat's answer names a vessel its island does not hold NEVER THROWS from
  `advance`, `snapshot` or `peek`: it ends in a stated state (not seated, said to the view), as review 1's finding 6 asked
  for the craft that is gone; (ii) a case that sweeps a seat across another pilot's undock AND a hard dock (the assembly's
  id is new too: not flown by me) a frame apart, on both servers, and holds that no frame throws; (iii) for the universe
  and the island, not this package: one answer to "where is Bob" (the directory says Ann's ferry, the island says nowhere).

### 2. A PILOT'S OWN COMMAND GIVEN WHILE HER CRAFT CHANGES ITS ID (her undock, a hard dock) IS APPLIED BY HER SERVER AND REFUSED BY HER REPLICA; THE REPLICA IS THEN NOT HER SERVER'S ISLAND FOR THE REST OF THE FLIGHT, COUNTED BY NOBODY AND NEVER ASKED ABOUT (major; the law "every settled control tick is the server's to the bit" is broken by ordinary input, and what differs is seen: the lights, the propellant)

- What was flown (`dockAwk.test.ts`, case `both`): the package's own two-pilot dock (undock, back away, capture, hard dock,
  stay, undock), with Bob at his station's helm pressing his lights every 3, 5 or 7 control ticks and his fine control now
  and then, and both pilots giving five commands at one control tick at the start. Six flights (`K1.log`, `K2.log`):

  | server, stream | links (Ann / Bob), Bob's lights every | the harness's own `different` (unexplained) | resyncs asked | what differs (strict layer) |
  |---|---|---|---|---|
  | harness, stated | 150 / 150, 7 ticks | Bob 254 (and 88 more called `afterMerge`) | 0 | Bob's `lightsOn`, `parts[].modules[].on`: 802 member-ticks |
  | harness, compact | 150 / 150, 7 | Bob 342 | 0 | the same lights |
  | harness, stated, 3 kB/s | 150 / 50, 3 | Bob 667 (42 `afterMerge`), Ann 5 | 0 | Bob: a FREE member's `r`, `v`, `parts[].resources[]` (propellant), RCS `firing`, `torque`: 2,504 member-ticks |
  | rig, compact, 3 kB/s | 150 / 50, 3 | Bob 1,131, Ann 18 | 0 | Bob: the same, 5,205 member-ticks |
  | harness, stated | 300 with stalls / 50, 5 | Ann 336, Bob 0 | 0 | no member: the island's own items only (which, was not decoded in that flight) |
  | rig, stated | 150 / 50, 5 | 0 / 0 | 0 | none |

  The first line's start: `bob: ... UNEXPLAINED 254 ["i2@112588905504", ...], queued 1415, atOperation 95, inContact 250,
  ... afterMerge 88`, the dock at ..905236; on the compact stream `UNEXPLAINED 342 ["i2@112588905252", ...]`. ANN'S REPLICA,
  WHICH HEARS BOB'S LIGHTS AS CARRIED INPUTS, STAYS THE SERVER'S (0 unexplained; `carried inputs heard 312, applied 294,
  queued 281, unframed 15`): two pilots look at one craft and see different lights, for the rest of the flight.
- THE CAUSE, TRACED (`strict.ts` with `STRICT_LIGHTS`: the server's takes of every command and its lights beside the
  replica's own inputs; `K6.log`): THE SESSION NAMES THE VESSEL OF AN OWN COMMAND BY THE ID HER PICTURE HOLDS WHEN SHE
  PRESSES (`seatCommand`, src/client/net/netSession.ts 2284-2287: `vesselId: id`, the `activeId` of that frame); THE SERVER
  NAMES IT BY THE CRAFT HER SEAT IS IN WHEN IT TAKES THE INPUT (the wire's command names no vessel). The two are one craft
  under two ids for as long as a change of the craft's id has happened at the server and is not yet on her picture: her
  own undock (shown only at the server's answer) or a hard dock (made by the server's contact). A press in that gap is
  applied by the server and refused 'No vessel' by her replica's island (src/sim/island/island.ts 3834-3842), and the
  answer she gets names neither the vessel nor the outcome.
  The undock, on the rig: `TAKEN with the island at 898748: ann's undock for "a~t-dock-tandem~112588898261" stamped 898760
  (seq 35)` ... `TAKEN with the island at 898772: ann's lights for "t-dock-tandem" stamped 898784 (seq 38): accepted` /
  `THE SERVER'S "t-dock-tandem" has lights false from 898785`; in her replica `#38 lights for
  "a~t-dock-tandem~112588898261" given 898783 stamp 898784 answered ok null`; and `runs ... with her lights not the
  server's: 898785..899941 (1157 visited, TO THE END)`.
  The hard dock, on the harness (the flight of the table's first line): the assembly is made at ..905236; `TAKEN with
  the island at 905241: bob's lights for "a~t-dock-tandem~112588905236" stamped 905249 (seq 277): accepted` / `THE
  SERVER'S "a~t-dock-tandem~112588905236" has lights false from 905250`; in his replica `#649 lights for
  "t-dock-tandem-2" given 905248 stamp 905249 answered ok null`; `905252..906200 (464 visited, TO THE END)`.
  An odd number of presses in the gap leaves a toggle wrong for good; an even number leaves it wrong between them (`two
  pilots, Ann at the helm presses every 5 ...: runs 898777..898784 (8 visited)`). A switch that is SET and not toggled
  (fine control, SAS, RCS) would be lost the same way and stay wrong until it is set again. WHETHER THAT IS the third
  and fourth lines' propellant and pose WAS NOT TRACED: the fourth, flown again with the trace, has no light wrong at
  any tick and Bob's craft off in `r` and `v` (5,205 member-ticks), `parts[].resources[]` (4,485), RCS `torque` and
  `firing`, with `UNEXPLAINED 1131` again.
- The same flight with other periods (`dockAwk.test.ts` case `toggle`, `D_VARIANT`; two pilots, Ann at the helm, her own
  undock at 3 s; `K5.log`, `K6.log`), the harness's own `different` for Ann and the run of her lights wrong:

  | her lights every | harness, stated | rig, compact |
  |---|---|---|
  | 3 control ticks | 0 (a run of 8 visited ticks at the end) | 0 |
  | 5 | 0 | 0 (a run of 8 visited ticks, then right) |
  | 7 | 0 | 789, to the end (flown twice: 789 both times) |
  | 11 | 462, to the end | 933, to the end |

  Bob, who hears her presses as carried inputs, is the server's in all eight. With ONE pilot (no second replica, the same
  undock) `UNEXPLAINED 2` and a run of 6 to 12 visited ticks, then right, at 7; a run of 8 on the rig at 5; nothing at 3.
- Why the package did not see it: no case presses a toggle twice; and where the difference lay under `queued` or
  `afterMerge` the harness did not look (finding 4).
- What a cure must hold: a pilot's own command applied by her replica to the craft, and with the outcome, her server
  applied it to, however many are in flight and whatever became of the vessel's id between her press and the server's
  take; a case that presses lights, fine control, SAS and RCS every few control ticks (several periods: the fault is one
  of parity) through the two-pilot dock and through the pilot's own undock, on both streams and on the rig, with the
  replica the server's by MEMBER at every settled tick (the `queued` ticks included); and a difference of this kind
  COUNTED and ASKED ABOUT by the session itself (today nothing in the product compares a member's switches with its
  server's: `islandSlow` holds resources and temperatures on a grid, a pose holds a pose; finding 10's lost carried
  input is the same gap).

### 3. A `resync` THE GATEWAY DROPS LEAVES THE SESSION DEAF TO ITS OWN REPLICA FOR GOOD (major: every later difference is followed silently, the link 'online')

- The code: the session layer's server half admits a `resync` through the account's SEAT window (src/net/session/server.ts
  574-579: "as dear as an attach"; `limits.seatRequestsPerSecond` = 2) and answers a dropped one with a `rateLimited` that
  names no request (`noteDrop('seat', 1, [])`); the client's machine acts only on that message's `ids`
  (src/net/session/client.ts 518-526); `NetSession.askResync` (src/client/net/netSession.ts 1484-1510) sets `resyncWaiting`
  when it asks and clears it ONLY when an island enters (1813, 1848); while it is set every later need is dropped with no
  count (`if (this.resyncWaiting || this.client.phase !== 'online') { this.replica.needsResync = null; return; }`), and the
  hidden-tab rule (1053) does not ask either. The same branch drops, uncounted, a need that arises while the link is not
  online.
- The run (`resyncDrop.test.ts`: one pilot coasting, the replica's own flag raised as soon as the island of the need before
  has entered; `A1.log` on the harness, `K2.log` on the rig, the same lines):
  `need 3 at +133 ms: asked 2 -> 3, islands entered 3 -> 3 (NONE in 1.5 s), the flag now null, rateLimited heard 0 -> 1,
  link online, seated true` / `need 4 (6 s after the last): asked 3 -> 3, islands entered 3 -> 3 (NONE in 3 s), the flag
  now null` / `after a page stall of 5 s (longer than the ring: the session's own rule asks for the island): asked 3 -> 3,
  islands entered 3 -> 3`.
- How a player gets there: three needs of the island inside one second (the stated stream asks twice in a row in a staging
  break-up at a short round trip: seed 1062 of my sample, 2 at 0 ms; review 1 counted two and three); or a seat request and
  two needs. Rare; permanent when it happens.
- What a cure must hold: a need of the island is never forgotten while the session flies: a dropped request is asked again
  (the `rateLimited` answer says when), a wait for an island ends, and a need that arises while one is awaited or the link
  is down is kept; a case with three needs inside a second, on the product's gateway.

### 4. "0 UNEXPLAINED" IS REACHED BY A COMPARISON THAT SKIPS MOST OF A FLOWN FLIGHT AND EXPLAINS BY THE TICK, NOT BY WHAT DIFFERS (major for the proof; with findings 2 and 5 it hid two real differences)

What the harness counts as explained (tests/net/client/harness/world.ts 463-497, server.ts 378-400): `queued` (the server's
island or the replica's holds an input in its queue: SKIPPED before any comparison); `atOperation` (the replica's own log
holds an operation of that stamp); `resting` (ANY member's `restTimer > 0` on the server); `inContact` (ANY member under a
contact tolerance); `atEnter`; `afterMerge` (position and velocity of the members within bounds: nothing else is read).
`compared` is counted before the comparison, and NO CASE BOUNDS A KIND FROM ABOVE (`queued`, `resting`, `atOperation`,
`atEnter` are asserted nowhere; `inContact` only `> 0` in docking.test.ts 381 and `== 0` in the solo flights), so
"compared > 50, different 0" holds when every tick differs and is explained. Measured with the strict layer:

- THE SKIPPED PART. The ascent at 150 ms (`A1.log`): `the server hashed 33933 ticks ...; visited 33782; equal 3521; queued
  (skipped by the harness) 30261 [server's queue 30261, own 12996]` - THE HARNESS COMPARES 10 % OF THE ASCENT'S TICKS (on
  the rig 6,623 of 70,173); the touchdown 44 % (13,132 of 29,925; rig 26,353 of 58,335); the two pilots 87 % (3,202 of
  3,692). `hashes.queued` is in no flight's line or report: "419,991 settled control ticks" is the part that was looked
  at, and the part is not stated. (The pilot's lever samples wait in the server's queue for their stamp at nearly every
  tick of a flown flight.) What the strict layer found at the skipped ticks of the solo flights: NO MEMBER DIFFERS
  (`island items only 30160`; the 4 or 5 ticks with a member differing are the pilot's own stagings at their stamp tick,
  the replica's state of the tick taken after the command and the server's hash before it). So the law HOLDS there in the
  solo flights - by my comparison, not by the package's - and it is exactly where finding 2's difference lay unseen
  (`queued ... A MEMBER DIFFERS 266` for Bob).
- `resting` HIDES A LANDER THAT IS NOT THE SERVER'S: finding 5.
- `inContact` IS NOT "HELD TO THE TOLERANCES". The package's own two pilots, stated (`A1.log`): `inContact 401 (...
  contact beyond tolerance 334 ...)`, `atOperation 85 (... contact beyond tolerance 94 ...)`: of some 800 member-ticks in
  contact, 334 are beyond the tolerance the server's island names for the member (`Island.contactTolerance`: 0.0002 m,
  0.0002 m/s) - in VELOCITY (`"t-dock-tandem" in contact is 6.261e-5 m, 4.544e-3 m/s from the server's (tolerance 0.0002
  m, 0.0002 m/s)`), twenty times; positions are within it (at most 1.3e-4 m). On the rig 700 to 741 of 886. On the compact
  stream 84 to 98 of 297 to 341. Nobody holds the velocity; `Bot.grind` holds positions, counted and not asserted, and
  leaves the pilot's own craft out. And at 7 or 8 of those ticks the two craft differ in RCS `firing`, propellant
  (`parts[].resources[]` 398.86915 against 398.86941 kg), `sas.integral`, `appliedControls`.
- `afterMerge` READS POSITION AND VELOCITY ONLY: the assembly of the builders' flight differs for its 8 (rig 17) ticks also
  in `parts[].resources[]`, `parts[].modules[].levels[]`, `sas.integral[]` and the parts' placement; and in finding 2's
  first flight 88 ticks at which Bob's lights are not the server's are called `afterMerge`.
- A TICK IS NEVER COMPARED WHILE AN INPUT OF THE PILOT'S STAYS UNANSWERED, AND THEN LEAVES THE RING UNCOUNTED: in my
  `jump` flights (the island put behind, brought back, the pilot's one key onto the live clock, a second pilot's seat taken
  around it: 13 offsets on each server) the harness compared 2 ticks in thirteen seconds (`compared 2 ... strict: server
  ticks in span 71, visited 45`). Those flights show that nothing threw, both sessions sat, nothing was asked or reversed;
  THEY DO NOT SHOW that the replica is the server's island through a jump with a seat taken in it.
- AN OUTCOME THAT NEVER REACHES THE REPLICA LEAVES THE LINE AT 0 (`tamper.test.ts`, the 5th state-form outcome of a
  staging break-up dropped, or its blob garbled or cut, compact stream, `K2.log`): `resyncs 0 ..., harness: compared 432,
  UNEXPLAINED 0, ... queued 585; strict: ticks with a member no rule excuses differing 420` against 194 in the same flight
  untouched (the 194 are members whose outcome is pending, which the island's law excuses and my layer does not tell
  apart: the 226 more are the tamper's). Nothing throws; nothing is asked; the harness says 0.
- UNDER WARP THE COMPARISON VISITS A PART: finding 9 (2,420 of 6,297 hashed ticks).
- IN FAIRNESS: where no kind applies, the harness counts rightly, and it is the harness that showed findings 2 and 5a
  and finding 10's lost input (`different` 254 to 1,131, 181 and 263, 296). It is not blind. It is not flown where these
  lie, and where a kind applies it explains by the tick: with `opAt` made to answer true (every differing tick called
  `atOperation`) 211 of 213 cases of the package still pass, and with no pose ever taken 203 of 213 (the mutations, at
  the end).
- What a cure must hold: the comparison says, per flight, how many ticks it skipped and why, and holds at the skipped and
  explained ticks what the law says of them (free members and members with no outcome pending to the bit; a member in
  contact within its tolerance in position AND velocity, or the tolerance restated to what is kept; a resting member
  differing in its timer alone); a kind has a bound a case asserts.

### 5. A LANDED CRAFT IS NOT THE SERVER'S FROM THE TICK THE SERVER STOPS INTEGRATING IT (major for the law, nothing for the eye: 2 mm; hidden as `resting`)

- The package's touchdown flight at 150 ms, on the rig (`K2.log`; the same counts on the harness at 150 and 50 ms,
  `A1.log`): `resting 275 (... rest with more than the timer 94 ...)`; `RESTING WITH MORE THAN THE TIMER: {"ticks":94,
  "first":112624182072,"last":112624182748,"drMax":0.00206,"dvMax":0.00113,"stepsMost":-750, "firstSample":"...
  \"meridian-lunar\": parts[].modules[].shutdownAge 1.9999999999999953 | 2.6166666666666600; parts[].modules[]
  .compression[] 0.0997 | 0.0979; r.x -523458.2584 | -523458.2588; v.x -4.41527 | -4.41567 ...", "timerOnlyFirst":
  112624181758,"timerOnlyLast":112624181938}` and `cannotRail 728`. For the first second and a half after the touchdown
  the lander differs from the server's in its rest timer alone, as the kind says. FROM THEN TO THE FLIGHT'S END (5.6 s) THE
  REPLICA GOES ON STEPPING A CRAFT THE SERVER HAS STOPPED INTEGRATING: 750 steps more, the engine's shutdown age 0.62 s
  on, the legs' compression, the temperatures, 2.06 mm and 1.13 mm/s off. The replica cannot follow the schedule there
  (`schedule.cannotRail`: "counted", asserted by no case) because its craft never fell asleep: a predicting island does not
  decide that threshold outcome, and it was not told.
- The package's flights end five seconds after the touchdown. FLOWN ON (`relaunch.test.ts`: the touchdown, a stand of ten
  seconds, four seconds of full throttle, eight of coast; the harness stated and the rig compact, `K5.log`): the difference
  lasts as long as the craft stands and does not grow in distance (`RESTING WITH MORE THAN THE TIMER: {"ticks":126,
  "first":112624182076,"last":112624183864,"drMax":0.00206,"dvMax":0.00109,"stepsMost":-1866 ...}`: 14.9 s, the replica
  1,866 steps on, `cannotRail 1449`), AND ENDS AT THE LIFT-OFF: one tick at the craft's waking is called `atOperation`
  (`i5@112624183868 "meridian-lunar": ... r.x -523524.33991 | -523524.34063 ...`), and from the next every compared tick
  is equal through the burn and the coast (`after 4 s of full throttle: compared 13327, UNEXPLAINED 0`; `8 s after the
  engine was closed: compared 14010, UNEXPLAINED 0`; at the skipped ticks `island items only`, no member). So nothing of it
  reaches a flight: it is a standing craft's own, 2 mm and a client that integrates a craft its server lets rest for as
  long as it stands.
- What a cure must hold: a craft the server lets rest is the server's craft in the replica at every settled tick after it
  (the outcome told, or the rule a replica can follow); the flight goes on past the landing (a stand, a lift-off) with the
  comparison by member.

### 5a. REVIEW 1'S OWN PROBES NOW END WITH THE HARNESS'S COUNT ABOVE ZERO IN TWO FLIGHTS THE PACKAGE DOES NOT FLY: A PILOT WHOSE NEIGHBOUR WARPS AWAY, AND A PILOT AFTER A RECONNECT (major for the law, nothing for the eye; counted by nobody, nothing asked)

- THE NEIGHBOUR'S WARP (`r1/edges.ts` C, unchanged: two pilots 80 m apart in orbit at 150 ms; Ann warps to 3x, returns,
  to 10x, returns; `logs/r1-edgesC.log`; with the strict layer `edgesStrict.test.ts`, `K5.log`, `K7.log`): `BOB: link
  online; corrections 2 (largest 0.001 m), ... resyncs asked 0 [], islands entered 1 ...; hashes 181 of 234 differ`.
  Review 1 read "0 hashes differ" there on 84656e5a. What differs is BOB'S OWN CRAFT, from tick ..036512 (Ann's first
  warp is asked 2.7 s into the flight) to the last tick compared, sixteen seconds on: `afterMergeOrDifferent 181 (a free
  member differs 181 ...)`; `STEP COUNTS (server | replica) first: i3@112624036512 "meridian-lunar-2" stepCount 279 |
  283, 6.71e-4 m apart, mode rails | rails; last: i3@112624038416 "meridian-lunar-2" stepCount 279 | 283, 4.70e-38 m
  apart, mode rails | rails`. When his neighbour left his island the server put his craft on its rails; his replica had
  integrated it four steps further before it followed. The position is put right by a correction (0.67 mm); the step
  count, the temperatures and the air data (`parts[].temps[] 289.99920741977917 | 289.99919605668492`, `aero.*`) stay
  the replica's own for good; `schedule.beyondRing 724`, `slowChecked 2, slowDiffered 0`; nothing is asked.
- AFTER A RECONNECT (`r1/edges.ts` A: the link cut for nine seconds in a burn; `logs/r1-edgesA.log`): `hashes 263 of 471
  differ`: every compared tick after the resume. No member differs (`afterMergeOrDifferent 263 (... island items only
  263 ...)`); what does (`STRICT_ITEMS`: the two decoded islands walked as values): `"seats<>.latchOpenTick":
  "i2@112624036392: 112624036390 | null"`: the server's island holds, in the pilot's seat, the tick at which the latch
  of the outage was opened; the replica's island never has it, and it is in the island's hash. (The walk's other path,
  `policy.name`, is my decoder's counter and no state.)
- For a player: nothing seen. For the law and its proof: settled control ticks that are not the server's to the bit, in
  free flight, which no kind of the harness explains, in flights the package's suite does not hold (review 1 flew them;
  nothing since). The first is finding 5's matter in orbit: a member the server moves between integrating and its rails.
- What a cure must hold: a member the server moves onto its rails or off them is the server's member in the replica at
  every settled tick after the change, to the bit; an item of the island that is in its hash reaches the replica, or is
  not in the hash; and both flights held by a case with `different == 0` after the event (a second pilot warping away
  and back; a reconnect in a burn).

### 6. THE STATED STREAM'S STAGING RESYNC: THE BUILDERS' CAUSE IS RIGHT AND WIDER THAN THEIR WORDS; THEIR HARNESS'S COUNT OF IT READS 0 WHERE IT HAPPENS (minor; "for the user's decision on the server's two defaults": what the default costs is below)

- Two more traces (builder 16's probe, copied: seeds 1170 and 1080 of my sample, both at 0 ms; `logs/resync-1170.txt`,
  `resync-1080.txt`). 1170 is their case (the split's key of ..881 a pass before the outcomes of ..884). 1080 IS NOT A KEY
  AND NOT A SPLIT: `16000.0 got delta @..181 poses of slots [0,1,...] (meridian-lunar, ..., meridian-lunar~les, ...)`,
  `16033.3 got op outcome meridian-lunar @..184`, `outcome meridian-lunar~les @..184`: A DELTA states THE PILOT'S OWN CRAFT
  (1.357 m/s off) and the escape tower it had jettisoned (1.748 m/s: beyond the bounds, the island asked for) one pass
  before the outcomes of their collision. So: any frame of the tick at which a contact changed a member's velocity,
  the own craft's included, overtakes that contact's outcome by a pass on the stated stream.
- `outcomeOrder.overtaken` (the harness's count of "outcomes that arrived after a frame had stated their member") is 0 in
  11 of the 16 runs that asked (1056, 1080, 1128, 1146, 1152, 1170, 1188, 1200, 1218, 1236, 1242): the island is replaced
  before the outcome is heard, so the count misses the very fault it names.
- WHAT THE STATED DEFAULT COSTS A PILOT AGAINST THE COMPACT ONE (seeds 1000 to 1251, each stream, `logs/rev-*-1000.jsonl`):
  the island asked for 17 times in 16 of 84 staging runs against 0; 133 of 4,628 outcomes heard after a frame had stated
  their member (by up to 157 ticks) against 0 of 4,707; the largest correction of a staging run without stalls: median 0
  on both, 90th percentile 1.82 m against 0.05 m (seven runs between 1.8 and 5.4 m at 50 to 300 ms where the compact
  stream has under 5 cm); RESYNCED 2 against 1. No reversal on either. With finding 3 behind it, the stated stream is also
  the one way I found to three needs in a second.
- WHAT IT BUYS, measured once (finding 10): an outcome or a split that never reaches the replica is found by the next
  stated pose 13 to 16 ticks later and the island asked for; on the compact stream it is never found. No flight of the
  package needs the stated poses to read 0 (the mutations, at the end).
- IS "A KEY OVERTAKES ITS OUTCOMES BY 3 TICKS" THE WHOLE OF IT: no. It is any frame, a delta as well as a key, of the
  tick of a contact that changed a member's velocity, the pilot's own craft included; all 17 asks of my sample read "a
  pose out of the correction bounds", and I found no ask of another cause on the stated stream in a staging.

### 7. THE RING'S "184 STATES" IS THE BOUND OF AN ISLAND ON RAILS; AN ISLAND THAT INTEGRATES HOLDS 200 AT 1x AND 479 AT 4x (minor: bounded, 2.6 times the stated bound; no path grew it without bound)

`warpRing.test.ts` on the rig, 150 ms (`K2.log`; one pilot in `qa-leo`, eight seconds a phase): coasting `ring most 109
states` at 1x, 187 to 189 at 2x to 4x (the bound 184 is asserted at 1, 1,000 and 10,000,000x only), 180 to 184 at every
rate the orbit grants above (5x to 100x; the low orbit grants no more); WITH THE THRUSTERS FIRING `ring most 200 states` at
1x, `296` at 2x, `386` at 3x, `479` at 4x (`held {"ring":466, ...}` steady; on the harness's server, `K5.log`: 200, 293,
387, 481). One state is 3.9 kB encoded for this craft of
nine parts and 14.5 kB for the ascent's stack of 42: 479 states are 1.8 MB and 6.9 MB as bytes (the state copy's own size
in the heap was not measured). Under page stalls of 1 and 3 s the ring reached 211 to 242 (`picture.test.ts`), under a
link stalled 3 s 199 to 220; every other list of the replica stayed bounded (`held()` at most: ops 95, own 88, samples
152). The deepest replay seen: 293 ticks in one frame behind a link silent for 3 s, 1,260 in the touchdown on the rig
(across its warp). A cure: state the bound for an island that integrates (the dense second and the tail: 120 + 15 a
second of the span, times the rate) and hold it at the physics warp's rates.

### 8. THE SHARD RESTORED MID-FLIGHT (the product's shard and gateway restarted from the store, on the rig): THE SESSION FINDS ITS WAY BACK, NOTHING REVERSES, AND THE REPLICA IS THE SERVER'S ISLAND WHEN THE ISLAND MOVES AGAIN (right; one thing said for the pilot's eye)

`restore.test.ts` (`K2.log`, one pilot behind 300 ms with stalls, compact, three kills seven seconds apart; the kill
freezes the store between two batches, drops every socket, and 100 ms later a new `ShardCore` is told `start` with the
frozen store, a new `Gateway` on its `ready`): `KILL 1 at 4968 ms (the server's island stood at ..898852; restored it
stands at ..898856): every session online with a new island 1054 ms after the kill; ann: islands entered +1, asked +0,
reversals +0, corrections +1 (largest so far 0.020 m, RESYNCED 0), seated true, link online, levers lost 1`; the link
`online > 4972 ms: reconnecting (The craft flies on the levers the server last had; yours act) > 6022 ms: online`; the
picture's clock never went back; 0 unexplained of what was compared.

FLOWN ON PAST THE RESUME WINDOW (two pilots at 150 ms, compact, two kills forty seconds apart, Ann on her thrusters and
Bob pressing his lights throughout; `K7.log`). A restored universe holds its live clock for thirty seconds
(src/universe/universe.ts `resume`, `rules.time.resumeWindow`): in my first runs, with kills seven seconds apart, the
island therefore never moved again (`7 s after kill 1: the server's island of Ann stands at ..898861 (0 ticks on from
the restore ...); her picture's clock: rate 0, live`), which is the law and no fault. With forty seconds: `40 s after
kill 1: the server's island of Ann stands at ..900057 (1196 ticks on from the restore, where 4800 of real time passed);
... her picture's clock: rate 1, live`; `every session online with a new island 787 ms after the kill` (894 ms after the
second); `ann IN ALL: 5234 frames, 0 without a vessel of hers, the picture's clock went back 0 time(s) ...; islands
entered 3, asked 0 [], reversals 0 []; harness: compared 1765, UNEXPLAINED 0`, Bob `compared 1762, UNEXPLAINED 0`;
strict: `queued 1288: equal anyway 3, island items only 1285, A MEMBER DIFFERS 0` (Bob 1,279 and 0): RIGHT, at every
tick visited, by member.

SAID FOR THE EYE, NOT JUDGED: for those thirty seconds the pilot's picture stands still with the link 'online', the
clock `rate 0, live, ... limited by null`: the snapshot names no reason (the session had heard `inputDropped` once
forty seconds after the first kill and 55 times after the second: which of her inputs, was not traced). Whether she is
told why her world stands is the shell's and the directory's to say; the session hands the view nothing to say it with.

### 9. TIME-WARP UP AND DOWN ACROSS THE PHYSICS WARP: THE REPLICA IS THE SERVER'S AT EVERY TICK COMPARED; ONE ISLAND ASKED FOR AT THE RETURN TO 1x ON THE SHARD, COUNTED AND ASKED (note: the known rate-change matter)

`warpRing.test.ts` on the rig (`K2.log`): every level up to the orbit's limit and down again, then the thrusters at 1x to
4x: `enters 4, resyncs 1 ["... the clock's word (rate 1 from tick 112589815357) has no carried rate input: the stream came
4 ticks past it"], reversals 0, corrections 0`; `the clock's words {"told":9,"agreed":8,"unmatched":1,"contradicted":0,
"above":61}`; strict: `visited 4397 ...; equal 2997; queued 1400: ... A MEMBER DIFFERS 0`. The difference was counted and
asked about, as the lead's ruling wants. (An input queued ahead ACROSS a rate change with a second pilot hearing it could
not be flown: a warp asked by the helm of a two-pilot island gives a new island and no rate change, `K1.log` case `rate`.
The one-pilot form, `dockAwk.test.ts` case `toggle`, `K5.log`: her lights every third control tick through 2x, 4x and
back to 1x, 294 presses: `enters 2, resyncs 0 [], ... re-timed 6 ...; compared 82, UNEXPLAINED 0 ...; queued 296 (equal
0, items only 296, A MEMBER DIFFERS 0)` on the harness, the same on the rig with one tick's difference at a press's own
stamp; `the clock's words {"told":2,"agreed":2,"unmatched":0,"contradicted":0}`: RIGHT.)

The same phases on the harness's server (`K5.log`): the same one island asked for at the return to 1x (`the clock's word
(rate 1 from tick 112589816617) has no carried rate input: the stream came 4 ticks past it`), and `the server hashed 6297
ticks ...; visited 2420 (never visited 3877); equal 1646; queued 774: ... A MEMBER DIFFERS 0`: under warp the comparison
visits 38 % of the ticks the server hashed (the ring keeps one state in eight beyond its dense second), which the line
"every settled control tick" does not say.

### 10. ONE OPERATION TAMPERED WITH AT THE REPLICA: NOTHING THROWS; A LOST `destroy` IS FOUND BY ITS CONSEQUENCE; ON THE COMPACT STREAM A LOST OR UNREADABLE OUTCOME IS NEVER FOUND, AND ON BOTH A LOST CARRIED INPUT IS NEVER FOUND (minor: the transport is reliable; what a sender's or a budget's fault would cost)

`tamper.test.ts` (a seeded staging at 150 ms, compact, `K2.log`): duplicated or swapped operations and a `stepped` record
dropped or miscounted change nothing. A `destroy` dropped, or its parts changed: `resyncs 1 ["tick 112588900021: a pose out
of the correction bounds: ... \"meridian-lunar~m2\" is 14.7 m, 21.21 m/s ..."]` 102 ticks after the operation's stamp,
`doubled 2` frames meanwhile. An outcome dropped, garbled or cut: finding 4. The operations carry the island's `seq`; the
replica does not read a gap in it (`PredictingReplica.op`, replica.ts 1271-1340).

THE SAME ON THE STATED STREAM (`K5.log`), which is where the default earns its bytes: an outcome dropped, garbled or cut
is FOUND 13 TICKS LATER by the next stated pose (`resyncs 1 ["tick 112588899905: a pose out of the correction bounds: ...
\"meridian-lunar~atlas-3\" is 4.7 m, 34.83 m/s ..."]`, the outcome's stamp ..892), a split dropped or changed 16 ticks
later (`missing 17` to `19` frames meanwhile); a `destroy` dropped or changed 535 ticks later (`doubled 81` frames:
4.5 s of a wreck drawn that the server has not).

A CARRIED INPUT, in the two-pilot scene (`tamper.test.ts` scene `docking`: the second of Ann's commands as Bob's replica
hears it, the harness, stated, `K5.log`): its blob garbled or cut: `bob: resyncs 1 ["tick 112588898450: an input that
does not read: island: the input does not read: vessel codec: the data ends inside a value"], enters 2`: counted and
asked, RIGHT; duplicated or swapped: nothing. DROPPED: `bob: resyncs 0 [], ... UNEXPLAINED 296 ["i2@112588898460", ...];
strict: ticks with a member no rule excuses differing 1534`: nothing in the session finds a carried input that never
came, for the rest of the flight (the harness does). It is finding 2's lesson from the other side: a member's switches
are held against the server's by nothing the product sends.

### 11. THE PICTURE UNDER STALLS OF THE PAGE AND OF THE LINK (minor: the picture's clock steps back a tenth of a second in a third of the flights at 300 ms with stalls; otherwise the zero-reversal line holds inside the brief's bounds)

`picture.test.ts` (the seeded flights of the zero-reversal line under conditions set through the run's own `watch` hook;
`K2.log`; five stagings flown again on the stated stream with the corrected detector, 35 runs, `K5.log`): page stalls of
250 ms, 1 s and 3 s every two seconds, link stalls of 1 s, jitter of 30 ms, a link of 3 kB/s: in 95 runs on both streams
NO REVERSAL, no part missing, no vessel drawn again, except as follows. In the 35: NO VESSEL DRAWN MORE THAN 5 cm BACK
ALONG ITS OWN VELOCITY BETWEEN TWO FRAMES (`a vessel drawn going back by more than 5 cm 0 (0.5 m: 0; 5 m: 0 ...)`; the
detector does not see a step back smaller than the advance of the frame it falls in, which after a stall is the stall's
whole advance, and it does not judge the frames in which the clock itself goes back: next point). What a stall costs the
eye is the correction after it, inside the stall's second: largest 14.3 and 54.7 m after a page stalled 1 s (`RESYNCED 1`
and `2`), 9.3 to 12.1 m after a link stalled 1 s, at most 7.9 m under jitter of 30 ms, against 0.0 to 3.7 m with no
condition.
- SEED 231 TRACED (the builders': "draws parts twice in 4 frames, not traced"; it does so on the compact stream too). No
  part is drawn twice. `the frame of 112588899945 drew: meridian-lunar(23) clamp-1(4) fairing#panel0..3 interstage-1(12)
  les(2)` = 45; `the server's island at ..945: meridian-lunar(23) atlas-1..9 clamp-1(1) clamp-3(1) clamp-4(1)
  fairing#panel0..3 les(2) m1(1)` = 42: the picture still draws the first stage's wreck WHOLE (`interstage-1(12)`,
  `clamp-1(4)`) more than a second after the server broke it up, and the pilot's own fairing jettison (one part into four
  panels) lifts its total over the most the server held in that second. It is the break-up's operations arriving more than
  a second late at 300 ms with stalls (the count's own allowance, `PARTS_LATE_TICKS`), not a part on two vessels; eight
  ticks later the picture is the server's.
- THE PICTURE'S CLOCK GOES BACK, ONCE A FLIGHT, IN A THIRD OF THE FLIGHTS OF THE BUILDERS' OWN PROFILE `rtt300-stalls`
  (seeds 1023 and 231; no condition of mine is needed: two of the seven are runs with none): 5 of those 14 runs on the
  stated stream, 2 of 10 on the compact one, never at another profile (0 of 71 runs), by 7 to 13 ticks (58 to 108 ms): `THE PICTURE'S CLOCK went back 13 ticks at 16755 ms (from 112588900241 to 112588900228;
  the replica at 112588900228, link online)`, `... 8 ticks at 15455 ms ...`, `... 12 ticks at 15622 ms ...`. Every vessel
  of that frame is drawn a tenth of a second earlier than in the frame before. The picture's tick is the replica's
  island's (`myTick: island.tick`, netSession.ts 764), so the replica itself stood lower at the end of that frame than
  of the one before; which path leaves it there (a rollback not replayed to where it stood, a held tick) was not traced.
  The zero-reversal line does not count it. A cure must hold: the tick the picture draws never decreases while the
  session keeps its island, with a count a case asserts.
- A LINK SILENT FOR THREE SECONDS WITH ITS SOCKET UP (outside the brief's bounds): `2 reversal(s): clampsReleased ...;
  stageFired ...` in two staging runs, `levers lost 25` and `50`, one RESYNCED of 59 m: the session counts its own shown
  staging as reversed when the server's word is more than `CONFIRM_SECONDS` late.

### 12. lead-25 ON THE SHARD: THE UNCOVERED CARRIED INPUT IS NOT "ONE IN NINE" (note on a known, open matter)

In my `enter` flights on the rig (`K1.log`): `the shard's takes {"withInput":10,"whole":10,"posed":9,"inputs":10,
"queued":10,"queuedPassed":10,"passed":["session 1: seat stamped ..564, taken with the island at ..556, the frame after
the take at ..564","session 1: timer stamped ..573, taken with the island at ..568, the frame after the take at ..573",
...]}`: every `timer` input (the ports' timers, queued three to five ticks ahead) is passed by the pass that takes it, so
the frame rule reads all ten as applied in the call. Ann's replica was the server's all the same (`compared 896,
UNEXPLAINED 0`): nothing else stood at their stamps. In the full dock on the rig `queuedPassed 1` of 433, as the builders
say. The rule's exactness today rests on what happens to stand at a stamp.

### 13. THE WIRE (note: it held; three things said)

- THE CODEC (`codecProbe.test.ts`, `A1.log`): `300000 mutated frames of 57 message types: 66232 decoded; of them 66232
  encode again and read the same; THE DECODER THREW []; THE ENCODER REFUSES WHAT THE DECODER TOOK: []`. A float pattern
  written over every offset of every message type (140,075 frames): NO NUMBER THAT IS NOT FINITE COMES OUT OF A CLIENT'S
  MESSAGE; from a server's or the publisher's document `conic.period` and `conic.a` come out `Infinity` and `period` also
  `NaN` (`relevantDelta`, `worldline`, `censusSnapshot`, `censusDelta`): the conic's codec reads them without the finite
  check, both ways (said, not judged: an open orbit has no period).
- WHAT THE PACKAGE'S FUZZ DOES NOT REACH: the blobs inside the frames (an island, a member, an island input), which the
  wire carries opaquely and the client hands to the island's own decoders: finding 10 (an outcome's member and a carried
  input garbled or cut: neither throws; the input's is counted and asked about, the outcome's is found only by a stated
  pose).
- ONE VERSION A BUILD holds at the hello (src/net/session/server.ts 520: `refused 'protocol'` before any challenge;
  protocol10.test.ts holds it both ways). The number 10 named three island codecs in its life (6, 7, 8): what keeps two
  builds apart there is the hello's `build` check, and where a gateway is given `acceptBuilds` a client of the older codec
  ends 'incompatible' at its first island (the stated end of review 1's finding 7).
- THE BUDGET (read, src/net/session/budget.ts 1091-1234; not probed): a control record is paid from the bucket, the loan,
  then a second of debt, and waits only for the refill (6 kB/s at least): it cannot starve unless control traffic alone
  exceeds the budget. What can wait behind a break-up's lane is the island's own records, the input acknowledgements among
  them (level 2 behind the operations' lane): a lever unanswered for two seconds and a round trip is taken out of the
  replica as lost (`forgetLostInputs`) though the server applied it; `levers lost` was 1 to 5 in my staging runs at 50 to
  300 ms without any condition, 25 and 50 behind the silent link.
- THE WIRE'S OWN SUITE (`npx vitest run src/net tests/unit/net`, `logs/netunit.log`): 20 files, 184 passed, 2 FAILED, in
  no line of this package's account. transport.test.ts "the stand-alone proxy process": the export's (it asks for
  node_modules in the tree's root). wreckStream.test.ts "A WRECK ON A LINK THAT CANNOT CARRY IT" (:858
  `stateOutcomesLost` 0): named in server-persistence's hand-off as "the island's, untouched": it is the one case that
  holds "the replica counts no reversal and asks no resync on a link that cannot carry a wreck", and it stops at its
  precondition.

## Review 1's findings, one by one

Each with review 1's own probe, unchanged (`r1/`, flown by `r1bundle.mjs`, logs `logs/r1-*.log`), and a side the builders'
cases do not stand on.

1. THE LAB PAGE IN CHROME: NOT CHECKED (class gpu). The unguarded line is guarded (harness/server.ts 119), a case holds it
   (labBundle.test.ts, green), and my own search of what the lab loads for `process?.`, a bare `process`, `Buffer.`,
   `require(` and `node:` imports found none. Whether the page comes up is the browser batch's to say; the builders flew it
   last on builder 15's code, not on 2efdf02b.
2. THE OWN CRAFT'S FORESEEABLE BREAK FLOWN THROUGH: CURED on the seeds that showed it. `foresee.ts`, seeds 1052, 1070, 1232
   (150 ms) and 1073 (300 ms), each stream: `the craft stood whole on screen for 0 ms past its break (0 ticks of the
   picture)` (1 tick for 1070 and 1073), `corrections 0`, `ownBreaksLate 0` (review 1: 7 to 16 ticks, 1.5 to 3.5 m). The
   252 seeds: no run of either stream with the own craft put back above 0.5 m outside a stall's second or an own break
   shown late (review 1: 11 and 4 runs). The new side (the same landings under page stalls of 250 ms and 1 s, a link stall
   of 1 s and a link of 3 kB/s, 35 runs): no fault of the line; behind the link stall the craft is put back by 2.2 to
   10.7 m in three runs (inside the stall's second, where no line is held).
3. THE REPLICA LETS GO OF THE LIVE ISLAND'S TERRAIN: CURED for what review 1 measured. `terrain.ts`, seed 1016 (a landing,
   no restore): `discs asked for 3, slots released 3` (review 1: 37 and 37), the same on both copiers; seed 1002 (a
   staging): `asked 40, released 40` on both copiers (review 1: 54 and 245), each a piece's own slot at its end -
   `"vessel:meridian-lunar":4` among them: the pilot's own craft's disc is still let go four times in that staging (not
   traced). The effect on real ground remains unflown by anyone.
4. EVERY HARD DOCK ASKS FOR THE ISLAND: CURED. `structure.ts`: `after the dock (capture, merge): THE REPLICA IS THE SERVER'S
   ISLAND BY HASH; ... checksum mismatches 0, islands asked for 0` in every one of its flights (both copiers, outcomes 6, 40
   and 100 ticks late, commands on time and late), and after the undock and the own craft's destruction. The new side is
   finding 2: the dock is right, the pilot's own switches around it are not.
5. THE HARNESS MEETS THE PILE: NOT REPRODUCIBLE, AND NOT HELD. `rejoin.ts` seeds 1116 and 450: `faults []; rejoined 0;
   reappeared 0; ... welds the server reported: 0`: since the crash law no staging of the line welds (the builders say the
   same: "a weld over the wire is held by no flight"). The harness now tells a weld from a rejoin by the server's own record
   (world.ts 405-420); nothing flies a weld through it.
6. THE OWN CRAFT DESTROYED WHOLE: CURED. `ownGone.ts`: the stream hands the last `destroy` (`the server made 8`, the
   session's last five `outcome:ML, stepped, stepped, stepped, destroy:ML`); `4.24s ML(0) active none seated false`; twelve
   seconds on `the replica holds an island with no member; seated false; ... a stage command now: {"ok":false,"reason":"No
   vessel"}`; an attach to another craft of hers is answered and flown. The new side is finding 1: a session that never
   HAD its craft throws where one that lost it says so.
7. AN `islandEnter` THAT CANNOT BE READ: CURED. `gate.ts`, both forms: `unhandled rejections []; the gate is open; 307
   messages arrived since; link online; ... resyncs asked 1; islands entered 2`. (The second unreadable island in a row
   ends the session 'incompatible': unreadable.test.ts.) The new side: an error of the session's OWN code inside `entered`
   is taken for an island that cannot be read (finding 1's `resyncs 1 ["... could not be read (Cannot read properties of
   undefined (reading 'id'))"]`): the catch that cured the gate now also names a fault of the client as the server's.
8. A SESSION THAT WAS TAKEN OVER: CURED. `edges.ts` E: the second session is sent its island by the harness as it is
   (`islands entered 1`, seated, its lever closes the server's throttle); THE FIRST: `link takenOver ...; seated false; its
   picture's tick ran on by 0 ticks in its last 5 s; ... a command given on it: {"ok":false,"reason":"The flight was taken
   over by another session"}`.
9. THE PICTURE OBEYS LEVERS NO SERVER HAS DURING AN OUTAGE: CURED AS DECIDED. `edges.ts` A: `5 s in, the server's throttle
   was 1 (its latch) and the craft ON SCREEN had 1; online again 8.98 s after it began; the server's throttle closed 167 ms
   after the link was back; corrections above 1 cm after the resume: none`; the link's word says so ("The craft flies on
   the levers the server last had; yours act when the link is back"). BUT THE SAME RUN ENDS `hashes 263 of 471 differ`: the
   harness's own unexplained count after that resume, with the craft drawn on the server's to 0.000 mm and nothing asked.
   And `edges.ts` C (time warp entered and left with another craft 80 m away) ends for the pilot who stayed `BOB: ...
   hashes 181 of 234 differ` where review 1 read 0 on 84656e5a with this very probe. What differs in both: finding 5a
   (after the reconnect the seat's latch tick, an item of the island; beside the warp the pilot's own craft, four steps).
10. WHAT THE DRAIN COSTS THE PILOT: UNCHANGED, as review 1 measured it. `levers.ts`: the throttle acts on screen 0 ms in free
    flight; 67 / 133 / 167 ms falling under the watch (0 / 150 / 300 ms); standing on the ground four seconds after a soft
    landing 17 / 217 / 317 ms, and at 150 ms still 217 ms twenty-five seconds after it (`member mode integrated, under the
    watch true`); the soft landing's picture slower than 0.97 for 1.2 / 2.2 / 2.6 s.
11. PROOFS THAT CANNOT FAIL: the `it.fails` is gone (crash.test.ts restated on both streams); `hashesDifferent` is held at
    0 by the flight test; the observed flight's three empty tiers are held empty there and sampled with their bounds in
    tests/unit/client/observed.test.ts: CURED as far as they go. What review 1's note pointed at is finding 4 of this
    review: the count that is held is the count of what no kind explains. The cost rows are still asserted only under
    `COST_ASSERT=1`.
12. TWO THINGS THAT GROW: CURED (`correctionSizes` at most 512, `reported` let go with the member; `held()` in my runs
    never above ops 95, own 88, samples 183, correctionSizes 512). The ring itself: finding 7.

## The tests that would still pass with the thing they hold broken

MUTATIONS, without an edit (`probes/mutateCore.ts`: one method of `PredictingReplica` is replaced at run time, then 25 of
the package's own files of tests/unit/client are imported whole and run unchanged, 213 cases a mutation, the stated stream;
`K4.log`, `K5.log`):

| the thing broken | cases that notice, of 213 | which |
|---|---|---|
| every `stepped` record dropped (the schedule never heard) | 60 | replica.test, jump, solo, schedule, pile, cutRing, warp, reconnect, the two pilots: HELD |
| every carried input applied in the call, none queued | 17 | carrier.test 14, unframed.test 2, the two pilots 1: HELD |
| the clock's word never held against the carried rate | 10 | carrier's three, jump's six, warp's dilated island: HELD |
| a control frame alone classifies a carried input (the hold of builder 16 off) | 2 | unframed.test's own two; the two pilots, on the harness and its 150 ms links, do not need the hold |
| `opAt` answers true (the harness calls EVERY differing tick `atOperation`) | 2 | the two docking flights, and only because they ask `inContact > 0` and `afterMerge > 0`; no other case |
| NO POSE IS EVER TAKEN (a key's, a delta's, a contact state's: `pose` does nothing) | 10 | replica.test's "A POSE NOTHING ELSE EXPLAINS" and "A STALL: five lever changes" (four forms each), weldRing's one, foresee's one. NO FLIGHT: the two pilots' dock, the pile, the crash, the stagings of reversals.test all read 0 unexplained on the stream that states every pose, with none applied |
| `islandSlow` never compared | 11 | solo's six flights, replica.test's four, slots' one: HELD |
| an operation's checksum never compared | 4 | replica.test's own four; no flight needs it (none should) |
| nothing (the control: the same files through this runner) | 0 | 213 pass |

So the schedule, the carrier, the rate word and the slow state are held by cases that fail when they break. What a kind of
the harness may swallow is held by nothing, and the flights do not need the poses the stated stream pays for: where a pose
would correct (a member in contact) the kind `inContact` explains the tick with or without it.

Beside those: every case that reads `hashes.different == 0` passes with a difference under an explained kind (finding 4:
the two pilots' case with finding 2's lights wrong for 88 ticks called `afterMerge`; the touchdown with finding 5's
lander); `schedule.cannotRail`, `schedule.beyondRing` (6,845 in the touchdown, 9,639 in the entry: schedules that came
when the ring no longer reached their ticks, "not compared"), `opsDeferred`, `slowUnheld`, `unfitAfterGone` are counted and
asserted by no flight; `checkSlow` returns without a count while any input of the pilot's is unanswered (replica.ts 1594).
WHAT HAS NO CASE: a pilot's command given across her own undock or a dock (no case presses a switch twice); a seat taken
across another pilot's undock or dock; a dropped resync; a flight that goes on after a landing; a second pilot warping
away from the first; the island's hash after a reconnect; a restore of the server under a live session
(tests/unit/client/provisional.test.ts hands its messages to the session by hand); the ring of an island that integrates
above 1x; a carried input that never comes, or whose blob does not read; the picture's tick never decreasing; the page
stalled.

## What was reproduced of the builders' lines (export of e8d0ce16f544)

- unit (`src/client tests/unit/client tools/dev/boundaries.test.ts`): 40 files, 380 passed, 2 skipped, 0 failed, each stream.
- the two pilots (docking.test.ts): harness 0 of 3,219 / 3,202 / 3,196 unexplained, each stream; rig 0 of 6,530 / 6,482 /
  6,476, each stream; the shard's takes 4 with an input, 9 inputs, every take framed, `queuedPassed` 1: their numbers.
- the rig's solo flights: ascent 6,623, entry 124,684, touchdown 26,353 settled ticks, 0 unexplained, 0 resyncs, each stream.
- the landing line: 7 of 7 each stream.
- seeds 1000 to 1251 (review 1's sample; the builders flew 0 to 99): 0 reversals, 0 rejoined, 0 reappeared, 0 parts doubled
  or missing, the line's own assertion green, each stream; the rest in finding 6.
- the solo flights with the strict layer (ascent and touchdown at 150 and 50 ms, entry at 150 ms and at 300 ms with stalls,
  ascent at 300 ms with stalls; ascent and touchdown on the rig): each COMPLETED with the builders' counts (3,521, 3,509,
  13,132, 13,199, 32,649, 63,536, 7,588; rig 6,623, 26,353), 0 unexplained, and no member differing at the skipped ticks.
- NOT FLOWN AGAIN by me: the 18 flights and the observed flight as one line (seven of the 18 were, above), the
  tick-by-tick set against builder 12's, the browser batch.

## What I did not look at, or could not check

- THE BROWSER (class gpu; the batch was not flown on 2efdf02b by the builders either): nothing of this review is a page.
  From Node: labBundle.test.ts is green and I found no unguarded `process`, `Buffer` or `node:` import in what the lab
  loads.
- contact-docking-19 (the hard landing at 20 to 26 m): not flown (builder 17's pile probe is another agent's and I did not
  rebuild it); the landings I flew are the seeded ones (finding 11) and the powered touchdown (finding 5).
- A STAGING UNDER LOSS AND REORDERING: the transport is an ordered stream (the injector's own model: "nothing ever
  reordered"); loss is flown as stalls (the profiles' 5 % of 200 ms, and mine of 1 and 3 s) and as a narrow link.
- THE REPLICA THROUGH A JUMP WITH A SEAT TAKEN IN IT: flown, not compared (finding 4).
- NOT TRACED TO THEIR PLACE: the pose and the propellant of finding 2's third and fourth lines (the lights' cause is
  traced; that a set switch is lost the same way is my reading); the path that leaves the replica's tick lower at a
  frame's end (finding 11); why the replica steps a craft four steps past the server's rails (finding 5a) and which of
  its inputs the session heard dropped after a restore (finding 8); the `"vessel:meridian-lunar": 4` of review 1's
  finding 3.
- NOT FLOWN: finding 1's sweep across a HARD DOCK (the assembly's id is new too: only the undock was swept); a restore
  with a break-up or an input queued ahead across it (the restores flown are of a mated pair on its thrusters); a second
  session entering at each phase of a carried input beyond the offsets of `enter` (31 on the harness, 21 on the rig) and
  of `jump` (13 on each); anything above two pilots.
- THE STRICT LAYER'S OWN LIMITS: it judges the ticks the harness visits (not the 10 to 60 % of the server's hashed ticks
  that are never visited under warp or after a ring's thinning); in a break-up it does not tell a member with an outcome
  pending from a free one (finding 4's 194); it decodes both islands in `predict` mode with the replica's own deps.
- A second session of the SAME account at each phase of a carried input (review 1's take-over) beyond review 1's probe.
- The cost rows; real terrain (every suite stands on the flat stand-in); planning, identity, the endpoint reader, the
  census and the near tier beyond the unit suite; the budget beyond reading it; the state copy's size in the heap.
- The working tree after e8d0ce16f544 (protocol 11's wire half and the rest): not my subject.
