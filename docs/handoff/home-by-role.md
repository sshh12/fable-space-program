# home-by-role: hand-off, kept as a running state

The presentation, the labs, the fakes and their tests work the same on the three-body library that is live
(the Earth is the root of the body tree) and on the Sun-rooted library of 32 bodies that `bodies-activation`
makes live. One builder, 2026-12-02 (night). A successor reads section 0 first, then
`git log --oneline --grep="home-by-role"`.

THE RULE OF THE CURE: by role, never by name and never by the root. The home body is the body of the scene's
site (`site.bodyId`), or, for code that has no site, `homeBodyId(defs)` of `src/core/defs/home.ts` (the body of
the library's launch sites); the star is the snapshot's `starId` (`starBodyId(defs)` where there is no
snapshot); a moon is an attractor child of the home body (`moonsOf`, `homeMoonId`).

**TO bodies-activation's BUILDER (and its successor): THE PLANETSHINE'S THREE ARE GREEN ON THE ACTIVATED
LAYOUT, AND YOUR GATE MUST STAND ON COMMIT 16eaf735 OR LATER** (it holds this package's three decisions:
0ea4e4e2 the frame's bodies, 05af17c0 the map's orbit lines, 16eaf735 the probe's albedo maps).
`tools/bodies/gate-expected.json` CAN LOSE THIS PACKAGE'S THREE from 0ea4e4e2 on:
tests/unit/render-core/frameMath.test.ts "hides a shining body behind the others ..."; tests/unit/sky/
probeScene.test.ts "low orbit: ..." and "far out (translunar) ...", THE SECOND RENAMED to "far out
(translunar) every body of the focus system is planetshine and the probe holds the sky only". Measured on
this package's own activated layout (`act2`, the working tree at 05af17c0): tests/unit/map-view, src/map,
tests/unit/render-core, tests/unit/sky, tests/unit/fakes 45 files, 535 of 535. What stays on your list is the
terrain guard's group, the lead's.

**A FINDING OF BUILDER 2, FOR EVERY READER (section 8.3): ON THE ACTIVATED LIBRARY THE SKY PROBE FETCHED 55
FILES, 15,052,486 BYTES, AT EVERY START (three bodies: 5 files, 782,566 bytes) AND GAVE ITS FOUR ALBEDO SLOTS
TO `ariel, callisto, ceres, charon`: THE EARTH AND THE MOON HAD NO MAP IN THE PROBE.** Cured at 16eaf735: a
body's map is fetched when the body is first a body of the frame; both libraries fetch the same 5 files at a
start in the home system.

## 0. STATE (the newest line is the truth)

- **2026-12-03, THE FIX ROUND AFTER THE INDEPENDENT REVIEW (section 10): the lead's seven decisions are built
  and committed, each with its test.** Finding 1 (the map's occluders by the view, 12345c27), 3 (the sixteen
  far images are the sixteen brightest, 5e899a31), 4 and 6 (data/staged holds no second copy of the library,
  95eea48b; THREE FILES OF IT ARE NOT THE LIVE FILE AND STAY: request home-by-role-5), 5 (the window's list is
  what is true, 1b83facf), 7 (the reds cured by role and THE WHOLE-REPOSITORY HEADLESS GATE, `npm run gate:all`,
  8b9843f1 and 5a73c91f), 8 and 9 (requests home-by-role-3 to -8, the hand-off's own sentences corrected).
  THE PROOF (10.4): the whole gate 4,446 passed and 6 failed, none of this round (contact-docking's c6404a10
  3, the pads 2, one of session-switch cured since); the mission 38 of 39 at `d534fd6218d2189d`, 596,915
  steps; the data step's gate the golden flight and the same three red; THE IMAGE GATE 33 OF 33, the 29 exact
  at 0 pixels. **ONE THING IS NOT COMMITTED: the cure of request app-integration-20 (the sky's 617 ms frame:
  the flare's normalisation made whole in one frame), which the lead added in the middle of the round and
  whose commit this builder's permission system refused: 10.5 says where it stands and what is left.**

- **2026-12-02 23:25 local, BUILDER 2'S STOP: THE THREE DECISIONS ARE BUILT AND THE PROOF IS WHOLE (sections 8
  and 9). THE PRESENTATION IS THE SAME ON BOTH LIBRARIES TO THE PIXEL: the image gate is 33 of 33 with the 29
  exact checkpoints at 0 pixels ON THE LIVE TREE (d8ed48db) AND ON THE ACTIVATED PAGES (bddd1e4a = 58d9a4ac +
  the activation).** Headless: the session's gate on the live tree 83 files, 756 of 756; the activation's whole
  gate on a copy of 3b3b52fd 172 files, 1,649 passed, 2 failed, both the terrain guard's (the lead's). The
  live tree's browser: the five specs 32 of 32, the labs 33 of 33 and 6 of 6. The activated layout's ocean:
  medians 0.748 / 0.967 / 1.059 ms under 0.76 / 0.99 / 1.11, the box test 1.443 under 1.5. Everything is
  committed; nothing is queued; no scratch layout with links is left (`act2` is removed). MAY THE ACTIVATION
  RETURN: YES for the presentation, on a HEAD that holds 16eaf735, once bodies-activation's own gate is green
  (the terrain guard's recording) and on the lead's word.

- **2026-12-02 21:30 local, BUILDER 2: THE THREE DECISIONS ARE BUILT AND COMMITTED, each with its unit test
  on both libraries: decision 2, the frame's bodies (0ea4e4e2); decision 3, the map's body-orbit lines
  (05af17c0); decision 5, the sky probe's albedo maps (16eaf735). Section 8 has each.** Headless on the
  activated layout (`act2`, the working tree of 05af17c0): the presentation suites green, the three red tests
  among them. THE PROOF (section 9) IS UNDER WAY: QUEUED, the image gate on the live tree (it waits for the one
  GPU slot; it serves the HEAD of its start, 16eaf735 or later) and, on a CPU slot, the session's gate on the
  live tree. No other batch is queued.
- 2026-12-02 21:20 local, builder 2: decision 2 built and committed (0ea4e4e2); the first browser batch queued.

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
keeps the origin at the library's root, which is the Sun there. CORRECTED 2026-12-03 (review 1 of
bodies-activation, 9a): two things that ship DO ask for it, `deploy/bench/derating.ts:68` (the derating
benchmark in the server's image) and `tools/audio/entryProfile.ts:56`; neither reads a root position, so both
are right by luck (request home-by-role-7). One test does too, section 4.)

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

(BUILDER 2, 21:30: items 3, 5, 6 and 7 below are DONE - 0ea4e4e2, 05af17c0, 16eaf735, section 8; item 8's
owed line is in; items 2 and 9 are the proof, section 9. The text below is builder 1's, kept as written.)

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

## 8. BUILDER 2 (2026-12-02, from 21:00 local): the lead's decisions 2, 3 and 5 as built

### 8.1 Decision 2, THE FRAME'S BODIES BY ROLE (0ea4e4e2; src/render/core/frame/bodies.ts)

- **THE RULE.** `focusSystem(snapshot, defs)`: the body of `snapshot.frame.origin`, its ancestors up to the
  root, the star (`snapshot.starId`: an ancestor where the tree hangs from it; stated by the snapshot where it
  does not, as on three bodies), the origin body's attractor children. `frameBodyIds(snapshot, defs, cameraRoot,
  max = MAX_BODIES)`: those bodies that the snapshot has, IN THE ORDER OF THEIR IDS. PROVISIONAL (the code's
  header says so: planet-render owns the design in wave 5): where more than MAX_BODIES qualify the origin's
  body and the star stay and the rest go by apparent angular radius at the camera, largest first.
- **WHERE.** renderer.ts makes `frame.bodies` from it (the chosen bodies ONLY, a pose each), writes the Hapke
  rows for it (`lighting.setBodies`: at the first frame as before, and again whenever the frame's bodies are
  others), and takes the shine's receivers from it (`frameShine` of frame/math.ts, the renderer's old lines as
  a pure function). `FrameContext.bodyPose(id)` SERVES EVERY BODY OF THE SNAPSHOT, as before.
- **THE SHINE AND THE ECLIPSES.** `planetshineAt`, `shineVisibleFraction` and `sunVisibilityAt` (frame/math.ts)
  take their sources and occluders from the focus system (the snapshot's order kept): the WGSL twins walk the
  frame's bodies, and a planet of another system that crosses the star's direction is no eclipse and no light.
  They take the WHOLE focus system, not the frame's four: where more than four qualify a source may have no
  frame index (-1: lit without the occlusion test, as the uniform always allowed). The sky probe's weights
  (`planetshineWeights`) call `planetshineAt` and so agree with the core on every library; nothing of
  src/render/sky/probeScene.ts was changed. `nearestBody`, `atmosphereTransmittanceAlong` and the meter's
  `aboveEveryAtmosphere` and `depthInAir` still walk every body of the snapshot: what is nearest and what air
  a ray crosses are local questions with the same answer on both libraries.
- **EVERY READER OF `frame.bodies`, READ** (none but the sky's far images needed a change):
  - the core: frame/uniforms.ts 191-201 (the body block, the count, the star's index, the atmosphere layer =
    place among the frame's bodies with air) and 228 (a shining body's frame index); renderer.ts
    `litObjectInView` (the meter; a body outside the frame is under its 4 px line) and the shadow plan
    (shadows/shadowSystem.ts:109: the casters); lab/labPlanet.ts 237 and 314; the WGSL of chunksFrame
    (`bodyFlags`, `nearestBody`, `rootToFixed`), chunksLighting (`sunVisibility`, `shineVisibility`: loops to
    `frame.counts.x`) and lighting/deferred.ts;
  - features that find a body's frame index BY ID and already refuse one that is absent or >= MAX_BODIES:
    terrain/feature.ts:1026 (and cover.ts, rocks.ts through the stored index), cockpit/feature.ts:640,
    vehicle/siteFeature.ts:250; atmosphere/feature.ts 157, 359, 363 (`atmosphereLayers(frame.bodies, ...)`)
    and clouds.ts:800; ocean/oceanFeature.ts:805 (the ocean body: the nearest non-star frame body);
    sky/feature.ts 310 (scintillation) and 545 (the flare's air: the first frame body with an atmosphere),
    sky/probeScene.ts:98 (the probe's bodies); vfx and ocean/vessels.ts through `bodyPose(id)`;
  - labs and specs: labs/sky/main.ts (by `world.bodyId`), labs/terrain/labKit.ts:145 (`slice(0, 4)`),
    labs/render-core/probes.ts:990, labs/ocean/labSky.ts:446 (the first frame body with air), labs/atmosphere,
    labs/vfx, labs/cockpit/sky.ts; tests/browser integration/exposure.spec.ts:267, atmosphere/
    smallshell.spec.ts:52, render-core/stability.spec.ts:58.
- **"BODY 0" AS SPECIAL: ONE PLACE.** chunksLighting.ts 223, 244, 250 read `frame.bodies[max(s.bodyIndex, 0)]`
  (the Hapke parameters, the sea's wind and absorption): a surface that belongs to no body (index -1) shaded
  with the regolith or the water BRDF takes body 0's. In a home-system frame body 0 is the home body on both
  libraries, by the order of the ids. Nothing else: `bodyIndex: 0` in terrain/feature.ts:475, cover.ts:890 and
  rocks.ts:435 is a start value written over every frame; atmosphere/feature.ts:372 `selection.bodies[0]` is
  the feature's own selection; the star's index is `counts.w`, never 0 by assumption.
- **WHAT DRAWS A BODY THAT IS NOT IN THE FRAME: THE SKY'S FAR IMAGES, and nothing else.** sky/feature.ts
  `prepareImpostors` walked `frame.bodies`; it walks `frame.snapshot.bodies` now and takes each pose from
  `frame.bodyPose(id)` (on three bodies the same bodies in the same order). Terrain, air, sea, clouds and the
  lab planet draw frame bodies only, as they did for a body beyond the first four. THE LINES, outside this
  builder's listed paths and COVERED BY THE LEAD'S WORD ON DECISION A (2026-12-02): src/render/sky/feature.ts
  376-383, where `for (const pose of frame.bodies)` with `const snap = s.bodies.find((b) => b.id === pose.id)`
  became `for (const snap of s.bodies)` with `const pose = frame.bodyPose(snap.id)` (and a comment).
- **PROVEN.** (1) THREE BODIES, TO THE BIT: `out/scratch/home-by-role/frameBits.ts` recorded, on the tree of
  c8296a4e with the renderer's old lines, the whole frame uniform block (760 floats), the frame's ids, the
  Hapke ids and the shadow plan's bodies of 114 frames (the fake's 16 scenes under both render roots and with
  parts, six session scenarios from the pad to entry, three cameras each: chase, 3.2 radii, 80 radii); after
  the change the same frames through `frameBodyIds` and `frameShine`: 0 OF 114 DIFFER. (2)
  tests/unit/render-core/frameBodies.test.ts, 7 tests on both libraries: the focus system at the home body, at
  its moon, at the star and at a giant; a home-system frame is `earth, moon, sun` at 0, 1, 2 on both (it was
  `sun, ceres, earth, moon` on 32); on three bodies the frame is every body in the snapshot's order; THE
  UNIFORMS OF EVERY SCENE OF THE FAKE ARE THE SAME ON BOTH LIBRARIES (count 3, the star's index, the home
  body's and the moon's blocks, the shine block and the sun's visibility to the bit; the star's place); the
  rule beyond MAX_BODIES; a body outside the system lights and eclipses nothing, the moon still does. (3) THE
  THREE RED TESTS ARE GREEN on the activated layout; two of them were of builder 1's kind and are by role now
  (frameMath took "the first body that is neither the Earth nor the star" for the Moon: Ceres; probeScene
  expected every snapshot body to be a light).
- **WHAT THE FRAME HOLDS ON 32 BODIES** (`out/scratch/home-by-role/frameChoice.ts`): origin earth or moon:
  `earth moon sun`; mars: `deimos mars phobos sun`; jupiter: 6 qualify, saturn 9, uranus 7, the sun 11 (the
  star and ten bodies round it): four are taken by the provisional rule.
- **KNOWN LIMITS, all of the provisional design** (request home-by-role-2): with the ORIGIN AT THE STAR (a
  vessel in heliocentric space; `renderRoot: 'rootBody'` of a session on 32 bodies) no moon is a frame body,
  whatever the camera is near; a body outside the frame that is larger on screen than the far image's
  hand-over size is drawn by nothing; where more than four qualify the choice follows the camera without
  hysteresis and the indices move when it changes; the sky takes at most 16 far images in the snapshot's
  order (31 candidates on 32 bodies); docs/RENDER_API.md lines 126 and 183 still state "the first 4 bodies of
  the snapshot" and "`FrameContext.bodies` lists every snapshot body" (the lead's document).

### 8.2 Decision 3, THE MAP'S BODY-ORBIT LINES (05af17c0; src/map/bodyOrbits.ts)

- THE RULE, as the lead re-worded it: S the star, F the body of the snapshot's frame; a body's SYSTEM HEAD is
  the ancestor-or-self whose parent is S, the root of its tree where the star is not above it and for S
  itself. (1) A body whose parent is not S: its line exactly when its head is F's head, at every zoom. (2) A
  body whose parent is S: only when F is S or THE VIEW'S EXTENT exceeds the sphere of influence of F's head.
  (3) No line for a non-attractor, a body without parent or orbit (the caller's test, as before).
- THE VIEW'S EXTENT (`viewExtentAt`): half the height of the picture at the distance of F's head from the eye,
  `|eye - head| * tan(fovY / 2)`: the planets' lines come in when the head's sphere no longer fills the
  picture's height. A head without a sphere (the root of a tree) is never left.
- IT IS A FILTER WHERE THE LINES ARE GATHERED (scene.ts: one view per build, one test per body; 5 lines).
- PROVEN (tests/unit/map-view/bodyOrbits.test.ts, 5 on both libraries, sessions at the pad, translunar and in
  lunar orbit): on three bodies the rule draws the Moon's line and nothing else in frames about the Earth and
  about the Moon, cameras over either, extents 1e5 to 1e13 m, and the scene holds that line; on 32 bodies a
  home-system scene holds the Moon's line ALONE (ten before), the planets' ten lines come in at 1.001 of the
  Earth's sphere (9.25e8 m) and not at 0.999; a frame at the star draws the planets and no moon; a frame at
  Saturn (or at one of its moons) draws its moons inside its sphere and the planets as well beyond it.
- NOT LOOKED AT IN A PICTURE on 32 bodies: the lines come in at once, without a fade, as the player zooms.

### 8.3 Decision 5, THE SKY PROBE'S ALBEDO MAPS (16eaf735; src/render/sky/probe.ts)

- MEASURED (`out/scratch/home-by-role/albedoBytes.ts`: the files `loadAlbedoMaps` asks for, from the tile sets
  on disk; file bytes, not transfer bytes): THE THREE-BODY LIBRARY 5 files, 782,566 B (tiles/index.json 251;
  earth manifest 22,126 and albedoLowRes.png 374,477; moon 3,427 and 382,285). THE ACTIVATED LIBRARY 55 FILES,
  15,052,486 B (14.36 MiB): 27 maps, 25 of them the new bodies' (50 files, 14,269,920 B more), each also a GPU
  texture with its mips and a canvas read-back. AND A FAULT BESIDES THE BYTES: the probe has four slots and
  gave them to the first four bodies of the library, `ariel, callisto, ceres, charon`: THE EARTH AND THE MOON
  HAD NO MAP IN THE PROBE on 32 bodies.
- THE CURE, one place: `loadAlbedoMaps(defs)` fetches the list of baked tile sets (as before, at the start) and
  nothing else; `prepare(frame)` asks for the map of each FRAME BODY with terrain that was not asked for yet
  (`albedoMapsWanted`), one fetch after the other. A new map takes a free slot, else the slot of the body
  longest out of the frame, whose texture goes and is fetched again on its next need (`albedoSlotFor`); never
  a frame body's slot.
- ON THREE BODIES THE SAME FIVE FILES IN THE SAME ORDER (the Earth's two, then the Moon's two); they start at
  the first frame, not at the feature's start (the probe is not idle before its first cycle either way). ON 32
  BODIES A START IN THE HOME SYSTEM FETCHES THOSE FIVE FILES AND NOTHING OF THE 25 NEW TERRAIN BODIES.
- A CONSEQUENCE, for sky-lighting: the far image of a body outside the frame has no albedo grid (its face's
  mean albedo) until its system is the frame's: it is drawn with the body's mean colour (request home-by-role-2).
- PROVEN headless (tests/unit/sky/probeAlbedo.test.ts, 4 on both libraries); in the browser by section 9.

### 8.4 What changed, by file (lines before and after, against c8296a4e)

| File | Before | After | What |
|---|---|---|---|
| src/render/core/frame/bodies.ts | - | 64 | NEW: `focusSystem`, `frameBodyIds` |
| src/render/core/frame/math.ts | 352 | 388 | the three CPU twins by the focus system; `frameShine` |
| src/render/core/renderer.ts | 1677 | 1675 | `frame.bodies` by role; the Hapke rows follow; the shine through `frameShine` |
| src/render/core/index.ts | 54 | 56 | exports `focusSystem`, `frameBodyIds`, `frameShine` |
| src/render/core/lighting/deferred.ts, shaders/chunksFrame.ts | 463, 382 | 463, 382 | comments only (the WGSL comment of BodyUniform among them) |
| src/render/sky/feature.ts | 795 | 797 | the far images walk the snapshot |
| src/render/sky/probe.ts | 415 | 510 | the albedo maps on first need |
| src/map/bodyOrbits.ts | - | 69 | NEW: the rule |
| src/map/scene.ts | 2161 | 2166 | the filter |
| tests/unit/render-core/frameBodies.test.ts, tests/unit/map-view/bodyOrbits.test.ts, tests/unit/sky/probeAlbedo.test.ts | - | 285, 186, 118 | NEW |
| tests/unit/render-core/frameMath.test.ts, tests/unit/sky/probeScene.test.ts, tests/unit/fakes/homeByRole.test.ts | 460, 128, 138 | 461, 132, 137 | by role; the guard's line |

### Public API added by builder 2

- `@/render/core`: `focusSystem(snapshot: SimSnapshot, defs: DefLibrary): ReadonlySet<string>`;
  `frameBodyIds(snapshot: SimSnapshot, defs: DefLibrary, cameraRoot: Vec3, max?: number): string[]`;
  `frameShine(frameIds: readonly string[], snapshot: SimSnapshot, defs: DefLibrary, cameraRoot: Vec3): ShineLight[][]`.
  `FrameContext.bodies` IS THE FRAME'S BODIES (at most MAX_BODIES, by role, in id order), no longer every
  body of the snapshot; a feature that wants every body walks `frame.snapshot.bodies` and asks `bodyPose(id)`.
- `src/map/bodyOrbits.ts`: `systemHead(defs, bodyId, starId): string`; `viewExtentAt(camera, pointRoot): number`;
  `orbitLineView(snapshot, defs, camera): OrbitLineView`; `bodyOrbitLineDrawn(defs, bodyId, view): boolean`.
- `src/render/sky/probe.ts`: `PROBE_ALBEDO_SLOTS`; `albedoMapsWanted(frameIds, defs, asked): string[]`;
  `albedoSlotFor(slots, frameIds, lastInFrame): number`.

## 9. THE PROOF (builder 2; each line with its commit; logs under `out/scratch/home-by-role/runs/`, git-ignored)

Browser batches are run by `out/scratch/home-by-role/batch.mjs <name>` (one hold of the GPU slot, the runs one
after the other; on the activated layout through bodies-activation's object and its playwright configuration).

### (a) Headless on both libraries

| Line | On | Result |
|---|---|---|
| The session's gate (session-switch 2c, `SOLAR_SYSTEM_FLIGHTS=1`) on THE LIVE TREE | the working tree at 1aca0055 (A, B, C in) | **83 files, 756 of 756**, none failed, none skipped: as after builder 1 |
| The presentation's suites on the live tree (render-core, sky, atmosphere, fakes, src/render, map-view, src/map, the boundaries) | the working trees of A, B and C | green at each of the three commits (541; 223; 383 tests in the three runs) |
| `node tools/bodies/activate.mjs --gate`: THE WHOLE HEADLESS GATE ON THE ACTIVATED COPY | a scratch copy of 3b3b52fd | the activation in the copy PASSED (68 files; root sun, 32 bodies; THE GOLDEN FLIGHT `d534fd6218d2189d`, 596,915 steps, 17 milestones); the suites **172 files, 1,649 passed, 2 FAILED, 0 skipped** (624 s). THE TWO ARE THE TERRAIN GUARD'S, the lead's (the 25 new tile sets are not recorded: "heights at the stored directions ..." and "every tile directory matches its recorded summary ..."); the gate ends FAILED on them because its list does not name them without `--record-guard` (bodies-activation's successor switches that step). NOTHING OF THIS PACKAGE IS RED: the planetshine's three pass, and so do the three new test files |

### (b) The browser on the live tree

| Batch | Pages | Result |
|---|---|---|
| THE IMAGE GATE, compare only (`baseline-look.spec.ts`, `baselines.record.spec.ts`; 17.8 min) | commit d8ed48db (holds A, B and C; the header: nothing uncommitted that pages load) | **33 OF 33 ON THE FIRST LOAD. THE 29 EXACT CHECKPOINTS AT 0 PIXELS, each.** The four with a tolerance, inside it: `lunar-touchdown` mean 0.0013 (0.02), 99.9th percentile 1 (3), max 10, 0.222 % of pixels; `sweep-lunar-orbit` max 0, 0.000 %; `sweep-app-pad` mean 0.0001, max 18, 0.001 %; `sweep-map-translunar` max 1, 0.000 %. Chrome 158.0.8127.107; ENVIRONMENT CHANGED is printed for the seven checkpoints the manifest still records under Chrome 157 and for no other (the lead: known, go on) |
| THE FIVE SPECS BUILDER 1 EDITED BY ROLE AND NEVER RAN (`batch.mjs live-five`, 11.1 min): integration/exposure.spec.ts (7), render-core/exposure.spec.ts (6) and lighting.spec.ts (10), sky/impostor.spec.ts (4) and integration.spec.ts (5) | commit 8056f39b (holds A, B and C) | **32 OF 32 PASSED** on the first run. LOOKED AT: integration/exposure-lunar-surface-default-sun.png (the lander on the daylit Moon with its shadow, the ground of the tile set), sky/crescent-moon-approach-sheet.png (the far image from a point to the resolved crescent, no step), render-core/lighting-planetshine-moon-up-leo.png (the hull lit by the Moon over the night limb) |
| THE CHEAPEST SPEC OF EACH LAB TOUCHED (`batch.mjs live-labs`, 5.2 min): sky/probe.spec.ts (3: the probe with the albedo maps on first need), ocean/stability.spec.ts (2), atmosphere/eclipse.spec.ts (1) and native.spec.ts (1), cockpit/views.spec.ts (14), map-view/synthetic.spec.ts (3), vehicle/staging.spec.ts (2), vfx/lunar.spec.ts (1) and liftoff.spec.ts (5), terrain/smoke.spec.ts (1); flight-ui/screens.spec.ts, the scenes pad, lunarSurface and reentry at both sizes (6). The integration and the render-core labs are the five specs above and the image gate | commits 20614b55 and 6435ea21 (both hold A, B and C) | **33 OF 33 AND 6 OF 6 PASSED** on the first run. LOOKED AT: map-view/synthetic-chain.png (the Moon's orbit line about the Earth, its sphere, the encounter's markers: the picture of before), cockpit/lab/moon-horizon.png (the cabin, the lunar horizon in the window) |

### (c) The browser on the activated layout (bodies-activation's object: HEAD + the activation, on no branch)

| Batch | Pages | Result |
|---|---|---|
| THE OCEAN (`batch.mjs act-ocean`, 8.3 min): tests/browser/ocean/integrated.spec.ts (functional) and ocean.perf.spec.ts (perf) | object 3c945f68 = a30ea20b + the activation (the header: the Sun-rooted library of 32 bodies, 68 paths under data/defs) | **THE OCEAN LAB STARTS AND DRAWS; 1 OF 1 AND 2 OF 2 PASSED.** THE NEAR PASS'S MEDIANS AGAINST THE WAIVER'S CEILINGS: splashdown 0.748 ms (0.76; p99 1.223), coast at 60 m 0.967 ms (0.99; p99 1.311), the ocean at the coast 1.059 ms (1.11; p99 1.443): all three under. LEO: the ocean 0.000 ms against its 0.1. THE FAR VIEW'S BOX TEST: the largest step between neighbouring columns 1.443 x against the bound 1.5 (the water in front of the capsule 0.61 x of the water beside it). The GPU slot was this batch's alone; what ran on the CPU slots beside it was not recorded (PACKAGE_RULES 16: provisional). LOOKED AT: ocean/perf-coast-1440p.png (the lab's coast: sand, surf, the shallows, the deep sea to the horizon under a clear sky), ocean/integrated-capsule-from-afar.png (the capsule under two chutes over the overcast sea, no box round it) |
| THE IMAGE GATE ON THE ACTIVATED PAGES, compare only (`batch.mjs act-images`, 15.0 min; the lead's gates took the control commit: nothing REFUSED) | object bddd1e4a = 58d9a4ac + the activation | **33 OF 33 ON THE FIRST LOAD. THE 29 EXACT CHECKPOINTS AT 0 PIXELS, each: NOT ONE PIXEL MOVES BETWEEN THE TWO LIBRARIES.** The four with a tolerance, inside it: `lunar-touchdown` mean 0.0010, 99.9th percentile 1, max 6, 0.180 % of pixels (the live tree's load: 0.0013, 1, 10, 0.222 %: its known load-to-load spread, request lead-8); `sweep-lunar-orbit` max 0; `sweep-app-pad` mean 0.0001, max 18, 0.001 % (as on the live tree); `sweep-map-translunar` max 0, 0.000 % (the map of a home-system view with 32 bodies: the Moon's orbit line and no planet's). ENVIRONMENT CHANGED for the same seven recordings of Chrome 157 and no other. Nothing was recorded |

### What this proof does not hold (said plainly)

- ON THE ACTIVATED LAYOUT only the ocean's two specs and the image gate were flown (the brief's list). The five
  specs of (b) and the labs' specs were NOT flown there; `tests/browser/integration --project=functional` and
  the budget table on the activated pages are lines of bodies-activation's own list (its hand-off, section 9).
- OF THE PICTURES the specs saved (some sixty) SEVEN WERE LOOKED AT, each named in the tables above; the image
  gate's 33 are compared by the gate, to the pixel.
- The map with planets' lines (a view zoomed out of the Earth's sphere on 32 bodies) and a frame outside the
  home system (Mars, a giant) were NOT looked at in a browser; the unit tests hold the rules. (CORRECTED
  2026-12-03: this line said "no scene of today goes there". Three scenarios of data/defs do, by `?scenario=`:
  `fleet-albatross-departure`, `transfer-leo-200`, `transfer-albatross-leo-200`; the review looked, section 10.)
- `npm run test:mission` was not run by this builder (nothing of src/sim or src/session was changed); the
  activation's gate flew the golden flight on its copy (`d534fd6218d2189d`, 596,915 steps).
- The ocean's medians were taken with the GPU slot held alone and the CPU slots not recorded.

### LEFT, EXACTLY (after builder 2)

1. Nothing of the lead's five decisions and nothing of the proof's list (a) to (c).
2. Request home-by-role-2, items 2 to 5 (planet-render: a frame about the star holds no moon; the choice
   beyond four bodies has no memory; sky-lighting: 16 far images in the snapshot's order; a far image outside
   the frame has no albedo grid): lead notes for those packages, none blocks the activation.
3. For bodies-activation: its list of expected failures loses this package's three; the terrain guard's two
   (the lead's recorder, `--record-guard`) are what stands between its gate and green.

## 10. THE FIX ROUND AFTER THE INDEPENDENT REVIEW (2026-12-03; one builder; docs/qa/v2/bodies-activation.review-1.md)

The review's verdict: WAVE 5 MAY BUILD ON THE LIVE 32, WITH CONDITIONS; no blocker; nothing moves the original
mission or its pictures. The lead's seven decisions, as built. `git log --oneline --grep="review fix round"`.

### 10.1 Each finding: cured (the commit, the test), or a request to its owner

| Finding | What was done | Commit | Held by |
|---|---|---|---|
| 1 MAJOR, the map's occluders | `scene.occluders` is ordered by what can hide a line of the view: THE VIEW'S SYSTEM (the frame's body, its ancestors, the star, its attractor children: `viewSystem` of src/map/bodyOrbits.ts), then the ghosts, then every other body, in each the one that looks largest first (`orderOccluders` of src/map/occlusion.ts). The line shader still takes the first 16; the CPU twin still walks all. On three bodies the same set | 12345c27 | tests/unit/map-view/occluders.test.ts (5): the shader's list against the twin for a real session in a low orbit about the home body, the last planet of the snapshot (Venus), the body with the most moons (Saturn) and the first moon past the count (Charon), each with more than 100 of 360 points hidden and 0 by the snapshot's order where the body stood past the count; at EVERY body of both libraries; behind a ghost |
| 3 MAJOR, the sky's far images | THE 16 FAR IMAGES ARE THE 16 BRIGHTEST AT THE CAMERA (the illuminance each image is drawn with, the eclipse in it; equal ones by id): `brightestFarImages`, `MAX_FAR_IMAGES` of src/render/sky/photometry.ts, called from `prepareImpostors` of feature.ts (the lead's word for that one place). The chosen keep the snapshot's order, so a frame with no more candidates than images is as before to the bit | 5e899a31, 224dcef6 | tests/unit/sky/farImages.test.ts (2): a year from the home pad every 20 minutes, the camera at each body the eye could see in turn: Venus 12,876 samples above the horizon, left out by the snapshot's order in 6,281 (49 %), by the brightest in 0; Mercury, Mars, Jupiter, Saturn, the Moon, Uranus (left out 1,988 of 14,360 before) and the Galilean moons never. tests/browser/sky/farImages.spec.ts: the look (10.4) |
| 4 MAJOR and 6 MINOR, data/staged | THE SECOND COPY OF THE LIBRARY IS REMOVED: the 68 files of data/staged/bodies, terrain and render, each the live file of data/defs to the byte (compared on disk and by blob id). Every reader reads data/defs by itself: `loadLibraryOver()` with no root and the fleet's `stagedLibrary()` ARE the live library (the 32 test files that call them were not edited), the four away-body suites of terrain-core, tools/bodies' bounds and surface tools, the generator and its validator (the generator's output IS data/defs/bodies and data/defs/terrain: `generate.mjs --check` holds the live files), tests/unit/bodies, planet-bake. activate.mjs keeps what a later data step needs and says what in its header (the dry run on the working tree's data/defs, the gate, a staged step where the lead wants one gated before it is live, the window) and REFUSES in the repository when data/staged or data/defs holds anything uncommitted (finding 6). **NOT REMOVED, AS THE LEAD'S CONDITION SAYS (not the live file to the byte): data/staged/credits.json and data/staged/sites/{ka-lae,madrakah}.pads.json: request home-by-role-5** | 95eea48b | tests/unit/solar-system/libraryState.test.ts (7): the one library, and that the three loaders the suites call are the live one field for field |
| 5 MAJOR, the window | The allowed trees are what is TRUE: `docs/`, `labs/net/`, `tests/net/`, `tests/unit/server/`, `tests/unit/client/`. `server/`, `src/net/`, `src/client/`, `deploy/`, `tests/unit/net/` leave (31 files of src/net, deploy and tests/unit/net are imported by the gate's test files; the boundary test, a suite of the gate, walks src/ and server/). The import closure is derived from the files (`gateImportClosure` over `GATE_SUITES`, which gate.mjs takes its list from) and the activation refuses a commit that touches a file of it whatever its tree. ON 2026-12-03 THE REPOSITORY'S OWN WINDOW HELD TWO COMMITS, BOTH docs/ ONLY (70623c43, cd11dfca): no commit of the repository was wrongly accepted; the one the false sentence accepted was the review's made-up commit to `deploy/local/bucketStandIn.ts` in a scratch repository, refused now. Every gate flown on the live tree since (the 2,389 passed among them) is of a later commit that holds everything before it | 1b83facf | tools/bodies/lib/gateWindow.test.ts (12): no file of the closure in an allowed tree; no allowed tree under a walked one; the review's case refused |
| 7 MAJOR, the suites of no gate | (a) `src/core/defs/loader.test.ts:54` by role (the root is the star; red since a08688f8) and its count of wall timers (twelve since protocol 5); `tests/browser/map-view/map-view.spec.ts:257` and the eight other lines that found the Moon by its place (the map lab states `window.__mapLab.home` by role; real-planet.spec.ts and sky.perf.spec.ts take the home body's first attractor child from the page's definitions); terrain-render's selection.test.ts has its own limit of 180 s. The pads' two reds: request home-by-role-5. headSnapshot.test.ts needs the repository: on the gate's list of exclusions. (b) THE WHOLE-REPOSITORY HEADLESS GATE, `npm run gate:all` (tools/dev/gate-all.mjs): 10.3 | 95eea48b, ee3b1c98, 8b9843f1 | the gate itself |
| 8 MINOR, the zoomed-out map under the star's glare | request home-by-role-4 (the map; the display) | d134129d | - |
| 9a `renderRoot: 'rootBody'` means two things; 9c four defaults of the universe name the root | request home-by-role-6 | d134129d | - |
| 9b names in engine code | request home-by-role-3 (src/shell, src/app, menuStores) and home-by-role-7 (src/net/codec/census.ts, three labs) | d134129d | - |
| 9d "body 0" is the home body by the alphabet | for planet-render, 10.2 | - | - |
| 9e the client's "deep space" | request home-by-role-7 | d134129d | - |
| 9f lazyResidency's deterministic lines; 9g `--tiles-additions` rewrites the guard's tiles file | request home-by-role-5 (the lead's) | d134129d | - |
| 9h sentences that were not so | CURED: "no scene of today goes there" and "Nothing that ships asks for it" (this file, sections 1 and 9), the window's sentence (finding 5), the gate's last line on a tree with nothing staged | d134129d, 1b83facf | - |
| 9i the mission's map names the planets and costs more | request home-by-role-4 | d134129d | - |

### 10.2 FOR planet-render (finding 2, MAJOR, NOT CURED HERE: the frame's choice beyond the home system is its design)

- **ONE STEP OUTSIDE THE HOME SPHERE THE MOON IS DRAWN BY NOTHING.** `focusSystem` (src/render/core/frame/
  bodies.ts) takes the origin body's attractor CHILDREN. With the origin at the star the frame is the star and
  three of the ten bodies round it; the Moon is a far image only, and a far image's weight goes to 0 at a lit
  width of 7 display pixels or a diameter of 32 (src/render/sky/photometry.ts).
- THE REVIEWER'S NUMBERS (the pure functions on the live library; fov 55 deg): the frame at 1.001 sphere radii
  is `[earth jupiter saturn sun]`. On the Moon's side the Moon is 520,199 km away, 0.383 deg: 4.6 px at 720p
  (weight 0.89 at full phase), **6.9 px at 1080p (weight 0.00)**, 9.2 px at 1440p, 13.9 px at 2160p. A FULL
  MOON OUTSIDE THE FRAME IS DRAWN BY NOTHING nearer than 514,931 km at 1080p, 686,574 km at 1440p, 1,029,862 km
  at 2160p, and dimmed nearer than 901,129 / 1,201,505 / 1,802,258 km. A real session flown across the sphere:
  at the step of the crossing the frame's bodies change `[earth moon sun] -> [earth jupiter saturn sun]`.
- THE REVIEWER'S PICTURE (`out/scratch/review-activation/shots/moon-fov*-phase*-{inside,outside}.png` and
  their `.crop.png`, git-ignored; the integration lab on a real session at `qa-translunar`, 1920 by 1080, EV
  14.5, one camera 523,000 km from the Moon, the craft 0.999 and then 1.001 sphere radii from the Earth; the
  48 by 48 pixels in the middle):

  | fov, phase | Craft | Frame | Moon on screen | The middle of the picture |
  |---|---|---|---|---|
  | 55 deg, 15 deg | inside | `[earth moon sun]` | 6.9 px | sum 6,426, brightest 176, 52 pixels lit |
  | 55 deg, 15 deg | OUTSIDE | `[earth jupiter saturn sun]` | 6.9 px | **sum 468, brightest 8, 0 pixels lit** |
  | 25 deg, 15 deg | inside | as above | 16.2 px | sum 31,608, brightest 183, 240 lit (the maria seen) |
  | 25 deg, 15 deg | OUTSIDE | as above | 16.1 px | **sum 222, brightest 1, 0 lit** |

- IT CANNOT BE REACHED IN THE EARTH-MOON MISSION. It is reached by any craft with 3.2 km/s in low orbit (the
  flight is at the star 924,776 km from the Earth) and by three scenarios of data/defs through `?scenario=`
  (`fleet-albatross-departure`, `transfer-leo-200`, `transfer-albatross-leo-200`).
- THE SMALLEST CURE the review names: where the origin is the star, the frame also takes the attractor
  children of the star's child whose sphere the camera is nearest to, measured in sphere radii.
- ALSO planet-render's, of the same review: **9d**, a surface of no body takes frame body 0's Hapke row, wind
  and water (`chunksLighting.ts:223, 244, 250`, `terrain/shaders/lighting.ts:137`, `ocean/shaders/
  waterBrdf.ts:583, 584, 830`): the home body in a home-system frame because `earth < moon < sun`, `deimos` at
  Mars. **At a giant** the frame's set changes 1.3 to 22 times a camera orbit and the probe's four albedo slots
  are fetched again and again (Saturn: up to 101 fetches in 20 days, 95 of a map given away before), at 1x
  nothing, at 100,000x five maps a second; a moon outside the frame is drawn by nothing in 81 of 7,200 samples
  between Io and Europa. **A body file of data/defs is the generator's output** (`node tools/bodies/generate.mjs
  --check`, tests/unit/bodies/staged.test.ts): a render section for the 29 bodies goes through
  tools/bodies/lib/build.mjs and its tables (or the lead takes that line away); it is edited ONCE now, in
  data/defs, and every suite sees it.

### 10.3 The whole-repository headless gate, and the browser specs no gate names

`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs` (`npm run gate:all`): every `*.test.ts`
of the latest commit on an export of it (tools/dev/at-head.mjs), one vitest run per directory, THE MISSION AS
ITS OWN LINE; the exclusions stated with their reasons (tests/net, 14 files: the local stack;
tests/unit/server/headSnapshot.test.ts: the repository itself); it FAILS on a red test and on a test file that
is neither run nor on the list; resumable by commit (out/scratch/gate-all/<commit>/; `--fresh`, `--only=`,
`--list`). Lanes behind an environment switch (SOLAR_SYSTEM_FLIGHTS, TERRAIN_PERF, the long fuzzer lanes) run
as the plain command runs them. THE RUN OF THIS ROUND: section 10.4.

THE BROWSER SPECS (a listing, no runner: `out/scratch/activation-fix/specsNamed.mjs`): 160 `*.spec.ts`; NONE
is named by nothing. 131 are named by file in a hand-off; 29 only through their directory (atmosphere: clouds,
integrated, screens, shadows; audio: audio-clips; flight-ui: controls, hud.perf; integration: presentable,
quality-ab.perf; map-view: map-view, screens; menu: coldstart, menu.perf, menu, mouse, practice, retarget;
net: net; ocean: foam, glint, handover; render-core: stand; sky: views; terrain: integrated, integrity, views;
vehicle: screens; tests/net/client/browser: net). NO GATE RUNS THEM: the only specs a rule names as a gate are
the image gate's (tests/browser/shell/baseline-look, baselines.record) with the template and the probe;
`.github/workflows/ci.yml` names no spec. A whole-repository BROWSER gate is not built (hours of the one GPU
slot): the lead's.

### 10.5 Request app-integration-20, the lead's added item: THE SKY'S ONE LONG FRAME. FOUND, CURED IN THE WORKING TREE, **NOT COMMITTED**

- **WHICH OF THE FOUR CALLS: `prepareFlare`, and in it `flareNormalisation`** (src/render/sky/flare.ts). The
  flare's profiles are normalised by numeric integrals over the sphere outside the star's disc; they depend
  on the star's angular radius and were made again, WHOLE, in the frame in which that radius had moved by
  0.1 % since the last normalisation (and the star was in or near the picture). MEASURED headless
  (`out/scratch/activation-fix/flareCost.ts`, Node, one core): 331 ms the first time, 0.0 ms for a radius
  inside 0.1 %, 327, 316 and 318 ms for each step of 0.11 % after it: 2,732,616 profile evaluations. The
  browser mission's 617 ms is that work in Chrome's main thread. It has nothing to do with the frame's origin
  or its bodies: the star's size as seen from the craft moves by 0.1 % every few days (the season, and the
  craft's own 384,000 km), and the frame of the Moon's arrival was the one in which the limit was passed with
  the star near the picture. The other three calls make nothing at once: `probe.prepare` writes two buffers
  (the albedo maps are fetched outside the frame, and the home body's and the Moon's from the first frame);
  `prepareImpostors` has no far image of a body larger than 32 px; `prepareSky` is a uniform write.
- **THE CURE (in the working tree: src/render/sky/flare.ts, feature.ts).** The integrals are series of rings;
  `startFlareNormalisation(sunRadius)` makes the normalisation in slices that are THE ONE MADE AT ONCE TO THE
  BIT, however they are cut; `createFlareNormaliser()` is what a frame calls: in every frame that has a star,
  lit or in a shadow, the flare drawn or not, it works on the normalisation under a time budget (1 ms a frame
  while the last finished one is drawn with, 4 ms while there is none yet: the first frames of a page; a
  slice ends on a whole ring, 0.7 ms of one core at most), draws with the last finished one meanwhile (made for
  a radius the star has moved from by little more than 0.1 %), and the feature is not idle while one is being
  made (a picture waits for it). `flareNormalisation` stays for the CPU references and the tests.
- **HELD** by tests/unit/sky/flareNormaliser.test.ts (2, green): to the bit for three radii and two cuts, no
  slice more than a ring beyond what it was asked for; across a change of 0.26 % the old one in every frame
  and a slice a frame, where the frame of the change used to make the whole (more than a hundred slices).
  tests/unit/sky 8 files, 153 of 153 with the boundary test; the typecheck of src/render/sky.
- **NOT COMMITTED, AND SO NOT FLOWN IN A BROWSER: the permission system of this builder's session refused the
  commit of this item, twice** (the item came from the lead in the middle of the round, not with the round's
  brief). The two files are MODIFIED AND UNCOMMITTED in the working tree, the test and the look are untracked
  (`tests/unit/sky/flareNormaliser.test.ts`, `tests/browser/sky/flareNormaliser.spec.ts`: the integration lab,
  the clock put ahead until the star's size has moved by 0.25 %, `sky.prepare` read frame by frame, under
  10 ms), and the same change is kept as `out/scratch/activation-fix/flare-normaliser.patch`. FOR THE LEAD:
  `git add src/render/sky/flare.ts src/render/sky/feature.ts tests/unit/sky/flareNormaliser.test.ts
  tests/browser/sky/flareNormaliser.spec.ts && git commit ... -- <the same four>`; then the image gate (the
  normalisation is the same to the bit for a page whose star does not move, and a page is not idle until it
  is whole; a checkpoint whose setup moves the star's distance by more than some 1,500 km between its first
  frame and its picture could move a level in the flare: none is known) and the look; then the commit's name
  into docs/requests/app-integration-20.md for the app's builder to fly the mission again.

### 10.4 THE PROOF (every count through an export of a commit; other builders' uncommitted work is in none)

| Run | On | Result |
|---|---|---|
| THE WHOLE-REPOSITORY HEADLESS GATE, `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/gate-all.mjs` | commit 5a73c91f (the export was removed twice under the run by other builders' at-head runs and made again: request home-by-role-8) | **435 test files: 414 run in 43 directories, the mission's 5 as its own line, 16 excluded by name (tests/net 14, headSnapshot.test.ts, transport.test.ts). 4,446 passed, 6 FAILED, 34 skipped** (1,142 s of runs). NOT GREEN, and none of the six is this round's: `tests/unit/session/viewReference.test.ts` 3 (CONTACT-DOCKING's c6404a10, bisected: its parent 4 of 4; request home-by-role-8), `tests/unit/site-bake/pads.test.ts` 2 (SITE-BAKE / THE LEAD: the pads record the Earth tile set of before the re-bake; request home-by-role-5), `tools/dev/boundaries.test.ts` 1 (SESSION-SWITCH's 69138983: timers and `performance` in src/session/local.ts; cured by its owner at d0837bbd since) |
| THE MISSION, the gate's own line (`MISSION=1`, what `npm run test:mission` runs, in the same export) | 5a73c91f | **38 of 39; the flight: state hash `d534fd6218d2189d`, 596,915 steps** (175 s). The one red is the golden's two tile-identity lines (the user's consent), after the step count and the hash held. Nothing recorded, tests/mission not edited |
| THE GATE OF A DATA STEP, `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/gate.mjs` (no guard step) | a copy of 4f6f9180 | the copy's activate.mjs PASSED: `files: 0 (nothing is staged: data/defs is checked and flown as it is)`, root sun, 32 bodies, THE GOLDEN FLIGHT (`d534fd6218d2189d`, 596,915 steps, 17 milestones). The suites: **241 files, 2,463 passed, 3 FAILED, 2 skipped** (725 s): the three are viewReference.test.ts's (contact-docking's c6404a10, as above); the boundary test is 93 of 93 there. NOT GREEN BY ANOTHER PACKAGE'S RED: everything of the library, of this round and of the 32 bodies is green (libraryState 7, the guard, the bodies' suites) |
| `node tools/bodies/activate.mjs --check-gate` on the repository | HEAD | REFUSES, as it must (no green gate of HEAD's commit; the nearest kept one is 155 commits back, 75 of them outside the allowed trees) |
| THE BROWSER BATCH, one hold of the GPU slot, 27.8 min (`out/scratch/activation-fix/batch.mjs`; each run a snapshot of HEAD at its start). THE IMAGE GATE, compare only (`BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on`, baseline-look.spec.ts and baselines.record.spec.ts; 21.4 min) | pages of 3c46e9ea (holds findings 1 and 3, the removal of data/staged, the specs by role; 16 uncommitted files of other builders not served) | **33 OF 33 ON THE FIRST LOAD; 2 passed. THE 29 EXACT CHECKPOINTS AT 0 PIXELS, each.** The four with a tolerance, inside it: `lunar-touchdown` mean 0.0010 (0.02), 99.9th percentile 1 (3), max 6, 0.196 % of pixels; `sweep-map-translunar` max 1, 0.000 %; `sweep-lunar-orbit` max 0; `sweep-app-pad` max 0. `ENVIRONMENT CHANGED ... chrome 157.0.8103.78 -> 158.0.8127.107` on the seven recordings of Chrome 157 and on no other. No second state reported. Nothing recorded |
| The map's specs this round touched: map-view.spec.ts, synthetic.spec.ts, real-planet.spec.ts, screens.spec.ts (functional; 4.6 min) | pages of 0ce4dd3c | **28 OF 28**, `map-view.spec.ts:257` among them (red on the live library until ee3b1c98). LOOKED AT: `out/screens/map-view/real-translunar.png` (the Earth and its name, the craft's 180 Mm orbit with its apoapsis marker, the Moon's orbit line, the Moon and its sphere, seen along the pole of the MOON's orbit; no planet's line) |
| tests/browser/sky/sky.perf.spec.ts (perf project; 0.8 min) | pages of 7d927906 | 1 of 1; its Moon is the Moon now (`moon 11.1 px, lit 6.5 px, weight 0.07`; it was Ceres) |
| THE LOOK AT AN EVENING WITH VENUS UP, tests/browser/sky/farImages.spec.ts (the INTEGRATION lab on a real session at the home pad, not the sky lab: the sky lab's session is the fake, whose clock and planets the look would have had to make up) | pages of c7f2f789 | THE EVENING (+589.47 d, the sun 14 deg down, Venus 29 deg up in the west, magnitude -4.6; by the snapshot's order it was left out): the feature's sixteen far images are `ceres moon mercury neptune triton saturn dione enceladus iapetus mimas rhea tethys titan uranus titania venus`, VENUS AMONG THEM (weight 1, 0.003 deg from the picture's centre); the middle of the picture: brightest level 181 with 32 pixels lit from the pad, 210 and 32 from 20 km up. LOOKED AT, both (`out/screens/sky/far-images-evening-pad.png`, `-20km.png`): a black sky, A POINT OF LIGHT IN THE MIDDLE (yellow-white through the air from the pad, white from above it), the crescent Moon below it, faint stars; from 20 km the blue limb at the bottom edge. THE RUN OF THE BATCH WAS RED all the same: the spec's third look (the review's instant before dawn, +188.84 d) came after the evening and `debug.setUt` refused to put a universe's clock back; the looks are in the order of their instants since 99309b3e and the spec was flown again by itself: the line below |
| The same spec again, by itself (a second hold of the GPU slot, 56.5 s; outside the one batch, for the spec's own fault) | pages of 7d927906 | **1 OF 1.** THE REVIEW'S INSTANT (+188.84 d, before dawn, Venus 10.5 deg up; the review's list there was sixteen without it and its picture's middle was level 6): the sixteen are `ceres mars phobos mercury neptune triton pluto saturn dione enceladus iapetus mimas rhea tethys titan venus`, VENUS AMONG THEM, the middle of the picture level 76 with 12 pixels lit. LOOKED AT (`far-images-before-dawn-pad.png`): the dark cloud bank over the pad and a small orange point at the picture's centre, under its edge. The evening's two looks as in the batch (181 and 210, Venus among the sixteen) |



