# bodies-activation-1: what the activation of the 32 bodies leaves for other owners

From: bodies-activation (wave 4.4), 2026-12-02. To: the lead, and through the lead the owners named per item.
State: OPEN. The 32 bodies are live since commit d56ca40f; the mission is the golden flight on them
(d534fd6218d2189d, 596,915 steps). NOTHING outside this package's paths was changed: every item below is a file
of another owner, as it stands.

## 0. THE PRESENTATION TAKES THE ROOT OF THE BODY TREE FOR THE HOME BODY: BROWSER PAGES ARE BROKEN (to the lead: the cure or taking d56ca40f back)

Found by the ocean's builder on pages of 76bd2236 and 40dba272 and by this package's run of the session's gate
AFTER the activation (it should have been run on the activated layout BEFORE it: the dry run flies the mission
only). The flight is bit-identical; what the PAGES get is not what they got:

- THE CAUSE, one kind: code that says `defs.rootBodyId` (or the body a snapshot calls its root) where it means
  THE HOME BODY (the Earth: the body of the launch sites, with the ocean, the air and the pads). Until the
  activation the two were one body.
- THE SIZE: 49 lines in 27 files of other owners (`git grep -n "rootBodyId\|bodies\[0\]" -- src labs tests tools`,
  without src/sim, src/core/defs, src/core/contracts and this package's files), listed in
  docs/handoff/bodies-activation.md section 7 with what each does. By the lead's rule (more than about a dozen
  files, or the frame's origin) this package STOPPED before changing any of them. NOTHING of them was changed.
- IT IS NOT ONLY AN ID IN THREE PLACES. (1) `src/core/fakes/fakeSession.ts` builds its whole universe about
  "root" (its scenes stand on `root`, `originIsRoot()`, `bodyStateRoot`, the Moon found as the root's child):
  on the live library its pad stands on the Sun. tests/unit/fakes/fakeSession.test.ts (the conformance of the
  fake against `createSession`) says so headless: 14 of its tests fail, 265 to 272 fields a scene. Every lab
  that runs on the fake inherits it. (2) The labs' world wrappers (labs/render-core/world.ts:73,
  labs/atmosphere/world.ts:79, labs/sky/world.ts:47, labs/ocean/labSim.ts:101-112, labs/cockpit/main.ts:146)
  move the star and the Moon about `root.rRoot`: with the Sun as root they move the Sun about itself. (3) THE
  SESSION'S SNAPSHOT ITSELF MOVED: tests/unit/session/viewReference.test.ts (the recorded snapshot blocks of
  the wave-3 World) says `sample 0 (lunar-direct, start, peek): block "bodies" differs` (32 bodies, and their
  `rRoot` about the Sun), and tests/unit/session/snapshotV2.test.ts:113-114 expects the frame's origin body to
  be `defs.rootBodyId` with `rRoot` zero (it finds 1.8e-7 m of rounding in a position at 1 AU). Whether any
  block other than "bodies" differs was not established (the test names the first difference only).
- THE SESSION'S GATE AFTER THE ACTIVATION (the command of docs/handoff/session-switch.md 2c): 82 files, 709 of
  750, 36 FAILED in 7 files, 5 skipped: src/sim/orbit/conjunction/conjunction.test.ts 6 (item 2 below),
  tests/unit/fakes/fakeSession.test.ts 14, tests/unit/flight-ui/camera.test.ts 4, displays.test.ts 9,
  shownAltitudes.test.ts 1 (`the root body of the shipped library has no atmosphere`), tests/unit/session/
  snapshotV2.test.ts 1, viewReference.test.ts 2. It was 750 of 750 before. The 15 transfer flights, the fleet's
  flights, the session's other suites and the island's passed.
- THE TWO ROADS. (a) THE CURE BY ROLE: every one of the 27 files takes the home body from the sites (the body of
  `defs.sites`), the star from the snapshot's `starId`, a moon as the home body's child; the fake session's
  universe is about its home body with the star and the other bodies placed from the library; the view
  reference is re-recorded by its owner for the "bodies" block. (b) TAKING THE ACTIVATION BACK:
  `git revert d56ca40f` is clean by construction (it restores the three-body `data/defs`, the fixtures and the
  credits, and removes liveLibrary.test.ts); everything else of this package then runs on the staged overlay as
  it did (the provider's default, the sim-orbits suites by role, the Jovian pass), EXCEPT tests/unit/reachability,
  which gates the LIVE library by design and is red until the activation returns.

## 1. THE TERRAIN GUARD IS RED FOR THE 25 NEW TILE SETS UNTIL THE LEAD RECORDS THEM (to the lead)

`tests/unit/terrain-core/terrain-guard.test.ts` (the lead's) walks the terrain bodies of `data/defs`. Since the
activation there are 27, and for 25 of them both of its tests say `<body>: baked but never recorded (the lead
records it: terrain-guard.record.ts)`: ariel, callisto, ceres, charon, deimos, dione, enceladus, europa,
ganymede, iapetus, io, mars, mercury, mimas, miranda, oberon, phobos, pluto, rhea, tethys, titan, titania,
triton, umbriel, venus. THE EARTH'S AND THE MOON'S LINES ARE GREEN AND UNCHANGED (no height and no tile summary
of theirs is in either list). Before the activation the suite was 2 of 2. Wanted: the lead's recording of the 25
(`terrain-guard.record.ts`); nothing of the Earth or the Moon needs recording.

## 2. `src/sim/orbit/conjunction/conjunction.test.ts` FINDS THE EARTH AS THE ROOT OF THE BODY TREE (to universe-directory)

Lines 41-42: `earth = system.rootId; moon = system.body(earth).childIds[0]!`. On the live library the root is
the Sun, so "a low orbit about the Earth" is inside the Sun and six tests fail (`expected 'impact' to be
'clear'`, `'impact'` for `'atmosphere'`, the lazy extension across spheres, the brute-force passes, the
screening, the phasing). The code under test is not at fault: on the library of before the activation the file
was green (run of 142a689c). The mend is the one tests/unit/sim-orbits/fixtures.ts took (`mainIds`): the Earth
BY ROLE, the body of the library's launch sites
(`const earth = Object.values(defs.sites)[0]!.bodyId`), its first attractor child the Moon. No number of the
file should need to change (sim-orbits: 89 of 89 with that mend and three frame conversions).

## 3. TWO HAND TOOLS CREATE A WHOLE-LIBRARY PROVIDER OVER THE FIXTURE LIBRARY (to terrain-core's tools, through the lead)

`createTerrainProvider(defs, source)` with no `bodies` option now preloads the library's LAUNCH SYSTEMS and
holds every other body lazily (it preloaded everything; src/terrain/provider.ts, the module comment). The
fixture library of `tools/terrain-core/fixtures.ts` has one site on its "earth" and a "moon" that is no moon of
it, so its moon is lazy under the default and a height query on it throws `TerrainNotLoadedError`:
- `tools/terrain-core/bench.ts:147` and `tools/terrain-core/render-hillshade.ts:156` need
  `{ preload: 'all' }` as their third argument if they query the fixture moon (the suites' own helper,
  tests/unit/terrain-core/helpers.ts, states it now).
Checked and NOT affected: `src/app/game.ts:182`, `labs/bench/main.ts:135`, `labs/integration/main.ts:436,445`,
`labs/shell/main.ts:689`, `labs/terrain/main.ts:162`, `deploy/bench/derating.ts:65`,
`tests/unit/site-bake/pads.test.ts:333`, `tests/unit/platform/terrainThroughPacks.ts:23` (the real library: its
launch systems are the Earth and the Moon, which is all they ask about; this default is what keeps them from
reading 25 more pyramids), and every caller that states `bodies` (the tile worker, the bake tests and tools).

## 4. `data/staged` IS NOW A COPY OF WHAT IS LIVE; ITS READERS (to the lead: when to delete it)

Every file of `data/staged/bodies`, `terrain` and `render` is in `data/defs` byte for byte
(tests/unit/solar-system/liveLibrary.test.ts), and `data/staged/credits.json` is merged. The staged tree was
left in place because other owners' code reads it through the overlay source, where it now changes nothing:
`tests/unit/fleet/reachTable.ts` (`stagedLibrary()`), `tests/unit/bodies/staged.test.ts`,
`tests/unit/planet-bake/staged.test.ts` and `configs.test.ts`, `tools/sim/realWorld.ts` `loadLibraryOver()`
(this package's; its callers are tests/unit/session and tests/universe), four suites of tests/unit/terrain-core
(this package's). `tools/bodies/generate.mjs` still WRITES there. Wanted: the lead's word on whether the
generator writes to `data/defs` from now on and the staged tree goes (then those readers load `data/defs`), or
the staged tree stays as the generator's output and `activate.mjs` is run again after every generation (it is
safe to run again: every file "same", and it flies the mission).

## 5. THE CREDITS SCREEN HAS 53 ENTRIES (to shell-menu)

The 35 staged credits are in `data/defs/visuals/credits.json` under a new group, `category: "Planets and
moons"` (the staged entries state no category and the screen would have listed them under "Other"). The screen
and `tests/browser/menu/menu.spec.ts` (every entry's title, attribution and licence on the screen) were not run
by this package: the list is three times as long as it was.

## 6. A BROWSER INSTRUMENT FOR THE PROVIDER'S CREATION (to the lead, for app-integration-1)

The brief asks for the provider's creation time and resident memory "in the main thread, in a tile worker and in
Node". This package owns no page and no browser spec: the Node figures are measured for both forms of the call
(`tools/bodies/provider-cost.ts`), the browser's are not. What would measure them: the app's and the bench
lab's `window.__test` stating the milliseconds `createTerrainProvider` took and `diagnostics().cache.bytes`
after it, and the tile worker's ready message stating the same of its own provider.
