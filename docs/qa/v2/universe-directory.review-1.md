# universe-directory (wave 4.2): review 1

Independent, adversarial review. Reviewer: an agent that built nothing of the package and changed nothing in
the repository but this file. Date: 2026-12-01.

**Reviewed commit:** `20e8624e` (a clean worktree of HEAD when the review began). The sixth builder committed
`4ea6c46d` (a reservation does not travel through a jump) and `19f1dbcf` (a jump on real islands) while the
review ran and has uncommitted work in `src/universe/host.ts`; both commits were read as diffs: they touch none
of the lines the findings below name.

**Method.** The specification first (ARCHITECTURE 5, 6.1, 6.2, 7.2, 7.3, 9.3, 9.4, 15.1, 15.4, 15.5, 25, 26,
28.2), then the code of `src/universe` rule by rule, then the builders' account. Every finding marked RUN was
driven through the public surface (`Universe`, `UniverseHost`, `HostMessages`) by probes of the reviewer's own
(six probe files, 31 scenarios, in the scratch worktree; deleted with it, each scenario is described with its
numbers below). Line numbers are of `20e8624e`. Everything heavy went through `tools/dev/heavy.mjs`.
**All timings are provisional**: other agents' jobs shared the machine.

**Not examined, or only through the builders' own tests:** the transfer flights and `tests/mission` on
LocalSession (not re-run: 545 s and 135 s), migration at arbitrary ticks (the builders' test only), an island
held for terrain while its neighbour wants to merge, two seats on one vessel through a split (needs docking), a
break-up beyond the vessel budget, the conjunction module's mathematics, the 13 adversarial scenarios one by
one. The island itself was not re-reviewed, as instructed.

---

## Findings

### Blockers

**1. BLOCKER. The five timers of a pad are keyed by the pad, not by the interval: an unflown seat is never
rolled back, a stay cap is lost, and two vehicles stand on one pad on one clock.** RUN.
Where: `src/universe/pads.ts` 338 (`padHold:${pad.key}`), 487 (`padStayUp`), 499-501 (`padStay`), 532
(`padSafing`), 582 (`padGrace`); the disarms at 450, 485, 523.
A pad has ONE timetable across all clocks (5.9), so a live interval and a cohort interval of the same pad are
alive at the same wall time. `UniverseCore.arm` replaces a timer of the same key, and `endInterval`,
`flownTo` and `padCleared` disarm all of the pad's keys: the second booking takes the first one's timers.
Evidence: ann seated live on `madrakah/lc-11`, never flies; 5 s later bob takes the same pad on `cohort:1`.
After 105 s only bob's seat was rolled back; no `padHold`, `padStay`, `padStayUp` or `padGrace` timer was armed
for the pad; ann's vessel was still seated 1,165 s later. At 425 s `padStates` says the pad is `free`; carl's
live spawn is seated on it: `light-test` (ann, attended, live, island i2) and `light-test-3` (carl, attended,
live, island i6) both have `pad = madrakah/lc-11`. A seeded load of 24 accounts on three pads, live and cohort
mixed, one hour: 70 seats, **66 account-seconds with two vehicles on one pad on one clock (the first at 164 s),
267 account-seconds of unflown seats past `reservationHold` (the first at 95 s)**. This is the ordinary state of
a front-page day (the reservoir IS live and cohort clocks on the same pads), not an attack; an attacker needs
two accounts.
Fix: key every pad timer by the interval (the vessel id, or `pad.key + fromTick`) and disarm only the
interval's own; add to the fuzzer the invariant "no two vessels with the same `pad` on one clock, no reserved
interval older than the hold, no occupied one older than the up-time cap" (its pad invariant looks at the
timetable only, which stays consistent throughout).

**2. BLOCKER. A session that is OPEN does not renew: ships are removed while their owner is online, and every
ship of a long session lapses at logout.** RUN.
Where: `src/universe/expiry.ts` 217-233 (`renew`, called only from `connect`, sessions.ts 46, and `takeSeat`,
sessions.ts 284), 387-395 (the sweep removes at `expiryOf().atWallMs` without asking whether the owner has a
session), 355-363 (the lapse counts from `lastSessionWallMs`, which is the START of the session).
15.5: "14 days after the owner's last session ... any session of the owner renews all of the owner's craft."
Evidence, default rules: ann connected and flying one ship, a second ship of hers parked. Day 16: the parked
ship is removed, reason `expired`, with ann connected and seated (its census date had said 16 days from the
session's start and never moved). Second run: ann logs out on day 15; the first sweep after the grace makes
BOTH ships unowned (the one she flew two minutes before as well; "nobody can re-own it"), removal shown one
day ahead. Staging rules (retention 840 s, unowned 120 s): in a session of 20 minutes the parked ship is
removed at minute 16 while she flies; at logout the ship she flew is lapsed and removed in the same sweep.
On staging every flight longer than 14 minutes is deleted at logout, which makes the stage useless for
restart, expiry and soak tests; in production it needs a 14-day session (an idle tab kept alive by the worker
is one).
Fix: an account with a `PilotRec` is in session: the sweep sets `lastSessionWallMs = wall` for it (and
`endSeat` / the end of the grace does so once more), and `expiryOf` shows "kept while its owner is online"
instead of a date that passes.

**3. BLOCKER for server-persistence. The directory cannot be restored: there is no load path, and what it
writes ahead is not enough to make one.** By reading; nothing to run.
Where: `src/core/contracts/universe.ts` 164-186 (`DirectoryWrite`, `UniverseStorage` is write-only),
`src/universe/universe.ts` 42 (`resume` re-anchors the live clock and nothing else), `src/universe/core.ts`
129, 175 (the id counter).
15.4: "the new directory ... reads rules, clocks, pads and the index columns of every vessel, rebuilds the
per-body passive index"; 15.1 lists accounts, clocks and the pad timetable as durable directory state. The
hand-off tells server-persistence "`resume`, `noteOutage`, and `HostOptions.materialise` hands the host the
stored vessel of a row"; `materialise` restores a VESSEL for a row the directory already holds. Nothing
re-creates the rows. What exists is `addPassive` ("a restored row"), which makes every row passive, held by the
directory, epoch 0, with `expiryBaseWallMs = now` (every debris and unowned retention starts again at each
restart). Not restorable through any call: attended, unattended, reduced and tombstone rows with holder and
epoch; island records (so no shard can "re-register by (island id, epoch, durable tick)" and no holder can
re-assert a reservation: `requestReservation` needs an island with the admitted copy); a clock's host, members,
requested rate, `acceptedBy` and stop tick (the `clock` write carries the closed form only); an account's
links, follow, cooldowns and pressure date (the hand-off states the last); the launch queue (not written at
all: across a deploy every waiting player loses the place without a `seatResult`); pad intervals' phases and
their running hold and stay timers; open proposals; `goneIds`. The counter behind `i<n>`, `c<n>`, `p<n>`
restarts at 1 in a new process: a new island `i1` epoch 1 writes journal rows under the same `(islandId,
epoch)` as the `i1` of before the restart, and "latest checkpoint plus journal" then replays rows of two
different islands.
The review's item 4 ("a universe restored from its store makes the same decisions as the one that never
stopped") could therefore not be run at all. Proven instead: the ISLAND side (finding-free, see "checked and
sound": journal replay at 97 arbitrary checkpoints, two hosts with different slices).
Fix: a restore entry owned by this package (`Universe.restore(stored)` or constructor data) with its own
suite: run a seeded scenario, restore from `MemoryStorage` at arbitrary batches, compare every later decision;
add the writes that are missing (queue, account links and pressure date, clock membership, interval phase);
make the directory's ids carry the incarnation or persist the counter. When that exists, the Map and Set
iterations that pick a first of equals must not depend on insertion order (`clockPlan.situation` 143,
`solid.carryLimit` 151, `timeRules.jumpToClock` 430, `sessions.forkLostMembers` 136, the sweep's row order):
today they only decide texts and the order of effects, and no restore exists to disturb them.

### Major

**4. MAJOR, the lead's decision before contact-docking builds the clearing input. U5 as decided (D9) lets a
pilot on the live clock have ANOTHER player's parked ship removed.** RUN.
Where: `src/universe/claims.ts` 105-118 (`arrivedUp = rec.headTick > island.prevReportTick ? u.up : ...`,
`later = arrivedUp >= m.appearedUpMs ? rec.id : m.id`), 152-157 (the later arrival is recovered).
Every ship whose owner warped and logged out is parked AHEAD of the live clock; its head tick and coast are in
the census. When the live clock reaches that head the ship "arrives now" and is the later arrival against
anything standing there. Evidence: the owner jumps 180 s ahead, parks, logs out, the session ends. A second
pilot arrives later in up-time, on the live clock, and stands 3 m from the centre of where the ship is at its
head (radii 6 m and 4 m). At the head tick: `clearing { a: grief, b: parked, later: parked, accel: 0.107 }`;
30 s later `removed { vesselId: parked, reason: recovered }`; the griefer's ship is untouched. The builders'
own "echo parking" test is this mechanism with the roles named the other way round; the rule cannot tell them
apart. Today nothing even pushes on real islands (request universe-directory-1), so the griefer only has to
sit there. The reading is not the conservative one: the owner loses a ship while away, with the reason
`recovered`. 26 lists "ramming parked ships" as the griefing that remains; deleting them is not on that list.
Fix (one of): the later arrival is the vessel whose state AT THAT TICK was committed later in up-time (the
parked ship's head was committed when its owner left; the live pilot got there afterwards), which keeps the
spec's own case (the intruder who parks in a recorded echo is still the later one); or an unattended vessel is
never recovered in favour of an attended one, which can move: inhibit and push the attended vessel.

**5. MAJOR. A jump onto another pilot's clock is not screened against the vessels of that clock: it may arrive
on a collision course seconds from an attended ship.** RUN.
Where: `src/universe/timeRules.ts` 325, 330 (`screenVessel(u, rec, null, ...)`: with no clock only passive
vessels are screened), 430-437 (the only test against the target clock's vessels is the join distance).
U8 refuses a jump "when a ballistic screening of the arrival predicts an approach inside Ra + Rb + 50 m in the
next 30 s"; 5.6: "nothing ... arrives on a collision course". Evidence: the victim, attended, on a private
clock one hour ahead; the attacker on the live clock on a coast that meets the victim's 10 s after the
victim's present tick. `jumpToClock`: `{ ok: true }`; arrival 1,504 m away closing at 150 m/s (join distance
1,300 m, so the join-distance test passes); closest approach 0 m after 10 s against Ra + Rb + 50 = 60 m. U5
does not cover it (a clearing pair is only made for a passive copy at admission). A jump onto the live clock
from a level private clock skips `jumpRefusal` altogether (`toTick > tick` is false, line 425).
Fix: screen the arrival interval against the target clock's attended and unattended vessels with
`jumpArrivalClearance` (pass `to` as the clock), also when the two clocks are level.

**6. MAJOR. U11 is enforced only against vessels already in the leaver's island: a pilot leaves a collision
course by asking for 2x.** RUN on real islands.
Where: `src/universe/clockPlan.ts` 78-109 (`mayLeave`: `others = [...island.vessels, ...island.copies]`).
U11: "unless ... a ballistic screening predicts contact within 30 s"; 5.7: "leaving a collision course by
changing time: ... U11 on predicted contact". Two piloted craft of the live clock, head-on at 100 m/s, gap
2,557 m (25.6 s to contact), two islands: `setRate 2x` answers `{ ok: true, rate: 2 }`, the vessel is on a
private clock and an echo to the other; no contact. In the control run the islands merge 14.5 s later (12.0 s
before contact, gap 1,197 m) and the same request is then refused ("Cannot leave: contact with alpha predicted
within 30 s"). The window the rule does not cover is 30 s less the merge lead: 18 s at 100 m/s, about 25 s at
1 km/s (the merge is decided 2 s before the join distance, which is 3 s from contact there).
Fix: `mayLeave` screens every solid vessel of the clock within reach in 30 s (the other islands of the clock
through the host's grid, the far set's objects, passive rows not yet admitted), not the island's members.

**7. MAJOR. An unlinked stranger pins a warping pilot at 1x: `follow` needs no link, a follower is not shed,
and a guest's situation caps the host.** RUN.
Where: `src/universe/timeRules.ts` 71-73 (`follow` is set without a link), 115-116 (`shedGuests` keeps
followers), `src/universe/clockPlan.ts` 143-171 (`situation` reads every attended vessel of a private clock).
5.2: a guest is "never able to hold anyone at a rate"; 26: "a client cannot ... follow a player it is not
linked with". Evidence: hal on a private clock at 30,000 km, 2,497 s ahead. gus, a stranger seated on a launch
pad, sends `follow hal` (ok) and `jumpToClock` (ok; one join, inside the cooldown rule). hal asks for the top
rate: `rate 1, "Inside the launch range"`, `limitedBy.vesselIds = [gus's vehicle]`. In low orbit instead of on
a pad the cap is 50x ("Too low for a faster warp"); with the follower's engine on it is 4x and hal's own jump
is refused ("gus cannot make the jump: Only a coasting vessel can jump"). Nothing hal asks sheds the follower;
hold and leave-hold gives him a new clock, which the stranger may join again after 60 s (the 30-minute
cooldown is set only in `shedGuests`, which never ran).
Fix: `follow` requires a mutual link; a follower whose own situation does not allow the host's new rate forks
at the old rate like any guest; on a private clock `situation` reads the host's vessel and bound members only.

**8. MAJOR. The visible queue is not served in order: a request that arrives is seated ahead of one that
waits, and a finished interval is planned as an occupied pad.** RUN.
Where: `src/universe/pads.ts` 382-386 (`spawn` asks `freePad` and never looks at the queue), 159-165
(`plannedFree`: `current` may be an interval of phase `done`, and is given a planning cycle from its start),
312 (the queue timer: never sooner than a safing from now).
Evidence (one usable pad): a cohort seat is rolled back and leaves a finished interval at ticks ahead of the
live clock. ann asks for a live slot 5 s before those ticks end: queued, position 1, "65 s" (the pad is free
in 5 s). carl asks 5 s later and is seated at once on that pad. ann is told "90 s" at 65 s and is seated after
95 s, when carl's unflown seat is rolled back. D12's "as the requests came" does not hold whenever the
timetable frees a pad by the passing of ticks rather than by an event.
Fix: `spawn` serves the queue of the site and clock before it seats a new request (or queues behind a waiting
request of a class the pad would serve first); `plannedFree` reads a `done` interval by its end.

**9. MAJOR. A vehicle on its pad may jump: the pad's timetable is bypassed and two vehicles stand on one pad on
one clock.** RUN.
Where: `src/universe/timeRules.ts` 312 (`if (rec.landed) return null`: a landed vessel passes every check of
`jumpRefusal`), 367, 411; nothing reads `rec.pad`.
5.9: "there is no rails warp on a pad"; a rate request on a pad is clamped to 1x as it should be ("Inside the
launch range"), a jump is not. Evidence: seated and flown to, `jumpToTick +86,400 s`: `{ ok: true }`; the
vehicle stands on `lc-11` at +1 day on a private clock while its interval is `[-2 s, 318 s)` of the live clock.
`jumpToClock cohort:2` from the pad: ok; bob's cohort spawn is then seated on the same pad: `light-test` and
`light-test-2`, both attended, both on `cohort:2`, islands i3 and i5. It is also how the stranger of finding 7
left the pad's clock.
Fix: refuse a jump, a hold and a join while `rec.pad !== null` (the window slot is the way to wait).

**10. MAJOR for the multiplayer map and netcode-client. The public census delta never reports a manoeuvre of
an attended vessel.** RUN.
Where: `src/universe/messages.ts` 512-536 (`CensusBook.build` compares `rec.revision`),
`src/universe/islands.ts` 130-141 (`reportIsland` sets the state and never touches the revision; only
`writeRow` does).
`CensusEntry.thrusting`: "its elements are refreshed at 1 Hz and at burn end"; 5.4: an attended vessel behind
me is a "projected echo of its coast, updated when its pilot manoeuvres". Evidence: a 20 s burn at full
throttle (128 m/s), the census polled every 2 s for 40 s: 20 deltas, **none names the vessel**; its revision
is 2 before and after; a fresh snapshot does show the new orbit. The relevant set of a session within reach
does follow it (about 646 B a poll during the burn). `VesselRec.revision` is also the key the planning cache
is checked against (`PlanningSuperseded`), so a cached approach to a target that burned is not superseded.
Fix: the row's revision (or a census revision of its own) moves when an island reports a changed trajectory:
at 1 Hz while integrated and at the end of a burn.

**11. MAJOR (capacity; inside the rate limits). One rate request above 4x costs 160-200 ms of the directory's
thread when the pilot's orbit spans a shell of 10,000 passive objects.** RUN, provisional.
Where: `src/universe/screening.ts` 38-79 (`screenObjects`: every row of the shell that passes the radial band
and every wanderer, a chain and a solid window each), called from `planClock` at every request above the
physics warp and every re-plan at a clock stop.
Evidence: 10,000 clear orbits in a 20 km shell, the pilot on an ellipse through all of it: `setRate 1000x`
took 205, 190, 167, 167, 169, 158 ms (the `1x` requests between: 0 ms). This is the builders' measured line
(re-measured here: 111-133 ms for one orbit) seen from the request: at six `Time` messages per 10 s one account
holds 10 % of the directory's one thread, ten accounts (one address-hour) all of it; and it is what every
honest warp in low orbit costs on a day with tens of thousands of spent stages there.
Fix: keep the screening of a clock and re-screen incrementally (what appeared since: `rescreenAgainst` already
does the reverse direction); index the shell by plane or cell as the neighbour list is (D32); budget re-plans
per account in CPU, not only in messages.

**12. MAJOR, the lead's to weigh (D13 is a planning choice). The queue's estimate promises less than the
timetable has booked, and then says "20 s" for minutes.** RUN.
Where: `src/universe/pads.ts` 159-165, 255-269.
The lead's note: "test that it never promises less than the timetable allows". The estimate gives every vehicle
on a pad one `meanCycle` from its seat; the timetable holds its interval to `maxStay + safing`. Evidence: every
heavy pad of the site taken and flown to; a fifth request at 10 s: `position 1, etaSeconds 140`. Nothing is
told for 150 s; then `eta 20` at 160, 200, 240 and 280 s; seated after 290 s (2.07 times the first estimate;
with the engines' extension it is up to 440 s, 3 times). `spawnQueued` carries no reason for the slip. The
builders' test of honesty compares the estimate with `plannedFree`, which is the estimate.
Fix: once a vehicle is past its planning cycle, quote the end of its booked interval (the stay cap is known to
the tick) and say so; that needs a reason on `spawnQueued` (a contract request).

### Minor

**13. MINOR. The epoch fence is on four calls only.** `report`, `reserve`, `commit` and `acceptInput` take
the island's epoch; `admit`, `release`, `toPassive`, `toReduced`, `absorb`, `born`, `split`, `decideMerge`,
`completeMerge`, `fallBehind` and `holdsAgain` do not (`src/universe/universe.ts` 141-243). 6.1: "writes,
frames and events that carry an old epoch are rejected". A shard presumed dead can still hand a vessel to the
directory or split an island. Fix: the epoch on every call a shard makes (server-persistence's RPC will carry
it anyway).

**14. MINOR. A stranger can prompt any pilot 36 times a minute.** `askLink` and `askMeet`
(`timeRules.ts` 518-526, 557-569) are bounded only by the six `Time` messages per 10 s: 36 prompts reached the
victim in 60 s, six pending at any moment. 26: "a client cannot ... prompt its pilots continuously". Fix: one
open link or meet request per pair, and a retry interval after a refusal or a lapse, as U9 has.

**15. MINOR. A craft with its pilot aboard at rest inside another pad's keep-out radius is neither recovered
nor a reason to close the pad.** `recoverResting` and `keepOutBlocked` (`pads.ts` 115-124, 556-573) read
passive rows only. Evidence: a landed, attended craft on a pad's centre for 200 s: not recovered, the pad
`free`, a spawn seated on it. Range safety makes getting there ballistically hard (the impact point enters the
keep-out below 5 km), which is why this is minor. Fix: both functions read the islands' landed members too.

**16. MINOR. The sim-world test that fails on LocalSession "by a fault" (hand-off 1.G), as it stands at HEAD.**
`tests/unit/sim-world/debris.test.ts:208`, "an uncontrollable piece under 50 kg is removed 60 s after it came
off". The fault 1.G describes (removed 5 s after it parts) IS fixed: the four chips go at the right instant
with the fate `expired`. What fails now is the line after: `SimSnapshot.events` holds no `vesselRemoved` for
them. `LocalUniverseSession.lost` (`src/session/local.ts` 620-623) announces a fate only when it happened
`outside` an island, on the ground that "an island tells of its own member's end in its events"; a member the
HOST's fragment rule takes out (`UniverseHost.fragments`, host.ts 1400-1408) is in no island event. The player
is not told. Fix: announce every removal the directory or the host decides, whatever `fate.from` says.
The gate on LocalSession today (`--config tests/unit/session/onLocalSession.config.ts tests/unit/sim-world`):
**6 red of 137, not 4**: the three by design (the debris cap, two held-ship tests), this one, and two new ones
of `lazySlots.test.ts` (commit 024fad02 of another package, written against World's slot name `body:local`;
LocalSession's is `body:i2`). session-switch inherits them.

**17. MINOR (contract). An owner who comes back is not told what was removed while away, or why.**
`HostMessages.gone` (`messages.ts` 1381-1389) sends `vesselRemoved` to owners WITH a session; expiry by its
nature removes the ships of owners without one; `ShipsMessage` lists live craft only. 15.5: removal "is shown
as such, with its reason". The reason and the wall time are in the store (`removed` writes). Fix: a list of the
account's removed craft with reason and date in `ships` (a contract request to the lead).

**18. MINOR. No public entry for a rules change or a withdrawn pad.** `UniverseCore.rules` is set at
construction only; `revalidateQueue` is called from `withdrawPad` alone, and `withdrawPad` is an export of
pads.ts, not a method of `Universe`. The `seatResult` reasons the lead's note names ("the rules changed, the
vehicle no longer fits") have no producer.

**19. MINOR. The census document does not sweep first.** 6.2: the sweep "runs first, before the answer, when
the next request arrives". Only `UniverseHost.upkeep` (host.ts 1390) calls `sweepIfDue`, per island control
tick: with every pilot in the menu and no island, `CensusBook.snapshot` and `spawn` (below the cap) answer
with objects past their shown removal time. Fix: `sweepIfDue` at the head of `spawn`, `connect` and the
census build.

**20. MINOR. What the proofs do not prove.** (a) The fuzzer stays green (10,000 sequences) with the clock's
carry limit, the U11 check of a fork and the pad hold all removed by hand: its invariants do not reach them,
and its pad invariant is the timetable's consistency, which finding 1 never breaks. Four accounts and 120
operations a sequence make two clocks on one pad rare. (b) A twin is red on ANY exception of the test body,
not on the assertion that names the rule; the three hand mutations below were nevertheless caught by the right
tests. (c) `accountsPerAddressPerHour` is read nowhere in the package (the gateway's or the API's: nobody has
it yet).

---

## Checked and sound

- **The suites as claimed.** `npx vitest run tests/universe src/sim/orbit/conjunction tools/dev/boundaries.test.ts tests/unit/session` in the clean worktree: 489 of 489 in 30 files, 111 s (the fuzzer, the mission on LocalSession with golden `d534fd6218d2189d`, the ten fleet flights of `gate.test.ts`, the mutation runner).
- **Journal replay at arbitrary ticks.** Two pilots with seeded inputs (stamped now, ahead and behind), a merge at about 90 s and a parting at about 200 s, 114 checkpoints at random slices: all 97 whose island still existed replay to the live island's hash and tick; 0 differ (17 islands had merged away).
- **Two hosts, different executor slices.** The same flight (a stick input and a four-second burn, inputs stamped 12 ticks ahead) under slices of 100 ms, 250 ms and 30/70 ms: the same island tick, hash and position at every one of 20 seconds, coasting and burning.
- **What an `inputAck` promises.** Stamped +20 ticks: applied at +20; now: at 0; -15: re-timed to the island's tick; +29: at +29; +31 and +600: dropped `beyondClock` (the allowance is 30 ticks). Acceptance, receipt, the listener's acknowledgement and the journal row agree in every case.
- **Merging by predicted approach beyond the measured range.** 15.5, 30 and 60 km/s closing, head-on and crossing, both coasting and one under thrust (12 passes): in every one the two were one island with the gap still above the armed margin (at 60 km/s: 120,449 m against 120,200 m).
- **A replica that knows only decoded wire messages**, in scenarios the builders did not use: four craft at docking range, thruster pulses from two pilots, a third session seated late, a session silent for 20 s and resumed by `resync`, a pilot who leaves her craft and takes her other one. 4,077 control ticks equal to the server's hash over three replicas, 1,360 slice comparisons, no mismatch and no refused frame. The watcher was sent 4,966 B/s of 6,000 in the ten seconds that held the late seat (`islandDelta` 2,935, `islandEnter` 1,504, `islandKey` 330, `event` 91, control frames 69, `clock` 24, `inputAck` 13). One `islandEnter` of that four-craft island is about 15 kB, 2.5 s of the whole budget, and each `UNCARRIED` call costs every session aboard one (bob: 5 in 56 s). That is request -6's ground; the number is for its owner.
- **Nothing a client must not see.** The census document carries vessel and account ids and no names (by contract); no session id, credential, recovery material or address is in any message built here (read, and searched in a snapshot).
- **Determinism of the sources.** No `Date`, `performance`, `Math.random`, timer or Node builtin in `src/universe`, `src/session`, `src/sim/orbit/conjunction`; every comparator read is a total order (the two numeric ones sort unique keys).
- **The mutation seam, by hand.** Three rules removed at lines other than their switches: `solid.carryLimit` returning null (three tests red: the minimum, the clock's stop, the idle group's advance), `forkVessel` without `mayLeave` ("a ram inside 30 s does block it" red), the pad hold's roll-back emptied ("held for reservationHold ... then rolled back" red). Each for the right reason.
- **The debug mutators cannot reach a shared universe**: `debugRefusal` wants the caller to hold the `ManualTime` the universe runs on, one account, no pilot off the live clock, every clock at 1x; the wire has no message.
- **Retired islands are disposed** (`UniverseHost.exec`, `islandClosed`: copies given back, the island's slots released; `dispose()` for the rest).
- **The measured lines, re-measured (provisional).** Neighbour scan 0.07-0.18 ms at 10,000 rows (claimed 0.14-0.36); merge pass 0.13 ms at 100 islands and 1.53 ms, 4.6 % of a core, at 1,000 (claimed 4.8 %); the host's whole pass 4 ms and 34 ms (claimed 6 and 37); screening one orbit 111-133 ms (claimed 119-127); chain extension 0.74 us, 7 us, 0.47 ms; memory 691 B a row, 681 B stored (claimed 706 and 681); a reservation decision mean 21.2 us, 99th percentile 39 us, worst 4.1 ms (a pause; under 5 ms, only just).
- **D-table readings judged conservative**: D4 (the limit of a mixed vessel), D5 (idle is no acceptance), D6 (the alternative is a jump the directory accepts), D25 (reserved before admission: no copy), D35 (lifetimes from the separation and from leaving the islands), D38 (the notice). D9 is finding 4; D13 is finding 12; D39's refusal at the cap while an owned craft's date is ahead is a stated deviation from 15.5's sentence and bounded as the hand-off says.

## Of what is in flight (not findings)

Nothing exists of the fuzzer's lane on real islands or of fragment merging. `PendingRules` is read where the
hand-off says. The sixth builder's `4ea6c46d` closes a real hole (a reserved copy carried through a jump); it
was not re-probed here.

---

## The acceptance of the brief

| Line | State | Evidence |
|---|---|---|
| A test per rule U1-U19, U8b and per pad rule that fails with the rule removed | **Proven for the rules as built**: suite green, three hand mutations red for the right reason. The rules as built differ from the rules as written in U5 (finding 4), U8 (5, 9), U11 (6), 5.2 and 26 (7), the pad rules across clocks (1) and the queue (8) | this review |
| The fuzzer, 10,000 sequences, the invariants of 28.2 | **Proven that it runs green; weak**: green with three rules removed; cannot reach finding 1. The lane on real islands and the overlap invariant: **not done** (in flight) | finding 20 |
| Every adversarial case of 28.2 that needs no contact | **Claimed** 13 of 17 (their tests are in the green suite; not verified one by one); 4 **not done** (in flight; one committed since) | hand-off section 6 |
| A 65th vessel is still admitted | **Claimed** (their test green); fragment merging **not done** (moved to contact-docking) | |
| Every expiry row; the churn | **Not met for row one** (finding 2: an open session does not renew); the other rows and the churn **claimed** (suite green) | findings 2, 19 |
| Launch slots: the formula against the data; dwell across a 40 s outage | **Claimed** (suite green; not recomputed here) | |
| The visible queue: `spawnQueued`, the place through a resume, an honest estimate | **Not met**: order (finding 8), estimate (12), the place across a restart (3) | |
| The mission on `createLocalSession` equals World, under 5 minutes | **Proven** for the guard's flight and the golden (in the 111 s suite) and the ten fleet flights; `tests/mission` and the 15 transfer flights on LocalSession **claimed** (not re-run) | |
| Journal replay from a checkpoint, with reservation and timer-derived inputs | **Proven** on islands (their tests and 97 checkpoints of this review) | |
| Measured: screening, chain extension, memory, a reservation decision | **Proven** (re-measured); the screening's cost per request is finding 11 | |
| UniverseHost's typed messages | **Proven** for the island stream (the replica); the census delta is finding 10 | |
| The directory restored after a restart (15.4; the brief's "persisted" clock and "written ahead" flips) | **Not done** (finding 3) | |

## May the next packages build on it as it stands?

**session-switch: yes** (LocalSession flies the golden; it inherits six red sim-world tests, finding 16).
**netcode-client: yes** for the island stream, with finding 10 mended before the map reads the census.
**server-persistence: not yet** for restart and recovery, pads and expiry: findings 1, 2 and 3 first; its
executor, lanes and gateway loop may start on the host as it is.
