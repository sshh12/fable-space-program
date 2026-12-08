# trailer-upstream: the trailer effort's bundle merged into main (running state)

STATE (always true): DONE 2026-12-07. Steps 1 to 4 committed (bugfixes, assets 88609907, tooling d519f8ec, footage
hooks 30443505, last code commit 3920aab0); golden flight unmoved; browser look done; image gate 28 of 33 (the five
are B36's, for the lead); final proof at-head of 3920aab0 below. Nothing of mine is uncommitted (other builders now
edit src/render/vehicle/parts/dock.ts, three of the new visual files and src/camera: theirs).

## Final proof (at-head of 3920aab0)

- `npm run typecheck` (tsconfig.json and tsconfig.node.json): clean.
- `npx vitest run tools/dev/boundaries.test.ts tests/unit/{app,camera,flight-ui,map-view,docking,vehicle,fakes,session,
  server,net,client}`: 194 files, 1474 passed, 4 skipped, 7 red, none of this merge:
  - tests/unit/net/wreckStream.test.ts :375, :506, :537 and tests/unit/net/transport.test.ts (the stand-alone proxy:
    "proxy exited 1"), tests/unit/server/headSnapshot.test.ts :26 (an export's own): the known ones.
  - tests/unit/fakes/deprecated.test.ts :963 - `src/app/menu.ts:894` (app-integration's 5153fc30, 2026-12-03).
  - tests/unit/client/docking.test.ts :406 `expect(st.enters).toBe(1)` got 3 - green at b038da90, red from d944acd5
    (universe-directory F16, "every pilot sits in her own craft") on; not in the files of this merge.
  - (tests/unit/client/pile.test.ts passed in both runs.)
Bundle: C:\dev\fable-trailer\out\trailer\upstream\ as of 2026-12-06 15:13 (report.json: no worktree file is newer;
not regenerated). Decisions: docs/qa/v2/trailer-platform-feedback.routing.md.

## Order and status

| Step | What | Status | Commits |
|---|---|---|---|
| 1 | bugfixes.diff: B01, B02 (reworked), B36, B28 | committed | c3585759 B01; f2c3ee13, 2f7c018d, 9c75d828 B02; 3fd395fb B36; d439242f B28 |
| 2 | assets.diff: docking hardware (moves the definitions' hash) | committed; look done; golden unmoved | 88609907 |
| 3 | tooling.diff: tools/footage | committed | d519f8ec |
| 4 | footage-hooks.diff (without the sky hunk) | committed | 30443505 |

B36 MOVES PIXELS OF THE IMAGE GATE (seen first by the core's first-frame round on d37618bc, docs/handoff/first-frame.md):
the countdown slot's fixed width (4.2em -> 6.6em) shifts the HUD orbit panel's two apsis lines sideways in
`sweep-hud-leo`, `sweep-separation-debris`, `sweep-rails-warp` and, within their tolerance's view, `sweep-map-translunar`
and `sweep-lunar-orbit`. Not re-recorded (the lead's act); told to the lead. MY OWN GATE (compare only, gpu-shared,
`BASELINE_ACTUAL_DIR=out/screens/trailer-upstream/baselines`, pages of ec24a75b which holds all four steps; Chrome
157 -> 158 printed on every line as before): 28 OF 33 CLEAN (26 exact at 0 pixels, `lunar-touchdown` and
`sweep-app-pad` within tolerance); THE SAME FIVE DIFFER, on every one of three loads: `sweep-hud-leo` 1,147 pixels,
`sweep-separation-debris` 1,137, `sweep-rails-warp` 1,146, `sweep-map-translunar` 0.124 % (mean 0.109 against 0.02),
`sweep-lunar-orbit` 0.122 %. sweep-hud-leo.diff.png looked at: only the two value lines of the orbit panel
(257.2 km, 181.0 km) moved sideways; nothing of the docking hardware or the hooks is in any picture (no reference
view shows a port; no flag is set).

## Notes as they come

- B01 (`src/camera/chaseRig.ts` groundRadius): the bundle's hunk applied by `git apply --include` (byte-identical,
  blob 7e7e0b3b). Test: tests/unit/camera/chase.test.ts 'the ground under the eye (B01 ...)': a rig over a body
  the provider does not hold (heightAt throws `TerrainNotLoadedError`) asks no height and keeps the eye its
  clearance above `elevationRange(id).max`; held, the provider's height. Red before the cure (the
  `TerrainNotLoadedError` from the frame's update), green after; 26 of 26 in the file.
- B02 REWORKED (the bundle's guess by vehicle, `missionRuleOf`, is NOT merged): CONTRACT, ADDITIVE:
  `SimSnapshot.missionScenarioId?: string | null` (src/core/contracts/sim.ts, beside `milestones`): the scenario
  whose rules the active craft's objectives keep; null without objectives; absent from a producer that does not
  state it (NetSession, hand-built snapshots: the UI then reads `scenario`'s rules, as before). Path:
  `ObjectivesObserver.scenarioId` (src/universe/objectives.ts) -> `LocalUniverseSession.blocks()` (one line in
  src/session/local.ts) -> `HostBlocks` / `SnapshotSource` -> `buildSnapshot` (copied only when stated). The fake
  session states its own scenario (tests/unit/fakes/fakeSession.test.ts: the field joins the opaque-id row).
  UI: `milestoneRuleOf` in src/ui/model.ts, used by `milestoneTitle` AND `milestoneSoiBody` (the second had the
  same lookup). Tests: tests/unit/flight-ui/displays.test.ts 'on the menu path names milestones from the mission
  ...' (red before: every title read "Milestone reached"); tests/unit/session/spawnMission.test.ts's flat case
  asserts the field through spawn (the universe's scenario beside the mission), a craft without one (null),
  attach back, and a session of the mission itself.
- B36: src/ui/hud/hudStyles.ts by `git apply --include` (byte-identical, blob bac01dec: the countdown slot
  `min-width: 6.6em` in both layouts). src/ui/model.ts BY HAND (the bundle's patch of that file also carries the
  B02 guess, not merged): `ORBIT_COUNTDOWN_MIN_REAL_SECONDS = 4` with ITS OWN doc comment ABOVE describeOrbit's
  (the bundle put it between describeOrbit's comment and the function, so it took that comment over: the
  feedback's 5.1 note); describeOrbit's comment names the rule. Tests: displays.test.ts 'shows no apsis
  countdowns while the time warp ...' (the limit exactly: shown; 0.1 % faster: both '—', the rest unchanged; the
  15-day orbit at x1e6 / x1e7 '—', at x1e5 shown; no period: no rule) and 'keeps the orbit panel's countdown slot
  one fixed width in both layouts' (both red before).
- B28 (not in the bundle; written here): `PilotDriver.startOrReport(mission, onRefused)` in src/app/pilot.ts - the
  frame loop's start: a mission `createMissionPilot` refuses (no target body) leaves the pilot disengaged and is
  reported ONCE per mission; src/app/game.ts calls it at both places (`&pilot=1` on the direct path, about line
  1215, and the menu path's hand-over) with `refusePilot`: `reportError` (= `__test.errors`) and a HUD note. The
  test API's `__test.pilot.start()` still throws to its caller (a test asked; it hears why). Test:
  tests/unit/app/pilot.test.ts (a target-less pad scenario: start throws, startOrReport three frames = one report,
  disengaged; then lunar-direct engages). The bundle's own suggestion of a target-less ascent pilot is not built.
- B02 FOLLOW-UP (9c75d828): the new field made tests/unit/client/conformance.test.ts red in 9 cases (NetSession
  against LocalSession, field by field) from f2c3ee13 until the table got its row (a NetSession has no objectives on
  the wire and leaves the optional field out). Found by the assets' candidate run, not by my first at-head run
  (which ran tests/unit/session and tests/unit/fakes only).
- ASSETS (step 2): assets.diff applied whole by `git apply` (blobs as the bundle's). THE DEFINITIONS' HASH MOVES
  99f378ec130e81af -> 68b519d6c1dd68f9 (hashLibrary at HEAD and at HEAD + the seven visual files). PINS: none in the
  tree - every expectation computes `hashLibrary(defs)` live (tests/net/server/five.test.ts:52 against the stack's
  server, which serves the same commit); the 16-hex hashes of tests/unit/sim-vessel/corpus/corpus.json and
  tests/unit/sim-island/fixtures/island-v1.json are what EARLIER builds wrote and stay. Found by running, on an
  export of HEAD + the ten files (scratchpad candidate.mjs, out/scratch/trailer-upstream/): tools/dev tests/unit/net
  tests/unit/server tests/unit/client tests/unit/sim-island tests/unit/sim-vessel tests/universe tests/unit/vehicle =
  200 files, 1898 passed, 7 skipped, 14 red: the 9 of B02 above (fixed) and the 5 known (wreckStream :375 :506
  :537, transport's stand-alone proxy, headSnapshot). No vehicle becomes presentable as a whole (each still has
  launcher or fairing parts without a visual): the Kestrel LF and the Atoll draw once those are gone.
- THE PETALS AND THE BOUNDS TEST (tests/unit/vehicle/parts.test.ts): CHOSEN - the bounds keep the mating plane and
  the test allows exactly the petals' declared height above it. Why: the part's top IS its mating plane, the
  dockingPort module's node, which contact and docking are made of (a sim field: never moved for a model), and the
  petals reach past it into the mated port's bore by design; raising yMax would move the sim. `reachAboveTop(def)`:
  0 for every part, the visual's `petalHeight` for a 'dock.port' (read from the file, no name in the test). The
  presentable-vehicles test uses it; a NEW case poses each port with a model in the first vehicle that carries it
  (no presentable vehicle carries one yet) and holds top = plane + petals (c 0.760 = 0.5 + 0.26, h 1.18 = 0.8 +
  0.38) and the radius within 5 %.
- FOUND AND NOT CHANGED (for fleet-models-pads, before these vehicles become presentable): posing EVERY part with a
  model against its bounds, the new models differ beyond 5 % elsewhere - atoll-core radius 3.249 m vs 2.2 (the
  antenna dish on its 0.9 m boom); dock-port-c / -h yMin -0.08 / -0.45 m vs 0 (the skirt below the base, into the
  part under it); rcs-quad-220 / -440 radius 0.226 vs 0.28 and yMin -0.015 vs 0 (the plate a hair under the base).
  Every older part with a model is within 5 %. The presentable-vehicles test will name these the day their
  vehicles are presentable.
- TOOLING (step 3): tooling.diff applied whole, then: trailerCam's `geoEveryMs` default 0 (the three places, and the
  header and trailer.mjs's key doc); `C.load` classes a key by the fields it has - a key with no rig field ({t},
  {t, fov}) takes the path's rig, a path with none is a chase path that holds the camera. Checked in a fake page
  (scratchpad camcheck.mjs, node vm): a map path beginning {t: 0} loads as 'map' (the bundle's threw "chase and map
  keys cannot be mixed"), a chase path with {t: 0, fov} loads, a real mix is still refused. footageBots.test.ts
  STAYS in tests/net/server (the unit suite collects *.test.ts under tools/, so tools/footage would have run it in
  every unit run) behind `describe.skipIf(process.env.FOOTAGE_BOTS !== '1')`, with five.test.ts's
  `expect(first.defsHash).toBe(hashLibrary(defs))` back; `NET=1 npx vitest run` of it: 1 skipped. trailer.mjs keeps
  the FFMPEG_DIR fallback path that tools/footage/edit.mjs already has.
- BROWSER LOOK (gpu-shared, the vehicle lab's ad-hoc spec, pages of d519f8ec = the assets committed): VEH_ADHOC with
  `vehicle=solstice-kestrel` / `solstice-atoll`, `scene=lowOrbit&place=space`, `only=` the spacecraft's parts that
  have a model (the Kestrel LF after its tower, adapter and fairing are gone; the Atoll without its adapter and
  fairing), `sunv=0.6,0.45,0.66&fov=45`. Four pictures, looked at, no page error, `notShown` 0:
  out/screens/vehicle/adhoc-trailer-upstream-kestrel-lf.png (the whole craft: capsule, port with three petals, the
  service module's radiators, two RCS quads in view), adhoc-trailer-upstream-kestrel-port.png (the type C port from
  above: collar, hooks in the trough, three petals, the bore and the hatch target), adhoc-trailer-upstream-atoll.png
  (the core: blankets, frames, solar panels, rails, a side port facing the camera, the forward port),
  adhoc-trailer-upstream-atoll-ports.png (the forward type H port with four petals and two side type C ports).
- GOLDEN FLIGHT after the assets (at-head of 88609907, `MISSION=1 ... at-head.mjs -- npx vitest run`: the npm
  script's runner names node_modules under the export and cannot run there): 38 of 39; the step count (596,915) and
  the state hash (d534fd6218d2189d) lines of full-mission.test.ts PASS; the one red is its line 526, the tile sets'
  identity (earth 2344143b520fd3c4 / moon 76a83c421fcae8c9 against the golden's f5e6ef420bda7cea / 597c5d666b132450),
  which waits for the user. Never run with MISSION_UPDATE_GOLDEN.
- FOOTAGE HOOKS (step 4): footage-hooks.diff by `git apply --include` for settings.ts, testHooks.ts, chaseRig.ts,
  camera/index.ts, mapRig.ts, contracts/testApi.ts, cinema.ts, cinema.test.ts; BY HAND for game.ts and pilot.ts (their
  hunks sit on B28's lines: `createPilotDriver(defs, sim, options?)`, `cinema` built after the features,
  `beforeRender` before `renderer.render`, `Game.setCinema`). NOT APPLIED: the hunk of src/render/sky/feature.ts (that
  file and flare.ts hold the change that waits for the user; not edited, stashed, reverted or committed). So
  `flareGain` is typed on this side (`CinemaSkyParts.flareGain?: number`, src/app/cinema.ts; no cast) and DOES
  NOTHING until the sky's line lands (`hood * flareGain`, with the field in `SkyParts`): said in cinema.ts. cinema.ts's
  header: presentation only, never the simulation, and the player-reachability question of the feedback's 5.2.
  cinema.test.ts: the three stale cases fixed (state has `minEv`, `ev`, `flareGain`; the rigs are told
  `minEv100` / `exposureCompensation`), the bundle's milestone case REMOVED (it tested the guess by vehicle that was
  not merged; B02's case is in displays.test.ts), two cases ADDED (the iris and the flare gain to null and back; the
  chase rig's ground camera: eye R + 120 m at 0 N 0 E, aimed at the vessel, the iris on the camera state, let go =
  the orbit to 1e-6 m). 11 of 11.
- MISS OF MINE, FIXED: the new port case of parts.test.ts searched `Object.values(defs.vehicles)` by a value from
  outside the definition (`p.def === def.id`), which tests/unit/fakes/deprecated.test.ts's rule `vehicles` refuses:
  red from 88609907 until the fix that takes the part snapshots of every vehicle by id
  (`Object.keys(defs.vehicles).map(referenceParts)`) and finds the port among them. Found by the final at-head run.
- Pre-existing red seen at the first at-head run (f2c3ee13, tests/unit/session + tests/unit/fakes: 363 of 364):
  tests/unit/fakes/deprecated.test.ts 'no file looks a vehicle definition up by a value' - `src/app/menu.ts:894:
  const vehicle = mission ? defs.vehicles[mission.vehicle] : undefined;`. Not of this merge (the feedback's 3.1
  saw it at 54fc4b81).
