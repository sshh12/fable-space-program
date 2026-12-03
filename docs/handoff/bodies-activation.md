# bodies-activation (wave 4.4): hand-off, kept as a running state

The third risky switch: the Sun-rooted set of 32 bodies is the live library of `data/defs`. One builder, started
2026-12-02 (evening). A successor reads section 0 first, then `git log --oneline -- <owned paths>`.

## 0. STATE (the newest line is the truth)

- **THE 32 BODIES ARE LIVE: commit `d56ca40f`** (one commit: 65 files added, `earth.json`, `sun.json` and
  `visuals/credits.json` changed). Prepared by `142a689c` (the provider's default, the reference of the library
  before the activation, the tool's checks), which was green on the three-body library.
- **The mission did not move.** Before (HEAD 24ecd7f7): `npm run test:mission` 38 of 39, state hash
  `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones. On the activated tree, flown by
  `activate.mjs` itself: root sun, 32 bodies, the same hash and steps. The one red of `test:mission` is the two
  tile-identity lines of `tests/mission/golden.json` (the tiles were re-baked; re-recording needs the user's
  consent): NOT recorded, not edited, not worked round. NO golden, guard or capture was re-recorded.
- **What is running or next** is the last line of section 2 (the gate after the activation) and section 9
  (what is left).

## 1. What the activation is

`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs` (the dry run first: `--dry-run`).

| Moved | From | To |
|---|---|---|
| 32 body files and `radii.json` | `data/staged/bodies/` | `data/defs/bodies/` (29 added, `earth.json` and `sun.json` replaced, `moon.json` equal to the byte) |
| 25 terrain sections | `data/staged/terrain/` | `data/defs/terrain/` |
| the giants' maps and the albedo means (10 files, 8.6 MB of images) | `data/staged/render/` | `data/defs/render/` |
| 35 credits | `data/staged/credits.json` | merged into `data/defs/visuals/credits.json` (53 entries), each under the Credits screen's group "Planets and moons" (the staged entries state no `category`; the screen would list them under "Other") |

- `earth.json` differs from before in exactly three members: `parent: "sun"`, `soiRadius: 924776246`,
  `orbit: { kind: "sunLowPrecision", inverted: true }`. Every hand-tuned section (the swell, the render refs, the
  terrain) is as it was (compared key by key before the run). `sun.json` is the root attractor (`parent: null`,
  `gravityRole: "attractor"`, its rotation, mu of DE440).
- No body of the 29 has a render section (`surface`, `atmosphere`, `clouds`, `ocean` are null): the renderer's
  terrain takes the bodies with `render.surface`, so it draws the Earth and the Moon and nothing else, and its
  tile workers are given those two. The other bodies are the far impostor until planet-render (wave 5).
- **`data/staged` STAYS IN PLACE**, identical to the live files (`liveLibrary.test.ts` holds them byte for
  byte). Other packages' suites read it through the overlay source (tests/unit/fleet/reachTable.ts,
  tests/unit/bodies, tests/unit/planet-bake, tests/unit/session, tests/universe, terrain-core's own): laid over
  the live library it gives the same library. Deleting it is a later, separate step (request
  bodies-activation-1, item 3).
- **THE LIBRARY OF BEFORE THE ACTIVATION IS KEPT** for comparison only: `tools/bodies/reference/v1/bodies/`
  (earth, moon, sun as they shipped), read by `v1LibrarySource()` of `tools/bodies/lib/v1Library.ts` (those three
  body files over every other file of the live library). Nothing that ships reads it.

### What changed in code, and why

- **`createTerrainProvider`'s default `preload`** (src/terrain/provider.ts): a provider of the WHOLE library
  (no `bodies` option) preloads the LAUNCH SYSTEMS (the Earth and the Moon) and holds the 25 other terrain bodies
  lazily; a provider of a STATED list (`bodies`: a tile worker, a bake test, a tool) preloads that list, as
  before. Without this the game (`src/app/game.ts:182`), four labs and `deploy/bench/derating.ts`, which all
  create a whole-library provider with no options, would have read 25 resident pyramids at creation (404 MiB,
  over the 384 MiB budget) and fetched tiles of bodies nobody flies to. On a library whose terrain bodies are
  all in the launch systems the two defaults are the same set (the mission: unchanged). Held by
  tests/unit/solar-system/defaults.test.ts (the tile reads are counted: only `earth` and `moon` are read).
  WHAT IT CAN BREAK: a whole-library provider over a library with terrain bodies OUTSIDE its launch systems that
  queries them without loading them. Found: the terrain-core fixture library (its "moon" is no moon of its
  "earth"): `fixtureProvider` of tests/unit/terrain-core/helpers.ts now states `preload: 'all'`; two hand tools
  of tools/terrain-core use the same library (request bodies-activation-1, item 1).
- **`tools/bodies/activate.mjs`**: writes the reference (`--reference-only`, and at the activation); judges the
  flight on its STATE HASH AND STEP COUNT first (equal is the golden flight; the golden's stale tile-identity
  lines are printed as a NOTICE: before, the tool refused to compare at all once a tile set was re-baked);
  safe to run again on the activated library (every file "same": the standing gate of the live library).
- **`tools/bodies/activate-check.ts`**: besides the solstices, the start constraints and the Sun's declination,
  now the Sun's DIRECTION at the Earth and the place and velocity of the launch body's moons against the
  reference at 1e-9 (1,001 instants, 2029 to 2031), every body's radius against `bodies/radii.json` and against
  its tile set's manifest (the bake's product), and the staged credits in the library's.
- **`tools/sim/activationTable.ts`**: the 1e-9 table (section 3).
- **tests/unit/solar-system/fixtures.ts**: `loadStaged()` is the LIVE library (data/defs by itself), so every
  solar-system suite runs on what ships; `loadShipped()` is the library of before the activation.

## 2. The gate, before and after (headless)

| Line | Command | Before (HEAD 24ecd7f7, three bodies) | After (d56ca40f, 32 bodies) |
|---|---|---|---|
| The mission | `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission` | 38 of 39; state hash `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 17 milestones (out/mission/nominal.json); the one red: the golden's tile-identity lines | RUNNING (twice) |
| The dry run | `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --dry-run` | passed: 68 files (65 add, 2 replace, 1 same); root sun, 32 bodies; Sun direction and Moon against the reference 0; radii 32 and 27, no difference; credits 35 of 35; start constraints ok; findStartTime REPRODUCED (startUt 938240818.8416667, opportunity 938241418.839663); the flight `d534fd6218d2189d`, 596,915 steps, 17 milestones to SPLASHDOWN | the real run: the same lines, on the live tree (out/scratch/bodies-activation/activate.log) |
| The package's suites | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim/bodies src/sim/orbit src/sim/nav src/terrain tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core` | 49 files, 498 tests: every solar-system, sim-orbits, bodies, orbit and nav file green; in the terrain files 24 errors of ONE cause that is the machine's (the generated fixture tile sets in the temp directory had lost their files and their COMPLETE mark; removed as the error says, regenerated by the suites) and 1 of the new default (the fixture library, mended); the terrain files again: 21 files, 209 of 209 | PENDING |
| The boundaries | `npx vitest run tools/dev/boundaries.test.ts` | 93 of 93 | PENDING |
| The session's gate (hand-off session-switch 2c) | `SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` | 82 files, 750 of 750 (session-switch's run after the deletion) | PENDING |

## 3. The 1e-9 table

PENDING: `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/activationTable.ts` (the mission on the
live library against tests/mission/trajectory-guard.json, recorded before the activation: 400 samples, 17 at the
milestones; the Sun and the Moon against the reference library at the same instants).

## 9. What is left, in order

1. The gate after the activation (section 2), the table (section 3).
2. The height authority's measurements: main thread, tile worker, Node; time and memory at 3 and 32 bodies; the
   10,000,000x pass through the Jovian system; what still loads eagerly.
3. tools/sim/reachability, its table, tests/unit/reachability.
4. The boot set before and after; the request file.
5. LAST: the browser lines (the 33 reference images, the integration tests, the budget table), in batches under
   45 minutes.
