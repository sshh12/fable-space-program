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
