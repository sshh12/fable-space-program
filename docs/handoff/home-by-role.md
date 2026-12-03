# home-by-role: hand-off, kept as a running state

The presentation, the labs, the fakes and their tests work the same on the three-body library that is live
(the Earth is the root of the body tree) and on the Sun-rooted library of 32 bodies that `bodies-activation`
makes live. One builder, 2026-12-02 (night). A successor reads section 0 first, then
`git log --oneline --grep="home-by-role"`.

THE RULE OF THE CURE: by role, never by name and never by the root. The home body is the body of the scene's
site (`site.bodyId`), or, for code that has no site, `homeBodyId(defs)` of `src/core/defs/home.ts` (the body of
the library's launch sites); the star is the snapshot's `starId` (`starBodyId(defs)` where there is no
snapshot); a moon is an attractor child of the home body (`moonsOf`, `homeMoonId`).

## 0. STATE (the newest line is the truth)

- **2026-12-02 21:20 local, BUILDER 2: DECISION 2 (THE FRAME'S BODIES BY ROLE) IS BUILT AND COMMITTED
  (0ea4e4e2); decisions 3 and 5 and the proof are not.** Headless: the three-body library packs every frame
  uniform to the bit as before (114 frames, section 8); on the activated layout (`act2`, refreshed from the
  working tree) the presentation suites are 715 of 715 with the three red tests green. QUEUED NOW, the first
  browser batch of this package: the image gate on the live tree, on the pages of 0ea4e4e2 (decision 2 alone;
  it is flown again after decisions 3 and 5). No other batch is queued.

- **2026-12-02 20:45 local, THE BUILDER'S CONTEXT IS PAST THE HALF (by its own estimate near two thirds): a
  successor is wanted for the lead's five decisions and for the whole browser proof.** Everything below is
  committed (3fed059c, 304ad885, 1fac24b7, 66a31a0d, 2228e58d and the commit of this file); the live tree is
  green on every suite this package touched (section 5). NOT ONE BROWSER RUN WAS MADE: no page of any lab was
  opened, on either library. Section 6 is what is left, in order.
- DONE: item 1 (section 1: the contract holds); the helper (section 2); item 2, the fake session (section 3);
  item 3, the labs and the presentation's own lines (section 4); item 4's unit tests, the view reference and
  snapshotV2 among them (3138b5dd: NO RE-RECORD); the lead's decision 1 with its unit test (ad530882); item 5,
  THE GUARD (5bc0f1ac: tests/unit/fakes/homeByRole.test.ts).
- NOT DONE: of item 4 the six browser specs; the lead's decisions 2 (the render core's frame bodies), 3 (the
  map's orbit lines) and 5 (the sky probe's albedo maps); three tests red on the activated layout, all of
  decision 2 (section 5); THE BROWSER PROOF, all of it, and the whole headless gate on the activated layout.
- 2026-12-02 20:20 local: item 1 ESTABLISHED (section 1: THE SESSION'S SNAPSHOT MEETS THE CONTRACT on the
  Sun-rooted library; nothing to cure in src/session or src/sim/view). The helper `src/core/defs/home.ts` with
  its test (3 of 3) is committed.

## 1. ITEM 1, ESTABLISHED BEFORE ANY EDIT: what `LocalSession` puts into a snapshot on the Sun-rooted library

How: `out/scratch/home-by-role/establish.ts` (git-ignored; `npx tsx out/scratch/home-by-role/establish.ts`,
with `TARGET_BY_ROLE=1` for the second table). It runs the drive of `tests/unit/session/viewReference.ts`
(nine scenarios, 200 states, peek and snapshot, flat terrain) once on the live library (`loadLibrary()`: root
`earth`, 3 bodies) and once on the overlay (`loadLibraryOver()`: data/staged over data/defs, root `sun`, 32
bodies: the library the activation makes live, byte for byte), keeps the snapshots themselves and compares
them block by block (the blocks of `VIEW_BLOCKS`), numbers by value. Logs: `out/scratch/home-by-role/
establish.log` and `establish-role.log`.

**THE FRAME (the contract of src/core/contracts/sim.ts: the origin is near the viewer, not the system's root).**

| Scenario (start) | `frame.origin` on the overlay | home body `rRoot` | Moon `rRoot` | star `rRoot` | active vessel `rRoot` | live library |
|---|---|---|---|---|---|---|
| lunar-direct (on the pad) | `{ kind: 'body', bodyId: 'earth' }`, epoch 0 | 0 exactly | 4.000672e8 m | 1.500543e11 m | 6.371141e6 m | the same origin and the same magnitudes |
| qa-leo | body earth | 0 | 4.001315e8 | 1.500535e11 | 6.572771e6 | the same |
| qa-translunar | body earth | 0 | 4.012321e8 | 1.500378e11 | 8.814988e7 | the same |
| qa-lunar-orbit | body moon | 4.055006e8 | 0 exactly | 1.498282e11 | 1.842447e6 | the same |
| qa-powered-descent | body moon | 4.055016e8 | 0 | 1.498315e11 | 1.763114e6 | the same |
| qa-lunar-surface | body moon | 4.055009e8 | 0 | 1.498320e11 | 1.737409e6 | the same |
| qa-trans-earth | body earth | 0 | 4.028619e8 | 1.498138e11 | 3.289079e8 | the same |
| qa-entry | body earth | 0 | 3.959200e8 | 1.497194e11 | 7.212786e6 | the same |
| qa-drogues | body earth | 0 | 3.958780e8 | 1.497189e11 | 6.377998e6 | the same |

Over all 200 states on the overlay: the origin body's own `rRoot` is 0 exactly in every state; the largest
`|rRoot|` of any vessel is 3.2891e8 m (qa-trans-earth at its start, inside the Earth's sphere of 9.248e8 m).
THE SESSION'S SNAPSHOT IS NOT ABOUT THE SUN: `RenderRoot` (src/sim/view/frame.ts, mode `soiBody`, the default
of `createSession`) puts the origin at the focus vessel's SOI body; the body snapshots are built about the
tree's root and the origin's state is subtracted from each (src/sim/view/snapshot.ts:374-385), a vessel is its
body's `rRoot` plus its body-centred state. THE CONTRACT HOLDS; no fault was found and NOTHING was changed in
src/session or src/sim/view. (`createSession(..., { renderRoot: 'rootBody' })` is the stated exception: it
keeps the origin at the library's root, which is the Sun there. Nothing that ships asks for it; one test
does, section 4.)

**EVERY BLOCK, live against overlay, the same drive (200 states each).**

| Block | States that differ | What differs, and by how much |
|---|---|---|
| clock, frame, session (with `starId`), activeVessel, otherVessels, controls, staging, nodes, events, milestones | 0 of 200 | nothing: equal to the bit (the vessels' and the parts' poses, `rRoot`, `vRoot` among them) |
| bodies | 200 of 200 | 32 entries, not 3, in the tree's order from the new root (`sun` first). BY ID: `earth`: `orbit` is a conic about the Sun and `soiRadius` 924,776,246 (both were null); where the Moon is the origin (66 states) `rRoot` differs by at most 1.52e-5 m (3.7e-14 rad in direction) and `vRoot` by 1.9e-12 m/s; orientation, spin, `sunDir`, `sunDistance` equal to the bit. `moon`: `rRoot` by at most 1.53e-5 m (3.5e-14 rad), `vRoot` by 1.9e-12 m/s in 133 states (it is the difference of two positions of 1 AU now); orientation, spin, `sunDir`, `sunDistance`, `orbit`, `soiRadius` equal to the bit. `sun`: `rRoot` and `vRoot` EQUAL TO THE BIT in all 200 states (the Earth keeps the Almanac formula, inverted: minus a vector is exact), so THE STAR'S DIRECTION AND DISTANCE AT THE HOME BODY DO NOT MOVE AT ALL; its own orientation and spin are the Sun's rotation now (they were the identity and zero: the staged `sun.json` states a rotation), and its own `sunDir` is +Z (it was the direction from the root to the star) |
| navball | 170 of 200 | `markers.target` and `antiTarget` (the direction to the targeted Moon in the navball's frame): at most 6.0e-14 per component, the rounding of the Moon's place above. Nothing else |
| readouts, patches | 0 of 200 WITH THE TARGET CHOSEN BY ROLE | the drive of viewReference.ts targets "the first body of the snapshot that is neither the vessel's nor the star" - the Moon among three bodies, CERES among 32 (the tree's order). With that line as it stands 110 states of the read-outs and 22 of the patches differ, all of them the other target (`readouts.target.ref.id: "moon" -> "ceres"`); with the Moon chosen by role (the home body's moon, or the home body for a vessel at the Moon) both blocks are equal to the bit in all 200 states. A fault of the test's drive, not of the session: cured in the drive (section 4) |

So the design held: more bodies; the home body's and the Moon's entries equal but for the rounding of a
difference of heliocentric positions (1.5e-5 m, 3.7e-14 rad); the star's direction not differing at all. What
the brief did not expect and is by the data: the Earth's entry states an orbit and a sphere of influence, and the
Sun's entry rotates.

## 2. What changed, by file (lines before and after, against 16303ec3)

| File | Before | After | What |
|---|---|---|---|
| src/core/defs/home.ts | - | 49 | NEW: `homeBodyId`, `moonsOf`, `homeMoonId`, `starBodyId` |
| src/core/defs/home.test.ts | - | 64 | NEW: its unit test (3), on the live library and on the overlay |
| src/core/fakes/fakeSession.ts | 2141 | 2247 | the fake stands on its home body (section 3) |
| src/core/fakes/fakeSim.ts, fakeSim.test.ts | 36, 305 | 37, 307 | the header's words; the test expects every body of the library, not three names |
| src/map/scene.ts | 2139 | 2161 | `encounterAnchors`: an exit upward is no encounter (`isAbove`); request home-by-role-1 item 1, KEPT by the lead |
| src/map/testing/syntheticSnapshots.ts | 781 | 787 | the fixture stands on the home body, lists the three bodies it has an ephemeris for, states its frame about the home body |
| src/ui/hud/hud.ts | 1460 | 1462 | line 1140: a launch target goes round the body the vessel stands on (ACCEPTED by the lead) |
| labs/ocean/main.ts, labSim.ts | 295, 157 | 297, 157 | the site's body is the home body; the star and the Moon are moved about the site's body |
| labs/render-core/world.ts, labs/atmosphere/world.ts, labs/sky/world.ts | 178, 117, 82 | 182, 121, 86 | `withSunOverride` / `withOverrides`: the star is moved about the HOME body at its distance from it |
| labs/render-core/main.ts, probes.ts | 259, 1269 | 261, 1271 | `pickSite` by the home body and its moon; the ridge's default body is the home body's moon |
| labs/atmosphere/main.ts | 328 | 330 | the site, the render section read and the coverage map's key are the home body's |
| labs/cockpit/main.ts | 525 | 528 | the pinned star keeps its distance from the home body |
| labs/flight-ui/main.ts, backdrop.ts | 893, 268 | 895, 272 | the scene's body and the entry's body; the backdrop draws the home system, not "the first three bodies" |
| labs/map-view/main.ts | 346 | 352 | opens on the home body, leans toward its moon's plane (was "the first body that has an orbit") |
| labs/vehicle/main.ts | 265 | 267 | the ground's body is the site's (its moon for the lunar ground); the ground map's key |
| labs/vfx/labSim.ts, scenes.ts | 399, 662 | 401, 664 | the day's length by the home body; the moon by `homeMoonId` |
| labs/terrain/main.ts | 403 | 405 | the fallback where no vessel is active |
| labs/integration/main.ts | 1098 | 1100 | the fallback body of its places, probes and the map camera (lines 267, 437, 457, 572, 1058); the comment of `&origin=root` |
| src/sim/orbit/conjunction/conjunction.test.ts | 409 | 411 | the test only: the Earth is the body of the launch sites |
| tests/unit/fakes/fakeSession.test.ts, frameAccess.test.ts | 1778, 117 | 1821, 119 | section 3 |
| tests/unit/flight-ui/camera.test.ts, shownAltitudes.test.ts, resources.test.ts | 769, 227, 163 | 770, 228, 164 | by role |
| tests/unit/map-view/breakpointReuse, visualQa, visualQa2, visualQa5, shownAltitudes (.test.ts) | 266, 489, 367, 351, 164 | 267, 490, 368, 352, 165 | by role; "the first body that has an orbit" is the home body's moon |
| tests/unit/render-core/frameMath.test.ts, tests/unit/sky/probeScene.test.ts, tests/unit/atmosphere/model.test.ts | 459, 127, 434 | 460, 128, 435 | by role |
| docs/requests/home-by-role-1.md, docs/handoff/home-by-role.md | - | new | |

LEFT AS THEY ARE, and why: `src/map/scene.ts:884` (`root`: right as the root of the tree, nothing is above it to
meet it from; what it stood for besides is the new rule beside it); `src/render/atmosphere/feature.ts:372` (the
feature's own selection of bodies with air); `src/render/terrain/streamer.ts:226` (copies the id into the
worker's library); `src/core/fakes/menuStores.ts:498` (names `'earth'` with the first body as fallback: a name,
not the root; not this package's kind); `src/ui/hud/hud.ts:601` (skips the parentless body in building the
buttons: right, it has no orbit; what is OFFERED is line 1140); `src/core/access/snapshotAccess.ts:185` (a
craft's lineage, not a body); `labs/ocean/main.ts:122` (a placeholder replaced at boot);
`labs/terrain/labKit.ts:145` (`frame.bodies.slice(0, 4)` mirrors the core's MAX_BODIES: decision 2).

### Public API added

- `src/core/defs/home.ts`: `homeBodyId(defs: DefLibrary): string` (the body of the first launch site in id
  order; the tree's root for a library without a site), `moonsOf(defs: DefLibrary, bodyId: string): string[]`
  (attractor children in id order), `homeMoonId(defs: DefLibrary): string | null`,
  `starBodyId(defs: DefLibrary): string | null` (the body with `emission`).

- `FakeSessionOptions.renderRoot: 'rootBody'` (and `createFakeSim`'s default) is THE FAKE'S HOME BODY. The
  name and the type are unchanged; on a library rooted at the home body it is what it was.
- `SyntheticFixture.rootId` (src/map/testing) is the home body.

## 3. ITEM 2: the fake session (src/core/fakes/fakeSession.ts)

- Its universe stands on `homeId`: the body of its site (`siteId`, else the library's first site), else
  `homeBodyId(defs)`. The scenes at home, the launch window, the `prelaunch` situation and `renderRoot:
  'rootBody'` are by it; the moon's scenes are on its first attractor child.
- `bodyState(id, ut)` is about the home body: the home body at zero; a body under it in the tree as ever (the
  sum of the orbits down from it; the v1 star on the Almanac formula is the formula); every other body is its
  place in the tree less the home body's (`stateInTree`). The planet that carries the Almanac formula
  `inverted` is minus the vector and states a conic. The operations on the home body, its moon and the star are
  the same on both libraries.
- As a session has them, from the library: bodies in the tree's order from its root (`treeOrder`); a stated
  pole for a `fixedRate` body whose pole is not ROOT +Z (`poleQuat`; the home body's numbers are as ever); the
  plane of a moon's orbit by `parentEquator` or by its pole; the `'auto'` sphere of influence (`soiOf`, the body
  system's own arithmetic).
- PROVEN (`out/scratch/home-by-role/fakeBits.ts`: the fake of 16303ec3 beside the fake now; 16 scenes, both
  render roots, bare and with parts, 48 cases of 5 snapshots with controls, a target, steps and two
  replacements of the render root): ON THE THREE-BODY LIBRARY EVERY SNAPSHOT IS THE ONE OF BEFORE TO THE BIT (the
  sign of a zero included in the body list); ON THE OVERLAY nothing outside the body list differs from the
  three-body library, and the home body's, the Moon's and the star's entries are equal to the bit (position,
  velocity, `sunDir`, `sunDistance`; orientation and spin of the two; orbit and SOI of the Moon and the star).
- THE CONFORMANCE (tests/unit/fakes/fakeSession.test.ts against `createSession`): the body list is held BODY BY
  BODY (the same ids in the same order). A body of the home system (the home body, its moons, the star) is held
  by the rows that were there. A body that is not (29 on the overlay, none on three bodies) is held by rows of
  its own, `bodies(away)[]`: about its parent its distance to the eccentricity of its orbit and its plane to
  1 degree (measured: 0.22), the shape of its orbit, `sunDir` to 30 degrees and `sunDistance` to a factor 1.35
  (the fake puts it on the circle of its orbit: no equation of the centre, no secular rates; Pluto is the
  worst); its sphere of influence, pole, turn and spin have no row (the session's to the bit). The test of "no
  tolerance that nothing needs" exempts those rows on a library without such a body.
- tests/unit/fakes and src/core/fakes: 142 of 142 on the live tree AND on the activated layout.

## 4. ITEM 3: the labs and the presentation's own lines; what the lead decided (2026-12-02 20:40)

Section 2 lists the lines. What a reader of another package needs:

- **map-view, map-multiplayer: AN EXIT UPWARD IS NO ENCOUNTER** (`SceneBuilder.encounterAnchors`,
  src/map/scene.ts; decision 1: KEPT). The first patch of a run about a body that is above the previous patch's
  body in the body tree continues that body's earlier run in the same list (its anchor, else the body where it
  is now): no ghost, no anchor of its own. An entry into a child's or a sibling's sphere is anchored as before.
  In a tree of two levels this is the old "not the root". Measured with a real session on the overlay
  (`out/scratch/home-by-role/mapGhosts.ts`): before it, qa-translunar drew `earth@intercept`, `#2`, `#3` at
  1.08e8 to 1.65e8 m from the Earth; after it the ghosts are the three-body library's (three Moon ghosts at
  1.872e8, 7.002e7, 1.863e8 m). OWED (decision 1): a unit test on both libraries.
- **flight-hud-multiplayer: A LAUNCH TARGET GOES ROUND THE BODY THE VESSEL STANDS ON** (hud.ts:1140; decision
  4: ACCEPTED). Targets beyond the home system belong to the transfer planner, not to the launch panel.
- **THE LEAD'S DECISIONS 2, 3 AND 5 ARE NOT BUILT** (section 6 has each in the lead's words, shortened).

## 5. Headless, as it stands

| Command | Live tree | Activated layout (`act2`) |
|---|---|---|
| `npx vitest run tests/unit/fakes src/core/fakes src/core/defs/home.test.ts` | 10 files, 142 of 142 | 142 of 142 |
| `npx vitest run tests/unit/flight-ui tests/unit/map-view tests/unit/render-core tests/unit/sky tests/unit/atmosphere src/sim/orbit/conjunction src/map src/ui tests/unit/fakes` (run at 2228e58d, before the guard, the anchors' test and the controller's cure: 676 tests then) | 52 files, 676 of 676 | 3 RED, NOT CURED, all the render core's planetshine over 32 bodies: tests/unit/render-core/frameMath.test.ts 1 ("hides a shining body behind the others": `angularRadius` of undefined), tests/unit/sky/probeScene.test.ts 2 (THE CORE'S PLANETSHINE LIST FOR THE EARTH IS `moon, venus` ON 32 BODIES: `planetshineAt` goes through every body of the snapshot - decision 2: the shine's sources should be the frame's bodies). The map controller's two were of this package's kind and are cured (fa78590f: 25 of 25 on both) |
| `npx vitest run tests/unit/session/viewReference.test.ts tests/unit/session/snapshotV2.test.ts tools/dev/boundaries.test.ts tests/unit/fakes/deprecated.test.ts` | 4 files, 121 of 121 | 121 of 121 |
| `npx vitest run tests/unit/map-view/encounterAnchors.test.ts` (decision 1) | 4 of 4 | 4 of 4 |
| `npx vitest run tests/unit/fakes/homeByRole.test.ts` (THE GUARD, 5 tests) | 5 of 5 | 5 of 5 |
| `npx tsc --noEmit -p tsconfig.json` and `-p tsconfig.node.json` | clean | - |

THE GUARD against the fake of before the cure on the overlay (`out/scratch/home-by-role/guardMutation.ts`): the
pad's vessel is on `sun` about `sun`, the lunar orbit is about `ceres`, the first four bodies are `ariel,
callisto, ceres, charon`: its body, origin and frame lines refuse each. It drives both libraries whichever is
live (three bodies live: the staged overlay beside it; 32 live: `v1LibrarySource()` beside it), as the view
reference and the anchors test do, so a step of the library's data is judged BEFORE it is made.

THE VIEW REFERENCE (tests/unit/session/viewReference.test.ts, 4 tests): the recording is untouched. Its drive
picks the target by role. On a library rooted at the star the hashes of `bodies` and `navball` are not
compared with the recording; instead both libraries are driven and those two blocks are held BY VALUE, body by
body by id: `rRoot` within 1e-4 m and `vRoot` within 1e-11 m/s (1.53e-5 and 1.9e-12 measured), the star's place
to the bit, orientation, spin, `sunDir`, `sunDistance` of the home body and the Moon and the Moon's orbit and
SOI to the bit, the navball's target markers within 1e-12 (6.0e-14 measured), every other navball member
equal; the home body's orbit and SOI and the star's own orientation are the designed differences. Every other
block is the recording's to the bit on both libraries, and the three-body library is held to the whole
recording whichever library is live.

**THE SESSION'S GATE ON THE LIVE TREE AFTER THIS PACKAGE** (the command of docs/handoff/session-switch.md 2c with
`SOLAR_SYSTEM_FLIGHTS=1`, through `tools/dev/heavy.mjs --class=cpu`, started 20:50 on the tree of 7936773d;
`out/scratch/home-by-role/gate-live.json`): **83 files, 756 of 756, none failed, none skipped** (it was 82
files and 750 of 750: the guard's file with 5 tests and the view reference's by-value test are the six more).

NOT RUN: that gate on the activated layout (it needs the tiles and the flights in the layout: bodies-activation's
whole-gate dry run is the place); `npm run test:mission` (no file of src/sim, src/session or src/sim/view was
changed except one test: the conjunction's); the whole unit suite on either library. A run of the whole unit
suite on the activated layout as it was BEFORE any cure was stopped unfinished after 38 minutes (its slot was
wanted for the gate above); its layout is removed.

## 6. LEFT, EXACTLY, in order

1. (DONE, 3138b5dd: the two session tests. What was red in snapshotV2 on the activated layout was line 76 and
   its like, not 113: `frame.rebase` and `frame.previous` are computed between the two bodies, the body
   snapshots through the tree's root, and the two differ by 1.8e-7 m at 1 AU; the equality is stated with a
   bound, 0 where the home body is the root. Lines 113-114 hold as written on both: `renderRoot: 'rootBody'`
   of a SESSION is the tree's root, the Sun there; the test says so.)
2. **Item 4, the browser specs: EDITED AND TYPECHECKED (791c77b0), NOT ONE RUN IN A BROWSER.**
   tests/browser/integration/exposure.spec.ts; render-core/exposure.spec.ts and lighting.spec.ts;
   sky/impostor.spec.ts and sky/integration.spec.ts: the Earth is the body of the first launch site
   (`Object.values(lab.defs.sites)[0]!.bodyId`: a page has no import of the helper), the Moon the attractor that
   goes round it (impostor took "the body that is neither the root nor the star"). No `rootBodyId` is left
   under tests/browser. OWED: each of the five run on the live tree (part of proof b).
3. **The 3 red of section 5** on the activated layout (they go with decision 2, item 5 below).
4. (DONE, ad530882: decision 1's unit test, tests/unit/map-view/encounterAnchors.test.ts.)
5. **DECISION 2, THE RENDER CORE'S FRAME BODIES** (the lead's word to build it in src/render/core as a small
   PURE function with its unit test, called at renderer.ts:961 and 1102): the frame is given THE FOCUS SYSTEM
   BY ROLE - the body of `snapshot.frame.origin`, its ancestors up to the root (the star among them), and the
   origin body's attractor children; if more than MAX_BODIES qualify, the origin's body and the star are kept
   and the rest taken by apparent angular radius at the camera, largest first (provisional: planet-render owns
   the general design in wave 5). THE ORDER must be library-independent AND today's order on three bodies in
   every scene (origin at the Earth and at the Moon: `earth, moon, sun`, which is tree order from the root and
   id order alike there; ID ORDER is the one that is the same on both libraries, tree order from the Sun is
   not). List every shader or pass that reads "body 0" as special. NOT STARTED. Read first: `frame.bodies` is
   built from ALL snapshot bodies and features index it (`Math.min(MAX_BODIES, frame.bodies.length)` in
   uniforms.ts:191, labPlanet.ts:237, oceanFeature.ts:805; `frame.bodies.findIndex` in the labs), so the
   selection has to be where `frame.bodies` is made, not only at the two lines; `planetshineAt` takes its
   sources from the whole snapshot (Venus lights the Earth on 32 bodies: section 5). FOR THE UNIFORMS TO BE
   TODAY'S TO THE BIT the frame must hold the selected bodies ONLY (origin at the Earth: `earth, moon, sun` in id
   order, a body count of 3 as on three bodies; with all 32 in `frame.bodies` and the selected ones first, the
   count is 4 and a fourth body sits in every loop), and the shine's sources must be taken from the same list;
   what then draws a body that is not in the frame (the sky's impostors) was not read. The three tests still
   red on the activated layout (frameMath "hides a shining body behind the others", probeScene 2) are this.
6. **DECISION 3, THE MAP'S BODY-ORBIT LINES** (a pure function with its unit test in src/map, the lead's word;
   provisional until map-multiplayer): the orbit line of a body is drawn when its PARENT is the body of the
   view's frame (the focus's SOI body), OR, for a body B that is the frame's body or one of its ancestors, B's
   own orbit and its siblings' once the view's extent exceeds B's sphere of influence. Three bodies: today's
   picture exactly (the Moon's orbit). Where: src/map/scene.ts:684 (the loop that gathers `bodyOrbit` lines;
   measured 10 such lines for 1 in a home-system view on the overlay). If it is more than a filter there, tell
   the lead its size first. **ONE THING FOR THE LEAD BEFORE IT IS BUILT (not yet said to the lead in a message
   of its own; it is in this builder's final report):** the rule as worded is NOT today's picture on three
   bodies in a view whose frame is the Moon and whose extent is inside the Moon's sphere: there the Moon's own
   orbit line is drawn today (its parent is the Earth, an attractor with a parent is all the present line asks),
   and the rule draws it only once the view exceeds the Moon's sphere. Either the rule keeps "the orbit of the
   frame's body itself is always drawn" (then three bodies are today's picture in every view and, on 32, a
   home-system view at the Earth would draw the Earth's heliocentric line: the very line the lead wants gone),
   or lunar map views inside the Moon's sphere lose a line on the live tree (pixels move if a reference view
   shows it). The lead's to choose; the map's reference views decide which is visible.
7. **DECISION 5, THE SKY PROBE'S ALBEDO MAPS** (src/render/sky/probe.ts:197 `loadAlbedoMaps`: every body with
   terrain whose tile set the server lists; 27 for 2): measure on the activated layout what is fetched before
   the first frame (files, bytes); if the cure is a filter by the selection of decision 2 with the rest on
   first need, make it (src/render/sky, one place, unit-tested); else a request to planet-render with the
   numbers and the bytes to the lead.
8. (DONE, 5bc0f1ac: item 5, the guard.) OWED TO IT: when decision 2 is built, its line "the first MAX_BODIES
   bodies of the snapshot hold the home body, its moon and the star" becomes "the frame's bodies chosen by
   role hold them, at the indices of the three-body library"; of the labs' worlds only labs/sky/world.ts is
   loaded headless (render-core's, atmosphere's and the ocean's import `@/render/core/lab`: not tried).
9. **THE PROOF, all of it.** (a) headless on both libraries: the session's gate (session-switch 2c) on the
   live tree and bodies-activation's whole-gate dry run. (b) the browser on the live tree: the image gate 33 of
   33 (compare only) and the cheapest spec of each lab touched (ocean, integration, render-core, atmosphere,
   sky, cockpit, flight-ui, map-view, vehicle, vfx, terrain). (c) the browser on the activated layout: the
   ocean's two specs (the ceilings 0.76 / 0.99 / 1.11, the box test at 1.5), then the image gate. EXPECT ON THE
   ACTIVATED LAYOUT until decisions 2 and 3 are built: the frame's body indices shifted (the Earth 2, the Moon
   3), Venus in the Earth's planetshine, the Earth's heliocentric orbit line through every home-system map view.

## 7. How to run a suite on the activated layout (until bodies-activation's whole-gate dry run exists)

Scratch (git-ignored, `out/scratch/home-by-role/`): `establish.ts` (section 1), `fakeBits.ts` and `old/` (section
3), `awayBodies.ts` (the fake's away bodies against the session's), `mapGhosts.ts` (section 4), `layout.mjs`.
A run's failures in two lines: `npx vitest run <paths> --reporter=json --outputFile=../x.json`, then
`node -e "const r=require('../x.json');for(const f of r.testResults){const b=f.assertionResults.filter(a=>a.status==='failed');if(b.length)console.log(f.name,b.length)}"`.
ONE LAYOUT EXISTS AND HOLDS LINKS into node_modules, data/tiles and data/sky: `act2` (built with `--name=act2`,
the tree of fa78590f); remove it with `node out/scratch/home-by-role/layout.mjs --name=act2 --remove`, never
with a recursive delete. (Every "activated layout" figure of this hand-off was taken on it.)

`node out/scratch/home-by-role/layout.mjs` builds or refreshes `out/scratch/home-by-role/activated`: copies of
the WORKING TREE's src, tests, tools, labs, server, deploy and configuration, data/defs with data/staged laid
into it as `tools/bodies/activate.mjs` plans it (68 files, the credits merged), links to node_modules, data/tiles
and data/sky. Then `cd out/scratch/home-by-role/activated && node ../../../../tools/dev/heavy.mjs --class=cpu --
npx vitest run <paths>`. `--remove` unlinks the links first and then deletes the tree (the rule of
tools/bodies/lib/layout.mjs). Refresh it after every edit: it is a copy.
