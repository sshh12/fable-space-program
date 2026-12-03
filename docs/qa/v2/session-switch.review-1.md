# session-switch (wave 4.3): review 1

**MAY THE NEXT PACKAGES BUILD ON IT: YES, WITH CONDITIONS.** The flight is the same flight and is pinned as
firmly as it was on the old host (measured here: section A). The conditions are four defects of the session
that the switch made live, none of which the mission can see: one is fatal to the app's frame loop on any
library with an away body (finding 1: it cannot occur on the three-body library that is live today), one
hides vessels from the player (finding 2), two are holes the menu's flow will step into (findings 3, 4).

- `bodies-activation`: may go on; **the 32 bodies must not go live in a page in which a seat can be taken or
  left until finding 1 is cured**, and finding 3 before a page replaces a session.
- `app-integration-1`: may build on the live library; its launch flow needs finding 4, its "another flight"
  flow finding 3. The browser lines the builders could not fly after the deletion are flown here (section
  F): the budget within 3 % in every row, the functional specs 53 of 58 with the four known reds and ONE NEW
  red on a page without a session (`shadows.spec.ts` (c) at 20,000 km: not the switch's; the lead's to
  place).
- `contact-docking`: yes; finding 2 is in its way (a second ship's pieces), finding 6 (the path counters).
- `netcode-client`, `server-persistence`: yes; nothing found here touches the replica or the store. One
  thing for server-persistence to look at: the cause of finding 1 is in `UniverseHost`, which a shard runs
  too; whether a shard can meet it depends on whether a body's terrain is ever out of its memory when a seat
  is taken (not examined here).

Independent review, 2026-12-03 (UTC). Reviewed: the package's commits a1ec4490 to cd7b219e on the tree up to
`ad530882` (between cd7b219e and that commit nothing under src/session, src/sim, src/universe or src/pilot
changed but one test file: `git diff --stat cd7b219e ad530882 -- src/session src/sim src/universe src/pilot`).
Nothing in the repository was changed but this file. Scratch (the reviewer's cases, the exports of old trees,
every log named below) is under `out/scratch/review-session-switch/` (git-ignored): `cases/*.test.ts` run with
`npx vitest run --config out/scratch/review-session-switch/vitest.config.ts <file>`, `scripts/*.ts` with tsx,
all through `tools/dev/heavy.mjs`. **Timings are provisional**: three to five jobs of four builders ran beside
every measurement.

Every section is complete. THE TREE MOVED UNDER THE REVIEW: the browser batches served later commits than
the headless runs (ce8fdc17, e20c32f2, ff0e8247: section F names each). Between `ad530882` and the last of
them universe-directory's builder F8 landed six commits in src/universe (the pads' range rule, the host's
messages, the hold of a resumed session: 512 lines in seven files) and a new module src/sim/island/wire.ts;
src/session did not change (`git diff --stat ad530882 ff0e8247 -- src/session src/sim src/universe`). The
headless results of sections A to E and G are of the tree BEFORE those commits; section A's last row is the
mission flown once more at the review's end.

---

## Findings

### 1. BLOCKER for the activation (not reachable on the three-body library): a seat taken while the craft's new island waits for its ground is lost for good, and `setControls` throws a TypeError in every frame

**What.** A craft within reach of the ground of an AWAY body (its island holds the body's terrain). The pilot
leaves the seat (`universe.detach()`): the craft goes passive, its island is dissolved and lets go of the body,
the far set asks for the same body again (`held` true, a load in flight). The pilot takes the seat again
(`universe.attach(id)`) before that load is in: the answer is `{ ok: true }`, the directory has the seat, the
row is `attended` in a new island, **and that island is empty: the craft never enters it** (so
`island.seatOf('local')` is null). From there `session.setControls(...)` throws `TypeError: Cannot read
properties of null (reading 'controls')` in every frame, also after the body is in and the clock runs again.
The craft stays an object of the far set, on rails, while the directory calls it attended; in the case below
it falls for 154 s and hits the ground with its crew, unflown.

**Where.** The exception: `src/sim/view/seat.ts:67` (`h.island.seatOf(this.accountId)!.controls`) through
`src/session/local.ts:426`. The cause, by reading and by the state the case prints:
`UniverseHost.moveIn` (src/universe/host.ts:1768-1772) asks the far set for the vessel and RETURNS when
`FarSet.take` answers null, which it does for an object that waits for its body (src/sim/island/far.ts:372:
"one that waits for its body is not at the tick"); the island the directory opened for the seat is left
without its vessel and nothing moves it in later. `LocalUniverseSession.takeVessel` (local.ts:447-474) takes
the directory's `{ ok: true }` for a seat.

**Evidence.** `cases/seat-on-held-island.test.ts` (one craft, 30 km above Mercury at 0.6 of the circular
speed, the staged library on the baked tiles, the default terrain budget, no debug call), log
`logs/seat12.log`:

```
[case12i] detach {"ok":true}  {"held":true,"pending":true,"loaded":[],"seat":null,"row":["passive",null],"islands":[]}
[case12i] attach {"ok":true,...} {"held":true,"pending":true,"loaded":[],"seat":"meridian-lunar","row":["attended","i3"],"islands":["i3"],"islandSeat":false}
          three frames: setControls THROWS TypeError: Cannot read properties of null (reading 'controls') (x3)
[case12i] the terrain awaited {"held":false,"loaded":["mercury"],"islandSeat":false} | 120 frames: 120 threw | tick moved 240
[case12v] after the attach and the terrain: {"row":["attended","i3"],"hostIslandMembers":[],"inFarSet":true,"shown":{"tier":"rails","situation":"suborbital","alt":28889}}
[case12v] inconsistencies: ["meridian-lunar is the island i3's in the directory, and the island does not hold the vessel"]
[case12v] the end: ... setControls threw in 9249 frames | fates [["meridian-lunar","impact"]]
```

The same with slow tiles (`iii`: 30 of 30 frames while the body is out, 120 of 120 after it is in) and with
the clock held by a REFUSED body (`cases/seat-while-held.test.ts` c, c2; `cases/held-requests.test.ts`: 600
of 600 frames). NOT when the body is in memory at the attach (`ii`: detach, the terrain awaited, attach: all
frames ok), not for a craft that needs no ground (`seat-while-held` d, e), not for a launch from such a
craft (`iv`: the new craft on the pad has its seat).

**Why it matters.** `src/app/game.ts:526` calls `sim.setControls` in every frame and ends the game on an
exception of the frame (`game.ts:597-604`: `running = false`, `onFatal`). On the activated library, "leave
the seat" and "take it again" within one body load (16 MiB of tiles: tens of milliseconds from disk, seconds
over a network), or the seat of a ship whose body the terrain budget refused, ends the session with a fatal
error. On the old host a seat was an input applied to the island at once; there was no `detach`.

**Smallest cure.** (a) A vessel that cannot be taken from the far set at the tick of its island's opening
is moved in when it can be (or the attach is refused with the reason while its body is out); the test is the
case's three calls and `inconsistencies(sim)` of tests/unit/session/helpers.ts.
(b) In any case `PilotSeat.setControls` must not assert a seat (`seat.ts:67`): a session whose island has no
seat for its pilot states that (as `noSeat` does) and does not throw into the frame.

### 2. MAJOR: what a second ship of the pilot's sheds in its own island is never in the snapshot

**What.** A ship of the pilot's that flies unattended in an island of its own (every unattended commandable
ship that meets air, since the switch) breaks up or stages there: the pieces are rows of the directory, are
simulated, burn up or land, and are **never in `SimSnapshot.vessels`**. Their ends are told all the same:
`vesselRemoved`, `explosion`, `partDestroyed` events and debris fates for vessel ids the snapshot never listed.

**Where.** `src/session/local.ts:239-244`: the session listens to the host's `events`, `gone` and `effect`,
not to `born` (`HostListener.born`, src/universe/host.ts:123); `others()` (local.ts:599-607) drops the
reports of its other islands, so only the arrivals of the PILOT's island reach the roster
(`absorbView`, local.ts:662-668), and the presenter and the state hash list the roster
(src/sim/view/presenter.ts:232, src/session/stateHash.ts:77).

**Evidence.** `cases/other-island.test.ts` (flat terrain; the pilot in low Earth orbit; a second stack
steep and fast into the air), `logs/debris.log`:

```
[case9/3] the second ship: 23 parts, 835447 kg, command true
[case9/3] the worst moment: 25.8 s: 8 rows, 2 shown, NOT SHOWN ["second~interstage-2","second~lyra-d","second~m2","second~m3","second~m3-rcs-pod-a","second~m3-rcs-pod-b"]
[case9/3] removals said of vessels that were never shown: [the same six]
```

(With 5 stages fired: 5 rows, 2 shown.) On the old host a second ship about the pilot's body flew its entry
INSIDE the pilot's island: what it shed was in that island's report and in the roster.

**Why it matters.** A player watches their second ship re-enter and sees one vessel where there are eight;
the renderer, the audio and the map get events about ids they were never given; `stateHash()` does not cover
those vessels. contact-docking (undocking, stations left unattended) makes this ordinary.

**Smallest cure.** The session takes `born` of the host's listener (or the `arrivals` of the reports
`others()` gets) into its roster; the scratch case is the test.

### 3. MAJOR for the next two packages: a session cannot be ended, and one that is replaced keeps its terrain

**What.** `FlightSession` / `LocalSession` have no `dispose()` (src/core/contracts/session.ts), and
`LocalUniverseSession` never calls `UniverseHost.dispose()`. A session that a page replaces (labs/bench/main.ts
`placeScene` does it for every shot, line 195; a menu that starts another flight will) keeps every slot it
holds at the terrain authority: an away body's pyramid among them.

**Evidence.** `cases/held-requests.test.ts` CASE 6 and 6b (`logs/held.log`), a budget of 1.9 away bodies:

```
[case6] the first session holds [["mercury",["policy-2/body:i2","policy-2/impact:meridian-lunar"]]]
[case6] LocalSession has a dispose(): false | universeHost.dispose is a function: true
[case6] the next session at callisto : ready REJECTED: scenarios/t-second.json: Terrain memory is full: callisto needs 16.2 MiB more, 28 of 31 MiB are in use (held: mercury)
[case6b] after universeHost.dispose(): loaded [] ... the next session: ready | loaded [ 'callisto' ]
```

At the default budget (384 MiB; island-core's budget test: the ninth away body is refused) it takes about
nine replaced sessions at different away bodies; nothing can free them but a reload of the page. Not a
regression (the old host had no dispose either) and not reachable on the three-body library (no away body);
it is the contract's hole exactly where bodies-activation and app-integration-1 meet.

**Smallest cure.** `LocalSession.dispose()` (the host's `dispose()` and the policy's slots), stated in the
contract; labs/bench/main.ts and the app call it when they let a session go. One more line for
app-integration-1 from the same case: a new session starts at `frame.epoch` 0, so a `FrameEpochTracker` kept
across the two sees no change while the origin moved 400,000 km (`cases/edges.test.ts` case 4c: "the tracker
says null"): whoever replaces a session drops what it holds in ROOT.

### 4. MAJOR for app-integration-1: `cancelSpawn` does not withdraw a launch that waits for the ground under its pad

**What.** The contract (session.ts, `LaunchQueueEntry`, "What `cancelSpawn` withdraws"): any pending spawn,
also one that is "out and NOT YET ANSWERED", resolves `{ ok: false }` as withdrawn. `LocalSession` answers
every `cancelSpawn` with "No launch request is waiting ... answers a launch at once" (local.ts:1082), on the
premise that a spawn is answered at once. It is not: `spawn` awaits the pad's disc (local.ts:1190), which in a
browser is a fetch.

**Evidence.** `cases/before-ready.test.ts`, the last test (`logs/ready.log`):

```
[case2d] the spawn is pending | launchQueue null | cancelSpawn(): {"ok":false,"reason":"No launch request is waiting: Practice has its own pads and answers a launch at once"}
[case2d] after the tiles came in: the spawn answered {"ok":true,"vesselId":"meridian-lunar-2","clockId":"live"} | the pilot sits in meridian-lunar-2 (was meridian-lunar) | events ["activeVesselChanged"]
```

**Why it matters.** A player who asks for a launch and goes back within the tile load is seated on the pad
anyway a moment later, and the craft they were flying has had its seat left (U16: throttle closed).

**Smallest cure.** `cancelSpawn` marks the spawn in flight (`this.spawning`) as withdrawn; `spawn` looks
after its await and resolves `{ ok: false, reason, alternative: null }` before it places anything.

### 5. MINOR (test gap; the effect is there): nothing at the level of the session says that debris is bounded

**What bounds debris now** (the question of the brief). Two rules of the universe, both run by the host at
the control tick of the pilot's island (src/universe/host.ts:2541-2543):
- fragments: an uncontrollable vessel under `contact.fragmentMassLimit` (50 kg) older than
  `contact.fragmentLifetime` (60 s), in an island or outside (`UniverseHost.fragments`, host.ts:2554-2565):
  what the old host's sweep did; tested in tests/unit/session/debris.test.ts "small-fragment expiry";
- the budget: `expiry.debrisPerAccount` (24; `rules/local.json` keeps the default) in the directory's sweep
  (src/universe/expiry.ts:463-468), which is due every `expiry.sweepInterval` (60 s) of the directory's wall
  clock; in a `LocalSession` that clock is moved with the session's own (`ManualTime`), so the sweep runs once
  a minute OF THE FLIGHT, at any warp. It counts the account's PASSIVE debris only (the old cap counted every
  uncontrollable vessel and acted in the step that made the 25th).

**Measured** (`cases/debris-long.test.ts`, `logs/debris.log`): 30 covers of 60 kg left behind: 30 one second
later, **24 after 71 s**, 24 after 311 s and after a day on rails; the six oldest went, each with a fate
`limit` and a `vesselRemoved` event. 120 pieces: all 120 present until the sweep, 24 after it (96 fates
`limit`). Cost with 24 and with 120 pieces outside the island: a step 11.2 and 15.2 us, a frame
(`advance(1/60)` + `snapshot()`) 133 and 136 us.

**The gap.** The test that replaced the old cap (tests/unit/session/debris.test.ts:230) stops one second
after the 26th piece and asserts that none was removed; the budget itself is tested on the directory alone
(tests/universe/expiry.test.ts). A session whose sweep never ran (the time source changed, `sweepIfDue` moved
out of the upkeep) would pass every test of the tree. **Cure:** the scratch case's first test, as it is, in
tests/unit/session/debris.test.ts.

### 6. MINOR: `stats()` and `terrain.incompleteQueries` count the pilot's island only

`SessionStats.freeSteps / probeSubsteps / pairSubsteps` are documented as "of the session's islands"
(src/session/api.ts) and read the pilot's island and the ones it left (local.ts:890-894); a step of another
island of the session is not counted, nor is its `incompleteTerrain` (local.ts:578). Measured
(`cases/edges.test.ts` case 5b): two islands, 1,200 steps: "vessel steps of ALL islands in the window: 2400 |
stats() says 1200". The mission's gates "0 sub-stepped without a probe" and "zero incomplete terrain queries"
read these; they are right today because the mission has one island, and will be blind to a second ship once
contact-docking installs the pair hook. Cure: sum over `universeHost.islands` (and what dissolved islands
counted).

### 7. MINOR: the fleet's ten flights are pinned to nothing since the flip (checked here: they are still the old host's)

tests/unit/session/gate.test.ts (the ten flights on both hosts, "flies equal") was retired at the flip; its
last run was on 992b1e69, before universe-directory's deab8ef6 changed the host's work after every step,
before 706d5f19, the moves and the deletion. tests/unit/fleet asserts outcomes, no state. **Checked**
(`scripts/fleetAB.ts`; an export of ee8aca7c^ for `createWorld`, the working tree for `createSession`; the
retired test's own summary plus the state hash): all ten equal, file for file
(`fleet-world-*.json` against `fleet-head-*.json`), e.g. `fleet-kestrel-entry` 345,795 steps, state
`1427927231b42005` on both. **Cure:** pin the ten state hashes in tests/unit/fleet as local.test.ts pins the
ascent (`16fd40b66be8e5f4`); they are in `out/scratch/review-session-switch/fleet-head.txt`.

### 8. MINOR: four places where the session does not do what the contract's words say

- `debug.setUt` BEFORE `ready` moves the clock (706d5f19 made `step`, `advance` and `advanceRails` stand):
  "tick moved 1200 | cheatCounter 1", and the session then starts 10 s after `scenario.startUt`
  (`logs/ready.log`, case2b). `debug.setUt` while the clock is HELD moves it too (first run of case 3: 12,000
  ticks). Debug only, counted as a cheat, used by no page or tool (`git grep "debug\.setUt"` outside tests:
  none). Cure: the debug mutators throw the contract's sentence before `ready` and refuse while held.
- `commands.addNode` before `ready` succeeds and the node is there after it (every other command throws
  "LocalSession: await session.ready before the first step, advance or snapshot").
- `commands.jump` while held is refused with "Terrain data loading" also when the authority REFUSED the load
  (local.ts:1296); `warp.limitedBy` on the same snapshot carries the refusal's sentence.
- After `universe.detach()` the snapshot still names the craft as `activeVesselId` (sim.ts: "the vessel the
  viewer is seated in; null when there is none ... a pilot between ships"), while every command answers "Not
  at the helm" (`cases/edges.test.ts` case 7). The session follows the craft it left; a HUD cannot tell from
  the snapshot that nobody sits in it. No test pins either reading. The lead's to decide which is meant.

### 9. MINOR: leftovers of the two-host period

- DEAD CODE: `cycleActiveVessel` of `makeCommands` (src/session/commands.ts:150-168, the old host's rule over
  `w.island` and `w.far`) is overridden by the session's own `cycle` (local.ts:271) and never called; with it
  `CommandHost.far`, `controllable`, `takeVessel`, `tick`. The brief's scope 3 ("every dead path").
  `HOLDS_THE_CLOCK` stands twice (local.ts:74, warpLadder.ts:52).
- COMMENTS THAT DESCRIBE THE OLD HOST AS PRESENT, in this package's files: src/session/warpLadder.ts:93
  (`World.held`), tools/sim/realWorld.ts:26 ("while the session is the world orchestrator"); in other
  owners' (as the hand-off says): src/core/contracts/session.ts:11-15 and 336-341 ("OPTIONAL until step 4.3":
  the lead's tighten of `universe`, `stores`, `planning` and the v2 `PlayerCommands` is now due),
  controls.ts:137 and 150, sim.ts:662, simInternal.ts:3, src/sim/vessel/index.ts:2, src/sim/island/api.ts:17,
  src/render/ocean/vessels.ts:57.
- DOCUMENTS THAT SEND A READER TO WHAT IS GONE: docs/ARCHITECTURE.md:257 names
  `tests/unit/sim-world/tickPure.test.ts` (it is tests/unit/session/tickPure.test.ts); ARCHITECTURE 17.1
  (line 2790) still says "`createSession` returns `World`" until the switch; docs/MIGRATION_V2.md:385 says
  tests/unit/sim-world was "moved to tests/universe and tests/unit/sim-island" (26 files went to
  tests/unit/session); the migration table's rows 350-353 describe src/sim/world in the present tense;
  docs/PACKAGE_RULES.md names neither. The hand-offs of sim-core-v2, solar-system-sim, island-core,
  universe-directory and lead-baseline-v2 still name tests/unit/sim-world or src/sim/world, their verify
  commands among them (18, 16, 10, 8 and 7 lines);
  docs/WORK_PACKAGES_V2.json owned paths of sim-core-v2, island-core and session-switch name both directories.
- NONE LEFT of `sessionsOverTheUniverse`, `onLocalSession.config.ts` / `.setup.ts`, `createWorld`, `createSim`,
  the `Sim` alias (`git grep` over `*.ts`, `*.mjs`: only history and the two assertions of snapshotV2.test.ts).

### 10. MINOR (the lead's file): the mission's own comparison with the golden hash cannot be reached

tests/mission/full-mission.test.ts:522 fails on the golden's two tile-identity lines BEFORE lines 523-524
compare the steps and the hash with the golden. So "38 of 39, the one known red" is what a run with ANY hash
prints. The hash is asserted where it still counts: tests/unit/session/mission.test.ts:67 ("the session hash
is the golden one"), which is in the unit command and green. Until the user's consent re-records the tile
lines, a hand-off that quotes `test:mission` alone must quote the hash from `out/mission/nominal.json`; or the
two comparisons are put before the tile lines.

### 11. NOTE for bodies-activation: every hand-over between an island and the far set reloads the away body, and the whole session stands meanwhile

The island's slot (`body:<island>`) and the far set's (`far:<set>:<body>`) are two holders; when one lets go
before the other has asked, the body is released and read again (`logs/seat12.log`: `"loaded":[]` after the
detach and again after the attach). The session's clock is held for the load, for every craft: after a launch
from a craft that stays behind within reach of an away body's ground the session is held (`iv`: `"held":true,
"pending":true`) and the new craft on its pad does not move until that body is back; when the seat is taken
back at the away body the clock stood in 141 of 240 frames of a loop that yields 5 ms every 20 frames, tiles
from disk. It is what widens finding 1's window. Not this package's rule (island-core's slots, the host's
hand-over).

### 12. MINOR: the app-frame baseline handed to the next packages does not reproduce

Hand-off 3.5 and 8 give app-integration-1 a baseline for `session-frame.perf.spec.ts`: frame 5.385 / 2.765 /
2.785 ms, sim stage 0.491 / 0.423 / 0.496 ms. On HEAD the same spec reads 2.960 / 1.530 / 1.825 ms and 0.321 /
0.279 / 0.355 ms, and between the five loads of ONE run the pad's frame goes from 2.75 to 4.99 ms as other
jobs start (section F). A later package that compares its own run with those figures will "find" a halving or
a doubling that is the machine's. Cure: the hand-off says that the figures are one day's and that a
comparison is two arms in one run; the instrument can serve two commits in one run (the builders' batch
did).

---

## A. The flight (item 1)

| What | Command | Result |
|---|---|---|
| The mission | `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission` (`mission-1.log`) | **38 of 39**, 138.1 s; the one red is the golden's two tile-identity lines (full-mission.test.ts:522). `out/mission/nominal.json`: hash **`d534fd6218d2189d`**, **596,915 steps**, 65,670 rails advances, 17 milestones. Not run with `MISSION_UPDATE_GOLDEN`; tests/mission not edited |
| The unit command of the hand-off's 2c | `SOLAR_SYSTEM_FLIGHTS=1 ... npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` (`unit-1.log`) | **82 files, 750 of 750**, 748.7 s (beside three other jobs) |
| The boundary test | `npx vitest run tools/dev/boundaries.test.ts` (`logs/boundaries.log`) | **93 of 93** |
| WHAT THE BUILDERS' COMMAND LEAVES OUT of the brief's SELF-VERIFY and of the gate's first line, run here | `npx vitest run src/universe tests/universe tests/unit/sim-vessel/trajectory-fixtures tools/dev/guard-pins.test.ts` (`logs/universe.log`) | **45 files, 652 passed, 1 skipped**, 91 s. The moves and the deletion (76912191, ee8aca7c, ac176b06) put two modules into src/universe and changed import lines of src/universe/objectives.ts, tests/universe/hostRig.ts and messages.test.ts; the hand-off lists no run of tests/universe or of the six fixtures after them |
| The flight on both hosts once more | `scripts/missionAB.ts` on an export of ee8aca7c^ (section E) | `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances on `createWorld` and on `createLocalSession` |
| The mission at the review's end (06:56 UTC) | `npm run test:mission` on the working tree at a30ea20b, which then held universe-directory's six later commits AND another builder's uncommitted src/universe/host.ts, pads.ts and ruleSwitch.ts (`mission-2.log`) | **38 of 39**, the same one red, 127.0 s; `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones |

**Does the proof see what it saw?** Yes. `git diff 74525ac1^ HEAD -- tests/mission vitest.config.ts`: two
lines (the type `WorldStats` -> `SessionStats`, one comment). No comparison was weakened, skipped or
re-pointed: the 400-tick guard of the attended craft and the clamps, the debris fates (9 fates, 3 survivors,
2 s and 500 m), the QA scenario captures, the envelope and the same-start reference all run and pass as
written. The 17 milestones IN EVERY FIELD are compared to the bit with the recording made on the old host
(tests/unit/session/mission.test.ts:73 against `mission-milestones.json`), and the golden hash there (line
67). One weakness is older than the package (finding 10).

## B. What died with the old host (item 2)

From `git show ee8aca7c^:src/sim/world/*` (exported to `pre-delete/`), behaviour by behaviour:

| Old (src/sim/world) | Where it is now | Tested there |
|---|---|---|
| `sim.ts` constructor: scenario and pad by name, the rules, the body frames with the lost distance, the policy, the far set with `protect` | `LocalUniverseSession` constructor (local.ts:194-283), `UniverseHost` (host.ts:520-562) | scenario, pads, snapshotV2 tests |
| `place` / `initialise`: A PROVISIONAL ISLAND AT CONSTRUCTION, so `snapshot()` answered before `ready` | Gone by design: the craft enters the universe at `ready` (local.ts:373-419); before it `peek`/`snapshot` throw the contract's sentence and the clock stands (706d5f19) | section D, case 2 |
| `setControls`, `liveInput`, `relimit`, `takeVessel`, `handOver` | local.ts:423-496; the seat changes go through the directory (U16 leave, U8b attach) | debris.test "vessel cycling", universe.test; NOT the held case (finding 1) |
| `mustIntegrate`, `held`, `terrainRefusal`, `terrainPending` | local.ts:512-556, 849-853, over every island and the far set | lazyBody, lazySlots, protocol |
| `step`: island, far set, `absorb`, ages | `UniverseHost.step` and its `after`; `others()`; `absorbView` | the mission; tickGrid, tickPure |
| `absorb`: events to the view and the objectives; arrivals to the roster; departures to the fates | `heard` (listener), `absorbView`, `lost` | commands.test; the arrivals of OTHER islands are lost (finding 2) |
| `upkeep`: formation, the debris sweep, compaction, the roster, "Every command part was lost" | `UniverseHost.upkeep` (form, `fragments`, `sweepIfDue`, compact); local.ts:692-703 | tests/universe; debris.test; finding 5 |
| `form` (formation about the active vessel) | `UniverseHost.form` (host.ts:2568) | the mission's tiers, debris.test |
| `advanceRails`, `advance`, the warp ladder's use | local.ts:727-847 (+ other islands' events, `warpTo`, `hold`) | warp, rails, railsEquivalence, browserLoop |
| `blocks`, `snapshot`, `peek`, `stateHash`, `debrisLog`, `clearance` | the same members | viewReference (200 states of the old host), snapshotV2 |
| `stats` | the pilot's island only (finding 6) | - |
| `mission.ts` `MissionWatch` | `ObjectivesObserver` (src/universe/objectives.ts) over the same `MilestoneEvaluator` and `FlightRecord` (moved by `git mv`). ONE RULE CHANGED, by the lead's decision of 2026-11-30: a `crewLost` of ANOTHER vessel no longer fails the mission | mission.test.ts:73 (17 milestones to the bit); heldShip.test.ts |
| `environment.ts`, `terrainPolicy.ts` | two re-export shims (`WorldEnv`): no importer was left | - |
| `commands.ts` `makeCommands` | src/session/commands.ts, unchanged (its `cycleActiveVessel` is dead: finding 9) | commands.test |
| `commands.ts` `makeDebug` | `LocalUniverseSession.makeDebug` over src/universe/sessionSupport.ts: the same three mutators; `setUt` is forward only | debug.test.ts (7 tests); finding 8 |
| `debris.ts` fates | `DebrisLog` (src/session/debrisLog.ts), `lost` (local.ts:624-647) | the mission's fates; debris.test |
| `debris.ts` sweep: fragments | `UniverseHost.fragments` | debris.test "small-fragment expiry" |
| `debris.ts` sweep: `MAX_DEBRIS` 24 | the directory's budget (finding 5) | the directory only |
| `api.ts` | `PILOT_ACCOUNT`, `SessionStats` (the same fields). `CreateSimOptions.ground` died: `createSession` never passed it | - |

**The debug surface.** No page and no tool reached the session's `debug` (`git grep "\.debug\b"` over src,
labs, tools, deploy, tests/browser: the hits are render features' own `debug`, the fakes', and
src/app/testHooks.ts:4, which says that nothing there reaches it). The mutators stand; what went is a jump
BACKWARD in time, which no caller in the tree makes.

**So, of what the game relied on, lost with the old host:** the pieces of a second ship in the snapshot
(finding 2). Everything else is carried, or changed by a recorded decision.

## C. The tests that were retired or moved (item 3)

Every `it(...)` title of tests/unit/sim-world and tests/unit/session at 74525ac1^ (166 titles in 36 files;
src/sim/world held no test) against every title of the tree today (`scripts/titles.mjs`, `missing.mjs`):
**ten titles exist under no path**; every other file moved with its body unchanged but for the import of the
fixtures (`diff` of each pair: 2 lines; lazySlots 7, snapshotV2 12, commands 4).

| Retired | The stated reason | Judgement; the property that is no longer tested |
|---|---|---|
| gate.test.ts, 4 titles (the fleet's ten flights "flies equal") | a comparison with a host that goes | Sound as a reason. LOST: "the fleet's flights are bit for bit what they were" has no pin (finding 7; checked equal here) |
| local.test.ts "the ascent ... equal to the bit at every 25th control tick, the same session hash" | now pins what both had | Sound: the counts and the end hash are pinned; the states between are covered by the mission's guard (the same flight) |
| sim-world/heldShip.test.ts, 2 titles (World's held ship) | D29: such a ship runs in its own island; tests/unit/session/heldShip.test.ts | Sound (a recorded decision). LOST: "a target on such a ship reads the rate at which the range changes" (the old test compared it within 1 m/s; islands.test.ts:94 asks only `Number.isFinite`). Checked here (`cases/other-island.test.ts` case 10): said -427.79 against measured -427.79 m/s (same body), -4586.72 against -4586.72 (the pilot about the Moon): sound, untested |
| debris.test.ts "keeps at most 24 uncontrollable vessels ..." and "pieces inside the bubble are never removed for the cap" | the budget is the directory's | The two tests were re-written to assert that NOTHING is removed. LOST at the level of the session: that a budget acts at all, oldest first, announced (finding 5) |
| snapshotV2.test.ts "createWorld with renderRoot rootBody ..." | renamed to `createSession` | The same body |

The two lazySlots tests and `recordMilestones.ts` are as the hand-off says. Hand-off 4.1 and 4.3 are accurate.

## D. The contract (item 4)

`LocalUniverseSession` against session.ts, with the reviewer's cases (all in `cases/`; what each did):

1. **Before `ready`** (`before-ready.test.ts`): `peek`, `snapshot`, `setControls`, every command but one, and
   `nextEventUt` throw the contract's sentence; `step`, `advance`, `advanceRails` do nothing; `held` false,
   `terrainPending()` non-null, `stateHash()` answers; `universe.detach/attach/rename` are refused; the stores
   answer (9 pads, no ships). A session touched in all these ways and then made ready is the session nobody
   touched (hash `fb91c601fd0f279d` both; after 240 frames `b61d22bb40ba96d6` both). A frame loop that never
   awaits gets an exception from `setControls` and from `snapshot` in every frame until `ready`.
   `universe.spawn` before `ready` waits and is then refused "The craft could not be seated: No session";
   nothing of it stays. The two calls that DO act: finding 8.
2. **A warp request while held** (`held-requests.test.ts` case 3, a refused body): `setWarpLevel(5)` refused
   with the authority's sentence; `setWarpLevel(2)` answers `{ ok: true, reason }` with the level unchanged
   (the old host's rule for physics warp); `warpTo` accepted, nothing moves, and after the hold it does not
   act by itself; `jump` refused (finding 8); `hold(true)` gives rate 0 with `limitedBy.kind` 'held'; steps,
   a second of frames: tick and hash unchanged. Sound.
3. **A snapshot/peek pair across frame epochs** (`edges.test.ts` case 4): a seat taken about the Moon and
   taken back between two `snapshot()` calls, a `peek()` between: epoch 0 -> 2, `peek` shows the pending
   rebase twice without draining, `snapshot` carries the rebase composed over both (zero: the origin is the
   Earth again) equal to `previous` of epoch 0, a held ROOT point lands 0 m from where it belongs, two
   `activeVesselChanged` events drained once and none after. The presented pose of a craft just taken from
   rails lags the state by `v x lag` to the millimetre. Sound.
4. **Two sessions made from one library on one terrain authority** (case 5), both made before either is
   ready, stepped in turns in unequal portions: each has the hash of a session flown alone
   (`76140343dc1a3006` three times); islands `i2` and `i2`, policies `policy-5`, `-6`. Sound.
5. **A session let go while it holds terrain**: finding 3. There is no dispose to call.
6. **The leave of a seat in a burn in the air** (case 7): `detach()` 25 s into the ascent: the engines stop
   (U16), the craft is `unattended` in its island and flies on, `setControls` does nothing, `stage` and SAS
   answer "Not at the helm", rails warp is refused, the craft falls and is lost with its fates on record, the
   mission fails "Crew lost: Impact". Sound but for the snapshot's `activeVesselId` (finding 8).
7. **The view follows a piece without a seat** (case 8): the capsule destroyed outright: the session follows
   the heaviest piece, "Every command part was lost", no exception in 90 s. Sound.
8. **`cancelSpawn`**: finding 4. **A seat taken while held**: finding 1. **What a second island sheds**:
   finding 2. **`stats()`**: finding 6.

## E. The numbers the builders state (item 5)

**(a) The step cost.** The method is sound for what it measures: both hosts in one process, 80 alternating
blocks of 240 steps, the median, twice, on a machine with every slot free; both hosts end in the same state.
What it does not measure: (1) two of its six "regimes" are not what they are called, as the builders say
(`qa-entry` coasts above the air for the whole window; the drogues flight ends inside it); (2) no window has
debris in flight outside the island; (3) no rails advance is timed (the mission makes 65,670).
RE-MEASURED on the last tree with both hosts (an export of ee8aca7c^, `scripts/missionAB.ts`): the scripted
pilot flies the whole mission on each host, order world, session, session, world; the time INSIDE `step`,
`advanceRails` and `peek` is summed per phase (between milestones). Both hosts: `d534fd6218d2189d`. The
machine was busy (the two flights of one host differ by up to 5 % as a whole), so each ratio is a range (the
session's two flights over the old host's two):

| Phase (steps) | Old host, us a step | Session | Ratio |
|---|---|---|---|
| after FAIRING_JETTISON: second stage burning, debris outside the island (47,660) | 12.8 to 13.8 | 15.0 | **1.09 to 1.18** |
| after LUNAR_ORBIT: the descent (98,488) | 19.1 to 20.3 | 20.8 | 1.02 to 1.10 |
| after LUNAR_LIFTOFF (85,488) | 19.3 to 19.4 | 20.3 to 20.6 | 1.04 to 1.07 |
| after MOON_SOI_EXIT: coasting (9,380) | 6.8 to 7.0 | 8.1 | **1.16 to 1.20** |
| after EARTH_PERIGEE_TARGETED: coasting (13,282) | 8.1 to 8.7 | 9.5 to 9.8 | **1.09 to 1.20** |
| after ENTRY_INTERFACE: THE ENTRY ITSELF, heating (73,540) | 14.3 to 14.8 | 15.4 to 15.5 | 1.04 to 1.08 |
| after DROGUE_DEPLOY (9,320) | 14.7 to 15.2 | 16.1 to 17.6 | 1.06 to 1.19 |
| the whole flight (596,915) | 37.6 to 39.6 | 40.3 | **1.02 to 1.07** |
| a rails advance (65,670) | 7.2 to 8.3 us | 12.4 to 13.1 us | **1.5 to 1.8** |

(The other nine phases are inside the noise; `logs/missionAB.log` has all sixteen.) So: the builders' figures
stand (cheap coasting steps 1.13 to 1.20 by about one microsecond; heavy regimes within 10 %; the real entry
within 10 %); the whole flight costs 2 to 7 % more inside `step`; ADD to the stated deviation that a rails
advance costs half as much again (+5 us each: 0.3 s of a 33 s flight) and that the ascent with debris outside
the island is over the line by about 2 us a step, not "under one microsecond".

**(b) "The app's sim stage, +0.04 to +0.08 ms a frame, is explained: cold caches."** A HYPOTHESIS WITH A
MODEL BEHIND IT, NOT ESTABLISHED. What there is: one headless experiment at one setting (a walk over 256 MB
before every frame) whose result has the page's order of magnitude; no trace of the page. Held against a
dose-response of the same experiment (`scripts/frameColdDose.ts`, both hosts, busy machine; us a frame, old
host / session / difference):

| Walked before each frame | pad, 1x | low orbit, 1x | low orbit, 4x |
|---|---|---|---|
| 0 | 86 / 101 / +15 | 50 / 56 / +7 | 89 / 99 / +10 |
| 8 MB | 124 / 150 / +26 | 55 / 74 / +19 | 135 / 163 / +28 |
| 32 MB | 272 / 347 / +75 | 171 / 200 / +29 | 231 / 265 / +34 |
| 128 MB | 426 / 508 / +82 | 286 / 316 / +30 | 346 / 406 / +60 |
| 256 MB | 383 / 460 / +77 | 306 / 340 / +34 | 376 / 430 / +55 |
| THE PAGE (hand-off 3.5) | 450 / 491 / +41 | 358 / 423 / +65 | 414 / 496 / +82 |

The page's level is reached only when everything is evicted (128 MB and more, on a processor with a third-level
cache of that order): that the page runs its session THAT cold is assumed, not shown. And the model does not
give the session's extra twice alike: in this run it is largest at the pad (+77 to +82) and smallest in orbit
(+30 to +34), the page's the other way round; in the builders' run it had the page's order and 60 % of its
size (+26 / +42 / +52 against +41 / +65 / +82). Two runs of the model differ by more than the effect. The page's two
orbit rows say one more thing: from 1x to 4x (six more steps a frame) the stage grows by 56 us on the old
host and 73 on the session, so about 60 us of the session's extra is PER FRAME and about 3 us per step: a
fixed cost a frame, which a cold first touch would give and which per-frame work of the session (the stores,
`held`, the journaled `setControls`) would give as well.
Since then the page's level itself has moved: on HEAD the sim stage reads 0.29 to 0.32, 0.21 to 0.28 and 0.31
to 0.40 ms on loads with the machine free (section F), under the model's all-evicted rows: the match of
levels in 3.5 was one day's.
**What would settle it:** the two arms can still be served (the control arm's commit object 34095ef3 is in
the object store until `git gc`): in each, time `advance` and `snapshot` apart and the first step of a 4x
frame apart from the seven after it (if the caches explain it, the first step carries the cost in BOTH arms
and the session's extra sits there), or a CPU profile of the main thread over the `sim` stage, self time by
function, on both arms. Either is one GPU batch of ten minutes. For the lead's decision it matters little:
the frame's median moved by 0.4 to 2.4 %.

## F. The browser lines after the deletion (item 6)

Every batch through `node tools/dev/heavy.mjs --class=gpu`, one at a time, the review committed before each.
A run serves a snapshot of HEAD; the tree moved under the review (four builders committing), so each batch
names its pages. Logs: `gpu-*.log` in the scratch directory.

**(i) The integrated budget with `BUDGET_COMPARE=1`, and the session's frame** (`gpu-1-budget-frame.log`;
2026-12-03 05:05 to 05:28 UTC, 23.1 min; `[harness] PAGES SERVED: commit ce8fdc17`, `NOT SERVED
(uncommitted): nothing`; that commit is universe-directory's F8 over the reviewed tree: it changes
`UniverseHost.range`, which a `LocalSession` does not run, and the pads): **11 of 11.**

| Row | Frame's median, ms | Recorded | |
|---|---|---|---|
| pad lift-off | 5.14 | 5.09 | +1.0 % |
| ascent 10-40 km | 2.88 | 2.86 | +0.7 % |
| LEO | 2.46 | 2.44 | +0.8 % |
| LEO cockpit | 2.76 | 2.74 | +0.5 % |
| lunar descent | 2.85 | 2.84 | +0.5 % |
| reentry | 2.42 | 2.39 | +1.4 % |
| splashdown (waived at +3.8 %; five loads) | 4.50 | 4.37 | +3.0 % |
| stony ground | 5.31 | 5.25 | +1.2 % |
| among kiawe | 4.67 | 4.59 | +1.8 % |
| thickets from 120 m | 5.64 | 5.57 | +1.4 % |

Every row within 3 % on the median (the sums of the p99s are 13 to 29 % up, as STATUS says of every run since
Chrome 158). As the hand-off says, these pages fly the fake session: the table cannot see the switch.

`session-frame.perf.spec.ts`, label `review`, five loads, 600 frames each (the app's page on the real
session); median load (range of the five):

| View | Frame function, ms | Sim stage (mean), ms | The hand-off's baseline (3.5, commit 32304882, Chrome 157) |
|---|---|---|---|
| pad, 1x | 2.960 (2.745 to 4.985) | 0.321 (0.290 to 0.491) | 5.385 and 0.491 |
| low orbit, 1x | 1.530 (1.280 to 2.050) | 0.279 (0.207 to 0.322) | 2.765 and 0.423 |
| low orbit, 4x physics warp | 1.825 (1.585 to 2.095) | 0.355 (0.310 to 0.395) | 2.785 and 0.496 |

**THE BASELINE DOES NOT REPRODUCE (finding 12).** Loads 1 to 3 ran with every CPU slot free: 2.75 to 2.96 ms
at the pad, about HALF of the hand-off's 5.385; loads 4 and 5 ran beside a job that had started (the log's
"beside the measurement" line): 4.99 and 4.47 ms. The instrument reads the machine and the browser as much
as the session; its value is in two arms flown minutes apart, as the builders flew them.

**(ii) tests/browser/integration, functional, in two halves by file.**

HALF A (`gpu-2-functional-A.log`; 05:46 to 06:12 UTC, 26.5 min; `PAGES SERVED: commit e20c32f2`; `NOT SERVED
(uncommitted): modified src/client/net/netSession.ts`, another builder's file: the pages have the
commit's): `chase-framing`, `clouds`, `multi-pad`, `origin`, `pad-pools`, `terrain`: **24 tests, 20
passed, 4 failed, and the four are four of the five known ones with the builders' numbers to the digit:**

| Test | This run | The builders' run 1 and their triage on 992b1e69 |
|---|---|---|
| `clouds.spec.ts:154` (b) aerial perspective of a plume 50 km away | 0.854 against 0.726 (allowed 0.06) | the same |
| `multi-pad.spec.ts:45` | 9 pad ids where 1 is expected (line 88) | the same |
| `terrain.spec.ts:126` (d) for the Earth | 30 views with a line | the same; (d) for the Moon passes in both |
| `terrain.spec.ts:185` (e) | correlation 0.653 (wanted above 0.7) | the same |
| `origin.spec.ts:145` lunar-surface-cockpit (the fifth) | PASSED (1.3 min, Chrome 158) | red once under Chrome 157, green since |

GREEN ON THE REAL SESSION: `chase-framing` 5 of 5 (the app's page: qa-leo, qa-translunar, qa-lunar-orbit,
qa-trans-earth, qa-entry) and `pad-pools` 2 of 2 (the pad and the lander on the Moon at 1440p); `origin` 10
of 10, `clouds` 2 of 3, `terrain` 1 of 3. Nothing else is red.

PICTURES LOOKED AT: 13 of the 90 this half wrote under out/screens (9 of core-support, 24 of integration, 57
of presentation-sweep, 53 of them the origin test's triples); the other 77 were NOT looked at. The app on
the real session at the pad (`pad-1440p-rest.png`: the stack on its mount, T+00:00:00, radar 19.1 m "on
pad", the launch panel with the plane crossing and the azimuth; `pad-1440p-back-settled.png` after the map
round trip: the same pad six seconds of the clock on, the plane crossing counted down from 9:54 to 9:48), in
low orbit (`chase-qa-leo.png`: 201.9 km, 7,797.6 m/s, apoapsis 257.2 and periapsis 181.0 km, "Limited to
x50: altitude too low"), on the translunar coast, in lunar orbit, on the entry coast and landed on the Moon
(`lunar-surface-1440p-rest.png`: 0.0 m landed, 0.17 g, "0.1 m - on target"): every number is one the
scenario should show and the HUD, the staging panel and the navball are whole.
`origin/lunar-surface-cockpit.focus.png` and its difference picture (the fifth known red, green here): the
cabin's window on the lunar ground; the difference is black but for a few specks along two edges. Of the red
tests' pictures: the plume against the haze, the site from above, a coast at 50 km, and
`coverage-edge-earth-5km-L11-x0.png`, which is open sea with a glint and no land in it. For request session-switch-6's owner, as a hint and not a diagnosis (the
metric's code was not read): the log's "worst line strength ... shading 256493292.1" is a boundary step
over a median column step, and on a picture of nothing but sea that median is next to nothing.

HALF B (`gpu-3-functional-B.log`; 06:23 to 06:49 UTC, 25.1 min; `PAGES SERVED: commit ff0e8247`, `NOT SERVED
(uncommitted): nothing`): `contact` 3, `exact` 2, `exposure` 7, `lab` 4, `menu-core` 3, `presentable` 1,
`water` 7, all green; `shadows` 6 of 7: **34 tests, 33 passed, 1 FAILED, AND THIS ONE IS NOT AMONG THE KNOWN
FIVE:**

`shadows.spec.ts:50` "(c) the lunar terminator from 20000 km shows crater shadows", line 124, "shadows only
darken": **12,257 of 103,919 lit pixels (11.8 %) are BRIGHTER with the terrain's shadows than without them**
(allowed 0.2 %). The same test in the builders' run 1 (pages of 151dbfbb, `run1.gate.log:278`): 405 of
104,011 pixels shadowed, **0 brighter**. The 5,000 km twin is green here (0 brighter).
- NOT THE SWITCH'S: the page is labs/integration with `features=terrain,sky&scene=lunarOrbit` and no
  `sim=real`: the fake session; nothing of src/session is in it.
- WHAT CHANGED IN WHAT THAT PAGE LOADS between the two commits (`git diff --stat 151dbfbb ff0e8247 -- src/render/core
  src/render/sky labs/integration src/core/fakes`): home-by-role's commits of today: src/render/sky/probe.ts
  (179 lines: the sky probe's albedo maps on first need, 16eaf735) and feature.ts, src/render/core/frame/
  bodies.ts and math.ts, lighting/deferred.ts, renderer.ts, labs/integration/main.ts, and the fake session.
  The test's own comment (lines 97 to 102) tells of the night side lit by the environment probe "by whether
  the probe had finished its first cycle" on 2026-11-12: the same organ.
- THE TWO PICTURES LOOKED AT (`shadows-terminator-20000km.png`, `...-no-terrain-shadows.png`): the half Moon
  with its crater shadows along the terminator in both; to the eye they are one picture (the difference the
  test measures is in the scene's luminance, not visible at this size).
- THE RE-RUN (`gpu-4-shadows-rerun.log`; the one test three times, `--repeat-each=3`, 58 s; `PAGES SERVED:
  commit 6435ea21`): **red, GREEN, red. The page has two states by load:** the green load has the builders'
  numbers to the pixel (405 of 104,011 shadowed, 0 brighter), the two red loads this batch's to the pixel
  (393 of 103,919 shadowed, 12,257 brighter). Whether it had two states before today is not known (the
  builders' run was one load, green).
- FOR THE LEAD: a test that is red on two loads of three on HEAD, on a page without a session; this review
  found it and does not own it; by the diff its owner is home-by-role or sky-lighting.

BOTH HALVES: 58 tests, 53 passed, 5 failed: the four known ones and this one. (The builders' run 1 before
the deletion: 53 and 5, the fifth being `origin` lunar-surface-cockpit, which is green here.) Of the 102
pictures half B wrote, 2 were looked at (the two above); the other 100 were not.

**"Fails on the commit before the flip too", from the builders' logs** (read; the old commit was not
re-flown):
`out/scratch/session-switch-2/run2.log`, pages of 992b1e69 (the commit before the flip; the header says "a
snapshot of that commit, WHICH IS NOT HEAD"): `clouds.spec.ts:154` (b), `multi-pad.spec.ts:45`,
`terrain.spec.ts:126` (d) for the Earth and `terrain.spec.ts:185` (e) FAIL there; (d) for the Moon and
`origin.spec.ts:145` lunar-surface-cockpit pass. "Fails on the commit before the flip too" is CONFIRMED for
the four, with one limit the requests state: the specs, the reference images and the tiles are the working
tree's in every run, so the red is "old page code on today's tiles and specs", which clears the switch and
does not date the fault.

**The reference images after the deletion: what "33 of 33" proves.** The hand-off (2c) rests on two runs of
others on a02713ce and 74dd85f3. All eight session-driven references were RE-RECORDED after the deletion (the
lead's groups 4 and 5, e05a6efa and a02713ce, 02:18 and 02:26 UTC; the deletion is 01:41 UTC):
tests/browser/baselines.manifest.json has another `sha256` for each of the eight at HEAD than at ee8aca7c,
where each is still the one of before the flip. So those 33 of 33 say that the session reproduces its own
pictures; the ONLY comparison of the session with the old host's pictures is the builders' run 1 before the
deletion (five checkpoints at 0 pixels, three differing in the sea as two views without a session do), and
the deletion's commit, which moves modules and changes no statement a page runs. That is enough; it is less
than the sentence says.

## G. The two tools moved onto `createSession` (item 7)

| Tool | What was run | Result against hand-off 5a |
|---|---|---|
| tools/audio/entryProfile.ts | NOT the tool itself: it writes the tracked labs/audio/entryProfile.json. The builders' statement-for-statement copy that writes nothing (`out/scratch/session-switch-2/entryProfileAB.ts`), on HEAD (`logs/entryProfile.log`) | **As claimed, to the byte:** sha256 `fda25f563bf85058`, 213,604 bytes, 2,332 samples over 1,165.5 s, 112 events, SPLASHDOWN 1,165.75 s, state hash `6187a1b987159912`; the file in the tree is `dc84183e5a88cf1e`, 213,394 bytes (stale, as 5a says: audio's and the lead's to re-record) |
| deploy/bench/derating.ts | (1) the builders' `deratingAB.ts` on HEAD (`logs/deratingAB.log`); (2) THE ROLE ITSELF from the server bundle the stack built at 04:12 UTC, after the deletion (`data/stack/server/main.mjs`: it holds no `createWorld`): `ROLES=derating BENCH_TILES_DIR=data/tiles BENCH_DEFS_DIR=data/defs BENCH_WORKERS=1 BENCH_SECONDS=10 BENCH_IDLE_S=1 node data/stack/server/main.mjs` (`logs/derating.log`) | (1) the six hashes of 5a, each equal (`87c00a57b64690d5`, `c1327bde87743330`, `4d88bc518b75d5ba`, `12bcd818e4db6114`, `847a84269111cb97`, `2ec37ab2eaf24e63`). (2) The role runs on the session: 1 worker, 1,200 ticks, no overrun, per tick of six steps p50 360 us, p99 1,749 us, 0.0154 vCPU-seconds per vessel-second (recorded on the old host, platform-delivery's hand-off: 204 / 2,394 us and 0.010 to 0.016 on this machine, quiet; today's run stood beside four jobs: not a comparison) |

## H. Checked and found sound (briefly)

- The flight, its guards and its gates on the session (section A); the fleet's ten flights against the old
  host (finding 7); the transfer flights (15, in the unit command).
- The moved modules: `diff` of pacing, warpLadder, stateHash, commands (but for `makeDebug`), the fates'
  record against `ee8aca7c^`: comments and import paths only.
- The moved tests: bodies unchanged (section C).
- No import of the old host; the boundary test; `src/sim` exports `seededCraftIds` and `CraftIdSource` only.
- The debris rules in effect (finding 5); the events drained once; the frame epochs; two sessions on one
  authority; the leave of a seat; the session before `ready`; the hold (section D).
- The hand-off: its numbers are what its logs say (`h1-unit.log`, `h3-unit.log`: 82 files, 750; `h2`, `h4`:
  38 of 39 three times; `run1`: the per-load frame samples behind 3.5; `run2.log`: 11 of 11 and the triage).
  It is candid about what it did not do.

## What the lead must decide

1. Finding 1: who cures it (the host's `moveIn` is universe-directory's, the seat's assertion is the view's,
   the session's `takeVessel` this package's) and that the activation does not return to a page with seats
   before it is cured.
2. Finding 3: `dispose()` into the session contract (the lead's file), and who calls it.
3. Finding 4: the contract's sentence "always in a `LocalSession`, which answers a spawn at once" is not
   true of a browser; either the session withdraws a spawn in flight or the sentence changes.
4. Finding 8, last item: what `activeVesselId` is after a `detach()`.
5. Finding 10: the two golden comparisons before the tile lines, while the user's consent is open.
6. Section E: the stated deviation on the step cost gains two lines (a rails advance 1.5 to 1.8; the ascent
   with debris outside the island about 2 us a step over); "explained: cold caches" in MIGRATION_V2 step 4.3
   and in the hand-off is a hypothesis.
7. Section F: the new two-state red `shadows.spec.ts` (c) at 20,000 km goes to its owner.

## What could not be checked

- The reference images on both hosts: the builders flew no host A/B (the lead's decision) and none can be
  flown on HEAD; the evidence is five session-driven checkpoints at 0 pixels before the deletion (section F
  says what the 33 of 33 after it prove). The image gate itself (`ultra-gate.spec.ts`) was not flown here.
- The browser MISSION (app-integration-1's), `curve-ab` (skips itself), `quality-ab` and `quality-levels`
  (not lines of the gate), the bench spec (green in the builders' run 2 after the deletion).
- 167 of the 192 pictures the two functional halves wrote were not looked at (section F names the 15 that
  were).
- The cause of the new red `shadows.spec.ts` (c): placed by a diff, not found.
- Finding 1 in a browser: the case is headless (the staged library on the baked tiles); no page has an away
  body today. Whether `spawn`, `cycleActiveVessel` or a merge can open an island over a waiting far object by
  another road than `attach` was not searched beyond the cases named.
- The derating figures at 2, 4 and 8 workers and on Railway.
