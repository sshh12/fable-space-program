# bodies-activation (wave 4.4): hand-off, kept as a running state

The third risky switch: the Sun-rooted set of 32 bodies as the live library of `data/defs`. Builder 1,
2026-12-02 (evening); builder 2 from 2026-12-03 05:30 UTC. A successor reads section 00 first, then 0 and 0a,
then `git log --oneline -- <owned paths>`.

## 00. BUILDER 2's RUNNING STATE (the newest line is the truth; times UTC, 2026-12-03)

- **11:35, BUILDER 2's STOP: THE 32 BODIES ARE LIVE (a08688f8) AND EVERY LINE OF THE BRIEF'S BROWSER PROOF IS
  FLOWN ON THEM. THE INTEGRATED BUDGET WITH `BUDGET_COMPARE=1`: 10 of 10, every row's MEDIAN within 3 %**
  (`out/scratch/bodies-activation/browser/budget.log`; `BUDGET_COMPARE=1 node tools/dev/heavy.mjs --class=gpu
  -- npx playwright test tests/browser/integration/budget.perf.spec.ts --project=perf`; pages of ac81d8f7,
  12.7 min; the machine's Chrome 158.0.8127.107 as the image gate of the same morning stated it; the GPU slot
  alone, CPU jobs of other builders beside it):

  | Row | Frame's median, ms | Recorded | | The reviewer's run on THREE bodies (ce8fdc17) |
  |---|---|---|---|---|
  | pad lift-off | 5.19 | 5.09 | +1.8 % | +1.0 % |
  | ascent 10-40 km | 2.88 | 2.86 | +0.9 % | +0.7 % |
  | LEO | 2.46 | 2.44 | +0.5 % | +0.8 % |
  | LEO cockpit | 2.73 | 2.74 | -0.5 % | +0.5 % |
  | lunar descent | 2.85 | 2.84 | +0.5 % | +0.5 % |
  | reentry | 2.41 | 2.39 | +0.6 % | +1.4 % |
  | splashdown (waived at +3.8 %) | 4.48 | 4.37 | +2.6 % | +3.0 % |
  | stony ground | 5.30 | 5.25 | +0.9 % | +1.2 % |
  | among kiawe | 4.63 | 4.59 | +0.8 % | +1.8 % |
  | thickets from 120 m | 5.61 | 5.57 | +0.8 % | +1.4 % |

  The sums of the p99s are 5 to 23 % above the recorded ones (the core's and the atmosphere's rows, as in every
  run since Chrome 158: STATUS; the three-body run of the same night had 13 to 29 %): not judged by this gate,
  and not different on 32 bodies. These pages fly the fake session.
  **WHAT IS LEFT is section 9, as amended at this stop.**

- **11:15: tests/browser/integration FUNCTIONAL, HALF B, ON THE LIVE 32: 34 tests, 33 passed, 1 FAILED, THE
  KNOWN ONE; 59 skipped by `curve-ab.spec.ts` itself** (`func-B.log`; contact, curve-ab, exact, exposure, lab,
  menu-core, presentable, shadows, water `--project=functional`; pages of 3ff04113, 30.3 min; NOT SERVED
  (uncommitted): three untracked files of labs/net, another builder's). GREEN: contact 3, exact 2, exposure
  7, lab 4, menu-core 3, presentable 1, water 7, shadows 6 of 7. THE ONE RED: `shadows.spec.ts:50` (c) the
  lunar terminator from 20,000 km, line 124 "shadows only darken": 12,257 of 103,919 lit pixels (11.8 %)
  brighter with the terrain's shadows (allowed 0.2 %); 393 pixels in a terrain shadow; the 5,000 km twin
  green with 0 brighter. THE SAME NUMBERS TO THE PIXEL as the session switch's reviewer found on THREE-BODY
  pages (ff0e8247: 12,257 of 103,919): on the lead's list (two states by load), not the library's.
  THE WHOLE FUNCTIONAL SUITE ON THE LIVE 32, both halves: 58 tests, 52 passed, 6 failed: the five known ones
  (clouds (b), multi-pad, terrain (d) and (e), shadows (c)) and the `canopy` case's one-load state (request
  bodies-activation-5; green twice by itself). NEXT: the integrated budget with `BUDGET_COMPARE=1`.

- **10:40: THE `canopy` CASE OF THE ORIGIN SUITE DID NOT REPEAT: A ONE-LOAD STATE** (`origin-canopy.log`,
  pages of 5116dc5e, the case by itself twice: 2 passed, 5.7 min; the first `picture: 0 pixels differ`, the
  second `10 pixels differ, by up to 1 level(s)` inside its line). In half A its own control of three runs
  without a replacement was three pictures, 8 pixels apart by one level. By the lead's rule no control on a
  three-body commit was flown (so that it is NOT the library's is not shown, only that it does not repeat);
  it is filed for the parachute scene's owner as a load-dependent picture: docs/requests/bodies-activation-5.md.
  Half B is in the GPU slot.

- **10:15: tests/browser/integration FUNCTIONAL, HALF A, ON THE LIVE 32: 24 tests, 19 passed, 5 FAILED: the
  four known ones and ONE THAT IS NOT ON THE LIST** (`out/scratch/bodies-activation/browser/func-A.log`; `node
  tools/dev/heavy.mjs --class=gpu -- npx playwright test` of chase-framing, clouds, multi-pad, origin,
  pad-pools, terrain `--project=functional`; pages of 575bfb7f, 31.8 min; NOT SERVED (uncommitted): four files
  of src/client/net, src/core/contracts/net.ts, src/net/codec, another builder's).
  KNOWN, with the numbers of the session switch's runs to the digit: `clouds.spec.ts:154` (b) 0.854 against
  the air's 0.726 (0.128, allowed 0.06); `multi-pad.spec.ts:45` 9 pad ids where 1 is expected (line 88);
  `terrain.spec.ts:126` (d) for the Earth, views with a line along the coverage boundary; `terrain.spec.ts:185`
  (e) correlation 0.653 (wanted above 0.7). NOT ON THE LIST: `origin.spec.ts:492` "canopy: a replacement of
  the origin between two frames ...": `rebase canopy: no two of three runs WITHOUT a replacement are one
  picture (8 pixels differ, by up to 1 level(s) ...): no comparison with them means anything`: THE TEST'S OWN
  CONTROL (three runs with no replacement of the origin) was not one picture, so it judged nothing; the nine
  other origin cases passed (`lunar-surface-cockpit` among them). On three bodies the reviewer's half A had
  origin 10 of 10 (pages of e20c32f2). WHETHER IT IS THE LIBRARY'S IS NOT ESTABLISHED: the case is being
  flown again by itself. GREEN: chase-framing 5 of 5 and pad-pools 2 of 2 (the app's page on the real
  session), origin 9 of 10, clouds 2 of 3, terrain 1 of 3. NEXT: that one case again, then half B, then the
  budget.

- **10:00: THE GATE WITH tests/universe ON A COPY OF THE LIVE HEAD, AND THE ONE WALL-CLOCK LINE TAKEN OUT OF
  IT.** Run 9 (`gate-run-9-live.log`; `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs`,
  no guard step, a copy of 575bfb7f with universe-directory's cure f808928a in it; 808 s, beside the
  integration batch in the GPU slot and a universe fuzzer): the copy's activation `files: 68 (68 same)`, the
  golden flight; the suites **228 files, 2,389 passed, 1 FAILED, 2 skipped** (759 s). tests/universe in it:
  **51 files, 703 passed, 0 failed, 2 skipped** (`expiry.test.ts` 1 and `seam-measure.test.ts` 1, skipped by
  the files themselves); THE DIRECTORY ADDS ABOUT 3.5 MINUTES (759 s for 228 files against run 8's 545 s for
  175, both beside other jobs; its slowest files 138 s, 71 s, 29 s). THE ONE RED was this package's own
  `tests/unit/terrain-core/lazyResidency.test.ts`, the TIME line of "a provider with all 27 terrain bodies
  costs within 10 % of today's two-body provider": 1,056 ms against a bound of 1,022 (884 ms x 1.1 + 50); its
  memory line held; alone, three times straight after, 5 of 5; green in runs 4 to 8 and on the live tree.
  THE LEAD'S WORD: a wall-clock assertion is no line of a correctness gate (PACKAGE_RULES 16). BUILT: the test
  asserts ALWAYS what the time stood for, counted at the tile source: a creation over the 27 terrain bodies
  READS WHAT A CREATION OVER TWO READS, to the file and the byte (2 manifests, 1,530 tiles, 0 plain files,
  99,664,245 B, of `earth` and `moon` alone; every one of the six creations the same), and the cache within
  10 % (162.8 MiB both); the TIME is asserted only with `TERRAIN_PERF=1` (the suite's switch), in a run of
  the file by itself under the machine's gate, and printed otherwise (`--silent=false` shows it). Both modes
  5 of 5 (`lazy-default.log`, `lazy-perf.log`). THE MEASURED LINE is section 4's: 684 ms on three bodies, 683
  ms on 32, a process a creation (in one process the second set of creations runs on the heap the first left:
  811 and 981 ms beside a GPU batch, the reads identical). THE GATE'S LIST IS EMPTY, as before: the red line
  was never listed, and it is no line of the gate any more. NOT RE-FLOWN: the whole gate after this change
  (the lead: no second flight for it).
- `sweep-hud-leo`'s other state on its first load (the image gate, below): ONE pixel, x 811, y 691 of 1280 by
  720 (the HUD's lowest band, right of the middle), blue 55 where the reference has 56 (28, 42, 55 against
  28, 42, 56); with request lead-13 (the lead's).

- **09:25: THE IMAGE GATE ON THE LIVE 32 IS 33 OF 33** (`out/scratch/bodies-activation/browser/images-live.log`;
  `BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on node tools/dev/heavy.mjs --class=gpu -- npx playwright
  test tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts
  --project=functional`, compare only; `[harness] PAGES SERVED: commit a9349452` = a08688f8 and two commits
  of this package, a snapshot of HEAD; NOT SERVED (uncommitted): src/universe/host.ts, ruleSwitch.ts, another
  builder's; 2 passed, 21.9 min). **THE 29 EXACT CHECKPOINTS AT 0 PIXELS; the four others inside their
  tolerances**: `lunar-touchdown` mean 0.0008 (0.02), 99.9th percentile 1 (3), max 7, 0.155 % of pixels;
  `sweep-map-translunar` max 1, 0.000 %; `sweep-lunar-orbit` 0; `sweep-app-pad` mean 0.0001, max 18, 0.001 %.
  TWO THINGS THE GATE PRINTED, both told to the lead: (1) `OTHER STATE ... sweep-hud-leo: the reference on
  load 2; before it load 1: 1 pixels by up to 1 level(s)` (an exact checkpoint with a second state on one
  load); (2) `ENVIRONMENT CHANGED since the recording: chrome 157.0.8103.78 -> 158.0.8127.107` on SEVEN lines
  (ascent-cloud-deck, leo-night, leo-nadir-night, translunar-moon, lunar-terminator-20000km,
  lunar-orbit-low-sun, lunar-touchdown: the entries recorded before Chrome updated itself; six at 0 pixels,
  the seventh inside its tolerance). The machine's Chrome is 158.0.8127.107, the one the lead named: no NEW
  change of the environment. NEXT: tests/browser/integration functional, half A (chase-framing, clouds,
  multi-pad, origin, pad-pools, terrain), then half B (contact, curve-ab, exact, exposure, lab, menu-core,
  presentable, shadows, water), then the budget with `BUDGET_COMPARE=1`.

- **08:55: THE LIVE TREE'S HEADLESS LINES AFTER THE ACTIVATION ARE GREEN IN EVERY LINE BUT ONE THAT THE GATE
  DID NOT HOLD: tests/universe.** On a08688f8 with the working tree as it stood (logs and reports:
  `out/scratch/bodies-activation/live/`, `live-1.log`; a live-tree vitest run reads the WORKING TREE, and the
  session switch's fix builder's uncommitted files of src/session, src/sim/view and tests/unit/session were
  in it):

  | Line | Result |
  |---|---|
  | This package's suites, `tools/bodies`, the boundaries (9.1 C7's first command) | 54 files, 598 passed, 0 FAILED, 15 skipped (the transfer flights without the switch); in it the terrain guard 10 of 10, the boundary test 93 of 93, reachability 6 of 6 on data/defs by itself, libraryState 6 of 6 |
  | The session's gate (session-switch 2c, `SOLAR_SYSTEM_FLIGHTS=1`) | 88 files, 789 passed, 0 FAILED, 0 skipped (699 s); the 15 transfer flights and the boundary test in it |
  | The mission, twice | 38 of 39 and 38 of 39; `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones BOTH TIMES: the hash reproduces. The one red of both: the golden's tile-identity lines alone (earth `f5e6ef420bda7cea` recorded, `2344143b520fd3c4` flown; moon `597c5d666b132450`, `76a83c421fcae8c9`), not the hash's line. Nothing recorded |
  | tests/universe (the lead's addition to step (3)) | **NO RESULT: STOPPED ON THE LEAD'S WORD after some 50 minutes without an end.** THE CAUSE (the lead's, confirmed by the lead on a clean checkout: `fuzz.test.ts -t "carry limit holds"` fails on a08688f8 and passes on the commit before): the directory's rig took `system.rootId` for the Earth; on the live 32 bodies 161 of its tests fly about the Sun and the island fuzzer loops. NOT a fault of the commit's data; of the kind of section 7. THE CURE IS universe-directory's (F9, by role); its proof run of the directory on the live library is theirs |

  WHY THE GATE DID NOT SHOW IT: tests/universe was in neither the gate's list nor home-by-role's sweep. IT IS
  IN THE GATE'S LIST NOW (`SUITES` of tools/bodies/gate.mjs, as `npx vitest run tests/universe` runs the
  directory by default). NOT YET RUN: the gate with that directory, on the live tree (`node
  tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs`, without `--record-guard`): it waits, on the
  lead's word, for F9's cure (`git log --oneline -5 -- tests/universe/fixtures.ts` shows a commit of
  "universe-directory: (F9)" after a08688f8); how long the directory adds to the gate is NOT MEASURED until
  then. NEXT: the browser lines on the live 32 (section 9, b), the image gate first.

- **07:40: THE 32 BODIES ARE LIVE: commit `a08688f8`** (ONE commit, 72 files: 65 added under data/defs/bodies,
  terrain and render; earth.json, sun.json, visuals/credits.json and the guard's two files changed; the two
  test files by hand), ON THE LEAD'S WORD of 07:20, by section 9.1 to the letter. The gate it stands on: run
  8, a copy of 318e3b4e (the session switch's fix round was in the copy): the golden flight, **175 files,
  1,666 passed, 0 failed, 0 skipped**, kept. `--check-gate` and the activation said `THE ACTIVATION STANDS ON
  THE GREEN GATE OF AN ANCESTOR OF HEAD`: HEAD cd11dfca two commits after 318e3b4e, both docs/ only, printed.
  The activation on the live tree (`activate-live.log`): 68 files (65 add, 2 replace, 1 same), 35 credits
  merged, findStartTime REPRODUCED, root sun, 32 bodies, `d534fd6218d2189d`, 596,915 steps, THE GOLDEN
  FLIGHT; the guard's files carried (SHA-256 `6dbc6b1d3823aa08`, `b241c3e2a45b3e01`); `git status` before the
  commit: 65 `??` and 7 ` M`, the eight paths' and nothing else; reachability 6, libraryState 6 and the
  terrain guard 10 of 10 on the activated tree before the commit. THE LIVE TREE'S LINES (section 9.1, C7, and
  tests/universe by the lead's word) ARE RUNNING; the lead holds two builders until they are in. NO BROWSER
  LINE IS FLOWN ON THE LIVE 32 YET.

- **06:40: THE GATE IS GREEN THREE TIMES, THE WINDOW IS BUILT AND PROVEN, THE BOOT SET IS MEASURED. THE 32
  BODIES ARE NOT LIVE: the activation's commit waits for the lead's word** (the lead, 06:15: it comes when
  home-by-role reports its browser proof). Run 6, on a copy of e055fbfb: the golden flight, 173 files, 1,653
  passed, 0 failed, 0 skipped, kept by its commit. THE WINDOW (the lead's word and allow-list; section 0b):
  the activation stands on the kept green run of HEAD's commit OR of an ancestor from which every commit
  touches only the server's and the client's own trees and docs/; `node tools/bodies/activate.mjs
  --check-gate` says which, and changes nothing. The dry activation on run 6 (section 0f): 25 steps of 25,
  its real activation standing on an ancestor's run. THE BOOT SET (section 6): the pack tool lists the SAME
  24 items and the SAME pack object on both libraries, nothing of a new body; the definitions grow by 117,423
  B. STEP (c) WHEN THE WORD COMES: commit the hand-off, run the gate once on HEAD with the guard recorded,
  `--check-gate`, activate, the two by-hand lines, ONE commit by explicit paths, then the live tree's lines.
  NOT YET: one short run of the tracked browser batch (home-by-role's proof batches go first in the GPU queue).
- 06:10: the gate green twice (run 5, a copy of e0b39aac: 173 files, 1,653 passed, 0 failed, kept by its
  commit) and the activation proven end to end in a scratch repository of it; the lead told.
- 05:50: THE GATE IS GREEN FOR THE FIRST TIME. Run 4, on a copy of 98c185b9 with the activation applied and
  the guard recorded by `--new-bodies` and `--new-tilesets`: the golden flight, 172 files, 1,651 passed, 0
  failed, 0 skipped; the list of expected failures is EMPTY (section 0b has the table).
- WHAT CHANGED IN THE TOOLS (98c185b9, a5b18e84, 884a3478; section 0b, 0e, 0f): the guard's step of the gate is
  `--new-bodies`, `--tiles-additions` for its audit alone, `--new-tilesets`, each held to the recording's
  TEXT; a green gate that recorded the guard is KEPT BY ITS COMMIT and the activation stands on that (another
  builder ran the gate beside this one tonight: the last stamp is whoever's); the recordings' SHA-256 are in
  the stamp; `tools/bodies/dry-activation.mjs` proves the acceptance and the carrying in a scratch repository;
  `tools/bodies/boot-set.mjs` takes the boot set from the pack tool's own listing (NOT YET RUN).

## 0. STATE AT BUILDER 1's STOP: THE ACTIVATION WAS MADE (d56ca40f) AND TAKEN BACK (8cf3a12e)

- **TAKEN BACK by the lead at `8cf3a12e`** (2026-12-02, 20:03 local; `git revert d56ca40f`, nothing else). WHY:
  the activation left a red tree under two other builders and a review (36 unit tests, every browser page: the
  presentation takes the root of the body tree for the home body, section 7), against a cure of 27 files that
  reaches the frame. The order is now: the presentation is made ready on BOTH libraries first (a second
  builder, "home-by-role": section 7 is its map), the activation second, ON THE LEAD'S WORD ONLY, when the
  whole headless gate is green on the activated layout and the image gate is flown on the activated pages.
- **`data/defs` is the three-body library again** (the Earth at the root). `data/staged` holds the 32 bodies.
  THERE IS NO RED TEST OF THIS PACKAGE ON THE TREE (section 0a's table).
- **WHAT STAYS VALID OF THIS PACKAGE'S WORK** (all of it in the tree, green):
  - the provider's default (`createTerrainProvider` of the whole library preloads its launch systems; section
    1, "What changed in code"): on the three-body library the same set as before;
  - the sim-orbits suites find the Earth BY ROLE (89 of 89 on both libraries);
  - the 1e-9 table (section 3: zero in every cell; flown on d56ca40f) and the mission's hash before and after;
  - the Jovian pass (section 4) and the provider's cost (Node): they run on the Sun-rooted library through the
    overlay (`loadStaged()` of tests/unit/solar-system/fixtures.ts), which is the activated library file for file;
  - the reach table (section 5): tests/unit/reachability gates THE LIBRARY THE STEP WOULD MAKE LIVE (data/staged
    over data/defs) until the activation returns; its header says so, and the ONE LINE that goes back to
    `loadLibrary()` in the activation's commit is marked in it;
  - tests/unit/solar-system/libraryState.test.ts (new, in place of the live-library test the revert removed):
    reads which state `data/defs` is in by role and holds it WHOLE in either; it needs no edit at the activation.
- **THE ACTIVATION IS NOW REFUSED WITHOUT A GREEN GATE** (section 0b) and its pages can be flown before its
  commit (section 0c).
- Sections 1 to 6 below describe the activation AS IT WAS MADE at d56ca40f and what was measured on it; they are
  what the activation's commit will be again. Section 7 is the open fault, section 9 what is left.

## 0a. The gate on the reverted tree (HEAD 0d001441 and after; three bodies live)

| Line | Command | Result |
|---|---|---|
| This package's suites, with the boundaries | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim/bodies src/sim/orbit src/sim/nav src/terrain tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core tests/unit/reachability tools/dev/boundaries.test.ts` | 51 files passed and 1 skipped, 582 tests passed, 15 skipped, 0 FAILED (the terrain guard 2 of 2 and conjunction.test.ts green again; reachability 5 of 5 on the overlay); libraryState.test.ts 6 of 6 (run by itself after it was written) |
| The mission | `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission` | 38 of 39, `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones; the one red: the golden's tile-identity lines |
| The session's gate (session-switch 2c) | `SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` | **82 files, 750 of 750** (660 s; on the tree of 0d001441 with this package's later tool commits): as before the activation |

## 0b. THE GATE OF THE STEP: `node tools/bodies/activate.mjs --gate` (tools/bodies/gate.mjs)

What was missing on 2026-12-02: the dry run flies the mission and nothing else. The gate applies the activation to
A SCRATCH COPY OF HEAD and runs the whole headless gate there.

```
node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --gate        (about fifteen minutes)
node tools/bodies/gate.mjs --report                                                 (the last run against the list, no test run)
node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs --no-activation   (the same suites on the library HEAD has)
```

- THE COPY: the commit HEAD names, exported to `out/scratch/bodies-activation/gate/<sha>-<pid>/tree` through an
  index file of the run's own (`git read-tree`, `git checkout-index --prefix`: no ref, no shared index, no file of
  the working tree is touched), `node_modules` and `data/tiles` linked in. It is removed at the end, links first
  (`--keep` keeps it; `--remove <dir>` removes a kept one: never delete one by hand, it holds links). UNCOMMITTED
  WORK IS NOT IN THE GATE: the header lists the tracked files that differ.
- IN THE COPY: the copy's own `activate.mjs` (the files, the library's checks, findStartTime, the mission's
  flight against the golden), then ONE vitest run of: the session's gate command (the transfer flights,
  src/session, src/sim, tests/unit/session, sim-island, fakes, fleet, flight-ui, pilot, the boundary test),
  tests/unit/sim-orbits, tests/unit/terrain-core, src/terrain, tests/unit/solar-system, tests/unit/reachability.
- WHAT IT PRINTS: a table per file; the failures against `tools/bodies/gate-expected.json` (the known failures,
  each with its owner and reason: THE SECOND BUILDER'S TARGET LIST); the terrain guard's lines apart. EXIT 0 only
  when the activation in the copy passed and every failure is on the list. GREEN is stricter: no failure at all.
- THE STAMP: `out/scratch/bodies-activation/gate/stamp.json` (the commit, green or not). **`activate.mjs` on the
  repository REFUSES to run unless the stamp is of the commit HEAD names and green.** The logs of the last run
  are in `out/scratch/bodies-activation/gate/last/` (gate.json, vitest.log, activation.log).

**THE FIRST RUN** (2026-12-03 04:22 to 04:35 UTC, on a copy of 1eceb2ba; 756 s in the CPU slot):
- the activation in the copy PASSED: 68 files (65 add, 2 replace, 1 same), root sun, 32 bodies, THE GOLDEN
  FLIGHT (`d534fd6218d2189d`, 596,915 steps, 17 milestones);
- the suites: **131 files, 1,143 passed, 39 FAILED, 5 skipped** (715 s). The 39 are EXACTLY the known ones:
  the 36 tests and the one file that does not load of the root-for-home kind (conjunction.test.ts 6,
  fakes/fakeSession.test.ts 14, flight-ui/camera.test.ts 4, displays.test.ts 9, shownAltitudes.test.ts the file,
  session/snapshotV2.test.ts 1, viewReference.test.ts 2) and the terrain guard's 2 (section 0e). Every other
  file is green on the activated copy, this package's among them;
- `tools/bodies/gate-expected.json` LISTS THE 39, by file, each group with its owner and reason: it is the
  second builder's target list (`node tools/bodies/gate.mjs --report`: 39 failed as listed, 0 not listed, 0
  listed and not failing). A cure takes its tests off the list in its own commit; the gate names every listed
  test that fails no more;
- the stamp says NOT GREEN: the activation is refused (`REFUSED: the gate on ... was not green`).
**THE SECOND RUN** (04:47 to 05:08 UTC, a copy of 20b2d364, which holds home-by-role's cures; with the
recorder's old modes): 131 files, 1,186 passed, 2 failed: **THE 37 ROOT-FOR-HOME FAILURES ARE GONE** (`LISTED
AND NOT FAILING ANY MORE: 39`); the two that failed were the guard's own tests of the Earth's groups, because
`--new-heights` had re-made them (section 0e). The 37 are off the list since 03056c0e.
**THE SUITES WERE WIDENED AFTER IT** by the presentation's headless ones (tests/unit/map-view, render-core, sky,
atmosphere, src/map, src/ui): home-by-role found three tests red on an activated copy there (the render core's
planetshine over 32 bodies).
**THE THIRD RUN** (05:06 to 05:18 UTC, a copy of 03056c0e; `--record-guard` under the bake slot; 690 s): the
activation PASSED (the golden flight); the guard recorded in the copy by the lead's recorder (section 0e); the
suites **169 files, 1,624 passed, 5 FAILED, 0 skipped** (500 s):
- `tests/unit/render-core/frameMath.test.ts` 1 and `tests/unit/sky/probeScene.test.ts` 2: the planetshine over
  the 32 bodies of the frame (home-by-role's successor's; LISTED);
- `tests/unit/terrain-core/terrain-guard.test.ts` 1, FOR THE LEAD: `the stored directions are unit vectors laid
  out in their groups: 4,200 on Earth and 2,000 on the Moon today` fails at line 75 with `ariel: expected 1200
  to be greater than or equal to 2000`: the guard's test asks every recorded body for at least 2,000 directions,
  and `--new-bodies` records a body without a named place with its uniform group of 1,200 alone. The guard's
  two other tests (the heights, the tile directories) PASS on the recorded copy. LISTED;
- `tests/unit/sky/skyData.test.ts` did not load: THE COPY'S FAULT, not the library's (it reads
  `data/sky/manifest.json` and the copy linked only the packages and the tiles). `data/sky` is linked since
  (gate.mjs `LINKED`); not listed; NOT RE-RUN.
THE LIST NOW (`tools/bodies/gate-expected.json`): those four tests, and the guard's two "never recorded" lines
for a run without `--record-guard`. `gate.mjs --report` on the third run: 4 failed as listed, 1 not listed (the
sky data file), 2 listed and not failing. THE STAMP: 03056c0e, NOT GREEN, the guard recorded.
NOT PROVEN BY A RUN at builder 1's stop: the GREEN path with the refusal lifted and the guard's files carried
by `activate.mjs` (section 0f since), and the exit code 0 of a run whose failures are all listed (the list is
empty now: there is no such run any more).

### BUILDER 2's RUNS (the command: `node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard`)

THE LIST IS EMPTY (`tools/bodies/gate-expected.json`, since 98c185b9, the lead's word: a gate with an expected
failure left in its list is not a green gate). The whole per-file table of a run is in its log
(`out/scratch/bodies-activation/gate-run-<n>.log`, `gate-run-<n>.gate.json`).

| Run | Copy of | When | The activation in the copy | The guard recorded | Suites | Red, and whose |
|---|---|---|---|---|---|---|
| 4 | 98c185b9 | 05:34 to 05:47 (762 s) | PASSED: 68 files (65 add, 2 replace, 1 same), root sun, 32 bodies, the golden flight (`d534fd6218d2189d`, 596,915 steps, 17 milestones) | yes (section 0e) | **172 files, 1,651 passed, 0 failed, 0 skipped** (576 s) | NOTHING. GREEN |
| 5 | e0b39aac (home-by-role's "the proof so far"; HEAD at its start) | 05:47 to 05:58 (667 s) | PASSED: the same lines | yes: the same counts and the same bytes as run 4 (heights 650 lines, 3,486,288 B, the first 247 lines the recording's; tiles 2,060,162 B, 1,170,036 bytes a prefix; the audit earth 9,220, moon 2,344; `--new-bodies` 21 s, `--tiles-additions` 66 s, `--new-tilesets` 13 s) | **173 files, 1,653 passed, 0 failed, 0 skipped** (531 s): run 4's files with the same counts and one file more, `tests/unit/sim-island/wire.test.ts` 2 (new on that commit) | NOTHING. GREEN, and KEPT BY ITS COMMIT (`gate/green/e0b39aac.../`; SHA-256 of the recordings: heights `6dbc6b1d3823aa08...`, tiles `b241c3e2a45b3e01...`) |

| 6 | e055fbfb (this package's "the window"; HEAD at its start) | 06:15 to 06:27 (757 s) | PASSED: the same lines | yes: the same counts and the same bytes (SHA-256 as in run 5) | **173 files, 1,653 passed, 0 failed, 0 skipped** (600 s) | NOTHING. GREEN, KEPT BY ITS COMMIT (`gate/green/e055fbfb.../`) |
| 7 | ec02c53a (this package's hand-off commit; HEAD at its start) | 06:35 to 06:47 (691 s) | PASSED: the same lines | yes: the same counts and the same SHA-256 | **173 files, 1,653 passed, 0 failed, 0 skipped** (539 s) | NOTHING. GREEN, KEPT BY ITS COMMIT. (Seven commits later `--check-gate` refused again: two of them, the server's protocol 7 through `src/core/contracts` and the universe's directory seam in `src/universe`, lie outside the window. As it must.) |
| 8, THE ACTIVATION'S | 318e3b4e (session-switch's fix round 1; HEAD at its start, on the lead's word) | 07:22 to 07:33 | PASSED: the same lines | yes: the same counts and the same SHA-256 | **175 files, 1,666 passed, 0 failed, 0 skipped** (545 s) | NOTHING. GREEN, KEPT. The activation was made on it two docs/ commits later: a08688f8 |

RUN 4 BY SUITE (files, passed; none failed, none skipped): tests/unit/solar-system 20, 148 (the 15 transfer
flights among them, `SOLAR_SYSTEM_FLIGHTS=1`; libraryState 6); src/sim 2, 59; src/terrain 2, 9;
tests/unit/session 32, 165; sim-island 21, 108; fakes 9, 124; fleet 9, 74; flight-ui 7, 107; map-view 10, 97;
render-core 18, 229; sky 5, 56; atmosphere 3, 43; src/map 4, 33; pilot 1, 11; sim-orbits 8, 89; terrain-core
19, 200; reachability 1, 6; the boundaries 1, 93. (`src/session` and `src/ui` hold no test file today.)
THE FIVE OF THE THIRD RUN, each by its file in run 4: `frameMath.test.ts` 23 of 23 and `probeScene.test.ts` 8
of 8 (home-by-role's decision A, 0ea4e4e2: CONFIRMED on this copy); `terrain-guard.test.ts` 10 of 10 (the
lead's 07f9d261, on the two files the recorder wrote in the copy); `skyData.test.ts` 7 of 7 (the copy has
`data/sky` linked: the third run's false failure is gone, by a run).

THE STAMP AND WHO ELSE RUNS THE GATE. While run 4 ran, another builder ran `node tools/bodies/activate.mjs
--gate` (no guard) in the CPU slot: `gate/stamp.json` and `gate/last/` are the LAST run's, whoever made it, and
such a run is red on the guard's "never recorded" lines by construction. Since 884a3478 a green run that
recorded the guard is KEPT BY ITS COMMIT (`out/scratch/bodies-activation/gate/green/<sha>/`: the stamp, the
two recordings, the reports; the three newest stay) and `activate.mjs` stands on that: it needs a kept run of
the commit HEAD names; the stamp states the recordings' SHA-256 and those bytes and no others are carried; a
LATER run of the same commit WITH the guard recorded that was red takes the green one away; a later run
without the guard takes nothing away (it is no gate of the activation). A NOTE FOR WHOEVER RUNS IT AGAIN ON
AN ACTIVATED TREE: `--record-guard` is for a library that gains tile sets (it stops when `--tiles-additions`
finds none without a recording); on the activated tree the gate is `gate.mjs` without it.

**THE WINDOW BETWEEN THE GATE AND THE ACTIVATION (e055fbfb; the lead's word and list of 2026-12-03 06:15;
`tools/bodies/lib/gateWindow.mjs`).** The gate takes twelve minutes and HEAD moved on during every run of
this night. The activation accepts the kept green run OF AN ANCESTOR of HEAD when EVERY commit since that
ancestor touches ONLY paths under `docs/`, `server/`, `src/net/`, `src/client/`, `deploy/`, `labs/net/`,
`tests/net/`, `tests/unit/server/`, `tests/unit/client/`, `tests/unit/net/` (the server's and the client's
own trees, which no suite of the gate imports), and PRINTS the ancestor, every commit since with its paths,
and the sentence that it stands on an ancestor's run. ONE commit since that touches anything else, a rename
across the line (read with rename detection off: a deletion and an addition, both paths), or a MERGE (refused
outright), and it refuses with the commits listed and the offending paths marked. The nearest kept ancestor
is taken. A RED run of the gate with the guard recorded is kept by its commit too (`gate/red/<sha>.json`):
a later red gate on the kept commit or on any commit since takes the green run away.
- `node tools/bodies/activate.mjs --check-gate`: what the activation would say of its gate (the lines above,
  or the refusal), the recordings held to the stamp's SHA-256; NOTHING IS WRITTEN. Run it before the
  activation. On the tree at 06:14 (HEAD bc86b602): refused, 13 commits since the kept e0b39aac, 11 of them
  in the allowed trees (the server's, the client's, three hand-offs, a review), 2 of this package's own under
  `tools/bodies` (which is an input of the gate: so every commit of these tools needs a gate after it).
- THE DECISION IS PURE AND UNIT-TESTED: `tools/bodies/lib/gateWindow.test.ts`, 9 tests on made-up commit lists
  (`npx vitest run tools/bodies/lib`): the list to the letter; 11 allowed paths and 42 that are not (every
  kind of input of the gate's suites, names that only begin like an allowed tree, `..`, a backslash, another
  case); no commit; allowed commits only; ONE forbidden path (named with its commit); a rename across the
  line in both directions, as a rename and as a deletion with an addition, and a copy; a merge and a
  parentless commit refused outright; the entries of `git diff-tree --name-status -z`; the later red run.
  The whole of it on real commits: section 0f.
- WHY THE SECOND HALF OF STEP (c) IS NOT OPTIONAL (the lead): the boundary test itself reads `server/` and
  `src/client`, so a commit the window lets through can still turn a line of the gate. Straight after the
  activation's commit, on the live tree: this package's suites, the session's gate, the boundary test, the
  mission twice, the guard.

## 0e. The terrain guard for the 25 new tile sets (NOT recorded; the lead's word covers the activation's commit only)

The lead's guard (tests/unit/terrain-core/terrain-guard.*) walks the terrain bodies of the library: on the
activated copy both its tests say `<body>: baked but never recorded` for the 25 new tile sets, and nothing else
(the Earth's and the Moon's lines are green). WHAT THE RECORDER OFFERS (terrain-guard.record.ts, read, not
changed): it has NO mode that adds a body. `--new-heights` starts the heights file over for EVERY baked terrain
body (a uniform group and one group per place the library names today: the Earth's and the Moon's recorded
groups were appended over time with `--add-place` and `--add-pads`, so their lines are re-made, not kept);
`--tiles` writes every tile set's directory summary in the full form (it reads every file of 27 tile sets).
MEASURED with those two modes in the copy of 20b2d364 (04:47 UTC): `--tiles` 435 s, the Earth's and the Moon's
summaries unchanged to the byte, 25 added; `--new-heights` 36 s, the Moon unchanged, THE EARTH RE-MADE (recorded
groups `uniform:1200 site:ka-lae-lc1:800 site:madrakah:800 pads:ka-lae:504 pads:madrakah:896`; written:
`uniform:1200 site:ka-lae:800 site:madrakah:800`: the two pad groups, 1,400 points, gone). Request
bodies-activation-2 put that to the lead.

**THE LEAD'S ANSWER (3ab5348b, road b):** the recorder has `--new-bodies` (a first recording of the bodies
that have no entry; every recorded entry untouched; refuses a heights file that is not in its own form), and
the tiles go through `--tiles-additions` (writes only if every recorded directory is byte-identical; its audit
is `out/terrain-guard/additions.json`). `node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs
--record-guard` now runs `--new-bodies` and `--tiles-additions` IN THE COPY, makes no candidate of its own, and
holds what they wrote against the recording once more: every recorded body's entry to the byte in both files,
how many of the recording's lines are the new file's first lines, the audit's counts per recorded tile set.
ONE THING THE RECORDER DOES NOT DO AS THE LEAD'S MESSAGE EXPECTS: `--tiles-additions` counts a tile set that
was never recorded as a VIOLATION (`<tileset>: never recorded: a first recording is --tiles`,
terrain-guard.record.ts:276) and writes nothing. The gate therefore takes this road and no other: where those
are the additions mode's ONLY violations and its audit shows every recorded directory byte-identical with
nothing added and nothing changed, it makes the first recording of the new tile sets with `--tiles`, as the
recorder's message says, and holds the Earth's and the Moon's summaries to the byte afterwards; any other
violation stops the run with nothing taken. THE TWO FILES AND THE AUDIT of a run are in
`out/scratch/bodies-activation/gate/last/` (terrain-guard.heights.json, terrain-guard.tiles.json,
terrain-guard.additions.json, record-guard.changed.json). They go into the working tree ONLY at the activation
itself: `activate.mjs` copies them from a green gate of the same commit that recorded them (`carryTerrainGuard`;
refused without them), so they are in the activation's commit and in no commit before it.

**THE RUN WITH THE NEW MODES** (the third gate run, a copy of 03056c0e with the activation applied; the files
are in `out/scratch/bodies-activation/gate/last/`; NOTHING IS IN THE WORKING TREE):

| Step | Time | Result |
|---|---|---|
| `--new-bodies` | 22 s | exit 0. `terrain-guard.heights.json`: the Earth's and the Moon's entries the recording's to the byte; 25 bodies added (ariel to venus); 250 lines before, 460 after; ITS FIRST 247 LINES ARE THE RECORDING'S FIRST 247 OF 250 TO THE BYTE; line 248 was `  }` and is `  },` (the Moon's closing brace and its comma) |
| `--tiles-additions` | 65 s | exit 1, NOTHING WRITTEN: 25 violations, all `<tileset>: never recorded: a first recording is --tiles`. ITS AUDIT (`terrain-guard.additions.json`): **earth 9,220 directories recorded, 9,220 byte-identical, 0 changed, 0 added, 0 violations; moon 2,344 recorded, 2,344 byte-identical, 0 changed, 0 added, 0 violations**. The audit does NOT list the 25 new tile sets: the mode skips a tile set it has no recording of |
| `--tiles` (the first recording the message names) | 71 s | exit 0. `terrain-guard.tiles.json`: the Earth's and the Moon's summaries the recording's to the byte (entry by entry); 25 tile sets added. The file is one line and its KEY ORDER CHANGED (the recorder writes the tile sets in the library's order: `ariel` first, where the recording began with `earth`) |

THE DIFF'S FILE LIST: two files, `tests/unit/terrain-core/terrain-guard.heights.json` (+210 lines, 1 changed
by a comma) and `tests/unit/terrain-core/terrain-guard.tiles.json` (its one line). FOR THE LEAD TO SETTLE
before the activation: (1) the audit the lead asked for "must show 25 tile sets added": `--tiles-additions`
cannot show that as it stands (terrain-guard.record.ts:276); what stands in its place is its audit of the two
recorded sets and this gate's entry-by-entry comparison after `--tiles`; (2) the guard's own test of the groups
fails on the 25 new bodies (1,200 directions each, the test asks for 2,000): section 0b, the third run.

**SETTLED BY THE LEAD (07f9d261) AND BUILT (98c185b9): THE STEP IS `--new-bodies`, THEN `--new-tilesets`;
`--tiles` IS NEVER USED** (it rewrites the file in the library's order). The recorder's `--new-tilesets` is a
first recording of the tile sets that have none, APPENDED: the recorded sets keep their summary and their
place and are not read. `--tiles-additions` is run BETWEEN the two, BEFORE the tiles' first recording, FOR ITS
AUDIT ALONE: it must refuse (exit 1) for the never-recorded sets and for nothing else, write nothing, and show
every recorded directory byte-identical with none added; the gate stops with nothing taken otherwise. Then the
gate holds what the recorder wrote to the recording's TEXT, not only entry by entry: any miss stops the run.
The guard's group test takes a body without a named place with its uniform group alone (the lead's), so the
suite is 10 of 10 on the recorded copy.

**RUN 4 (a copy of 98c185b9 with the activation applied; `gate-run-4.record-guard.json`):**

| Step | Time | Result |
|---|---|---|
| `--new-bodies` | 29 s | exit 0; 25 bodies added (ariel to venus, a uniform group of 1,200 directions each) |
| `--tiles-additions`, BEFORE the first recording of a tile set | 94 s | exit 1, NOTHING WRITTEN (the tiles file still the recording, compared as text); 25 violations, every one `<tileset>: never recorded: a first recording is --tiles`; ITS AUDIT: **earth 9,220 directories recorded, 9,220 byte-identical, 0 changed, 0 added, 0 violations; moon 2,344 recorded, 2,344 byte-identical, 0 changed, 0 added, 0 violations** |
| `--new-tilesets` | 18 s | exit 0; 25 tile sets added (the full form: every file of the 25 read) |

| File | Before | After | The recorded content |
|---|---|---|---|
| `terrain-guard.heights.json` | 250 lines, 600,084 B (earth, moon) | 650 lines, 3,486,288 B (27 bodies) | THE FIRST 247 LINES ARE THE RECORDING'S FIRST 247 OF 250 TO THE BYTE: every line before the first new body but the Moon's closing brace, line 248, which was `  }` and is `  },`. Both entries equal as JSON, in their place (first and second) |
| `terrain-guard.tiles.json` | 1 line, 1,170,039 B (earth, moon) | 1 line, 2,060,162 B (27 tile sets) | THE RECORDING IS A PREFIX OF THE NEW FILE BUT FOR ITS CLOSING BRACES: 1,170,036 of its 1,170,039 bytes (all but `}}` and the newline), then `,"ariel":`. Both summaries equal as JSON, in their place |

(Builder 1's table above said 460 lines for the heights: the recorder of then; with the recorder as it is now
a new body's entry is 16 lines.) NOTHING IS IN THE WORKING TREE: both files travel in the activation's commit
and in no commit before it; `activate.mjs` carries them from the kept green run of HEAD's commit, held to the
SHA-256 the stamp states.

## 0f. THE ACTIVATION END TO END IN A SCRATCH REPOSITORY (`tools/bodies/dry-activation.mjs`)

`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/dry-activation.mjs` (after a green gate with the
guard recorded; the newest kept run, or `--sha=<commit>`). The acceptance of a green stamp and
`carryTerrainGuard` are skipped in a copy without `.git`, so the gate never executes them. This tool exports
the green gate's commit as the gate does and MAKES THE COPY A REPOSITORY WHOSE HEAD NAMES THAT COMMIT (`git
init` there, the real repository's object store as its alternate: nothing copied, nothing written to the real
one; HEAD set to the commit, the index read from it), so `git status` in the copy is what it will be in the
repository. Then: TEN REFUSALS, each on a clean copy and each held to leave it clean (no gate; nothing kept
and the last gate another commit's, red, or without the guard; a kept stamp of another commit, not green, or
without the guard; a later recorded run of the commit red; a recording missing; a recording of other bytes);
THE ACTIVATION ITSELF, the copy's own `activate.mjs` with no option, with another builder's later guard-less
run as the last stamp; `git status` of the copy against the list of the activation's commit; the guard and
`libraryState.test.ts` on the activated copy; `npm run test:mission` there. The result is
`out/scratch/bodies-activation/dry/last.json`, the logs beside it. (What it found before its first run:
`carryTerrainGuard` copied the heights file before it looked for the tiles file, so a refusal half way left
the working tree changed; both are held before either is written now.)

**PROVEN, 06:03 to 06:06 UTC (`out/scratch/bodies-activation/dry-2.log`, 215 s; on the kept green run of
e0b39aac, run 5): 16 steps of 16 held, exit 0.**

| Step | Result |
|---|---|
| The copy | a repository whose HEAD names e0b39aac, `git status` clean |
| The ten refusals | each `exit 1` with its own `Error: REFUSED: ...` line (held to the thrown error, not to node's echo of the source line) and NOTHING CHANGED after each |
| The acceptance | `the gate on e0b39aac was green (173 files, run 2026-12-03T05:58:32.992Z; kept under .../gate/green/e0b39aac...)`, with a later guard-less red run of the same commit lying as the last stamp |
| The carrying | `tests/unit/terrain-core/terrain-guard.heights.json` (3,486,288 B, SHA-256 `6dbc6b1d3823aa08...`) and `terrain-guard.tiles.json` (2,060,162 B, `b241c3e2a45b3e01...`): in the copy THE GATE'S RECORDINGS TO THE BYTE |
| The activation | exit 0 in 33 s: `files: 68 (65 add, 2 replace, 1 same)`; `credits: 35 entries merged`; findStartTime REPRODUCED (startUt 938240818.8416667, opportunity 938241418.839663); `library: root sun, 32 bodies; ... 17 milestones (last: SPLASHDOWN); ... 596915 steps; state hash d534fd6218d2189d`; THE GOLDEN FLIGHT |
| `git status` of the copy after it | **65 files added (30 under data/defs/bodies, 25 under data/defs/terrain, 10 under data/defs/render), 5 modified (data/defs/bodies/earth.json, data/defs/bodies/sun.json, data/defs/visuals/credits.json, the guard's two files), nothing of another kind, nothing added elsewhere**: the list of the activation's commit (section 9) but for the two test files edited by hand |
| The guard and the library's state on the activated copy | `terrain-guard.test.ts` and `libraryState.test.ts`: 2 files, 16 of 16 (56 s) |
| `npm run test:mission` on the activated copy | **38 of 39** (123 s); state hash `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones. THE ONE RED: `determinism: the replayed input log on late tile I/O ends in the same state, and that state is the golden one`, on the golden's two tile-identity lines alone (earth `f5e6ef420bda7cea` recorded, `2344143b520fd3c4` flown; moon `597c5d666b132450`, `76a83c421fcae8c9`): the user's; `MISSION_UPDATE_GOLDEN` was not run and `tests/mission/golden.json` not edited |

Its first run (`dry-1.log`, 05:59) held every one of those steps too and ended red on the TOOL's own reading
of one line (the library's line is indented) and judged the refusals on node's echo of the throwing source
line: both mended (90c57d39, dd1ec827) and re-run. WHAT THE DRY ACTIVATION DOES NOT SHOW: the two test files
edited by hand in the activation's commit (the gate's copy and this one run those suites on the overlay,
which gives the same library), and nothing of a browser.

**AGAIN WITH THE WINDOW, 06:27 to 06:31 UTC (`dry-3.log`, 233 s; on the kept green run of e055fbfb, run 6):
25 steps of 25 held, exit 0.** The ten refusals as above (the second now reads `no green gate of HEAD's
commit e055fbfb or of an ancestor of it is kept`). THE WINDOW'S SEVEN CASES, on commits MADE UP in the copy
after the gate's commit (git plumbing in an index of their own: no file of the copy changes; their objects
go to the copy's own store), each through `activate.mjs --check-gate`:

| HEAD of the copy | Verdict |
|---|---|
| the gate's own commit | ACCEPTED, `the gate on e055fbfb was green ...`, no word of an ancestor |
| one commit since, `docs/dry-activation-probe.md` | ACCEPTED: `THE ACTIVATION STANDS ON THE GREEN GATE OF AN ANCESTOR OF HEAD, NOT OF HEAD'S OWN COMMIT`, `is 1 commit(s) after`, the commit and its path listed |
| two commits since, a file in every one of the nine other allowed trees | ACCEPTED, `is 2 commit(s) after`, every path listed |
| three commits since, one of them adding `src/sim/dry-activation-probe.ts` beside a docs file | REFUSED: `... the nearest kept green gate, of e055fbfb, is 3 commit(s) before HEAD of which 1 may not lie between a gate and the activation`, the row marked `<- NOT ALLOWED: src/sim/dry-activation-probe.ts` |
| a file of `server/` moved into `src/sim/` | REFUSED: the row lists both paths and marks the one under `src/sim/` |
| a merge (two parents) that touches docs/ only | REFUSED: `A MERGE   <- NOT ALLOWED` |
| two allowed commits, and a later red gate with the guard recorded on the first of them (`gate/red/`) | REFUSED: `a later gate on db49b481 (...) was not green ...: the green run of ... on e055fbfb does not stand alone` |

After them the copy is at the gate's commit and clean. THEN THE REAL ACTIVATION STANDING ON AN ANCESTOR'S
RUN: HEAD of the copy the made-up docs commit db49b481, the kept run e055fbfb's: exit 0 in 32 s, the
ancestor's line and `db49b481 "made-up: a hand-off (docs/ only)": docs/dry-activation-probe.md` printed, and
every line of the table above again: the two files carried to the byte, 68 files, 35 credits, the start time,
the golden flight, `git status` 65 added and 5 modified and nothing else, the guard and libraryState 16 of
16, `npm run test:mission` 38 of 39 at `d534fd6218d2189d` with 596,915 steps and 65,670 rails advances (the
one red the same golden test).

## 0c. The activated layout before its commit (FOR THE SECOND BUILDER'S BROWSER PROOF)

One command makes the pages of HEAD + the activation without touching the working tree, the shared index or any
ref; a second runs any browser spec on them.

```
node tools/bodies/activated-commit.mjs
    -> ACTIVATED-COMMIT <object> = <HEAD> + activation
BA_SERVE_COMMIT=<object> node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c tools/bodies/browser/pw.activated.config.ts <specs> --project=functional
```

- THE OBJECT is a commit on no branch (no ref names it; `git gc` takes it in time; it is never pushed): HEAD
  exported to a scratch copy, the activation applied there (`activate.mjs --apply-only`: the files and the
  library's checks), the copy's `data/defs` written as blobs and laid over HEAD's tree in an index file of its
  own, `git write-tree`, `git commit-tree -p HEAD`. Held to its word: its parent is HEAD, it differs from HEAD
  under `data/defs` only. Made on 2fe6a7f2: 68 paths (65 added, 3 changed), its `data/defs` EQUAL to d56ca40f's
  (`git diff d56ca40f <object> -- data/defs` is empty). About ten seconds.
- THE RUN: `tools/bodies/browser/pw.activated.config.ts` is the repository's `playwright.config.ts`, taken from
  it, with the harness's own control-run setup (`serveRun({ serve: 'head', commit })`). NO HARNESS FILE IS
  EDITED. The header begins `[harness] PAGES SERVED: commit <object> = <HEAD> + activation ...`, then the
  harness's own lines (which say that the commit is not HEAD). The specs, their helpers and the reference images
  are the working tree's, as in every run.
- **THE OBJECT IS OF THE COMMIT IT WAS MADE ON.** `activatedSetup.ts` accepts an object whose parent is HEAD or
  a commit in HEAD's history and says which (`<parent> is HEAD`, or `HEAD HAS MOVED ON: <head> is n commit(s)
  after <parent>; those commits are NOT in these pages`); an object of a commit outside HEAD's history is
  refused. (Its first form refused any object whose parent was not HEAD: the first batch lost its object to
  another builder's commit made 800 s into it.) Make the object INSIDE the batch, in the slot, as
  `tools/bodies/browser/batch.mjs` does (`node tools/dev/heavy.mjs --class=gpu -- node
  tools/bodies/browser/batch.mjs <name> <specs> [--project=perf] [--grep=<text>] [--head-too]`: step 0 makes
  the object, then the specs on its pages; `--head-too` flies the same specs on HEAD's pages afterwards, as the
  control; the logs go to `out/scratch/bodies-activation/<name>/`; a gate's environment switches, `BASELINE_...`
  or `BUDGET_COMPARE`, pass through from the command's environment). THE IMAGE GATE ON THE ACTIVATED PAGES is
  then `BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on node tools/dev/heavy.mjs --class=gpu -- node
  tools/bodies/browser/batch.mjs images tests/browser/shell/baseline-look.spec.ts
  tests/browser/shell/baselines.record.spec.ts` (about 13 minutes on HEAD's pages; NOT FLOWN on an object by
  this builder: whether the lead's gates take a control commit is for that run to show).
- YOUR OWN UNCOMMITTED WORK IS NOT IN THE OBJECT (it is made from HEAD): commit, then make it.
- QUEUEING, as learnt on 2026-12-02: one GPU slot for four agents and three CPU slots for three: a job waits
  ten to forty minutes for its slot before it starts, so a batch's forty-five minutes are counted from its
  start, not from the command; commit the hand-off's running state before queueing; queue ONE batch and do
  headless work meanwhile; the CPU gate (fifteen minutes) and a GPU batch may overlap, two CPU jobs of one
  builder may not.
- **PROVEN** (batch `proof2`, 2026-12-03 05:03 UTC, 87 s in the GPU slot; `out/scratch/bodies-activation/
  proof2/activated.log`): the object adbad08b = 9a01c66f + activation; the header
  `[harness] PAGES SERVED: commit adbad08b... = 9a01c66f... + activation (... 68 paths under data/defs differ
  from 9a01c66f ...)`, `[harness] 9a01c66f is HEAD`, then the harness's own `a snapshot of that commit, WHICH
  IS NOT HEAD`; THE SNAPSHOT HELD 2,623 FILES, the object's tree, where HEAD has 2,558 (the 65 files the
  activation adds); `tests/browser/ocean/exact.spec.ts -g "renderExact, splashdown:"` PASSED on those pages
  (three captures, three loads and another history, one picture bit for bit, 1.4 min): the ocean lab starts on
  the Sun-rooted library since home-by-role's cure. The command was
  `node tools/dev/heavy.mjs --class=gpu -- node out/scratch/bodies-activation/batch.mjs proof2
  tests/browser/ocean/exact.spec.ts "--grep=renderExact, splashdown:"`.
- NOT PROVEN BY A RUN: the tracked `tools/bodies/browser/batch.mjs` itself. The proof above was flown by its
  scratch predecessor (the same three steps; its two faults are mended in the tracked one: `node` started
  without the shell, whose path holds a space on this machine, and the activated arm before the control). A
  run of the tracked script was queued behind a reviewer's budget run for twenty minutes and WITHDRAWN at this
  builder's stop, before it had the slot; `node --check` is all it has passed.
- A FIND ON HEAD'S OWN PAGES, NOT THIS PACKAGE'S (batch `proof1`, pages of 1eceb2ba, three bodies): the same
  spec's `near-sea-stepped` case FAILED (`near-sea-stepped, load1-load2: differing pixels`); `shoreline`,
  `splashdown` and `splashdown-stepped` passed. The whole spec takes 13.6 minutes: name one case with `--grep`.

## 0d. STATE AT THE FIRST STOP, BEFORE THE REVERT (kept as written; superseded by section 0)

- **THE 32 BODIES ARE LIVE: commit `d56ca40f`** (one commit: 65 files added, `earth.json`, `sun.json` and
  `visuals/credits.json` changed). Prepared by `142a689c`, which was green on the three-body library.
- **THE MISSION DID NOT MOVE.** Before and after, twice after: `npm run test:mission` 38 of 39, state hash
  `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones. The 1e-9 table is ZERO in every cell
  (section 3). The one red of `test:mission` is the two tile-identity lines of `tests/mission/golden.json`
  (re-baked tiles; the user's consent): NOT recorded, not edited, not worked round. NO golden, guard or capture
  was re-recorded.
- **THE PRESENTATION IS BROKEN ON THE LIVE LIBRARY, AND THIS BUILDER STOPPED THERE BY THE LEAD'S RULE.** The
  labs, the fake session, test support and five browser specs take the ROOT of the body tree for the HOME body
  (the Earth); the root is the Sun now. 49 lines in 27 files of other owners (section 7), the fake session's
  whole universe among them, and the session's snapshot itself changed (its "bodies" block; the view
  reference of tests/unit/session is red). The ocean lab does not start; the integration lab's splashdown is a
  black sky over a white sea (the ocean's builder, on pages of 76bd2236 and 40dba272). The session's gate is
  709 of 750 (36 failed in 7 files; it was 750 of 750). NOTHING OUTSIDE THIS PACKAGE'S PATHS WAS CHANGED: the
  cure is larger than a dozen files and reaches the frame's origin, which the lead reserved for a decision
  between the cure and taking `d56ca40f` back (request bodies-activation-1, item 0, has both roads).
- **WHAT THIS BUILDER GOT WRONG:** it activated on the proof the brief names (the dry run, which flies the
  mission) and ran the session's gate, the fakes' conformance and the flight-ui suites only AFTER the
  activation. The headless test that catches the fault exists (tests/unit/fakes/fakeSession.test.ts: 14 red,
  265 to 272 fields a scene) and would have been red on the staged overlay too. THE GATE OF A DATA STEP IS
  SECTION 2's LAST THREE LINES, RUN ON THE ACTIVATED LAYOUT BEFORE THE STEP.
- **NOT RUN AT ALL: every browser line** (the 33 reference images, tests/browser/integration, the budget
  table), and the provider's cost in a browser's main thread and tile worker. With the pages broken, the image
  gate would have compared broken pictures; nothing was queued.

## 1. What the activation is

`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs` (the dry run first: `--dry-run`).

| Moved | From | To |
|---|---|---|
| 32 body files and `radii.json` | `data/staged/bodies/` | `data/defs/bodies/` (29 added, `earth.json` and `sun.json` replaced, `moon.json` equal to the byte) |
| 25 terrain sections | `data/staged/terrain/` | `data/defs/terrain/` |
| the giants' maps and the albedo means (10 files, 8.6 MB of images) | `data/staged/render/` | `data/defs/render/` |
| 35 credits | `data/staged/credits.json` | merged into `data/defs/visuals/credits.json` (53 entries), each under the Credits screen's group "Planets and moons" (the staged entries state no `category`; the screen would list them under "Other") |

- `earth.json` differs from before in exactly three members: `parent: "sun"`, `soiRadius: 924776246`,
  `orbit: { kind: "sunLowPrecision", inverted: true }`. Every hand-tuned section is as it was (compared key by
  key before the run). `sun.json` is the root attractor (`parent: null`, `gravityRole: "attractor"`, its
  rotation, mu of DE440).
- No body of the 29 has a render section (`surface`, `atmosphere`, `clouds`, `ocean` are null): the renderer's
  terrain takes the bodies with `render.surface`, so its tile workers are given the Earth and the Moon.
- **`data/staged` STAYS IN PLACE**, identical to the live files (`liveLibrary.test.ts` holds them byte for
  byte): other packages' suites read it through the overlay source (request bodies-activation-1, item 4).
- **THE LIBRARY OF BEFORE THE ACTIVATION IS KEPT** for comparison only: `tools/bodies/reference/v1/bodies/`
  (earth, moon, sun as they shipped), read by `v1LibrarySource()` of `tools/bodies/lib/v1Library.ts` (those three
  body files over every other file of the live library). Nothing that ships reads it.
- DATA (the user's decision of 2026-12-02): nothing was fetched or baked. No line of the brief asked for a
  dataset that is not on disk, so no line was replaced by a procedural equivalent.
- `deploy/pack-sets.json` and `deploy/boot-manifest.json` were not touched; no step of `activate.mjs` writes
  them or uploads.

### What changed in code, and why

- **`createTerrainProvider`'s default `preload`** (src/terrain/provider.ts): a provider of the WHOLE library
  (no `bodies` option) preloads the LAUNCH SYSTEMS (the Earth and the Moon) and holds the 25 other terrain bodies
  lazily; a provider of a STATED list (`bodies`: a tile worker, a bake test, a tool) preloads that list, as
  before. THIS WAS THE ONE THING THAT STILL LOADED EAGERLY: the game (`src/app/game.ts:182`), four labs and
  `deploy/bench/derating.ts` create a whole-library provider with no options and would have read 25 resident
  pyramids at creation (404 MiB, over the 384 MiB budget) and fetched tiles of bodies nobody flies to. On a
  library whose terrain bodies are all in the launch systems the two defaults are the same set (the mission:
  unchanged). Held by tests/unit/solar-system/defaults.test.ts (the tile reads are counted: only `earth` and
  `moon`). What it can break: request bodies-activation-1, item 3.
- **`tools/bodies/activate.mjs`**: writes the reference (`--reference-only`, and at the activation); judges the
  flight on its STATE HASH AND STEP COUNT first (equal is the golden flight; the golden's stale tile-identity
  lines are printed as a NOTICE: before, the tool refused to compare at all once a tile set was re-baked);
  safe to run again on the activated library (every file "same").
- **`tools/bodies/activate-check.ts`**: besides the solstices, the start constraints and the Sun's declination,
  now the Sun's DIRECTION at the Earth and the place and velocity of the launch body's moons against the
  reference at 1e-9 (1,001 instants, 2029 to 2031), every body's radius against `bodies/radii.json` (32), its
  tile set's manifest (27: the bake's product) and the giants' maps (4), and the staged credits in the library's.
- **tests/unit/solar-system/fixtures.ts**: `loadStaged()` (alias `loadLive`) is the LIVE library, so every
  solar-system suite runs on what ships; `loadShipped()` is the library of before the activation.
- **tests/unit/sim-orbits**: the Earth is found BY ROLE (`mainIds`: the body of the launch sites), three frame
  conversions (the Sun as seen from the Earth), the root's snapshot has no orbit, the SOI test counts the
  transitions of the Moon's sphere. No number changed. 89 of 89.

### Public API added

- `tools/bodies/lib/v1Library.ts`: `v1LibrarySource(defsRoot?: string, referenceRoot?: string): DefSource`,
  `V1_REFERENCE_ROOT`.
- `tools/sim/activationTable.ts` (a command; `ACTIVATION_LINE = 1e-9`).
- `tools/sim/reachability.ts`: `reachability(defs: DefLibrary): Reachability`,
  `reachabilityMarkdown(t: Reachability): string`, `interface ReachabilityRow { bodyId; vehicle; depotFlights;
  dropTanks; aerobraking; required; available; margin; marginal; evidence; proof: 'flight' | 'calculation' |
  'plan'; note }`, `interface Reachability { root; bodies; launchBody; rows; blockers }`, `REACH_VEHICLE`,
  `DEPOT_VEHICLE`, `MAX_DEPOT_FLIGHTS` (6), `TRANSFER_FLIGHTS`.
- `tools/bodies/provider-cost.ts` (a command).
- `node tools/bodies/activate.mjs [--dry-run] [--keep] [--skip-start-time] [--reference-only]`;
  `npx tsx tools/bodies/activate-check.ts --defs <root> [--reference <root> | --v1 <reference root>] [--tiles <root>] [--staged <root>]`.
- `TerrainProviderOptions.preload`: default `'launchSystems'` without `bodies`, `'all'` with it.

## 2. The gate, before and after (headless)

| Line | Command | Before (HEAD 24ecd7f7, three bodies) | After (32 bodies) |
|---|---|---|---|
| The mission, twice | `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission` | 38 of 39; `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones (out/mission/nominal.json); the one red: the golden's tile-identity lines | 38 of 39 TWICE on d56ca40f; `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones both times; the same one red |
| The dry run, then the activation | `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs [--dry-run]` | the dry run passed: 68 files (65 add, 2 replace, 1 same); root sun, 32 bodies; Sun direction and Moon against the reference 0; radii without a difference; credits 35 of 35; start constraints ok; findStartTime REPRODUCED (startUt 938240818.8416667, opportunity 938241418.839663); the flight `d534fd6218d2189d`, 596,915 steps, 17 milestones to SPLASHDOWN | the real run: the same lines on the live tree |
| The package's suites | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim/bodies src/sim/orbit src/sim/nav src/terrain tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core tests/unit/reachability tools/dev/boundaries.test.ts` | 49 files, 498 tests: every solar-system, sim-orbits, bodies, orbit and nav file green; in the terrain files 24 errors of ONE cause that was the machine's (the generated fixture tile sets in the temp directory had lost their files and their COMPLETE mark; removed as the error says, regenerated by the suites) and 1 of the new default (the fixture library, mended); the terrain files again: 21 files, 209 of 209 | SEE THE LINE UNDER THE TABLE |
| The boundaries | in the command above | 93 of 93 | in the command above |
| The session's gate (hand-off session-switch 2c) | `SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` | 82 files, 750 of 750 (session-switch's run after the deletion) | **82 files, 709 passed, 36 FAILED in 7 files, 5 skipped** (551 s): conjunction.test.ts 6, fakes/fakeSession.test.ts 14, flight-ui/camera.test.ts 4, displays.test.ts 9, shownAltitudes.test.ts 1, session/snapshotV2.test.ts 1, viewReference.test.ts 2: all of the root-for-home kind or the snapshot's "bodies" block (section 7). The 15 transfer flights, the fleet's flights, the island's and the session's other suites passed |

THE PACKAGE'S SUITES AFTER THE ACTIVATION, first run on d56ca40f: 52 files, 598 tests, 39 failed in 9 files:
sim-orbits 32 (mended in 40dba272: 89 of 89), this package's new Jovian test 1 (its pass started too far out;
mended), and two files that are NOT this package's and stay red: `src/sim/orbit/conjunction/conjunction.test.ts`
6 (universe-directory's: it finds the Earth as `system.rootId`; request item 2) and
`tests/unit/terrain-core/terrain-guard.test.ts` 2 (the lead's: 25 new tile sets "baked but never recorded";
the Earth's and the Moon's lines green; request item 1). THE LAST RUN OF THE WHOLE COMMAND, at this stop
(`out/scratch/bodies-activation/post-unit-2.log`, 111 s): **53 files, 603 tests, 580 passed, 15 skipped, 8
FAILED, all in those two files** (conjunction 6, the terrain guard 2); the boundaries 93 of 93 in it; every
file of this package green, the reachability test and the Jovian pass among them.

## 3. The 1e-9 table

`node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/activationTable.ts` on d56ca40f: the mission on the
live library (root sun, 32 bodies; `d534fd6218d2189d`, 596,915 steps) against tests/mission/trajectory-guard.json
(recorded before the activation: the attended craft and the first vessel it shed at 400 control ticks as
float64 bit patterns), and the Sun's direction at the craft and the Moon's place from the live body system
against the body system of the library of before the activation at the same instants. Relative differences
(attitude: the largest component difference; the Sun: rad). Two milestones fall on one control tick, so 16 rows.

| Sample | T+ (s) | About | Position | Velocity | Attitude | Mass | First shed vessel | Sun direction (rad) | Moons of the launch body |
|---|---|---|---|---|---|---|---|---|---|
| LIFTOFF | 600.0 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| MAX_Q | 679.9 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| STAGE_SEP_1 | 761.9 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| FAIRING_JETTISON | 782.5 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| EARTH_ORBIT | 1179.6 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| TLI_COMPLETE | 11239.8 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| MOON_SOI_ENTER | 227974.2 | moon | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| LUNAR_ORBIT | 283916.6 | moon | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| LUNAR_TOUCHDOWN | 294035.8 | moon | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| LUNAR_LIFTOFF | 294946.8 | moon | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| MOON_SOI_EXIT | 445013.8 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| EARTH_PERIGEE_TARGETED | 445557.3 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ENTRY_INTERFACE | 679448.1 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| DROGUE_DEPLOY | 680060.9 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| MAIN_DEPLOY | 680138.6 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SPLASHDOWN | 680521.9 | earth | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| LARGEST OF ALL 400 SAMPLES | | | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

THE LARGEST DIFFERENCE IS 0. This table is of the SIMULATION'S STATE (body-centred). It says nothing of the
snapshot the pages get, which did change (section 7).

## 4. The height authority at 27 terrain bodies

**Creation, at 3 bodies and at 32** (`node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/bodies/provider-cost.ts`;
NODE, the file tile source, five processes a cell, median and range; two other builders' jobs on the machine):

| Form of the call | Library | Served | Loaded at creation | Time, ms | Cache, MiB | Resident set, MiB | Heap + buffers, MiB |
|---|---|---|---|---|---|---|---|
| whole library, no options (the main thread's call, the headless sessions') | 3 bodies | 2 | earth, moon | 684 (673 to 866) | 162.8 | 404.3 (374.8 to 451.6) | 278.9 |
| the same | 32 bodies | 27 | earth, moon | 683 (680 to 863) | 162.8 | 418.5 (398.7 to 423.7) | 282.9 |
| the tile worker's call (`bodies`: those with a render surface, `residentLevel: 2`) | 3 bodies | 2 | earth, moon | 201 (198 to 224) | 40.2 | 228.9 (227.7 to 230.6) | 138.4 |
| the same | 32 bodies | 2 | earth, moon | 198 (194 to 226) | 40.2 | 237.8 (228.9 to 252.2) | 138.6 |

32 against 3: time -0.1 % and -1.4 %, cache 0.0 % and 0.0 % (to the byte), resident set +3.5 % and +3.9 %: within
the 10 % line. **NOT MET AS WRITTEN: "main thread, worker and Node".** These are Node figures of the two forms
of the call. The browser's main thread and a real tile worker were not measured: this package owns no page and
no browser spec, and its browser lines were not reached (request bodies-activation-1, item 6).

**The 10,000,000x pass through the Jovian system** (tests/unit/solar-system/jovianPass.test.ts; green): one
craft in a session on the live library, the game's provider, rails frames of 166,667 s by the runner's loop;
twelve passes (three rounds of Io, Europa, Ganymede, Callisto), each started about Jupiter just outside the
moon's sphere, the periapsis 1,000 m above the TOP of the moon's elevation range (under the island's ground
gate, above every height). At every pass: two rails advances (the first ends at the hand-over into the sphere,
where the island holds the moon), 127 tile reads, 16.15 MiB held while the craft is about the moon, the moon let
go at the hand-over back to Jupiter, the cache at its 162.75 MiB TO THE BYTE after each of the twelve, no slot
holding anything, no tile of any other body read, the craft whole. NOT what the words "a pass" might suggest: it
is twelve passes set up one after the other with `debug.setVesselState`, not one conic through four spheres.

## 5. THE REACHABILITY TABLE (the live library; `tools/sim/reachability.ts`; tests/unit/reachability, 5 of 5)

`node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/reachability.ts`: fleet-data's reach rule as
corrected from flights (tests/unit/fleet/reachTable.ts over `analyzeVehicle` and `deltaVToOrbit`), run on
`data/defs`. 31 rows (every body but the Earth), NO BLOCKER: every body has a profile with a positive margin,
every profile within six depot flights. The test holds the 16 rows fleet-data's hand-off states to the metre
per second, and fails on a body without a positive margin. Required and available are from where the tanks
were last filled.

| Body | Vehicle | Depot flights (as drop tanks) | Aerobraking | Required, m/s | Available, m/s | Margin, m/s | Proof | Evidence |
|---|---|---|---|---|---|---|---|---|
| tethys | meridian-albatross | 4 | no | 10,110 | 10,234 | 124 MARGINAL | plan | MODELLED |
| charon | meridian-albatross | 3 | no | 9,814 | 9,944 | 130 MARGINAL | plan | MODELLED |
| pluto | meridian-albatross | 3 | no | 9,585 | 9,944 | 359 MARGINAL | plan | MODELLED |
| ganymede | meridian-albatross | 2 | no | 7,671 | 8,222 | 551 | plan | MODELLED |
| iapetus | meridian-albatross | 2 | no | 7,644 | 8,222 | 578 | plan | MODELLED |
| dione | meridian-albatross | 3 | no | 9,261 | 9,944 | 683 | flight | FLOWN |
| enceladus | meridian-albatross | 5 (1) | no | 10,739 | 11,461 | 722 | BY CALCULATION | PLANNED |
| ariel | meridian-albatross | 4 | no | 9,455 | 10,234 | 779 | plan | PLANNED |
| umbriel | meridian-albatross | 3 | no | 9,114 | 9,944 | 830 | plan | PLANNED |
| mimas | meridian-albatross | 6 (2) | no | 11,670 | 12,517 | 848 | BY CALCULATION | MODELLED |
| deimos | meridian-albatross | 0 | yes | 5,577 | 6,439 | 862 | plan | MODELLED |
| europa | meridian-albatross | 3 | no | 9,082 | 9,944 | 863 | plan | PLANNED |
| rhea | meridian-albatross | 3 | no | 9,054 | 9,944 | 891 | plan | MODELLED |
| saturn | meridian-albatross | 1 | no | 5,169 | 6,079 | 910 | plan | MODELLED |
| phobos | meridian-albatross | 0 | yes | 5,501 | 6,439 | 939 | flight | PLANNED |
| io | meridian-albatross | 5 (1) | no | 10,548 | 11,518 | 970 | BY CALCULATION | PLANNED |
| ceres | meridian-albatross | 2 | no | 7,185 | 8,222 | 1,037 | plan | MODELLED |
| miranda | meridian-albatross | 5 (1) | no | 10,380 | 11,419 | 1,039 | BY CALCULATION | PLANNED |
| mercury | meridian-albatross | 3 | no | 8,727 | 9,944 | 1,217 | flight | FLOWN |
| titania | meridian-albatross | 3 | no | 8,454 | 9,944 | 1,490 | plan | PLANNED |
| oberon | meridian-albatross | 3 | no | 8,265 | 9,944 | 1,680 | plan | PLANNED |
| venus | meridian-albatross | 0 | yes | 4,749 | 6,439 | 1,690 | flight | MODELLED |
| mars | meridian-albatross | 0 | yes | 4,724 | 6,439 | 1,716 | flight | MODELLED |
| callisto | meridian-albatross | 2 | no | 6,366 | 8,222 | 1,856 | flight | PLANNED |
| triton | meridian-albatross | 3 | no | 8,075 | 9,944 | 1,870 | plan | MODELLED |
| jupiter | meridian-albatross | 1 | no | 4,037 | 6,079 | 2,043 | plan | MODELLED |
| titan | meridian-albatross | 3 | yes | 7,762 | 9,944 | 2,183 | plan | MODELLED |
| neptune | meridian-albatross | 2 | no | 6,010 | 8,222 | 2,212 | plan | MODELLED |
| moon | meridian-albatross | 0 | no | 4,100 | 6,439 | 2,340 | plan | MODELLED |
| uranus | meridian-albatross | 2 | no | 5,837 | 8,222 | 2,385 | plan | MODELLED |
| sun | meridian-albatross | 0 | no | 3,369 | 6,439 | 3,071 | plan | MODELLED |

- **By flight** (the transfer pilot): callisto, dione, mars, mercury, phobos, venus. "flight" on Mars, Venus,
  Phobos and Callisto means the pilot flew a transfer to the body; the row's NUMBERS are the model's or the
  planner's. Only Mercury and Dione are the flight's own margins (FLOWN).
- **BY CALCULATION** (depots docked as drop tanks; flight pending a docked start, contact-docking):
  enceladus, io, mimas, miranda. Marked in the table and held by the test, not hidden and not failed.
- **By plan, unflown**: the other 21. THE SMALLEST MARGINS ARE ALL UNFLOWN AND MODELLED: Tethys 124 m/s (1.2 %
  of its cost, on four depot flights), Charon 130, Pluto 359 (both stand only on broken-plane arcs).
- The table is of ONE ship (the Albatross with Pelican depots), which is what fleet-data's table is.

**THE VEHICLE COLUMN OVER THE WHOLE FLEET** (added after the revert; `fleetProfiles(defs, table)`, printed by the
same command; held by the test, 6 of 6; on the 32-body library through the overlay). Every vehicle of the
library against every body BY ITSELF: the delta-v `analyzeVehicle` says it has left in low orbit after its own
ascent (`deltaVInOrbit`: every stage it still carries, burnt in order) against `deltaVToOrbit(defs, body).total`
from the 200 km orbit. A body's cheapest profile is the one that lifts THE LEAST MASS OFF THE PAD over all its
launches (the table's row: the Albatross, 2,772 t, plus 2,752 t a depot flight). A VEHICLE ALONE IS A
CALCULATION ON THE DEFAULT COST FUNCTION, not the table's flown and planned losses, and no flight of that
vehicle to that body is claimed. For 12 bodies a vehicle alone is lighter than the table's row:

| Body | Cheapest profile | Mass lifted off | Margin, m/s | Others that reach it alone (margin) |
|---|---|---|---|---|
| moon | azimuth-pathfinder | 61 t | 1,397 | solstice-pelican 2,327; meridian-egret 6,161; meridian-lunar 6,700; meridian-albatross 2,393 |
| mars | azimuth-pathfinder | 61 t | 1,744 | solstice-pelican 2,674; meridian-egret 6,508; meridian-pelican-heavy 137; meridian-lunar 7,047; meridian-albatross 2,740 |
| venus | azimuth-pathfinder | 61 t | 1,793 | solstice-pelican 2,723; meridian-egret 6,557; meridian-pelican-heavy 186; meridian-lunar 7,096; meridian-albatross 2,789 |
| phobos | azimuth-pathfinder | 61 t | 1,170 | solstice-pelican 2,100; meridian-egret 5,933; meridian-lunar 6,473; meridian-albatross 2,166 |
| deimos | azimuth-pathfinder | 61 t | 1,064 | solstice-pelican 1,994; meridian-egret 5,828; meridian-lunar 6,367; meridian-albatross 2,060 |
| sun (a solar orbit) | azimuth-pathfinder | 61 t | 2,153 | six others |
| jupiter | meridian-egret | 2,749 t | 2,950 | meridian-lunar 3,490 |
| saturn | meridian-egret | 2,749 t | 1,830 | meridian-lunar 2,369 |
| titan | meridian-egret | 2,749 t | 2,547 | meridian-lunar 3,086 |
| uranus | meridian-egret | 2,749 t | 1,037 | meridian-lunar 1,576 |
| neptune | meridian-egret | 2,749 t | 948 | meridian-lunar 1,487 |
| callisto | meridian-lunar | 2,756 t | 447 | none |

For the other 19 bodies the table's row is the cheapest (3 to 7 launches, 8,276 to 19,286 t lifted), and NO
vehicle alone reaches the four bodies that need drop tanks. TWO THINGS A READER SHOULD HOLD AGAINST THIS TABLE:
the Albatross's own margin here (2,393 m/s at the Moon) is not the table's (2,340): the two cost models differ
by the table's planned losses; and `deltaVInOrbit` sums stages a real flight would keep for something else (the
lunar stack's lander and return stage). It ranks the fleet; it does not replace the table's gate.

## 6. The boot set, and the credits

- **Nothing of the 29 new bodies is a tile, a texture or a pack of the boot set.** `deploy/boot-pack.json`
  lists items of `earth`, `moon` and `sky` only; `deploy/boot-manifest.json` (the pack tool's listing as
  committed: pack 19,969,602 B, 23 items included, 8 deferred) was not rebuilt and is unchanged. The provider
  reads no tile of a new body at creation (the reads are counted in two tests).
- **WHAT DID GROW: the definitions**, which the build ships whole (tools/dev/build-client.mjs walks the `.json`
  of `data/defs`; tools/pack/boot.ts counts them as `defsBytes`): **651,821 B in 174 files before, 767,736 B in
  234 files after: +115,915 B** (the 29 body files, 25 terrain sections, the maps' and albedo descriptions, 35
  credits). The 8,608,381 B of the giants' cloud-top and ring images under `data/defs/render` are NOT `.json`:
  the build does not ship them and nothing fetches them.
- (Builder 1: not done as asked, "from the pack tool's own listing"; the figures above are `git ls-tree`
  sizes under the tool's own rule.) **DONE BY BUILDER 2, FROM THE PACK TOOL'S OWN LISTING**
  (`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/boot-set.mjs`; `boot-2.log`, a copy of 8af1b016,
  06:33 UTC): in ONE scratch copy two arms, each the copy's own client build
  (`tools/dev/build-client.mjs --target=stack`, under the copy's `data/stack`) and `tools/pack/cli.ts boot
  --build=<it>` (under the copy's `data/packs`). Nothing is written outside the copy:
  `deploy/boot-manifest.json` and `deploy/pack-sets.json` are untouched and nothing was uploaded.

  | Arm | Client build | First paint (the tool's) | Definitions | The boot pack | THE BOOT SET (the tool's sum) | Items |
  |---|---|---|---|---|---|---|
  | HEAD's library, 3 bodies | 389 files, 161.716 MB | 24,233 B (`index.html` alone) | 657,291 B in 175 files | 23,382,454 B, object `78980b13068c2cbf...` | 24,063,978 B of 25,000,000 | 24 included, 7 deferred |
  | activated, 32 bodies | 449 files, 161.833 MB | 24,233 B | 774,714 B in 235 files | 23,382,454 B, THE SAME OBJECT | **24,181,401 B** of 25,000,000 (818,599 B left) | 24 included, 7 deferred: THE SAME ITEMS WITH THE SAME BYTES |

  **NOTHING OF THE 29 NEW BODIES IS IN THE BOOT SET**: every one of the 24 items is of the boot list's sets
  (earth, moon, sky; the list is in the log); no file of the activated build outside `defs/` is named after a
  new body; under `defs/` the build ships `.json` only (the giants' 8.6 MB of images are not in it); the
  build has no file the other lacks outside `defs/` and the hashed chunks. WHAT GROWS IS THE DEFINITIONS:
  **+117,423 B in 60 files** (builder 1's `git ls-tree` figure was +115,915 B on the tree of then).
- **BESIDE THE 321.6 MB.** That figure (capability-settings: 3,283 files over the wire before anything can
  run) is the page's cold start WITHOUT packs, another quantity than the tool's 25 MB boot set, and it was
  NOT RE-MEASURED in a browser by this package. What the activation adds to it by the files: the definitions'
  117,423 B (0.04 %), and, since home-by-role's 16eaf735, nothing of the 25 new terrain bodies' albedo maps
  at a start in the home system (before that cure the sky probe fetched 14.27 MB more: their measurement).
- **TWO THINGS THE LISTING SHOWS THAT ARE NOT THE ACTIVATION'S** (both arms alike; request bodies-activation-3):
  (1) THE TOOL'S FIRST PAINT IS `index.html` ALONE, 24,233 B: since the capability gate is compiled into the
  page, no script is named there and `firstPaintBytes` (tools/pack/boot.ts) does not follow the gate's import
  of the program's entry chunk, `assets/main-*.js`, 3.504 MB (every `.js` of the build: 4.112 MB). Whether
  that chunk belongs to the first paint is the pack tool's owner's to say (the gate imports it dynamically;
  the committed manifest counted it); with it the boot set is about 27.7 MB against the 25 MB budget on
  EITHER library, and the greedy fill would defer more. (2) THE PACK THE TOOL MAKES TODAY IS NOT THE COMMITTED MANIFEST'S: `deploy/boot-manifest.json`
  says 19,969,602 B, 23 items, first paint 2,221,065 B with `assets/main-*.js`, definitions 229,510 B; today
  24 items fit (`moon/albedo levels 3-3`, 3,373,080 B, is the one more) because the first paint is counted
  2.2 MB smaller, and eight of the 23 common items differ in bytes because the Earth's and the Moon's tiles
  were re-baked since (built from earth `ab20fdfc579d4015` and moon `597c5d666b132450` then, `2344143b520fd3c4`
  and `76a83c421fcae8c9` now). Neither file of `deploy/` was edited and nothing was uploaded: both wait for
  the user.
- **Credits**: every one of the 35 staged entries is in `visuals/credits.json` field for field (plus the group),
  no id twice, every entry in a group; every body with a baked tile set is named by as many credits as its
  manifest states sources, every giant by its maps' (liveLibrary.test.ts; `activate-check.ts`).

## 7. THE OPEN FAULT: the root of the body tree taken for the home body (NOT cured; nothing changed)

`git grep -n "rootBodyId\|bodies\[0\]" -- src labs tests tools` without src/sim, src/core/defs,
src/core/contracts and this package's files. READ means this builder read the lines around it; LISTED means the
grep line only. Every one needs its owner's or the curer's eye: none was pattern-matched into a verdict.

| File: lines | What the root is taken for | |
|---|---|---|
| src/core/fakes/fakeSession.ts: 443, 1081, 1561 | the body its scenes stand on (`pad: { bodyId: root }`, the Moon as the root's child), `originIsRoot()`, the snapshot's build: THE FAKE'S WHOLE UNIVERSE IS ABOUT ITS ROOT | READ |
| labs/ocean/main.ts: 134; labs/ocean/labSim.ts: 101-112 | `site.bodyId = defs.rootBodyId`; the star and the Moon moved about `rootBody.rRoot`: "Cannot read properties of null (reading 'seaLevel')" | READ |
| labs/integration/main.ts: 267, 437, 457, 572, 1058 | the fallback body of its places and probes where a site has none; 267 is beside `site.bodyId` uses | READ (267), LISTED |
| labs/render-core/world.ts: 73; labs/atmosphere/world.ts: 79; labs/sky/world.ts: 47 | the star moved to a direction about `root.rRoot` at the star's distance from the root: with the Sun as root it is moved about itself | READ (render-core), LISTED |
| labs/render-core/main.ts: 80; labs/render-core/probes.ts: 1192 | the home body; the Moon as the root's child | LISTED |
| labs/atmosphere/main.ts: 151, 159, 184 | the site's body, the body whose render section is read, the coverage map's key | LISTED |
| labs/cockpit/main.ts: 146 | the root's snapshot as the home body | LISTED |
| labs/flight-ui/main.ts: 333, 370 | the scene's body; `const earth = defs.bodies[defs.rootBodyId]` | LISTED |
| labs/map-view/main.ts: 163, 187 | the map's focus body | LISTED |
| labs/vehicle/main.ts: 179, 207 | the scene's body, the Moon as the root's child, the ground maps' key | LISTED |
| labs/vfx/labSim.ts: 384; labs/vfx/scenes.ts: 60 | the day's length by `site.bodyId === root`; the Moon as the root's child | LISTED |
| labs/terrain/main.ts: 192 | a fallback where no vessel is active | LISTED |
| src/map/scene.ts: 884 | `encounterAnchors`: beside an explicit `frame.origin` body; may be right as the tree's root | READ, undecided |
| src/map/testing/syntheticSnapshots.ts: 100, 714 | the synthetic snapshots' root and frame origin | LISTED |
| src/core/fakes/menuStores.ts: 498 | names `'earth'` with the first body as fallback: not of this kind | READ |
| src/render/atmosphere/feature.ts: 372 | `selection.bodies[0]` is the feature's own per-frame selection of bodies with air: NOT a root assumption | READ |
| src/render/terrain/streamer.ts: 226 | copies `rootBodyId` into the worker's library: not an assumption | READ |
| tests/browser/integration/exposure.spec.ts: 62; tests/browser/render-core/exposure.spec.ts: 65, 97; lighting.spec.ts: 465, 490, 502; tests/browser/sky/impostor.spec.ts: 35, 125, 152, 257, 307; sky/integration.spec.ts: 398, 402 | the Earth | LISTED |
| tests/unit/session/snapshotV2.test.ts: 113-114; tests/unit/flight-ui/camera.test.ts: 727, 739; shownAltitudes.test.ts: 35; src/sim/orbit/conjunction/conjunction.test.ts: 41 | the frame's origin body, the home body | READ |

Also searched, with no hit in the presentation: `gravityRole === 'lightOnly'` for the star, a parentless body
for the home body (src/ui/hud/hud.ts:601 skips the parentless body in a list of attractors: to be read).

**THE SNAPSHOT MOVED.** `tests/unit/session/viewReference.test.ts`: `sample 0 (lunar-direct, start, peek): block
"bodies" differs` (32 body snapshots, their `rRoot` about the Sun). It names the first difference only: whether
the vessels', the frame's or the read-outs' blocks differ was NOT established. The golden hash is of the
simulation's state and does not see this.

**FOR WHOEVER CURES IT.** By role: the home body is the body of `defs.sites` (as `launchBodyOf(defs)` of
src/sim/nav/reach.ts and `mainIds` of tests/unit/sim-orbits/fixtures.ts); the star is the snapshot's `starId`; a
moon is the home body's attractor child. The proof is the pictures (the ocean lab starts; the image gate 33 of
33, 29 exact at 0 pixels) and, headless and FIRST, tests/unit/fakes and tests/unit/flight-ui green on the
library the step would make live.

## 8. For the next packages (the library is the 32 bodies since a08688f8)

- **contact-docking**: the reach table gates Enceladus, Io, Mimas and Miranda BY CALCULATION; a flight from a
  docked start moves a row to `flight` by adding the body to `TRANSFER_FLIGHTS` of tools/sim/reachability.ts
  (and to fleet-data's `FLOWN` with its margin). An island holds an away body under the ground gate; the Jovian
  test is the pattern for a pass that loads and lets go.
- **planet-render**: no body of the 29 has a render section yet; the giants' maps are under
  `data/defs/render/<id>/` with `<id>.maps.json` (radii checked against the body files). A whole-library
  provider holds the 25 away bodies lazily: a renderer that draws one asks for it (`loadBody`, or its own
  worker with `bodies`). The horizon occluder reads `minElevation`, a proven bottom tens of kilometres down on
  the cratered bodies (docs/handoff/solar-system-sim.md R2.8).
- **app-integration-1**: `createTerrainProvider(defs, source)` in src/app/game.ts needs no option (a whole
  library's provider preloads the launch systems: on 32 bodies it reads what it read on three, 1,530 tiles of
  the Earth and the Moon). ON THE LIVE 32 THE APP'S PAGE WAS FLOWN by the suites, not looked at by a person:
  chase-framing 5 of 5 and pad-pools 2 of 2, `sweep-app-pad` inside its tolerance and `sweep-app-cockpit` at 0
  pixels. Section 7's fault is cured by home-by-role (the home body by role: `src/core/defs/home.ts`). FOR
  THE APP: a page that states the provider's creation time and cache bytes (section 9, c); the pack tool's
  first paint without the 3.5 MB entry chunk (request bodies-activation-3); the frame holds the focus system
  only (docs/handoff/home-by-role.md 8.1), a body outside it is a far image.
- **server-persistence, netcode-client**: the library is 32 bodies since a08688f8; the flight is
  bit-identical (the mission's hash twice on the live tree); body snapshots are 32, the frame's origin is the
  focus's SOI body as before. Request bodies-activation-4 (`trim()`) is open and not started.
- **Whoever makes the next DATA step**: the gate is `tools/bodies/gate.mjs` (tests/universe is in its list
  since a9349452); a wall-clock assertion is no line of it; `tools/bodies` is an input of it.

## 9. What is left, exactly

**AT BUILDER 2's STOP (2026-12-03 11:35 UTC): THE ACTIVATION IS MADE (a08688f8) AND PROVEN HEADLESS AND IN THE
BROWSER (section 00).** Of the list below: a (the commit and the live tree's lines) and b (the image gate 33
of 33, the functional suite 52 of 58 with the five known reds and one one-load state, the budget 10 of 10)
are DONE; c, d, e and f stand as written. NOT MET, PLAINLY: (1) the provider's creation time and memory in a
browser's main thread and in a tile worker (item c: no page states them; Node figures only); (2) the tracked
`tools/bodies/browser/batch.mjs` was never flown and has no use any more (item d); (3) the whole gate was not
flown again after the wall-clock line left `lazyResidency.test.ts` (the lead's word: no second flight; the
file is 5 of 5 in both modes and run 9 was green in everything else, tests/universe 703 of 703 among it);
(4) the brief's "terrain guard is green" holds for 27 bodies on the lead's recorder's files, and the brief's
"mission passes all gates" is 38 of 39: the golden's two tile-identity lines wait for the user; (5) the
`canopy` case's one-load state was not held against a three-body control (request bodies-activation-5); (6)
the 321.6 MB cold start was not re-measured in a browser; (7) request bodies-activation-4 (`trim()` on the
height authority) is not started. The list as it was written before the activation:

**AS IT STOOD (builder 2, 2026-12-03 06:40 UTC). THE ACTIVATION RETURNS ON THE LEAD'S WORD ONLY.** Items 1 to
3 of builder 1's list below are DONE (the planetshine's three and the guard's group test are green on the
copy; the gate has been green three times; the stamp's acceptance and the carrying are proven: sections 0b,
0e, 0f). What is left, in order:

a. **THE ACTIVATION'S COMMIT, on the lead's word** (the lead gives it when home-by-role reports the image
   gate on the live tree at 0 pixels and the activated layout flown):
   1. commit the hand-off's running state (a docs/ commit: inside the window);
   2. `node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard` on HEAD (about
      thirteen minutes; GREEN, or stop and tell the lead what is red and whose);
   3. `node tools/bodies/activate.mjs --check-gate` (HEAD's own run, or an ancestor's with the commits since
      listed; a refusal names the commit and the path: then the gate again);
   4. `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs`;
   5. BY HAND, in the same commit: tests/unit/reachability/reachability.test.ts, the marked line
      (`loadLibraryOver()` to `loadLibrary()`, its import, the header's paragraph "WHICH LIBRARY");
      tests/unit/solar-system/fixtures.ts, `loadStaged()` to data/defs by itself (as d56ca40f had it) with
      its comment and the unused `overlayDefSource` import; then `npx vitest run tests/unit/reachability
      tests/unit/solar-system/libraryState.test.ts` under the CPU slot;
   6. ONE COMMIT by explicit paths: `git add data/defs/bodies data/defs/terrain data/defs/render
      data/defs/visuals/credits.json tests/unit/terrain-core/terrain-guard.heights.json
      tests/unit/terrain-core/terrain-guard.tiles.json tests/unit/reachability/reachability.test.ts
      tests/unit/solar-system/fixtures.ts` and `git commit ... -- <the same paths>` (the dry activation's
      `git status`: 65 added, 5 modified; with the two test files 72 paths; `git status --short` of those
      paths BEFORE the add must show nothing but them);
   7. STRAIGHT AFTER IT, ON THE LIVE TREE: this package's suites with `tools/bodies` (section 0a's first
      line), the session's gate (session-switch 2c; it holds the boundary test), the mission twice (the hash
      reproduces), the terrain guard. ANYTHING RED THAT THE GATE DID NOT SHOW goes to the lead at once with
      the numbers: the lead decides between a cure and taking it back; this builder does not revert.
b. **THE BROWSER ON THE LIVE 32**, in batches under 45 minutes, one queued at a time, the hand-off committed
   before each: the image gate (33 checkpoints: 29 exact at 0 pixels, four inside their tolerances; Chrome
   158.0.8127.107; `ENVIRONMENT CHANGED` stops the run and goes to the lead); tests/browser/integration
   functional in two halves (known red and not this package's: clouds (b), multi-pad, terrain (d) and (e);
   origin `lunar-surface-cockpit` red once); the integrated budget with `BUDGET_COMPARE=1` (the 3 % line on
   the frame's MEDIAN; `splashdown` waived at +3.8 %).
c. **NOT MEASURABLE TODAY: the provider's creation time and memory in a browser's main thread and in a tile
   worker.** No page states them. The pages that would: `src/app/game.ts:182` and `labs/bench/main.ts:135`
   (the main thread's whole-library provider: the milliseconds of `createTerrainProvider` and
   `diagnostics().cache.bytes` on `window.__test`), and `src/render/terrain/tileWorker.ts:31` (the worker's
   provider: the same two numbers in its ready message). Request bodies-activation-1, item 6, stands; the
   Node figures of both forms of the call are section 4.
d. **ONE SHORT RUN OF THE TRACKED `tools/bodies/browser/batch.mjs`** (section 0c: it has passed `node
   --check` and nothing else), behind home-by-role's proof batches. After the activation it has no use (the
   live tree IS the activated layout): if it is not flown before, say so and leave it.
e. Others', as filed: request bodies-activation-1 items 3 to 6, bodies-activation-3 (the pack tool's first
   paint; the committed boot manifest), the golden's two tile-identity lines (the user's consent).
f. **A REQUEST TO THIS PACKAGE'S PATHS, NOT BUILT: docs/requests/bodies-activation-4.md** (filed by
   server-persistence on the lead's word, 2026-12-03; "Blocking: NO. NOT URGENT"): one call `trim(): number`
   on `TerrainProvider` (the lead's contract file) and on the height authority of `src/terrain`, which drops
   every decoded tile and collision-memo entry that no slot pins, so that a resting server need not release
   and load its launch bodies again (0.4 to 0.6 s) and a busy one gives back the discs of vessels that left
   (235 of 256 MiB at the mission's end). It changes `src/terrain` (an input of the gate) and the contract:
   it was NOT started while the activation waits for its window; the golden flight on the server's authority
   is its judge.

### 9.1 STEP (c) AS COMMANDS, WITH THE LINES TO EXPECT (for a successor cut in between the gate and the commit)

ONLY ON THE LEAD'S WORD. Every heavy command in the background, one at a time; its log under
`out/scratch/bodies-activation/`. Read where you are first: `git log --oneline -3 -- data/defs/bodies` (a
commit "bodies-activation: THE ACTIVATION ..." after 8cf3a12e means it is made: go to C7) and `git status
--short --untracked-files=all data/defs tests/unit/terrain-core | wc -l` (0: not applied; 70: `activate.mjs`
has run and the commit is not made: go to C4's check, then C5).

**C1. The hand-off's running state committed** (a docs/ commit; it lies inside the window).

**C2. The gate on HEAD, the guard recorded** (about 13 minutes in the bake slot):
`node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard > out/scratch/bodies-activation/gate-run-<n>.log 2>&1`
EXPECT, in this order (`grep -n "PASSED\|exit\|audit\|RECORDING\|the suites\|GREEN\|FAILED\|NOT LISTED\|kept by" <log>`):
```
[gate] the activation in the copy (34 s): PASSED
[gate]   files: 68 (65 add, 2 replace, 1 same)
[gate]   library: root sun, 32 bodies; stopped: done; 17 milestones (last: SPLASHDOWN); mission time 680521.9 s; 596915 steps; state hash d534fd6218d2189d; ...
[gate] the terrain guard's recorder in the copy, --new-bodies (21 s): exit 0
[gate] the terrain guard's recorder in the copy, --tiles-additions (66 s): exit 1          <- exit 1 IS RIGHT: it refuses the 25 never-recorded sets
[gate]   the audit, earth: 9220 directories recorded, 9220 byte-identical, 0 changed, 0 added, 0 violations
[gate]   the audit, moon: 2344 directories recorded, 2344 byte-identical, 0 changed, 0 added, 0 violations
[gate] the terrain guard's recorder in the copy, --new-tilesets (13 s): exit 0
[gate]   terrain-guard.heights.json: its first 247 lines are the recording's first 247 of 250 to the byte; line 248 was "  }" and is "  },": THE RECORDING IS KEPT ...
[gate]   terrain-guard.tiles.json: THE RECORDING IS A PREFIX of the new file but for its closing braces: 1170036 of its 1170039 bytes, then ',"ariel":'
[gate] the suites (600 s): 173 files, 1653 passed, 0 failed, 0 skipped                     <- the counts grow with the tree; 0 failed is the line
[gate] kept by its commit: out/scratch/bodies-activation/gate/green/<sha>/ ...
[gate] GREEN: the activation in the copy is the golden flight and no test fails. ...
```
NOT GREEN (`FAILED AND NOT LISTED ...` with the tests): STOP. Read each failure in
`out/scratch/bodies-activation/gate/last/vitest.log`, tell the lead what it is and whose. Never put one on
`gate-expected.json` without the lead's word. A step of the recorder that fails stops the run by itself.

**C3. What the activation will say** (seconds; writes nothing): `node tools/bodies/activate.mjs --check-gate`
EXPECT either `the gate on <sha8> was green (173 files, run <time>; kept under out/scratch/bodies-activation/gate/green/<sha>)`
or, when allowed commits were made since the gate, `THE ACTIVATION STANDS ON THE GREEN GATE OF AN ANCESTOR OF
HEAD, NOT OF HEAD'S OWN COMMIT: ...`, `HEAD <sha8> is <n> commit(s) after <sha8>, and every one of them
touches only ...` and one row a commit; then
```
the terrain guard's recordings of the gate's copy are the ones the stamp names and WOULD BE carried: tests/unit/terrain-core/terrain-guard.heights.json (3486288 B, SHA-256 6dbc6b1d3823aa08), tests/unit/terrain-core/terrain-guard.tiles.json (2060162 B, SHA-256 b241c3e2a45b3e01)
--check-gate: the activation would be accepted on this commit; nothing was changed
```
(the sizes and the SHA-256 were the same in runs 5 and 6: they change only with the tiles, the library or
the recorder). `Error: REFUSED: ... of which <k> may not lie between a gate and the activation` with a row
marked `<- NOT ALLOWED`: somebody committed outside the allowed trees: back to C2.

**C4. THE ACTIVATION** (about a minute in the CPU slot; it changes `data/defs` and the guard's two files):
`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs > out/scratch/bodies-activation/activate-live.log 2>&1`
EXPECT the gate's line(s) of C3, then
```
the reference of the library before the activation exists (tools/bodies/reference/v1): kept as it is
the terrain guard's recordings of the gate's copy are carried into the working tree: ... (they belong in the activation's commit)
ACTIVATION
files: 68 (65 add, 2 replace, 1 same)
  replace data/defs/bodies/earth.json  <- data/staged/bodies/earth.json
  replace data/defs/bodies/sun.json  <- data/staged/bodies/sun.json
credits: 35 entries merged into data/defs/visuals/credits.json
findStartTime on the activated library: startUt 938240818.8416667 (recorded 938240818.8416667), opportunity 938241418.839663 (recorded 938241418.839663): REPRODUCED
  library: root sun, 32 bodies; stopped: done; 17 milestones (last: SPLASHDOWN); mission time 680521.9 s; 596915 steps; state hash d534fd6218d2189d; ...
  THE GOLDEN FLIGHT: the same state hash and step count. The activation moves no bit of the original mission.
  NOTICE: the golden's tile-identity lines name other content hashes for earth, moon ...      <- known; the user's
activated: data/defs holds the Sun-rooted library, and the mission on it is the golden flight
```
THE CHECK AFTER IT: `git status --short --untracked-files=all data/defs tests/unit/terrain-core` is 70
lines: 65 `??` (30 under data/defs/bodies, 25 under data/defs/terrain, 10 under data/defs/render) and 5 ` M`
(data/defs/bodies/earth.json, data/defs/bodies/sun.json, data/defs/visuals/credits.json, the guard's two
files). ANYTHING ELSE, or `FAILED: ...` at the end of the log: DO NOT COMMIT and do not undo anything (no
checkout, no reset): tell the lead with the lines; the files are uncommitted and the lead decides.

**C5. The two lines by hand** (Edit tool; the overlay gives the same library, so this is for the name's sake):
- tests/unit/reachability/reachability.test.ts: the import `loadLibraryOver` becomes `loadLibrary`
  (`import { loadLibrary } from '../../../tools/sim/realWorld';`); in `beforeAll` the comment line `// THE
  ACTIVATION'S COMMIT: ...` goes and `defs = await loadLibraryOver();` becomes `defs = await loadLibrary();`;
  the header's paragraph "WHICH LIBRARY" says that the suite gates `data/defs` by itself since the activation.
- tests/unit/solar-system/fixtures.ts: `loadStaged()` becomes `staged ??= loadDefs(fsDefSource(path.join(
  repoRoot, 'data', 'defs'))).then((defs) => ({ defs, system: createBodySystem(defs) }));`, its comment and
  the file's header say that the Sun-rooted library is the LIVE library since the activation, and the import
  of `overlayDefSource` goes (`import { loadDefs } from '../../../src/core/defs/loader';`): `git show
  d56ca40f -- tests/unit/solar-system/fixtures.ts` is the text (without its `loadLive` alias, which nothing
  uses).
Then `npm run typecheck:paths -- tests/unit/reachability tests/unit/solar-system` (clean) and
`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/reachability tests/unit/solar-system/libraryState.test.ts tests/unit/terrain-core/terrain-guard.test.ts`
EXPECT `Test Files  3 passed (3)`, `Tests  22 passed (22)` (6, 6 and 10).

**C6. ONE COMMIT, by explicit paths** (first `git status --short` of the eight paths: nothing of another
owner is in them):
```
git add data/defs/bodies data/defs/terrain data/defs/render data/defs/visuals/credits.json tests/unit/terrain-core/terrain-guard.heights.json tests/unit/terrain-core/terrain-guard.tiles.json tests/unit/reachability/reachability.test.ts tests/unit/solar-system/fixtures.ts
git commit -m "bodies-activation: THE ACTIVATION ..." -- <the same eight paths>
```
(the trailer `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`; the message names the gate's
commit, its counts, the hash and the steps). EXPECT `git show --stat --format= HEAD | tail -1`: `72 files
changed`. TELL THE LEAD THE COMMIT AT ONCE: every other builder's pages and suites are on 32 bodies from it.

**C7. STRAIGHT AFTER IT, ON THE LIVE TREE** (one at a time; the numbers to the lead if anything is red that
the gate did not show; this builder does not revert):

| Line | Command (each through `node tools/dev/heavy.mjs --class=cpu -- `) | Expect |
|---|---|---|
| This package's suites and the boundaries | `npx vitest run src/sim/bodies src/sim/orbit src/sim/nav src/terrain tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core tests/unit/reachability tools/bodies tools/dev/boundaries.test.ts` | 0 failed (on the three-body tree: 51 files and 1 skipped, 582 passed, 15 skipped, the transfer flights; `tools/bodies` adds 1 file, 9) |
| The session's gate (session-switch 2c) | `SOLAR_SYSTEM_FLIGHTS=1` before it: `npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` | 0 failed, 0 skipped (home-by-role's run on the live three-body tree: 83 files, 756 of 756; one file more since, `sim-island/wire.test.ts` 2) |
| The mission, TWICE | `npm run test:mission` | both times `Tests  1 failed | 38 passed (39)`; `out/mission/nominal.json`: `hash` `d534fd6218d2189d`, `stats.steps` 596915, `stats.railsAdvances` 65670, 17 milestones; the one red `determinism: ... and that state is the golden one` with the diff of the two tile-identity lines ONLY (earth, moon). Never `MISSION_UPDATE_GOLDEN`, never an edit of `tests/mission/golden.json` |
| The terrain guard | `npx vitest run tests/unit/terrain-core/terrain-guard.test.ts` | 10 of 10 (27 bodies walked) |

A whole-gate run on the live tree is `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs`
(WITHOUT `--record-guard`: the copy's activation finds every file `same`): optional, about twelve minutes.

### Builder 1's list (2026-12-03 05:25 UTC; kept as written; items 1 to 3 are done)

THE ACTIVATION RETURNS ON THE LEAD'S WORD ONLY. What stands between the tree and a green gate, in order:

1. **The planetshine over 32 bodies** (3 tests; home-by-role's successor): the gate's list names them.
2. **The lead's, on the terrain guard** (section 0e): the guard's test of the groups against `--new-bodies`
   (1,200 directions a new body, the test asks for 2,000), and whether `--tiles` after a refusing
   `--tiles-additions` is the first recording of the 25 tile sets the lead accepts (the additions mode cannot
   add a tile set it has no recording of).
3. **A gate run that is GREEN**: `node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs
   --record-guard` on the commit to activate (about twelve minutes). It has never been green, so three things
   have NEVER RUN: the stamp's acceptance, `carryTerrainGuard`, and a run with `data/sky` linked (the fix of
   the third run's one false failure).
4. **THE ACTIVATION'S COMMIT**, when the lead says so, on the commit of that green gate:
   `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs` (refuses without the green stamp;
   copies the staged library, merges the credits, carries the guard's two files, flies the mission); then BY
   HAND, in the same commit: `loadLibraryOver()` to `loadLibrary()` at the marked line of
   tests/unit/reachability/reachability.test.ts, and `loadStaged()` of tests/unit/solar-system/fixtures.ts to
   data/defs by itself (as d56ca40f had it; the overlay gives the same library, so this is for the name's sake
   only). libraryState.test.ts needs no edit. Paths of the commit: `data/defs/bodies data/defs/terrain
   data/defs/render data/defs/visuals/credits.json tests/unit/terrain-core/terrain-guard.heights.json
   tests/unit/terrain-core/terrain-guard.tiles.json` and the two test files.
5. **The browser lines, NONE OF WHICH THIS BUILDER FLEW** beyond the one case of section 0c: the image gate on
   the activated pages (33 checkpoints, 29 exact at 0 pixels: section 0c has the command), the ocean lab's perf
   (the ceilings 0.76 / 0.99 / 1.11, the box test's 1.5), `tests/browser/integration`, the budget table
   (medians, under Chrome 158).
6. **Of this package's own list, NOT DONE**: the provider's creation time and memory in a browser's main
   thread and in a tile worker (needs a page that states them: request bodies-activation-1, item 6; the Node
   figures are section 4); the boot set from `tools/pack/cli.ts boot` on a client build (section 6 has the
   definitions' bytes by the tool's rule instead).
7. Others': `data/staged` after the activation (request bodies-activation-1, item 4); two hand tools of
   tools/terrain-core (item 3); the golden's tile lines (the user's consent).

DONE SINCE THE FIRST STOP: no red test on the reverted tree (0a); the gate of the step, its list, the refusal
(0b); the pages of the activated layout before its commit, proven by a run (0c); the terrain guard recorded in
a scratch copy by the lead's recorder (0e); the vehicle column of the reach table over the whole fleet
(section 5).
