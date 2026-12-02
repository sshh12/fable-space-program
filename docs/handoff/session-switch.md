# session-switch (wave 4.3): hand-off, kept as a running state

The gated switch: `createSession` returns `LocalSession` over the universe code (src/session over
src/universe), every flight suite of wave 4 passes on it, the single-clock host `World` (src/sim/world) is
deleted. Builder 1 of the package, 2026-12-02.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-02, first hour: PHASE (a) IN FLIGHT. `createSession` still returns World; the gate is being flown
  on LocalSession behind the test-only switch (`sessionsOverTheUniverse`,
  `tests/unit/session/onLocalSession.config.ts`). Nothing of src is changed yet.

## 1. The plan, and one departure from the lead's order

(a) The gate on LocalSession with World present, behind the existing switch: section 2, first column.
(b) `createSession` returns `createLocalSession`; the tests that are about World are retired or moved; the
whole gate again, the browser lines for the first time (they need the flip: a page has no test switch).
(c) World deleted.

THE MODULES MOVE WITH THE DELETION, NOT BEFORE IT: `src/sim` may not import `src/session` or `src/universe`
(tools/dev/boundaries.test.ts), and World (src/sim/world/sim.ts) imports every module that moves (the pacer,
the ladder, the commands, the fates, the hash, the milestones). While World stands they stay where it can
reach them; the commit that moves them is the commit that deletes it. A move changes no statement, and the
headless gate is flown again after it.

## 2. The gate, line by line

| Gate line | Command | (a) LocalSession behind the switch, World present | (b) after the flip | (c) World deleted |
|---|---|---|---|---|
| The mission: the trajectory guard, the gates of ARCHITECTURE 31.1, the three perturbed starts, the golden | `MISSION=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run --config tests/unit/session/onLocalSession.config.ts` (after the flip: `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`) | 38 of 39; STATE HASH `d534fd6218d2189d`, 596,915 steps (out/mission/nominal.json), 225.9 s. The one red is the two tile-identity lines of tests/mission/golden.json (the tiles were re-baked; re-recording them is the user's to allow: not run, not edited) | | |
| solar-system-sim's transfer flights (Mercury x2, Dione x2, Mars x4, Venus x2, Callisto x3, Phobos x2) | `SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run [--config ...onLocalSession.config.ts] tests/unit/solar-system/transferFlight.test.ts` | 15 of 15 (964 s of wall beside another builder's fuzzer) | | |
| fleet-data's flights (the seven ascents, the Kestrel entry and splashdown, the Egret landing and return, the Albatross departure at 4x) | `... npx vitest run [--config ...] tests/unit/fleet`; World against LocalSession flight by flight: `tests/unit/session/gate.test.ts` | green on LocalSession (tests/unit/fleet whole) | | |
| The fake session's conformance against the real session | `... npx vitest run [--config ...] tests/unit/fakes/fakeSession.test.ts` | 72 of 72 | | |
| tests/unit/sim-world (27 files), tests/unit/flight-ui | `... npx vitest run [--config ...] tests/unit/sim-world tests/unit/flight-ui` | 5 red, the five the reviewer counted: `debris.test.ts` "keeps at most 24 uncontrollable vessels" (26: World's own `MAX_DEBRIS`), `heldShip.test.ts` 2 (World's held ship), `lazySlots.test.ts` 2 (they name World's slot `body:local`; LocalSession's is `body:<island id>`, here `body:i2`). The run in one command with the three lines above: 46 files, 405 tests, 400 passed | | |

## 3. Step cost per regime, LocalSession against World: NOT WITHIN 10 %

Acceptance: "step cost per regime on LocalSession within 10 % of the wave-3 World". NOT MET. Measured before
the switch with both hosts in one process (`out/scratch/session-switch/stepCost.ts`, git-ignored; the text is
below in 3.3): the whole session step (`step()`: the island, the view's upkeep, the objectives) in six states
of the real mission on the real tiles, 30 alternating blocks of 240 steps per host, microseconds per step,
MEDIAN of the blocks and the least block. The machine ran other builders' jobs (PACKAGE_RULES 16: provisional).

### 3.1 As LocalSession stood (f051592 and after; before this package changed anything)

| Regime (scenario) | World, median; least | LocalSession, median; least | Ratio, median; least |
|---|---|---|---|
| ascent, first stage burning (lunar-direct) | 31.97; 19.82 | 41.59; 26.04 | 1.30; 1.31 |
| low Earth orbit, coasting (qa-leo) | 10.25; 6.94 | 17.96; 11.22 | 1.75; 1.62 |
| Earth entry, heating (qa-entry) | 7.07; 4.83 | 13.41; 10.93 | 1.90; 2.26 |
| descent under drogues (qa-drogues) | 16.21; 12.63 | 24.01; 18.68 | 1.48; 1.48 |
| lunar powered descent (qa-powered-descent) | 83.63; 24.40 | 98.60; 23.08 | 1.18; 0.95 |
| landed on the Moon (qa-lunar-surface) | 7.94; 5.70 | 14.86; 10.37 | 1.87; 1.82 |

### 3.2 After 992b1e69 (the session reads its island, not the host's journaled proxy)

| Regime (scenario) | World, median; least | LocalSession, median; least | Ratio, median; least |
|---|---|---|---|
| ascent, first stage burning | 24.50; 18.11 | 33.83; 21.83 | 1.38; 1.21 |
| low Earth orbit, coasting | 6.68; 6.08 | 9.34; 8.22 | 1.40; 1.35 |
| Earth entry, heating | 4.04; 3.86 | 6.28; 5.85 | 1.55; 1.52 |
| descent under drogues | 14.81; 12.38 | 19.96; 16.49 | 1.35; 1.33 |
| lunar powered descent | 83.20; 22.90 | 89.15; 19.66 | 1.07; 0.86 |
| landed on the Moon | 7.50; 7.04 | 11.66; 8.55 | 1.55; 1.22 |

Both hosts end every regime in the same state (clock, vessel count, altitude and speed read-outs equal).

WHAT THE GAP IS (CPU profiles of 200,000 coasting steps per host, `--cpu-prof`):

- THE ISLAND'S STEP IS THE SAME CODE AND THE SAME COST (`Island.step` inclusive: 980 ms on World, 1,021 ms on
  LocalSession after the fix).
- FIXED HERE (992b1e69): `LocalUniverseSession.island` was the host's `journaled` form, a JS Proxy, and the
  view (`Presenter.entry`, `focus`, `subject`), the seat and the objectives read it at every step: 13.96 us a
  step, of which about 4.6 us were reads through the proxy. Now `island` is the island itself and what changes
  it goes through `inputs` (`SeatHost.inputs`, the same journaled form: the seat's inputs and `settle` are
  journal rows as before; the journal replay test is green). 9.36 us a step.
- WHAT IS LEFT, 2 to 5 us a step (9 us in the ascent, two vessels), IS THE HOST'S, in `UniverseHost.after`
  (src/universe/host.ts, in motion under builder F7 with uncommitted changes on the day: not edited): at every
  step the clock driver, `farSaid`, `absorb` / `touched` / `reportOf` (the directory is told the island's rows),
  `stampAges`, `settle`, `tell`; at every control tick `upkeep` (formation) and, because a host with
  `checkpoints: null` "hands its journal on at every control tick" (`batchDue` returns true), a write batch:
  `Universe.flush` -> `collectState` -> `encodeDoc` -> the memory store, for a Practice universe that is never
  restored. In the coasting profile: `after` 380 ms of 1,837 ms (1.9 us a step), of it `flush` with
  `collectState` about 150 ms and `upkeep` 140 ms; the objectives' lookup of the craft's vessel
  (`ObjectivesObserver.locate`, `vesselOfCraft`) adds 0.45 us a step over World's `MissionWatch.observe`.
  Request docs/requests/session-switch-2.md (to universe-directory).
- IN THE PRODUCT the difference is 2 to 9 us a step: at 1x two steps a frame, at 4x eight. The mission's
  headless flight (596,915 steps) costs about 3 s more of 75 s.

World is in the history for a later comparison: the last commit with it is named in section 0; `git worktree
add <dir> <that commit>` gives both hosts side by side again.

### 3.3 The measurement

`stepCost.ts` builds, per regime, one session of each host on one terrain authority (`createRealTerrain`),
sets the throttle (1 with the first stage fired; 0; 0; 0; 0.6; 0), steps 120 times, then times blocks of 240
`step()` calls with `performance.now()`, the two hosts alternating and the order of each pair alternating,
awaiting `terrainPending()` before a block. Regimes and scenarios are those of deploy/bench/derating.ts.

## 4. What was retired or moved, and why

### 4.1 Retired at the flip (74525ac1)

| What | Why |
|---|---|
| `sessionsOverTheUniverse`, `tests/unit/session/onLocalSession.config.ts`, `onLocalSession.setup.ts` | The test-only switch: `createSession` IS the session over the universe now |
| `tests/unit/session/gate.test.ts` (fleet-data's ten flights on both hosts, compared) | A comparison with a host that is going. Its last run (on 992b1e69, both hosts): 10 of 10 equal. The flights themselves stay in tests/unit/fleet |
| The comparison in `tests/unit/session/local.test.ts` (the ascent on both hosts) | Now pins what both hosts had at the switch: 6,643 control ticks, 22,791 steps, 946 rails advances, three vessels, hash `16fd40b66be8e5f4` |
| `tests/unit/sim-world/heldShip.test.ts` (2 tests) | World's held ship (a second ship about another body held at its entry state). In the universe every unattended commandable ship that meets air runs in its own island (D29): `tests/unit/session/heldShip.test.ts` |
| `tests/unit/sim-world/debris.test.ts` "keeps at most 24 uncontrollable vessels" | World's own cap `MAX_DEBRIS`. The budget is the directory's rule (`expiry.debrisPerAccount`; tests/universe/expiry.test.ts). The test now says what the session does: a staging that makes the 25th and 26th piece removes none |
| The two `lazySlots.test.ts` tests | NOT retired: they named World's island slot `body:local`; the island's slot is `body:<island id>` (the directory's id, `i2` in these scenes) |
| `tests/unit/session/recordMilestones.ts` | Kept; its header says that the file in the repository was recorded on World (it is what pins the observer of src/universe to World's 17 milestones to the bit) and that a new recording would record the session itself |

### 4.2 THE DELETION (step (c)): the plan, file by file

Not started until the browser lines are green (section 0 says where this stands). A move changes no statement.

| From src/sim/world | To | Notes |
|---|---|---|
| `pacing.ts` (`FramePacer`, `PacedClock`) | `src/session/pacing.ts` | imports `'../x'` become `'@/sim/x'` |
| `warpLadder.ts` (`WarpLadder`, `LadderHost`) | `src/session/warpLadder.ts` | the same |
| `commands.ts` | `src/session/commands.ts` | `makeCommands` and `CommandHost` only; `makeDebug`, `Left` and their imports die (LocalSession has its own debug: `makeDebug` of local.ts over src/universe/sessionSupport.ts) |
| `stateHash.ts` (`StateHasher`, `sessionStateHash`, `HashedSession`) | `src/session/stateHash.ts` | users: local.ts, tests/unit/sim-world/viewReference.ts, tools/sim/hashParts.ts (which casts to `World`: `LocalUniverseSession` has the same public members) |
| `debris.ts` | `src/session/debrisLog.ts` | only `DebrisFate` and the record (`Debris.fate`, `fates`); `sweep`, `expire`, `gone`, `MAX_DEBRIS`, `FRAGMENT_*` die |
| `api.ts` | `src/session/api.ts` | `PILOT_ACCOUNT` and `WorldStats` (to be named `SessionStats`; tests/mission/harness.ts imports the type; the key `world` of out/mission/nominal.json stays); `CreateSimOptions`, `SimWorld` die |
| `start.ts`, `scenarioStart.ts` | `src/sim/island/start.ts`, `scenarioStart.ts` | they read the island's environment and terrain policy; `tests/unit/sim-island/lazyBody.test.ts` lists `world/start.ts` among the modules that name `stableHeight(`: becomes `island/start.ts`; `tests/universe/messages.test.ts` imports `placeStart`, `settleLanded` (one line, marked) |
| `milestones.ts`, `record.ts` | `src/universe/milestones.ts`, `src/universe/flightRecord.ts` (there is a `records.ts` already) | two import lines and a comment of `src/universe/objectives.ts` (marked commit in F7's directory: check `git status --short` first) |
| `sim.ts` (`World`, `createWorld`), `mission.ts` (`MissionWatch`), `environment.ts`, `terrainPolicy.ts` | deleted | the single active vessel, the controls latch, `warpIndex`, the 25 km bubble, `failMission`, the O(n) entry loop and the O(n^2) proximity rule are all in these |

Then: `src/sim/index.ts` exports `seededCraftIds` and `CraftIdSource` only; `tests/unit/sim-world/snapshotV2.test.ts`
asserts `'createWorld' in simPackage` is false; `deploy/bench/derating.ts` and `tools/audio/entryProfile.ts`
(request session-switch-1) call `createSession` with `renderRoot: 'rootBody'`; `git grep -n "sim/world\|createWorld\|SimWorld\|CreateSimOptions"`
must find comments only (src/core/contracts/session.ts and simInternal.ts are the lead's; tools/dev/boundaries.test.ts
uses `src/sim/world/a.ts` as a made-up path in its own fixtures).

### 4.3 NOT MOVED: tests/unit/sim-world stays where it is

The brief says "move tests/unit/sim-world to tests/universe and tests/unit/sim-island as the code moved". NOT
DONE, and not started: the directory's `helpers.ts` (`flatTerrain`, `makeSim`, `loadLibrary`, the scenarios) is
imported by seven files of four other packages (tests/unit/fakes, fleet, flight-ui, net/fixtures,
tests/universe/hostRig.ts, which was in motion under builder F7 on the day) and its path is in the verify
commands of five hand-offs. Its 26 files test the session through `createSession` and now run on
`LocalSession`; their natural home is tests/unit/session (`snapshotCost.test.ts`, which builds an island and no
session: tests/unit/sim-island). The move is a rename with import edits in other packages' files: the lead's to
schedule when the tree is quiet.

## 5. Requests filed

- `docs/requests/session-switch-1.md` (to the lead): three edits outside the package's paths, made and marked:
  labs/bench/main.ts (a session takes its place in the page's frame loop once it is ready), and, with the
  deletion, deploy/bench/derating.ts and tools/audio/entryProfile.ts (`createWorld` -> `createSession`).
- `docs/requests/session-switch-2.md` (to universe-directory): the host's work after every step of a Practice
  session (section 3).

## 6. For bodies-activation and app-integration-1

- `createSession(defs, scenarioId, { terrain, ids?, renderRoot? })` returns a `LocalUniverseSession`
  (src/session/local.ts): a directory, its host of real islands, `rules/local.json`, one pilot on the live clock.
  `createLocalSession` is the same under its own type; `diagnosticsOf(session)` has `debrisLog()`, `stats()`,
  `clearance(a, b)`.
- NO RE-BASELINE WAS MADE. The golden state hash is `d534fd6218d2189d` with 596,915 steps, before and after the
  switch: MIGRATION_V2 principle 5 counted "re-baseline 3" for step 4.3 and it was not needed. `npm run
  test:mission` is 38 of 39 for the one reason it was before the switch: the two tile-identity lines of
  tests/mission/golden.json (the user's consent; not this package's).
- AWAIT `session.ready` BEFORE THE FIRST SNAPSHOT (the contract's sentence; World answered before it, the
  session over the universe throws: its craft enters the universe when its ground is in). `step`, `advance` and
  `advanceRails` do nothing before `ready`. A page that replaces its session while its frame loop runs assigns
  the new one after `await next.ready` (labs/bench/main.ts does since 25fda8d8; src/app/game.ts awaits before
  its first frame). app-integration-1: the menu's flow from a card to a flight must do the same.
- THE CLOCK HOLDS ON `held` (ground of an away body not in memory, or refused): `advance` then passes no time;
  `terrainPending()` is null while a refusal stands: ask `terrainRefusal()`; `time.limitedBy` of kind 'held'
  carries the sentence for the HUD.
- A SECOND SHIP OF THE PILOT'S THAT MEETS AIR flies its entry by itself in its own island, about any body;
  while it does, rails warp is refused by name; its loss does not fail the objectives of the craft the pilot
  flies. There is no session cap on debris (section 4.1).
- `debug.setUt` is FORWARD ONLY (a head never decreases); `debug.setVesselState` re-makes the pilot's island in
  place. Capture tools that jumped backward on World have no equivalent (none was found in the tree).
- An island's terrain slots are named by the island's id (`body:i<n>`), not `body:local`.
- THE STEP COSTS 2 TO 9 MICROSECONDS MORE than on World (section 3); request session-switch-2.
- bodies-activation: the transfer flights and the lazily loaded bodies were flown on the session over the
  universe (section 2); `tests/unit/sim-world/lazySlots.test.ts` and `lazyBody.test.ts` run on it.
- app-integration-1: the browser mission was NOT flown by this package (it is yours). `window.__test.simStats`
  reads `diagnosticsOf(game.sim).stats()`: the same fields.
