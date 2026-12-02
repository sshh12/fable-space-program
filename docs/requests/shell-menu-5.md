Status: resolved (core-support, 2026-12-02; commit 5cee44cd; the choice of the casting spots final in 3b6a3076)
From: shell-menu
Owner path: src/render/core (renderer.ts spot shadow passes, `meshes.drawSpotShadows`) or src/render/vehicle (what it submits to them)
Blocking: no for the package (its night test's only failure); yes for any page that ends in `expectNoErrors` with the lunar stack on a flood-lit pad at night

## Problem
With the lunar stack standing on Ka Lae LC-1 at night (the pad's floodlights on), WebGPU warns once per run:
`Calling [RenderPassEncoder "shadow.spot0"].Draw with an index count of 0 is unusual.` A draw with no
indices is submitted to the first spot-light shadow pass. The harness's `expectNoErrors` counts the warning, so
`tests/browser/menu/legibility.spec.ts` "at a night pad" fails after every one of its own assertions passed
(hand-over 11.38 EV, settled 11.40; every text >= 7.7:1).

## Evidence
Run 7 of shell-menu (HEAD 6d74667, 2026-11-24), `out/screens/shell-menu/flight-night-*-1280.png`; the page is
`/labs/shell/?governor=off&queue=free&padhour=1` (the display vessel is the first presentable vehicle, built with
`assembleVessel` + `vesselPartSnapshots`, standing on the mount: `ground.originHeight` from the stack's lowest
point, `clearance` = the pad's mount height). The warning did not appear while the vessel stood below the ground
(run 6), so a mesh of the stack inside the floodlight's frustum is the likely source.

## Requested change
Skip a draw whose index (or vertex) count is 0 in the spot shadow passes, or do not submit an empty mesh to
them. Nothing else should change.

## Resolution (core-support, 2026-12-02)
- **The cause.** Not the lights: the mesh system submitted `drawIndexed(0, ...)` to the shadow passes for a caster
  whose level of detail has NO triangles. A model's empty far LOD is legitimate ("nothing from this far": the
  capsule's window glass, `src/render/vehicle/parts/capsule.ts`; a pad's small panels, `site/pad.ts`
  `plate: false`). The G-buffer walks the LOD's material groups, and an empty LOD has none, so it never drew
  one; the shadow passes drew `lod.indexCount` whole. From the menu's night hold (340 m) the stack's glass is
  at that LOD inside both floodlight maps: one warning per map (`shadow.spot0`, `shadow.spot1`), once per run.
  The sun's cascades had the same path (label `shadow.layer<n>`) wherever such a caster was at least half a
  texel large in a cascade.
- **The fix** (`src/render/core/mesh/meshSystem.ts`, commit 5cee44cd): an empty level of detail is skipped in
  every shadow pass, and a material group without indices in every pass. No request to vehicle-pad: its
  models and its lights are registered as they should be.
- **The menu's own night spec** on 5cee44cd (`npx playwright test tests/browser/menu --grep night
  --project=functional`, through the gate, 2026-12-02 08:59 UTC): 6 passed (the five night galleries and
  `legibility.spec.ts` "at a night pad"), 2 skipped by the grep's own describe, NO warning. Again on the final
  tree (3b6a3076, 12:16 UTC): 6 passed, 4 skipped, no warning.
- **Also in this round, the core's side of "many floodlights"**: five spots of the pad ask for a shadow and two
  cast (the budget, `SPOT_SHADOW_MAX`): the two brightest at the camera, as before, and a lamp that casts keeps
  its map until another is 1.25 times as bright (RENDER_API section 7, `FrameContext.lights`;
  `shadows/spotShadows.ts`); nothing is logged for the three that light unshadowed. The pad's night picture is
  unchanged: the same lamps cast at the menu's hold (docs/handoff/core-support.md section 20). A cut of the
  budget that was in the tree from 017cf748 to 3b6a3076 (2026-12-02, about 09:30 to 11:27 UTC) chose other
  masts: a menu run that began in that window shows the far masts' shadows at the night pad.
