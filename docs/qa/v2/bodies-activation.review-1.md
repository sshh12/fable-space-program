# bodies-activation and home-by-role (wave 4.4): review 1, of the third risky switch and of the sweep that made it possible

**MAY WAVE 5 BUILD ON THE LIVE 32: YES, WITH CONDITIONS.** The switch itself is sound. The original mission is
the golden flight on the 32 bodies (this review's own run: 38 of 39, `d534fd6218d2189d`, 596,915 steps), the
whole headless gate is green on HEAD with tests/universe in it and an empty list, the image gate is 33 of 33
with the 29 exact checkpoints at 0 pixels, and in the home system the frame holds the same three bodies in
the same order as on three bodies, so the eclipses and the planetshine are the three-body numbers to 3e-13.
NO BLOCKER WAS FOUND, AND NOTHING THAT MOVES THE ORIGINAL MISSION OR ITS PICTURES. What was found lies where
the builders did not look, and it is what wave 5 meets first: two places where a fixed number of slots is
filled in the snapshot's order and the wrong bodies fall out (the map's occluders, finding 1; the sky's far
images, finding 3), the first step out of the home sphere (finding 2), and four things of the tooling and
the tree that the NEXT builder walks into (findings 4 to 7). STATE OF THIS FILE: COMPLETE (the fourth
version). CORRECTED IN THE THIRD: the first two versions said that the map of the original mission lost a
line's hiding behind the Moon's ghost. The ghosts are drawn only with the map's at-intercept switch, WHICH
ONLY THE MAP LAB TURNS ON (no line of src/app, src/ui or src/input calls `setDrawAtIntercept`): the app's map
draws no ghost and is not touched. The defect stands for the sixteen bodies of finding 1 and for that
switch; its rank stands, its "mission's own map" does not.

THE CONDITIONS, each a finding below:

- **map-view / map-multiplayer, before a craft is offered a flight to Venus, Saturn, Uranus or Pluto (finding
  1, MAJOR):** the map's line shader takes the first 16 occluders of the scene, and the scene lists the
  snapshot's 32 bodies in its order. AT SIXTEEN BODIES (Venus, Charon, Saturn and its seven moons, Uranus and
  its five) NO LINE IS HIDDEN BEHIND THE BODY: a craft's own orbit about Venus is drawn across the planet (129
  of 360 points behind it, 0 hidden). The same list puts every ghost after the bodies, so the at-intercept
  drawing (the lab's switch today) hides nothing behind a ghost either. A cure of twelve lines was tried.
- **planet-render, its first item, and before any scenario that leaves the home sphere is offered (finding 2,
  MAJOR):** with the origin at the star the Moon is no frame body and its far image fades out: at 1080p the
  full Moon seen from beside the Earth's sphere is drawn by NOTHING out to 515,000 km and dimmed out to
  901,000 km (1440p: 687,000 and 1,202,000 km). The flight is at the star 924,776 km from the Earth, where on
  three bodies it stayed about the Earth for ever; three scenarios of data/defs exist to go there. THE
  PICTURE: one camera, the craft inside the sphere and outside it: a Moon of 6.9 px, and nothing.
- **sky-lighting (finding 3, MAJOR):** VENUS is the body the sky leaves out. Looking straight at it from the
  pad it is not drawn in 32 % of the dark-sky samples and 49 % of the twilight samples of the first year (61 %
  of the dark samples over two years), at up to magnitude -4.7. Mercury, Mars, Jupiter and Saturn are never
  left out in that span; on the first three nights everything is drawn. Seen in the browser at one such
  instant: the feature's own list is sixteen bodies without Venus, the list this review computed.
- **whoever edits a body file next, planet-render first (finding 4, MAJOR):** data/staged is read OVER the
  live files by the session's, the island's, the universe's, the fleet's and the terrain's away-body suites
  (32 test files name the overlay loaders): an edit of `data/defs/bodies/<id>.json` that is
  not repeated in data/staged is invisible to them (shown: Mars 0.99 live, 0.15 through the overlay), and one
  test alone says so. The lead's word on request bodies-activation-1 item 4 is owed before wave 5 edits a body.
- **whoever makes the next data step (findings 5 and 6, MAJOR and MINOR):** the window between the gate and the
  activation rests on a sentence that is false (31 files of the allowed trees are imported by suites of the
  gate; a commit to one of them was ACCEPTED in a scratch repository), and the activation copies the WORKING
  TREE's data/staged, uncommitted edits included, where the gate tested the commit's.
- **the lead (finding 7, MAJOR):** the gate of a data step runs 229 of 563 test files. Of the 164 headless
  files outside it (83 load the library), ONE HAS BEEN RED ON THE LIBRARY SINCE a08688f8
  (`src/core/defs/loader.test.ts:54`: `expected 'sun' to be 'earth'`). Of the labs' 128 browser specs nobody
  had flown one on the live 32; the 69 tests flown here are 68 green and ONE RED OF THE SAME KIND
  (`tests/browser/map-view/map-view.spec.ts:257`: its "Moon" is the first body with an orbit, Ceres); eight
  more lines find the Moon that way and pass.

FOR THE LEAD TO DECIDE: (1) data/staged: gone, with the overlay loaders on the live library, or kept with a
loader that refuses a staged file that differs (finding 4); before planet-render edits a body. (2) The list
of a data step's gate: every headless test file but a stated few; and who mends `loader.test.ts:54` (finding
7). (3) No scenario that leaves the home sphere in the menu until the frame at the star holds the nearest
system's moons (finding 2); the three such scenarios stay reachable by URL. (4) Whether a home-system map
names the planets behind it and draws the Earth's sphere, and whether the planets' lines may come in as a
step (9i, section 5.2). (5) `pad-sunset` on the list of pictures with two states (section 1.1). (6) The
window's list and a clean `data/staged` at the activation, before the next data step (findings 5 and 6).

Independent review, 2026-12-03, from 10:37 UTC. Reviewed: `a08688f8` (the activation), home-by-role's
`0ea4e4e2`, `05af17c0`, `16eaf735` and its sweep, on the tree at `1d223ead` and after. HEAD MOVED UNDER THE
REVIEW (to `3d15c221` at the gate, `5eeaaa89` at the image gate, `580d7564` at the suites of no gate,
`a3e05e3d`, `c5c57e5f`, `bcd2ed4b`, `c77f94c8` and `79d43292` at the browser batches); each
run below names its commit, and `git log --oneline a08688f8..HEAD -- data/defs data/staged` is empty: the
library did not move. Nothing in the repository was changed but this file. Scratch (the probes named below,
their logs, two exports of HEAD, a scratch repository of 318e3b4e) is under `out/scratch/review-activation/`
(git-ignored): `scripts/*.ts` are run as `npx tsx ../scripts/<name>.ts` with an export of HEAD as the working
directory (`git archive <commit> | tar -x`, with node_modules, data/tiles and data/sky linked in and unlinked
before removal); every heavy command went through `tools/dev/heavy.mjs`, one at a time. Timings are
provisional: two to four jobs of other builders ran beside every run.

## 1. This review's own runs (item 2)

| Run | On | Result |
|---|---|---|
| `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`, in an export of HEAD (the working tree held another builder's uncommitted `src/session/local.ts`, which the mission loads) | `1d223ead` | **38 of 39** (210 s). `out/mission/nominal.json`: hash `d534fd6218d2189d`, 596,915 steps, 65,670 rails advances, 214,903 ticks, 17 milestones. THE ONE RED is `determinism: ... and that state is the golden one` at `full-mission.test.ts:526`, the two tile-identity lines (earth `f5e6ef420bda7cea` recorded, `2344143b520fd3c4` flown; moon `597c5d666b132450`, `76a83c421fcae8c9`), AFTER lines 524 and 525 (the step count and the hash) held. Nothing recorded, nothing of tests/mission edited |
| `node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs` (no guard step) | a copy of `3d15c221` | **GREEN, exit 0** (869 s). The copy's activation: `files: 68 (68 same)`, root sun, 32 bodies, THE GOLDEN FLIGHT (`d534fd6218d2189d`, 596,915 steps, 17 milestones). The suites: **229 files, 2,407 passed, 0 failed, 2 skipped** (811 s). tests/universe in it: 52 files, 716 passed, 0 failed, 2 skipped (`expiry.test.ts` 1, `seam-measure.test.ts` 1, by the files themselves). `tools/bodies/gate-expected.json`: `groups: []` |
| THE IMAGE GATE, compare only: `BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts --project=functional` | pages of `5eeaaa89` (a snapshot of HEAD; 34 uncommitted files of other builders NOT SERVED) | **33 OF 33; 2 passed (22.1 min)**: the 29 exact checkpoints at 0 pixels, the four others inside their tolerances (section 1.1) |

(The gate's run wrote, as the tool does, `out/scratch/bodies-activation/gate/stamp.json` and `gate/last/`:
they are this review's run of `3d15c221` now, green, no guard recorded; the three kept green runs are as
they were. This review's exports and its scratch repository are removed, their links first; the probes, the
logs and the pictures stay under `out/scratch/review-activation/`.)

### 1.1 The image gate

- **THE 29 EXACT CHECKPOINTS AT 0 PIXELS, each** (28 on the first load, `pad-sunset` on its second).
- The four with a tolerance, inside it: `lunar-touchdown` mean 0.0008 (0.02), 99.9th percentile 1 (3), max 5,
  0.160 % of pixels; `sweep-map-translunar` max 1, 0.000 %; `sweep-lunar-orbit` max 0; `sweep-app-pad` max 0
  (the builders' runs of the morning had max 18 in 0.001 % there).
- `ENVIRONMENT CHANGED since the recording: chrome 157.0.8103.78 -> 158.0.8127.107` on SEVEN lines:
  `ascent-cloud-deck`, `leo-night`, `leo-nadir-night`, `translunar-moon`, `lunar-terminator-20000km`,
  `lunar-orbit-low-sun`, `lunar-touchdown`: the seven the manifest still records under Chrome 157, and NO OTHER.
- **FOR THE LEAD, the gate's own line**: `OTHER STATE, to be reported to the lead (a picture with more than one
  state on this tree): pad-sunset: the reference on load 2; before it load 1: 11 pixels by up to 2 level(s)`.
  The eleven pixels (read from `out/screens/baselines/pad-sunset.actual.png` against the reference, and LOOKED
  AT: the pad at sunset, the stack between its lightning masts, the sea beyond; the picture is right): x 481
  to 502, y 214 to 220 of 1280 by 720, where the left catenary wire crosses the far sea under the horizon, nine
  of them by one level and two by two. Of the kind of request lead-9 (a thin thing over the far sea), on a checkpoint
  the builders' two runs of the morning had at 0 pixels on the first load.
- The custody check (`baseline-look.spec.ts`): every page of the manifest runs look 3 with the meter's
  incident-light bound on. While the gate ran HEAD went from 5eeaaa89 to c043c9f1 (7 commits, 40 files
  saved); the pages were the snapshot of 5eeaaa89 throughout.

## 2. Findings

Ranked. BLOCKER: wave 5 may not build. MAJOR: a player can see it, or the next package is misled by it; it
has an owner and a small cure. MINOR: a smell, a wrong sentence, a thing right by luck.

### 1. MAJOR. At sixteen bodies the map hides no line behind the body, and no ghost hides one (map-view)

- WHAT. `src/map/gpu/shaders.ts:20` `MAX_OCCLUDERS = 16`; `src/map/gpu/overlayRenderer.ts:181` hands the line
  shader `Math.min(MAX_OCCLUDERS, scene.occluders.length)` occluders, the FIRST ones; `src/map/scene.ts:669-679`
  fills `scene.occluders` with every body of the snapshot in the snapshot's order and THEN the ghosts. On three
  bodies that is `earth moon sun` and whatever ghosts: everything is an occluder. On 32 bodies the first 16
  are `sun ceres earth moon jupiter callisto europa ganymede io mars deimos phobos mercury neptune triton
  pluto`; NOT among them: `charon`, `saturn` and its seven moons, `uranus` and its five, `venus`, and every
  ghost (indices 32 and up). The CPU twin (`occlusionWeight`, src/map/occlusion.ts: markers, labels, and the
  picking at controller.ts:805, "occluded parts of a trajectory cannot be clicked") walks all of them, so the
  two no longer agree.
- THE EVIDENCE, the default drawing (`scripts/occluders2.ts`: a real session in a low orbit about the body on
  the live library, the map camera six radii out and 30 degrees above the orbit, 360 points of the craft's
  own orbit judged by the twin with every occluder and with the first 16):

  | The craft goes round | The body's place among the 32 occluders | Points behind the body | Hidden by the first 16 |
  |---|---|---|---|
  | earth | 2 | 131 | 131 |
  | moon | 3 | 121 | 121 |
  | mars | 9 | 127 | 127 |
  | jupiter | 4 | 131 | 131 |
  | **venus** | 31 | 129 | **0** |
  | **saturn** | 17 | 131 | **0** |
  | **titan** | 24 | 125 | **0** |
  | **uranus** | 25 | 131 | **0** |
  | **charon** | 16 | 107 | **0** |

  THE GHOSTS (`scripts/occluders.ts`, the at-intercept drawing, a session at `qa-translunar`, the camera 20,000 km
  from the Moon's ghost on the side away from the periapsis of the pass): of 401 points of the lunar pass
  drawn about the ghost 225 are behind it; hidden by the first 16: 225 on three bodies (5 occluders), 0 on 32
  (the ghosts at 32 and 33). THE PICTURE of that: section 5.3.
- WHY IT MATTERS. THE ORIGINAL MISSION IS NOT TOUCHED: the Earth and the Moon are second and third of the
  list, and the app draws no ghost (`MapController.atIntercept` is false and nothing but labs/map-view calls
  `setDrawAtIntercept`). But at half the destinations of the solar system the map draws every orbit across
  the body it goes behind, while the markers there are hidden and a click on the line finds nothing: Venus is
  a body the transfer pilot has flown to, Dione another. And whoever wires the at-intercept drawing into the
  app (the switch is on `MapViewApi`) gets ghosts that hide nothing, which three bodies did not have. No gate
  saw either: the headless suites judge the CPU twin, and no browser view is at such a body.
- THE SMALLEST CURE. In `scene.ts`, the ghosts first, then the bodies by apparent radius on screen, so that the
  sixteen the shader gets are the sixteen that can hide something; and one headless test that holds the
  GPU's list against the CPU's on a 32-body scene at a body far down the snapshot's order.
  TRIED on a scratch export (twelve lines of `SceneBuilder.build`: the ghosts pushed first, the bodies sorted by
  `vis / distance`): the first 16 hide 225 of the 225 behind the ghost on 32 bodies, as on three;
  tests/unit/map-view and src/map pass with it (14 files, 130 of 130). On three bodies the list is the same
  occluders in another order, which the shader's loop does not see.

### 2. MAJOR. One step outside the home sphere the Moon is drawn by nothing (planet-render)

- WHAT. `focusSystem` (src/render/core/frame/bodies.ts:35-47) takes the origin body's attractor CHILDREN. With
  the origin at the star the frame is the star and three of the ten bodies round it; the Moon is a far image
  only, and a far image's weight goes to 0 at a lit width of 7 display pixels or a diameter of 32
  (src/render/sky/photometry.ts:37-40, 136-138). Request home-by-role-2 item 2 says this and says "not measured
  in a picture".
- MEASURED (`scripts/frames.ts soi`, the pure functions on the live library; fov 55 deg, the chase rig's):
  the frame at 1.001 sphere radii is `[earth jupiter saturn sun]`. On the Moon's side the Moon is 520,199 km
  away, 0.383 deg: 4.6 px at 720p (weight 0.89 at full phase), **6.9 px at 1080p (weight 0.00)**, 9.2 px at
  1440p (0.00; 0.89 at half phase), 13.9 px at 2160p (0.00 at both). A full Moon outside the frame is drawn by
  NOTHING nearer than 514,931 km at 1080p, 686,574 km at 1440p, 1,029,862 km at 2160p, and dimmed nearer than
  901,129 / 1,201,505 / 1,802,258 km. `scripts/helioProbe.ts` (a real session flown across the sphere): at the
  step of the crossing the frame's bodies change `[earth moon sun] -> [earth jupiter saturn sun]`, the origin
  `orbit/sun`, the rebase stated. THE PICTURE (section 4.2): the same camera, the craft inside the sphere and
  outside it, 1920 by 1080: a Moon of 6.9 px with 52 pixels lit, and a smudge of level 8 with none; at a
  25 deg field of view a Moon of 16 px with its maria, and black.
- WHY IT MATTERS. On three bodies a craft that escaped stayed about the Earth (lost at 100 AU) and the Moon
  stayed a frame body; on 32 it is at the star 924,776 km out, 2.4 lunar distances. Any craft with 3.2 km/s
  in low orbit gets there, and `fleet-albatross-departure`, `transfer-leo-200` and
  `transfer-albatross-leo-200` are scenarios of data/defs made to (the app takes `?scenario=`): home-by-role's
  "no scene of today goes there" is not so. The Moon goes out at the crossing and comes back at the return.
- THE SMALLEST CURE (planet-render owns the design): where the origin is the star, the frame also takes the
  attractor children of the star's child whose sphere the camera is nearest to, measured in sphere radii.
  Until it is built: no scenario outside the home sphere in the menu.

### 3. MAJOR. Venus is the body the sky leaves out (sky-lighting)

- WHAT. `src/render/sky/feature.ts:129` `MAX_IMPOSTORS = 16`, filled at 378-392 in the snapshot's order (the
  tree from the Sun, children in id order: `ceres earth moon jupiter+4 mars+2 mercury neptune+1 pluto+1
  saturn+7 uranus+5 venus`) from every body in front of the camera's plane (`cosOff >= 0.05`: a hemisphere,
  not the picture), below the horizon or not, however faint. Venus is the last of 31.
- MEASURED (`scripts/sky2.ts`: the loop's own conditions, the camera at the Ka Lae pad looking straight at
  the planet, every 10 minutes for a year from the start of `lunar-direct`, the planet above 5 deg):

  | Planet | Dark sky (sun under -12 deg): samples, NOT DRAWN | Twilight (-4 to -12 deg): samples, NOT DRAWN | Brightest when missing |
  |---|---|---|---|
  | Mercury | 106, 0 | 676, 0 | |
  | **Venus** | 1,966, **621 (32 %)** | 1,144, **565 (49 %)** | magnitude -4.7 |
  | Mars | 1,553, 0 | 902, 0 | |
  | Jupiter | 9,318, 0 | 1,181, 0 | |
  | Saturn | 10,503, 0 | 1,177, 0 | |

  Over two years (`scripts/frames.ts sky`, every 20 minutes, dark sky): Venus not drawn in 1,112 of 1,815
  samples (61 %), brightest then magnitude -4.8; Uranus (5.5) in 289 of 11,061; the five others never. ON THE
  FIRST THREE NIGHTS AFTER THE START every planet that is up is drawn (Venus at -4.6, 14 deg up at +11 h,
  among them). The sixteen of a missing sample: `ceres moon mars deimos phobos mercury neptune triton saturn
  dione enceladus iapetus mimas rhea tethys titan`: seven of the slots go to moons of Saturn, two to the moons
  of Mars, one to Triton: bodies no eye sees from here.
- IN THE BROWSER (the scratch spec, test 6; pages of `bcd2ed4b`; the integration lab on a real session at
  `lunar-direct`, the clock set by `debug.setUt`, the camera 300 m over the pad looking at Venus's place, EV 3):
  at +150.85 d (the sun 28.9 deg down, Venus 10.1 deg up) the sky feature's own list is `ceres jupiter callisto
  europa ganymede io mars deimos phobos mercury neptune triton pluto charon venus` and THE PICTURE HAS A POINT
  IN ITS MIDDLE (brightest level 159, 24 pixels lit; looked at: an orange-white point in a black sky). At
  +188.84 d (the sun 23.9 deg down, Venus 10.5 deg up, 0.006 deg from the picture's centre) the list is
  `ceres mars deimos phobos mercury neptune triton pluto charon saturn dione enceladus iapetus mimas rhea
  tethys`, SIXTEEN WITHOUT VENUS, the very list the probe computed, and the middle of the picture is empty
  (brightest level 6; looked at: no point; thin dark cloud stands in that part of the sky, so the list is
  the evidence and the picture agrees with it).
- WHY IT MATTERS. The brightest thing in the night sky after the Moon is absent on a third to a half of the
  evenings it is up, and present on the others: a player who warps a few months sees it come and go.
- THE SMALLEST CURE. The loop already computes each candidate's illuminance (`e`): take the sixteen largest,
  or leave out what is under a floor (a moon of another planet never needs a slot from here). Ten lines.
  TRIED in the probe (`SKY_BY_LIGHT=1 npx tsx ../scripts/sky2.ts`: the same candidates, the sixteen that give the
  camera the most light): no planet is left out in any sample of the year, dark or twilight.

### 4. MAJOR. data/staged is a second library that 32 test files read over the live one (the lead; planet-render)

- WHAT. `loadLibraryOver()` (tools/sim/realWorld.ts:50), `stagedLibrary()` (tests/unit/fleet/reachTable.ts:58)
  and the overlay sources of four terrain-core suites lay data/staged OVER data/defs. `git grep -l
  "loadLibraryOver\|stagedLibrary()\|overlayDefSource" -- "tests/**/*.test.ts" "src/**/*.test.ts"`: 32 files
  (tests/unit/session 8, sim-island 7, terrain-core 4, tests/universe 2, map-view 2, one each of client,
  fakes, fleet, reachability, render-core, sky, solar-system; a few of them take the overlay only beside a
  three-body live library), and `tools/bodies/terrain-bounds.ts`, `stable-surface.ts` among the tools.
- THE EVIDENCE (`scripts/stale.ts`, in a scratch export): `data/defs/bodies/mars.json` edited
  (geometricAlbedo 0.99, radius 3389501), data/staged untouched: `loadLibrary()` says 0.99 and 3389501,
  `loadLibraryOver()` says 0.15 and 3389500. Today the two trees are equal (`diff -rq data/staged/bodies
  data/defs/bodies`: nothing; the same for terrain and render), and `libraryState.test.ts` (in the gate) is
  red when they are not. Nothing that ships reads data/staged (no hit in src, server, deploy, the build).
- WHY IT MATTERS. planet-render gives 29 bodies a render section. Each such edit must be made twice, or the
  session's, the island's, the universe's and the fleet's suites go on testing the bodies of before it while
  the page shows the new ones, and the one red test is in a directory that builder does not run.
- THE SMALLEST CURE. The lead's word on request bodies-activation-1 item 4, now: `loadLibraryOver()` and
  `stagedLibrary()` return the live library and `data/staged/{bodies,terrain,render,credits.json}` go (the
  generator writes to a scratch place and a data step lays it in); or, for one line, the overlay loaders
  throw when a staged file differs from its live twin.

### 5. MAJOR. The window between the gate and the activation rests on a sentence that is false (bodies-activation's tools; the next data step)

- WHAT. `tools/bodies/lib/gateWindow.mjs:6-9, 23`: a commit since the green gate may touch `docs/ server/
  src/net/ src/client/ deploy/ labs/net/ tests/net/ tests/unit/server/ tests/unit/client/ tests/unit/net/`,
  "which no suite of the gate imports"; `activate.mjs` prints that sentence when it stands on an ancestor's run.
- THE EVIDENCE (`scripts/closure.mjs`: the static import closure of the gate's 229 test files, 636 files):
  **31 of them lie in the allowed trees**: 28 of `src/net/` (the codec, `session/server.ts`, `session/limits.ts`:
  tests/universe/replica.ts:22-24, messages.test.ts:19-26), 1 of `tests/unit/net/` (helpers/gateway.ts, from
  tests/universe/messages.test.ts:26), 2 of `deploy/` (`src/terrain/tileSource.test.ts:14` ->
  `tools/pack/localPacks.ts:13` -> `deploy/local/bucketStandIn.ts` -> `deploy/packs/sigv4.ts`). The two of
  deploy/ were in the closure on the activation's own gate commit 318e3b4e; the 29 came with tests/universe.
  IN A SCRATCH REPOSITORY of 318e3b4e with its kept green run (`scripts/refusals.mjs`, case B): HEAD a made-up
  commit that changes `deploy/local/bucketStandIn.ts`; `activate.mjs --check-gate`: exit 0, `THE ACTIVATION
  STANDS ON THE GREEN GATE OF AN ANCESTOR OF HEAD ... which no suite of the gate imports`.
- IT DID NOT HARM a08688f8: the two commits between 318e3b4e and it touch `docs/handoff/server-persistence.md`
  and `docs/requests/universe-directory-17.md` and nothing else (read from git).
- THE SMALLEST CURE. `src/net/`, `tests/unit/net/` and `deploy/` leave `ALLOWED_SINCE_GATE`; or
  `gateWindow.test.ts` computes this closure (the probe is 60 lines) and fails when an allowed tree is in it.

### 6. MINOR. The activation copies the working tree's data/staged; the gate tested the commit's (bodies-activation's tools)

`scripts/refusals.mjs`, case A: `data/staged/bodies/ceres.json` edited and not committed (`git status`: ` M
data/staged/bodies/ceres.json`); `--check-gate`: accepted, no word of it. `plan()` of activate.mjs reads
`data/staged` from disk, the builder then commits `data/defs/bodies` by path: a library the gate never ran.
Case E, an uncommitted change in `src/sim`: accepted too (the commit is by explicit paths, so that one does
not travel). NOT what happened at a08688f8: `git rev-parse 318e3b4e:data/staged/bodies` and
`a08688f8:data/defs/bodies` are one tree (`3c9f5924`), and every staged terrain and render blob is in
data/defs. THE CURE: the activation refuses when `git status --porcelain -- data/staged data/defs` is not
empty. The other cases of this review: (C) HEAD the PARENT of the kept run's commit: REFUSED, as it must;
(D) a kept stamp that says `green: true` beside `failed: 3, activation: false`: accepted (the flag alone is
read; the stamp lies in an ignored directory every builder can write: said, not a defect of weight).

### 7. MAJOR. A data step is held by 229 of 563 test files; one of the others has been red on the library since a08688f8 (the lead)

- WHAT. The gate of tools/bodies/gate.mjs runs 229 test files. 164 headless files are in no gate, 83 of them
  load the definition library (all 19 of tests/unit/sim-vessel, 15 of 20 of tests/unit/client, camera 4,
  audio 4, ocean 5, vehicle 6, src/core 5); and 128 browser specs of 17 directories are in none and had not
  been flown on the live 32 by anyone (section 3.3).
- THE EVIDENCE. This review's run of the 164 on HEAD: 2,024 passed, 6 failed. ONE IS THE LIBRARY'S AND HAS BEEN
  RED SINCE THE ACTIVATION: `src/core/defs/loader.test.ts:54`, `expected 'sun' to be 'earth'`: the loader's own
  test of the repository's definitions expects the root `earth` and three bodies. Two more are red on HEAD for
  other reasons and equally unseen (the rules documents' count, the pads' recorded tile set); section 3.3.
  THE BROWSER (section 5.4): 69 tests of the labs flown here on HEAD, 68 passed; THE ONE RED IS OF THE SAME KIND:
  `tests/browser/map-view/map-view.spec.ts:257` finds "the Moon" as the first body with an orbit (Ceres).
- WHY IT MATTERS. The first attempt failed on suites nobody ran; the second missed tests/universe; this is
  the third list. The next data step (a render section in 29 body files) meets the same 83 files unheld.
- THE SMALLEST CURE. The gate's list is "every headless test file" minus a stated list of what is too slow
  or needs a stack (the whole of it is 66 s more beside other jobs); `loader.test.ts:54-72` by role.

NINE LINES OF BROWSER SPECS THAT STILL FIND THE MOON BY ITS PLACE (of the kind home-by-role swept; MINOR as
code; what they do on the live pages: section 5.4):

- `tests/browser/map-view/map-view.spec.ts:260`, `real-planet.spec.ts:215, 304, 355`, `screens.spec.ts:168,
  219, 252`, `synthetic.spec.ts:52`: `s.bodies.find((b) => b.orbit !== null)` for the Moon. On 32 bodies the
  first body with an orbit is `ceres` (the snapshot's order: `sun ceres earth moon ...`); the synthetic
  fixture lists three bodies and still finds the Moon.
- `tests/browser/sky/sky.perf.spec.ts:118`: "the first body that is neither the vessel's nor the star": Ceres.
  A perf spec that passes while it looks at another body.
- home-by-role's builder cured five browser specs by role and the unit tests of tests/unit/map-view
  ("the first body that has an orbit is the home body's moon"); these nine lines are of the same kind and
  were not in its list.

### 8. MINOR today, the first thing map-multiplayer meets. The map zoomed out to the planets is under the star's glare

Section 5.2, the pictures `map-out-20` (the whole picture white, the star just outside it) and `map-out-400`
(the star's rays and a lens flare's ghosts over the inner system). The world behind the map is rendered with
the flight's exposure and the flight's lens; out here the star is in or beside every picture. Not a
regression (the renderer is as it was), and the one view of the map the 32 bodies add. THE SMALLEST CURE: in
map view no flare and no veiling light (the sky feature knows the camera's kind: it already leaves the flare
out of the cockpit), and an exposure that does not adapt to a black picture. For map-multiplayer's brief.

### 9. MINOR findings

- **9a. `renderRoot: 'rootBody'` means two things.** In the fake it is the home body (home-by-role, section
  2); in a session it is the tree's root, the star (src/sim/view/frame.ts:52). The hand-off says "Nothing
  that ships asks for it; one test does": `deploy/bench/derating.ts:68` (the cloud derating benchmark, in the
  server's image) and `tools/audio/entryProfile.ts:56` do. Neither reads a ROOT position (the benchmark only
  steps), so both are right by luck; a page that asked a session for it would get a frame about the star,
  with no Moon in it at the pad.
- **9b. Names in engine code (rule 3).** `src/net/codec/census.ts:400, 411, 413, 486, 554`: the random-entry
  generators of the codec's own file pick `'earth'`, `'moon'`, `'sun'`, `'mars'`. `src/shell/*.ts`,
  `src/camera/menuRigs.ts:277, 286`, `src/app/menu.ts`: the hero subject is called `'earth'` (19 lines; its
  body is found by role, menu.ts:183). `src/core/fakes/menuStores.ts:498`: `bodies.includes('earth') ?
  'earth' : bodies[0]`. In the labs: `labs/flight-ui/main.ts:335` (`'moon'`), `labs/platform/main.ts:156`
  (`'moon'`), `labs/vfx/labSim.ts:389` (a day is 86,400 s on the home body and 29.6 days anywhere else).
- **9c. Four defaults of the universe name the root.** `src/universe/host.ts:639, 1547, 1777`,
  `islands.ts:104`: an event of a far object the host no longer holds, an island opened with no first vessel
  and a fate "from outside" are stated about `u.system.rootId`: the Earth on three bodies, the Sun now.
  Nothing routes by it (messages.ts:1470 reads the clock and the island); right by luck.
- **9d. "Body 0" is the home body by the alphabet.** `chunksLighting.ts:223, 244, 250`,
  `terrain/shaders/lighting.ts:137`, `ocean/shaders/waterBrdf.ts:583, 584, 830`: a surface of no body takes
  frame body 0's Hapke row, wind and water. In a home-system frame that is `earth` because `earth < moon <
  sun`; at Mars it is `deimos`. For planet-render's design.
- **9e. The client's "deep space" is another place.** `tests/unit/client/warp.test.ts:34`,
  `reconnect.test.ts:228`: "a coasting craft about the root body ... well outside everything that goes round
  the root body in the three-body library": the root is the Sun, the craft is on a circle of 2.33 AU (by the
  test's own formula on the live library, between Mars and Ceres) and the island runs on a reference orbit. The suites pass (the client's builder runs them); they no longer test
  the regime their comment names.
- **9f. The deterministic lines of lazyResidency hold the reads, not the cost** (section 6.4): a creation that
  takes twice as long and keeps 108 MiB more without reading a byte more passes the gate's mode.
- **9g. A clean `--tiles-additions` rewrites the guard's tiles file in the library's order** (section 6.3): the
  audit is clean (20,626 of 20,626 directories byte-identical) and the file it writes is another text
  (`ariel` first), which the lead ruled out for `--tiles`. In the scratch export only; the repository's file
  is untouched.
- **9h. Sentences of the hand-offs that are not so.** "no scene of today goes there" (home-by-role-2: three
  scenarios do); "Nothing that ships asks for it" (9a); the window's "which no suite of the gate imports"
  (finding 5). The gate's last line on an activated tree reads "The stamp is written: the activation may be
  made on this commit".
- **9i. The mission's map names the planets and costs more.** In 51 of 120 directions a home-system view
  draws a planet's name where three bodies drew none, and the map's frame is about 1.8 times on the CPU
  (section 5). The first may be wanted; it was not decided, and no reference view holds it. For the lead and
  map-multiplayer.

## 3. The sweep (item 1)

`git grep -n "rootBodyId\|rootId\|bodies\[0\]\|childIds\[0\]\|parent === null\|parentId == null\|'earth'\|\"earth\"\|'moon'\|\"moon\"\|'sun'\|\"sun\"" -- src labs tests tools server deploy bots`: 2,889 lines; 1,408 of them in code
(the rest are the mission's and the tools' JSON). No hit in server, bots or deploy outside three JSON files.
Also read: every `starId` of the presentation, `renderRoot`, `lostDistance`, `soiRadius === null`,
`orbit === null`, every numeric index into `frame.bodies` and `snapshot.bodies`, every fixed cap of a body
list (`MAX_*` of src/render, src/map, src/ui).

### 3.1 Engine code (src, without tests, testing and fakes): every hit, judged

| Where | What the root, the first body or the name stands for | Verdict |
|---|---|---|
| src/sim/bodies/bodySystem.ts:187-208, 315, 354, 394, 417, 432, 448, 458 | the tree's root; both layouts are stated branches (`rootId !== starId`) | right as written |
| src/sim/view/frame.ts:42, 52, 116, 159 | the root as "nothing to subtract"; `rootBody` mode | right as written (9a for the mode's name) |
| src/sim/island/island.ts:484 | a reference orbit where the root is the star | right as written |
| src/sim/orbit/conjunction/chain.ts:255, 262 | vessels of different spheres compared about the root | right; 3e-5 m of a position at 1 AU (the lead's decision on rows that share a body) |
| src/sim/nav/launchWindow.ts:227, src/pilot/generic/transfer.ts:442-445 | a parentless body has no window; a moon's planet | right as written |
| src/pilot/missionPilot.ts:106, 144 | `rootId = site.bodyId` | right (by role); the name is the old one |
| src/universe/host.ts:639, 1547, 1777; islands.ts:104 | the default body | right by luck (9c) |
| src/map/scene.ts:891, bodyOrbits.ts:29 | the root is never anchored; a system's head | right as written |
| src/ui/hud/hud.ts:601 | a parentless body has no orbit to time a launch for | right as written |
| src/core/defs/home.ts:25, loader.ts:370, 534, hash.ts:48 | the definition of the root | right as written |
| src/client/planning/providers.ts:44-51, src/render/terrain/streamer.ts:226 | the id copied on | right as written |
| src/render/atmosphere/feature.ts:372 | the feature's own selection | right as written |
| src/net/codec/census.ts:400-554 | body names in generators | against rule 3 (9b) |
| src/shell/*.ts, src/camera/menuRigs.ts:277, 286 | `'earth'` as a subject's name | a name, not an id (9b) |
| src/map/gpu/overlayRenderer.ts:181 with scene.ts:669-679 | the first sixteen of the snapshot's order | **WRONG on 32 at sixteen bodies and for every ghost (finding 1)**; right in the home system |
| src/render/sky/feature.ts:378-392 | the first sixteen in front of the camera | **WRONG on 32 (finding 3)** |
| src/render/core/frame/bodies.ts:45 | the origin body's children | wrong at the star (finding 2); right in every sphere of a planet or moon |

### 3.2 Tests, labs and tools

Names: 1,408 lines of code name `earth`, `moon` or `sun`; the largest are tests/unit/terrain-core 289,
session 228, solar-system 177, sim-island 166, tests/browser/terrain 87, tools/bodies 73. They run on the
live library and name its bodies; none was found that takes a name for a role it no longer has. They will
all need a hand on a library whose home body has another name: a smell, not a fault.

By place (the kind that fails silently): the nine lines of finding 7; `tests/unit/client` (9e);
`src/core/defs/loader.test.ts:54-55` (section 3.3); `tests/unit/fleet/guardAudit.ts:20` and
`src/core/fakes/menuStores.ts:498` (a name with "the first body" as its fallback). Right by role and read:
tests/universe/fixtures.ts:111-120 (`homeBodyId`, `homeMoonId`; the root only for a made-up library),
tests/universe/expiry.test.ts:195-208 (the lost rule IS about the root), tests/unit/solar-system/
chainApproach.test.ts:23 and chainPairs.ts:51 (on `loadShipped()`, the three bodies, by design),
tests/browser/atmosphere/eclipse.spec.ts:16 (the first child of the site's body).

### 3.3 The suites no gate holds

`git ls-files "*.test.ts" "*.spec.ts"`: 563 files. In `SUITES` of tools/bodies/gate.mjs: 229. NOT in it: 334.

| Not in the gate | Files | Flown on the live 32 by anyone |
|---|---|---|
| Headless: src/app 8, src/core 8, src/input 2; tests/unit/audio 5, bench 9, bodies 4, camera 4, client 20, cockpit 8, net 16, ocean 6, planet-bake 4, platform 5, server 4 (6 at 580d7564), shell 8, sim-vessel 19, site-bake 2, terrain-render 9, vehicle 7, vfx 4; tools/bodies 1, tools/dev 6 (without the boundaries), tools/server 1 | 160 (164 at 580d7564, with the boundaries); 83 of them load the definition library | this review, below |
| tests/mission 5, tests/net 12 | 17 | the mission: every gate run; tests/net: the client's and the server's own runs |
| Browser: tests/browser/integration 19, shell 8 | 27 | yes (bodies-activation: the functional suite, the image gate, the budget) |
| Browser: app 2, atmosphere 15, audio 3, bench 10, cockpit 8, flight-ui 3, gate 3, map-view 5, menu 14, net 1, ocean 15, platform 4, render-core 14, sky 9, terrain 7, vehicle 5, vfx 10 | 128 | NOT BEFORE THIS REVIEW, but the ocean's two specs on the activated layout (home-by-role flew its labs' list on the three-body tree of the evening before). Here: 16 spec files, 69 tests, 68 passed (section 5.4) |

**THE HEADLESS SUITES OF NO GATE, ON HEAD** (`node tools/dev/heavy.mjs --class=cpu -- node scripts/cpu1.mjs`: one vitest run of those
directories in an export of `580d7564` with node_modules and the data linked; 66 s beside three other jobs):
**164 files, 2,024 passed, 6 FAILED, 17 skipped** (13 of the skipped are the stack tests of tests/unit/platform).

| Red | What it says | Whose |
|---|---|---|
| `src/core/defs/loader.test.ts:54` "loads the repository definitions and resolves every $ref" | `expected 'sun' to be 'earth'`: it expects the root `earth` and the bodies `earth, moon, sun` (lines 54 to 72) | **THE LIBRARY'S: red since a08688f8**, of the root-for-home kind, in a file no gate and no sweep held. server-persistence's commit c6299412 names it in passing; nobody owns it |
| `src/core/defs/loader.test.ts:309` "the three files of the repository" | `expected 12 to be 11` (the wall timers of the rules documents) | not the library's (a rule field was added and the count not) |
| `tests/unit/site-bake/pads.test.ts:340`, ka-lae and madrakah | `the pads record the tile set they were resolved on: the live one: expected 'f5e6ef420bda7cea' to be '2344143b520fd3c4'` | not the library's: the pads were resolved on the Earth tiles of before the re-bake, as the golden's tile-identity lines; red on HEAD all the same, and in no gate |
| `tests/unit/terrain-render/selection.test.ts:29` "covers the sphere without cracks: narrow field of view" | `Test timed out in 30000ms` | the load (section 3.4) |
| `tests/unit/server/headSnapshot.test.ts:26` | `stack: commit c043c9f1 holds none of deploy, server, src ...` | this review's copy (an export inside the repository's tree has no `.git` of its own; section 3.4) |

### 3.4 The two reds that are not the tree's

- `tests/unit/server/headSnapshot.test.ts` in the working tree (the repository itself): 3 of 3. The red was the
  copy's.
- `tests/unit/terrain-render/selection.test.ts`, "narrow field of view": by itself in the export, red again at
  its 30 s limit beside other builders' jobs (14 of 15); with `--testTimeout=180000` it passes in 28.7 s. Not
  the library's (the file loads no definition; its last change is of 2026-11-17): a test that stands 1.3 s
  under its limit on this machine and is red whenever three other jobs run. For the lead's list of
  wall-clock lines.

## 4. The frame's bodies, attacked (item 3)

### 4.1 Headless

- **The Moon's sphere to the Earth's** (`scripts/moonExit.ts`: a real session at `qa-lunar-orbit`, the craft
  put 500 m inside the Moon's sphere leaving at 900 m/s and flown across): before, `body/moon`, epoch 0,
  frame `[earth moon sun]`; at step 67 the origin is `body/earth`, epoch 1, the rebase stated (405,501 km),
  frame `[earth moon sun]`: THE SAME LIST IN THE SAME ORDER. No body enters or leaves, no index moves; what
  changes is the origin, as on three bodies (the origin suite of tests/browser/integration holds the picture
  across it: 9 of 10 and the canopy case's one-load state, bodies-activation's run).
- **The Earth's sphere to the star: finding 2.**
- **A giant** (`scripts/frames.ts giant`: a camera on circular orbits between the moons, 20 to 1,500 days,
  7,200 to 12,000 samples each, the far image's weight at 1080p): the frame's set changes 1.3 to 22 times a
  camera orbit (Jupiter 13 to 224 changes, Saturn 35 to 165, Uranus 22 to 181). The choice is a comparison of
  two smooth numbers, so a pair of moons changes places once as their sizes cross and not back; two changes
  were met in neighbouring samples (144 s apart at the finest step, inside Mimas and inside Miranda). AT 1x
  NOTHING FLICKERS; under warp the set can change from one frame to the next (a frame is 1,667 s at 100,000x),
  and the Hapke rows are rewritten each time. A MOON OUTSIDE THE FRAME DRAWN BY NOTHING: 81 of 7,200 samples at
  Jupiter between Io and Europa (Ganymede, up to 9.1 px across) and dimmed in 634 more; dimmed in 1,772 of
  12,000 inside Io; at Saturn dimmed in up to 5 % of the samples, at Uranus in under 1 %, by nothing in none.
  THE PROBE'S FOUR ALBEDO SLOTS there (`scripts/albedoThrash.ts`, `albedoMapsWanted` and `albedoSlotFor` over
  the same frames): Jupiter, four moons with terrain: 3 or 4 fetches in all, none twice. Saturn, seven: up to
  101 fetches in 20 days, 95 of them of a map fetched before and given away (4.8 a day of simulated time
  inside Mimas, 0.3 to 1.1 between the other moons); Uranus, five: up to 18. At 1x that is nothing; at
  100,000x it is five maps a second, each a manifest, an image, a texture and a read-back. For planet-render.
- **Eclipses and planetshine** (`scripts/eclipse.ts`: `sunVisibilityAt`, `planetshineAt`,
  `shineVisibleFraction` on the three bodies of tools/bodies/reference/v1 and on the live 32, at the closest
  alignments of three years of the ephemeris): at the solar eclipse of +852.65 d (the Moon 0.004 deg from the
  star's direction), 400 km above the Earth under the Moon: the star's visible fraction 0.123763140089 on
  both, 0.237117753869 at 500 km off the line, 0.694353378336 at 2,000 km, 1 at 4,000 km: the largest
  difference 3.2e-13. In the Earth's shadow at the Moon (+307.02 d): 0 on both, earthshine 7.750444e-9 on
  both. The night side of a low orbit: 0, moonshine 3.146729e-2 on both. The frame is `[earth moon sun]` of a
  focus system of 3 on both libraries in every case. THE IMAGE GATE HOLDS NO ECLIPSE BY THE MOON: its views of
  this kind are `leo-night` and `leo-nadir-night` (the craft in the Earth's shadow, lit by the Moon) and the
  lunar views; the browser's eclipse is tests/browser/atmosphere/eclipse.spec.ts (section 5.4).
- **What still indexes `frame.bodies` by a number**: the loops to `Math.min(MAX_BODIES, frame.bodies.length)`
  (uniforms.ts:191, labPlanet.ts:237, oceanFeature.ts:289 and 805, sky/feature.ts:547, sky/probeScene.ts:98,
  `probe.ts:382` `slice(0, 4)`), which are right for a list that is already the frame's; `labs/sky/main.ts:544`
  (`if (bodyIndex >= 4)`, a literal for MAX_BODIES) and `labs/terrain/labKit.ts:145` (`slice(0, 4)`); and
  "body 0" (9d). No feature keeps an index across frames: terrain, cover, rocks, cockpit, the site and the
  clouds find theirs by id every frame.

### 4.2 THE PICTURE: the Moon from beside the home sphere, the craft inside it and outside it

`out/scratch/review-activation/pw/review.spec.ts` (a scratch spec under the repository's Playwright
configuration and harness; pages of `a3e05e3d`, a snapshot of HEAD; Chrome 158.0.8127.107): the integration
lab on a REAL session at `qa-translunar`, 1920 by 1080, every feature loaded (terrain, vehicle, cockpit,
ocean, sky, atmosphere, vfx), the exposure pinned at EV 14.5; the craft put by `debug.setVesselState` 0.999
sphere radii from the Earth on the Moon's side (about the Earth) and then 1.001 (about the star); ONE camera
for both, 523,000 km from the Moon looking at it (`viewBodyAtPhase`). The numbers are of the 48 by 48 pixels
in the middle of the picture (8-bit levels; a pixel is lit above 24).

| fov, phase | Craft | Origin, frame | Moon on screen | Far image | The middle of the picture |
|---|---|---|---|---|---|
| 55 deg, 15 deg | inside | `body/earth`, `[earth moon sun]` | 6.9 px | weight 0.015 | sum 6,426, brightest 176, 52 pixels lit |
| 55 deg, 15 deg | OUTSIDE | `body/sun`, `[earth jupiter saturn sun]` | 6.9 px | weight 0.019 | **sum 468, brightest 8, 0 pixels lit** |
| 55 deg, 60 deg | inside | as above | 6.9 px | weight 0.66 | sum 3,521, brightest 122, 40 lit |
| 55 deg, 60 deg | OUTSIDE | as above | 6.9 px | weight 0.67 | sum 2,679, brightest 90, 34 lit (76 %) |
| 25 deg, 15 deg | inside | as above | 16.2 px | not in the list | sum 31,608, brightest 183, 240 lit |
| 25 deg, 15 deg | OUTSIDE | as above | 16.1 px | not in the list | **sum 222, brightest 1, 0 lit** |
| 25 deg, 60 deg | inside | as above | 16.2 px | not in the list | sum 17,119, brightest 159, 171 lit |
| 25 deg, 60 deg | OUTSIDE | as above | 16.1 px | not in the list | **sum 222, brightest 1, 0 lit** |

LOOKED AT, each of the eight and their enlarged middles (`shots/moon-fov*-phase*-{inside,outside}.png`,
`.crop.png`): inside, at 55 deg, a small grey disc in the middle of a black sky and the Earth a blue-white
disc of some 20 px to its lower right; OUTSIDE THE SAME PICTURE WITHOUT THE MOON (a smudge of level 8 where it
was; the Earth as before). At 25 deg, inside: the Moon 16 px across with its maria; outside: black. The Earth
stays because it is one of the three largest-looking bodies round the star; the Moon goes because nothing
asks for it. At a quarter phase and 55 deg the far image still carries three quarters of the light.

## 5. The map and the sky (item 4)

### 5.1 Headless

- **The orbit lines' rule** (`scripts/mapProbe.ts`, `bodyOrbitLineDrawn` on the live library, the extent
  either side of the head's sphere): frame `earth` or `moon`: `[moon]` at 0.5 and 0.999 of the Earth's sphere,
  11 lines at 1.001 and 5 (the ten bodies round the star and the Moon); frame `sun`: the ten, no moon; frame
  `jupiter` or `europa`: the four moons inside, 14 lines beyond; `mars` or `phobos`: 2 and 12; `pluto` or
  `charon`: 1 and 11. In the SCENE of a real session at `qa-translunar`: `orbit:moon` alone at 0.2 and 0.999,
  nine lines at 1.001 (Venus and Mercury are culled until farther out). THE APPEARANCE IS A STEP: all at
  once, at one camera distance (1.983e9 m at the map's 50 deg). The pictures: section 5.2.
- **The encounter anchors on a flight that meets a sibling** (the same probe: a session started on a
  heliocentric state built to pass 4,000 km over Mars 120 days on, as tests/unit/solar-system/
  prediction.test.ts builds it): patches `sun (soiEnter, 117.84 d) > mars (soiExit, 4.32 d) > sun`; ONE ghost,
  `mars@intercept`, 1.3848 AU from the star and **0.0 km from Mars's own place at the start of its patch**
  (251.63 Gm from Mars now). The encounter is anchored, and rightly. With the frame at the star the scene
  holds the ten planets' lines and no moon's.
- **What a home-system map shows besides the lines** (`scripts/mapBodies.ts`, `scripts/mapLabels.ts`: the scene
  and the draw list of a real session at `qa-translunar`, 120 camera directions about the Earth, on both
  libraries). Three bodies: the names drawn are EARTH, MOON and, in 5 directions, SUN. 32 bodies: A PLANET'S
  NAME IS DRAWN IN 51 OF 120 DIRECTIONS (SATURN 12, MARS 11, MERCURY 11, URANUS 11, JUPITER 10, VENUS 10,
  PLUTO 10, CERES 8, NEPTUNE 6; up to four in one view: `SUN, JUPITER, MERCURY, VENUS`), each a dot with its
  name where the planet stands behind the home system; their moons are in the scene too (Saturn's system: 8
  body items and 8 sphere lines in 12 views) and lose their names to the planet's. And from 1.6e9 m out the
  Earth's own sphere of influence is drawn (`soi:earth`), a line three bodies did not have. Neither was
  decided by anyone; the image gate's map view looks where no planet is (finding 9i).
- **The map's frame on the CPU** (`scripts/mapCost.ts`: `MapController.frame` on the same snapshots and
  camera, 300 frames, three rounds, in Node beside other jobs: provisional). Three bodies, 9 lines and 5 body
  items: median 0.155, 0.080, 0.073 ms, p99 0.51, 0.18, 0.22. 32 bodies, 19 lines and 34 body items: median
  0.163, 0.145, 0.137 ms, p99 0.59, 0.56, 0.53: 1.8 to 1.9 times in the two rounds that were not the first.
  The map's own line is CPU p99 under 0.5 ms (tests/browser/map-view/map-view.perf.spec.ts): that spec flies
  `scene=synthetic`, whose snapshot lists three bodies on either library, so it CANNOT SEE what a session's 32
  bodies cost; no perf line holds the map on a real snapshot.
- **The sky's far images: finding 3.**
- **The albedo maps at a home start**: section 7.3 (a page's fetches, counted).

### 5.2 THE PICTURES: the map on the live library, from the home system out to the planets

The same scratch spec: the integration lab on a real session at `qa-translunar` with the map and the flight
HUD (the page of the checkpoint `sweep-map-translunar`), the map camera at five distances from the Earth
(`mapCamera(home, 30, 55, d)`), 1280 by 720. LOOKED AT, each (`shots/map-*.png`):

| Picture | Camera, extent over the Earth's sphere | What is in it |
|---|---|---|
| `map-home` | 2.5e8 m, 0.13 | the trajectory with its two passes of the Moon and their markers, the Earth with its limb, the Moon's orbit and sphere at the top edge. No planet, no new line: the map of before |
| `map-inside-0.995` | 1.9733e9 m, 0.995 | the home system small in the middle: the Earth, the Moon's orbit line, the Moon and its sphere, the flight. AND ONE LINE THREE BODIES DID NOT HAVE: a large circle round it all, the Earth's own sphere of influence (`soi:earth`, drawn from about 1.5e9 m out, where the eye leaves it). No planet's line |
| `map-outside-1.005` | 1.9931e9 m, 1.005 | THE SAME PICTURE WITH A STRAIGHT LINE THROUGH THE EARTH FROM EDGE TO EDGE (the Earth's orbit about the star) and an arc in the upper left corner (another planet's): they are there at once, 1 % of zoom after they were not. THE APPEARANCE IS A STEP |
| `map-out-20` | 3.97e10 m, 20 | **THE WHOLE PICTURE IS WASHED TO WHITE.** The Earth's orbit line and Mars's are thin grey lines on a white and pale violet ground, the names `EARTH` and `MARS` on their plates; nothing else can be told. The star is 49 degrees from the view's axis, just outside the picture: its veiling light fills it |
| `map-out-400` | 7.9e11 m, 398 | the inner system: the star with rays across half the picture, the orbits of Mercury, Venus, the Earth, Mars and Ceres as ellipses, their names and `SUN`; AND A LENS FLARE'S GHOSTS over the map between the Earth and Ceres (a crescent, a green and a red disc) |

WHAT THEY SAY. Decision B holds as built: a home-system view has the Moon's line alone, and the planets'
lines come in as a step at the sphere's extent (a fade, or the lines coming in from the picture's edge with
the zoom, is map-multiplayer's). What nobody had looked at is the map BEYOND that step, which is the only
place the 32 bodies show in it: the world behind the map is drawn as a camera would see it, with the star's
glare and its flare, and at the zoom where the planets' lines appear that glare can take the whole picture
(finding 8). The same camera would have met the same glare on three bodies; there was nothing out there to
look at then.

### 5.3 THE PICTURE: a line behind a ghost and behind the Moon itself

The scratch spec, test 5 (pages of `bcd2ed4b`): the integration lab on a real session with the map, THE
AT-INTERCEPT DRAWING SWITCHED ON BY THE SPEC (`lab.map.setDrawAtIntercept(true)`: the app never does), the map
camera 30 degrees above the plane of the lunar pass. LOOKED AT, each (`shots/map-ghost-*.png`,
`map-moon-itself.png`):

- `map-ghost-near-side` (20,000 km out on the periapsis' side): the ghost's outline, `Moon (encounter)`, the
  pass in front of it with its marker `Pe 114.6 km`. Right.
- `map-ghost-far-side` and `map-ghost-far-side-close` (20,000 and 8,000 km out on the other side; 34
  occluders, the ghosts the last two): THE PASS RUNS ACROSS THE INSIDE OF THE GHOST'S OUTLINE, from limb to
  limb, where it is behind the sphere; its periapsis marker is not drawn (the CPU twin hides it). The line
  and its marker disagree in one picture.
- THE CONTROL on the same pages, `map-moon-itself` (`qa-lunar-orbit`, the craft's 100 km orbit about the Moon,
  32 occluders, the Moon the fourth): the near arc is drawn across the disc, THE FAR ARC STOPS AT THE LIMB
  and is not drawn behind the Moon. A body among the first sixteen hides its line; a ghost does not.

### 5.4 The labs' browser specs on the live 32

home-by-role flew the cheapest spec of each lab and its five role-edited specs on the three-body tree of the
evening before the activation, and nobody flew them since. FLOWN HERE ON HEAD, the same lists and the map's
two other specs (two holds of the GPU slot, 8.2 and 17.1 min; each run a snapshot of HEAD at its start):

| Specs | Pages | Result |
|---|---|---|
| sky/probe (3), ocean/stability (2), atmosphere/eclipse (1) and native (1), cockpit/views (14), map-view/synthetic (3), vehicle/staging (2), vfx/lunar (1) and liftoff (5), terrain/smoke (1) | `c77f94c8` | **33 of 33** (6.5 min) |
| render-core/exposure (6) and lighting (10), sky/impostor (4) and integration (5) | `79d43292` | **25 of 25** (7.6 min) |
| map-view/map-view.spec.ts (7), real-planet.spec.ts (4) | `c5c57e5f` | **10 of 11, ONE RED** (4.1 min) |

- THE RED: `tests/browser/map-view/map-view.spec.ts:257`, "the Moon's orbit and SOI are drawn in the translunar
  scene": `TypeError: Cannot read properties of undefined (reading 'visibleVertices')` at line 262. Its "Moon"
  is `s.bodies.find((b) => b.orbit !== null)`, which is Ceres on 32 bodies, and a home-system view draws no
  line of Ceres. RED ON THE LIVE LIBRARY, AND BY READING SINCE a08688f8 (the fake lists the tree from the Sun
  since then and the map's rule is older), by the test's own way of finding the Moon; the map is right. The second of this review's predictions from reading
  (finding 7); the three other specs of that kind passed, `real-planet.spec.ts:300` among them, which takes
  the plane of ITS "Moon" for the view's lean (Ceres's, 5 degrees from the Moon's: the picture looked at,
  `out/screens/map-view/real-translunar.png`, is the Earth, the Moon's orbit and sphere, and a 180 Mm orbit).
- THE ECLIPSE (`atmosphere/eclipse.spec.ts`, the Moon before the sun as seen from the pad): the visible share
  of the disc 1.0000, 0.5840, 0.0398; the sky 40 degrees from the sun 3,228.8, 1,842.5, 131.0 cd/m^2 (1,
  0.5706, 0.0406 of the open sun). LOOKED AT: `out/screens/atmosphere/pad-eclipse.png` (a deep blue sky
  darkening upward, the sliver of the disc and its glow at the top, the horizon lighter) and
  `pad-eclipse-partial.png` (a pale day sky). The picture an eclipse was.
- LOOKED AT besides: `out/screens/render-core/lighting-planetshine-moon-up-leo.png` (the hull lit by the Moon
  over the night limb), `out/screens/sky/crescent-moon-approach-sheet.png` (the Moon's far image from a point
  to a resolved crescent in nine steps, no jump), `out/screens/map-view/real-lunarOrbit.png` (the Moon close
  up with the craft's orbit, hidden behind it).

NOT FLOWN: the rest of the 128 (atmosphere 13 more, bench 10, the cockpit 7 more, the map 2 more, the menu 14,
the ocean 14 more, render-core 12 more, the sky 6 more, the terrain 6 more, the vehicle 4 more, vfx 8 more,
audio, flight-ui, platform, gate, net, app).

## 6. The activation's tooling (item 5)

### 6.1 The window, the kept run, the refusals

- The allow-list: finding 5. The decision function and its nine tests are as the hand-off says.
- THE KEPT GREEN RUN the activation stood on: `out/scratch/bodies-activation/gate/green/318e3b4e.../`:
  `stamp.json` green, guard recorded, 175 files, 1,666 passed, 0 failed, 0 skipped; `gate.json`: the copy's
  activation `files: 68 (65 add, 2 replace, 1 same)`, the golden flight. THE RECORDINGS: SHA-256
  `6dbc6b1d3823aa081f6c328b9b874aa5131dab900a5c9cf8b48d195816605c89` (heights) and
  `b241c3e2a45b3e01a9ba5465b8befbc6e048b70a22b4a6b34fd396601c8ff79f` (tiles): the kept files, the stamp,
  `git show a08688f8:...` and the working tree's files are the same bytes (`sha256sum`, six lines).
- a08688f8 itself: 72 paths, 65 `A` and 7 `M` (earth.json, sun.json, credits.json, the guard's two, the two
  test files), `git diff-tree --name-status`.
- On HEAD `node tools/bodies/activate.mjs --check-gate` REFUSES (the commits since 318e3b4e outside the
  window, each named): as it must.
- This review's own cases in a scratch repository (`scripts/refusals.mjs`; the copy `git archive 318e3b4e`,
  its own `.git` with the real object store as an alternate, the kept run laid under the copy): the control
  accepted; A and E accepted (finding 6); B accepted (finding 5); C refused; D accepted (finding 6).

### 6.2 The terrain guard's two files

Against `git show a08688f8^:tests/unit/terrain-core/terrain-guard.{heights,tiles}.json`:

- heights: 250 lines and 600,084 B before, 650 lines and 3,486,288 B at a08688f8 and on HEAD (the same
  SHA-256). The first 247 lines are equal; line 248 was `  }` and is `  },`. The Earth's recorded text
  (407,623 B) and the Moon's (192,369 B) are in the live file TO THE BYTE; both entries equal as JSON, first
  and second. 25 bodies added (ariel to venus), each `[{"key":"uniform","count":1200}]`.
- tiles: 1,170,039 B before, 2,060,162 B now; the recording without its two closing braces and its newline is
  a PREFIX of the live file, which goes on `,"ariel":{`. 27 tile sets, the 27 terrain bodies of data/defs,
  none more.
- The audit of the recorded directories on the live tiles: section 6.3 (20,626 of 20,626 byte-identical).

### 6.3 `--tiles-additions` on the live tiles

`node tools/dev/heavy.mjs --class=bake -- node scripts/guard.mjs`: the lead's recorder with `--tiles-additions`
IN THE SCRATCH EXPORT of `580d7564` (it writes beside itself; the tiles through the link; 435 s). THE AUDIT
(`out/terrain-guard/additions.json` of the export, kept as `logs/guard.additions.json`): **27 tile sets, 0
violations; 20,626 directories recorded, 20,626 byte-identical, 0 changed, 0 added** (earth 9,220 of 9,220,
moon 2,344 of 2,344, the 25 new sets each whole). The tiles on disk are the ones the guard recorded.

AND WHAT THE MODE DID BESIDES (finding 9g): with nothing to refuse it WROTE the tiles file, as it says it
does, in the library's order: 2,060,162 B before and after, SHA-256 `b241c3e2a45b3e01` before and
`a690a88ba4a5ccf4` after; the keys were `earth, moon, ariel, callisto, ...` and are `ariel, callisto, ceres,
charon, ...`; equal as JSON. On the repository that is a changed tracked file whose recorded text for the
Earth and the Moon is no longer the prefix the lead asked to keep to the byte: what `--tiles` was ruled out
for on 2026-12-03. Whoever runs this audit on the working tree changes the guard's file (this review was asked
for it "on the live tree" and ran it in a copy for that reason). THE CURE (the lead's recorder): write in the recorded order, new sets
appended, as `--new-tilesets` does; or write nothing when nothing was added.

### 6.4 lazyResidency's deterministic lines

What the time line stood for is the brief's "creation ... within 10 % of the two-body figures". What is
asserted always now: the reads of six creations are equal (2 manifests, 1,530 tiles, 0 files, 99,664,245 B, of
`earth` and `moon`), `loadedBodies()` is `earth, moon`, and the decoded cache within 10 %. THE HEAP IS MEASURED
AND PRINTED, NOT ASSERTED, and work that reads nothing is not seen. A MUTATION, in a scratch export
(`scripts/cpu1.mjs lazy`: in `createTerrainProvider`, 30 ms of work and 4 MiB kept for every served body, no
read; the file restored and compared with `git show` afterwards):

| | Two-body creation | 27-body creation | Reads | Default mode (the gate's) | `TERRAIN_PERF=1` |
|---|---|---|---|---|---|
| HEAD | 819 ms | 921 ms | equal | passes | passes (821, 885 ms) |
| mutated | 934 ms | **1,798 ms** | equal | **PASSES** | fails (`expected 1682 to be less than or equal to 1011`) |

(The printed heap of the mutated run: 224.7 MiB for two bodies, 179.6 MiB for 27: the figure is the
collector's, it cannot be asserted as it is taken.) So the gate holds the cause that was found (pyramids
read eagerly) and not the acceptance line; the line itself is held only by a perf run nobody is asked to
make. THE CURE: assert what is countable beside the reads: `diagnostics().cache.charged === 0`, every body
outside the launch systems `unloaded` with 0 bytes, and the provider's own allocation per served body if it
states one; and name the perf run in the gate's hand-off as a line of a data step.

### 6.5 data/staged beside the live files

Finding 4. What CAN read a stale staged file: every test through the overlay loaders, and
`tools/bodies/activate.mjs` itself at the next data step (it copies staged over live: `replace` for a live
file that differs; the gate's `libraryState.test.ts` stops a green gate while they differ, and a second
activation on the activation's own commit is refused for want of a gate). What cannot: the client build
(tools/dev/build-client.mjs walks data/defs), the page server (`/defs`), the server, the pack tool.

## 7. What the brief's acceptance says and was not met (item 6)

### 7.1 The reach table on the live library

`npx tsx tools/sim/reachability.ts` in the export of `580d7564` (125 s in the CPU slot), held against the table
of docs/handoff/bodies-activation.md section 5 cell by cell (`scripts/compareReach.mjs`): `THE LIVE LIBRARY
(data/defs): root sun, 32 bodies, launch body earth; 31 rows`; **31 rows in both, 0 rows differ** (vehicle,
depot flights, drop tanks, aerobraking, required, available, margin, proof, evidence); `blockers: []`; none
without a positive margin. The smallest: Tethys 124, Charon 130, Pluto 359 (MARGINAL), Ganymede 551. By
flight 6 (callisto, dione, mars, mercury, phobos, venus), BY CALCULATION 4 (enceladus, io, mimas, miranda),
by plan 21. `tests/unit/reachability` is 6 of 6 in this review's gate run, on `loadLibrary()`. THE MARGINS
ARE THE ONES THE HAND-OFF STATES.

### 7.2 The three lines the builders name

**(a) The provider's creation in a browser's main thread and in a tile worker: "no page states it".** MATERIAL
ONLY AS A LINE OF THE ACCEPTANCE: the cause it guards (a creation that reads or allocates per body) is held
headless, with the gap of section 6.4. THE CHEAPEST INSTRUMENT NEEDS NO PAGE: a spec imports the height
authority's own module into the lab's page (`await import('/src/terrain/index.ts')`) and into a module worker
made from a blob, creates the provider there and reads `performance.now()` and `diagnostics()`. FLOWN (the
scratch spec, test 4; pages of `a3e05e3d`, the integration lab's page, the tiles over HTTP from the page
server with the browser's cache warm; the reads are the page's resource entries under `/tiles/`; the GPU slot
held, CPU jobs of others beside it: provisional):

| Where | The call | Time, ms | Cache | Tiles held | Read |
|---|---|---|---|---|---|
| main thread | the whole library, no option (27 terrain bodies served) | 1,939, 1,871 | 170,660,280 B | 1,530 | earth 1,021, moon 511; nothing else |
| main thread | `bodies:` the Earth and the Moon | 1,914, 1,861 | 170,660,280 B | 1,530 | the same |
| worker | the tile worker's (`bodies:` those with a render surface, `residentLevel: 2`) | 470, 468, 472 | 42,163,128 B | 378 | |
| worker | the whole library | 1,876, 1,927, 1,899 | 170,660,280 B | 1,530 | |
| worker | `bodies:` the Earth and the Moon | 1,952, 1,905, 1,909 | 170,660,280 B | 1,530 | |

The whole library against the two launch bodies: +0.9 % in the main thread, -1.1 % in a worker, the cache to
the byte, the same files. The line "within 10 % of the two-body figures" is met in a browser by this measure
(the two-body arm is the same library with its two launch bodies stated, not the library of before). The
tile worker's call is the game's own and does not depend on the library's size at all (`bodies` is the
bodies with a render surface: two). To make it a line that stays: this test, tracked, in the terrain's or
the app's browser directory.

**(b) The cold start of 321.6 MB not re-measured.** MATERIAL TO THE PLAYER as a whole (it is the lead's open
risk and app-integration-1's budget of 25 MB), NOT AS A CONSEQUENCE OF THE ACTIVATION, and the reason is
countable. The 321.6 MB are `boot` of src/bench/needs.json: 3,283 DATA files (`/tiles/earth` 2,553,
`/tiles/moon` 638, `/assets/terrain` 83, the sky 8, `/tiles/index.json`), no definition file among them. What
the activation can add is a file of one of the 25 new tile sets or a map of a new body. THE PAGE'S FETCHES,
COUNTED (section 7.3): NONE of either, in 19,958 requests of the app's page. The instrument for the whole figure exists since 4aada2e2:
tests/browser/app/coldstart.spec.ts (app-integration-1's: the production build on the local stack at
50 Mbit/s, by kind, `tiles/<set>` among the kinds).

**(c) The boot set by the pack tool only.** NOT MATERIAL: the tool's listing is the same 24 items and the
same pack object on both libraries (the builders' run; not repeated here). What IS material in it is request
bodies-activation-3, on either library: the first paint is counted without the entry chunk. app-integration-1's
580d7564 ("THE ENTRY IS A SMALL CHUNK (request bodies-activation-3)") has taken it up.

**The two lines the brief states and the builders name beside these:** "mission passes all gates" is 38 of 39
(the golden's two tile-identity lines: the user's consent to record them); "the terrain guard is green" holds
for 27 bodies on the lead's recorder's files (10 of 10 in this review's gate run).

### 7.3 The app's page at a home start, its fetches counted

The scratch spec, test 3: the app's own page (`/?scenario=lunar-direct&governor=off&mute=1&capturepill=0&
deterministic=1&paused=1`, the page of `sweep-app-pad`; pages of `bcd2ed4b`, the page server's unbundled
modules), every finished request of the page and its workers from the first load until the renderer is idle
and five seconds more (Playwright's `requestfinished`; LOOKED AT: `shots/app-pad.png`, the stack on the pad
between its masts, the sea's glitter, the launch panel with `TARGET Moon`, plane crossing T- 9:59, azimuth 099).

| What | Requests | |
|---|---|---|
| `/tiles/earth` | 16,988 | 12 of them the manifest, 2 `globals/albedoLowRes.png` (374,477 B), 1 `globals/cloudCoverage.png` |
| `/tiles/moon` | 1,657 | 11 the manifest, 2 `globals/albedo-lowres.png` (382,285 B) |
| `/tiles/index.json` | 3 | |
| **any other tile set** | **0** | not a manifest, not a map, not a tile of the 25 new terrain bodies |
| `/defs` | 248 | 741,607 B; the 32 body files among them |
| `/sky` | 8 | 134,504,095 B |
| `/assets` | 193 | 143,342,574 B |
| modules of the page server | 860 | |
| all | 19,958 | |

So: AT A HOME START THE PAGE ASKS FOR NOTHING OF A NEW BODY BUT ITS DEFINITION FILE. The sky probe's maps
are the Earth's and the Moon's and no other, as home-by-role says; what its "5 files" does not say is that
the page ASKS for each of the two maps TWICE (who asks the second time was not traced, and the browser's
cache may answer it). The bytes of the tiles are not stated here: 12,735 of the requests are the tile
workers' and Playwright gives them no size; tests/browser/app/coldstart.spec.ts is the instrument for bytes.

## 8. Checked and found sound

- The flight, the gate (section 1). The activation's data: `data/defs/bodies` at a08688f8 is the tree of
  `data/staged/bodies` at the gate's commit; 25 of 25 staged terrain sections and every staged render blob are
  in data/defs; nothing of data/defs or data/staged changed since.
- The session's frame on 32 bodies is the focus's sphere (`scripts/helioProbe.ts`: `body/earth` at
  qa-translunar and at 0.999 sphere radii; `body/sun` at once and `orbit/sun` after one step at 1.001; the
  craft 4.9 m from the origin there).
- In the home system the frame, the shine and the eclipses are the three-body ones (section 4).
- The map's rule and its anchors, on a flight to a sibling too (section 5).
- The kept green run, its SHA-256, the commit's shape, the guard's recorded text (section 6).
- The labs on the live 32 as far as flown: 58 of 58 of home-by-role's own lists, the eclipse and the
  planetshine among them (section 5.4). The app's page at a home start asks for no file of a new body but
  its definition (section 7.3). The reach table is the hand-off's to the cell (7.1). The provider's creation
  in a browser is within 1 % of the two-body call, the cache to the byte (7.2).
- The sim's own handling of the two layouts (bodySystem, the view's frame, the island's reference orbit):
  every branch on `rootId` read (section 3.1); the golden flight and the fifteen transfer flights of the gate
  run through them.

## 9. Not checked

- THE INTEGRATED BUDGET and tests/browser/integration (functional) were not flown again: the builders' runs of
  the morning (10 of 10 within 3 %; 52 of 58 with the five known reds and the canopy case's one-load state)
  are quoted as theirs.
- A THREE-BODY PICTURE beside the pictures of findings 1 and 2: the harness serves HEAD, which is 32 bodies.
  The control of finding 1 is the Moon itself on the same pages, of finding 2 the same camera with the craft
  inside the sphere; the three-body numbers of both are headless (the library of tools/bodies/reference/v1).
- The labs' browser directories beyond the lists of section 5.4; the Credits screen with its 53 entries
  (tests/browser/menu); tests/net and the server on 32 bodies (their owners' runs).
- A flight to a giant in the app: section 4's numbers there are the pure functions over simulated orbits.
- The ephemerides themselves (bodies-ephemeris's tolerances) and the transfer flights beyond their 15 of 15
  in the gate.
- Whether the planets' names in a home-system map (9i) are wanted: the lead's.
