# Hand-off: fleet-pads (the launch hardware of every pad; running state)

## Builder 4 (from 2026-12-08; the lead's items 1 to 5)

STATE (builder 4, always true): ITEM 1: THE DISC IS THE EFFECTS' - REQUEST vfx-15, NOT CURED HERE (the mission's own
state, flown headless: rails began with an RCS level of 0.075 and held it fifteen hours to the picture's moment; the
effects draw plumes from levels rails froze - reproduced a day on rails, gone without the effects).
AT THE SPEND CUT (2026-12-08 ~21:52Z) NOTHING OF MINE WAS HALF-MADE: `git status` of my paths clean on 2026-12-15. THE
WHOLE UNIT GATE HAD FINISHED BEFORE THE CUT (export of 54fcde69, which holds every code commit of mine; logs
out/scratch/fleet-pads/b4/whole-54fcde69-{1,2,3}.log): 17 RED ROWS OF 4,950, NONE MINE - red before my first commit
(on 70564adc, its parent: parent-70564adc-new.log; or on builder 3's 529cadab list): bodies/staged 5 (the outer
planets' generated files), fakes/deprecated 1 (labs/shell/main.ts:219), fleet/reach 3, net/transport 1,
net/wreckStream 1, reachability 2, server/headSnapshot 1, site-bake/pads 2; green on 70564adc and red on 54fcde69:
fakes/fakeSession 1 (the REAL session's `detach`: session-switch's leave round, 6c43aaa7 / ebb55d17; no file of mine).
THE EIGHT CHECKPOINTS THAT DIFFER (out/scratch/lead/bbox.mjs out/screens/fleet-pads/b4-baselines ...): the three coast
views (pad-noon 8,970 px, box x 0..833 y 100..448; pad-sunset 6,188, x 0..742 y 185..470; shoreline 23,936, x 0..1279
y 121..626: the surf) and FIVE HUD VIEWS, ALL IN THE TIME PANEL'S CORNER: sweep-separation-debris 33,445 px (x 10..193,
y 10..278), sweep-rails-warp 31,475 (x 10..193, y 10..266), sweep-map-translunar 31,483 (x 10..193, y 10..266),
sweep-lunar-orbit 31,374 (x 10..193, y 10..266), sweep-hud-leo 31,351 (x 10..811, y 10..691: the panel and one pixel
elsewhere, crop-sweep-hud-leo.png) - the panel's "Limited to x4: ..." line is gone: MOVED BY 1cf8d271 (flight-ui,
12-08 13:21: "the warp's 'Limited to xN' note shows only while the warp stands at the cap ... MOVES PIXELS where a HUD
picture stands at x1 under a cap"). Not a shader mid-change; not this package's.
ITEM 1 (cont.): the renderer's glow, the Sun in the bell, a see-through and the engine's residual flame are ruled out
by measurement (section Item 1).
THE LAW COMMITTED (f823d98b; THE DEFINITIONS' HASH MOVES 321784b8dee7e19c -> afd9970165a858d1, nine engine visual
files, no simulation field): a nozzle's heat from its wall's data, the same at x1, physics warp and rails; pictured
before | after for five engines. ITEM 4: the previous craft dithered round the new one on the turntable - CURED
(21ce2912, unit-proven and pictured on the pages of 54fcde69); the Azimuth on LC-1's heavy mount - the app's
(app-integration-42). ITEM 5 PICTURED (the faces 1.8e-15 m apart). ITEM 3 RESOLVED (6836bc95; THE LEGS FLOWN on 9731ca88: the site's
writes named in the frames' one budget, none over it; the legs' line still fails in the first leg, its slowest frames
the site's arrival steps on the main thread, `site.prepare` up to 11.7 ms - section Item 3). ITEM 2 MEASURED, NOT CURED (a miss): the site's p99 on the pad 0.51 ms at Ka Lae LC-1's chase view, 0.41 at LC-4's,
1.32 at Madrakah LC-1's (class gpu, pages of 80493038; log out/scratch/fleet-pads/b4/jobD.log); the time is the near
pad's own items and draws, the neighbours culled - a merged far pad would not cure the chase view (section Item 2).
THE IMAGE GATE (compare only, never recorded; pages of 54fcde69, which hold every commit of mine; actuals
out/screens/fleet-pads/b4-baselines/, log out/scratch/fleet-pads/b4/jobE.log): 25 OF 33 CLEAN, 8 DIFFER, NONE IN
THIS PACKAGE'S DRAWING - looked at with crops (crop-*.png there): pad-noon 8,970 px, pad-sunset 6,188 px and shoreline
23,936 px are the coast's surf (the hardware and the craft identical); sweep-separation-debris 33,445 px,
sweep-rails-warp 31,475, sweep-map-translunar 31,483, sweep-lunar-orbit 31,374 and sweep-hud-leo 31,351 are the HUD's
time panel in the top-left corner (its warp-limit message gone; elsewhere in sweep-hud-leo one pixel). ITEM 1 MOVES NO
CHECKPOINT (every ascent view clean). The cured turntable on the same pages: the Egret and the Atoll solid at the
first look (out/screens/fleet-pads/b4-turntable-cured/crop-cured.png). THE WHOLE UNIT GATE: above (17 red, none mine).

| Item | State | Commit |
|---|---|---|
| 1 The nozzle's white disc | the effects' (frozen RCS levels on rails): request vfx-15; the law of a nozzle's heat from the part's data | f823d98b, c09eec0a |
| 2 The site's main-thread cost on the pad | MEASURED by part (the near pad's own items and draws; 0.51 ms p99 at LC-1's chase, 1.3 at Madrakah's); NOT brought under 0.5 ms | ca560fd9 |
| 3 vehicle-pad-17 (the frame's one upload budget) | the site's geometry in the frame's one budget, proof by counts; resolved | 6836bc95, 6b303a3b |
| 4 The turntable, every craft | eight looked at; the departed craft's ghost cured; the Azimuth's pad: app-integration-42 | 21ce2912 |
| 5 A Kestrel docked at the Atoll | the lab's docked scene (`dock=`), pictured | 7949683a |

### Item 2: the site's main-thread cost on the pad, by part (MEASURED; NOT BROUGHT UNDER 0.5 ms)

tests/browser/vehicle/site-cpu.perf.spec.ts (ca560fd9), class gpu, alone on the GPU (other agents' cpu jobs
running: the load's noise is about 0.2 ms - the same pad alone read higher than with its neighbours in two views),
pages of 80493038 (which hold every commit of mine), 1440p, a ballast of about 7 ms, 600 frames a view, timer 5 us
(the page is cross-origin isolated). THE SITE'S COST IS MEASURED AS THE APP MEASURES IT (every hook summed: the lab
wraps the feature's `prepare`, `drawGBuffer` and each `drawShadow` call), with the draw calls each issues
(`drawIndexed` while it runs) and the instance uploads. p50 / p99 of a frame, ms:

| View | Site, every pad | prepare | G-buffer (draws) | shadows (calls, draws) | pads drawn / culled, items | Site, its pad alone |
|---|---|---|---|---|---|---|
| Ka Lae LC-1 chase | 0.385 / 0.510 | 0.170 / 0.275 | 0.115 / 0.170 (189) | 0.095 / 0.145 (5.5, 174) | 1 / 8, 95 | 0.420 / 0.705 |
| Ka Lae LC-1 fill | 0.690 / 0.840 | 0.275 / 0.365 | 0.280 / 0.365 (363) | 0.130 / 0.185 (5.5, 193) | 3 / 6, 199 | 0.395 / 0.495 |
| Ka Lae LC-4 chase (the Azimuth) | 0.295 / 0.405 | 0.145 / 0.230 | 0.090 / 0.115 (112) | 0.060 / 0.090 (4.6, 81) | 1 / 8, 53 | 0.405 / 0.715 |
| Ka Lae LC-4 fill | 0.390 / 0.850 | 0.170 / 0.425 | 0.140 / 0.310 (177) | 0.070 / 0.150 (4.6, 95) | 2 / 7, 104 | 0.425 / 0.630 |
| Madrakah LC-1 chase | 0.820 / 1.320 | 0.345 / 0.570 | 0.305 / 0.535 (261) | 0.160 / 0.285 (5.5, 172) | 1 / 15, 106 | 0.500 / 1.245 |
| Madrakah LC-1 fill | 1.345 / 2.205 | 0.650 / 1.105 | 0.385 / 0.690 (319) | 0.280 / 0.515 (5.5, 241) | 3 / 13, 318 | 0.460 / 0.565 |

WHAT I FOUND (the lead asked for it first): THE TIME IS THE PAD'S OWN ITEMS AND DRAWS, NOT ITS NEIGHBOURS, in the
chase view the mission flies from: there every neighbour is culled (ViewCull) and the near pad alone - 95 items, 189
G-buffer draws, 174 shadow draws over 5.5 cascade calls - costs about 0.4 ms p50; it splits roughly 40 % `prepare`
(posing, LOD picks, `batch.add`: 1.5 to 2 us an item; the instance uploads are 0.005 to 0.02 ms), 35 % the G-buffer
(about 0.6 us a draw: a `setPipeline`, a `setBindGroup` and a `drawIndexed` per material group of every model) and
25 % the shadows (about 0.5 us a draw). The neighbours cost their items and draws where they are in sight (the fill
views: x1.7 to x4.8 the pad alone). So builder 3's unbegun item 5 (a far pad as one merged model) would help the
fill views and Madrakah's row, NOT the pad's chase view; and a merged model is not the same arithmetic to the vertex
(a pad's frame times pre-transformed vertices against a structure's frame times its own), so the exact gate's
neighbour pixels could move - the lead's call. Under 0.5 ms p99 WITHOUT A PIXEL MOVING needs the per-draw and
per-item costs down: fewer models per structure (the same caveat), or the render core's batch issuing a pipeline and
a bind group only when they change (its loop sets both for every material group; a core request, not written). NOT
CURED; the line SITE_CPU_LINE=0.5 is in the spec, not asserted by default. The mission's 1.0 to 1.6 ms is the
production page's under load (its chase framing and the frames that write textures and geometry); not reproduced in
this lab's numbers (0.51 p99 at LC-1's chase).

### Item 1: the nozzle's white disc (the law f823d98b; the cause: request vfx-15)

WHAT THE DISC IS NOT, measured (tests/browser/vehicle/nozzle-cool.spec.ts; logs out/scratch/fleet-pads/b4/jobA.log,
jobC.log; pictures out/screens/fleet-pads/b4-nozzle/flight/ and lab-backlit/):
- NOT THE NOZZLE'S GLOW. The vessel feature's nozzle temperature has followed the universe's clock (snapshot.ut, not
  frames) since the vehicle-pad round; flown in the real session (qa-trans-earth, the Lyra-A burnt 10 s and cut,
  pages of eafd7ddc): 1094 K at the rails' start 3.17 s after the cut, 1019.0 K at 5 s and 542.9 K at 60 s BOTH at x1
  AND ON RAILS, 260 K an hour and a day on: cold. Days after a burn it is dark metal.
- NOT THE SUN IN THE BELL: the cold engine with the Sun pinned ahead of the nose - the mission picture's light - in
  the game's environment (flight-backlit-sun-ahead.png, the meter at EV 2): the bell dark.
- NOT A MATERIAL WITHOUT ITS TEXTURE OR A SEE-THROUGH: the same picture, and every lab picture (below).
- NOT THE ENGINE'S RESIDUAL FLAME AS THE MISSION FLEW IT: the mission's own state (the golden flight's pilot flown
  headless to its coast home, out/scratch/fleet-pads/b4/coastState.ts, log coastState.log): rails began 8.14 s after
  the Lyra-A's shutdown (the trans-Earth trim under physics warp first), exp(-8.14 / 0.25) = 0.
WHAT IT IS: THE EFFECTS DRAW FROM MODULE STATES THAT RAILS FROZE. In the same state RAILS BEGAN WITH AN RCS LEVEL OF
0.075 (the trim still firing) and it stood so for the 54,289 s to the Moon's sphere exit, the picture's moment; the
effects draw an RCS plume from any level (reproduced: rails-1d-vfx-novfx.png, an RCS plume at 0.055 a day on rails,
gone without the effects package). The white dome at the top right of the mission picture is that plume; the centred
disc is, by this package's reading, the trim's aft jets merged behind the stage seen end-on - REQUEST vfx-15 (on rails
nothing fires; a flame's age is the universe's seconds), with the simulation's side (levels and shutdownAge are
hashed state: the lead's) named there. NOT CURED HERE: the effects are not this package's.

THE LAW (f823d98b; THE DEFINITIONS' HASH MOVES 321784b8dee7e19c -> afd9970165a858d1): src/render/vehicle/nozzleHeat.ts.
A nozzle's hot section is a thin wall radiating from its outer face and heated from the gas side while the engine
fires, C dT/dt = q_gas - e sigma (T^4 - Tc^4); in a steady burn it stands at hotTemp x throttle^0.2 (Bartz's h ~ pc^0.8
and radiative equilibrium T ~ q^(1/4)); solved in closed form, so a step of N seconds is any steps adding up to N. The
vessel feature hands it the universe's seconds since the frame before, whole (the other states take at most an hour a
frame); a craft first seen firing stands at its wall's equilibrium, one first seen off stands cold. ITS NUMBERS ARE THE
PART'S DATA (every engine.liquid visual file: hotTemp, coldTemp, wallHeatCapacity, wallEmissivity), with their source:
the radiatively cooled extensions are niobium C-103 sheet under a silicide coating - 8,850 kg/m^3, mean specific heat
about 330 J/(kg K) over 300 to 1,500 K, emissivity 0.85; 0.5 mm on the Lyra engines and the Wren-1V (1,460 J/(m^2 K)),
0.6 mm on the Vela-2 / 2V (1,750), 0.8 mm on the Canopus-N's 200:1 bell (2,340); the boosters' (Atlas-9M, Wren-1)
regeneratively cooled lips are oxidized Inconel 718, 1.2 mm (8,190 kg/m^3 x 480 J/(kg K): 4,720), emissivity 0.75;
hotTemp 1,460 K (the steady burn's temperature as before), coldTemp 260 K. What they give (nozzleHeat.test.ts): the
glow gone to the eye (800 K) 16.6 s after a full-thrust cut (Lyra, Wren-1V), 19.9 s (Vela), 26.6 s (Canopus), 60.7 s
(the boosters' lips, whose glow is hotScale 0.6 of it); 600 K at 44 to 162 s. Before, the same law was code
(tau = 6 (1400/T)^3 s) and its steps of rails' size landed up to 25 K from frames' (the old test's line).
PICTURES, LOOKED AT (lab, no session, no effects; each engine at the bottom of its stage, burnt 30 s and cut; BEFORE =
the old law's temperature set with the clock held, AFTER = the feature's own law over the jump; the Sun behind the
camera and ahead of the nose): out/screens/fleet-pads/b4-nozzle/lab-backlit/sheet-<engine>.png for lunar-lyra-a,
lunar-lyra-d, lunar-vela-2v, azimuth-wren-1v, albatross-canopus-n (rows 0 s, 5 s, 60 s, 1 h, 2 d; columns sun before |
after, shadow before | after); every picture lab-<engine>-<t>-<sun>-<law>.png beside them. At 0 s both laws stand at
1460 K: the lip an orange ring. At 5 s the old law had cooled to 936 K (nothing to see), the new one is at 1070 K (a
dull red ring in the dark view). From 60 s both are cold: dark metal inside, lit by the Sun like the rest. No white
disc in any.

### Item 5: a Kestrel docked at the Atoll's C port (7949683a; pictures on the pages of eafd7ddc)

The vehicle lab's docked scene: `dock=<vehicle>:<stages fired>:<its port>@<base port>[:<roll steps>]`
(labs/vehicle/labSim.ts `dock`): the second craft's VES placed in the main vessel's by the island's own docked pose -
the port frames of src/sim/contact/capture.ts `portFrame` and the arithmetic of src/sim/island/docking.ts
`matedPose` (not exported; line for line), roll at 0 of the pair's 120 degree steps. The Atoll after its 4 stages
(13 parts) with `solstice-kestrel` after 4 (the Kestrel LF in orbit, 10 parts) on `c-port-1` (y 8.4 m, 2.2 m out
along +Z on the core): the two faces at (0, 8.4, 2.7) in the assembly frame, 1.8e-15 m apart (fleet.spec.ts prints
`docked` with each view). PICTURES (fleet.spec.ts with out/scratch/fleet-pads/b4/docked-views.json, low orbit),
looked at, out/screens/fleet-pads/b4-docked/: kestrel-at-c-port-1-whole, -side, -faces-close, -from-below, sheet.png,
crop-faces-junction.png (2x): the Kestrel's nose port and the Atoll's C port meet face to face - the two ports' dark
face rings make one band between their white housings, no background through it, nothing of one craft in the other.

### Item 4: the turntable, every craft (pages of eafd7ddc; out/screens/fleet-pads/b4-turntable/)

fleet-turntable.spec.ts, FLEET_TURNTABLE_STILL=1, all eight crafts offered (azimuth-pathfinder, solstice-kestrel,
solstice-pelican, meridian-albatross, meridian-egret, meridian-lunar, meridian-pelican-heavy, solstice-atoll), every
one on Ka Lae LC-1; contact sheet sheet.png (640 px each, named; out/scratch/fleet-pads/b4/sheet.mjs, pngjs), every
picture looked at full size. WHAT IS WRONG:
(a) THE PREVIOUS CRAFT DITHERED ROUND THE NEW ONE (the Egret: a stippled column rising above its fairing; the Atoll:
a stippled shell round the whole stack, its payload's gold top seen through it - crop-egret-top.png, crop-atoll.png).
Each craft is its own vessel id on the turntable (`presentationVesselId`): a change of craft is a departure, and the
vessel feature dithered the departed craft out over 1.2 s where the new one stands; the spec's picture falls inside
it (reduced motion: no glide). Builder 3's two pictures could not show it (the Azimuth's ghost hides inside the
Kestrel). CONFIRMED (FLEET_TURNTABLE_LATER_MS=3000, pages of f4c167a4, out/screens/fleet-pads/b4-turntable-later/
crop-atoll-first-later.png): 3 s later the Atoll stands solid, its fairing white with its flag, SOLSTICE reading;
the vehicle lab draws all three 6.6 m fairings solid (b4-turntable/lab/). CURED (21ce2912): `departedVessels` leaves
no dithered copy of a craft STANDING ON THE GROUND that a vessel new to the snapshot replaces where it stood (the
menu's swap); vessels in flight keep their fade (ghosts.test.ts). Its pictures: see the STATE.
(b) THE AZIMUTH, A LIGHT CRAFT, HANGS OVER LC-1's HEAVY MOUNT on its own small clamps (crop-azimuth-base.png): the
menu stands every craft on the first free pad whatever its class - the app's (`displayPad`): request
app-integration-42. The medium crafts stand on the heavy mount too.
Nothing else: the wordmarks read where builder 3 put them (AZIMUTH, SOLSTICE), no part floating, no gap, no tower
through a fairing; the tall crafts run off the frame's top (the menu's framing, the app's; not a fault of the model).

### Item 3: request vehicle-pad-17, the site's geometry in the frame's one upload budget (6836bc95)

src/render/vehicle/siteFeature.ts `stepPads`: the site's own budget (`UPLOAD_BYTES_PER_FRAME`, 1 MiB a frame beside the
store's 2 MiB) is gone; every geometry write takes its bytes from THE FRAME'S ONE BUDGET (`MeshSystem.takeUploadBytes`,
RENDER_API 10.1; labels `site.<site>.<pad>.structure<i>`, `site.<model>.lod<k>`), after the store's texture bands of
the frame (the core's order, unchanged: the nearest pad's maps before a farther pad's structures). The take is made
inside the `ModelSource.step` that writes the bytes, so the budget counts exactly what is written (a refused take
ends the site's writes for the frame and costs the step's least, 0.25 ms of the 3 ms share). `SiteStats.uploadBytes`
= what the budget granted the site. Proof by counts, tests/unit/vehicle/textures.test.ts "THE FRAME'S ONE BUDGET" (the
real TextureLoads, two 2048 maps asked while LC-1 comes in at 300 m): 31 frames, no frame over 2,097,152 bytes but by
one write alone (2 frames: a 4 MiB mip level), the site and the maps in one frame 10 times, the site's next structure
waiting behind a frame the maps filled 14 times, the pad placed in frame 20 and drawn whole in every frame after it.
A frame of the site alone now writes up to the whole budget (2 MiB) where it wrote 1 MiB; a frame of both writes at
most 2 MiB where it could write 3.
THE LEGS (tests/browser/app/legs.perf.spec.ts, dev server, class gpu, LEGS_CRAFT=meridian-lunar to lc-1, pages of
9731ca88; log out/scratch/fleet-pads/b4/jobF-legs.log, record out/app-integration-1/legs-dev-fleet-pads-b4.json): THE
SITE'S GEOMETRY IS IN THE FRAMES' ONE BUDGET BY NAME - every long interval's read-out lists it with the store's
writes: "the store wrote 0.33 MiB (budget 2.00): site.ka-lae.lc-2.structure0 0.01 MiB; ... structure3 0.29 MiB", 0.40
MiB, 0.12 MiB; no frame over the budget. THE LEGS' LINE FAILS AS IT DID BEFORE THIS ROUND, NOW BY THE SITE'S STEPS:
title to "Choose a craft" 5 intervals of 33 ms or more (the longest 50 ms at 0.64 s: 28 height answers and the site's
0.33 MiB in it), "Choose a craft" to "Choose a pad" 1 (33.3 ms: the launch's rehearsal); the three slowest frames of
the first leg are the SITE'S MAIN THREAD - `site.prepare` 11.7 ms (frame 597, 32.1 ms in all), 7.0 and 5.0 ms - while
LC-1's and LC-2's structures arrive (a step runs one structure's generator for its functions, or writes its models:
`ModelSource.step` runs the frame's first step whatever it costs). The bytes are not the cost; the step is. NOT
CURED; not run before item 3 (whether the shared budget changed it is not shown). Every later leg: 0 of 33 ms.

## Builder 3 (from 2026-12-08; the lead's items 1 to 5)

STATE (builder 3, always true): A MISS OF MINE FIRST - c9b6ff59 (item 2) LEFT 13 RED ROWS IN OTHER PACKAGES (found by
contact-docking's gate): 2 are the Kestrel LF's own fleet flights, RESTATED in the commit after it (30 kg more:
the ascent 7 ticks longer, ORBIT 0.23 s later; every law of both flights unchanged); 10 are contact-docking's
island fixtures (the ferry "visitor" is a solstice-kestrel: its vessel hash moves; NOT re-recorded, the lead's);
1 (slots.test.ts's hard landing) is older than my commit. THE WHOLE UNIT GATE (tests/unit, tools/dev, src; three
ranges of 2 to 4 minutes, class cpu) ON THE EXPORT OF f823920f, which holds every commit of mine: 26 red rows of
4,497 - the 10 island-fixture rows (c9b6ff59's, the lead's to give on) and 16 that are red on 529cadab, before my
first commit (reach.test 3, leaveUnflown 2, net/transport 1, net/wreckStream 3, reachability 2, server/headSnapshot
1, site-bake/pads 2) or on c4a1810e, c9b6ff59's parent (slots.test's hard landing 1, wreckStream's "a wreck that
comes to rest, on the loan alone" 1); fleetFlights green. ON THE EXPORT OF 039edf34 (the alcove): the same rows and
fleetFlights' two (restated after it, in f823920f) - nothing of the alcove's. Logs: out/scratch/fleet-pads/b3/
whole-<commit>-<range>.log, attrib-529cadab.log, wreck-<commit>.log. THE IMAGE GATE ON THE PAGES OF feb34dd3 (items
3, 4 and 3b in it): 31 SAME, 2 DIFFER (leo-night, leo-nadir-night: the render core's); pad-noon and pad-sunset 0 px,
sweep-app-pad within its tolerance (mean 0.0001): not a pixel of Ka Lae moved. THE IMAGE GATE ON THE PAGES OF 9d17b754 (which holds item 1, 1532c140; compare
only, out/screens/fleet-pads/baselines/, gate-1.log in out/scratch/fleet-pads/b3/): 30 SAME, 3 DIFFER - leo-night
(921,386 px), leo-nadir-night (401,176), sweep-rails-warp (3,076): the render core's exposure round, as before; THE
FIFTEEN OF THE ATLAS ARE ON THEIR REFERENCES TO THE PIXEL (pad-noon, pad-sunset, ascent-10km, splashdown ... 0 px),
and shoreline too (0 px this run). ITEM 2 COMMITTED (c9b6ff59: the Kestrel LF's own tower, solstice-kestrel's two
corpus blobs re-recorded by the lead's word): on its export the golden flight is 38 of 39, state hash
d534fd6218d2189d at 596,915 steps (the red: the tile-identity line); its pictures not yet flown.
tests/unit/fleet/reach.test.ts is red in 3 cases on 529cadab already (before any commit of mine): not this
package's. ITEM 3 COMMITTED (the Atoll core's docking alcove; its pictures not yet flown); A MISS OF ITEM 3: "WITH A
KESTREL DOCKED" CANNOT BE SHOWN - the aft port is type H, a Kestrel carries a type C port (only the Albatross and
the Pelican Heavy depot carry an H), and the vehicle lab has no docked scene. And THE LAND CANNOT LIE WHOLLY INSIDE
THE MOULD LINE: the port's 2.9 m flange in its base plane 2.0 m from the axis stands outside the 2.2 m hull beyond
0.917 m to either side; the alcove's shoulders carry it there (the core's model reaches 2.50 m from its axis).
ITEM 3b (the lead's added item, Madrakah's earthworks in its ground's tone) COMMITTED (fc368786) with its pictures;
ITEM 4 (the wordmarks from the turntable) COMMITTED (da133ae3): AZIMUTH and SOLSTICE read from the menu's first
view (pictures on 37b2af9b). ITEM 5 NOT BEGUN (its section).

| Item | State | Commit |
|---|---|---|
| 1 The atlas moved the lunar stack's pixels | pages: the old page restored to the references' image, the new families on a page of their own | 1532c140 |
| 2 fleet-data-9 (a), the Kestrel LF's tower | `kestrel-les-lf` (builder 2's files), the corpus's two solstice-kestrel blobs re-recorded and re-pinned; golden flight 38 of 39, d534fd6218d2189d | c9b6ff59 |
| 3 fleet-data-9 (b), the Atoll's aft port | `module.hab` param `alcoves`: a faired docking alcove round the port; the pin in seats.test.ts dropped | 039edf34 |
| 4 The wordmarks from the menu's turntable | at the azimuth the turntable opens on (306 degrees) and half a turn from it, longer, under a thin veil (`markingsFrost` 0.1) | da133ae3 |
| 3b (the lead's added item) Madrakah's earthworks in its ground's tone | the site's stone takes the region table's gravel albedo, read from the terrain's set.json at run time | fc368786 |
| 2 (restated) the Kestrel LF's fleet flights | tests/unit/session/fleetFlights.json: the two flights of the vehicle restated, their laws unchanged | f823920f |
| 5 A far pad as one merged model | NOT BEGUN | - |

### Item 5 (a far pad as one merged model): NOT BEGUN

Not begun by builder 3: the lead's item came after the added item 3b and the pictures, and a merged far pad (one
model a pad at its coarsest LODs, per shadow class, the same geometry to the vertex so that pad-noon and pad-sunset
stay on their references, proven by the image gate and the perf spec in class gpu) is a change of the site feature's
LOD and batch paths that this builder could not also prove in the context it had left. Builder 2's numbers stand
(the site's update with every pad in sight is under x3 + 0.05 ms of the first pad alone).

### Item 3b (added by the lead): the second site's earthworks in its ground's tone

Madrakah's pads stood on a dark grey stone field ~80 m across, with dark road shoulders and berms, on the region's
pale desert (the terrain's 94f2621e; out/screens/second-site/after-9fddc0b6/madrakah-noon-pad-100m.png): the site's
STONE materials (`STONE_MATERIALS`: 'gravel-fill' - the stone field, the pads' stone, the roads' shoulders, the
berms, the tracks - and 'gravel' - the crawlerway, the farms' stone pads) are the gravel texture under a tint chosen
for Ka Lae's basalt. THE TONE IS READ, NOT WRITTEN INTO THE SITE: src/render/vehicle/site/groundTone.ts - a site
takes the region table of its body's terrain material set (set.json `regions`, the file the terrain reads; the
body's `render.surface.materialSet`) whose point lies within 150 km of it (the table's point is its region's centre,
the bake's regions are discs of 100 km), and draws its stone at that table's `gravelAlbedo` on average (Madrakah:
0.30, 0.27, 0.22 linear; the tint is that over the texture's mean, `GRAVEL_ALBEDO_MEAN`, held to the file by
tests/unit/vehicle/groundTone.test.ts). A site on the body's own ground (Ka Lae: no table within reach) keeps its
materials as the same objects: not a value of LC-1 moves. Concrete, asphalt, refractory and steel as they are. The
site feature reads each body's set once at its start (`SiteFeatureOptions.materialSet`, default the client build's
`<assetsUrl>/terrain/<set>/set.json`) and writes nothing of any pad before (`stepPads`); a failed read is reported
and the pads drawn as before. No site data changes: the definitions' hash does not move.
PICTURES (tests/browser/terrain/second-site.spec.ts, SECOND_SITE=madrakah, the terrain's own cameras; AFTER on the
pages of a44f6430, which holds fc368786: out/screens/second-site/fleet-pads-b3-after/; BEFORE: the terrain's run of
the same spec on the pages of 9fddc0b6, out/screens/second-site/after-9fddc0b6/ - the sheet the lead named), side by
side in out/screens/fleet-pads/b3-ground/, looked at: madrakah-noon-pad-100m-before-after (the stone field round
the mount, dark grey before, now a pale grey-tan fill a little greyer and smoother than the desert it lies on; the
concrete deck as it was), madrakah-noon-row-600m-before-after (the stone field and the ring road's shoulders pale;
the asphalt ring dark as asphalt is; the far pad's the same), madrakah-sunset-pad-100m-before-after. WHAT STAYS
DARK on purpose: the asphalt and, along the ring road's outer edge in the 600 m view, a speckled dark band - the
security fence's chain-link fabric at that distance (crop-row-600m-road-edge.png; steel, 'chainlink', the same at
Ka Lae), not stone: if that is what the lead saw as boulders, it is the fence, untouched by this item.

### Item 4: the wordmarks from the menu's turntable

WHERE THE TURNTABLE OPENS, from the shell's own data: src/app/menu.ts `turntable = { yaw: 2.2, ... }` - the eye's
bearing from the craft (east = 0, north = pi/2; `turntablePose`), drifting from there at 3 degrees a second by day
and never reset between crafts; the display craft stands on the home site's first free pad (`displayPad`) in the
attitude src/sim/view/presentation.ts gives it (+Y up, +Z against the pad's launch azimuth, +X = Y x Z), and every pad
of both sites launches at azimuth 90. A stage's azimuth phi points along (sin phi, 0, cos phi) of its frame
(`polar`). So the camera opens on phi = 90 + 126.05 + 90 = 306.05 degrees of a first stage (builder 2's picture
showed the Azimuth from between its wordmarks at 0 and 180, and the Solstice's at 120 / 300 nearly edge-on: the
spec walks the list craft by craft and the drift had turned them). tests/unit/vehicle/markings.test.ts finds the
azimuth by search from those three facts (reading the yaw out of menu.ts, so a change of it goes red here) and
holds both wordmarks within a degree of it and of half a turn from it.
THE MARKS: the Azimuth S1's wordmark at 306 and 126 degrees, 11 m long (9: its letters 1.41 m round the 1.1 m
stage, 73 degrees of it), centred 7.2 m up (1.7 to 12.7: under the roundels at 12.8); the Solstice S1's at 306 and 126,
18 m long (9.5: letters 2.05 m round the 3.3 m stage), centred 10.85 m up (1.85 to 19.85: between the black band and
the red one, clear of the roundels at 76 to 104 / 256 to 284 degrees and the stencils at 160). THE VEIL: stage.tank's
`markingsFrost` (the most frost the ink takes; 0.33 absent, as before) 0.1 on both: the frost's veil greyed the
yellow and the red toward the frosted skin at a third. meridian-lunar's 56 models hash as before; of every model
only azimuth-s1.markings and solstice-s1.markings change.
PICTURES (the game's menu, 1280 x 720, fleet-turntable.spec.ts with FLEET_TURNTABLE_STILL=1 - the page prefers
reduced motion, so the turntable holds the view it opens on - FLEET_TURNTABLE_ONLY=azimuth-pathfinder,
solstice-kestrel; pages of 37b2af9b, which holds da133ae3; both crafts on lc-1), looked at,
out/screens/fleet-pads/b3-turntable/: azimuth-pathfinder/menu-turntable.png (AZIMUTH reads down the first stage,
yellow on the frosted grey, every letter, facing the camera; crop-azimuth-pathfinder.png 3x), solstice-kestrel/
menu-turntable.png (SOLSTICE reads down the first stage in red on the white, facing the camera). A first run on the
pages of a43799c6 did not start: "Failed to fetch dynamically imported module: src/app/boot.ts" (the page, not this
package's; the run after it on 37b2af9b passed).

### Item 3: request fleet-data-9 (b), the Atoll's docking alcove

The port's definition and place unchanged (dock-port-h, base plane 2.0 m from the axis at 45 degrees, 2.0 m up the
2.2 m core). The core's model (src/render/vehicle/parts/dock.ts, `module.hab`, param `alcoves`
"phiDeg,y,plane,halfS,halfT,band"; atoll-core.json "45,2,2,1.5,1.5,0.15"): a FLAT LAND in the port's base plane,
1.5 m to either side across and along (the flange is 1.45), and round it a radiused band 0.15 m wide (a half-cosine
in a 4-norm of the two directions, so the corners are round) in which the surface goes from the land to the hull -
DOWN into the land where the barrel stands over it (the walls: 0.2 m on the barrel's line through the port, nothing
at 0.917 m to either side) and UP to it where the barrel falls away under the land's sides (the shoulders: 0.39 m at
1.5 m to the side, 0.55 m at the band's edge). Blanket over all of it (the core's skin), the land's occlusion
deepening toward the middle. The barrel is open over the alcove between the two ring frames round it (their bands
cover the cut and the seam of the blankets' texture); the shell is ONE closed component, watertight (the barrel round
the opening takes the alcove's rows, its rings take the alcove's columns). The frame at 3.6 m moved to 3.7 m (a
visual parameter; it crossed the alcove's top wall); no blanket seam over the opening.
THE GEOMETRY, MEASURED (tests/unit/vehicle/seats.test.ts; out/scratch/fleet-pads/b3/alcove.ts): no point of the
core's body (every triangle of LOD 0 sampled on a grid of 8) inside the port's solid (radius 1.45 from its base
plane to its face); TWIN, the same barrel without its alcove: the hull stands through the port's housing, 0.2 m
over its base. The land is wider than the flange all round (1.5 against 1.45): no gap at the sides. THE CLEARANCE
CONE about the port's axis from its face's centre: 84.4 degrees half-angle free of every other part of the Atoll
(the nearest: the payload adapter, 5.1 m away); the core itself lies wholly below the face's plane. The core's
model reaches 2.50 m from its axis (bounds 2.2): parts.test.ts's 5 % line allows a station module out to its alcoves'
lands (`radiusByDesign`), as it allows a port its petals.
THE SIMULATION: no field of a definition changes (a visual file and the generator); the definitions' hash moves by
the visual file. The core's collision piece is its definition's - no `collision` shapes, so the solid cylinder of
its bounds (radius 2.2, src/sim/vessel/collide/shapes.ts) - not its model: a ferry's approach along the port's axis
ends at the face, 2.8 m from the core's axis, and never meets that cylinder; the alcove's shoulders (to 2.5 m) are
model only, outside the core's piece and outside the port's (its bounds cylinder, radius 1.45 from its base up).
PICTURES (vehicle lab in orbit, three stages fired: the fairing gone; fleet.spec.ts with FLEET_VIEWS=
out/scratch/fleet-pads/b3/alcove-views.json, gpu-shared, pages of 007b701c which holds 039edf34), looked at,
out/screens/fleet-pads/b3-alcove/: alcove-outside (the port on its land, the blanketed shoulder carrying the
flange's side, no gap), alcove-along-port-axis (down the axis: the face, the petals, the target; the land's square
round the flange with round corners), alcove-side-shoulder (from the side: the shoulder a radiused pedestal under
the port, its ends rounding into the barrel at the two frames, nothing under the flange open), alcove-from-below
(the land sunk below the hull at the barrel's line through the port: the wall's dark seam at the port's base),
atoll-whole. WITH A KESTREL DOCKED: NOT SHOWN (the miss in the STATE: an H port, the Kestrel's is a C; no docked
scene in the lab).

### Item 2: request fleet-data-9 (a), the Kestrel LF's own tower

Builder 2's files as saved (out/scratch/fleet-pads/b2/kestrel-les-lf/, compared byte for byte): the part
data/defs/parts/kestrel-les-lf.json, its visual (les.tower with `plateRecess` "0.36,0.3"), payload.ts's opt-in
`plateRecess`, kestrel-lf.json's `les` on it, parts.test.ts's pin dropped. The Kestrel LF: lift-off 600,950.0 ->
600,980.0 kg, dry 58,096.9 -> 58,126.9 kg, delta-v 12,887.5 -> 12,887.0 m/s (in orbit 3,381.0 -> 3,380.5), stage 0
TWR at sea level 1.3216 -> 1.3215 (out/scratch/fleet-pads/b3/numbers-item2.txt: builder 2's numbers to the digit);
the definitions' hash after it d585565042d5d2a6. Models: the two of kestrel-les-lf added, every other model of the
eight vehicles (the lunar stack's kestrel-les included) hashes as before.
A MISS OF MINE, FOUND BY CONTACT-DOCKING'S GATE ON THE EXPORT OF c9b6ff59 (out/scratch/contact-docking/b14/
attrib-c9b6ff59.log): 13 red rows in other packages' tests. I proved c9b6ff59 on the suites I expected
(tests/unit/sim-vessel, guard-pins, tests/unit/fleet, tests/unit/vehicle) - tests/unit/fleet DID run (its 3 reds
are reach.test.ts, older) but the fleet's flights pinned to their state are tests/unit/session/fleetFlights.test.ts,
which I did not run. THE RULE I broke: a definition's commit is proven on its export by the whole gate.
(1) tests/unit/session/fleetFlights.json, two flights of the vehicle I changed, RESTATED (SESSION_RECORD_FLEET=1 on
the export of de1081c1, which holds c9b6ff59; the eight other flights byte-identical in the file):
fleet-solstice-kestrel (the ascent to orbit, separating there) - the hash 0bdf8da1d251c9ad -> 291fe8c4863e53a4 (the
vessel and its craft's definition), ticks 18,318 -> 18,325 and steps 73,271 -> 73,299 (30 kg more at lift-off: 7
ticks more of flight), ORBIT at 938241392.667 -> 938241392.9 (0.23 s later, for the same reason); UNCHANGED, the
laws of the flight: the reason ('done'), LIFTOFF and MAX_Q at their instants, ORBIT reached, the eight vessels in
view with their situations and tiers (the craft orbiting, the tower 'sc-les' and the three fairing panels flying
off, the adapter orbiting, the clamp landed). fleet-kestrel-entry (the capsule's entry and splashdown) - ONLY the
hash moves (1427927231b42005 -> 942027ad1ff78e09: the craft's vehicle definition is in it); steps 345,795, ticks
86,449, DROGUES, MAINS and SPLASHDOWN at their instants and the one vessel 'splashed' unchanged.
(2) tests/unit/sim-island fixtureV1 to fixtureV5 (ten rows; contact-docking's, given to its next builder, NOT
re-recorded): what of my change reaches them is the crew ferry "visitor" of their scene - solstice-kestrel
(tests/unit/docking/scenes.ts FERRY) with four stages fired, 10 parts: the tower is NOT among them (jettisoned at the
stage of the tower and fairing), but its vessel hash takes in its vehicle's definition, whose assembly now names
`kestrel-les-lf` for `les`: "visitor"'s vesselHash moves and nothing else of the island.
(3) tests/unit/client/slots.test.ts, the hard landing of thirty metres: NOT MINE - it flies qa-powered-descent
(meridian-lunar, untouched) and is red on c4a1810e, c9b6ff59's parent, as on c9b6ff59 (at-head, both). No request.
PICTURES (fleet-staging.spec.ts, FLEET_STAGING=solstice-kestrel, gpu-shared, pages of 109c7f98 which holds
c9b6ff59; 1 passed), looked at: out/screens/fleet-pads/staging/solstice-kestrel/staging-00..07 (the new),
builder 1's before kept in out/screens/fleet-pads/b3-kestrel-tower/before-builder1/; crop-staging-02-cover.png (3x,
before | after): BEFORE the boost cover's skirt floats over the service-module fairing with a dark gap under it,
AFTER it comes down onto the fairing's top, the cover's straight upper part closed over the port, no gap;
staging-03-before-after.png: the tower and fairing jettisoned, the capsule with its port on top, the tower
flying off at the frame's top - as before.
THE CORPUS (the lead's word: solstice-kestrel was neither presentable nor flyable from the menu before 2026-12-07,
no saved state of it exists): codec.test.ts went red on two blobs of that vehicle - fleet-pad-solstice-kestrel
(decodes to 4e84e0f4453c2890, its scene was dd7b6c9e8198d7e6) and, under the restyled library, fleet-orbit-kestrel-lf
(vehicleChanged: b88c007ce0126e85 -> 757d19a3fb15ef3c). Re-recorded with the corpus's own tool,
tests/unit/sim-vessel/corpus/record.ts (it adds what is missing and never rewrites: the two entries and blobs taken
out of an export, then the tool run there), ON AN EXPORT OF 1532c140 WITH THIS COMMIT'S FILES LAID OVER IT
(out/scratch/fleet-pads/b3/export2), and its two blobs and list copied in. The 33 blobs and the list, sha256 before
and after (out/scratch/fleet-pads/b3/corpus-before.txt, corpus-after-wt.txt): 31 blobs byte-identical; changed
fleet-pad-solstice-kestrel.v4.bin a6f7ad8d.. -> f62a4436.. (4,998 -> 5,001 bytes, state bda4b111c7ea6477) and
fleet-orbit-kestrel-lf.v4.bin 5a67925e.. -> b0fac3ec.. (2,571 bytes, state 57cab892a1faebec); corpus.json: those two
entries, moved to the end by the tool, and nothing else. tools/dev/guard-pins.test.ts: those two pins moved, every
other pin as it was. On the export: tests/unit/sim-vessel, guard-pins, tests/unit/fleet, tests/unit/vehicle 364
passed, 2 skipped, 3 failed - the 3 of tests/unit/fleet/reach.test.ts (depot flights: Miranda), red on 529cadab and
on 1a7b0afa without this change, not this package's.

### Item 1: the decal atlas moved the lunar stack's pixels

WHAT MOVED THEM (measured on the files, out/scratch/fleet-pads/b3/cmpAtlas.ts and cmpRects.ts): two things, not
one. (a) The coarse mips, as builder 2 said: the render core makes a texture's whole mip chain from the whole
texture (src/render/core/mesh/textures.ts, `mips.generate`), so a level-L texel is the mean of a 2^L square, and
an old marking's footprint at the coarse levels took in the new marks and their bleed (2x2 box chains of the two
files: 25 to 30 of the 30 old rectangles differ at every level from 1 up). (b) LEVEL 0 TOO: 4444148d's bake drew
every marking again, and the Chrome of 2026-12-08 rasterises type, arcs and strokes differently from the one of
the first bake - 12,999 texels inside 25 of the 30 old rectangles differ (the MERIDIAN wordmark 739 texels by up
to 101 levels, the roundel 1,523 by up to 104, the KA LAE sign 3,024 by up to 20, the stencils by 1); the ORM map
111 texels. The views move only by 1 to 8 levels in at most 93 px because the markings are small there.

THE CURE, AND WHY IT IS THE ONE THAT HOLDS BY CONSTRUCTION. A gutter cannot: the coarsest level a marking samples
is the 1 x 1 level of its texture, the mean of everything on it (a 2,000-texel wordmark on a stage seen from 40 km
covers a fraction of a pixel; the sampler clamps at the last level), and no gutter keeps a rectangle out of the
mean. Mips built rectangle by rectangle are the render core's (it builds every chain; src/render/core is not
this package's) and would themselves move the references. A PAGE OF ITS OWN does: a page is a texture of its own,
its chain is made from it alone, so every texel of every level of page 0 is a function of page 0's file - and
page 0's file is restored to the bytes of 4444148d^, the image the references of e2935d37 were drawn with (they
were recorded on the pages of 72ee29c1, before 4444148d). The new families' marks are page 1. The rule, in
src/render/vehicle/decals.ts's note: a page that the reference images show is never drawn again or added to; a
new family's marks go on a page of their own.
- Data: livery.json `pages: [{ width: 1024, height: 256 }]` (the pages after the first) and `page: 1` on
  wordmark-solstice, roundel-solstice, wordmark-azimuth, roundel-azimuth (listed in that order: one shelf a family).
- Code: `DecalSpec.page`, `DecalRect.page`, `layoutDecals` packs each page on its own, `DecalSheet.uv` in its
  page's texels, `DecalSheet.mat(name, kind)` the material that samples the decal's page (`decalMat`,
  `decalMatKind` in materials.ts; page 1's four materials `decal-p1`, `decal-foil-p1`, `decal-cut-p1`,
  `decal-ground-p1`). Every place a marking's material is chosen asks the sheet (common.ts `decalRegion`, the
  stage's and the capsule's cut-out lettering, the launch clamp's hazard stripes, `groundDecal`, `boardDecal`).
- Tools: `bake-decals.ts --pages=<p,...>` draws only the pages named (required: page 0 drawn again on this
  Chrome would be 4444148d's fault again); `decal-coverage.ts [--pages=...]` makes each page's cut-out (page 0's
  from the restored file: decals_cut.png and its coarse copy byte for byte as committed in 4444148d^).
- The models: of the 119 models of the eight vehicles, the five that carry the new marks change (azimuth-fairing
  panel0/1, azimuth-s1.markings, kestrel-sm-fairing.panel0, solstice-s1.markings: their UVs and material);
  every other one, the lunar stack's 56 included, hashes as before; LC-1's 34 structures hash as before
  (out/scratch/fleet-pads/b3/hash-models-*.txt, hash-lc1-*.txt).
- tests/unit/vehicle/decalPages.test.ts: page 1 holds the four and nothing else; every page file's decoded texels
  are pinned (page 0's pins are 4444148d^'s image); page 0's layout with and without the families is the same;
  THE PROPERTY - a stand-in bake (each rectangle's texels a function of its decal alone, its background bled as the
  bake bleeds) built with and without the families, page 0's 2x2 mip chain byte-identical inside every old
  rectangle and its one-texel ring AT EVERY ONE OF ITS 12 LEVELS; ITS TWIN (4444148d's one page, the families in the
  free corner): level 0 the same, and every old rectangle differs at the 1 x 1 level; every decal's every material
  samples its own page's file.

## Builder 2 (from 2026-12-08; the lead's items 1 to 6)

STATE (builder 2, always true; stopped 2026-12-08 on context): THE IMAGE GATE ON HEAD (pages of b217ab55, which
holds every commit of mine; compare only, out/screens/fleet-pads/baselines/): 14 SAME, 19 DIFFER - the 18 below to
the pixel as on d728c210 before any change of mine (my commits move no pixel of the gate), and shoreline 867 px by
1 to 4 levels scattered over the open sea (crop-shoreline.png: the ocean's 1600c2ff / 5f3c5f08 since d728c210, not
this package's). THE GATE BEFORE MY CHANGES (pages of d728c210, which holds 4444148d; out/screens/fleet-pads/
baselines-310a1d81/): 15 SAME, 18 DIFFER - 15 of them by 1 to 8
levels in 4 to 93 pixels, EVERY ONE ON A MARKING OF THE LUNAR STACK OR AN LC-1 SIGN (atlas rectangles and cut-out
lettering that sample the decal atlas's coarse mips: 4444148d grew the atlas in its free corner, the lunar models
hash the same, the atlas's coarse levels do not): pad-noon 93 px (crop-pad-noon-a.png: the tower's placard, -b: the
LC-1 sign), pad-sunset 73, ascent-cloud-deck 6, ascent-10km 15 (crop-ascent-10km.png: the stage's stencils),
ascent-40km 17, leo-day 5, leo-terminator 13, lunar-orbit-low-sun 4, reentry-peak-heating 22, parachute-descent 4,
splashdown 5 (crop-splashdown.png: the capsule's flag), sweep-separation-debris 9; and leo-night (921,386 px),
leo-nadir-night (401,176), sweep-rails-warp (3,076): the night views the render core's 680e51c6 says it moves
(unflown there), not this package's. For the lead to re-record or to send back. ITEM 5 NOT COMMITTED: (b) the
Atoll's aft port CANNOT stand on its hull under its fairing (with its base on the skin its rim reaches 3.47 m from
the axis, the fairing's inner wall is at 3.24 m: the lead's choice, three ways out below); (a) the Kestrel LF's own
tower is built and saved in out/scratch/fleet-pads/b2/kestrel-les-lf/ but needs the corpus's two Kestrel LF blobs
re-recorded and their guard pins moved (tests/unit/sim-vessel/codec.test.ts goes red: not my paths) - not left in
the tree. Item 2: NOT CURABLE IN THIS PACKAGE'S PATHS - the site's textures are created and written by the render
core's store (requests fleet-pads-1, -2). Item 1: a pad out of sight costs nothing (ba4009e5, 31961b67); pads in
sight cost their items: the line stated and held in the spec is x3 + 0.05 ms of the first pad alone (7f3707db;
measured x2.63 / x2.69 worst, class gpu under load). Item 3: the dashes cured and the marks read on the pad frosted
and in space (b3447d4c); FROM THE MENU'S TURNTABLE THEY DO NOT READ (a miss: faced away and pale under the frost).
Item 6: cured in the loader's list (35037d73).

| Item | State | Commit |
|---|---|---|
| 1 Site's update a frame | a whole pad that neither it, its shadow nor its lamps can reach into the view is skipped (`ViewCull`, src/render/vehicle/viewCull.ts; `SiteStats.culled`); the perf spec measures each site against its first pad alone | ba4009e5 |
| 1 (cont.) | the item path makes no object; a structure drawn at its caster's LOD is one item | 31961b67 |
| 2 Textures under the budget | not in this package's paths: requests fleet-pads-1 (the render core's store: a byte budget, creation ahead, writes counted by texture) and fleet-pads-2 (the legs' recorder names a write by its texture) | (requests) |
| 3 Azimuth marks | `markingsSag`; the wordmark 9 m, the roundel 1.2 m | b3447d4c |
| 5 fleet-data-9 | NOT COMMITTED: (b) blocked by the fairing; (a) blocked by the codec corpus | - |
| 6 Untracked site files | the loader's list leaves them out; the build bundled them before | 35037d73 |

### Item 2: the site's textures (not curable here)

The site does not create or write a texture: it says WHEN a model's maps are wanted (`ModelHandle.requestTextures`,
once a pad is in the scene; the pads are taken nearest first). The render core's store (src/render/core/mesh/
textureLoads.ts, textures.ts) fetches, decodes, CREATES the texture at its first band (`job.texture ??=
this.io.create(...)`: 2048 x 2048 with twelve levels) and writes bands of 64 rows under a budget of the PAGE'S time
(2 ms): a band's `copyExternalImageToTexture` costs the page almost nothing, so one frame hands the GPU process a
whole 2048-square map (16 MiB: builder 1's 43 writes, 5.4 megapixels, in the 433 ms interval) and makes its mip
chain in the frame of its last band. Nothing the site can call changes that: `setTextureUploadBudget` is the page's
one time budget for every feature. Request fleet-pads-1 (to the core): the store's writes under a budget of BYTES a
frame, ideally ONE budget shared with a feature's geometry (the site's 1 MiB of 21b0aa77), a texture created when its
decode ends or in a frame of its own, and its pieces counted by texture. Request fleet-pads-2 (to the app's legs
spec): `recordGpuMade` keeps a write's destination label (`mesh.tex.<url>`: the site's are
`mesh.tex./assets/vehicle/<file>`), so every write of the site's is named in the read-out. The dev-server legs with
LEGS_TRACE=1 were NOT flown by me: with the texture side unchanged there is no "after" of the site's share to show
beyond the geometry of 21b0aa77 and the cull of ba4009e5.

### Item 3: the Azimuth first stage's marks

Cause (measured on the geometry, not guessed from the picture): a marking is cut-out lettering on a patch 4 mm over
the skin, lathed in columns 0.25 / 0.5 / 1.5 m long by LOD. A column is a chord of its arc and dips c^2 / (8 r)
under it: 6.5 mm on the Azimuth's 1.1 m radius at LOD 0, more at LOD 1 - the skin covered the ink between the
columns' edges (the dashes, at every column). The frost was not the cause: the ink already takes an even veil of at
most a third. On the Solstice's 3.3 m the dip is 2.4 mm at LOD 0 (it read) and 9.5 mm at LOD 1, the turntable's.
Cure (b3447d4c): `stage.tank` param `markingsSag` (m) - the most a column may dip, at every LOD; absent, the columns
as before (the lunar stack's 56 models hash as before, out/scratch/fleet-pads/b2/lunar-hash-markings.txt against
builder 1's record); 0.002 on azimuth-s1, azimuth-s2, solstice-s1. The Azimuth S1's wordmark 7.5 -> 9 m long (its
letters 0.96 -> 1.15 m round the stage), its roundel 0.55 -> 1.2 m (a quarter of the diameter was the other
families' proportion; on a 2.2 m stage it is a speck) at 13.4 m, under the flag. tests/unit/vehicle/markings.test.ts.
No gated view shows a Solstice or an Azimuth (every checkpoint flies the lunar stack). PICTURES (vehicle lab,
1920 x 1080, pages of 2ae6d958 which holds b3447d4c; fleet.spec.ts with out/scratch/fleet-pads/b2/azimuth-marks.json),
out/screens/fleet-pads/b2-markings/, looked at: azimuth-s1-wordmark-pad-frosted (AZIMUTH whole, every letter,
paled evenly by the frost's veil on the grey frosted carbon: no dash - builder 1's same view broke it into dashes),
azimuth-s1-roundel-pad-frosted (the compass star in its two rings, 1.2 m: reads), azimuth-s1-wordmark-space-unfrosted
(crisp yellow on the carbon), azimuth-s1-roundel-space-unfrosted, azimuth-whole-pad-frosted,
azimuth-whole-space-unfrosted, solstice-whole-pad-frosted. FROM THE TURNTABLE THE AZIMUTH'S MARKS DO NOT READ (a
miss of the item): out/screens/fleet-pads/b2-turntable/azimuth-pathfinder/menu-turntable.png (the game's menu,
1280 x 720, pages of 1a7de7cd which holds b3447d4c; FLEET_TURNTABLE_ONLY=azimuth-pathfinder,solstice-kestrel) shows
the first stage from between the wordmark's two azimuths (0 and 180 degrees; the roundels at 90 and 270), and under
the prelaunch frost's veil the letters, about 12 px there, are pale on the pale frosted carbon; the yellow bands
read. The Solstice's (solstice-kestrel/menu-turntable.png): its roundel reads, its wordmark pale and nearly edge-on.
NEXT for it: the wordmarks at four azimuths (0, 90, 180, 270: each spans 60 degrees and the roundels stand above
them, 12.8 to 14.0 m against 3.1 to 12.1 m), or at the azimuth the menu's camera opens on; and a thinner veil over
the ink than the skin's (the ink's frost is capped at a third: on carbon that is what greys the yellow).

### Item 5: request fleet-data-9 (NOT COMMITTED; the lead's decisions)

(b) THE ATOLL'S AFT PORT CANNOT STAND ON ITS HULL UNDER ITS FAIRING. Built and measured: a saddle part
(`dock-saddle-h`, 180 kg, generator `dock.saddle`: a plate on a skirt that flares onto the 2.2 m barrel and meets it
all round; files and the generator's source in out/scratch/fleet-pads/b2/saddle/) with the port's base on it at
2.25 m from the axis. parts.test.ts's fairing clearance then fails: "sc-aft-port reaches through sc-fairing: r 3.468
at y 1.788 under 3.240" - the H port's 2.9 m rim stands beyond the 6.6 m ogive fairing's inner wall. Even with its
base on the skin itself (2.2 m) the rim's corner is at sqrt(3.0^2 + 1.45^2) = 3.33 m. The port sits 0.2 m inside the
hull because that is the only place it fits under the fairing. Ways out, each a definition and the lead's: (1) the
aft port at the aft END of the core, on the axis (the launch adapter's joint then goes through it or beside it);
(2) a type C port (1.55 m) on the side, on a saddle of its own (its rim's corner at about 2.86 m); (3) a wider
fairing. The case tests/unit/vehicle/seats.test.ts pins the fault by name ('solstice-atoll: sc-aft-port 2.000 m
inside 2.2') beside every other part stood on a station barrel's side (on the skin).
(a) THE KESTREL LF'S TOWER, BUILT, NOT COMMITTED. `kestrel-les-lf` (out/scratch/fleet-pads/b2/kestrel-les-lf/:
the part, its visual file, edits.patch for les.tower's opt-in `plateRecess` and the assembly's one line and the
parts test's un-pin): kestrel-les's definition with `bounds.yMin` -3.15 -> -3.65 (its cover reaches half a metre
further down: the generator seats the skirt from yMin, so the cover fits the capsule and its window ports line up),
the skirt's four contact points with it, `aero.length` 10.65 -> 11.15, thermal area 60 -> 63, dry mass 2,439.85 ->
2,469.85 kg (+30: the collar over the port, 3.3 m^2 of the cover at 8.2 kg/m^2 from its areal heat capacity),
comOffset y 2.9 -> 2.79, the fairing module shields dock-port-c too; its model: the cover's inner radius 0.885 m over
the port (apexCoverRadius 0.78) and a recess 0.36 m wide, 0.30 m high in the top plate over the port's petals (they
stand 0.26 m over the face within 0.30 m of the axis, measured: out/scratch/fleet-pads/b2/portTop.ts). The
lunar stack's kestrel-les does not change by a byte (`plateRecess` absent: the profile as before). With it the
Kestrel LF: lift-off 600,950.0 -> 600,980.0 kg, dry 58,096.9 -> 58,126.9 kg, delta-v 12,887.5 -> 12,887.0 m/s (in
orbit 3,381.0 -> 3,380.5), stage 0 TWR at sea level 1.3216 -> 1.3215 (out/scratch/fleet-pads/b2/numbers-*.txt); the
definitions' hash 09f31960ed3fff74 -> 1a394abcd0ac5988 (with both new parts). parts.test.ts green with it (the pin
dropped). WHAT STOPPED IT: tests/unit/sim-vessel/codec.test.ts - the corpus's v4 blob
fleet-pad-solstice-kestrel.v4.bin (and fleet-orbit-kestrel-lf.v4.bin) were recorded under the current Kestrel LF
(report.vehicleChanged, state hash dd7b6c9e8198d7e6 -> 4e84e0f4453c2890): they are re-recorded by
tests/unit/sim-vessel/corpus/record.ts and pinned in tools/dev/guard-pins.test.ts, neither this package's (fleet-data
re-recorded its own nine in c33d1423). With that done: apply the saved files, the golden flight on the commit's
export, the staging pictures before (builder 1's, out/screens/fleet-pads/staging/solstice-kestrel/staging-02.png)
and after.

### Item 6: the 24 untracked first-form files

The loader never saw them (it reads a dotted file of sites/ only through a `$ref`). THE BUILD DID: tools/server/
dataPlugin.ts `defsBundleOf` bundled every JSON file under data/defs, and the dev server's /defs/index.json listed
them (a build or a dev server on this working tree; the browser harness and the stack build a commit's export,
which does not hold them). Cure (35037d73, in the loader's list as the lead said): src/core/defs/fsSource.ts
`listDefFilesSync` / `listJsonFiles` leave out a dotted file of sites/ that no `$ref` chain from a site file reaches
(`withoutUnreachedSiteFiles`); the build's bundle, the index and the frozen copy take that list. This tree: 270 listed
of 294 on disk, the 24 left out exactly. tests/unit/vehicle/siteFiles.test.ts: the rule on a synthetic tree; the
library from every file on disk equals the list's (value and hash); the bundle holds the list and none of the 24.
The files are where they were.

### Item 1: what a frame of the site costs

THE CULL (ba4009e5). Once a frame, before anything of a pad is posed: the pad's bounds (every structure in any
state, about its centre; at night every place its lamps light) against the camera's frustum as the mesh batches
cull with it (the four side planes of the unjittered projection, lens shift included, and the eye plane), the
sphere SWEPT along the pad's shadow to the slant its top can throw onto ground 500 m under the pad's plane
(unbounded under a 3 degree sun and at night), widened by 100 m for another feature's shadow-casting spot (a
lander's lamps reach 40 m). A pad that fails it poses nothing, picks no LOD, walks no structure; seen again it
stands as a pad seen for the first time (arms at their targets, LODs picked afresh). The pad's count of LODs on
their way replaced a walk over its structures every frame (`wanted`). tests/unit/vehicle/viewCull.test.ts: 20,000
random spheres and sweeps under three cameras (one with a lens shift): nothing culled has a point of its capsule
in the frustum. The lab: `launchsite=<site>` (the stack on that site's first pad), `sitepads=<pad,...>` (the
feature has those pads only: `SiteFeatureOptions.pads`).

MEASURED (vehicle.perf.spec.ts, class gpu, pages of e41e749c which holds ba4009e5; other agents' cpu jobs and a
stack running): the site's update p50, every pad against the first pad alone in the same view:

| View | Every pad | Drawn / culled, items | First pad alone (items) | Ratio |
|---|---|---|---|---|
| Ka Lae fill | 0.230 ms | 3 / 6, 199 | 0.155 ms (95) | x1.48 |
| Ka Lae tower | 0.470 ms | 5 / 4, 412 | 0.175 ms (95) | x2.69 |
| Madrakah fill | 0.310 ms | 3 / 13, 318 | 0.150 ms (106) | x2.07 |
| Madrakah tower | 0.165 ms | 1 / 15, 106 | 0.150 ms (106) | x1.10 |

(Builder 1's figure before the cull: 0.40 to 0.83 ms with nine pads.) Every GPU line held in every view (site
G-buffer + shadow 0.062 to 0.384 ms against 0.5; vehicle lines as before). The line I wrote (x1.5 + 0.03 ms) failed
in Ka Lae tower and Madrakah fill: there the neighbours ARE in sight (the tower view looks west-north-west and up,
at LC-3, LC-6, LC-9 and LC-2 on the horizon; the Madrakah fill view along the row), a few pixels to a hundred each,
about 0.9 us an item. Nothing of them may be left out without moving pixels (pad-noon and pad-sunset show the
neighbours). 31961b67: the item path makes no object (kept objects, the library's exact arithmetic: the same
bits), and an ordinary structure whose drawn LOD is the LOD that casts is one item of the drawn batch, which now
draws its casters into the shadow maps, instead of two. Measured again (pages of 6993c500, which holds it; class gpu,
three cpu jobs and a stack running): Ka Lae fill 0.265 against 0.190 alone (x1.39), Ka Lae tower 0.460 against
0.175 (x2.63), Madrakah fill 0.205 against 0.100 (x2.05), Madrakah tower 0.090 against 0.210 - the load's noise is
of the order of a tenth of a millisecond (the same 412 items measured 0.245 to 0.500 ms in four views of one run),
the change's gain under it. THE LINE (7f3707db, held in the spec after the GPU lines): the site's update p50 with
every pad under x3 + 0.05 ms of the first pad alone - both runs' figures are under it; the spec was not run again
with the new value. Every GPU line and the vehicle's update line held in both runs (site G-buffer + shadow at most
0.391 ms, vehicle shadows 0.263, vehicle update p50 at most 0.190 ms). A pad out of sight costs nothing a frame;
a pad in sight costs its items, about a microsecond each. To go further without moving a pixel: a far pad's
coarsest LODs merged into one model per shadow class (a pad seen from kilometres away is then a handful of items),
not begun.

## Builder 1

STATE (builder 1, true when it stopped): started 2026-12-07. PADS WITH HARDWARE: ALL 25 - Ka Lae LC-1 (by hand, untouched) and the 24
others (f60c17d6, the light pads' water tower out in ff48ccd6), each with its ground survey; ACCEPTED by the lead
(2026-12-08). Request vehicle-pad-16 (the site's 512 ms frame): the cure committed (21b0aa77), its proof on the
legs under way. IMAGE GATE (compare only, pages of 23fb6fb8, which holds every pad commit and 21b0aa77, against
2b996dcf's references): 31 OF 33 SAME (the 28 exact to the pixel, the five within their tolerances); pad-noon
differs in 1,666 pixels (up to 109 levels) and pad-sunset in 2,012 (up to 120): IN BOTH ONLY THE NEIGHBOUR PADS ON
THE HORIZON (a heavy pad's 150 m tower, its 195 m masts and wires behind LC-1's south-west mast, and a smaller pad
further left); nothing of LC-1 moves. Side-by-side crops: out/screens/fleet-pads/baselines/crop-pad-noon.png and
crop-pad-sunset.png (reference, actual, the differing pixels); actuals beside them. For the lead to re-record. Request fleet-data-9 (item 3)
NOT cured: both placements are in the assemblies, not in the vehicles' files (the request's fleet-pads section).
Item 4 (the families' markings): COMMITTED in 4444148d (livery, the four parts' files, the baked atlas and its
ORM, cut and coarse copies, the bake's `motif`). Pictures (vehicle lab on the pad, pages of bbe0b4cf), looked at:
out/screens/fleet-pads/markings/ - solstice-whole, solstice-s1-wordmark (SOLSTICE reads, pale under the S1's
prelaunch frost veil), solstice-s1-roundel (reads), kestrel-sm-fairing (the roundel on a white rectangle: fairing
markings are atlas rectangles), azimuth-whole, azimuth-s1-wordmark (DOES NOT READ: on the frosted stage the letters
break into dashes), azimuth-s1-roundel (a speck at 0.55 m: too small), azimuth-fairing (roundel and wordmark read).
NEXT for the markings: the Azimuth S1's wordmark and roundel larger and seen unfrosted (in flight) before they are
judged; the lead's pictures "one of each family on its pad, one close of the wordmark" are these.
vehicle-pad-16's 433 ms interval on the dev server, by name: the 2048-square `tile_orm.png` texture made in it is
the SITE'S (material `refractory`: the trench floor, the deflector, the mount's ring); the 277 height answers and
the terrain's leaves texture are the terrain's; of the 43 texture writes the page does not say whose. The site's
script in that frame: 9.0 ms. The image gate on 4444148d NOT flown (the atlas grew in its free corner - two roundels at the end of the last shelf,
the two wordmarks on a new one - and no existing rect moved; the lunar stack's models hash the same as fleet-models'
last check; a coarse mip near the new entries could still differ by a level: the gate says).

LEFT IN THE WORKING TREE, NOT MINE TO KEEP: 24 untracked files data/defs/sites/<site>.lc-<n>.structures.json, the
layout tool's first output form (a file a pad), replaced by structures written inline into the site files (a `$ref`
each made the loader's reads run concurrently, and src/core/defs/bundle.test.ts compares their order). Deleting
them was refused by the permission system (the lead has put it to the user). What sees them: nothing reads them
(no `$ref` points at one: the loader reads a dotted file of sites/ only through a `$ref`; no code names one); no
word of the stub scan is in them; the browser runs and the stack's client build serve a commit's export, which does
not hold them; on the working tree `fsDefSource().list()` lists them, and the bundle test, which lists the same
tree on both of its sides, passes with them. Their one effect is `git status` noise.

REQUEST vehicle-pad-16 (the lead's priority of 2026-12-08, ahead of the markings): `site.prepare` 511.9 ms in one
frame at the cold start (trace of the production page of f60c17d6). Cause on this side: a pad's structures were
written whole the frame they were all in - Ka Lae LC-1's 288 meshes, 47.1 MB, and with f60c17d6 every Ka Lae pad
within the draw distance (243 MB for the nine). Cure, 21b0aa77: a budget of 1 MiB written a frame (a single larger
mesh alone in a frame: the largest is a tower's gratings at LOD 0, 5.2 MB), nearest pad first; a structure comes
in with only the coarsest LOD of each model (LC-1 is drawn whole from 1.6 MB), and a finer LOD is written when a
frame first picks it (the nearest coarser one drawn meanwhile); a LOD never picked is never written, so a far pad
stays at its coarsest. The LOD selector's measure is LOD 0's bounds as the mesh system states them (computed from
the arrays the same way), so where the LOD is picked does not move. `SiteStats.uploadBytes`.

## Step 2: every pad's hardware

`tools/vehicle/pad-layout.ts` writes every pad's structures from parameters, inline in its site file's entry (a pad
whose structures are a `$ref` to a file of their own is drawn by hand and left as it is: Ka Lae LC-1, the heavy
class's reference). `--check` writes nothing and exits 1 when a pad would change. Per class (a table in the tool):

| | heavy (Ka Lae LC-2, Madrakah LC-1..4) | medium (Ka Lae LC-3, LC-9, Madrakah LC-5..10) | light (Ka Lae LC-4..8, Madrakah LC-11..16) |
|---|---|---|---|
| Mount (deck at the pad's mountHeight) | LC-1's: 22 m deck, opening 4.78 m, clamp seats on 5.6 m, tail mast | 16 m deck, opening 3.49 m, seats on 4.31 m (the Solstice's clamps), tail mast to the 3.3 m S1 | 8.4 m deck, opening 0.95 m, seats 0.3 of the heavy's on 1.34 m (the Azimuth's), no tail mast |
| Trench under it | LC-1's: 12 m wide, 156 m long, walls 6.2 m | 9 m, 112 m, walls 4.4 m, deflector 3.8 m | 3.2 m, 52 m, walls 1.9 m, deflector 1.6 m |
| Tower (east or west) | 150 m, 8 arms (39.5 to 139.1 m) and the crew arm at 120.2 m | 66 m, arms at 23.3 and 42.3 m, crew arm at 56.8 m (the Kestrel's hatch) | 36 m, 7 m square, arms at 20.9 and 27.4 m, no crew arm |
| Lightning masts, wires | 3 at 100 m, 195 m high (the Albatross stands 171 m) | 3 at 68 m, 95 m | 2 at 34 m, 65 m, one wire over the pad |
| Floodlights | 6 at 80 m, 34 m poles, 3.0e7 cd | 6 at 56 m, 26 m, 1.5e7 cd | 4 at 36 m, 18 m, 6.1e6 cd |
| Service side | LOX/methane and LH2 farms, water tower, crawlerway, terminal, pump house | the same at 0.66 of the plan, farms at 0.7 scale | one farm at 0.45 scale, terminal; no water tower (its column does not scale down: a squat bulb, ff48ccd6), no crawlerway |
| Earthworks | stone field, perimeter road, access road, farm spurs, berms, scorch fans, lamp posts, fence with gates, tracking cameras, parked vehicles - on every pad, to its class's plan |

From the vehicles' definitions: the clamp circle (every vehicle of a class must stand on one), the opening, the
service mast's reach (the body radius), the arms (each vehicle's `padInterface.umbilicals` at its height on the
mount, merged within 6 m, kept 5 m apart, each meeting at least one vehicle of the class by armFit; the lunar stack
states none and takes LC-1's), the crew arm (`padInterface.crewArm`), the tower's height (the highest arm + 8 m),
the masts' (the tallest vehicle or the tower's crane, + 20 m), the floodlights' aim (0.66 and 0.26 of the tallest).
From the pad's id (FNV hash): the tower east or west (the whole complex turned half round), the service side north
or south, the masts' triangle turned up to 15 degrees, the floodlight ring 5 to 15 degrees, the farms, water tower,
terminal and cameras moved a few metres, the parked vehicles' paint.

SURVEYS: `tools/vehicle/site-ground.ts survey` measures every pad that has structures and no survey, each in its
own east / north frame (the section's `pads[<id>].survey`; Madrakah's first pad is `survey`), and keeps every
survey that exists (Ka Lae LC-1's lines are byte-identical: the section file only grew a `pads` block before them).
`verify`: 25 pads, worst excess over the bounds 0.000 m on every one (LC-1: 219,240 samples). What the surveys
record: the baked tiles as they are (nothing fetched or baked), terrain -6.3 .. +3.6 m about the pad planes (Ka
Lae LC-7 the roughest); Ka Lae's section 355 KB, Madrakah's 675 KB. tests/unit/site-bake/pads.test.ts's recorded
tile stamp was not touched.

The pads' structures do not enter the simulation (no reader in src/sim or src/session; the chase camera, the
terrain's ground plan, the pad smoke and the menu's "bare pad" read them: presentation).

PICTURES (tests/browser/vehicle/fleet-pads.spec.ts, `FLEET_PADS=1`, gpu-shared; pages of 9f5a5ddc, which holds
f60c17d6), every one looked at, out/screens/fleet-pads/: `heavy-kalae-lc2-albatross-day-{0,1}`,
`medium-kalae-lc3-kestrel-day-{0,1}`, `light-kalae-lc4-pathfinder-day-{0,1}`, `light-madrakah-lc11-pathfinder-night-
{0,1}` (the tower's work lights, the floodlit apron; the black Azimuth reads dark), `medium-kalae-lc3-kestrel-liftoff-
plus3s-{0,1}` (the flame down the mount's opening, the cloud out of the trench's two exits), `madrakah-row-2km` (too
far and too high in its first form: re-shot with a long lens after ff48ccd6). Seen and cured: the light pads' water
tower (ff48ccd6).

Tests: tests/unit/vehicle/site.test.ts covers every pad of every site now (meshes, ground on the survey, arms
retracting clear of their class's stacks, a triangle budget per complex); textures.test.ts holds "a pad is drawn
whole or not at all" on a library of one pad (with its neighbours in range several pads come in at their own times).

## Step 1: what was written and never run

### fleet-staging.spec.ts (gpu-shared, pages of bf261018)

`FLEET_STAGING=<the seven new vehicles>`: 1 passed (44 s); every stage of every vehicle, no page error, no
vessel not shown, none waiting. 41 pictures, out/screens/fleet-pads/staging/<vehicle>/staging-<k>.png, every one
looked at (contact sheets and full-resolution crops of every separation). Nothing drawn wrong after a separation,
no gap, no part inside another, except the two faults of request fleet-data-9 (the Kestrel LF's boost cover over
the capsule, staging-02; the Atoll's aft port, staging-03 and -04), which are item 3.

### vehicle.perf.spec.ts (gpu, pages of bf261018; three cpu jobs and a stack running throughout)

The spec now also measures the Albatross and the Egret (views scaled to the stack: `fill` frames it with the
60 degree lens, `tower` 20 m off its axis at three fifths of its height). p99 of the median window:

| View | Vehicle G-buffer < 0.8 | Vehicle shadows < 0.4 | Site G-buffer + shadow < 0.5 | Update p50 < 0.3 (CPU) | Triangles | Items |
|---|---|---|---|---|---|---|
| lunar fill | 0.017 | 0.207 | 0.097 | **0.340** | 286,398 | 125 |
| lunar tower | 0.070 | 0.253 | 0.077 | **0.410** | 332,192 | 125 |
| Albatross fill | 0.021 | 0.003 | 0.306 | 0.280 | 298,540 | 97 |
| Albatross tower | 0.072 | 0.266 | 0.072 | 0.260 | 285,814 | 97 |
| Egret fill | 0.018 | 0.209 | 0.329 | **0.335** | 242,902 | 116 |
| Egret tower | 0.054 | 0.015 | 0.304 | 0.150 | 181,468 | 116 |

Every GPU line holds for the largest vehicles: the Albatross's 1.39 M LOD-0 triangles are never drawn whole (a
stage's LOD 0 only where it is 700 px across), 0.30 M at the most. The CPU line fails for the LUNAR stack, whose
models and items have not changed (fleet-models: byte-identical), and for the Egret, under three cpu jobs and a
stack; the Albatross (fewer items) passes. The line is per item, not per triangle (the vehicle-pad hand-off:
three `MeshBatch.add` per item); it is the one the vehicle-pad hand-off already saw fail under load. Not loosened;
to be re-measured on a quieter machine (PACKAGE_RULES 16).

Re-run on the dressed pads (pages of 9f5a5ddc with f60c17d6: every Ka Lae pad drawn in the lab; a quieter
machine): EVERY LINE HOLDS. Vehicle G-buffer 0.017 to 0.081, shadows 0.003 to 0.261, site G-buffer + shadow 0.079
to 0.310, vehicle update 0.130 to 0.200 ms p50 (the lunar stack 0.140 / 0.200: the first run's miss was the load).
The SITE's own update (no line of its own) rose to 0.40 to 0.83 ms p50 with nine pads in range (LC-1 alone: 0.1 in
the vehicle-pad hand-off): f1585d11 leaves out of the frame every structure under a pixel across; not re-measured
after it.

### The arms meet the vessel on the pad

A pad serves every vehicle of its class, and its tower carries the arms of all of them (fleet-data: the
`padInterface` of each vehicle names its umbilicals). `SiteState.fit` (src/render/vehicle/site/armFit.ts): the
site feature describes the vessel standing upright on the pad, and an arm swings in only where its plate meets
the skin (the vessel's envelope at the arm's height between the reach less 0.9 m and the reach plus 0.15 m); the
crew arm only to a command module's hatch within 1.5 m of its door. On LC-1 the lunar stack keeps every arm
(tests/unit/vehicle/armFit.test.ts); the Albatross on LC-1 no longer has the crew arm's white room and the M-3
arm inside its 9 m cruiser (the perf spec's Albatross tower view, pages of bf261018, shows them there).

### Generators for the smaller classes (LC-1 byte-identical)

`pad.launchMount`: the deck's fittings and the water system scale with the deck (`half / 11`, exactly 1 on LC-1),
`seatSize` (the clamp seats), `serviceMast` 0 (none). `pad.flameTrench`: `fullLength` (the full-height walls and
the deluge headers), fittings to the trench's scale (`halfWidth / 6`). `pad.tankFarm`: `scale`. `pad.umbilicalTower`:
`crewArmHeight` 0 = no crew arm. Every model of every LOD and the lights of LC-1's 34 structures hash the same
before and after (out/scratch/fleet-pads/hashsite.ts).
