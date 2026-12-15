# universe-directory: review 3 — commit `49d96896` (package code `80270d6b`) — NOT READY

Independent review, 2026-12-15. Reviewed commit: `49d96896` (`git rev-parse --short=8 HEAD` at the start; src/universe and
tests/universe are those of `80270d6b`, clean against the working tree). Nothing in the tracked tree was changed but this file.
Line numbers are of `49d96896`.

**Verdict: NOT READY for players who do not know each other - not for five, not for a crowd.** Five strangers at one launch
site meet findings 1, 2, 4 and 5 in their first session without doing anything unusual; finding 3 scatters a whole live
clock; finding 8 stops the directory's one thread when a crowd asks for pads at once.

**Method.** The code first (core, records, sessions, timeRules, clockPlan, clock, behind, claims, lineage, islands, pads,
timetable, expiry, hostGone, universe, port, ruleSwitch whole; host.ts in its seat, input, executor, restore, merge and
terrain parts; the island's input authority in src/sim/island), then the fuzzer's two models, then probes. THREE gated runs
(`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=49d96896 -- npx vitest run --config
out/scratch/universe-directory-review-3/vitest.config.ts <names>`), 15 cases, all on the export of the fixed commit, none
looped, the longest 276 s. Probe files and their outputs: `out/scratch/universe-directory-review-3/` (`a-directory`,
`b-host`, `c-terrain`, `d-merge`, `e-pad`, `f-directory`; `*.out.txt` is what each saw, `*.log` vitest's). No command was
refused by the permission system. The builders' suites, gate and restore lane were NOT run again: their figures are not
mine. CONFIRMED = a probe shows it; READ = from the code only.

---

## Findings, ranked by what they cost a player

### 1. A warp key pressed on the pad or anywhere in the launch range takes the pilot off the live clock, and from the pad there is no way back — CONFIRMED
- **Wrong:** a rate request on the live (or a cohort) clock forks the vessel onto a private clock BEFORE the situation is
  read; inside the launch range the answer is "ok, 1x, Inside the launch range", the fork stands.
- **Where:** `src/universe/timeRules.ts:233-239` (`setRate`: `forkVessel` first, the cap is found afterwards by `planClock`);
  `timeRules.ts:178-179` (the pad refuses jump, hold, join and ask-advance, not a rate). ARCHITECTURE 5.6: "On the live clock
  near the pad: 1x inside the launch range; above it, warping forks a private clock"; the comment at `timeRules.ts:174-177`
  says the same.
- **Evidence:** probe E (`e.out.txt`): Ann and Bob seated on `ka-lae/lc-4` and `lc-5` on the live clock. Ann asks 2x once:
  `{"ok":true,"rate":1,"clockId":"c5","reason":"Inside the launch range"}`; she is on `c5 private rate 1`, her craft on `c5`
  with its pad's interval still the live clock's; Bob is told `departure: light-test has left this clock`; Ann is told
  nothing. Back: 1x answers ok on `c5`; a join of the live clock: `On the pad: there is no jump, hold or join from a pad`;
  `rejoinOffer` null. On a real host the row of a craft in its clamps reports `inContact: false` (`host.ts:3604`:
  `free && anyContact`), so `mayLeave` lets the fork through there too (READ for that last step).
- **Cost:** from that key on she is an echo to everybody on the live clock and they to her (U3: no contact, no docking, no
  shared island), with a HUD that says 1x. After lift-off the way back is a jump onto the live clock (U8): only while she
  coasts, and not within the join distance of anybody she is not linked with.
- **Smallest fix:** in the live/cohort branch judge her own vessel's situation first (`ownCap`, as `maxRateOf` does at
  `clockPlan.ts:288-300`): where it allows nothing above 1x answer `{ ok: true, rate: 1, reason }` and do not fork.

### 2. The seventh time request of ten seconds is refused whatever it is: a STOP and a HOLD included — CONFIRMED
- **Wrong:** the per-account limit (`limits.timeMessages` 6 in `timeMessageWindow` 10 s) is applied before the request is
  read; U7 ("the warp stops where the pilot saw it") and `timeRules.ts:98` ("a request that slows the clock, stops it or
  holds is never refused", said there of the CPU budget) do not hold against it.
- **Where:** `timeRules.ts:146` (`timeMessageAllowed` ahead of the switch), `:36-44`. The same window is in both session
  layers (`src/net/session/client.ts:157`, `server.ts:98`); `data/defs/rules/local.json` states no other value.
- **Evidence:** probe F1 (`f.out.txt`): six presses in three seconds, 2x to 50x, each granted; then STOP (1x):
  `{"ok":false,"reason":"Too many time requests: wait a moment"}`; HOLD: the same; a stop was taken 7 s later, the clock
  350 s of universe time past where she pressed it, at 50x. The ladder has thirteen levels: stepping it up key by key is
  more than six requests. At 10,000,000x seven seconds are 2.2 years.
- **Smallest fix:** a request that lowers the rate, stops, holds or answers a prompt is not counted against (and never
  refused by) the window, in the directory and in the two session layers.

### 3. One object of the live clock that needs the ground of an away body which the terrain store refuses throws every island of the live clock off it — CONFIRMED
- **Wrong:** an island waits for terrain when the FAR SET OF ITS CLOCK is held, whatever the object and wherever it is; a
  refusal there puts the island behind at once (U18, rate 0, a clock of its own).
- **Where:** `src/universe/host.ts:4796-4809` (`waitsForTerrain`: `this.fars.get(h.clockId)?.terrainHeld()`), `:4669-4677`
  (the refusal of the clock's far set is the island's), `:4749`; `src/sim/island/far.ts:188-198`. The object itself already
  waits alone (`far.ts:182-185`, `lagging`).
- **Evidence:** probe C-terrain (`c.out.txt`; the staged library, the baked tiles, `runAwaited` as the shard's lanes, a
  store with no room for Mimas). Bob and Cat coast about Saturn 400,000 and 600,000 km out, on the live clock, 15 s:
  `clock live, behind false`. A spent part (nobody aboard, nobody near) is entered on a course into Mimas. 30 s later:
  `bob: clock c5 (behind true), 15.1 s behind the live tick | cat: clock c6 (behind true), 15.1 s behind`; each told
  `Behind: held for terrain` and `Terrain memory is full: mimas needs 16.2 MiB more, 0 of 1 MiB are in use`; the refusal
  is `{"islandId":null,"clockId":"live","bodyId":"mimas"}`. Once on a clock of its own an island is free of the live
  clock's far set and runs again - behind, and apart from everybody (READ: a rejoin puts it back on the clock whose far
  set holds).
- **Cost:** on the live clock, where a lobby stands, one stage left on an impact course at a moon scatters every pilot of
  that host onto a private clock; any player can do it on purpose for as long as the store is short (the small stage's
  tile store is 256 MB). When the ground is merely on its way, `runAwaited` (`host.ts:4855-4873`) awaits it and every
  island of the worker stands for the load (READ).
- **Smallest fix:** an island is held for the ground its OWN members need; an object of the far set that lacks its body
  lags by itself (it already does) and holds nobody. If a hold of the clock is wanted for an object that can reach an
  island, name that island by reach, never the clock.

### 4. A seat queued in an island its vessel leaves by value before the stamp: the island seats the pilot in ANOTHER PILOT'S CRAFT and takes his commands there (request -51, path 2, flown) — CONFIRMED
- **Wrong:** the seat input waits in the old island's queue and is not carried; the vessel arrives in its next island with
  a seat for him made by the host from the directory's `seat` effect, which names no craft, so the island seats him in
  the craft of the helm.
- **Where:** `src/universe/host.ts:2435-2459` (the `seat` effect of a vessel that is in no island: a `CarriedSeat` without
  `craftId`), `:2743` (`reseat` gives `{ kind: 'seat', aboard: true }` with no craft), `src/universe/clockPlan.ts:851-856`
  (`moveVesselToClock` says `seat` for everybody aboard and re-gives nothing), `sessions.ts:508-512` (`seatCraft` is kept
  with the pilot and read by `lineage.undock` only). The island applies a craft command "on the craft her seat sits in"
  (`src/sim/island/api.ts:162-187`, `island.ts:4032-4066`).
- **Evidence:** probe B2 (`b.out.txt`; the pair of where-is-bob.test.ts on a shared host, passes of 12 ticks). Live ..066,
  the island at ..000: Bob attaches, OK; his seat is `queued in island i2 for tick ..066`, naming his craft
  `t-dock-tandem-2`. Live ..068, before the pass: Ann presses 2x; the pair goes from island `i2` to `i5` on clock `c4`
  (shared, both bound, her 2x now a proposal Bob must answer). From then to the end: the directory `seatCraft
  t-dock-tandem-2`; the island `{"craftId":"t-dock-tandem","how":"seated in island i5"}` - Ann's ferry. Bob then disarms
  the docking port of Ann's ferry: `outcome {"accountId":"bob", ..., "ok":true}`.
- **Cost:** the one fact is two facts for the rest of the flight; a pilot commands (stage, abort, ports, undock, legs) a
  craft that is not his, and leaves the next undock in it. The window is a pass (100 ms on the shard) after any attach to
  an assembly somebody flies; the other pilot's key need not be meant.
- **Smallest fix:** the carried seat names the craft the directory chose (`PilotRec.seatCraft` into `CarriedSeat.craftId`
  at `host.ts:2453`), and a vessel that leaves an island by value takes its queued `seat` inputs with it (they are in
  `queuedInputs`: re-give them in the island it enters). Way (b) of -51 (the host tells the directory a refused seat)
  remains needed for path 1, which I did not fly.

### 5. A stranger moves another pilot's clock, and her ship, up to 30 days into the future without her answer; nobody comes back — CONFIRMED (by the letter of 5.2, U8b, U9: the lead's to decide)
- **Wrong:** (a) an ask-to-advance passes at once when every decider of the group is idle: 120 s without input while not
  under thrust, or a socket lost a moment ago; (b) an owner who attaches to her parked ship while a stranger's island
  holds an untouched reservation of it is seated on that stranger's clock at its tick, and her attach is the commit.
- **Where:** (a) `timeRules.ts:851-853`, `:879-890` (`waiting` leaves the idle out; none waiting passes), `core.ts:1317-1324`
  (`isIdle`), `timeRules.ts:892-942`; (b) `sessions.ts:594-605`.
- **Evidence:** A2 (`a.out.txt`): `vic` warped at 2x for two seconds once and is at 1x on her private clock; `vis` is 20
  days ahead; after 121 s without a key of vic's, vis asks: `{"ok":true,"proposalId":"p9"}`, vic `was 2 s ahead of the live
  clock, is 1728000 s (20 days)`; told: one prompt, already decided; her request for the live clock: `That clock is behind
  you: nobody can jump back`. F2 (`f.out.txt`): vis, 20 days ahead, reserves Bob's parked ship without touching it; Bob
  logs in and attaches: `clockId c3`, host vis, `20.00 days ahead of the live clock`, no offer, no notice; he leaves: his
  ship is passive with its head 20 days ahead.
- **Cost:** two minutes away from the keys on any clock but the live one, or logging in at the wrong moment, and she is 20
  to 30 days (6 years for a craft marked a station) from everybody on the live clock, for good. The carry limit bounds
  it; it does not make it hers.
- **Smallest fix:** idleness accepts only what leaves her within a short, stated bound (a rule field of minutes, not the
  advance limit), and never inside a reconnect grace; an owner's attach to a reserved, uncommitted ship releases the
  reservation and seats her by U8b (iii)/(iv), or offers both clocks.

### 6. Whoever is within a kilometre shares one allowance and one fate: a bystander's island falls behind with the neighbours', and all but one of its pilots lose the REJOIN key at their next rate key — CONFIRMED (the mechanism; with a lowered allowance)
- **Wrong:** the work bound is per island whatever the number of pilots; islands of one clock merge by nearness without
  anybody's consent; `fallBehind` moves every vessel and pilot of the island onto one clock of its own whose host is the
  first account by id; a guest's rate request there forks onto a clock that is not `behind` and has no `behindOf`.
- **Where:** `host.ts:4500`, `:4561-4580`, `:4715-4723`; `behind.ts:68-100` (everybody aboard), `:118-149` (offer and
  rejoin read the pilot's present clock); `timeRules.ts:241-246`, `:207-228`.
- **Evidence:** D (`d.out.txt`; `islandWorkPerTick` 15.5 to show the mechanism: one craft under thrust weighs 10.8, four
  16.3): Ann alone under thrust, 5 s: `clock live, behind false`. Three strangers sit down 300 to 900 m away and throttle
  up; 10 s later all four: `clock c8 (private, behind true, 0.69 s behind the live clock), island i2 of 4 members`; Ann
  is told `Behind: this island cannot hold real time`; no rejoin offer while she burns. A8 (`a.out.txt`): after the
  island holds real time again both have the offer; Bob (the guest) asks 2x once: `c6 behind: false behindOf: null`,
  `rejoin offer: null`, `rejoin(): Not behind`; Ann (the host) keeps hers. (The "20 s" of A8 is my rig's: no island
  reported there.) The first form of D put the three arrivals behind among themselves before they reached Ann, and she
  stayed on the live clock: an island that is behind no longer merges with the live clock's.
- **At the real allowance (833):** READ. By the builders' own figures (hand-off F25) fifteen collisions fall behind, the
  review's pile of 200 does; a player who brings such a pile within a kilometre of another on the live clock takes her
  off it for as long as he stays near, and after a split the two islands still share the one clock's `behindRate`
  (`clockPlan.ts:245`; `behind.ts:61-66`).
- **Smallest fix:** the fork of a pilot who leaves a clock that is behind keeps `behind`/`behindOf` (so the one key
  follows her); and state in the rules who pays: an allowance per pilot aboard, or a split of the island's bucket.

### 7. A pilot at hold whose ship a stranger claims and docks sits in a tombstone, is refused when she leaves hold, and is then on no clock — CONFIRMED
- **Wrong:** `dock` (and `undock`) move the pilots `pilotsAboard(id)` names, which leaves out a pilot seated at hold; the
  reservation of a held ship is granted like any parked one's; `leaveHold` ends her hold and her clock membership before
  `seatPilot` refuses.
- **Where:** `lineage.ts:116`, `:159-165`, `:248`; `claims.ts:486`; `timeRules.ts:663-676`; `sessions.ts:546`.
- **Evidence:** A1 (`a.out.txt`): Bob holds; Ann admits, reserves, commits and docks; `bob-ship is tombstone`, Bob
  `vesselId "bob-ship", holding true`. Bob leaves hold: `{"ok":false,"reason":"Leave the present seat first"}`, and is
  `clockId null, holding false`; attach to the assembly that holds his craft: the same refusal; any time request: `Not on
  a clock`. Only an explicit leave and a new attach seat him.
- **Smallest fix:** `dock`/`undock` take `pilotsAboard(id, true)`; `seatPilot` compares `u.vessel(pilot.vesselId)?.id`
  with `rec.id`; `leaveHold` changes nothing until the seat is given.

### 8. The launch queue costs the directory's one thread the square of its length at every spawn and every pad event — CONFIRMED
- **Wrong:** `spawn` plans the whole queue three times (`tellQueue`, `armQueueTimer`, its own answer); a plan walks the
  queue once per entry and reads every island for every pad (`restingRows`); a pad that frees tells every waiting entry.
- **Where:** `pads.ts:293-325`, `:341-367`, `:441-467`, `:593-641`, `:136-173`.
- **Evidence:** A6 (`a.out.txt`; the four heavy pads of one site taken, requests arriving one after another, nothing else
  running): the last spawn at a queue of 100: 2.4 ms; 200: 8.2; 400: 29.8; 800: 116.7; 1,600: 636.4 ms. The 800 requests
  from 800 to 1,600 took 240 s of the thread. ONE pad freed at 1,600: 232 ms and 1,595 `spawnQueued` effects.
- **Cost:** a lobby that arrives at once holds the thread that also answers every report, time request and seat (READ:
  a pass of the shard that waits for the directory is late by as much).
- **Smallest fix:** one plan per call, kept; FIFO lists per class and pads in a heap (Q log P); `restingRows` once per
  plan; tell a place only when it or its quote moves by more than the rule already states.

### 9. A host declared gone a second time, before it said `restored`, is not fenced: what it says afterwards is taken — CONFIRMED
- **Wrong:** `hostGone` gives a new epoch only to an island that is not already held for its host.
- **Where:** `hostGone.ts:125-134`. Over a mirror a gone endpoint's holder calls still reach the fence (`mirror.ts:787-790`).
- **Evidence:** C (`b.out.txt`): first host gone: epoch 1 -> 2, held. The restorer is made and, before its first look,
  declared gone: `{"epoch":2,"heldFor":["host"]}` - the same epoch. Its `restored` then arrives: `heldFor []`, Ann on `c3
  rate 1`, told "Flight restored ... It stood for 2.0 s"; it writes two journal rows and steps the island on. A third
  host restoring the island would hold it at the same epoch beside it.
- **Smallest fix:** fence at every `hostGone` (keep the first `gone.upMs` and `heard`).

### 10. Every member of the live clock is told when anyone leaves or joins it — CONFIRMED
- **Wrong:** U11's notice is for "the other pilots in the island"; the code tells every member of the clock, by vessel id.
- **Where:** `clockPlan.ts:884-890` (`stayed`: all members of the clock left), `timeRules.ts:609-613` (arrival).
- **Evidence:** A4 (`a.out.txt`): 300 pilots on the live clock, thousands of km apart; one asks 2x: one `departure`
  notice to 299 accounts, text `s0 has left this clock`. Probe E: the neighbour on the next pad gets it for a 1x answer.
- **Smallest fix:** `islandPilots` of the island the vessel left (and of the island it arrives beside).

### 11. What grows without bound in the directory and its store — CONFIRMED (tombstones, removed ids, accounts), READ (the rest)
- **Tombstones are never deleted** (`expiry.ts:111-112`, `:400`; the only `vessels.delete` is `core.ts:1092`), **nor the ids
  of removed vessels** (`core.ts:281-283`, `:1093`; the store's `removed`). A5: 400 pieces born in one island, half welded,
  half destroyed; after twelve monthly sweeps: `rows 201, tombstones 200, gone 200`, the store `vessels 201, removed 200`.
  Every sweep sorts every row (`expiry.ts:399`).
- **`unlink` makes an account record of any name** (`timeRules.ts:746-750`, `core.ts:1295-1302`). A3: 18 requests in 33 s:
  accounts 1 -> 19, in the store, there after a sweep 30 days later (retention 90 days).
- READ: `UniverseCore.heard` has an entry per island ever told of and no delete (`core.ts:291-298`); an account's
  `cooldowns` keep a key per clock and pilot ever met (`timeRules.ts:224`, `:701`, `:837`); `meets` of a meeting nobody
  keeps (`timeRules.ts:785-786`).
- **Smallest fix:** drop a tombstone when what it names is gone and its arc retention has passed; keep removed ids as the
  identity scheme allows (a count per launched craft), not a set; `accountRec` in `unlink`; delete `heard` where an
  island dissolves; drop a cooldown when it is read past its time.

### 12. The lend policy the rules promise is read by nothing — READ (the island's side; the promise is `UniverseRules.docking`)
- `net.ts:58-63`, `:441-442`: "attitude lent, engines and propellant not, helm 'crew'"; `helmRequestTimeout`. The fields
  are carried by the vessel's codec, state and facade and read nowhere else (`rg "policy\.(helm|lend)" src`: vessel/codec,
  state, facade, ids only). The helm of an assembly is the first pilot seated (`island.ts:4097-4099`) and its levers fly
  the whole vessel.
- **What the universe checks, and where:** a seat needs a craft of the account with a command part in the vessel
  (`sessions.ts:544`); `UniverseHost.input` checks nothing of its own (`host.ts:4365-4396`: it routes by the vessel named
  and stamps the account); the island refuses levers and the helm's commands to who is not at the helm, and applies a
  craft's commands to the craft the seat sits in (`island.ts:4009-4066`) - which finding 4 makes another's.

### 13. The code as a thing to keep — READ
- **Switches:** 302 declared (`ruleSwitch.ts:17-320`), 354 `ruleOff(...)` calls in 21 files of src/universe, none outside.
  One writer, `switchRulesOff`; no option, message, stored state or environment variable reaches it in src, server, tools
  or deploy; it is imported by tests only (tests/universe and three files of tests/unit), and `FUZZ_RULE_OFF` is read by
  the two fuzz test files. NO SWITCH CAN BE OFF IN THE PRODUCT at this commit. The guard that says so scans src/ only
  (`tests/universe/mutation.test.ts:58-71`): an import from server/ would not be caught. Several switches keep a whole
  earlier behaviour alive beside the rule (`clockPlan.ts:665-678`, the bucket's three generations at `host.ts:4561-4583`
  and `:4648`): that is the bolting-on the owner's instruction names.
- **A rule stated twice:** WHERE A PILOT SITS - `sessions.seatCraftOf`, `PilotRec.seatCraft`, the host's `CarriedSeat`
  (`host.ts:2707-2748`, `:2443-2458`) and the island's seat: four statements, and finding 4 is where they part. WHO IS
  ABOARD - `pilotsAboard` with and without holders (finding 7). BEHIND - `HostedIsland.behind` and `ClockRec.behind`/
  `behindOf`/`behindRate`, one per island and one per clock (finding 6). THE JOIN DISTANCE - `islands.joinDistance`, the
  host's `approachTick` and the island's own reach.
- **The fuzzer cannot see findings 4 and 7:** its pilot invariant is "sits in X, which is gone", through the lineage
  (`tests/universe/fuzz.test.ts:526-529`): a seat in a tombstone, a seated pilot on no clock, a seat in another's craft
  all pass. The island lane has no dock, no undock and no pads (`fuzz-islands.test.ts:31-36`), four pilots, one orbit.
- **What a new engineer gets wrong in host.ts (5,165 lines):** that an effect is carried out against the directory as it
  is AFTER the whole call, not as it was when the effect was made (`carryOut` reads `row.islandId` of the end state:
  `host.ts:2315-2351`); that a seat lives in five places (the island, `carried`, `arriving`, `movingIn`, the queue); that
  `waitsForTerrain` asks as it answers; that `heard` is kept by five holder calls and not by `remove`, `rowSettled`,
  `toPassive`, `split`, `completeMerge` (I found no head going back through those: a member destroyed after the last
  report is entered again and destroyed again, and told twice).

### Smaller, READ
- Nothing watches an island no host reports: the directory keeps no record of who holds what (`hostGone.ts:6-7`) and
  relies on the server's `hostGone`; an island lost between `emigrate` and `immigrate` stands for ever on a clock that runs.
- A restored island whose ground is refused stays held for its host with the text "the server that flies this flight
  failed" (`host.ts:1399-1402`): not what holds it. The restore notice says the last seconds "are flown again"
  (`hostGone.ts:441-443`); it does not say that her inputs of those seconds are not.
- `clockTickAt`'s comment promises exact integers for "10,000,000x over a year of up-time"
  (`src/core/contracts/universe.ts:51-52`): the product is 3.8e19. What keeps it exact is the lead cap (ticks x 1000
  <= 9.5e14 at 250 years); a rules document with a lead cap past 2,378 years is not guarded.
- `reply` walks every clock (`timeRules.ts:371`), `jumpRefusal` every account (`:398`), `pilotsAboard` every pilot and
  sorts (`core.ts:246-250`) inside loops over a clock's vessels (`timeRules.ts:580-587`, `clockPlan.ts:247-254`): per
  request linear or worse in the lobby.
- `onClockStop` re-arms itself at the same up-time when the schedule reads one tick short (`clockPlan.ts:396-398`);
  `UniverseCore.run` has no bound on a timer that does (`core.ts:670-688`). Exact for whole rates; not shown for U18's
  fractional ones.

---

## What a player would see go wrong first
She presses the warp key on the pad or on the way up. The HUD says 1x, inside the launch range; she has left the live clock.
The other four read "<her vessel's id> has left this clock"; her rocket is an echo they cannot touch, theirs are echoes to
her, and from the pad nothing she can press brings her back (finding 1). The second thing, alone or not: stepping the warp
up key by key, the seventh press in ten seconds - and the stop after it - answers "Too many time requests: wait a moment"
while the clock runs on (finding 2).

## Looked at and found sound (by reading, unless a probe is named)
- The epoch fence on a holder's calls and writes, one refusal journaled per call and epoch (`universe.ts:345-436`); the
  first `hostGone` (probe C's first half): fenced, held, the pilot's clock standing, the notice's figures right.
- The follow-back of ONE lost host: members entered again, rows rolled back, a member the directory holds elsewhere left
  there, an island closed meanwhile let go, the seats made one; `heard` kept by report, born, docked, undocked and welded,
  in process and over the mirror (`mirror.ts:331`, `:411-438`).
- Clock arithmetic inside the lead cap; the committed tick of U7; a pending change read by one closed form on both sides;
  the plan restating queued `rate` inputs (`clockPlan.ts:611-663`).
- A pad's exits: cancel, session end, refusal, a withdrawn pad, a host that never says warm (`PAD_HOLD`), a restore
  (`tellWarming`); timers per interval; one spawn a session; a queue per class served in order of arrival; the absent
  passed over. One vehicle holds a pad at most `maxStayUpTime`. (A booking ahead of the live clock - a cohort, a friend's
  clock - comes before the live queue by the one timetable of 5.9: design, and quoted.)
- Seat by ownership (`sessions.ts:544`); the sweep's order by id; the pressure notice; the cap's relief; the carry limit
  planned again when what a clock carries changes.
- The rule switch's seam: private set, one writer, no reader outside src/universe.

## Not looked at
messages.ts (what a session is told, 2,890 lines: three greps), mirror.ts beyond the holder table, persist.ts and stored.ts
(a restart of the directory itself), screening.ts, fates.ts, scheduler.ts's lanes, solid.ts, objectives, milestones and the
flight record, LocalSession and the server's own use of the port, the wire. U5's geometry. Path 1 of request -51 (an
assembly of her own docked by another's in the gap). A migration's two halves and a second death DURING `flyTo` on real
islands (finding 9 is the directory's half of both). The builders' suites, island gate and restore lane were not run.
