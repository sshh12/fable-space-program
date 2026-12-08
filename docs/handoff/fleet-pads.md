# Hand-off: fleet-pads (the launch hardware of every pad; running state)

STATE (always true): started 2026-12-07. PADS WITH HARDWARE: ALL 25 - Ka Lae LC-1 (by hand, untouched) and the 24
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
