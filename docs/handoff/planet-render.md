# planet-render: hand-off

Round 1 (2026-12-08): the four giants (Jupiter, Saturn, Uranus, Neptune) drawn right from any distance, with
Saturn's rings (ARCHITECTURE 18.6 as amended on 2026-12-08). This file is a running state from the first
hour; the STATE section is always true.

## STATE

- **Built:** nothing yet (round started on beea31b0).
- **Proven:** nothing yet. The image gate was flown on HEAD beea31b0 BEFORE any change
  (`out/scratch/planet-render/gate-before-beea31b0.log`), to compare the after-run against.
- **Found so far (each goes to a request; details below):**
  1. The render core's lighting measures every pixel's (r, mu) against the SPHERE of `BodyDef.radius`
     (`frame.bodies[i].center.w`): on an oblate deck that puts Jupiter's equator 1,581 km above the
     shell's ground (outside its 300 km shell) and its poles 3,057 km below it, so the sun's transmittance
     and the sky light the core gives the deck are wrong in latitude bands. The shell itself (mine) can be
     marched on the ellipsoid; the core's lookups cannot be fixed from my paths.
  2. A Lambert deck (the frame's terrain material) cannot reach the data's geometric albedo for Jupiter
     with albedos at or under 1: its map's disc-weighted mean is 0.40 and p = 0.52 needs 0.78 (17 % of the
     map over 1). Real Jupiter backscatters (phase integral about 0.94 against a Lambert sphere's 1.5).
  3. The browser tests' page server serves `/defs/` from a frozen copy of the JSON files only: the giants'
     maps under `data/defs/render/<id>/` are not served there (nor shipped by the build).
- **Next:** data (shell parameters, zonal winds), the shell on the ellipsoid in the atmosphere feature, the
  giants feature (deck + rings), the lab, the pictures.
- **Pictures:** none yet.

## Running log

- 2026-12-08 beea31b0: read the brief, ARCHITECTURE 8.5 / 18 / 18.6 amended / 29.1, RENDER_API, the
  research (solar-system 3-5), the bake and atmosphere hand-offs, the sky's impostor code. Image gate flown on
  HEAD before any change (log above).
