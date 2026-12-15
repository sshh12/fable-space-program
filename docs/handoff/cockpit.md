# Hand-off: cockpit (capsule interior, MFDs, crew view)

## ROUND STATE (round of 2026-12-15, after the mission critic's faults 1 and 6; the lead's list: item 1 the windows, item 2 the panel)

- NOW (20:22Z): C4 COMMITTED (f826e1c6: the annunciator's caps matte, lens roughness 0.45 - the lead's correction of
  2(a): today's mission, out/screens/mission-menu/06-earth-orbit-cockpit.png, showed 12 of 18 UNLIT caps as pale
  blank plates, the glossy lens's mirror image of the bright cabin; on C3's pages in run B2's orbit-game view all 18
  read). RUNNING, in this order (the chains c3.sh / c4.sh in the builder's scratch): the cost on HEAD's pages
  (cockpit.perf.spec, gpu-quiet, two runs; waiting for the quiet machine), windows.spec's typecheck and commit (the
  lead's sheet, WINDOWS_MOMENTS=sheet: today's mission | after | the chase view), C4's unit suite on its export, the
  app's seat views (app.spec app-leo-seat, app-lunar-surface-seat: the caution panel in the game), the lead's
  sheet, the image gate on C4's pages (out/screens/cockpit/gate4). IF THEY ARE NOT FLOWN WHEN THIS IS READ, the
  commands: `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=f826e1c6 -- npx vitest run tests/unit/cockpit src/core/defs tools/dev/boundaries.test.ts tests/unit/flight-ui`;
  `node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/cockpit/app.spec.ts --project=functional --workers=1 -g "app-leo-seat$|app-lunar-surface-seat"`;
  `BASELINE_ACTUAL_DIR=out/screens/cockpit/gate4 node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional`;
  `node tools/dev/heavy.mjs --class=gpu-quiet -- npx playwright test tests/browser/cockpit/cockpit.perf.spec.ts --project=perf`.
- THE IMAGE GATE ON C3's PAGES (pages of c4a647ee; out/screens/cockpit/gate3; compared, not recorded): MINE -
  sweep-cockpit-leo 921,275 px (max 231, whole frame), sweep-app-cockpit 850,366 (max 242, whole frame),
  lunar-surface-cockpit 781,710 (max 107, whole frame); the cabin through its window from outside: leo-day 43 (max
  44, x 631..657, y 350..373), leo-terminator 66 (max 44, x 570..721, y 298..466), leo-night 76 (max 5, x 457..757,
  y 284..380). reentry-peak-heating 41,730 (max 143, x 0..912, y 71..632): the SHEATH and its wake (vfx round 3's,
  in those pages; on C2's pages it was the window's 62 px alone). NOT MINE, as on C2's: pad-noon, pad-sunset,
  shoreline, lunar-touchdown, sweep-app-pad. The other 19 the same, to the bit. C4 moves the cockpit's three views
  and the lamps seen through the window again (the caps' roughness): gate4 is the one to re-record from.
- (19:22Z) RUN B2 FLOWN ON C3 (pages of 4197570f, 9 passed in 6.9 min): THE JUDGE's SHEET IS
  out/screens/cockpit/windows/runB2-c3/sheet-two-exposures.png (chase | the game's one exposure on those pages | the
  two exposures with stand-ins; eight moments) and runB2-c3/sheet-layers.png. Pane centres, game | after: the
  mission's orbit 132 / 153 | 8 / 8 (black space, a faint image of the cabin); the Earth in the windows 179 / 141 |
  81 / 59; rolled 135 234 / 118 | 179 / 73; NIGHT (the stated -6) 2 / 2 | 9 / 8 - STARS in the windows over the
  cabin's own light (cabin EV 2.76); the pad's port 196 | 88; the Moon's forward panes 7 | 7 (sky), its side window
  220 | 108; the entry 165 / 169 | 47 / 49. Request cockpit-25 RESOLVED in it (the request's resolution: the
  attitude display's p99 134 -> 15.5 cd/m^2 against a white card of about 35 on the face). The gate on C3's pages and
  the cost are in the GPU's line.
- (19:11Z) C3 COMMITTED (712e5a2d), its unit suite on its export 29 files, 380 passed. C3 (cockpit-25 by the panel's own light, the lit caps'
  lettering bolder, the coating 0.15, the night's stated stand-in; checked
  before it: typecheck, the package's unit suite on the working tree, its shaders loaded on the working tree). Queued
  after it, in this order: its unit suite on its export, run B2 (every moment on its pages: the judge's final sheet,
  out/screens/cockpit/windows/sheet-two-exposures.png), the image gate on its pages (out/screens/cockpit/gate3), the
  cost (cockpit.perf.spec, gpu-quiet, two runs). The image gate on C2's pages ran before it (out/screens/cockpit/gate).
- THE IMAGE GATE ON C2's PAGES (pages of 37f4c637, which hold C2; out/screens/cockpit/gate; compared, never recorded;
  diff boxes by out/scratch/lead/bbox.mjs). MINE, the cockpit or its cabin seen through a window: sweep-cockpit-leo
  914,446 px (max 223, the whole frame), sweep-app-cockpit 841,677 (max 240, the whole frame), lunar-surface-cockpit
  776,700 (max 86, the whole frame); from outside, the lit cabin behind a window: leo-day 43 px (max 37, x 631..657,
  y 350..373), leo-terminator 55 (max 33, x 570..700, y 298..466), leo-night 76 (max 5, x 457..757, y 284..380),
  reentry-peak-heating 62 (max 27, x 607..625, y 358..370). NOT MINE: pad-noon 2,134 / pad-sunset 896 / shoreline
  7,266 (the surf, as the lead said), lunar-touchdown (tolerance view; the ground under the lander: vfx round 3's
  dust, in those pages; the lander itself does not differ), sweep-app-pad (88 % of the frame: the app's HUD of those
  pages - "ALTITUDE . RADAR . ON PAD 0.0 m" - app builder 8's). The other 19 the same, to the bit. C3 moves the
  cockpit's views again: the final boxes are the gate on C3's pages.
- (2026-12-15 18:10Z) C2 COMMITTED (0ef42855), its unit suite on its export 29 files, 379 passed; RUN B FLOWN
  on its pages (pages of 5acdf7e3, 9 passed in 6.7 min; out/screens/cockpit/windows/runB-c2/: sheet-two-exposures.png
  THE JUDGE's SHEET, chase | the game's one exposure | the two exposures with stand-ins, eight moments; sheet-layers.png).
  The image gate on C2's pages is in the GPU's line. SAVED FOR C3 (not committed): request cockpit-25 met by the
  panel's own light (run B: the attitude display's p99 134 cd/m^2 against the face's 3.3 - C2's cap on the cabin's
  MEAN light does not bind where the console stands in the cabin's shade), the coating 0.3 -> 0.15 (the floods'
  images still blobs at the lunar window), the night's stated stand-in (below).
- CORE-22 IS BEING BUILT (the lead's message, read at about 18:05Z: round picture-stability 9's first item); its answer before building is in
  the request (18:05Z): as written, the material id's twin in the contract, the deferred pass gives a MATERIAL_INTERIOR
  pixel its RT5 alone whatever the switch (the cockpit's views move by that when it writes the id), the outside's
  prior is the frame's (a window onto black space in the sun: sunny 16; in the shadow: the dark floor). Nothing of it
  costs the cockpit anything; no answer owed. The lab switch and the stand-ins stay until its commit is named there.
- RUN B, WHAT THE JUDGE's SHEET SHOWS (median luma of the panes' centres, of 255; game | after):
  - ORBIT, the mission's attitude (qa-leo): 123 / 142 | 12 / 12 - the veil is gone; the panes are black space with a
    faint image of the cabin (coating 0.3). The Earth is in the side windows there, not in these.
  - ORBIT WITH THE EARTH IN THE WINDOWS: 179 / 141 | 83 / 62 (the chase view's exposure alone gives 90 / 66): the Earth
    as the chase view shows it; the cabin at EV 3.12 where the one exposure keyed it to 4.63.
  - ORBIT ROLLED 135 (the limb across the left pane): 234 / 118 | 179 / 75.
  - ORBIT BY NIGHT: the chase frame meters EV 10.75 and is black (the core's meter, not looked into: core-22's answer
    gives the outside the dark floor there); run B's after used it, so no star shows - C3's spec states -6.
  - THE PAD: the open port's sky and the tower 196 | 90 (the chase view's EV 14.58 alone: 97); the covered pane dark.
  - THE MOON from the seat: the forward panes face the black sky (10 | 10); from the side window: the ground 220 | 109
    (alone at the chase EV 13.04: 123), the well in the capsule's shade dark as from outside; the floods' images bright.
  - THE ENTRY: the outside alone is AN EVEN PINK FILL (the vfx sheath as seen from inside the cabin: the lavender panes
    of 14-entry-...-cockpit are the sheath's own, not the glass's) - 167 / 171 | 53 / 54 at the chase view's EV 14.58,
    a flat plum: the streaming wake is the vfx lane's (its round 3's law), the exposure only makes it darker.
  - THE PANEL reads in every after picture (displays, lit caps, the new switch rows).
- ITEM 1's DIAGNOSIS IS FLOWN (run A, pages of c040b72d which hold C1; below). C1's unit
  suite on its export: 29 files, 379 tests passed. C2 (the lamps dimmed to the white card with a floor,
  the panes' coating 0.3, the panel hardware of 2(d), windows.spec's cockpit-25 figures): typecheck OK; the package's
  unit suite on the working tree before it 17 files, 208 passed (geometry and penetration with the new rows); its
  shaders loaded on the working tree before it (views.spec, HARNESS_SERVE=worktree). Running after it, in this
  order: its unit suite on its export, run B (every moment: the judge's sheet), the image gate on its pages.
- WHAT A WINDOW DREW, AND WHY (tests/browser/cockpit/windows.spec.ts, run A, 4 passed in 3.5 min; sheet
  out/screens/cockpit/windows/runA-c1/sheet-layers.png - per moment: as the game draws it | the outside alone (no
  window glass) | the panes' reflection of the cabin alone | the panes' dust and scratches in the sun alone | the
  outside at the chase view's EV; the numbers in runA-c1/<moment>.json; the median luma of a 41 px patch at each
  pane's centre, of 255):
  - THE MISSION's PARKING ORBIT (06-earth-orbit-cockpit; the real simulation at qa-leo, the seat at the rig's 20 deg):
    THE FORWARD PANES LOOK INTO BLACK SPACE - the outside alone is 0 / 0 at both panes, and 0 at the chase view's EV
    15.14 too (the Earth is under the craft, in the side windows). The milky grey (127 / 146) is the PANES' OWN LIGHT:
    THE DUST FILM SCATTERING THE SUN (90 / 105 alone: the haze and the white "hairs" the critic saw) and THE PANES'
    REFLECTION OF THE SUNLIT CABIN (19 / 19 alone, bare glass), both drawn at the CABIN's exposure, EV 5.41, ten
    stops over the outside's: a film that the sun lights at 130 klux is a veil at a cabin's exposure and nothing at
    a daylight one. No frost layer, no low-resolution copy: the outside in a pane is the frame's own pixels.
  - EARTH ORBIT WITH THE EARTH IN THE WINDOWS (FakeSim lowOrbit rolled 180): the world IS there (outside alone 198 /
    158), pushed under white by the core's far gain (0.004) against a cabin keyed 2.25 EV low (EV 4.66); at the
    chase view's EV 15.18 the same pixels are 90 / 66 - the chase view's Earth.
  - ON THE MOON from the seat: the forward windows look up at the black sky (the capsule stands upright): the "dark
    smears" of 10-lunar-touchdown-cockpit are the panes' reflection of the cabin; the ground is seen only from the
    head at a side window (moon-window: 220 at EV 9.21 with the far gain 0.34; 123 at the chase view's EV 13.04).
  - The entry's lavender panes: run B.
- THE TWO EXPOSURES WITH STAND-INS (runA-c1/sheet-two-exposures.png, chase | before | after; "after" = the frame
  pinned at the chase view's EV, the cabin at the EV the core's interior meter gives it with the windows shut, by
  `setCabinExposure`): the orbit's panes 127 / 146 -> 34 / 34 (the film is at the outside's exposure now; what is
  left is the cabin's reflection, bare glass: C2 coats the panes); the Earth in the windows 179 / 141 -> 92 / 75 (the
  chase view's 90 / 66 with the glass's reflection over it); the cabin no longer keyed 2.25 EV low for the window
  (EV 4.66 -> 3.11 with the Earth in view; 5.41 -> 5.41 in the game's attitude); at the lunar window the ground at
  the chase exposure and the well in the capsule's shade dark, as from outside; the floods' images in the pane bright
  (bare glass, C2's coating). PROVEN WITH STAND-INS: the law's picture (the outside at the chase view's EV of the whole
  chase frame, the cabin by the core's interior rules on the cabin alone). WAITS FOR core-22: the outside metered
  from what the windows show (not the chase frame), both exposures adapting in the game, MATERIAL_INTERIOR in the
  meter, and the game itself (the cockpit's gain is 1 there until the core states `cabinExposure`).
- THE DISK WAS FULL (16:52Z, `df`: C: 258 MB free; 20 GB at 16:56Z; rule 13d asks 25 GB): C1's unit suite on its
  export could not start (at-head's `tar`: "No space left on device"); its broken export (mine, no links inside) is
  removed. Not mine to hunt; the lead is told here.
- C1 (16:52Z): request core-22 WRITTEN AND COMMITTED (373b4c3f): an interior view has two exposures, the
  frame's for the outside, `FrameContext.cabinExposure` for MATERIAL_INTERIOR pixels. COMMIT C1 (ccbf497e): the
  cockpit's side behind lab switches (the cabin uniform's `expo` slot, `setGlassLayers`, `setCabinExposure`,
  `setWindowsShut`; section 14), the window diagnostic tests/browser/cockpit/windows.spec.ts, item 2(a) the lit
  annunciator caps, a first cut of 2(f) (cockpit-25: the displays capped at the white card; lamps and readouts
  dimmed with the displays - TOO DIM in the shader check's lab picture, replaced in C2), 2(b) MFD 3's resource
  column as boxes (src/ui/mfd/mfdPainter.ts `layoutResources`, tests/unit/cockpit/mfdLayout.test.ts) and 2(c) the
  orbit page's body shaded coarse from its first paint. The shaders were loaded on this tree before the commit
  (views.spec closeup-mfd and leo-sun-patch-console, HARNESS_SERVE=worktree, 2 passed: a check, not evidence).
  SAVED, NOT COMMITTED: kestrel.json's new panel hardware (2(d)), the lamps' dimming to the white card, the coating.
- NEXT (after C2): `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=<C2> -- npx vitest run tests/unit/cockpit src/core/defs tools/dev/boundaries.test.ts tests/unit/flight-ui`;
  `node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/cockpit/windows.spec.ts --project=functional --workers=1` (every moment);
  `BASELINE_ACTUAL_DIR=out/screens/cockpit/gate node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional`.

Package `cockpit`: the Kestrel capsule's interior as scene geometry in the deferred renderer, its three MFDs,
the physical attitude indicator, the window glass, the cabin light and the crew-view effects.

Owned paths: `src/render/cockpit/**`, `data/defs/visuals/cockpits/**`, `labs/cockpit/**`,
`tests/browser/cockpit/**`, `tests/unit/cockpit/**`, `tools/cockpit/**`, `public/assets/cockpit/**`, this file.

State: built, reviewed, fixed, reworked in visual rounds 1 to 6 and made frame-exact (section 13) (sections 7 to 12: what the critics and the user
listed and what was done about each item, what is still open). Sections 1-6 describe the package as it is now.

## 1. API

```ts
import { createCockpitFeature } from '@/render/cockpit';

const { feature, controls } = createCockpitFeature(renderer.context, {
  navball,                        // NavballRenderer (src/ui): the app renders it every frame into 'ui.navball'
  mfdPainter: createMfdPainter(), // MfdPainter (src/ui)
  // id?: string (default 'cockpit'), order?: number (default 100: after plumes and plasma in drawTransparent)
});
await renderer.addFeature(feature);   // init is async: it loads public/assets/cockpit/detail*.{json,png}
// Input layer: action 'mfdCycle:i' -> controls.cyclePage(i). The feature never reads the keyboard.
```

- **Whoever composes the features** must create the vehicle's vessel feature with `{ exteriorGlass: false }`
  when the cockpit is loaded (RENDER_API 17.7, request cockpit-8): otherwise the vehicle closes every capsule
  window with an opaque pane and the chase camera cannot look in.
- `CockpitControls` (contract in `src/core/contracts/ui.ts`): `displayCount` (3), `page(i)`, `setPage(i, page)`
  (RangeError on an unknown display or page), `cyclePage(i)` (walks `MFD_PAGES` in order and wraps). The
  implementation adds `onChange(listener)`.
- Which vessel: the camera's `insideVesselId`, else the active vessel, else any vessel whose vehicle has a
  `cockpit` layout and a command part. The layout is `VehicleDef.cockpit` (`kestrel`), found through
  `listSections(defs, 'visuals/cockpits/')`; it names the shared mould line it is built against.
- **The instruments describe that same vessel** (`InstrumentSource`): engines, parachutes, escape tower,
  plasma, situation, its own g load, its body rates (the attitude indicator's rate needles), part
  temperatures and heat shield come from its snapshot; the facts only the snapshot's readouts carry (SAS,
  RCS, gear, lights, the HUD's numbers, applied controls) describe the active vessel, so for any other vessel
  those lamps are dark, those switches at rest, those readouts blank, the hand controllers neutral and the
  floods off. Tunnel vision follows the vessel's own g.
- Shared resources: publishes `'ui.mfd'` (rgba8unorm-srgb 2D array, 1024 x 768 x 3, full mip chain); reads
  `'ui.navball'` (publishes the navball renderer's view itself if nobody did).
- `FrameContext.lights`: when the camera is outside the cabin, two point lights per window (in its well and
  just outside it: the lit cabin's spill onto the well and the hull around it; at most the 16 the core
  takes). The floods always burn: at the layout's `lighting.floodStandby` share of their flux, at full with
  the active vessel's lights command (`floodLevel`).
- Feature extras (tests, labs): `model(layoutId)`, `occlusion(layoutId)` (the baked occlusion stream),
  `setGlassLayers(mask)`, `setCabinExposure(ev100 | null)` and `setWindowsShut(on)` (section 14.1: the window
  panes' layers alone, the cabin at its own exposure - request core-22's stand-in -, the windows shut for the meter),
  `stats()` (`CockpitFrameStats`: active, layout, vesselId, vesselActive, lod, inside, triangles, cabinGain,
  drawnTriangles (after frustum culling), cabin polygons, sunLit, tunnel, vibration, prepare ms), `displays`
  (`MfdDisplays`: stats with paints per display, painted pages, `pacer`), `controlStates()`,
  `setDebugView(n)`, and `setAblation(mask, families)` with the `ABLATE` bits (cost attribution: single terms
  of the shading, single draws, assembly families switched off; cockpit lab `&ablate=<mask>&without=<family,..>`).
- Pure helpers (run in vitest): `buildCockpitModel(defs, id)`, `displayVertices`, `meshBvh`, `buildBvh` /
  `bvhRay`, `occlusionAt` / `occlusionSources` / `unpackOcclusion` / `bakeVertex`, `sunMapLayout` /
  `sunTileUniform` / `sunEnters`, `probeFaceMatrix` / `probeDirection` / `PROBE_FACES`, `loadCockpitLayout`,
  `validateLayout`, `bindingState` / `controlStates` / `readoutText` / `instrumentSource`, `digitMask`,
  `cabinSources`, `floodLevel`, `castCabinRay`, `insideDistance`, `openingsOf`, `seatFrames`, the penetration
  check `findPenetrations` / `wallDepthByGroup` (`penetration.ts`, section 3), the displays' pacing rule
  `DisplayPacer` (`pacing.ts`), the lamps' shadow-map projection `lampMatrix` / `lampProject` (`lampmap.ts`) and
  the full detail level's draw chunks `buildChunks` / `visibleRuns` (`feature.ts`).

## 2. What is there

Interior (`src/render/cockpit/cabin/*`, dimensions from `data/defs/visuals/cockpits/kestrel.json` and the
shared mould line `visuals/shared/kestrel-mouldline.json`):

- Pressure shell with exact openings for the four windows, the side hatch and its window; tunnel to the
  docking hatch; floor; ring frames, stringers, close-out panels with fasteners, tie-down rails.
- **Insulation blankets** (`cabin/shell.ts` `blanket`, `cabin/quilt.ts`): soft goods, modelled as such. Each
  bay's blanket bulges between the frames, its rim rolls over and tucks to the wall under the frame flanges,
  press studs pin and pinch it, the fill sags unevenly. Most bays are quilted: diamond cells, each a pillow
  pinched at its stitched seams; the mesh (1.6 cm grid) is displaced by `quiltHeight` and the shader shades
  the same relief per pixel as a surface gradient (crease, thread dashes, puckers along the seams), with
  the crease softened by the pixel footprint. Every bay turns, shifts, scales and bends its quilting
  differently; one bay in five is a plain liner panel carrying a grid of hook-and-loop squares.
- Windows: bezel (its face and outer side cast into the cabin's sun map), two panes, gaskets, fasteners,
  placards, roller-shade hardware. Outlines are sampled by curvature (`mould.ts` `roundedRectOutline`:
  half of the points on the corner arcs, 16 chords per corner at full detail).
- Side hatch: seal land, a plug door with its own seal bulb closing the seam to the frame (every detail
  level), rib grid, window, gearbox with a pump handle (hub, arm, grip), a latch drive rod running round the
  door inside the rim in guide blocks with a crank link to the gearbox, ten latches on the rim (housing,
  bellcrank link to the rod, a hook over the door's edge onto a striker post with a roller; hook drop and
  post height follow how far the flat door stands proud of the conical wall), hinges, a flanged
  pressure-equalisation valve with a T handle, counterbalance strut, placards. Docking hatch with hub, crank
  and dogs.
- Three couches at the shared seat points: upholstered pads meshed on a grid of their unfolded cover
  (surface coordinates metric and planar on the top panel, by arc length over the roll and the side: one
  thread pitch everywhere), back, thigh and shin pads stitched down in channels (`UPHOLSTERY`), piping cord,
  head rest with wings, arm rests, pans ending at their pads, side rails, hinge tubes at hip, knee and foot,
  struts, pallets, five-point harness in natural webbing (a 1.6 mm band laid ON the pads: resampled every 6 mm
  onto the highest surface under it, bridging the channels) with adjusters and a metal rotary buckle. Commander and pilot: a
  sculpted rotation controller, a translation controller, a throttle.
- Console: five sections **fitted to the hull** (section 9): each face plate is limited row by row to the
  half-width the conical wall leaves at that height, so its hull-side edge is the wall's own curve at a
  constant stand-off (clear of the blankets' crowns) with a rubber seal bead along it; a closed body behind
  each plate stands clear of the ring frames and follows the wall back as the cone narrows (0.32 m deep),
  two brackets per side to the structure, the lowest section with a skirt closing the space under the
  console. A layout whose instrument hangs over a plate's hull-side edge is refused at build time. The faces
  are meshed on a regular 1.4 cm grid with lines along the outline of
  every large mounted part (so the baked contact shadow of a bezel is an even band), close-out beads along
  the hinge lines of the tilted sections, cover strips with fasteners over the butt joints, three MFD bezels
  with six page keys above the screen's page tabs, the attitude indicator (retaining ring, domed cover
  glass, slotted recessed fasteners, three rate needles on outer scales), 18-lamp caution and warning panel,
  master alarms, 31 toggle switches in five groups (keyed washer, hex nut, bushing, bright bat-handle lever;
  wicket guards between them; name above, position legends above and below the lever's throw; group lines),
  rotary selectors, seven-segment readouts, lamps. Wall panels with breakers, six flood lights (two beside
  the forward windows over the console, two on the aft side walls over the couches, two low by the floor:
  all where the cabin sees them), hand holds, lockers, ducts (32 sides), cable bundles (slack between
  clamps, grommet and backshell at both ends), extinguisher, flight-data-file pouch, two soft stowage bags,
  a printed entry cue card on hook-and-loop. Every fixture's place is in the layout file (`fixtures`); the
  builder seats each body clear of the blankets, frames, close-out panels and the floor under it and builds
  what carries it (stand-offs, legs, strap ends, clamps) as `mount:*` assemblies.
- Labels (174 placards, 2048^2 atlas painted at init, sampled anisotropically) are decals drawn after the
  interior with their ink as coverage into RT0 and RT5 only; every label is right-reading from the side it
  faces. Lamp-lens legends share one cap height.
- Detail levels: lod0 **about 281,000** triangles (inside, or closer than 6 m, hysteresis to 7 m), lod1 about
  24,000, lod2 about 7,000; about 273,000 vertices; 106 animated controls; 45 materials. Model build (with the lod0 BVH) under
  a second.

Materials: every `detail` kind samples a baked tileable detail layer (`public/assets/cockpit/detail-n.png`,
`detail-m.png`, `detail.json`; 8 layers of 512^2, 5 MB; `tools/cockpit/bake-textures.ts`, procedural, no API
key, no spend). Per material in the layout file: `wear` (the share of a chamfered edge's length worn through,
along the middle of the chamfer in runs with frayed ends, and what shows there: dull grey under dark
finishes, primer and metal under light paint), `grime` (the texture's mask in modelled cavities) and
`variation` (tone and gloss from part to part).

Instruments (`instruments.ts`): switches, guards, lamps, selectors, readouts (thresholds in `kestrel.json`
`alarms`), rate needles (`RATE_FULL_SCALE` 5 deg/s). Switches without a binding rest at their `fixed`
position.

MFDs (`displays.ts`): the shared `MfdPainter` paints each display into an OffscreenCanvas at 15 Hz,
staggered; uploaded into mip 0 of its layer, then the mips (all 'cockpit.mfdUpload'). The screens show the RGB
stripe structure up close, their brightness follows the cabin light, an anti-glare cover glass lies over them;
their light is complete in the emission the cockpit writes (the interior's black record, section 4 item 8).

### Light (`lighting.ts`, `occlusion.ts`, `sunmap.ts`, `probe.ts`, `shaders.ts`)

Every interior pixel is lit by the cockpit's shader and written as emission. The G-buffer record is a black,
rough, standard surface with ambient occlusion 0 (never the cloth path: its shadow lookup turns the normal
toward the sun and stepped out of the shell, which lit the blankets' rims), so the core's deferred pass adds
nothing even where its cascades cannot resolve the shell. In the core's every-frame cascades the interior is a
moving caster drawn as a closed shell (lod2 plus the window openings plugged at the inner wall, blown up 3 %
about the cabin's centre so that it holds every full-detail surface), so the core's sun never reaches the cabin.
Debug views: eature.setDebugView(n) / cockpit lab &dbg=n (1 material ids, 2 the sun through the
apertures, 3 that times the sun map, 4 probe reflection, 5 polygon sources, 6 bounce, 7 sunlight, 8 emission,
9 face normals, 10 baked AO, 11 albedo); &hull=0 drops the lab's exterior stand-in.

- **Sun.** The core's BRDFs x sun illuminance at the vessel (eclipses, atmosphere, the core's depth-resolved
  cloud shadow, chunk `cloud_shadow`) x the glazing's transmittance x visibility:
  - through the windows, analytically: each window is a prism of the shared rounded rectangle from the outer
    mould line to the bezel's inner edge; both ends clip the solar disc. Between the two ends only what
    stands in the opening itself is lit; a sun closer than about 2 degrees to a window's plane does not get
    through its well; the penumbra's radius is bounded (3 cm);
  - past the interior's occluders: the cabin's sun map (`sunmap.ts`), 2048^2, one **tile per window the sun
    enters**, fitted to the cross-section of that window's beam: 0.2-0.6 mm texels. Casters: the drawn detail
    level without the enclosure (wall, floor, tunnel, bezel tunnels, blankets), slope-scaled depth bias;
    receivers: analytic receiver plane, blocker search (penumbra from the NEAREST blocker), 5 x 5 to 7 x 7
    bilinear comparisons 1.5 texels apart where that suffices over a penumbra of at most 6 mm, at least four
    texels on a receiver the light grazes. Soft goods under a sun that only skims them are shaded by their own relief.
  - **covered windows**: a window another part of the vessel covers (a part whose visual params.windowPorts
    lists window ids: the launch escape system's boost cover) lets no sky, sun or glow in until that part is
    gone (coveredWindows, CockpitFrameStats.covered).
- **Sources as polygons**: up to 24 Lambertian area lights per pixel (vector form factor): the windows
  (probe radiance about the window axis, seen only within the cone the window's well leaves open, plus the
  window's flickering share of the entry plasma), six floods (`lightsOn`), three displays; each times the
  vertex's **baked visibility of that source**.
- **The cabin probe** (`probe.ts`): every frame the cabin is drawn into a 128^2 cube from its centre (part
  frame; the lod1 interior with diffuse light only, the displays, what comes in through the windows), six
  faces in one pass, then one compute pass: the cube's blurred mips and the bounce light's nine
  spherical-harmonic coefficients (from the reflecting surfaces only; emitters reach surfaces as polygons).
  It gives every glossy and metallic surface, the window panes, the cover glasses and the attitude
  indicator's glass an image of the cabin along the reflected ray (parallax-corrected against the cabin's
  cone, specular occlusion from the baked AO, brushed metal with a bent normal), and every surface
  inter-reflected light with a direction (irradiance about its normal x baked AO), fed back into the next
  frame's probe. There is no uniform ambient term any more. The sunlight a patch throws back into the cabin
  is part of this bounce.
- **The flood lights' shadow maps** (`lampmap.ts`, round 5): one perspective depth map per lamp (1024^2, a layer
  of a depth array; `transport.lampMapSize`) from the middle of its lens along the lens normal over its beam
  (63 degrees to every side), casters = the full detail level without the enclosure, rendered at start and,
  one layer a frame, after a lever, a guard, a selector or a hand controller moved. `cabinLight` reads it per
  pixel inside the beam (the point moved a texel and a half off its surface, four bilinear comparisons) in
  place of the vertex's baked visibility of that lamp, which remains the test of whether the lamp reaches the
  surface at all and the visibility of the lens's spill outside the beam (`floodBeam`: three tenths of the
  lens's luminance leave it to every side, the rest in the beam). A lamp that adds under four per cent of what
  a surface already receives is not looked up (`LAMP_SHADOW_MIN`).
- **Occlusion bake** (`occlusion.ts`): at init, on the GPU, per vertex of every detail level against that
  level's BVH: ambient occlusion (96 rays within 0.45 m), and per window, per display and **per flood** the
  unblocked share of the form-factor kernel (24 points each); one sample pattern for all vertices (smooth
  interpolation). 24 bytes per vertex. Thin overlays lying on other surfaces (harness webbing, hook-and-loop,
  press studs, switch mount hardware, fasteners) are drawn but do not occlude.
- Glass: per pane a multiplicative and an additive draw; window glass mirrors the cabin (the probe, with
  the displays and floods as exact images on top; the two panes' images lie apart); a thin, even film of
  dust with sparse specks and hairline scratches scatters the sun; `applyAtmosphere` in both draws.

Crew view: in the interior camera only, tunnel vision above 6 g and structure-borne vibration.

## 3. Verification

| Acceptance item | Result | Where |
|---|---|---|
| No interior vertex outside the mould line minus the wall thickness | all three LODs | `tests/unit/cockpit/geometry.test.ts` |
| Window frames and hatch within 2 mm of the shared openings | 48 points per opening, recomputed from the file | same |
| Couches at the shared seat points; commander's line of sight; display quads planar, texel density | pass | same |
| Labels right-reading | pass | same |
| cyclePage / setPage validation; setPage reflected in 'ui.mfd' within 100 ms; keys 9 / 0 / minus | pass | `instruments.test.ts`, `cockpit.spec.ts` |
| MFD content equals the HUD strings | pass (standing on the ground the orbit page shows a dash, flight-ui round 1) | `instruments.test.ts`, `cockpit.spec.ts` |
| Rate needles | each slides with the body rate about its axis, stops at full scale | `instruments.test.ts` |
| Light transport | BVH = brute force; occlusion plausibility; sun-map tiles hold each window's beam at < 1 mm texels; plugs; casters; **no ray leaves the cabin except through a window pane** (24,000 rays from four points); probe faces drawn with the axes they are read with | `light.test.ts` |
| GPU occlusion bake = CPU reference | 300 vertices, 4,800 values: mean abs difference 0.0008, 99.5th percentile 0.002, 2 values flip (a source seen edge-on) | `cockpit.spec.ts` |
| Reviewed screenshots over the real world | 8 views in the integration lab | `world.spec.ts` (`out/screens/cockpit/world-*.png`) |
| Reviewed screenshots in the cockpit lab (stand-ins outside the cabin) | 13 views | `views.spec.ts` |
| **No assembly in the hull, in what lies on it or in another assembly** (request cockpit-lead-1): hull and floor analytically, blankets / frames / close-outs as skins, solids against solids, 3 mm; mounts end at the wall | nothing found (it found 123 pairs before round 3) | `penetration.test.ts` (`penetration.ts`) |
| **The cabin in the game** (`src/app`, the player's cockpit rig, nothing toggled, metered exposure): the frame's median above 22 of 255, under a quarter black, under a fifth clipped | 5 views | `tests/browser/cockpit/app.spec.ts` (`out/screens/cockpit/app-*.png`) |
| expectNoErrors | cockpit lab specs; world spec: cockpit loaded, active, no cockpit problem or error | all |
| What a window shows, layer by layer; the two exposures with stand-ins (request core-22) | pictures and numbers per moment (section 14.1) | `windows.spec.ts` (`out/screens/cockpit/windows/`) |
| MFD 3's resource column: no text over text or over a bar | every vehicle of the library, every run of its stage groups | `tests/unit/cockpit/mfdLayout.test.ts` |

Perf of round 1 below; this round's numbers are in section 8. `scene=leo` from the commander's seat, 2560 x 1440, attribution mode, 7 ms GPU ballast, RTX 5090. Five
runs on 2026-11-11 while the other four GPU slots of the gate were taken by other agents' browser jobs
(provisional under rule 16):

| | p50 | p99 (runs) | budget |
|---|---|---|---|
| `cockpit.gbuffer` | 0.41 | 0.64, 0.64, 0.64, 0.66; one run 2.67 (see below) | |
| `cockpit.probe` + `cockpit.probeFilter` | 0.039 + 0.029 | 0.072 | |
| `cockpit.sunMap` (one tile) | 0.036 | 0.040 | |
| `cockpit.ambient`, `cockpit.shadow` | 0.006, 0.002 | 0.008, 0.002 | |
| interior total | **0.52** | **0.76, 0.76, 0.77** (met); 2.81 in the loaded run | 0.8 |
| `cockpit.transparent` (glass) | 0.019 | 0.020 | 0.2 |
| `cockpit.mfdUpload`, mean per frame | | 0.016 | 0.2 |
| display paint + upload + mips, CPU mean per frame | | **0.35, 0.40, 0.40, 0.43, 0.45** | 0.4 (**not met in three of five runs**) |
| cockpit total (p99 sum) | | **0.79, 0.80, 0.81** | 1.2 (met) |

The run with p99 2.67 ms had the same p50 (0.416) and a mean of 0.48: a handful of frames stretched by
other GPU work on the machine. The display CPU line moved with the machine's load and with the MFD painter,
which flight-ui made heavier in its own round; the cockpit's share (canvas to texture, mips) did not change.
The last run of this round is recorded in section 7.

Commands:

```
npm run typecheck:paths -- src/render/cockpit labs/cockpit tests/browser/cockpit tests/unit/cockpit tools/cockpit
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/render/cockpit tests/unit/cockpit src/core/defs
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cockpit --project=functional
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cockpit/cockpit.perf.spec.ts --project=perf
node tools/dev/heavy.mjs --class=bake -- npx tsx tools/cockpit/bake-textures.ts     # only to rebake the detail maps
# visual rounds: shoot variations (lab queries with &dbg=n / &hull=0, or world views with recipe overrides)
# COCKPIT_PROBE=<list.json> COCKPIT_PROBE_OUT=<dir> node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cockpit/zz-probe.spec.ts --project=functional
```

Labs. Cockpit lab (functional evidence; its outside views land in `out/screens/cockpit/lab/`): `/labs/cockpit/?scene=pad|leo|leo-earth|night|reentry|moon`, `look=`, `seat=`, `eye=`,
`at=`, `aim=`, `nadir=`, `view=chase&window=<id>&distance=<m>&target=<point>`, `ec=<EV>`, `g=`, `throttle=`,
`lights=1`, keys 9 / 0 / minus. Everything outside the cabin is a stand-in there. The acceptance views are
shot in `/labs/integration/` by `tests/browser/cockpit/world.spec.ts` (the camera and the sun placed through
`window.__integration` and a free camera computed in the page; no exposure compensation):
world-pad-noon-forward-window, world-leo-earth-side-window, world-leo-sun-patch-console,
world-night-displays-floods, world-reentry-plasma, world-moon-horizon, world-chase-window-sun,
world-chase-window-night.

## 4. Deviations from the brief (and why)

1. **The cabin's sun is the cockpit's own**, not the core's cascade 0: analytic window apertures plus the
   cabin's tiled sun map (section 2). The interior is still a moving caster in the every-frame cascades.
2. **Flood lights and display glow light the cabin as area lights in the cockpit's shader** with baked
   visibility, not as `FrameContext.lights` (isotropic and unshadowed: they would light the hull's outside
   and the cabin behind every fixture). `FrameContext.lights` carries only the cabin's spill out of the
   windows when the camera is outside.
3. **Interior pixels write ao = 0**; the cabin's ambient light is the probe's bounce x the baked occlusion.
4. **Triangle count**: lod0 267 k of the ~400 k allowed.
5. **Texel density** read as "at least 1.5 display texels per screen pixel from the seat" at the rig's
   default 70 deg.
6. **LOD switch** is hard with hysteresis (outside, beyond 6 m).
7. **`displays.tabSpan`** (0.66) in the layout file mirrors a constant of the MFD painter (the share of the
   screen width its page tabs span); the bezel's page keys sit above the tabs. If flight-ui moves its tabs
   this number must follow (a request for an exported constant was not filed).
8. **The screens are not written as `MATERIAL_ID.display`** (the brief's wording): the core lights that record
   as a glossy dielectric with every local light, and a plume's lights washed the pages out in the climb
   (request app-integration-5). Their image, at the brightness the cabin's light sets and through the front
   glass's angular transmission, is written as emission with the interior's black record.
9. **The floods are not off without the lights command** (the brief ties them to `lightsOn`): they burn at
   `lighting.floodStandby` (0.3) of their flux and the command brings them to full. A cabin that is black
   until the player finds the lights key reads as broken (the lead's item 2 of round 3).
10. **The displays are not always painted at 15 Hz** (the brief: 15 Hz, staggered). The rule (`pacing.ts`, the
    lead's decision of round 5): nothing is painted while no camera can read the screens; a display showing a
    fast flight-data page (`displays.fastPages`: flight, entry, landing) is painted 15 times a second whatever
    the page costs; the other displays share what those leave of `DISPLAY_CPU_BUDGET` (0.36 ms of main thread
    per 60 Hz frame for all displays; the brief's own line is 0.4 ms; request app-integration-12) by their
    paint cost, never under `displays.slowMinHz` (2 Hz); one paint per frame unless a fast page would
    otherwise fall under its rate.
11. **The full detail level is drawn in frustum-culled chunks** (round 5): the brief's "reduced LOD when the
    camera is outside" is unchanged; inside, what lies beside and behind the view is not sent to the GPU.

## 5. Requests

- cockpit-1 .. cockpit-4: resolved earlier.
- **cockpit-5, cockpit-6** (core, resolved 0dbebd3, 9997263): interior metering with a night key (only out of
  the sun) and a bounded highlight term (1.25 EV).
- **cockpit-7** (core, resolved 703b7c3): interior metering weighs what fills the frame through the windows
  (from a tenth to four tenths of the frame): leaning to the window, the Earth is exposed as from outside.
- **cockpit-8** (integration lab, resolved cae38b8): the vehicle is created without its opaque outer panes
  when the cockpit is loaded.
- **cockpit-9** (vfx): the sheath is drawn for a camera inside the vessel since c3568bf (the request file was
  still marked open when this was written); the cockpit draws nothing of the outside itself.
- **cockpit-10** (core, resolved c417fb0): the cascade filter's grain on the window wells at arm's length.
- **cockpit-11** (vehicle-pad, resolved 9a5339a): boost cover ports over the hatch window and the commander's
  forward window, declared as `params.windowPorts`; dark lining. The cockpit reads the ports (covered windows).
- **cockpit-12** (core, OPEN): interior camera: a highlight bound that grows with the sunlit share and a
  longer shoulder, so sun patches and Earth-filled windows keep texture.
- **cockpit-13** (vfx + contract, OPEN): publish the sheath's window radiance as a shared GPU resource, so the
  cabin's entry light (today the layout's `plasmaLuminance` / `plasmaColor`) matches the panes by construction.
- **cockpit-14** (core, resolved 6a2fb76): a change of `CameraState.kind` is a cut: the exposure follows the
  new view's target within a quarter of a second (it took three to four seconds from the chase view's
  daylight exposure: the "black cockpit" of the mission pictures).
- **cockpit-15** (app-integration, the mission spec; open when this was written): wait for the exposure
  before the two cockpit pictures.
- **cockpit-lead-1** (against the cockpit, resolved in round 3): the cabin's parts interpenetrate.
- **app-integration-5** (against the cockpit and the core, resolved 27fb5c8 / 38da0ee): exterior local lights
  in the cabin and on the screens.
- cockpit-cs-1 (against the cockpit, resolved 77e2f72): the cabin's cloud shadow through the core's chunk.

## 6. Known weaknesses (honest)

- **Not film-grade.** The cabin reads as a built, lit, soft-and-hard interior, but the detail layers are still
  the procedural bake (no photographed or generated PBR sets; none of the 50 USD budget spent); no crew; the
  stowage is two soft bags and a checklist card (no tape, loose items or document pouches beyond the flight
  data file); hard parts are boxes with chamfers; ring frames, close-outs and lockers carry little breakup.
- **Lamp shadows are a point source's**: since round 5 every flood has a shadow map (section 2), so levers,
  straps, bags and the console throw shadows and stand in contact shadows; the map is taken from the middle of
  the lens, so a shadow's edge is as soft as the filter (about three texels: a few millimetres), not as the
  lens's length would make it far from the caster. Window, display and bounce light are still shadowed per
  vertex (baked visibility and ambient occlusion).
- **Range**: an interior camera cannot hold a sunlit landscape and the cabin in one exposure. The core's
  meter stops down up to 3 EV for bright areas of a few per cent (cockpit-12, part 1): since round 3 (the
  windows' light at its true level) a sun patch on the console is about four stops over an Earth-lit cabin and
  keeps its texture; in a cabin lit only by its lamps it still clips. The noon
  sky through a window clips (the sky is not lit geometry, the interior meter cannot weigh it). Leaning to the
  window the Earth is exposed correctly and the frame goes dark, as in a photograph.
- **Entry**: the panes show the vfx sheath (cockpit-9) as a near-white lavender glow, not yet the streaked
  pink-magenta field of the EFT-1 frames (the vfx package's look). The cabin's entry light is the layout's
  value until vfx publishes 'vfx.plasmaWindow' (cockpit-13).
- **Window wells** at grazing sun: the core's fix (cockpit-10) smooths the cascade's grain where a texel
  covers several pixels; at the hatch window and the lunar side window some grain remains on the exterior's
  well faces.
- **Lunar view**: the side window's axis points 32 degrees up and its well is deep: looking toward the horizon
  the well's far wall fills the upper part of the opening; the ground below is blown out (as in AS11-36-5390).
- Perf: the display CPU line sits at its limit (section 3).
- Baked visibility is at the controls' rest pose; the probe is the lod1 interior at 128^2 (reflections in
  flat glass are soft, about 0.7 degrees per texel; coarse mips are sampled twice, a half texel apart).

## 7. Visual close-out, round 1 (2026-11-11)

Round 0 verdict: photo 3, artifact 3.5 (list: `out/qa/wave2/cockpit.md`, 24 items). What was done per item;
screenshots are in `out/screens/cockpit/` (`world-*` = integration lab, the others = cockpit lab).

| # | Item | Done | Screenshot |
|---|---|---|---|
| 1 | Clay render, nothing reflects (blocker) | The cabin probe: reflections for every glossy and metallic surface and every glass; the uniform ambient term is gone, bounce light has a direction (normals and detail shade); brushed metal, cloth sheen; edge wear as lines. NOT done: photographed / generated texture sets, clutter (bags, tape, slack beyond the cable runs). | world-pad-noon-forward-window, world-night-displays-floods, closeup-switches |
| 2 | Blankets are boxes with a net (blocker) | Rebuilt as displaced soft goods with real quilting relief in mesh and shader, stitched seams, rolled rims, studs, per-bay variation, liner panels (section 2). | world-pad-noon-forward-window, night-displays-floods, closeup-switches |
| 3 | Sun patch with comb edges (blocker) | Cause: resolution (2 mm texels stretched by the grazing light). Per-window tiles at 0.2-0.6 mm, slope-scaled caster bias, analytic receiver plane. Found and fixed on the way: the wall beside a window was lit inside the slab between the aperture's two ends. NOT added: the browser test with the sun at 8 / 15 / 30 degrees. | leo-sun-patch-console, closeup-mfd, world-leo-sun-patch-console |
| 4 | Window views were stand-ins (blocker) | `world.spec.ts`: eight views in the integration lab over the real Earth, Moon, sky, clouds and vehicle exterior, at the metered exposure (requests 5-8). | world-leo-earth-side-window, world-moon-horizon, world-pad-noon-forward-window |
| 5 | Night chase view black, spec failing (blocker) | Both labs: the camera on the line from the seat out through the window at 0.7 m; cabin light spills into the wells (local lights); request 8 removed the vehicle's opaque pane. Spec passes without a lower threshold. | world-chase-window-night, chase-window-night |
| 6 | No direction / falloff / shadow, night brighter than noon | Probe bounce instead of the uniform term; each flood its own baked visibility; floods dimmed (4 x 120 lm + 2 x 65 lm); night key in the core. NOT done: cast shadows of thin parts from the floods. | world-night-displays-floods, night-displays-floods |
| 7 | Light through the hatch seam | The door's seal bulb closes the annulus in every detail level; unit test: no ray leaves the cabin except through a pane; the cascades' shell holds the full-detail interior. A bright broken line along the door's upper-right edge is STILL in the lab's hatch view; three causes were tested and excluded (see below). | hatch-mechanism |
| 8 | Night panes flat grey | The panes mirror the probe's image of the cabin with the displays and floods on top; black space behind. | world-night-displays-floods, night-displays-floods |
| 9 | Reentry = pad view with a filter | Per-window plasma share flickering at 4-12 Hz, hue wandering orange to pink, 320 cd/m^2 at full intensity (within about four stops of the lit cabin, as the core's tone curve needs to keep a hue), floods on, window light only inside the cone the well leaves open. The lab frame shows glowing coloured windows and a gradient. In the integrated scene the panes are black (cockpit-9, open). | reentry-plasma; world-reentry-plasma (open) |
| 10 | Occlusion stains follow the mesh | One sample pattern for all vertices, 96 AO rays; console faces on a part-aware regular grid; mount hardware and fasteners as non-occluding overlays; grime no longer driven by baked AO. The hatch pocket floor is still a ring of radial quads. | night-displays-floods, closeup-switches, closeup-fdai |
| 11 | Console: slit, floating slabs, empty lower panel, black hardware, hidden legends | Close-out beads on the hinge lines (no slit), cover strips with fasteners, 16 more switches in three groups with wickets and group lines, legends above and below the lever's throw, bright levers through the probe. NOT done: side cheeks, back cover, visible mounts. | closeup-switches, world-night-displays-floods |
| 12 | Sun patch one flat white | Core metering stops down by up to 1.25 EV for cabin highlights (5, 6). In a dim cabin (lab) the bezel and the keys read inside the patch; in an Earth-lit cabin the patch still clips. | leo-sun-patch-console, world-leo-sun-patch-console |
| 13 | Dotted white hairlines at blanket rims | Rims tucked under the frame flanges; the unbounded representative-point specular is gone; bezels cast into the sun map; skim fade. The look-back view is clean of the 254-white dotted lines; thin ragged bright lines REMAIN at the rims of the blankets nearest the forward windows in the pad view. The magenta-clear test was not added. | look-back-couches-hatch, pad-noon-forward-window |
| 14 | Frost on the panes | An even thin veil, sparse specks (a fifth of a per cent of 1.2 mm cells), wipe arcs, scratches. | world-leo-earth-side-window, pad-noon-forward-window |
| 15 | Worm stipple on window wells | NOT fixed: the wells are the exterior's surface under the core's cascade filter; a cockpit liner through the wall breaks the brief's geometry criterion (tried, removed). Request cockpit-10. | hatch-mechanism |
| 16 | Polygonal corners | Outlines sampled by curvature: 16 chords per corner at full detail, wall hole, bezel, gaskets and panes from the same points. | world-moon-horizon, world-pad-noon-forward-window |
| 17 | Blank pale squares | Hook-and-loop only as grids of 24-30 mm pads on plain liner panels, seated on the cloth, square to the bay. | world-pad-noon-forward-window |
| 18 | Hatch mechanism | Perimeter drive rod, guides, crank link, hook latches on striker posts, real handle and valve, worn paint colours (section 2). | hatch-mechanism |
| 19 | Couches | Pads re-meshed with planar metric fabric coordinates, stitched channels, piping; pans end at their pads; hinge tubes; contrasting webbing; rotary buckle; paint colours toned down. NOT done: a rebuilt load path (side beams, struts to hard points), wrinkles. | look-back-couches-hatch, chase-window-night |
| 20 | Attitude indicator | Retaining ring, domed cover glass that mirrors the cabin, recessed slotted fasteners, three rate needles driven by the vessel's body rates. The ball's artwork is flight-ui's (revised in its round). NOT done: error needles. | closeup-fdai, world-leo-sun-patch-console |
| 21 | Edge wear as dots | Wear along the middle of the chamfer in runs with frayed ends; dull grey under dark finishes. | closeup-switches, hatch-mechanism |
| 22 | Caution and warning legends | One cap height; anisotropic atlas sampling; unlit legends a little lighter. | night-displays-floods |
| 23 | MFD keys, perf screenshot | Six page keys above the page tabs; `perf-1440p-leo-seat.png` regenerated. Page layout is flight-ui's. | closeup-mfd, perf-1440p-leo-seat |
| 24 | Cable bundle ends in mid-air | Grommet and connector backshell at both ends, slack between the clamps. | world-pad-noon-forward-window |

**The two artefacts left (7, 13).** Excluded by test: (a) the wall lit inside the aperture's slab (that was
real and is fixed: it showed as white discs round the windows in the first real-world frames); (b) the
core's sun leaking past the coarse cascade shell (the shell now holds the interior; no change); (c) a sun
that skims a window's plane turning the cabin half-lit through an unbounded penumbra (bounded now; no
change). Not yet tried: an id / albedo debug view at those pixels, as the QA list suggests.

**Other things this round found in the real-world frames** (none visible in the cockpit lab): an analytic
sun-patch polygon placed on whatever small part the window's centre ray hit first (removed: the probe
carries the patches' bounce); polished press studs blooming in Earth light (a satin stud material); the
vehicle's opaque panes (cockpit-8); the black windows during entry (cockpit-9).

**Measured perf, last run of the round** (all of the package's screenshots regenerated just before it; the
other four GPU slots busy): interior p99 **0.765 ms** (G-buffer 0.642, shadow 0.0025, ambient 0.008, sun map
0.039, probe and its filter 0.074; p50 sum 0.52) against 0.8; glass p99 0.026 against 0.2; display uploads
0.015 ms GPU mean against 0.2; cockpit total 0.806 against 1.2: the GPU lines are met. Display paint + upload
+ mips on the CPU: **0.45 ms** mean per frame against 0.4: NOT met in this run (0.35 to 0.45 over the five
runs of the day; the spec fails on that line). The painting is the shared MfdPainter's (flight-ui, heavier
since its round 1); the cockpit paints 0.75 pages per frame (three displays at 15 Hz), as the brief asks.

**Last functional run**: unit 36 / 36, cockpit lab specs 19 / 19, world views 8 / 8 (the pad view re-run on
its own: in the full run the lab had not loaded the cockpit for that one page, another package's shader
being mid-edit), `tools/dev/boundaries.test.ts` green.

## 8. Visual close-out, round 2 (2026-11-11)

Round 1 verdict: photo 4, artifact 4 (lists `out/qa/wave2/cockpit.r1.photo.json`, `cockpit.r1.artifact.json`).
Taken over mid-round from an agent whose account hit its limit (it had added the debug views and extracted
the world recipes to `world.ts`). The reviewed pictures are now `out/screens/cockpit/world-*.png` (integration
lab, the real world) and the cabin-only lab views (`closeup-*`, `look-back-couches-hatch`, `hatch-mechanism`);
lab views whose picture depends on the lab's stand-ins went to `out/screens/cockpit/lab/`.

**Causes found with the debug views** (`&dbg=n`, section 2): the bright lines at the blanket rims, the hatch
seam's light and the salt-and-pepper grain beside the hatch did not change between debug views, so they were
not the cockpit's shading. Two causes: (1) the core's deferred pass lit interior pixels: the cockpit wrote the
cloth material id, whose sun-shadow lookup turns the normal toward the sun and steps out of the cabin's
shadow shell (rims, grain); (2) the hatch door was an open shell: through a 2 mm slit between its seal bulb
and the frame's seal, and round the hatch window's bezel, the eye saw the outside (seam line, ring arcs).

| Item (photo / artifact lists) | Done | Screenshot |
|---|---|---|
| Reentry: pink clay cabin, black panes (blocker, both) | The vfx sheath now shows through the panes (cockpit-9, vfx). The cabin's plasma light: EFT-1 colour (lavender-pink, wandering to salmon), 50 cd/m^2 at full intensity, through each window's prism; taken from `'vfx.plasmaWindow'` once vfx publishes it (cockpit-13; core part done). The uniform pink was the vfx's glow LIGHT (a local light ahead of the windward face) lit into the cabin by the core's deferred pass: with the interior's G-buffer record a black metal it no longer reaches the interior; the cabin keeps its floods, the pink tints the frames and surfaces near the windows, the panes glow (235 / 255, hued). | world-reentry-plasma |
| Lunar view not the Moon (blocker, both) | Sun placed (30 degrees up, to the side), floods on, the head 38 cm from the side window looking 10 degrees above the horizon: black sky, blown-out ground, the cabin readable under its floods (AS11-36-5390). The spec skips a view when any scene package is missing (it passed with no Moon before). NOT done: neutral, textured ground at Y 0.3 (the window clips; the deep well's far wall fills the upper opening). | world-moon-horizon |
| Pad: windows full of the boost cover's quilted lining (blocker, both) | cockpit-11 (vehicle-pad): ports over the hatch window and the commander's forward window, dark lining. The cockpit reads `params.windowPorts`: covered windows let in no sky, sun or glow. View leans to the ported window: a cloud and the tower's rigging show through it. NOT done: the noon sky through the pane still clips (sky pixels are not lit geometry, the interior meter cannot weigh them). | world-pad-noon-forward-window |
| Blanket rim hairlines (major, both) | Cause (1). Interior G-buffer record is a black, fully rough metal with AO 0, never cloth: the core adds nothing. Gone in every view. | world-pad-noon-forward-window, look-back-couches-hatch |
| Hatch seam glows, ring arcs, drive rod a white line (major, both) | Cause (2): seal bulb ends inside the frame seal; the door has an outer skin (a closed body); window light only through each window's prism (`windowOpening`, per pixel: nothing beside a window); the latch drive in satin steel. | hatch-mechanism |
| Salt-and-pepper grain beside the hatch (major, both) | Cause (1); gone. Window wells: core fix cockpit-10. | hatch-mechanism |
| Sun patch white hole (major, both) | Core meter stops down up to 3 EV for bright areas of 1-8 % (cockpit-12, part 1; part 2, a camera-dependent shoulder, declined). The patch still clips at +6-7 EV. | world-leo-sun-patch-console |
| Stepped penumbra fans (major, both) | Filter taps 1.5 texels apart where 7 x 7 suffices (was a fixed 6 x 6 over up to 6 mm), penumbra from the nearest blocker, at least four texels on grazing receivers. Very wide penumbrae (far blockers) still show faint bands; caster teeth remain at a few grazing bezel sides. | closeup-mfd |
| FDAI dome shards (major, both) | Probe mip floor from the reflection's angular footprint; instrument glass satin (0.3); coarse probe mips sampled twice. NOT gone: irregular dark/bright fragments on the retaining ring itself (its specular occlusion from per-vertex baked AO); the close-up is now shot under the instrument's own lighting and the floods (the sun patch beside it made the core's new meter stop the cabin down). Error needles not built. | closeup-fdai |
| Annunciator torn into shards (major, artifact) | Lens caps stand 1 mm proud of the housing (were coplanar). | world-pad-noon-forward-window, world-night-displays-floods |
| Harness: flat bands with spikes through the pads (major, both) | Webbing laid on the pads with thickness (section 2), adjusters, metal rotary buckle with tongues. | look-back-couches-hatch |
| Console: slabs, cabin visible under it (major, photo) | Bodies closed to the wall, skirt under the lowest section, console 32 mm off the wall (clear of the blankets' pillows). | world-night-displays-floods, closeup-switches |
| Hatch door smears (major, both) | Pocket floor in seven rings; window light per pixel through the prism; coarse probe mips no longer blocky. | hatch-mechanism |
| Night views bimodal, chase spec failing (major, both) | The spec asserts its preconditions: every scene package loaded (skip otherwise), floods in the recipe's state; the chase is framed from 1 m with the hull lit by the cabin's spill (a second point light outside each window), passing at 26 % black. | world-chase-window-night, world-night-displays-floods |
| Night: even beige fill, no pools (major, both) | Floods are beams about their lens normal (half power at about 55 degrees): pools, darker walls; the night frame's median fell from 51 to 15. NOT done: cast shadows of thin parts. | world-night-displays-floods |
| Earth window: satellite picture beside a black slab (major, photo) | Leaning three quarters of the way: the Earth exposed with land, sea and cloud; the well's walls catch the Earth light (the prism term lights them). NOT done: the frame is still very dark at that exposure. | world-leo-earth-side-window |
| Window wells grain (major, artifact) | Core, cockpit-10 (resolved c417fb0). | world-pad-noon-forward-window |
| Clay render / empty clean set (major, both) | Two soft stowage bags with straps and cam buckles, an entry checklist card on hook-and-loop, 32-sided ducts, rounder cables. NOT done: photographed / generated texture sets, crew, more clutter. | look-back-couches-hatch, world-night-displays-floods |
| Blankets through the console edge (major, artifact) | Console 32 mm off the wall. Quilt pitch per bay and diagonal-aligned mesh NOT changed. | world-night-displays-floods |
| Look-back a dark jumble (major, photo) | Floods on in that view; harness and buckle rebuilt. Couch load path NOT rebuilt. | look-back-couches-hatch |
| Lower position legends invisible (minor, both) | One ink and back-light for all nomenclature. | closeup-switches |
| SIDE LEFT placard glowing (minor, photo) | Window light through the prism (nothing reaches a placard beside the window). | world-moon-horizon |
| Stitch ladder (minor, artifact) | Thread 0.5 mm wide in a narrower groove, soft gaps, faded with the footprint. | closeup-switches |
| Stand-in frames among the reviewed (minor, photo) | Moved to `out/screens/cockpit/lab/`. | - |
| Brushed cylinder bands, guards as thin glowing brackets, display key legends, MFD 3 text, weave moire (minor) | NOT done this round. | - |
| Earth terraced cloud / sea contours (minor) | Other packages' (atmosphere-clouds, ocean); not re-filed. | - |

Requests this round: cockpit-11 (vehicle-pad, resolved), cockpit-12 (core, resolved part 1 / declined part 2),
cockpit-13 (core part resolved; the vfx publish pending, `NOTICE-core-1`). Resolved against the cockpit:
app-integration-5 (exterior local lights lit the cabin: the black metal record answers it).

**Measured perf** (cockpit.perf.spec.ts, scene=leo from the seat, 2560 x 1440, 7 ms ballast, RTX 5090), all
runs PROVISIONAL under rule 16: every one was taken while the other four GPU slots of the gate ran other agents'
browser and perf jobs (map-view perf, vehicle perf, ocean, terrain). Last run, after the final shader trims:

| | p50 | p99 | budget |
|---|---|---|---|
| cockpit.gbuffer | 0.52 | 1.33 (load spikes; 0.79 in the quietest run of the day) | |
| cockpit.probe + probeFilter | 0.046 + 0.029 | 0.054 + 0.029 | |
| cockpit.sunMap, mbient, shadow | 0.039, 0.006, 0.002 | 0.042, 0.008, 0.002 | |
| interior total | **0.64** (round 1: 0.52) | **1.47** in this run (fails the 0.8 line; 0.93 in the quietest run) | 0.8 |
| cockpit.transparent (glass) | 0.019 | 0.020 | 0.2 |
| cockpit.mfdUpload, mean per frame | | 0.015 | 0.2 |
| display paint + upload + mips, CPU mean | | 0.41 (0.41-0.53 over the runs) | 0.4 |

The interior's p50 grew by about 0.12 ms this round (per-pixel window prisms, flood beams, the two-tap coarse
probe lookups, wider sun-map filters, about 23 k more triangles: console bodies and skirt, hatch skin and
rings, harness bands, stowage, 32-sided ducts). Two trims were made after the first loaded measurement (sun-map
filter 16 x 16 -> 7 x 7 at most, the coarse probe's extra lookups 3 -> 1 and only from mip 3): p50 0.72 -> 0.52
under comparable load. Whether the p99 line holds on a quiet machine is for the lead's re-measurement; if it does
not, the next cuts are the double probe lookup (back to one) and evaluating the window prisms only for the two
windows nearest the pixel's normal.

**Last functional run** (after the final shader change): 	ests/browser/cockpit functional 27 / 27 (8 world
views, 13 lab views, functional spec); unit 44 / 44 with src/core/defs and 	ools/dev/boundaries.test.ts;
typecheck of the owned paths clean.

**Honest score of this round's pictures** (my judgement against the photographs): photo lens about 5.5, artifact
lens about 6. The blockers of round 1 are answered in part (entry and lunar windows now show the world, the pad
window shows sky and rigging) but each still clips; the cabin's artefacts are mostly gone; the cabin is still a
clean, untextured set without crew or real clutter, and no thin part casts a shadow.

## 9. Visual close-out, round 3 (2026-11-12)

No critique was run on round 2; the last verdict is round 1's (photo 4, artifact 4). The lead's work list of
this round: (1) request cockpit-lead-1 from the user ("the dash runs into the side of the craft"), (2) the
cabin nearly black in the integrated game, (3) the two round-1 lists, (4) open requests. The session was cut
once by a machine crash; everything below is committed.

### 9.1 Geometry (cockpit-lead-1)

The automated check was built first (`penetration.ts`, `tests/unit/cockpit/penetration.test.ts`; method in the
request's resolution and in the file header) and its first run found **123 pairs** deeper than 3 mm: the user
had seen the mildest of them. What it found and what was done:

| Found | Done |
|---|---|
| Console face cut diagonally by the wall, the attitude indicator and three lamps hanging over the cut into the blankets; console bodies through blankets and ring frames | The face plates are limited row by row by the hull (edge = the wall's curve at blanket crowns + 12 mm, with a seal bead), bodies at frame height + 4 mm following the wall back, brackets to the structure; layout moved inside the limit; an overhanging instrument is refused at build time |
| Floods 1 and 2 inside the console's body (71 mm), floods 3 and 4 above the console's skirt: four of six lamps never lit the cabin | Floods moved to where the cabin sees them: beside the forward windows over the console, on the aft side walls over the couches, low by the floor |
| Two cable runs and two handholds through the console; cables through the window bezels | Removed or re-routed (four handholds and two cable runs remain) |
| Every wall fixture (breaker panels, bags, pouch, card, handhold rails, extinguisher) sunk in the blankets or standing in a ring frame | `skinHeight`: each body stands clear of what lies on the wall under it; stand-offs, legs, strap ends, clamps and grommets are `mount:*` assemblies that reach through to the wall and end AT it |
| Lockers and ducts through the floor | Seated above the floor; the ducts come up through a floor collar |
| Outboard couches' hip rails and foot ends in the blankets | Back 34 cm wide, leg trough turned inboard from the hip, shin 5 cm shorter |
| Attenuator struts through the pallet beams | Struts stand under the beams (part of the pallet) |
| Harness webbing through the bolsters, the hip cushion and the inboard arm rests | Laid on the couch's pads AS BUILT (a ray onto the couch's triangles); belts start on the back cushion; inboard arm rests and their hand controllers sit over the bolster |
| Ducts through the pallet's wall fittings, floods and cables in the ducts' way | Re-routed |

The check now finds nothing (9 tests, about 2 s). Pictures along the console to both sides, in the app:
`app-leo-console-left.png`, `app-leo-console-right.png`.

### 9.2 "The cockpit is nearly black in the integrated game"

Four causes, the first three found with `tests/browser/cockpit/app.spec.ts` (the real app,
`?scenario=qa-leo&view=cockpit`):

1. **The pictures showed a transient, and so does the player's first three seconds.** The settled cabin in the
   same orbit as the mission's black picture meters EV 3.9 and reads (median 131 of 255). After a cut from the
   chase view the exposure came down from EV 15 at 0.8 EV/s; the mission spec shot 15 frames after the cut.
   Core: request cockpit-14, **resolved** (6a2fb76: a change of camera kind is a cut, the exposure is on the
   new target within a quarter of a second). Mission spec: request cockpit-15 (open): wait before the picture.
2. **Four of the six floods were buried** (9.1): with the lights on, only the two low 65 lm lamps reached the
   cabin. Fixed by the geometry.
3. **The floods were off unless the player found the lights key.** They now burn at `lighting.floodStandby`
   (0.3 of their flux) always and at full with the lights command (a deviation from the brief's wording,
   section 4 item 9).
4. **Every polygon source lit the cabin 6.3 times too weakly**, since round 1: `polyVector` (shaders.ts)
   divided the Hill-Heitz edge sum by 2 pi although the fitted edge term already carries it. Windows (Earth
   and sky light), floods and the displays' glow were 2.65 stops under the sun patches and under the lamps'
   own lenses. Found when the floods, integrated as small sources for the perf line (E = L A cos cos / d^2),
   came out four times brighter than the polygon integral in the same scene. Fixed: a cabin lit through its
   windows is as bright as its windows make it, and a sun patch stands four stops over it, not six and a half.

The cabin, nothing toggled, at the metered exposure:

| State | Picture | EV100 | Frame median (of 255) |
|---|---|---|---|
| Sun in the cabin (parking orbit, the app) | `app-leo-seat.png` | 5.0 | 133 |
| The same, looking along the console at the lit floods | `app-leo-console-right.png` | 6.1 | 74 |
| On the Moon after touchdown, no sun in the cabin (the app) | `app-lunar-surface-seat.png` | 3.2 | 120 |
| Night side, sun behind the Earth (integration lab) | `world-night-displays-floods.png` | 3.3 | 68 |
| The climb, engines at full thrust, plume lights outside | `world-ascent-plume-displays.png` | 3.8 | 92 |

The last row is request app-integration-5's follow-up: the screens took the plume's local lights through the
core's display material; their light is now complete in the cockpit's emission (section 4 item 8).

### 9.3 The round-1 lists (what round 2 left open, and this round)

| Item | State after round 3 | Picture |
|---|---|---|
| Console: slabs, no cheeks or mounts, blankets through its edge (major, both) | Rebuilt fitted to the hull: plates, closed bodies that follow the wall, seal bead, brackets (9.1) | `app-leo-console-left`, `-right`, `world-night-displays-floods` |
| Night: even fill, no pools, bimodal brightness (major, both) | The floods are where the cabin sees them (they were buried): lit lenses in view, the light falls off from them; night at the standby level reads. NOT done: cast shadows of thin parts | `world-night-displays-floods`, `app-leo-console-right` |
| Harness shards through the pads (major, both) | Laid on the pads as built; the check holds it | `look-back-couches-hatch` |
| Blankets pass through structure, star-shaped flat triangles at the seams (major, artifact) | Nothing passes through anything (the check). The mesh carries the pillows without the seam crease (`quiltMeshHeight`); the crease is shaded per pixel | `app-leo-seat`, `closeup-switches` |
| Attitude indicator's ring torn into white flecks (major, both) | The retaining ring is matt black (a satin ring that small mirrored the sun patch as flecks). Error needles NOT built | `closeup-fdai`, `world-leo-sun-patch-console` |
| Blocky, creased reflections of a window on satin panels; smoky smears on the hatch door (major, both) | Coarse probe mips sampled twice from mip 3, four times from mip 3.6; with the window's light at its true level (9.2 cause 4) the door reads as painted metal lit by its window, the smears are faint | `hatch-mechanism`, `closeup-switches` |
| Guards as thin glowing brackets (minor) | 3 mm satin bar | `closeup-switches` |
| Empty clean set (major, both) | A printed cue card, the bags and the pouch in view from the seat, lit flood fixtures on posts. NOT done: photographed / generated texture sets (none of the 50 USD spent), crew, more loose items | `world-reentry-plasma`, `app-leo-seat` |
| Sun patch a white hole (major, both) | The patch keeps its texture: the page under it reads, the bezel's keys show, no bloom halo; the windows beside it keep their tone. Cause: the cabin around it was lit 6.3 times too weakly (9.2 cause 4); the core's meter (cockpit-12) now reaches it | `world-leo-sun-patch-console` |
| Stepped edges where a bezel casts the patch's edge (major, both) | NOT changed this round: a few teeth remain at the bezel's side | `world-leo-sun-patch-console` |
| Pad view: clipped sky (blocker r1, both) | As round 2: a cloud and the rigging show through the ported window, the sky clips (not lit geometry: the interior meter cannot weigh it) | `world-pad-noon-forward-window` |
| Lunar view (blocker r1, both) | As round 2: black sky, clipped ground, the exterior's well walls with the cascade filter's grain | `world-moon-horizon` |
| Reentry (blocker r1, both) | As round 2 (the panes show the vfx sheath as a pale lavender glow, no streaks), in the rebuilt cabin under its floods | `world-reentry-plasma` |
| Earth window beside a black slab (major, photo) | NOT changed: the Earth is exposed, the frame beside it is black | `world-leo-earth-side-window` |
| Night chase view (major, both) | The lit lamps and the cabin show through the window; the hull is still nearly black | `world-chase-window-night` |

### 9.4 Not fixed, and why

- **No thin part casts a shadow from a lamp** (switch levers, guards, hatch rods): flood visibility is baked per
  vertex. Shadow maps for the floods were not built: the interior is over its GPU line already (9.5).
- **Photographed or generated texture sets, crew figures**: not attempted in this round (the geometry took it).
- **The pad's sky, the grain on the exterior's window wells**: the core's and other packages' (the sky is not
  lit geometry for the interior meter; cockpit-10 resolved for the near filter, grain remains at grazing sun).
- **Earth window view**: the picture needs the sun on the frame beside the window; the recipe was not re-aimed.
- **Attitude error needles, MFD key legends**: not done.

### 9.5 Measured perf

`cockpit.perf.spec.ts`, `scene=leo` from the seat, 2560 x 1440, 7 ms ballast, RTX 5090, the one GPU slot of the
gate held by this run (other agents' CPU jobs running): **the interior line is NOT met**.

| | p50 | p99 | budget (p99) |
|---|---|---|---|
| `cockpit.gbuffer` | 0.609 | 0.901 | |
| `cockpit.probe` + `probeFilter` | 0.052 + 0.029 | 0.059 + 0.029 | |
| `cockpit.sunMap`, `ambient`, `shadow` | 0.035, 0.006, 0.002 | 0.037, 0.008, 0.002 | |
| interior total | 0.73 | **1.04** (1.01 and 1.04 in two runs) | 0.8 (**not met**; round 2: 0.93 to 1.47, round 1: 0.76) |
| `cockpit.transparent` (glass) | 0.021 | 0.024 | 0.2 (met) |
| `cockpit.mfdUpload`, mean per frame | | 0.016 | 0.2 (met) |
| display paint + upload + mips, CPU mean | | 0.42, 0.54, 0.44 in three runs | 0.4 (**not met**; the painting is the shared MfdPainter's) |

What moved it: the floods now light the cabin in every scene (in round 2's measurement they were off and four
of them were culled by their baked visibility anyway), about 15,000 more triangles. First measurement of the
round: G-buffer p50 0.658, p99 0.929. Cuts made after it (0.658 -> 0.609): floods and displays integrated as
small sources beyond twice their size, sources behind the receiver's plane skipped before integration, four
probe lookups only from mip 3.6, windows that look into black space skipped. (The form-factor fix came after
the last measurement; it removes one multiplication.) The G-buffer pass's p99 stands 45 % over its p50 in every run of all three rounds, so the 0.8 ms line
needs an interior p50 of about 0.55 ms: about 0.18 ms less than now. Where that would come from (not done): the
window prisms (five per pixel, about a third of a blanket pixel's arithmetic) evaluated only for the two
windows a pixel sees best, the quilt's per-pixel relief trimmed, the probe rendered every other frame.

### 9.6 Last run and honest score

Unit: 53 / 53 (`src/render/cockpit tests/unit/cockpit src/core/defs tools/dev/boundaries.test.ts`). Browser,
functional project, `tests/browser/cockpit`: 33 / 33 before the form-factor fix (5 app views, 13 lab views,
the functional spec, 9 world views), 33 / 33 after it (the night chase view on its own in a second run: in the full run the integration
lab had switched the ocean package off, whose shader did not compile while its owner was editing it, and the
view was skipped as its spec demands). Perf: fails on the two lines above. Typecheck of the owned paths clean.

My judgement of this round's pictures against the photographs: **photo lens about 6.5, artifact lens about
6.5**. The cabin is now geometrically honest and lit by lamps one can see, it reads in the sun, on the Moon
and at night without the player touching anything, and the console looks built into the capsule. It is still a
clean, procedurally textured set without crew; lamps cast no shadows of small parts; the pad's sky and the
lunar ground clip; three world views (Earth window, lunar horizon, night chase) are weak pictures.

## 10. Visual close-out, round 4 (2026-11-12)

Round-3 verdict (one critic, both lenses; `docs/qa/wave2/cockpit.r3.combined.json`): photo 5.5, artifact 6, one
blocker, 19 majors, 11 minors; the console-into-hull fault confirmed gone. This round was short (the session's
budget ran out): it took the coordinator's five worst items and the perf lines; most of the remaining majors
are NOT done and are listed plainly in 10.3.

### 10.1 What was done

| Item | Done | Picture |
|---|---|---|
| BLOCKER: 1-bit stipple on the window-well floor (core's cascade filter on the vehicle's well faces) | Request cockpit-10 **re-opened** with the frame, a 3x crop (`out/qa/wave2/crops/cockpit-10-reopen-*.png`), the critic's numbers and why the first answer misses it (the kernel's rotation fades by pixels per texel, not by the penumbra's width in pixels). In the cockpit's paths the fault cannot be fixed (the wells are exterior geometry lit by the core); the lunar acceptance view was re-aimed so that it no longer sits in the worst case: sun 17 degrees up on the far side of the capsule and across the view, the well in the capsule's shade, the eye above the window's axis looking 10 degrees down. The picture now shows cratered, neutral regolith filling the pane; a faint grain remains on the lit strip of the well's side wall; the horizon is hidden behind the shade's cassette bar | `world-moon-horizon.png` |
| Windows pure white from the seat (major, photo; "matters most") | Core: request cockpit-16 filed with the app's numbers and the photographs' ratios (key a cabin with a sunlit world in its windows two stops lower; a longer shoulder). The core changed its interior metering in the same hours (038cf6f, "the world in a cabin's windows"): looking along the console to the left the side window now shows the Earth's limb, sea and cloud against black space with the cabin two stops down and readable (EV 7.2, median 75). From the default seat view the one window in frame shows the sunlit hull and apex cover, not the world, and still clips. cockpit-16 stays open for the shoulder | `app-leo-console-left.png`, `app-leo-seat.png` |
| Pane reflections as 12 px stair-step blocks (major, artifact) | Flat glass mirrors the probe's level 2 read four times half a texel apart (`cabinProbeSoft`), lamps and screens on top as exact polygons: a soft image, no staircase | `app-leo-console-left.png` |
| Floods do not pool (major, photo) | Beams narrowed to half power at 45 degrees (same flux). NOT done: any cast or contact shadow (10.3). At night the blankets are still close to one value | `world-night-displays-floods.png` |
| Members end in mid-air (major, artifact) | Every stringer ends in a riveted clip wider than its section (no sawn end in view); couch cross tubes and arm-rest brackets capped. NOT done: fittings at the couch frame's nodes, the shade's guide rails, a test that every member's end lies on another part | `app-leo-seat.png`, `app-leo-console-left.png` |
| Attitude indicator's dome fragments (major, artifact) | The dome reflects the cabin as a broad sheen (a coarse probe level, four lookups) | `closeup-fdai.png` (regenerated, not inspected) |
| Saw teeth where a bezel casts the sun patch's edge (major, artifact) | The sun map's filter floor follows the texel's footprint on the receiver (1 / NoL, up to four times) | `world-leo-sun-patch-console.png` (regenerated, not inspected) |
| Display painting in views that cannot see it, spikes (app-integration-12, blocking for the app) | No paint, upload or mips unless the cabin is drawn at full detail and the view is not the map; never two paints in one frame; a page whose typical paint cost (median of the last five) is high is painted less often so all displays stay within 0.36 ms per frame; far-level sun map, ambient pass and probe every 8th frame. Painter cost: request cockpit-17, **resolved** by flight-ui (round 7) | perf table |

### 10.2 Requests of this round

- **cockpit-10** (core): re-opened, open.
- **cockpit-16** (core, interior metering and shoulder with a sunlit world in the windows): filed, open (partly
  answered by 038cf6f).
- **cockpit-17** (flight-ui, ORB page paint cost): filed, resolved (flight-ui round 7).
- **app-integration-12**: the cockpit's half (items 1 and 2) done and written into the request.
- **cockpit-15** (mission spec waits for the exposure): still open (app-integration's).

### 10.3 Not done, and why

The round ended on its budget before these were started; none is blocked by anything but work:
- **Real shadows from the floods, contact shadows of mounted parts** (major, both lenses since round 0): needs
  shadow maps for the two or three dominant floods (rendered when a control moves) and a contact term; the
  interior is over its GPU line, so it also needs the cut described in 10.4 first.
- **The clean procedural set, no crew** (major, photo): no generated or photographic material sets were made
  (none of the 50 USD spent), no crew figures, no wrinkles or lacing on the blankets.
- **Reentry panes without streaks** (major): the cabin's entry light already follows `'vfx.plasmaWindow'` when it
  is published (`windowPlasma` in shaders.ts); the panes' picture is the vfx sheath's. Not re-checked against
  vfx's new levels.
- **Pad view** (sky clips, no tower), **Earth window beside a black slab**, **night chase view** (mostly black):
  recipes not re-aimed, pictures unchanged.
- **Hatch door bands and primitive latches, the apex tunnel's triangle fan, lockers and bags as boxes, the
  paper-like harness, the console bead's jog, bracket shapes, legends too small from the seat, error needles**:
  not done.

### 10.4 Measured perf (`cockpit.perf.spec.ts`, 2560 x 1440, 7 ms ballast, RTX 5090, the gate's one GPU slot)

| | p50 | p99 | budget |
|---|---|---|---|
| `cockpit.gbuffer` | 0.643 | 0.945 | |
| interior total (G-buffer, shadow, ambient, sun map, probe) | 0.77 | **1.08** | 0.8 (**NOT met**; round 3: 1.01-1.04) |
| glass | 0.022 | 0.024 | 0.2 (met) |
| display uploads, GPU mean | | 0.015 | 0.2 (met) |
| display paint + upload + mips, CPU mean per frame | | **0.35** (0.71 paints per frame) | 0.4 (**met**; round 3: 0.42-0.54) |

The interior's GPU line is not met and this round did not move it: skipping sources whose largest possible
irradiance is under a hundredth of the known light, integrating lamps and screens as small sources and skipping
dark windows together changed the G-buffer's p50 by less than the run-to-run spread (0.61-0.66 over five runs
of rounds 3 and 4). So the polygon sources are not where the time goes. Not yet tried: timing the pass with
single terms switched off (a lab query per term: detail textures and quilt relief, the sun's window loop and
sun-map filter, probe lookups) to find the half millisecond, and the count of small triangles (281,000 triangles
over 3.7 million pixels: about 13 pixels each on average, so quad overshading is a suspect). The G-buffer pass's
p99 stands 45 % over its p50 in every run while the sun map's and the probe's stand 7-13 % over theirs. (The
perf run predates the display pacing's last change, the median filter; it does not touch the GPU.)

### 10.5 Last run and honest score

Unit: 109 / 109 (`src/render/cockpit tests/unit/cockpit src/core/defs tools/dev/boundaries.test.ts`); typecheck
of the owned paths clean. Browser, functional, `tests/browser/cockpit`: 32 of 33 passed in the round's full run
(all pictures current); the one failure was the display-rate assertion (1.6 paints per second per display: the
first, cold paint of a page had slowed its display down for seconds). Fixed by pacing on the median of the last
five paints; the functional spec then passed 6 / 6 on its own (9.9 paints per second per display at 0.69 ms per
paint in that run, 0.34 ms of main thread per frame: its rate assertion now states the paced rule and the CPU
line, section 4 item 10). Perf spec: fails on the interior line only.

My judgement of the pictures after this round: **photo lens about 6, artifact lens about 6.5**: the Earth in the
side window and the cratered ground in the lunar window are real gains, the staircase reflections are gone; the
set is still clean and procedural, nothing casts a lamp's shadow, and three acceptance views (pad, Earth window,
night chase) are unchanged.

## 11. Visual close-out, round 5 (2026-11-12)

Fix round 5: what round 4 left (section 10.3), in the order of the lead's list. The machine's one GPU slot was
shared by seven agents (a turn every hour and a half), so the round had two browser runs: one to measure and
shoot everything, one to verify the changes made on its results. Each run was the attribution spec, which in
this round also ran the functional suite and the perf spec as child runs in its slot.

### 11.1 Item 1: where the interior's GPU time went, and what was done

Measured first (`tests/browser/cockpit/attribution.perf.spec.ts`, the perf spec's view, 2560 x 1440, 7 ms of
ballast, 200 frames per row; `CockpitFeature.setAblation`). `cockpit.gbuffer`, ms, BEFORE any cut:

| Sunlit cabin (scene leo) | p50 | p99 |
|---|---|---|
| as drawn (154,000 of 310,000 triangles after frustum culling) | 0.650 | 0.914 |
| every chunk drawn (no frustum culling) | 0.648 | 1.041 |
| depth pre-pass only | 0.036 | 0.037 |
| constant fragment (pre-pass, raster, six targets) | 0.166 | 0.171 |
| without the polygon light sources | **0.339** | 0.356 |
| without the sun | 0.555 | 0.790 |
| without the lamps' shadow maps (new in this round) | 0.603 | 0.951 |
| without label decals | 0.609 | 0.891 |
| without reflections / detail textures / patterns / bounce | 0.627 / 0.636 / 0.645 / 0.641 | |
| without sources, sun and reflections | 0.214 | 0.222 |
| without the console / without blankets and frames | 0.504 / 0.574 | |
| one shaded draw, no depth pre-pass | 0.887 | 1.144 |
| displays not painted | 0.651 | 0.906 |

(The lamp-lit cabin, scene night: 0.489 as drawn, 0.242 without the polygon sources, 0.429 without the lamps'
maps. Full tables: `out/screens/cockpit/attribution-leo.json`, `-night.json` of the last run hold the AFTER state.)

What the measurement says, against round 4's suspicion:
- **Triangles are not it.** The depth pre-pass over all 310,000 triangles takes 0.037 ms; drawing every chunk or
  only those in view changes nothing. (The frustum culling stays: it halves the vertex work of the shading draw.)
- **The polygon light sources were half of the pass** (0.31 of 0.65 ms): every pixel integrated the opening of
  each of the five windows (a clipped polygon form factor each) and the three screens. Round 4 cut the lamps and
  skipped dark windows; the windows that do send light in were the cost.
- The sun was 0.10 ms (the aperture test of every window in every pixel), the lamps' shadow maps 0.05, the label
  decals 0.04 (each label pixel shaded in full a second time), everything else under 0.03 each.
- **The tail** (p99 0.25 to 0.39 ms over p50 in every row with the full fragment, none in the short rows, and not
  from display painting: the row without paints has it) is single frames in which the pass takes about 0.3 ms
  longer: about one frame in fifty to a hundred, the more often the longer the pass. Not found what they are
  (not the displays, not the triangle count); shortening the pass is what removes them from the 99th percentile.

What was changed:
1. **The windows' and the screens' light is taken per vertex** (`cabinVertexLight` in the vertex stage: their
   irradiance on the vertex's plane and where it comes from) and interpolated; the fragment turns it toward its
   own normal about that direction (the quilt's relief still shades). Their visibility was baked per vertex
   already, so nothing finer was lost; a window's light on a large face is now a linear ramp between vertices.
2. **The floods are the only per-pixel sources** (`cabinLampLight`: the far-field formula, the lens polygon only
   within 45 cm), through their shadow maps.
3. **The sun is evaluated only where a beam can be**: the vertex stage gives each vertex its distance to the
   nearest window's beam (`cabinSunReach`, a lower bound) less the longest triangle edge that ends at that vertex
   (stored at build time in the label-atlas slot a vertex without a label does not use: `MeshBuilder.build`,
   `EDGE_REACH_MAX`); a pixel inside a beam therefore interpolates to at most 0, whatever the triangle's size,
   and pixels over 3 cm (the widest penumbra) skip the sun. Unit test: `tests/unit/cockpit/raster.test.ts`
   (every vertex's stored reach against its triangles' edges; the longest edge of the cabin is 2.69 m, a floor
   rail's chamfer: a fixed margin would not have held).
4. **The probe renders three of its six faces a frame** (the two halves in turn; the filter runs every frame).
5. **The sun map is kept while it is valid**: it is in the part frame, so it is rendered again only when the
   sun's direction in that frame, the lit windows, the detail level or a control changes. In a vessel that
   holds its attitude (the perf spec's view) it costs nothing; in one that turns it costs 0.036 ms a frame as
   before. Stated here because the perf line below is taken in a view where it is free.
6. **A flood that adds under four per cent of what a surface already receives is not looked up in its shadow
   map** (`LAMP_SHADOW_MIN`; its baked visibility stays): in a daylit cabin with the floods at their standby
   level the lookups were 0.06 ms for edges nobody can see; in a lamp-lit cabin every lamp is looked up.
7. Frustum-culled chunks for the full detail level (`buildChunks`, `visibleRuns`): from a couch four fifths of
   the cabin lie beside or behind the view.

AFTER (the round's last run): see 11.7.

### 11.2 Item 2: light that behaves

- **Every flood has a shadow map** (`lampmap.ts`; section 2 "Light"): levers, guards, straps, bags, the cue card,
  the console and the couches throw shadows and stand in contact shadows on the side away from a lamp; what
  lies under the couches is dark. Pictures: `out/screens/cockpit/attribution/night-switches-lamp-shadows.png`
  against `...-baked-visibility.png` (the same view with the maps switched off: every lever with its shadow on
  the panel, the console's edge on the gap beside it), `attribution/probe/night-look-back.png` (the couch
  frames' shadows on the wall blankets), `hatch-mechanism.png` (the handholds' shadows), `world-reentry-plasma.png`
  (the cue card's).
- **The beam has a skirt**: three tenths of the lens's luminance leave it to every side (same flux), so the wall
  beside a fixture stands in its spill; outside the lamp's map that spill uses the baked visibility.
- The kernel of a lamp's map widens (to twice) where its light only grazes a surface.
- NOT done: the lamps are still six, evenly spread, and the bounce light (the probe's irradiance) is the same
  everywhere for one normal: from the commander's seat at night the blankets beside the console are still
  close to one value (`world-night-displays-floods.png`); the shadows show where a lamp's beam falls (close-ups,
  the look back), less in that view. Window, screen and bounce light are still shadowed per vertex only.

### 11.3 Item 3: materials

- **Photographic detail layers**: eight material samples generated with an image model
  (`tools/cockpit/photo-source.ts`: painted panel, brushed aluminium, seat fabric, beta cloth, harness webbing,
  hook-and-loop, rubber, anodised metal) and baked into the eight detail layers
  (`tools/cockpit/bake-textures.ts`: residual shading divided out; made seamless by four shifted copies, each
  weighted to vanish on its own seam, the shift at the photograph's own period so a weave's yarns meet;
  repeating blotches attenuated; tone, relief, cavity and gloss from the photograph; wear and grime masks stay
  procedural). The panels carry scuffs, chips and smudges, the cloth its weave, the webbing its herringbone.
  The sources are in `data/cache/cockpit/photo/` (not committed, as every cache); the baked layers are
  (`public/assets/cockpit/detail-*.png`, 8 MB).
- **Spent**: OpenAI `gpt-image-2`, quality high, 1024 x 1024: 8 images, 7,024 output image tokens each (56,192;
  `data/cache/cockpit/photo/usage.json`). At 40 USD per million image output tokens (the published rate of the
  earlier image model; this model's rate was not looked up) about 2.3 USD of the package's 50 USD.
- Stencils on ring frames (frame number and station, part number) and close-out panels (access number, part
  number and torque), data plates on the lockers and the docking hatch; the label atlas is 2048 x 4096.
- Quilt: slow folds across each bay, a softer crease, a wider range of fill per cell, soiling per bay.
- **Crew figures: not built.** The brief lists the cabin's hardware and soft goods, not crew, and the package has
  no route to sculpted meshes (everything is built in code; the budget is for textures). Left out, as the list allows.

### 11.4 Item 4: the remaining majors of the round-3 list

| Item | Done | Picture |
|---|---|---|
| Lockers and bags as boxes | Stowage bags and the document pouch are one sewn, displaced cover each (`softCover`: a pillow from its seam at the wall, cinched in the grooves of its straps, rippled beside them, lumpy with its load; piping, zip, cam buckles, footman loops, name tag). Lockers: pressed door with two beads, piano hinge with knuckles, two quarter-turn fasteners, paddle latch, rivets round the rim, webbing pull, label and data plate | `world-reentry-plasma.png` (bag, pouch), `hatch-mechanism.png` (lockers) |
| The paper-like harness | The webbing's bends are rounded, the band wanders, lifts off the pad in long waves and rolls a little; photographic herringbone weave; guide bars where the shoulder straps come over the back, anchor plates at the hips and the seat | `look-back-couches-hatch.png` |
| Couch frame node fittings | A turned fitting with its pivot bolt wherever a cross tube meets a side rail (hip, knee, foot, head and hip cross tubes): no tube ends in the air | `look-back-couches-hatch.png` |
| Hatch door bands, primitive latches | Latches are clevises (base plate, two cheeks, pivot pin, spring coils, bolts) with the hook's arm between the cheeks; the pocket floor in twelve rings. The radial smears on the door's face are STILL there (baked per-vertex visibility of the far windows along thin wedges at the pocket's corners) | `hatch-mechanism.png` |
| The apex tunnel's triangle fan | `MeshBuilder.disc` meshes a wide disc in rings (the docking hatch's face was one fan of 64 spokes), the tunnel wall in rows; the docking hatch has a ribbed inner face, hub and rim rings, a gauge and a valve, its placard on a plate across two ribs. The lamps' light there is per pixel now | lab `chase-window-night.png` |
| Shade guide rails | Rails run from under the cassette to a foot block with a screw on the bezel's lower edge; the pull tab is a loop of webbing toward one end of the bar | `world-moon-horizon.png` |
| Attitude indicator's dome | Round 4's change inspected: smooth sheen, no fragments | `closeup-fdai.png` |
| Earth window beside a black slab | Shot from farther back (0.35 of the way to the window, 70 degrees): both forward windows with the Earth in them, the cabin low-key and blue in the Earth's light, a lit lamp, the bags | `world-leo-earth-side-window.png` |
| The default seat view in orbit | From the commander's (port) couch the view is centred on the console's left end by geometry. New acceptance view from the PILOT'S couch, head tipped back: both forward windows with the Earth, three displays, the caution panel, the sun patch. Request cockpit-18 asks for it as the game's default (vehicle data or the rig). In the game the Earth's limb stands in the commander's side window: new app view | `world-leo-pilot-seat.png`, `app-leo-window-left.png` |
| The night chase view | Closer (0.6 m, 55 degrees): the lit cabin through the window fills more of the frame. The hull stays black (it is unlit; stars, limb and airglow at that exposure are not the cockpit's) | `world-chase-window-night.png` |
| The pad view | The sky no longer clips (the core's metering, cockpit-16): blue sky, clouds, the escape tower's rigging. No tower: through the one ported forward window there is none to see, and the hatch window (tried) shows the boost cover's port, clipped white | `world-pad-noon-forward-window.png` |
| Reentry panes | The cabin's entry light follows `'vfx.plasmaWindow'` (it did since round 2; checked against vfx's round-3 levels). The cockpit now reports the sheath in its panes to the exposure meter (request cockpit-19, the core's half resolved within the round: `addEmissiveHint(.., .., true)`), so the panes keep their colour and the cabin falls low-key. Streaks across the panes are the vfx package's (cockpit-19, open) | `world-reentry-plasma.png` |

### 11.5 Items 5 and 6

- **The stipple blocker** (request cockpit-10, the core's): still open (the maintainer's note: read, not started).
  Checked and noted in the request with this round's pictures; the lunar view was re-aimed only so that the
  horizon clears the shade's cassette. The grain is on every sunlit window well of the round's pictures.
- **Displays**: the rule is explicit (`pacing.ts`, section 4 item 10): fast flight-data pages at 15 Hz or better
  whatever they cost, slow pages within the budget and never under 2 Hz, one paint per frame unless a fast page
  would fall under its rate. Unit test `tests/unit/cockpit/pacing.test.ts` (nine cases, among them three fast
  pages at 30 frames a second); the functional spec asserts the rates per display. Measured in the lab (last
  run): flight 15.2, orbit 5.9, systems 11.2 paints a second, 0.34 ms of main thread per 60 Hz frame (the run
  before: 15.2 / 8.6 / 14.2 at 0.36: the slow pages take what the flight page's cost leaves).

### 11.6 Requests of this round

- **cockpit-18** (lead / flight-ui, open): the player's default seat view: the pilot's couch, or a rest pitch.
- **cockpit-19** (vfx + core): the entry sheath through the windows. The core's half resolved in the round
  (b9347f1) and used by the cockpit; the vfx's half (structure across a window) open.
- **cockpit-10** (core, open): checked, evidence added.
- **app-integration-12**: the pacing rule recorded as the cockpit's resolution for round 5.

### 11.7 Measured perf, last run of the round

`cockpit.perf.spec.ts` (scene leo from the commander's seat, 2560 x 1440, 6.99 ms of ballast, RTX 5090, this
run alone in the gate's GPU slot; CPU jobs of other agents running), the round's last run, final code:

| | p50 | p99 | budget (p99) |
|---|---|---|---|
| `cockpit.gbuffer` | 0.405 | 0.643 | |
| `cockpit.probe` + `probeFilter` | 0.038 + 0.028 | 0.052 + 0.029 | |
| `cockpit.sunMap` (kept: the sun stands still in the cabin) | 0 | 0 | |
| `cockpit.ambient`, `shadow`, `lampMap` (cabin at rest) | 0.005, 0.002, 0 | 0.007, 0.002, 0 | |
| interior total | 0.48 | **0.733** | 0.8 (**met**; round 4: 1.08, this round's first run before the cuts: 1.075) |
| `cockpit.transparent` (glass) | 0.021 | 0.024 | 0.2 (met) |
| display uploads, GPU mean per frame | | 0.014 | 0.2 (met) |
| display paint + upload + mips, CPU mean per frame | | 0.367 (0.70 paints per frame) | 0.4 (met) |
| cockpit total | | 0.771 | 1.2 (met) |

One run. What stands behind it and what does not:
- The G-buffer pass went from 0.65 to 0.405 ms (p50). Its 99th percentile still stands 0.24 ms over its median:
  the single slow frames of 11.1 are still there, and with them the interior's p99 is 0.07 ms under the line,
  not more. A run in which more of them fall into the window can come out higher.
- In a vessel that turns, the sun map is rendered every frame again (0.036 ms p50 in this round's first run):
  the interior's p99 would then be about 0.77.
- The lamp-lit cabin (attribution spec, scene night, before the last two cuts): G-buffer 0.414 / 0.664.
- Attribution AFTER cuts 1 to 5 and 7 but before cuts 3 (as rebuilt on the edge bound) and 6
  (`out/screens/cockpit/attribution-leo.json`): as drawn 0.501; without the polygon sources (now the floods
  alone) 0.355; without the sun 0.389; without the lamps' maps 0.438; without label decals 0.477; without the
  console 0.377; constant fragment 0.165; depth pre-pass only 0.036. What is left in the pass: the base (0.17),
  the sun (0.11 before the edge-bound gate), the floods (0.15 before the gate of cut 6), reflections, textures,
  decals and screens (0.02 to 0.03 each).
- The cockpit's main-thread time in `prepare` and `compute` together was 0.72 ms per frame in this run, of
  which 0.37 the displays; the rest (0.35) is the instruments, the sources, the chunk culling and the uniform
  upload. No line is set for it; it was 0.56 (0.34 displays) before the chunks.

### 11.8 Last run, what is not fixed, and an honest score

Last run (2026-11-12 09:30 to 09:50, final code): attribution spec 15 / 15 (two scenes, twelve lamp-shadow
pictures, the batch); in its slot the functional suite `tests/browser/cockpit` 39 / 39 (6 app views, the
functional spec's 6, 13 lab views, 10 world views, 4 candidate framings) and the perf spec 1 / 1 (every line
met). Unit: `src/render/cockpit tests/unit/cockpit src/core/defs tools/dev/boundaries.test.ts` all passing (the
penetration check finds nothing); typecheck of the owned paths clean; `check-secrets`, `check-stubs` clean.
All pictures in `out/screens/cockpit/` are from that run. (The twelve A / B pictures in
`out/screens/cockpit/attribution/` and the two attribution tables were taken minutes before the last two cuts
went in; everything else, the perf line included, is the final code.)

To run the whole of the cockpit in one GPU slot, as this round did:
`COCKPIT_BATCH=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cockpit/attribution.perf.spec.ts --project=perf`
(`COCKPIT_ROUND_PROBES=<list.json>` adds candidate framings through `zz-probe.spec.ts`).

**Not fixed, and why**
- **The stipple on the window wells** (the round-3 blocker): the core's, request cockpit-10 open. Every sunlit
  well in the pictures has it.
- **Streaks in the entry panes**: the vfx package's (cockpit-19, open). The panes keep their colour now.
- **Night from the seat is still even**: the lamps' shadows show where their beams fall; the blankets beside the
  console are lit by bounce light, which has no position. A second probe, or lamps placed for that view, were
  not tried.
- **The hatch door's radial smears** (baked window visibility along thin wedges), **the saw teeth where a bezel
  casts the sun patch's edge**, **the night chase picture's black hull**: looked at, not cured.
- **Window, screen and bounce light cast no sharp shadow** (per vertex): only the sun and the lamps do.
- **Crew figures**: not built (11.3). **Attitude error needles, larger legends, the console bead's jog**: not done.
- **The game's default seat**: the rig's rest pitch is in (cockpit-18, flight-ui's half); the centre couch as the
  default is the lead's vehicle data (open).
- The photographic layers are tone, relief and gloss only (one channel of tone): no colour variation from the
  photographs (stains stay grey), and the wear and grime masks are still procedural.

**Honest score of this round's pictures** against the photographs: **photo lens about 7, artifact lens about 7**.
What carries it: the views out of the windows (the pilot's seat with the Earth in both forward windows, the
Earth-lit cabin from farther back, the side window with the limb in the game, the lunar horizon), lamp shadows
and contact shadows in every lamp-lit close view, photographic surface detail on panels, cloth and webbing, soft
goods that are sewn. What holds it under 8: the well stipple in every sunlit window (not the cockpit's), entry
panes without structure, an even night view from the seat, the door's smears, no crew, hard parts that are still
chamfered boxes with good texture rather than machined shapes.

## 12. Visual close-out, round 6 (2026-11-12)

Critic's verdict on round 5 (`docs/qa/wave2/cockpit.r5.combined.json`): photo 6, artifact 6.5, 17 majors, 14
minors. The lead's order for this round: the view the player has, the sun patch, the new faults, night from
the seat, the older open items, and three items to track that belong to other packages.

### 12.1 The view the player has: the default eye point is the cockpit's own data
- First attempt, taken back by the lead: `cameras.cockpit.seat` in the vehicle definition set to `plt`
  (commit 01c4d2f). That field is inside the simulation's hashed state (mission golden, the codec's corpus of
  old saves); the lead's records agent reverted it. The cockpit does not write under `data/defs/vehicles`.
- What stands: `data/defs/visuals/cockpits/kestrel.json` `"camera": { "defaultSeat": "plt" }`, validated
  against the mould line's seats (`validateLayout`); `cockpitDefaultSeat(defs, cockpitId, fallback)` and
  `cockpitSeatIds(defs, cockpitId)` in `src/render/cockpit/layout.ts` (exported from the package). The
  craft's own camera seat is the fallback when a layout names none.
- Seat source per picture:
  - `world-*.png` (tests/browser/cockpit/world.ts), `lab/*.png`, `closeup-*.png`, `hatch-mechanism.png`,
    `look-*.png`, `perf-1440p-leo-seat.png`, `attribution/*.png` (the cockpit lab): **the layout's
    `camera.defaultSeat`** (the pilot's centre couch), except where a recipe places the eye by an absolute
    point (`world-moon-horizon`, `hatch-mechanism`).
  - `app-*.png` (the real app): **the layout's `camera.defaultSeat`, read by the rig**. The shared-code
    maintainer answered request `cockpit-21` during the round (b2406ef: the rig sits in the layout's default
    seat and has `cycleSeat()`); the final run's log says for all six app pictures "eye at the plt couch (the
    cockpit layout's camera.defaultSeat, read by the rig)". `app.spec.ts` stays aimed for either couch and
    logs the seat and its source. The cycle-seat KEY and its wiring are not in yet (request `core-6`, the
    maintainer's, to flight-ui / the lead).
  - No final picture was taken with the vehicle's seat changed: the second of the three GPU runs of this round
    straddled the revert and was discarded; every picture in `out/screens/cockpit` is from the third.
- Unit: the centre couch's line of sight through BOTH forward windows and to all three displays
  (`geometry.test.ts`), the default seat and its fallback.
- Lab scenes, world recipes and the perf view are aimed for the centre couch at the rig's rest pitch (20 deg).

### 12.2 The sun patch
- Edge: wide penumbrae were filtered with a 7 x 7 grid whose taps lay up to six texels apart (stacked copies
  of the edge: the shards). Now: the grid up to a radius of about seven texels, beyond that the open share of
  16 gathers of 4 texels (64 depths) spread over the penumbra's disc, blended between five and eight texels,
  the gathers turned per surface point and per frame so the temporal resolve averages them (fixed taps showed
  as a comb beside a bezel in the first pass of this round). The floor at grazing incidence follows 1 / NoL
  down to NoL 0.12 (was 0.25).
- Clipping: `sunShoulder` (shaders.ts): sunlit luminance above 0.7 of the frame's exposed white is laid on a
  logarithmic shoulder (each stop adds 0.4 ln 2 of the knee); not in the cabin probe (the patch's bounce is its
  true light). `world-leo-pilot-seat.png` (final): bezel in the patch 186-192 (round 5: 245), the screen in
  the patch 186 with its page readable, no pixel at 250 or more in the patch.
- Left over, seen at full size: the penumbra on a panel the sun grazes is finely grained, and a cluster of
  three or four teeth remains at one corner of the bezel's shadow (`closeup-mfd.png` x 1040-1090, y 490-520;
  `world-leo-pilot-seat.png` x 520-560, y 700-750).

### 12.3 New faults
- Harness: adjusters, guide bars and anchor plates are placed by `threaded()` on the strap's own top surface
  (frame from the band's across and along directions, lifted clear of every band sample under the fitting and
  of the pad beside it). They roll and lift with the band.
- Penetration check (`penetration.ts`): every sample of a thin overlay (webbing, hook-and-loop, washers), plus
  the centre and edge mid-points of each of its triangles, is tested against the solid parts of its OWN
  assembly with a tolerance of 0.8 mm (`overlayTolerance`). It found two more faults, both fixed:
  the stowage bags' straps dipped up to 6.4 mm into the cloth (the "zigzag" strap edges of the critic's
  minors): straps, zip and flap now take their vertices from the cover's own mesh rows / columns over the
  highest vertex under them, and the pack is flat across a strap; the attitude indicator's rate scales and
  needles lay half under its retaining ring: moved outside the ring. Zero pairs now (`penetration.test.ts`,
  with a test of the check itself on a band through / under a fitting).
- Moire: detail layers are read half a level coarser and their relief and three quarters of their tone fade
  out between a footprint of two and six texels of the finest level (`materialDetail`).

### 12.4 Night from the seat
- Each lamp's first bounce comes from its own pool: the point where the lens normal meets the cabin (BVH ray
  at upload, `CABIN.pools`), a Lambertian source of the lamp's flux times the surface's reflectance, added
  per vertex with the vertex's baked openness (`cabinVertexLight`). The probe's bounce light, which has no
  position, is lowered by the lamps' share of the first bounce (`cabinAmb[0].x`, written by the ambient pass).
- The beam's skirt is narrower (0.22 of the peak, was 0.3) and reaches a little behind the lens's plane (the
  wall the fixture stands on is lit beside it).
- Honest state: from the seat the night cabin has a gradient (darker corners by the windows) but is still
  broadly lit; a key one stop lower was not tried.

### 12.5 Older items
- Hatch door bands: the pocket floor has cells of about a centimetre (24 rings, twice the points round the
  loop). `hatch-mechanism.png`, `attribution/night-hatch-lamp-shadows.png`: no wedges; a faint mottling stays.
- Apex starburst: `MeshBuilder.disc` builds rings whose vertex counts follow the circumference and stitches
  neighbours by angle (near-square cells to the centre). New view `look-up-docking-hatch.png` (the seat's
  look pitched 78 degrees up): the apex is at the frame's top edge, smooth, no spokes in the part in view; the
  hatch's centre is beyond the look limit of that view, so the face as a whole is not shown from inside.
  `lab/chase-window-night.png` (through the window) is unchanged against the first pass.
- Members in mid-air: ring frames end in a riveted fitting where they stop at an opening's surround (the bars
  the critic took for stringers); the flood's swivel barrel is centred on the housing (it stood out 3 cm to one
  side as an open tube end); every aluminium post has a collar at the wall.
- Hatch area: lockers hang on mounting ears bolted to posts. Not done: rails with rollers, gearbox, the dark
  panel's identity, varied metals.
- Pad view: floods on (they were); there is no pad structure to frame (launch-site / vehicle data).
- Crew figures: left out, as the lead allows. Instead: on about a third of the liner's hook-and-loop squares
  a roll of tape, a pen light or a note pad with a hand-written line (group `stowed`, shell.ts). Cable looms,
  an albedo-tint channel and stronger edge wear were not done.

### 12.6 Not the cockpit's (tracked)
- Pebbled grain on sunlit window wells: render core, request `cockpit-10`, open.
- Flat pink re-entry panes: vfx's half of `cockpit-19`, open (`world-reentry-plasma.png`).
- The Earth in the windows as a blue card with popcorn clouds: request `cockpit-20` filed (atmosphere-clouds)
  with `world-leo-pilot-seat.png` and `world-leo-earth-side-window.png`.
- The rig's default seat and the cycle-seat action: request `cockpit-21` (src/camera, src/input, src/app).
- `qa-leo`'s attitude points the forward windows at space (`app-leo-seat.png`: black panes); noted in
  `cockpit-18` for the lead (scenario data).

### 12.7 Performance (1440p, perf spec, GPU kept busy by 7 ms of ballast)
The perf spec now measures the same lines with the cabin's sun map rendered in every frame
(`ABLATE.sunMapCache`), as it is while the vessel turns, and asserts both states. Three runs this round, all
passing (line: interior under 0.8 ms, total under 1.2 ms):

| run | interior p99, vessel still | interior p99, turning | total still / turning | sun map while turning |
|---|---|---|---|---|
| 1 | 0.699 | 0.721 | 0.757 / 0.779 | 0.039 |
| 2 | 0.701 | 0.743 | 0.761 / 0.803 | 0.038 |
| 3 (final) | 0.455 | 0.731 | 0.515 / 0.791 | 0.038 |

The G-buffer pass's median is 0.36-0.38 ms in every run; its p99 moves between 0.38 and 0.64 ms with single
slow frames (cause still not found, as in round 5), so the interior's p99 holds the line with a margin of
0.06-0.10 ms, not more. Glass p99 0.044-0.046, display uploads 0.014-0.015 GPU and 0.363 ms/frame CPU (line
0.4), the feature's `prepare` 0.54-0.67 ms/frame of main thread including the displays.

### 12.8 What was looked at
All 43 pictures of the first run (22 in the folder, 8 in `lab/`, 12 A/B pictures in `attribution/`, the new
tunnel view) as contact sheets of four at 784 px per picture, with full-size crops of the sun patch. The
third (final) run was compared with the first pixel by pixel: 39 pictures differ by under 1 level on average
(under 0.2 % of pixels by more than 12 levels), the four that differ (`closeup-mfd`, `world-leo-pilot-seat`,
`world-reentry-plasma`, `look-up-docking-hatch`) and the regions the fixes touch (patch edges, seat fabric,
the frame's end at the console) were looked at again at full size. The 13 stale probe framings of round 5
were deleted from `attribution/probe/`.

### 12.9 Verification at the end of the round
Scoped typecheck of the package's paths; `tests/unit/cockpit`, `src/core/defs` and
`tools/dev/boundaries.test.ts`: 174 tests passing; penetration check at zero pairs, overlays against their
own hardware included; browser: 15 of 15 (attribution, 12 A/B pictures, the functional suite's 36 and the
perf spec in one GPU slot).

### 12.10 Honest score
Photo 6.5, artifact 7. What still caps the photo lens is mostly in the panes and not the cockpit's (popcorn
Earth, flat re-entry panes, well grain), plus the cockpit's own: a clean, sparse set (the parked items are
small), a hatch area still built of plain parts, a night cabin that is graded but not pooled, lockers at odd
angles, a stiff cue card.

## 13. Frame-exact capture (request lead-5, 2026-11-12)

The cabin takes part in `renderExact` (RENDER_API section 13): after `resetTemporal()` the picture after N
frames depends on the scene and N alone.

- `CockpitFeature.resetTemporal()` (feature.ts): the clock to 0; the far level's light interval; the smoothed g
  snapped at the next frame; the vibration's previous offset; the displays' pacing back to "nothing painted"
  (`DisplayPacer.reset()`: all dirty, slots staggered from 0, measured costs forgotten); the lamps' and the
  sun's shadow maps rendered again in the next frame; the probe restarted (`CabinProbe.restart()`: its bounce
  coefficients zeroed in the ambient buffer, then eight rounds of all six faces and the filter in the one next
  frame, so no frame shows a cabin whose bounce light is still building up).
- The cabin's clock (blinking lamps, the plasma's wander, the displays' slots) is wall time while the picture
  animates and `coreOf(ctx).sequenceIndex() / 60` while time is frozen (`frame.animate` false).
- Displays with frozen time (`MfdDisplays.update(..., exact)`): a page is painted until another paint changes
  nothing (a half-size digest of the canvas; the ORB page's body graphic is shaded over several paints against
  a wall-clock budget in src/ui/mfd), and the pacing takes no measured cost. The running game paints as before.
- `isIdle()`: busy while a readable display is not painted yet, while the lamp maps are being rendered again,
  and until the probe has had its frames (24 after a cabin comes into view; at once after a restart).
- The sunlit shoulder (`sunShoulder`, section 12.2) no longer reads the frame's exposure: a luminance that
  depends on the exposure feeds the meter its own result. Its reference is the cabin's own white, a white card
  under the cabin's mean illuminance (the ambient pass, `cabinAmb[0].y`) times `SUN_SHOULDER_KEY` 0.75, set
  against the reviewed pictures (`world-leo-pilot-seat.png`: screen in the patch 189 against 186-190, bezel
  196 against 192-197).

Proof (the lead's probe at 327a9a4, which is the code of this section but for the value of SUN_SHOULDER_KEY,
0.45 then; the cockpit's own spec again on the final code, in the functional suite's run):
- The lead's probe, `BASELINE_EXACT_PROBE=lunar-surface-cockpit,sweep-cockpit-leo,sweep-app-cockpit` on
  `tests/browser/shell/baseline-exact-probe.spec.ts`: `lunar-surface-cockpit` and `sweep-cockpit-leo` identical
  in all five pairs of six captures (0 pixels against the last capture as well).
- `sweep-app-cockpit` is NOT identical: 770,062 / 619,924 / 682,165 / 395,546 / 251,185 of 921,600 pixels in
  the five pairs, over the whole 3D picture. The numbers are those of before the cabin's fix: what moves is
  the eye. The cockpit rig's head sway (src/camera/cockpitRig.ts `stepSway`) is integrated over frames and
  nothing restarts it; request `cockpit-22` (shared-code maintainer) with the evidence.
- `tests/browser/cockpit/exact.spec.ts` (five views of the cockpit lab: seat in the sun, seat at night, seat
  in the entry plasma, a lit cabin window from outside near and far): second and third capture, a capture
  after 53 animated frames, and two fresh loads: 0 differing pixels in every view.
- Open, and said in the spec's header: in the three seat views the very FIRST capture of a cold browser
  context differs from every later one (0.97 / 2.78 / 1.29 % of pixels, up to 30 / 24 / 10 levels, on edges of
  lamp and sun shadows and highlights). The first capture of the second load is identical to the rest, the
  outside views and the integration lab's checkpoints show no such difference, and it is gone when lamp
  shadows, reflections, detail maps, sources or screens are switched off. Cause not found. The recorder throws
  the first capture of a load away, and so does the spec (it logs the difference).

Performance after the change (6 runs of the perf spec on the final code): the vessel still 0.46-0.70 ms
interior p99 in all six; turning (sun map every frame) 0.49 / 0.50 / 0.74 / 0.75 in four runs and 0.94 / 0.97
in two, where the sun map's p99 was 0.26 ms against a median of 0.036 ms (in the three runs that logged it;
p99 0.038 there). The line (0.8 ms) is asserted and failed in those two runs; the spikes did not come back in
the three runs after them, and their cause is not established (the G-buffer pass has had single slow frames
since round 5; 32 Chrome processes were on the machine).

The two faults the recorder saw: the soft, doubled display text in the app's cockpit view was captured while
the eye was moving (cockpit-22; to be looked at again in the first identical capture). `sitAtWindowBelow` is
the integration lab's helper (labs/integration/main.ts, shared-code maintainer), not the cockpit's: on the
lunar surface every cabin window looks above the horizon (the cone leans inward), so the window it picks
shows sky; the cockpit's own picture of the Moon through a window places the eye at the pane and looks down
along the well (`world-moon-horizon` in tests/browser/cockpit/world.ts: eye (-0.84, 1.13, 0.0), look at
(-11, -0.45, 0.6) in the part frame).

## 14. The windows and the panel (round of 2026-12-15, after the mission critic's faults 1 and 6)

The round's running state is the ROUND STATE at the head of this file; this section is what is built.

### 14.1 The cabin at its own exposure (request core-22)
- THE LAW (the lead's): in the cockpit the eye sees both - the world through the windows exposed as the chase view
  of the same moment exposes it, the cabin as rule 9 exposes it. The core's side (two exposures, the frame's for
  the outside and `FrameContext.cabinExposure` for MATERIAL_INTERIOR pixels) is request core-22, open.
- The cockpit's side: the cabin uniform's `expo` slot (x = the cabin's GAIN, cabin exposure / frame exposure;
  y = the window panes' layers; z = the window panes' reflectance relative to bare glass). Everything the cabin
  emits is written at `frame.exposure x gain`: the interior (pack), the labels, the screens, the attitude ball,
  and the panes' image of the cabin (the glass's `add`); the panes' film lit by the sun (`addSun`) and their
  transmittance stay at the frame's. The sun's own light on the cabin's surfaces is carried with the gain AFTER
  the shoulder that bounds it against the cabin's own white (`sunShoulder`, section 13): a sun patch stays a few
  times the cabin's white card at the cabin's exposure, never a white plate.
- `CockpitFeature.setCabinExposure(ev100 | null)`: THE STAND-IN until core-22 lands (a lab switch; the game: null,
  gain 1, the picture to the bit as before). `setWindowsShut(on)`: the window openings drawn as depth at the inner
  wall, so the core's interior meter meters the cabin alone (the stand-in's cabin EV100). `stats().cabinGain`.
- `setGlassLayers(mask)` with the `GLASS` bits of shaders.ts (`transmit` 1, `reflection` 2, `film` 4,
  `hideOutside` 8; `GLASS_ALL` = 7, the picture): what a WINDOW pane draws, for looking at one layer alone.
- tests/browser/cockpit/windows.spec.ts: per moment the chase view, the seat's view, each layer alone, the outside
  at the chase view's EV, the cabin metered with its windows shut, and the two exposures with stand-ins; sheets
  out/screens/cockpit/windows/sheet-layers.png and sheet-two-exposures.png.

### 14.2 The panel
- Unlit annunciator caps (C4, the lead's correction of 2(a): every lamp in every state): the lamps' lens paint is
  matte, `lens` roughness 0.14 -> 0.45 (a day-readable black-out cap). Today's mission (out/screens/mission-menu/
  06-earth-orbit-cockpit.png, pages of 32e4dea3) showed 12 of the 18 caps as pale blank plates: the glossy lens's
  sharp mirror image of the bright cabin (half-pale, half-dark caps where the image's edge crosses them) over its grey
  lettering.
- Lit annunciator caps (`LEGEND_PLATE` 0.3 of the lamp's luminance, `LEGEND_INK_BLOCK` 0.94, the ink's coverage x
  `LEGEND_INK_GAIN` 1.8 since C3: bold paint, thin strokes filtered at a distance went pale): the coloured plate
  glows, its painted lettering stays dark (it was lit lettering at 1.0 on a lit field at 0.3: both clipped).
- Request cockpit-25 (C3): a screen's white never stands over a white card (0.9) in the light of the panel where it
  stands: brightness = clamp(min(the ambient sensor's sqrt(E_cabin / displayFullAmbient), 0.9 E_panel / pi /
  displayLuminance), displayMinBrightness, 1), E_panel the probe's bounce irradiance about the screen's normal plus
  the sun on it (DISPLAY_WGSL). A lamp's cap and a readout's segments (the control's `prevOffset.w` = 1; the floods'
  light is whole) show at most 0.9 E / pi with E the point's own irradiance (its polygon sources, the lamps through
  their maps, the bounce), at least `INSTRUMENT_DIM_FLOOR` 0.25 of their stated luminance. (C1 dimmed instruments by
  the displays' brightness, floor 0.06: a lit lamp read as unlit; C2 capped everything by the cabin's MEAN light,
  which in a sunlit, Earth-lit cabin stands far over the shaded console's: the attitude display's p99 stayed at 134
  cd/m^2 against the face's 3.3.) The ambient pass and the probe keep the cabin-wide brightness for what the screens
  throw into the cabin.
- The window panes' coating (`windows.coating` in the layout, 0.15 since C3, 0.3 in C2: a multi-layer anti-reflection
  coat): what the panes mirror of the lit cabin is that share of bare glass's Fresnel reflection (expo.z).
- Panel hardware where the critic saw blank plates (kestrel.json; section 14.3).
- MFD 3 (src/ui/mfd/mfdPainter.ts, by the lead's item 2(b)): `layoutResources` lays the systems page's resource
  column out as boxes that never overlap (every bar when all fit at the page's text size, else one line per stage
  group with its main supply, the groups that do not fit counted); `fitText` shortens with an ellipsis, never
  squeezes; `resourceShortName` drops a closing parenthesis; the tank gauges' labels keep to their slot.
  tests/unit/cockpit/mfdLayout.test.ts holds every vehicle of the library with every run of its stage groups.
- The orbit page's body (2(c)): a coarse shaded graphic (`COARSE_DISC_RADIUS` 28 px: its lit side, its terminator,
  its colours from the albedo map or the body's mean colour) from the first paint until the full one is shaded.

### 14.3 What fills the blank plates (2(d)), and why it belongs there
- Over MFD 1, beside the attitude indicator (left section, u 0.172): the attitude indicator's own switches - FDAI
  SCL (5 / 50 deg scale), FDAI SRC (CMC / GDC: which platform drives the ball), ATT SET (IMU / GDC), RATE (HI / LO:
  the rate needles' scale), ORDEAL (the orbital-rate drive). Apollo's main display console had this group beside
  each FDAI; inert (fixed positions).
- Over MFD 3, beside the right master alarm (right section, u 0.172): the caution-and-warning and audio group -
  LAMP TEST (momentary), C&W PWR, C&W MODE (NORM / ACK), TONE (ON / MUTE), ICOM, MIC (VOX / PTT): the controls of
  the alarm and the lamps the crew answers, next to the master alarm they silence; inert.
- On the upper panel left of the annunciator (u 0.255): the docking group, PROBE (EXTD / RETR) and LATCH (LOCK /
  REL), guarded: an Apollo-like command module docks nose-first, and its docking controls sat on the centre panel
  under the crew's eyes; inert.
- On the upper panel right of the annunciator: the earth landing system's manual deploy switches, DROGUE and MAIN,
  guarded, WORKING (bound to the drogues' and the mains' deployment, as the lamps DROGUES and MAINS beside them):
  the backup a crew throws when the sequencer fails, beside the lamps that tell it.
- NOT FILLED: the upper panel above and below the annunciator, the centre section under MFD 2 (the event timer's
  strip), the left section's corner left of the attitude indicator (the hand controller's mount is not on the
  console in this layout).
- Beside MFD 2, in the centre section's strips (x +-0.205, u +-0.06): four rotary selectors - EVENT TMR (UP /
  HOLD / DN, for the event timer under MFD 2), MFD 2 BRT (its brightness), AUDIO VOL, ANNUN (the annunciator's
  DIM / BRT); inert.

### 14.4 The cabin's light with form (item 2(e)): NOT DONE this round - what is known
- Where the panel's light comes from by day (the cockpit's own transport, section 2): the window polygons (the
  outside through each well, per vertex with its baked visibility), the floods (standby 0.3 of 120 lm each, through
  their shadow maps), the screens, and the bounce (the probe's SH). The console faces the crew and the windows stand
  above and behind its plane: the face plates take the windows' light at grazing incidence or not at all, and are
  lit mostly by the bounce of the Earth-lit walls - an even light, so an even grey (run B2: the console face 3.3
  cd/m^2 at sweep-cockpit-leo's view, the walls near the windows over 200). Their form comes today from the baked
  occlusion (contact darkening under bezels and guards, on the 1.4 cm grid) and the floods' maps.
- What the mission's flatness was: mostly exposure (06's EV 6.1 with the walls clipped); rule 9 (core) and C3's
  dimmer screens (EV 3.54 at sweep-cockpit-leo) leave the panel a mid-grey with its shadows (runB2-c3 pictures).
- What would give it a direction: the forward floods brighter by day (floodStandby), or the bounce's directional
  part (the SH's linear band is there; the shaded face sees its gradient only weakly). Neither tried: the next round's.
