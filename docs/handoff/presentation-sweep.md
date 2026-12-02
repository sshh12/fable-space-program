# presentation-sweep: hand-off (sub-wave 3.2; FINISHED in the third working context; the fix round after the independent review is section 9)

The one sweep over every presentation consumer (brief: `docs/WORK_PACKAGES_V2.json`, id `presentation-sweep`,
with its LEAD NOTES). Three working contexts: the first two did the snapshot consumers, the frame rebase, the
fake session and `createSession` (rows 1-11 below); the third did what was left: the tile-source seam, the
render core's additions for the menu (scrim, exposure hint, lens shift), the browser mission's first minutes,
and both gates on the final tree (`0685bd0`). Section 5 answers every acceptance line with what was
measured; section 1.3 says what is not done.

## 1. State of the sweep

Start: commit b076166 (the lead's contract step is 31e67fa; the tree before it is tagged
`pre-sweep-2026-11-16`). One commit per subsystem. `npm run typecheck` (both configurations) is clean on the
whole tree at 0685bd0.

### 1.1 Done and committed

| # | Commit | Subsystem | Image gate after it |
|---|---|---|---|
| 1 | 105b8f8 | The lead's work order: the 21 compile errors (binding table, HUD SAS row, MFD pages, chase rig, map marker tables, `setTarget(TargetRef)`, the default of `'ui.scrimRects'`, `pause` -> `flightMenu`, the selected target through one helper) | five `sweep-*` checkpoints, 0 pixels |
| 2 | 32203ca | The vessel feature: per-part state under the lineage key (`CraftSnapshot.parent`), engine mounts from the part list, no vehicle definition | eight checkpoints, 0 pixels |
| 3 | 1a93c40 | The HUD model: resource groups and labels from the parts, per craft | with row 4 |
| 4 | adbddff | `FakeSession` with the scenes of the shared universe, client stores, a conformance test per scene | (the fake Moon-centred: D7) |
| 5 | 311feed | Camera rigs, cockpit feature, seat names on the craft blocks; no active vessel in the view manager, map rig, listener | full set, 33 of 33 |
| 6 | 1c72140 | (second context from here) The access module moves to `src/core/access/snapshotAccess.ts` (the lead's answer to request 1). No boundary entry was needed: `src/core` is one area of `tools/dev/boundaries.test.ts` | not a pixel change |
| 7 | 3b80cfc | Pads: every reader through `padsOf` / `padOf` / `padLocationOf`; one runtime per pad in the site feature; a structure generator is given its pad; a ground survey per pad; the terrain's ground plans, the pad smoke, the effects' flat disc and the chase rig's trench per pad | FULL SET 33 of 33, the 30 exact at 0 pixels, first load, no OTHER STATE |
| 8 | 08efeb3 | `tick` -> `revisionOf`; no active vessel in the audio model, the effects and the labs; effects and audio key per-part state by the part key; `findEventPart`; unit tests on the keys | with row 9 |
| 9 | 22622c4 | Stage words, crew and fairing petal from the snapshot (`StageInfo.burnLabel`, `actionChutes`, `chuteEnvelopes`, `thrustVac`, `weightFlowVac`; `CraftCockpit.crew`; `PartSnapshot.panel`): `labelVehicleOf` is gone, no petal id is read or composed; the fake states the members through `describeStages` (its conformance test is green again) | FULL SET 33 of 33, the 30 exact at 0 pixels, no OTHER STATE (the HUD's stage tiles of `sweep-hud-leo`, `sweep-map-translunar`, `sweep-rails-warp`, `sweep-app-pad` to the pixel) |
| 10 | b46bf4d | Frame rebase: the render core, the vessel feature's ghosts and the view manager follow a replacement of the origin (`src/core/access/frameAccess.ts`); the origin test (`tests/browser/integration/origin.spec.ts`); request presentation-sweep-5 | with row 11 |
| 11 | 94a3e01 | `createSession` in `src/app` and the integration lab; `Sim` / `SimDebug` -> `LocalSession` / `SessionDebug` in every lab and test; the audio data's target path through the access module; the grep test `tests/unit/fakes/deprecated.test.ts` | FULL SET 33 of 33: section 3 |
| 12 | 4f882d7 | (third context from here) The tile-source seam: `WorkerInit.source: TileSourceSpec`, the worker and the feature call `createTileSource(spec)`, `TerrainFeatureOptions.tileSource`, the terrain lab's `&source=pack&packs=`; `tests/browser/terrain/source.spec.ts` | FULL SET 33 of 33, the 30 exact at 0 pixels, no OTHER STATE |
| 13 | 9c6d674 | The render core's additions: the UI scrim step, `CameraState.exposureHint`, `CameraState.lensShift`; RENDER_API section 19 (those three, the frame rebase, `readVelocity`, the tile source); `menu-core.spec.ts`, `scrim.perf.spec.ts` | with the final tree |
| 14 | e481a23 | The browser mission flies a part of the flight (`MISSION_UNTIL=<milestone>`) and reads a window's frame intervals before the reset that clears them | (a spec) |
| 15 | 0685bd0 | Requests 6 (terrain-render: ground plans for every pad) and 7 (the lead: `RenderContext` states the tile source) | (documents) |

Unit suites at 0685bd0: 83 files, 999 tests, all pass (the suites of section 8; 971 at the end of the second context). At 94a3e01 (`src/render src/ui src/input src/camera src/map src/audio src/core/fakes
src/core/access src/app`, `tests/unit/{atmosphere,audio,cockpit,flight-ui,map-view,ocean,render-core,sky,terrain-render,vehicle,vfx,camera,fakes}`,
`tools/dev/boundaries.test.ts`): 80 files, 971 tests, all pass.

### 1.2 The three items of the third context

**A. The tile-source seam: DONE** (scope 5; acceptance line 5; row 12). `WorkerInit` carries a
`TileSourceSpec`; the tile worker calls `createTileSource(msg.source)`; the terrain feature takes the spec as
an option (`tileSource`, default the plain files of `ctx.tilesUrl`: a normal page load asks for the same
URLs), builds its own main-thread source from it (manifests, the low-resolution colour map through
`TileSource.file`, the cover's land cover) and lists the sets the source serves (`listTileSets`: the dev
server's `index.json`, or the sets of the pack list). A tile job asks for all its reads in one turn (heights,
albedo, water mask, land cover and the tile's own night image), as the pack source batches. Evidence: section 3.

**B. The render core's additions: DONE** (scope 6; acceptance line 6, first half; row 13). RENDER_API section
19 is the reference. The scrim: 0.077 ms with four rectangles at 1440p, the same pass as before with none.
The exposure hint and the lens shift are honoured by the core and by every feature that culls or forms rays
by hand (the list is in RENDER_API 19.5). Evidence and pictures: section 3.

**C. The browser mission's first minutes on `createSession`: FLOWN** (acceptance line 6, second half; row
14): pad to max-q through the mission spec's own machinery, milestones in order, cheatCounter 0, the pictures
looked at. The spec as a whole exits red on three lines of app-integration's that are not this sweep's: the
main-thread frame p99 at lift-off (the same miss as in the full flight of 2026-11-13, before the sweep) and
one frame of 167 ms on the pad, which the frame-interval line reports for the first time because it was never
measured before (section 3).

### 1.3 Not done, and known limits

- **Eight lab specs failed on the tree of the third context; none was fixed there** (section 3). Six are the
  known failures of the tree before the sweep. Two failed in some runs only: a cloud test on a noise maximum,
  and the sweep's own origin test for the `leo` scene. THE ORIGIN TEST WAS REBUILT IN THE FIX ROUND (section 9,
  finding 6): its comparisons are exact now and it no longer has that failure.
- **The lens shift in `src/app/framing.ts`** (the app's test hooks `bodiesInFrame` / `groundSamples`): they
  project without a shift. No rig of the app states one today; the menu package that adds one adds it there.
- **The lens flare under a shift** places its ghosts about the centre of the FRAME, not about the shifted
  view axis (D17): a choice, stated in RENDER_API 19.5.
- (WITHDRAWN in the fix round: "thin geometry under a lens shift is lit differently". It was the test's
  artefact, a shift of half a blue-noise tile in the half-resolution passes: section 9, minor 11.)
- **The scrim's cost** as the third context left it (0.077 ms for any rectangle, whatever its area) is no
  longer the state of the tree: the render core's maintainer draws the scrim inside scissors since 8b93e39
  (review finding 12; RENDER_API 19.3 has the numbers of the tree as it is).
- **Three readers of tile-set FILES are not through the seam** (the clouds' coverage map, the sky probe's
  albedo, the labs' stand-in planet read `ctx.tilesUrl`): request `presentation-sweep-7`. The integrated app
  therefore still needs the plain files beside the packs; the terrain itself does not.
- **The app and the integration lab still create their height authority and the terrain feature on the fetch
  default** (`src/app/game.ts:182`, `labs/integration/main.ts:397`): choosing a pack spec from the endpoint
  document and the boot pack is the shell's (app-integration-2 / shell-menu). `WorkerInit` has no boot pack:
  a worker's pack source reads the boot pack's tiles from the network or the shared OPFS cache.
- **`MAX_SITES = 4` ground plans per body** (D10): request `presentation-sweep-6`.
- **An uncommitted `tests/unit/fakes/originProbe.scratch.test.ts`** named in the third context's brief was
  not in the tree when that context began (`ls tests/unit/fakes`: `deprecated.test.ts`, `fakeSession.test.ts`,
  `frameAccess.test.ts`; `git status` clean of it): nothing to commit or remove.

## 2. Decisions taken, and why

- **D1. One access module for what several presentation packages read of a snapshot**, now
  `src/core/access/snapshotAccess.ts` (the lead's decision on request 1). It is the one file outside the
  simulation that reads `Readouts.targetBodyId`, `.targetClosestApproach` and `SimSnapshot.tick`. Beside it,
  `src/core/access/frameAccess.ts` has what a holder of ROOT positions needs (D8).
- **D2. `targetOf(readouts)` returns a `TargetView`**, the part of `TargetReadout` the deprecated pair can
  state; a `TargetReadout` is assignable to it. At the tighten a call site changes `targetOf(r)` to `r.target`.
- **D3. Keys of the v2 actions**: `flightMenu` Esc and P, `cycleTarget` B, `toggleRoster` O, `acceptPrompt` Y,
  `openQuickComms` Enter, `dockingView` on `Equal` (accepted by the lead; V is the next couch), the three SAS
  holds against a target on `Semicolon`, `Quote`, `Backslash`. The retired `pause` is named once, as a type
  (`RetiredButtonAction` in `src/input/bindings.ts`).
- **D4. The HUD's SAS row** has the three target holds as buttons hidden unless the session lists them;
  the MFD paints `target` and `docking` as pages outside the page cycle (`MFD_TARGET_PAGES`). Not seen in a
  browser yet: no session offers them before wave 4.
- **D5. Engine mounts from the part list** (`engineMounts`, `tests/unit/vehicle/mounts.test.ts`).
- **D6. No vehicle definition is looked up by a runtime id any more.** The words about a stage, the crew by
  seat and the fairing petal are snapshot fields (the lead's commit 7df28d3): `stageBurnLabel(s, i)`,
  `stageActionWords(s, i)`, `stageAcceleration(s, i)` and `describeChuteEnvelope(s, defs)` of
  `src/ui/model.ts` read `StageInfo`; `seatName` reads `CraftCockpit.crew`; `fairingPanelOf` is
  `part.panel?.index`; the effects find the first petal of a `fairingJettisoned` event among the event's new
  vessels (`panel.index === 0`). A session that does not state the words says less (the stage's label, the
  bare action kinds, the thrust-to-weight figure), as before for an unknown design. The fake states them
  with `describeStages` of the vehicle it is published as, and WITH THEM THAT VEHICLE'S ACTION KINDS (the two
  lists are parallel); a fake of no vehicle states the neutral values and `actionKinds: ['engine']` as before.
  The flight-ui lab vehicle does the same in `tagLabVehicle` (`vehicleStaging`: the whole stack of the lab
  vehicle over the figures of the stages the fake reports).
- **D7 / D8. The origin of ROOT positions.** The renderer is origin-agnostic TO THE BIT: the same frame
  handed to it about the root body and, translated exactly, about the Moon gives 0 differing pixels in all
  four lunar checkpoints (`origin.spec.ts`, section 3). What the first context measured (12,279 pixels in
  `lunar-surface-cockpit`) is not the renderer: a frame COMPUTED about the other origin has other numbers. A
  position 384,000 km from the origin lies on a float64 grid of 6e-8 m, so `vessel.rRoot + offset` puts the
  camera up to 3e-8 m elsewhere relative to the vessel (measured 1.1e-8 to 2.9e-8 m); that carries float32
  values on the GPU over a rounding step and with them isolated samples (edge coverage in one frame of the
  jitter sequence, a stochastic shadow tap). Nothing was there to fix in the renderer; v1's far origin is
  the coarser input and the session's origin the better one. `createFakeSim` (the labs' fake) therefore
  still states ROOT about the root body, because one exact lab picture would move with the origin: request
  `presentation-sweep-5` puts the choice to the lead with the pictures and the difference maps.
- **D9. A rebase is applied as of the time a position was taken** (`rebaseHeldAt`): `FrameRebase` is the old
  origin in the new frame at the time of the snapshot that carries it, and the two origins move against each
  other (1 km/s for the Earth and the Moon), so a position of one frame ago moved with the offset of now is
  16 m off. The core reads `prevSnapshot` and `prevCamera` in the new frame that way; `prevEyeOffset` and
  `frame.prevSnapshot` are then what they would be had the origin always been the new one. (Per-object motion
  vectors never needed it: they are differences inside one frame each.) A frame that cannot be reached from
  the one a holder last saw (the epoch went backwards: another session; or the history no longer describes
  the held epoch) is `'drop'` in `observeFrame`: a new history, never an exception in a frame.
  Holders found and done: the render core (`prevSnapshot`, `prevCamera`), the vessel feature (ghosts: ROOT
  position and velocity of a vessel that left the snapshot), the view manager (`last` and its snapshot, from
  which a rig is activated and a blend starts). Looked at and holding nothing in ROOT across frames: the
  chase rig (directions and angles), the cockpit rig, the map rig (its focus is an id), the map scene (built
  from the snapshot and the camera of one frame), the effects (the effect domain is body-relative), the
  shadows (anchor coordinates of a body or a vessel), terrain, ocean, atmosphere, sky.
- **D10. Pads.** One runtime per pad in the site feature (its frame at the pad's resolved coordinates, its
  arm state from the vessel on THAT pad). `SiteFeature.state(siteId, padId?)`: absent = the first pad;
  `override(siteId, patch, padId?)`: absent = every pad of the site. A ground survey per pad: the first pad's
  is `survey` of the section `visuals/sites/<siteId>` (as today), another pad's is `pads[<pad id>].survey` of
  the same section; a pad with structures and no survey throws, as a site did. KNOWN LIMIT: the terrain's
  material uniform holds `MAX_SITES = 4` ground plans per body; the fifth pad of a body onwards gets no
  hardstand plan (a site of 9 or 16 pads needs the uniform's layout changed: not done, it moves no pixel
  today). No file under `data/defs/sites` changed.
- **D11. No active vessel.** The audio model is silent but for the UI bus (the listener is "the camera, in no
  air": every source is placed about the active vessel); the effects ride with the vessel the camera
  follows, else the nearest; labs take the fake's one vessel. A spectator's mix is a later package's.
- **D12. Keys of per-part state in effects and audio**: `<vessel id>|<part key>|...` (RCS jet clusters,
  canopies, engine histories of the audio model). The vessel id stays in the key, so nothing carries over a
  separation that did not before; two craft of one vehicle in a vessel no longer share a key. Engine plume
  clusters were keyed by vessel, plume look and part definition "by design" until the review (finding 4):
  that merged the engines of two craft of one vehicle into one jet. The craft is in the key now, whenever a
  vessel's parts are of several craft (section 9).
- **D13. `findEventPart(snapshot, id, event?)`** (the event since the fix round, finding 5: the vessels the
  event names are searched first, and an instance id is searched nowhere else): an event names a part by instance id or by part key; a part that
  left with a piece in the same tick answers to the key of every craft up its line of descent
  (`CraftSnapshot.parent`): keys are composed and compared, never taken apart.
- **D14. The audio data names `readouts.targetBodyId` as a click watch** (`data/defs/audio/ui.json`, not
  this package's): `readSnapshotPath` answers that path through `targetBodyOf` and the new path
  `readouts.target` with a comparable string, so the data can switch at the tighten without code.
- **A finding while the gate ran** (first context): the gate's page server serves the WORKING TREE. Do not
  edit `src` or `labs` while a gate or a lab spec runs.
- **D15. The tile source is an option of the terrain feature, not a field of the context.** `RenderContext`
  is the lead's; the feature's default is built from `ctx.tilesUrl`. The spec is handed to a worker with
  absolute URLs (a worker resolves a relative URL against its own script). `listTileSets` reads the pack list
  a second time (7 kB) rather than reaching into the pack source for its sets.
- **D16. The scrim reads the bloom's DOWN chain, the widest six levels, and `blur` is relative to the frame.**
  The chain's level count follows the frame height, so indexing from its wide end makes a blur as wide in the
  frame at every resolution. Each level is read through a four-tap tent (a 12-row level sampled bilinearly
  shows its texel grid). The scrim is applied before the display transform, so a backdrop is toned and
  dithered like the scene. `packScrimRects` refuses a ninth rectangle instead of dropping it.
- **D17. A lens shift is a shift lens:** the projection's z column carries it as it carries the jitter, in
  both matrices; `cameraForward` stays the view axis and the tangents stay the field of view. One new chunk
  function, `ndcRay(ndc)`, is the only place a ray is formed from a frame position (`viewRay`, the TAA's sky
  reprojection and the two cloud rays go through it); one helper, `frustumTangents`, gives every culling
  test its four sides. `FrameUniforms` grew by one vec4 (`lensShift`, after `jitter`). The flare's ghosts
  mirror about the frame centre: with a shifted axis they would leave the frame on the side the menu panel is.
  Without a shift every one of these paths computes what it computed before, to the bit (the image gate).
- **D18. An exposure hint replaces the meter's target, linearly in EV at the rig's rate;** the meter keeps
  reading so that the exposure has somewhere to go when the hint ends. `exposureCompensation` and `minEv100`
  do not apply under a hint. A frame-exact capture with a hint holds the hint's target. The view manager hands
  on the hint of the view a blend goes to, and blends the lens shift.
- **D19. A part of the mission is the mission spec with `MISSION_UNTIL`,** not a second spec: one machinery.
  Its record and pictures have their own names, so the whole flight's files are not overwritten.

## 3. The gates, as run

**Reference images** (`node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional`),
the full set each time:

| On commit | Result |
|---|---|
| 3b80cfc (pads) | PASSED 33 of 33; the 30 exact at 0 pixels on the first load; no OTHER STATE line; `lunar-touchdown` mean 0.0000 max 1; `shoreline` mean 0.0010 max 3; `sweep-lunar-orbit` mean 0.0000 max 1 |
| 22622c4 (keys; snapshot words) | PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line; `lunar-touchdown` mean 0.0007, p99.9 1, max 6; `shoreline` mean 0.0010 max 3; `sweep-lunar-orbit` mean 0.0000 max 1 |
| 94a3e01 (rebase; createSession) | PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line; `lunar-touchdown` mean 0.0009, p99.9 1, max 6; `shoreline` mean 0.0010, p99.9 1, max 3; `sweep-lunar-orbit` (now drawn about the Moon by the real session) mean 0.0000, p99.9 0, max 4, 0.001 % of the pixels (tolerance 0.02 / 1) |
| 4f882d7 (the tile-source seam) | PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line; `lunar-touchdown` mean 0.0011, p99.9 1, max 11; `shoreline` mean 0.0010, p99.9 1, max 3; `sweep-lunar-orbit` mean 0.0000, max 4, 0.001 % of the pixels |
| 0685bd0 (THE FINAL TREE: scrim, exposure hint, lens shift) | PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line; `lunar-touchdown` mean 0.0009, p99.9 1, max 6; `shoreline` mean 0.0010, p99.9 1, max 3; `sweep-lunar-orbit` mean 0.0000, max 4, 0.001 % of the pixels |

No OTHER STATE line occurred in either full run of the third context (on 4f882d7 and on 0685bd0): there is none to hand to the lead.

No OTHER STATE line occurred in any of the three runs of the second context. (The one of the first context:
`pad-noon`, load 1 of 3, 1440 pixels by up to 3 levels, the far sea's known second state, request lead-9.)

**The origin test** (`tests/browser/integration/origin.spec.ts`, on b46bf4d; 7 tests, all pass):

| Frame | Translated exactly to the Moon | Computed about the Moon | Camera relative to the vessel |
|---|---|---|---|
| `lunar-terminator-5000km` | 0 pixels | 0 pixels | 1.09e-8 m |
| `lunar-orbit-low-sun` | 0 pixels | 0 pixels | 2.73e-8 m |
| `lunar-surface-cockpit` | 0 pixels | 12,279 pixels, up to 17 levels, mean 0.0074, p99.9 1 | 1.60e-8 m |
| `lunar-touchdown` (not exact: its loads differ) | 0 pixels (1,706 pixels up to 5 levels in another run) | 8,379 pixels, up to 10 levels, mean 0.0070, p99.9 2 | 2.88e-8 m |

A replacement of the origin between two frames (`__integration.setRenderRoot`, the frame that carries the new
epoch against the same frame of a run without it; frames stepped by hand from a frame index that is a
multiple of 64, exposure fixed):

| Scene | Two control runs | Replaced against control | Velocity target, max (control) | The eye over the frame (control) |
|---|---|---|---|---|
| `sea` (2 m above the water, origin to the Moon) | 28,127 px, up to 4, mean 0.0123 | 28,133 px, up to 4, mean 0.0123 | 4.609e-3 (4.609e-3) | 15.79 m (7.67 m) |
| `leo` (origin to the Moon) | 99,823 px, up to 12, mean 0.0582 | 107,646 px, up to 13, mean 0.0626 | 4.008e-4 (4.008e-4) | 142.30 m (129.81 m) |
| `lunar-orbit` (root body to the Moon) | 29 px, up to 2 | 34 px, up to 2 (0 pixels in an earlier run) | 1.146e-4 (1.146e-4) | 27.23 m (20.02 m) |

No step: the replaced frame differs from the control as two controls differ from each other. No
motion-vector spike: the velocity target is the control's. The eye's and the vessel's displacement over the
frame differ from the control's by what the two origins move against each other in 1/60 s, as they must.
SENSITIVITY: with the core's rebase switched off for one run, the same test failed with "the eye moved
384,399,018.52 m (control 20.02 m)"; pictures and velocity did not change, because nothing drawn today
reads `prevEyeOffset` without a better source (the ocean has its own previous reference).

**The tile-source seam** (`tests/browser/terrain/source.spec.ts` inside the local stack, on 4f882d7 and again on the final tree 0685bd0 with the same result):
each view captured frame-exactly through a `fetch` spec and, on a fresh page, through a `pack` spec.

| View | fetch against pack |
|---|---|
| `earth-leo-hawaii`, `earth-leo-nadir-night` (the night lights), `earth-10km`, `pad-30m` (cover, rocks, the ground plan) | 0 pixels differ in each |
| `moon-terminator-5000km`, `moon-2km`, `moon-standing` | 0 pixels differ in each |

Earth: 19,765 plain tile files through fetch; through pack 7,722 pack requests, 9 reads of the pack list and
NO plain tile file. Moon: 8,718 files; 3,526 pack requests. No error on either page; no incomplete bake, no
tile given up. The pictures were looked at (`out/screens/presentation-sweep/source-*.png`).

**The render core's additions** (`tests/browser/integration/menu-core.spec.ts`, the integration lab's pad at
noon, 1280 x 720, 3 tests, all pass; pictures `out/screens/presentation-sweep/menu-core/`, looked at):

| What | Measured |
|---|---|
| Scrim, four rectangles | 519,396 pixels changed inside them, 0 outside; a rectangle of opacity 0: 0 pixels; rectangles taken away: the first picture to the bit |
| blur 0.6, dim 0.5 | mean luma 93.6 -> 63.5; detail (mean step between neighbours) 3.72 -> 0.52 |
| blur 0.3, dim 1 | 138.1 -> 137.9; detail 0.94 -> 0.52 |
| blur 1, dim 0.7 | 85.6 -> 73.9; detail 5.66 -> 0.51 |
| blur 0.6, dim 0.5, opacity 0.5 | 93.6 -> 82.9; detail 11.96 -> 7.39 |
| Exposure hint, +2 EV at 1 EV/s | metered 14.576; 15.576 after 60 frames, 16.576 after 120, held; the meter's own target meanwhile 14.576; mean luma 42.7 at the hint's target, 98.2 back on the meter; rate 0 holds; a frame-exact capture with the hint is at the hint's target |
| Lens shift 128 x 64 px, depth | of the 755,056 pixels both frames show, 4 (0.001 %) differ by more than a thousandth from the unshifted frame moved by 128 x 64 px (against the pixel beside the right one: 9.4 %) |
| Lens shift, picture | 51.4 % of those pixels the same to the bit; mean difference 1.10 levels (one pixel off: 6.01); 2.41 % by more than 8 levels, all on thin things (lattice towers, the fence, bushes, cloud edges); the lit scene before the resolve differs by more than a twentieth in 5.31 % |
| Lens shift, the strips brought in | 0 black pixels; mean luma 112.0 (left) and 105.7 (bottom) against 114.5 |

**The scrim's cost** (`tests/browser/render-core/scrim.perf.spec.ts`, perf project, 2560 x 1440, the GPU under a
7 ms ballast, 8 alternating windows of 180 frames per series; every window of a series gave the same median
to a microsecond):

| `core.tonemap` | GPU ms |
|---|---|
| no rectangle | 0.0322 |
| four rectangles (57 % of the frame) | 0.1093: the scrim costs 0.0770 (line: 0.1) |
| one rectangle of no area | 0.1040 |
| no rectangle again | 0.0322 |

**The browser mission's first minutes** (`MISSION_UNTIL=MAX_Q ... --project=mission`, the integrated app on
`createSession`, 2560 x 1440, 1.1 minutes of flight; flown twice, the second time with the frame intervals
read): LIFTOFF and MAX_Q in order; both picture stops reached; cheatCounter 0 at each milestone and at the
end; pad start, crew alive, no incomplete terrain query, `window.__test.errors` empty; lift-off surface speed
0.017 m/s, inertial 439.3 m/s (gate < 0.1; 439 +/- 2); max-q 28.35 kPa at 11.0 km (gate 20-40 kPa). The three
pictures (`out/screens/mission/until-max-q-0[0-2]-*.png`: the pad, the lift-off in its smoke, the stack over
the cloud deck at 14.9 km with the HUD's stage tiles) were looked at.

| Phase | GPU p50 / p99 (line 11) | main thread p50 / p99 (line 6) | frame intervals |
|---|---|---|---|
| prelaunch | 5.64 / 6.15 | 3.56 / 4.37 | median 16.700 ms; ONE frame of 166.7 ms in 2,101 |
| ignition | 6.36 / 6.88 | 4.09 / 6.44 | median 16.700; none dropped |
| vertical | 6.10 / 6.96 | 6.31 / 11.64 | median 16.700; none dropped |
| pitchProgramme | 4.64 / 5.33 | 4.26 / 7.88 | median 16.700; none dropped |

THE SPEC EXITS RED on its soft lines: the main-thread p99 of ignition, vertical and pitchProgramme, and the
one long frame on the pad. Not the sweep's as far as it can be told: the full flight of 2026-11-13, before
the sweep (`out/mission/browser-mission.json`), had 7.36, 12.49 and 8.07 ms in the same three phases. The
frame of 167 ms has no earlier measurement to compare with: until this context the spec read the intervals
after the reset that clears them, so every window was empty (fixed in row 14). FOR THE LEAD: the whole
flight will now judge the frame-interval line for the first time.

**Budget gate** (`BUDGET_COMPARE=1 ... budget.perf.spec.ts --project=perf`) on 0685bd0, the final tree:

| Row | Summed GPU time against the recorded | Packages the gate names as moved |
|---|---|---|
| pad lift-off | 6.10 ms against 6.17 (-1.2 %) | vfx 0.829 -> 0.800 |
| ascent 10-40 km | 3.36 against 3.40 (-1.3 %) | |
| LEO | 3.11 against 3.04 (+2.5 %) | core 0.683 -> 0.785 |
| LEO cockpit | 3.44 against 3.57 (-3.9 %) | terrain 1.056 -> 0.927 |
| lunar descent | 3.40 against 3.42 (-0.7 %) | |
| reentry | 2.93 against 3.02 (-3.1 %) | core 0.863 -> 0.763 |
| splashdown | 5.42 against 5.66 (-4.3 %) | vfx 0.259 -> 0.041 (the finding of the second context: not the sweep's) |
| stony ground (whole frame) | 6.04 against 6.26 (-3.5 %) | atmosphere 1.515 -> 1.345 |
| among kiawe (whole frame) | 5.47 against 5.60 (-2.3 %) | core 0.729 -> 0.705, ocean 0.262 -> 0.164 |
| thickets from 120 m (whole frame) | 6.35 against 6.65 (-4.5 %) | core 0.967 -> 0.731 |

All ten rows pass (10 passed, 10.1 min; nothing else of this package running; the user's two servers were up). No row rose by more than 3 %. The core's time moves by a tenth of a millisecond between runs of one tree in both directions (LEO +0.10, reentry -0.10, thickets -0.24 here; lunar descent 0.846 and 0.757 in two runs of 94a3e01), and the scrim cannot be in it: with no rectangle the whole tonemap pass is 0.032 ms at 1440p. The two LEO rows run once more straight after: LEO 3.03 ms against 3.04 (-0.0 %), no package named as moved; LEO cockpit 3.48 against 3.57 (-2.8 %).

On 94a3e01 (the second context; nothing else of this package running): every row within 3 % of the recorded sum.

| Row | Summed GPU time against the recorded | |
|---|---|---|
| pad lift-off | 6.02 ms against 6.17 (-2.5 %) | |
| ascent 10-40 km | 3.38 against 3.40 (-0.7 %) | |
| LEO | 3.01 against 3.04 (-0.7 %) | |
| LEO cockpit | 3.59 against 3.57 (+0.3 %) | |
| lunar descent | 3.54 against 3.42 (+3.5 %) in the first run; run again twice as the rule says: 3.40 (-0.7 %) and 3.39 (-1.1 %) | over by load once |
| reentry | 3.02 against 3.02 (+0.1 %) | |
| splashdown | 5.41 against 5.66 (-4.5 %) | the effects cost 0.041 ms where 0.259 was recorded |
| stony ground (whole frame) | 6.07 against 6.26 (-3.0 %) | |
| among kiawe (whole frame) | 5.36 against 5.60 (-4.3 %) | |
| thickets from 120 m (whole frame) | 6.50 against 6.65 (-2.2 %) | |

FOR THE LEAD: the effects' 0.259 -> 0.041 ms in `splashdown` is NOT this sweep's. The same row on the export
of `pre-sweep-2026-11-16` gives 0.041 ms too (5.45 ms against 5.66, -3.7 %; lunar descent there 3.41, -0.3 %):
the baseline was recorded on 9a873e0 (2026-11-13), and something between that commit and the tag stopped the
effects from drawing what they drew in that scene (or made it free). Worth a look by the effects' owner.

**Lab specs on the final tree** (0685bd0; one directory at a time through the GPU gate): 492 passed, 8 failed, 4 skipped, in 2 h 28 min.

| Directory | Passed | Failed |
|---|---|---|
| flight-ui | 94 | 1 |
| cockpit | 41 | 0 |
| map-view | 28 | 0 |
| vehicle | 15 (1 skipped) | 0 |
| vfx | 39 | 1 |
| audio | 18 | 0 |
| app (the integrated app on `createSession`) | 10 | 0 |
| integration (with `origin.spec.ts` and `menu-core.spec.ts`) | 47 | 6 |
| render-core | 42 | 0 |
| terrain | 22 (2 skipped: `source.spec.ts` runs inside the stack, where it passed) | 0 |
| sky | 33 | 0 |
| ocean | 42 | 0 |
| atmosphere | 61 (1 skipped) | 0 |

SIX of the eight are six of the eight of 94a3e01 with their numbers (`cockpit-lowOrbit-4k` mostly black 0.050;
`inside-cloud-t6-day` 5; aerial perspective 0.1279; 30 views with a line; correlation 0.652; forward against
deferred water 0.0523, which is 0.0518 or 0.0522 from run to run on this tree and in the second context's logs
alike). The other two of 94a3e01 passed this time (`shadows.spec.ts` (c) 5000 km, the test with two states;
`ocean/screens.spec.ts` midday, the page load that had timed out). TWO TESTS FAILED THAT HAD NOT, both in
`integration`, both run three more times each afterwards:

| Failed test | In the full run | Three more runs | What it is |
|---|---|---|---|
| `clouds.spec.ts` "(b) above an overcast deck of the real cloud map, plume and trail are hidden from the pad camera" | the largest change of any pixel from the pad 1.222 % of the mean luminance; the line is 1 % + 4 x the repeat noise = 1.122 % | passed 3 of 3: 0.911, 0.866, 0.838 % | The maximum over a frame of a noisy difference (the scene is a launch in flight, not a frozen frame: 32 to 35 trail segments from run to run); 0.907 % in the second context's run. One run in four over its line here. Not traced to a change; the cloud shaders compute what they computed (30 exact reference images at 0 pixels) |
| `origin.spec.ts` "leo: a replacement of the origin between two frames leaves no step and no motion-vector spike" (THE SWEEP'S OWN TEST) | failed on its PRECONDITION: two control runs, without any replacement, differ by 154,151 pixels, up to 49 levels, 99.9th percentile 10 (the line for a meaningful comparison is 4) | passed 2 of 3 (controls 89,448 px / p99.9 3 and 96,578 px / 3; replaced against control 19,252 px, velocity target equal to the control's); failed once more the same way (158,739 px, p99.9 10) | The `leo` scene has a second state between two loads of one page, in which the test cannot compare anything. Not new: of the five runs in the second context's logs (on b46bf4d) one had it (202,054 px, up to 68 levels, p99.9 9). 2 of 4 runs here, 1 of 5 there: too few to say the rate changed. When the controls agree the test passes. The `sea` and `lunar-orbit` scenes and the four frames of part 1 passed in the full run. A finding for the visual close-out (what in the LEO view has two states), and a weakness of the test: it should take another control pair instead of failing |

**Lab specs on 94a3e01** (the second context; `npx playwright test tests/browser/<dir> --project=functional`, one directory at a time through
the GPU gate; 2 h 10 min in all): 489 passed, 8 failed, 2 skipped. NONE OF THE EIGHT IS THE
SWEEP'S: the eight tests were run on an export of the tag `pre-sweep-2026-11-16` (`git archive` into the
scratch directory, the tiles linked in) and once more on this tree.

| Directory | Passed | Failed |
|---|---|---|
| flight-ui | 94 | 1 |
| cockpit | 41 | 0 |
| map-view | 28 | 0 |
| vehicle | 15 (1 skipped) | 0 |
| vfx | 39 | 1 |
| audio | 18 | 0 |
| app (the integrated app on `createSession`) | 10 | 0 |
| integration (with `origin.spec.ts`) | 45 | 5 |
| render-core | 42 | 0 |
| terrain | 22 | 0 |
| sky | 33 | 0 |
| ocean | 41 | 1 |
| atmosphere | 61 (1 skipped) | 0 |

| Failed test | This tree | The pre-sweep tree |
|---|---|---|
| `flight-ui/screens.spec.ts` "flight-ui screenshots 4k › cockpit view" | `cockpit-lowOrbit-4k: mostly black (0.050)` | the same, 0.050 |
| `vfx/matrix.spec.ts` "lift-off from a chase camera at 150 m" | `inside-cloud-t6-day: a real image`: 5, expected > 6 | the same, 5 |
| `integration/clouds.spec.ts` "(b) a plume and trail 50 km away take aerial perspective" | 0.1279, expected < 0.06 | the same, 0.1279 |
| `integration/terrain.spec.ts` "(d) no line along the regional coverage boundary of earth" | 30 views with a line | the same, 30 |
| `integration/terrain.spec.ts` "(e) image decode: the land of a coastal albedo tile" | correlation 0.652, expected > 0.7 | the same, 0.652 |
| `integration/water.spec.ts` "(a) at fadeStart the forward water equals the deferred sheet" (6000 m up, heading 120) | 0.0518, expected < 0.02 | the same, 0.0518 |
| `integration/shadows.spec.ts` "(c) the lunar terminator from 5000 km shows crater shadows" | "shadows only darken" 0.0830, expected < 0.002; PASSED on the second run | the same failure, 0.0830 (a test with two states on both trees) |
| `ocean/screens.spec.ts` "ocean screenshot: midday" | the page did not initialise within 60 s (the first test of its file); PASSED on the second run (15.7 s) | passed (15.8 s) |

Six of them fail on the tree as it stood before the sweep with the same numbers to the last digit, one has
two states on both trees, one was a page load that timed out once. They are findings for the visual
close-out, not for this package.

## 4. Public API added or changed (exact signatures)

```ts
// src/core/access/snapshotAccess.ts (was src/core/fakes/snapshotAccess.ts)
revisionOf(snapshot: SimSnapshot): number
interface TargetView { ref: TargetRef; relativeInclination: number | null; closestApproaches: readonly { ut: number; distance: number; relSpeed?: number }[] }
targetOf(readouts: Readouts): TargetView | null
targetBodyOf(readouts: Readouts): string | null
targetNameOf(snapshot: SimSnapshot, defs: DefLibrary): string | null
bodyTarget(bodyId: string): TargetRef
activeVesselOf(snapshot: SimSnapshot): VesselSnapshot | null
craftsOf(vessel: VesselSnapshot): readonly CraftSnapshot[]
craftOf(vessel: VesselSnapshot, craftId: string): CraftSnapshot | null
craftIdOf(vessel: VesselSnapshot, part: PartSnapshot): string
parentOf(craft: CraftSnapshot): string | null
partKeyOf(vessel: VesselSnapshot, part: PartSnapshot): string          // `craftId/instanceId`
partKey(craftId: string, instanceId: string): string
eventPartOf(vessel: VesselSnapshot, eventPartId: string): PartSnapshot | null
findEventPart(snapshot: SimSnapshot, eventPartId: string): { vessel: VesselSnapshot; part: PartSnapshot } | null   // NEW
interface CabinRef { craft: CraftSnapshot; part: PartSnapshot; cockpitId: string; cameraSeat: string | null }
cabinOf(vessel: VesselSnapshot): CabinRef | null
class CraftLineage { rootOf(snapshot, craftId): string; knownRootOf(craftId): string; keyOf(snapshot, vessel, part): string; knownKeyOf(craftId, instanceId): string; clear(): void }
// labelVehicleOf is GONE.

// src/core/access/frameAccess.ts (NEW)
type FrameChange = { kind: 'same' } | { kind: 'rebase'; rebase: FrameRebase } | { kind: 'drop' }
observeFrame(tracker: FrameEpochTracker, frame: FrameEpoch | undefined): FrameChange   // never throws
rebaseHeldAt(rebase: FrameRebase, age: number): FrameRebase                             // offset - velocity * age
rebaseSnapshot(snapshot: SimSnapshot, rebase: FrameRebase): SimSnapshot                 // bodies, vessels, explosion events

// src/core/fakes
createFakeSession(defs, opts: FakeSessionOptions): FakeSession   // render root: the focus body; states StageInfo words, cockpit.crew, panel: null
createFakeSim(defs, opts: FakeSimOptions): LocalSession           // render root: the library's root body unless opts.renderRoot says otherwise (request 5)

// src/render/core
CoreRenderer.readVelocity(): Promise<{ width: number; height: number; data: Float32Array }>   // RT3, two floats per pixel
// render(): prevSnapshot / prevCamera are rebased at a new frame epoch (see D9); frame.prevEyeOffset follows.
// src/render/core/lab
translateFrame(snapshot: SimSnapshot, camera: CameraState, bodyId: string): { snapshot: SimSnapshot; camera: CameraState }
// createLabApp: ?frameorigin=<body id> hands the renderer the translated frame.

// src/render/vehicle
interface SiteFeature { siteIds(): string[]; padIds(siteId: string): string[]; state(siteId: string, padId?: string): SiteState | undefined; override(siteId: string, patch: Partial<SiteState> | null, padId?: string): void }
interface SiteStats { sites: number; pads: number; ... }
SiteFeatureOptions.padElevation?: (site: LaunchSiteDef, pad: PadDef) => number
SiteFeatureOptions.groundHeight?: (site: LaunchSiteDef, east: number, north: number, pad: PadDef) => number
generateStructure(defs, site, model, params, placement?, ground?: GroundField, pad?: PadDef): SiteVisual   // pad absent = the first
interface SiteGenContext { params; site; pad: PadDef; defs; ground }
siteSurvey(defs: DefLibrary, site: LaunchSiteDef, pad?: PadDef): SiteSurveyDef | null
siteGround(defs: DefLibrary, site: LaunchSiteDef, pad?: PadDef): GroundField
fairingPanelOf(part: PartSnapshot): number | null            // part.panel?.index
VesselVisualFeature.anim(craftId: string, instanceId: string): PartAnim
engineMounts(defs, parts, craftOf): Map<number, number[]>

// src/render/terrain
buildSitePlan(pad: Pick<PadDef, 'structures' | 'flatRadius'>, t: SitePlanTunables): SitePlan   // was (site)
// src/render/vfx
canopyKey(vesselId: string, ownerPartKey: string, module: number, canopy: number): string
// src/render/cockpit/displays.ts: painted[i] = { page, revision, at }   (was { page, tick, at })

// src/ui/model.ts
stageBurnLabel(s: SimSnapshot, index: number): string | null        // was (s, defs, index)
stageActionWords(s: SimSnapshot, index: number): string             // was (s, defs, index)
stageAcceleration(s: SimSnapshot, index: number): number | null     // was (s, defs, index)
describeChuteEnvelope(s: SimSnapshot, defs: DefLibrary): ChuteEnvelopeView | null   // reads StageInfo
// src/app/seat.ts
seatName(defs: DefLibrary, vessel: VesselSnapshot, seatId: string): string          // reads CraftCockpit.crew
// src/audio/config.ts
readSnapshotPath(snapshot, path): unknown   // 'readouts.targetBodyId' and 'readouts.target' through the access module
// src/camera
chaseDistanceLimits(defs, v): { def; min; max }; cockpitHost(defs, vessel): CockpitHost | null; fallbackBodyId(defs, s): string

// labs
// labs/integration: &origin=root|focus (the fake's render root); window.__integration.setRenderRoot(bodyId): boolean;
//   features.ts: importRealSession(), realSessionAvailable(), type CreateSession   (were importRealSim, realSimAvailable, CreateSim)
// labs/flight-ui/labVehicle.ts: vehicleStaging(vehicle: VehicleDef, words: readonly StageWords[], stated: SimSnapshot['staging']): SimSnapshot['staging']
// labs/audio/scenes.ts: labVesselId(base: SimSnapshot): string; compose(base, s, t, revision)
```

Added in the third context (RENDER_API section 19 has the semantics):

```ts
// src/render/terrain
interface TerrainFeatureOptions { tileSource?: TileSourceSpec; ... }       // default { kind: 'fetch', baseUrl: ctx.tilesUrl }
interface WorkerInit { type: 'init'; defs; source: TileSourceSpec; bodies; cacheBytes }   // was tilesUrl: string
new TileStreamer(ctx, defs, bodyIds, options?, source?: TileSourceSpec)
loadLowResAlbedo(source: TileSource, manifest: TileManifest, meanColor: Vec3Tuple)      // was (tilesUrl, ...)
// src/render/terrain/tileSourceSpec.ts (NEW)
fetchTileSourceSpec(tilesUrl: string): TileSourceSpec
absoluteTileSourceSpec(spec: TileSourceSpec, base: string): TileSourceSpec
listTileSets(spec: TileSourceSpec): Promise<string[] | null>              // fetch: <baseUrl>/index.json or null; pack: the pack list's sets; fs: throws
// labs/terrain: &source=pack&packs=<pack list URL>[&opfs=<bytes>]

// src/render/core (exported from '@/render/core')
interface UiScrimRect { x0; y0; x1; y1; cornerRadius; blur; dim; opacity }   // device px, origin top-left; 0..1
packScrimRects(rects: readonly UiScrimRect[], out?: Float32Array): Float32Array   // UI_SCRIM_BYTES / 4 floats; throws over UI_SCRIM_SLOTS
SCRIM_LEVELS = 6; scrimLevelIndices(chainLevels: number): number[]; scrimLevelOf(blur: number): number
scrimCoverage(rect, px: number, py: number): number
exposureHintOf(camera): { targetEv100: number; rateEvPerS: number } | null
followExposureHint(current: number, targetEv100: number, rateEvPerS: number, dt: number): number
lensShiftOf(camera): [number, number]                                        // finite, within -1..1; else [0, 0]
frustumTangents(tanX: number, tanY: number, lensShift: readonly [number, number]): { left; right; bottom; top }
buildProjection(fovY, width, height, jitterPx, lensShift?: readonly [number, number]): Projection   // Projection.lensShift
interface ExposureInfo { ...; hint: { targetEv100: number; rateEvPerS: number } | null }
// FrameUniforms: lensShift: vec4f after jitter (FRAME_UNIFORM_OFFSET.lensShift = 124; bodies 164 -> 168; 3040 bytes)
// WGSL chunk "frame": fn ndcRay(ndc: vec2f) -> vec3f; viewRay(uv) = ndcRay(ndc(uv) - jitter)
// Tonemap.draw(pass, scene, bloom, params, scrim: { rects: GPUBuffer; levels: readonly GPUTextureView[] }); PostOutputs.scrimLevels
// src/render/core/lab
LabApp.setScrim(rects: readonly UiScrimRect[] | null): void
interface LabCameraSettings { ...; lensShift: [number, number] | null; exposureHint: { targetEv100; rateEvPerS } | null }
// lab query: &lensshift=<x>,<y>  &evhint=<EV100>,<EV per second>
// src/render/atmosphere/select.ts: ViewFrustum.lensShift?: readonly [number, number]
// src/map/projection.ts: Projector.shiftX / shiftY (the camera's lens shift); cx, cy and projectionMatrix() carry it
// src/camera/viewManager.ts: a blend interpolates lensShift and hands on the exposureHint of the view blended to
// tests/browser/mission/lunar-direct.spec.ts: MISSION_UNTIL=<milestone id>
```

FakeSession for the next packages is as the first context left it: `stores.launchQueue` in the scene
`launchQueue`, `Readouts.target` and `.docking`, `portStates()`, `dockCapture` / `docked` events, echoes with
offers and the three time strips.

## 5. Acceptance lines of the brief, as they stand

| Line | State |
|---|---|
| typecheck clean; the grep test | MET. `npm run typecheck` exit 0 at 0685bd0 (and at 94a3e01). `tests/unit/fakes/deprecated.test.ts` (9 tests): eight rules over 500+ files of the presentation, the labs, the browser tests and the presentation's unit tests; every exception listed with its reason (the access module, the fake as a producer, the retired member's type, the audio data's path, `scenario.vehicle` in `src/app/main.ts`, the lab vehicle sim, four tests of producers and of the origin); a stale exception fails. Outside its scan: section 6 |
| every wave-2 unit and lab spec; every reference image; budget within 3 % | On the final tree 0685bd0. Unit: 83 files, 999 tests, all pass (the suites of section 8; 971 at the end of the second context). Reference images: PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line; `lunar-touchdown` mean 0.0009, p99.9 1, max 6; `shoreline` mean 0.0010, p99.9 1, max 3; `sweep-lunar-orbit` mean 0.0000, max 4, 0.001 % of the pixels. Budget: all ten rows pass, none rose by more than 3 % (the largest rise: LEO +2.5 %, and -0.0 % when that row was run again; the others between -4.5 % and -0.7 %). Lab specs: 492 pass; NOT MET for eight tests: six are known failures of the tree before the sweep with unchanged numbers, two are tests that fail in some runs and pass in others (an effect-noise maximum over its line once in four runs; the origin test's `leo` scene, whose two control runs disagree in some loads, as they did in the second context) (section 3) |
| the same frame at two origins under 1/255 per channel; a rebase without a step or a motion-vector spike | MET for the renderer: 0 pixels in four lunar frames under an exact translation of the origin. A frame COMPUTED about the other origin has a mean difference of 0.007 level and a 99.9th percentile of 1 (2 in `lunar-touchdown`); single pixels differ by up to 17 levels: the last bits of float64 at 384,000 km, not the renderer (D7 / D8, request 5). Rebase: three scenes, no step, velocity target equal to the control's, and the test fails without the core's rebase (section 3). ON THE FINAL TREE the origin test passed for the four frames of part 1 and for the `sea` and `lunar-orbit` replacements; the `leo` replacement passed in 2 of 4 runs and in the other two could not be judged, because two control runs of that scene disagreed (a second state of the scene between loads, also in the second context's logs: section 3) |
| two craft of one vehicle never mix; an assembly framed from its radius | MET: resource bars (`displays.test.ts`), wear and mounts (`mounts.test.ts`), RCS jets, canopies and event parts (`tests/unit/vfx/model.test.ts`), engine histories of the audio model (`tests/unit/audio/model.test.ts`); the chase rig on a three-craft assembly (`camera.test.ts`). Staging: the stage stack is per craft in the snapshot (`CraftSnapshot.staging`), the HUD reads the helm craft's |
| the terrain lab through `fetch` and `pack` | MET. Seven views of Earth and the Moon, each captured frame-exactly through a `fetch` spec and through a `pack` spec against the local stack: 0 differing pixels in every one; the pack page asked for no plain tile file (section 3) |
| scrim step at most 0.1 ms with four rectangles, unmeasurable with none | MET. 0.077 ms with four rectangles at 2560 x 1440 (`core.tonemap` 0.0322 -> 0.1093 ms); with none the pass is 0.0322 ms in two alternating series (identical to a microsecond), the image gate is at 0 pixels on the 30 exact checkpoints and the budget table is as below. Stated plainly: the 0.077 ms is paid for ANY rectangle, also one of no area (1.3) |
| the mission's first minutes (pad to max-q) in the integrated app on createSession | MET for what the line asks: flown through the mission spec's machinery, LIFTOFF and MAX_Q in order, cheatCounter 0, gates of both milestones met, pictures looked at. The spec's own frame-time lines are NOT MET in three phases (main thread p99 at lift-off, as before the sweep; one 167 ms frame on the pad): section 3 |

## 6. For the lead and the tighten step

- **shell-menu, capability-settings** (the menu over the live scene): RENDER_API 19.3-19.5 is your interface.
  Publish panel rectangles in DEVICE pixels with `packScrimRects` (at most eight); reset the key or publish an
  empty list when no panel is up (any rectangle, also an invisible one, costs the scrim's 0.08 ms). A rig
  frames its subject beside a panel with `lensShift` and drives the exposure of a transit with
  `exposureHint`; both pass through the view manager's blends. `src/app/framing.ts` does not know the shift.
- **island-core, solar-system-sim** (who replace origins more often): RENDER_API 19.1 is what a holder of
  ROOT positions does; the three holders of today are listed there. A new holder is tested with
  `&frameorigin=` and `origin.spec.ts`.
- **terrain-render**: request `presentation-sweep-6` (ground plans for 16 and 9 pads). The terrain reads
  everything through one `TileSourceSpec`; a tile job issues its reads in one turn.
- **The shell / app-integration-2** (packs in the app): pass `tileSource` to `createTerrainFeature` and build
  the height authority with `createTileSource` of the same spec; the clouds and the sky probe wait for
  request `presentation-sweep-7`.
- **The lead**: the browser mission's frame-interval line is judged for the first time (row 14); on the pad
  it found one frame of 167 ms. `MISSION_UNTIL=MAX_Q` is a three-minute check of the app after a change.
- `createFakeSim`'s origin: request `presentation-sweep-5` (lead decision of 2026-11-17: KEEP; `createFakeSim`
  stays on the root body and no reference image is re-recorded).
- `data/defs/audio/ui.json` names the click watch `readouts.targetBodyId`: when the field goes, the line
  becomes `readouts.target` (D14); `READOUT_FIELDS` in `src/audio/config.ts` loses the two keys by the compiler.
- `src/pilot/missionPilot.ts:212` reads `readouts.targetBodyId` (not presentation; outside the grep test).
- `tests/unit/camera/chase.test.ts:278` reads `site.structures` in a fallback; `tests/unit/camera` has no
  owner in `WORK_PACKAGES_V2.json`.
- At the tighten: `revisionOf` -> `snapshot.revision`; `targetOf(r)` -> `r.target`; `craftsOf`, `craftIdOf`,
  `parentOf` lose their fallbacks; `activeVesselId: string | null` compiles in `src` as far as this sweep
  could see without the type (every use was read; the labs' and specs' `find(...)!` state that their scene
  has a vessel); `RetiredButtonAction` goes with the member.
- The petal's instance id is no longer read anywhere in the presentation (`grep -rn "#panel" src/render src/ui labs` is empty of code).
- `MAX_SITES = 4` ground plans in the terrain's material uniform (D10).
- Open requests against the presentation's paths (app-integration-11 to -13, cockpit-18 to -22, core-3, core-7,
  lead-8, lead-9, ocean-10 to -13, sky-lighting-11, vehicle-pad-8 and -12) are the visual close-out's: each asks
  for a picture to change, and this sweep may not move a pixel. None was taken up.

## 7. Requests filed

- `presentation-sweep-1` (a home for the access module): answered, done (row 6).
- `presentation-sweep-2` (the fairing petal as a field): answered by the lead (7df28d3), read sites switched (row 9).
- `presentation-sweep-3` (stage words, crew): answered by the lead (7df28d3), read sites switched (row 9).
- `presentation-sweep-4` (the fake's render root): superseded by `presentation-sweep-5`, which has the cause.
- `presentation-sweep-5` (lead, not blocking): the origin of the labs' fake against one exact lunar picture. Decided: keep.
- `presentation-sweep-6` (terrain-render, not blocking): ground plans for every pad of a body (`MAX_SITES` = 4).
- `presentation-sweep-7` (the lead, not blocking): `RenderContext` states the tile source, so that the
  clouds' and the sky probe's files of a tile set can come from packs.
- `presentation-sweep-8` (atmosphere-clouds, not blocking): a low-orbit view has two states by the 64-frame
  boundary the page goes idle at (the reviewer's numbers; it predates the sweep).
- `presentation-sweep-9` (app-integration, not blocking): the mission spec's milestone gate compares a prefix
  also on a full flight (review minor 16; the line this sweep changed).
- `presentation-sweep-10` (the lead and the simulation, not blocking): `PartSnapshot.stageOrder`, so that the
  HUD can order its resource groups by the craft's stage groups without a vehicle lookup (review minor 15a).
- `presentation-sweep-11` (app-integration, not blocking): the app's camera key of the frozen start ignores
  `lensShift` (review minor 11), and what Esc does in the app.
- `presentation-sweep-12` (the simulation, shell-menu, universe-directory; not blocking): the altitude above
  the true surface of a vessel other than the active one (the map's hover text), and the shell's two orbit
  lines, which show the reference-radius apsides (section 10).

## 8. How to run

```
node tools/dev/heavy.mjs --class=cpu -- npm run typecheck
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/render src/ui src/input src/camera src/map src/audio src/core/fakes src/core/access src/app tests/unit/atmosphere tests/unit/audio tests/unit/cockpit tests/unit/flight-ui tests/unit/map-view tests/unit/ocean tests/unit/render-core tests/unit/sky tests/unit/terrain-render tests/unit/vehicle tests/unit/vfx tests/unit/camera tests/unit/fakes tools/dev/boundaries.test.ts
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional       (BASELINE_ONLY=a,b narrows it)
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/origin.spec.ts --project=functional           (ORIGIN_ONLY=a,b; ORIGIN_EXTRA=<query>)
BUDGET_COMPARE=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/budget.perf.spec.ts --project=perf
STACK_NAME=fsp-presentation-sweep npm run stack -- -- node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/terrain/source.spec.ts --project=functional
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/menu-core.spec.ts --project=functional
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/render-core/scrim.perf.spec.ts --project=perf
MISSION_UNTIL=MAX_Q node tools/dev/heavy.mjs --class=gpu -- npx playwright test --project=mission
```

Scratch of the third context (gate, budget, lab-spec, mission and stack logs; `rep.mjs <edits.mjs>`):
`C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\presentation-sweep-3\`.
Scratch of the first two contexts (edit lists, gate logs, the lab-spec logs): `C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\presentation-sweep\`
and `C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\presentation-sweep-2\`
(`repm.mjs <edits.json>` applies exact replacements to several files, all or none; write the JSON with the
Write tool: a shell heredoc corrupts backslashes on this machine).

## 9. The fix round after the independent review (2026-11-17 to 2026-11-24)

The review found no blocker; it proved the HUD equal to the old computation and three of the known lab
failures as pre-existing, and listed six major and eleven minor findings against this package. Findings 7
and 12 are other packages' (platform-delivery; the render core's maintainer, who has drawn the scrim inside
scissors since). The work on 1-5, 8-11, 13-15 and 17 was done by four sub-agents of the builder in parallel
on unit tests alone, then held to the gates below; 6 and 18 by the builder in a browser. Each finding has
the test that would have caught it.

| # | Finding | State | Commits | The test that catches it, and what was measured |
|---|---|---|---|---|
| 1 | The grep test did not prove its line | FIXED | c6d610f, 1fab98b, f00d472 | `tests/unit/fakes/deprecated.test.ts` (22 tests) walks the compiler's syntax trees with its checker: property and element accesses, binding and assignment patterns (renamed, nested, quoted, computed), indexed-access types, type queries, and the compiler's own `@deprecated` list; `vehicles` only by a constant index, a count or a closed search; a rule for `cameras.cockpit`; `tests/unit/camera` scanned; 35 exceptions, each per LINE with its reason, a stale one fails; self-tests for every evasion the review named. The reads it let pass were moved (`clouds.spec.ts`, `tests/browser/cockpit/world.ts`, `labs/cockpit/{main,hull}.ts`, `labs/audio/labVehicle.ts`, `chase.test.ts`, and one more it found: `raster.test.ts:65`). NOT caught: a file-local type given an untyped value without an assertion; `tick` / `pad` / `structures` named only by a string. Outside its scan (not presentation): `tools/vehicle`, `tools/audio`, `deploy/bench`, `src/pilot/runner.ts`, `tests/unit/{sim-world,sim-orbits,terrain-core}` |
| 2 | The conformance test compared key presence and typeof only | FIXED | 5129365 | `tests/unit/fakes/fakeSession.test.ts` (72 tests): every vessel, part and array element of the fake against `createSession` in the same situation (the eight flight scenes after its first step, `ascent` after 60 s of flight); fields are EQUAL unless a row of one table (`TOLERANCES`, 114 rows, each with its reason; a row no scene needs fails) allows a range; 36 deliberately wrong values (mass x 10, a stage list of 4, no target, a 55 m radius, a missing part, ...) are each found; the eight v2 scenes are held to the contract's invariants at start, after 1 s, at every event frame and after 3 min. The fake's values were corrected for `createFakeSession` (`figures: 'derived'`: masses, radii, stage stack with fired stages, chute envelope, target); `createFakeSim` (`figures: 'standIn'`) states what it stated, compared over 88 option cases, because 25 reference images are drawn from it |
| 3 | `dockingApproach` docked into a state no session produces | FIXED | 66796d3 | three tests (before capture, captured, docked): ports and control point are parts of the part list; a hard dock gives one assembly vessel (station craft first, a link between the port parts, the vacant helm granted with `docked` then `helmChanged`, census, ships, assembly and roster restated). `dockingApproach` and `assembly` now throw without `parts` |
| 4 | Plume clusters merged across two craft of one vehicle | FIXED | f9a0544 | `tests/unit/vfx/model.test.ts`: two docked stacks give two 9-nozzle clusters with their own throttle, 40 m apart; a single-craft vessel's keys are the old strings |
| 5 | `findEventPart` ignored the event's vessel | FIXED | 4d3486f | `tests/unit/vfx/director.test.ts`: two vessels of one vehicle in both orders; staging, chute and fairing effects start at the event's vessel. An instance id is no longer searched outside the vessels the event names |
| 6 | The origin test could not see a missing rebase, and flaked | FIXED | 47f33c2 | `tests/browser/integration/origin.spec.ts`, parts 2 and 3: below |
| 8 | Docking drew the absorbed vessel twice for a second | FIXED | 77f2b39 | `tests/unit/vehicle/ghosts.test.ts`: a vessel a `docked` event names leaves no ghost; expired debris still fades |
| 9 | Per-part state grew without bound | FIXED | 9533859 | `tests/unit/vehicle/partHistory.test.ts`: the sizes equal the live parts and craft through every stage and 500 separations (`CraftLineage.knows / retain / size`) |
| 10 | The map's at-intercept anchors assumed a static origin | FIXED on the map's side | 619e23c | `tests/unit/map-view/controller.test.ts`: the fixture stated about the Moon; the old formula was 251,568 km off. No request to the simulation was needed |
| 11 | Lens shift: "thin geometry lit differently"; a miss in the particles; camera keys | FIXED but for the app's key | 4180a17, 682845f, a776345, f5e0d3c | The picture test shifts by 128 x 128 px: 88.3 % of the overlap the same to the bit, 0.04 % more than 8 levels off, mean 0.13 levels (was 51 %, 2.4 %, 1.10 at 128 x 64: the test's artefact). The particle step forms the previous ray with the previous frame's shift (`tests/unit/vfx/lensShift.test.ts`). The map's camera comparison includes the shift. The app's camera key: request `presentation-sweep-11` |
| 13 | A decoded bitmap leaked when a tile job failed; `skyUrl` / `assetsUrl` | FIXED | a62e018, 9cede66, 4180a17 | `tests/unit/terrain-render/settle.test.ts`: a bitmap decoded before or after another read fails is closed once. RENDER_API 19.6 names the readers of the two URLs |
| 14 | Input: the key card, Esc, Ctrl chords | FIXED | 7588ff2 | `src/input/inputCore.test.ts`, `tests/unit/flight-ui/bindings.test.ts`: the card lists what is served (the five v2 actions through a capability the caller passes, `ServedActions`, default none; the three target holds through the session's SAS modes); a chord with Control or Meta the game does not bind passes to the browser; Esc, which the sweep had made pause, is live only when `flightMenu` is served, and P pauses as before the sweep |
| 15 | Latent HUD and camera differences | (a) PARTLY, (b) (c) FIXED | 215cd00, a5855ed, 6a19f57, 3f54e47 | (a) the snapshot does not state the order of the stage groups and the HUD may not look the vehicle up, so the groups are still ordered by the part list: `tests/unit/flight-ui/resources.test.ts` holds every vehicle of the library, 0 to 10 stages fired, in every scenario, equal to the computation of before the sweep; request `presentation-sweep-10` asks for `PartSnapshot.stageOrder`. (b) `tests/unit/camera/dock.test.ts`: an assembly's default distance is 2.4 radii and the distance eases when the limits move past it. (c) `tests/unit/camera/seat.test.ts`: back from the stand-in map when a seat is regained; a map the player chose stays |
| 16 | The mission spec's milestone slice also on a full flight | REQUEST | f060d97 | `presentation-sweep-9` (the file is app-integration's) |
| 17 | The `launchQueue` scene; the petal found by its id in labs/vehicle | FIXED | b848e8b, c6d610f | the queue scene has its spawn pending and `cancelSpawn` resolves it refused; `labs/vehicle` reads `PartSnapshot.panel` |
| 18 | Multi-pad paths held by synthetic unit tests only | DONE | 0012535 | `tests/browser/integration/multi-pad.spec.ts`: below |

**Finding 6, as measured** (`origin.spec.ts`, 10 tests, all pass; each rebase scene: two control runs, one
with the replacement, one per rebase switched off). Every run is ONE FRAME-EXACT CAPTURE (`renderExact`): the
scene is staged and the origin replaced inside the capture's frames, so nothing depends on when a load went
idle. The steps are asserted before any picture.

| Scene | Two controls | Replaced: eye / vessel step from "always the new origin" | Replaced: picture against control | With a rebase off |
|---|---|---|---|---|
| `sea` | 0 pixels | 1.4e-8 m / 1.4e-8 m | 2 px by 1 level | core: both steps 384,399 km |
| `leo` | 0 pixels | 3.2e-8 m / 1.4e-8 m | 0 px | core: both steps 384,399 km |
| `lunar-orbit` | 0 pixels | 1.0e-8 m / 2.3e-8 m | 0 px | core: both steps 384,399 km |
| `ghost` (a second vessel leaves the snapshot six frames before) | 0 pixels | 3.7e-8 m / 1.4e-8 m; the ghost drawn 3.2e-8 m from the control's place, 101 m from the eye | 30 px by up to 3 levels | ghosts: the ghost drawn 384,399 km away, gone from the picture (10,963 px differ, 4,670 by more than 8 levels); core: both steps, and the ghost's motion vectors 0.92 of the frame against 4e-4 |
| `particles` (a burst, 695 particles alive in a space domain) | 0 pixels | 4.6e-8 m / 1.4e-8 m; the domain passes the eye 3.7e-6 m/s from the control's velocity | 0 px | core: both steps; the streak 2.3e10 m/s; 161,047 px differ |
| `canopy` (three canopies cut away and adrift) | 0 pixels | 4.9e-8 m / 5.5e-8 m | 1 px by 1 level | core: both steps; motion vectors 0.64 of the frame against 8e-5; 13,500 px differ |

The switches are test-only and off by default: the lab's `&norebase=core|ghosts`
(`RendererOptions.debugNoFrameRebase`, `VesselVisualOptions.debugNoGhostRebase`). The effects and the canopies
hold no ROOT position of their own (they read the core's previous camera), so the core's switch is theirs.
Lab handles added: `__integration.dropVessel(id)`, `cutParachutes()`, `burst(posVes)`, `&twin=<m>` (a copy of
the vessel beside it); `VesselVisualFeature.ghostPlacements()`, `VfxDebug.domainVelocity()`. The second state
of the `leo` scene between loads is the atmosphere's when it is stepped by hand (request
`presentation-sweep-8`); a capture restarts it. ONE THING REMAINED AND IS HANDLED AS THE REFERENCE-IMAGE GATE
HANDLES IT: in the full lab-spec run two scenes with the sea to the horizon (`leo`, `canopy`) had control
pairs that differed by 27 and 5 pixels of one level, the rare second state of a load (request lead-9, the
ocean's). The test now takes a third control run when the first two are not one picture, needs two of the
three to be one, and prints OTHER STATE (c309106). The whole spec run again after that: 10 of 10, with one
such line (OTHER STATE, `canopy`: the first two controls differed by 10 pixels of one level; the third was
the first's picture). The pictures were looked at (`rebase-ghost.replaced.png`:
two vessels over the Earth; `rebase-ghost.no-ghosts.png`: one; `rebase-particles.replaced.png`: the fireball
and its debris; `rebase-canopy.replaced.png`: the capsule under canopies adrift).

**Finding 18, as measured** (`multi-pad.spec.ts`; the lab's `&pads=5`, `labs/integration/syntheticPads.ts`):
the site has the pads `lc-1`, `lab-pad-2` ... `lab-pad-5`, each with a runtime and a state; all five are
drawn (125,820 triangles against 25,236 for the library's one pad); the terrain holds four ground plans (the
known limit, request `presentation-sweep-6`) and levels every pad's disc. Pictures looked at
(`out/screens/presentation-sweep/multi-pad-*.png`): the row of five complexes up the slope from the first pad;
the third pad from 900 m with its tower, masts, tank farm, ring road and slab, turned by its own azimuth; the
fifth likewise (the missing ground plan cannot be told from this distance: the structures carry their own
slab and roads). A copied pad has the first pad's ground survey, not its own.

**API of the fix round** (beyond section 4):

```ts
findEventPart(snapshot, eventPartId, event?: { vesselId: string; newVesselIds?: readonly string[] })   // src/core/access
class CraftLineage { ...; knows(craftId): boolean; retain(live): void; readonly size: number }
createFakeSession(defs, { figures?: 'derived' | 'standIn'; stagesAlreadyFired?; target?; landing?; ... })  // createFakeSim = 'standIn'
RendererOptions.debugNoFrameRebase?: boolean          // test only
VesselVisualOptions.debugNoGhostRebase?: boolean      // test only
VesselVisualFeature.ghostPlacements(): { vesselId: string; originRelCam: Vec3 }[]
VfxDebug.domainVelocity(): Vec3 | null
TerrainDebug.groundPlans(bodyId: string): number
interface ServedActions (src/input): which of the v2 actions something serves; the reference card lists only those
// labs/integration: &norebase=core|ghosts, &twin=<m>, &pads=<n>; __integration.dropVessel / cutParachutes / burst / syntheticPads
```

**Gates of the fix round, on its final tree** (0012535 for everything below but the origin test's last run,
which is on c309106; c309106 changes that spec alone). `npm run typecheck` clean; unit suites 93 files, 1,158
tests, all pass; `check-stubs` OK.

- **Reference images: PASSED 33 of 33; the 30 exact at 0 pixels; no OTHER STATE line** (`lunar-touchdown`
  mean 0.0012, p99.9 1, max 4; `shoreline` mean 0.0010, max 3; `sweep-lunar-orbit` max 4, 0.001 % of the
  pixels). The same on the tree with findings 1-5, 8-11, 13-15 and 17 in, before 6 and 18 (2026-11-17: 33 of
  33, 0 pixels, no OTHER STATE). No reference image moved in the fix round.
- **Budget gate** (`BUDGET_COMPARE=1`): the full run had 8 rows pass and 2 over; both were run again twice,
  as the rule says, and pass.

  | Row | Full run | Again | Again |
  |---|---|---|---|
  | pad lift-off | 6.17 ms against 6.17 (-0.1 %), but the terrain 2.488 ms against its waived ceiling of 2.47 (its windows 2.42 to 2.80) | 5.65 (-8.5 %), terrain 2.252 | 5.61 (-9.2 %) |
  | ascent 10-40 km | 3.58 against 3.40 (+5.2 %): core 0.524 -> 0.708 | 3.15 (-7.5 %) | 3.37 (-1.1 %) |
  | LEO | 3.06 against 3.04 (+0.7 %) | | |
  | LEO cockpit | 3.48 against 3.57 (-2.5 %) | | |
  | lunar descent | 3.39 against 3.42 (-0.8 %) | | |
  | reentry | 2.82 against 3.02 (-6.7 %) | | |
  | splashdown | 5.42 against 5.66 (-4.2 %) | | |
  | stony ground | 6.03 against 6.26 (-3.7 %) | | |
  | among kiawe | 5.44 against 5.60 (-2.9 %) | | |
  | thickets from 120 m | 6.61 against 6.65 (-0.6 %) | | |

  (The render core's maintainer was working on the same machine through the same GPU slot; the core's and
  the terrain's times move by a tenth to two tenths of a millisecond between runs of one tree.)
- **Lab specs, every directory: 500 passed, 9 failed, 17 skipped.** integration 50 (7 failed, 13 skipped:
  the render core's curve A/B spec, run by hand); flight-ui 94 (1); app 10; vfx 39 (1); vehicle 15 (1
  skipped); cockpit 41; audio 18; map-view 28; render-core 47; terrain 22 (2 skipped: inside the stack);
  sky 33; ocean 42; atmosphere 61 (1 skipped). The nine:
  - six known failures of the tree before the sweep, unchanged: `flight-ui/screens` 4k cockpit view,
    `vfx/matrix` lift-off, `integration/clouds` (b) aerial perspective, `integration/terrain` (d) and (e),
    `integration/water` (a);
  - `origin.spec.ts` `leo` and `canopy`: the control pairs' second state described above; fixed in c309106
    and the spec run again, 10 of 10;
  - `integration/shadows.spec.ts` "(c) on the pad with the Earth turning, shadow edges neither crawl nor
    jump (the ground alone)": one 16-pixel block jumps in one frame of the 64 (worst block 1.447 % of the
    mean luminance against 1.06 % when it passes; the frame differs from run to run: 20 to 43). NOT THE
    SWEEP'S: the test has two states on every tree, by which load it is. Run eight times each from exports
    of the trees: the tag `pre-sweep-2026-11-16` 4 of 8 fail, 0685bd0 (the third context's final tree)
    7 of 8, the fix round's tree 7 of 12, always with the same 1.447 to 1.450 %. It had passed in the two
    full runs of the second and third context by chance. A finding for the visual close-out (the page has
    the terrain and the sky only; something steps once in a window of more than 64 frames).
- **The fetch-against-pack test** inside the stack: 2 of 2, 0 pixels in the seven views.
- **`menu-core.spec.ts`** (scrim, exposure hint, lens shift with the 128 x 128 px shift): 3 of 3 on the tree of
  2026-11-17; in the full run above it passed again as part of `integration`.

## 10. The shown altitudes (2026-12-01; the condition of review 2 of solar-system-sim for the screens)

A snapshot states an apsis and a marker's altitude twice (commit 1c4ebd5, request solar-system-sim-6): above
the body's reference radius (`Readouts.apoapsisAltitude`, `periapsisAltitude`, `Marker.altitude`,
`vacuumPeriapsisAltitude`: the orbital element's convention) and above the surface of reference under the
point (the same names with `Asl`: the spheroid of the body's shape, less the sea level; what the altimeter
reads there, and the convention of the air's top). **A screen shows the second and judges on it; a pilot or a
planner reads the first.** Commit 72e5f70.

Changed, every place a player is shown an apsis or a marker altitude:

| Place | What reads the `Asl` members now |
|---|---|
| `src/ui/model.ts` | `shownApsides(s)`: THE one function that says which pair a screen shows (exported; `OrbitView.meetsSurface` beside it). `describeOrbit` (the values, "no time to periapsis, no period" on a path that meets the surface), `orbitPhase` (suborbital, the red of an impact, the amber of a periapsis inside the air), `isDescending`, `isEntering` (an apoapsis inside the air) |
| `src/ui/hud/hud.ts` | the orbit block's layout for a periapsis below the surface (`o.meetsSurface`) and the signature that refreshes the text at once when that flips |
| `src/ui/mfd/mfdPainter.ts` | the orbit page: the tone of the Periapsis row, and the two values under the diamonds of the diagram (they were the diagram's own radii less the reference radius) with their red. The cockpit's displays are this painter: no instrument of `src/render/cockpit` reads an apsis |
| `src/map/labels.ts` | the Ap and Pe labels and their details, and of an entry the interface altitude and the vacuum periapsis. STRICT: a marker that states `altitude` and no `altitudeAsl` shows no altitude, never the other one |
| `src/map/controller.ts` | the hover text of the ACTIVE vessel: `Readouts.altitudeAsl` (another vessel's is its height above the reference radius still: request presentation-sweep-12) |

Producers of the presentation that state `altitudeAsl` on their markers now (their bodies are spheres: equal
to `altitude`): the fake session (`src/core/fakes/fakeSession.ts`), the map's synthetic snapshots
(`src/map/testing/syntheticSnapshots.ts`, the entry's vacuum periapsis too), the flight-ui lab
(`labs/flight-ui/flightState.ts`).

Left on the reference radius, on purpose: `src/camera/mapRig.ts:77` (the map camera's framing distance is a
radius from the centre), `src/render/terrain/feature.ts:681` (the ground point of an impact marker, placed at
the reference radius plus its altitude), the fake's ship record, the milestone texts (`formatApsis` of a
rule's own altitudes), and what tests assert of a snapshot. The scripted pilots (`src/pilot`) are untouched.
NOT MINE and still on the reference radius: the shell's two orbit lines (`src/shell/leaveOutcome.ts:70-71`,
`src/shell/screensMore.ts:21`); request presentation-sweep-12 names them and what the ship record lacks.

A rule in the grep test (`tests/unit/fakes/deprecated.test.ts`) was tried and not kept: the four members'
names (`altitude` above all) are read of untyped values in forty lines of the scanned trees, sixteen of them
the assertions of the tests below.

Tests (the cases on Jupiter and the hover text fail with the old members put back: checked by putting them
back, nine of the eleven tests; the other two hold the producers and the sphere):

- `tests/unit/flight-ui/shownAltitudes.test.ts`, on snapshots that carry both pairs (Jupiter: reference
  radius 69,911 km, equatorial 71,492 km, polar 66,854 km, air's top 474 km): the equatorial circle 774 km up
  reads "774.0 km" in the HUD's model, the MFD's rows and under both diamonds of the painted diagram, and
  nothing says 2,355; the pass 974 km over the pole (the old periapsis: -2,083 km) is an orbit with its time
  and period, in the normal tone, no descent, nothing painted red; a periapsis 500 km below the true surface
  at the equator (the old one: +1,081 km) is an impact; "inside the air" and an entry on a skip are judged
  above the surface under the apsis; on the fake's Earth the two pairs are one number.
- `tests/unit/map-view/shownAltitudes.test.ts`: the same circle's Ap and Pe labels say 774.0 km; the polar
  periapsis 974.0 km; an entry over the pole lies at "Interface altitude 473.8 km" (the old member:
  -2,583 km) with its vacuum periapsis -300.0 km (the old: -3,357 km); a marker with the old member alone
  shows no altitude; every marker of the synthetic fixture and of the eight fake scenes that states
  `altitude` states `altitudeAsl`; the hover text of the active vessel is the altimeter's.
- `tests/unit/flight-ui/displays.test.ts`: the snapshots it makes by hand state both pairs.

Gates (2026-12-01, on an export of commit 72e5f70; the Earth and the Moon are spheres in the data, so nothing
of a reference image may move):

- **Image gate, one run through the GPU slot: 30 of 30 the same.** The 27 exact checkpoints at 0 pixels, each
  on its first load (no other state seen); `lunar-touchdown`, `shoreline` and `sweep-lunar-orbit` inside
  their tolerances (the last at 0 pixels). The pages ran look 2 (read from the renderer in the same run). Left
  out: `pad-sunset`, `ocean-climb-2m`, `ocean-climb-200m`, stale by the meter's tuning (PACKAGE_RULES 15a).
  The HUD (`sweep-hud-leo`), the map with its labels (`sweep-map-translunar`), the cockpit's displays
  (`sweep-cockpit-leo`, `sweep-app-cockpit`, `lunar-surface-cockpit`) and the app are among the 27.
- **Unit suites**: tests/unit/flight-ui, map-view, cockpit, fakes, camera and audio with src/ui, src/map,
  src/core/fakes, src/core/access, src/render/cockpit, src/app and the boundary test: 678 of 678 in 52 files;
  the grep test green; `npm run typecheck` and `check-stubs` clean.
