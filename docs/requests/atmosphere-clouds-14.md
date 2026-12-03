Status: open
From: cold-start (builder 1)
Owner path: src/render/atmosphere/clouds.ts (`loadCoverage`, the coverage entry's states), data/defs (the cloud layer's `coverageMap`), tools/bake (the cover itself)
Blocking: YES for T1 (the title's picture IS the lit cloud deck, and its map is 38.35 MB: more than the title's whole 25 MB)

## Problem

The cloud layer draws nothing of a body until its coverage map is in: one PNG of 8192 x 4096, 38.35 MB
(`earth/globals/cloudCoverage.png`), 13.6 s of a 50 Mbit/s link in run c6 with the link to itself. Until then the
title shows a bare planet, and the layer is not idle (Play waits). The user's word (docs/research/v2/
user-decisions.md, THE USER): "everything else should be procedural" - the map is to be replaced by a procedural
cover, which is the clouds' owner's to make.

What cold-start did in the loader: a manifest that does not answer is now AN ERROR WORD, not "no clouds for this
body" (src/render/atmosphere/coverageSource.ts with tests/unit/atmosphere/coverageSource.test.ts; the production
page of 2026-12-03 served no `/tiles` and drew a bare planet without a word). The map itself is not awaited by the
feature's start (it never was): it blocks Play, not the first frame.

## Evidence

docs/handoff/app-integration-1.md 5a.1 (the cloud map 38.35 MB in 13.6 s; "WITHOUT IT THE PAGE HAS NO CLOUDS AND
SAYS NOTHING"); docs/handoff/cold-start.md sections 3 and 4.

## Requested change

1. THE PROCEDURAL COVER (the owner's round): no map at all; the megabytes go to zero and the title's deck is
   there with the first frame.
2. UNTIL THEN, COARSE FIRST: when the manifest's `globals` names `<coverageMap>Coarse` (request platform-delivery-4:
   a 2048 x 1024 reduction of the same map, about 2.4 MB, in the boot pack), `loadCoverage` loads that one first,
   makes the coverage texture and its wide map from it, and reports the entry `ready` (the layer draws; Play is
   offered); then loads the full map and replaces texture and wide map in place (`coverageNow`, `coverageWideNow`,
   the published `clouds.coverageMap`), with the feature not idle between the two so that a frame-exact capture
   waits for the full map. `resolveCoverageMap` (coverageSource.ts) is the place that names the two addresses.
3. The map through the page's pack reader instead of `/tiles/<set>/...` by address (request app-integration-26:
   `file(<tile set>, 'globals/cloudCoverage.png')`), so that the app's bridge can go.
