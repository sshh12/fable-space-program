Status: open
From: cold-start (builder 2)
Owner path: src/bench/needs.json (the recorded lists of what the calibration's shots draw), tests/browser/bench/calibration.perf.spec.ts (`NEEDS_RECORD=1`)
Blocking: no (the calibration still starts and flies; its prefetch no longer covers everything the shots draw first)

## Problem

The vehicle's and the launch complex's textures are now drawn from REDUCED COPIES first
(`/assets/vehicle/coarse/<name>.png`, 70 files, 8.23 MB; cold-start 79ac4d7f) and the full maps replace them in
place. src/bench/needs.json lists the full maps (`/assets/vehicle/<name>.png`) and none of the copies, so:

- the prefetch behind the title does not bring the copies: a shot's first look asks for them itself (the pad
  dawn shot 3.3 MB for the launch complex and 5.2 MB for the stack), before the full maps it already holds are
  shown;
- the spec's coverage line ("% of what the shots drew in this run is in the needs the page was served",
  asserted at 0.9) loses the copies' 70 paths from its numerator.

The cockpit's two detail maps are asked for when a cabin is first drawn (cold-start's next commit): their paths
are unchanged, the moment is the first shot with a cabin instead of the page's start.

## Evidence

docs/handoff/cold-start.md section 9; `ls public/assets/vehicle/coarse`.

## Requested change

Record the needs again on the reference machine (`NEEDS_RECORD=1`, the spec's own command) on a commit at or
after cold-start's 79ac4d7f, so that the lists hold the reduced copies beside the maps.

## What the recording showed (cold-start builder 3, 2026-12-03 23:32Z; the request stays OPEN for its owner)

`NEEDS_RECORD=1 ... calibration.perf.spec.ts -g "the calibration on the reference GPU"`, class gpu, pages of
791e4a8d (out/scratch/cold-start/logs/b3-c1-needs.log): THE SPEC REFUSES THE LISTS BEFORE IT WRITES THEM. With
the reduced copies drawn beside the full maps the shots need 156.1 MB, and the spec's own line is "what a
player has to download before the pre-flight check can start is under 150 MB" (`expect(shotsMb)
.toBeLessThan(150)`, which stands before `writeNeeds`). src/bench/needs.json IS UNCHANGED. So recording again
is not the answer: it would break the line the list exists for, by 8 MB of copies that the full maps the list
already brings replace at once.

OFFERED INSTEAD (built, src/render/core/mesh, cold-start's): `coreOf(ctx).meshes.setCoarseFirst(false)` - a
host that has every full map on hand before anything is drawn asks its mesh store for the full maps alone; the
reduced copies are then not asked for at all. Called once by the calibration's page before its first shot
(labs/bench and src/bench are the owner's: ONE LINE THERE), the shots draw what the needs list holds today,
the list stays as recorded, the coverage line counts what it counted, and the 150 MB line holds. NOT FLOWN
with the call (the call is the owner's to make).

Also unchanged by all this: the cockpit's two detail maps are asked for when a cabin is first drawn, and its
geometry, like the vehicle's and the launch complex's, is now built in a worker when a craft or a pad is first
in the scene (cold-start 644eedca, 96b7325e): no path of the needs list moves, but a shot's first look waits
for that geometry (0.3 to 0.7 s in the vehicle lab) unless the page asks ahead (`vessels.askTextures()`,
`site.askTextures()`, `cockpit.askCabin(id)`), and the features are busy until it is in.
