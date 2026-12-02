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

(to come)

## 5. Requests filed

(none yet)

## 6. For bodies-activation and app-integration-1

(to come)
