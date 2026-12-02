Status: open
From: ocean (visual round of 2026-12-02, item 1: request lead-9, the far sea's second state)
Owner path: src/render/terrain/quadtree.ts, src/render/terrain/feature.ts (terrain-render: the camera selection and the caster selection)
Blocking: no for the sea (the ocean no longer reads the seabed under deep water, see below); yes for "a picture is a function of the scene" wherever the ground itself is what differs

## Problem
With every feature idle and nothing streaming, the terrain's camera selection is NOT a function of the camera: it
depends on which tiles happen to be resident, and that differs from load to load. In about one load in eight one
node more is split into its four children (three more selected nodes), in whole or in part visible; the picture
then differs wherever that ground is seen. This is the cause of the second state of request lead-9: the seabed
under the near sea (which the terrain draws inside the ocean's `fadeStart`, where it discards its sea-level sheet)
was in another level of detail, and the ocean took the water's tint from the seabed fragment under each pixel.

## Evidence
`tests/browser/ocean/states.spec.ts` with `OCEAN_STATES_DIAG=1` (2026-12-02, HEAD 2936f2d1; the checkpoint
`shoreline`, 13 fresh loads, each captured as the gate captures it; `out/screens/ocean/states-shoreline.json`
holds every load's hashes and the terrain's `debug.stats()`):

| loads | picture | `bodies.earth.selected` | `visible` | `waterTiles` | `stream.ready` | `nodes` | `cancelledTotal` |
|---|---|---|---|---|---|---|---|
| 1 to 11 | state 1 | 276 | 97 | 83 | 865 to 882 | 978 to 1006 | 0 to 20 |
| 12 | state 2: 1,586 px by up to 3 levels, x 489-1279, y 167-214 | 279 | 106 | 92 | 904 | 1030 | 38 |
| 13 | state 3: 826 px by up to 3, x 585-819, y 180-195 | 279 | 98 | 84 | 895 | 1030 | 27 |

- The inputs that differ exactly where the picture does, by hash over every texel (`OceanDebug.fingerprint`):
  `scene.depthOpaque`, `gbuffer.albedo`, `gbuffer.normal`, `gbuffer.material` (rows 182 to 201 of 720 in state 2,
  182 to 194 in state 3: the seabed 10 to 14 km out, south-east of Ka Lae) and `scene.colorCopy` after them. The
  frame (camera, time, exposure), the ocean's own state and textures, the sky tables, the probe and the cloud maps
  are the same on all thirteen loads.
- With the ocean's near field off (the terrain keeps its sheet, which is flat whatever its level) the three states
  are one picture to the bit: 0 px.
- `exactInfo()`: one lead-in round, nobody busy before or after the frames, in every load. `K` 1.25, `lodScale` 1,
  `fading` 0 in every load.
- `shadow.cascades` differs from load to load as well, without a difference in the picture so far: `casters` is
  218 on the first load of the run and 227 on the others (`ocean-climb-2m`: 197, twice 191). `selectCasters`
  walks "never to a tile that is not resident": the shadow maps are residency's too.

What it looks like from the code (`TileTree.visit`, not verified by a test of the tree): a child is visited when
`distance(child) < childRange` and it is not culled, with the child's OWN bounds (`hMin`, `hMax`, `cull`,
`cullTop`); a child that is not resident is judged with bounds it has inherited. Where the inherited bounds put
it beyond its range (or below the horizon) and its true ones do not, the settled selection never asks for it, and
it is drawn only on the loads where an eager descent or a prefetch of an earlier frame happened to bring it in
(more tiles ready, more requests cancelled, on exactly those loads).

## Requested change
The selection at idle is a function of the camera (and the quality level) alone:
- either a tile's bounds as known before it is resident contain its true bounds (the parent's record carries the
  extremes of its children's data, from the bake), so the settled selection asks for every tile that would be
  drawn once resident;
- or the decision to descend to a child is taken with bounds that do not change when the child arrives.
And the same for `selectCasters` (the level a cascade is rendered at must not depend on what else is resident), or
the cascades report busy while a caster of the wanted level is missing.

## Acceptance
`OCEAN_STATES_CHECKPOINTS=shoreline,pad-noon,sweep-app-pad OCEAN_STATES_LOADS=20 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/ocean/states.spec.ts --project=functional`
prints the same `selected`, `visible`, `waterTiles` and the same hash of `gbuffer.material`, `scene.depthOpaque` and
`shadow.cascades` on every load (the spec prints the inputs that differ from the first load, per load).

## What the ocean did meanwhile (its hand-off, section 17.1)
Water deeper than 150 m takes nothing from the fragment under it: the imagery's tint and the bed's albedo fade out
between 60 and 150 m of depth in `brdf_water` (both passes), so the deep sea is the same picture whatever the
seabed's level, a missing seabed tile included. Shallower water still shows the bed the terrain draws.

## Resolution
(open)
