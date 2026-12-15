# planet-render: hand-off

## ROUND 2 (2026-12-08; the lead's decisions D1-D4 on round 1's findings)

- **STATE (always true):** committed: item 1 (D1, D2) 44d125d1, e33bb478, 4848b971 (the last two after the first
  and second pictures); item 2 (the rings filtered over each pixel's footprint) and D4 part 1 (BodyRenderDef.deck /
  .rings in the contracts, validated by the loader; the giants read them from the definitions) 30532a52; core-14
  e26d09b7; D4 part 3 (the maps at /defs/render/<id>/: frozen server read-through, the build ships them) 4cba3e63;
  core-15 3343f5cb with its tests ad98eb5d. IMAGE GATE on core-14 (pages of f4c167a4, which hold everything up to
  e33bb478): 30 of 33, the three coast views differing along the surf line only as in round 1 (pad-noon 8,972 px,
  box x 0..833 y 100..448; pad-sunset 6,189 px, x 0..742 y 185..470; shoreline 23,949 px, x 0..1279 y 121..626;
  out/screens/planet-render/r2/baselines/). IMAGE GATE on core-15 (pages of 54fcde69, which hold 3343f5cb and
  4848b971): 25 of 33 - the same three coast views (8,970 / 6,188 / 23,936 px, round 1's counts, the surf line)
  and five views with the HUD (sweep-hud-leo, sweep-map-translunar, sweep-separation-debris, sweep-lunar-orbit,
  sweep-rails-warp: 3.4 % of their pixels, boxes in the HUD's panels, x 10..193 y 10..266, sweep-hud-leo x
  10..811 y 10..691), which flight-ui's HUD commits 74f0c864 and 1cf8d271 landed between my commit and those pages
  (out/screens/planet-render/r2/baselines-core15/). THE ACCOUNT WAS CUT at about 21:52Z on 2026-12-08 with D4 part 2
  (the absorber rename) half-made in the tree: complete in all 20 files, type-checked, not yet committed. Resumed
  2026-12-14: committed whole as 7381211b (its paths type-check, its suites 218 of 218); its image gate not yet
  run. Pictures in out/screens/planet-render/r2/ (round 1's in out/screens/planet-render/ are the BEFORE); the
  sheets by out/scratch/planet-render/r2/sheets.py; ring crops by ringcrops.py there.
- **D1 as built:** the map balanced to `render.meanColor` (kept), then one factor k so that the planet's I/F at the
  disc's centre at full phase (the deck through the shell, plane-parallel at mu = mu0 = 1; the centre = the map's
  equatorial band |lat| <= 15 deg over all longitudes) has the luminance of the published disc-centre I/F in the
  deck data (`render.deck.photometry.discCentreIF`, 650 / 550 / 444 nm, with its source in `$photometry`); the
  deck's albedo under a soft ceiling (knee 0.7, ceiling 0.9: a texel compressed by its brightest channel, so that
  its hue is kept; never past the ceiling). src/render/giants/photometry.ts (`deckNormalisation`, `ceilingOf`).
- **D2 as built:** a haze in every giant's shell, through the atmosphere model's Mie term (scattering, grey
  absorption, scale height, asymmetry) and, on Jupiter and Saturn, its absorbing layer (the haze's blue
  absorption, placed where the stratospheric haze is; on Uranus and Neptune the layer holds the methane, so their
  haze is grey). Every number with its source in `$haze` of data/defs/render/<id>.atmosphere.json.

## ROUND 1

Round 1 (2026-12-08): the four giants (Jupiter, Saturn, Uranus, Neptune) drawn right from any distance, with
Saturn's rings (ARCHITECTURE 18.6 as amended on 2026-12-08). This file is a running state; the STATE section is
always true.

## STATE

- **Built and committed:** ba20e43b the shell on the ellipsoid (atmosphere feature); 5f76e91a the giants' render
  data, the giants feature (src/render/giants), unit tests; 1c6eeb91 the lab, the specs, the registration in
  labs/integration; 4203eba5 after the first pictures (the colour balance to render.meanColor, the rings'
  brightness, the lab's limb view); 8fae4709 the lab's limb framing. Requests core-14, core-15, core-16, lead-19,
  sky-lighting-15, app-integration-40.
- **Proven (pages of 6c12b057, which hold 4203eba5):** the pictures of acceptance a-b (below), Jupiter's limb
  within 0.70 px of the computed outline (c), the approach and the hand-over measured (d), the integrated lab draws
  both giants with every package (no problem, no error). Golden flight 38 of 39 (the tile-identity line).
  Image gate BEFORE any change: 29 of 33 on 37b2af9b (pad-noon, pad-sunset, shoreline, sweep-app-pad differed:
  others' work then; the lead has since re-recorded them, 789b6cd6). **The gate AFTER, on pages of 913a96e4 (all
  of the round's code; the app registers the feature since a7886783): 30 of 33; pad-noon (8,970 px), pad-sunset
  (6,188 px) and shoreline (23,936 px, max 185 levels) differ ALONG THE SURF LINE ONLY**
  (out/screens/planet-render/baselines-after-913a96e4/shoreline.diff.png: the coast and nothing else): the ocean's
  37980769 ("the surf's foam as a coverage that ages"), which landed after the re-recording's pages 47b959d7, is
  the only change under those views between them; every view of the atmosphere (leo-night, leo-nadir-night, the
  climbs, the Earth from afar, the Moon) is exact: the shell on the ellipsoid moved no pixel of the Earth.
  (out/scratch/planet-render/gate-after.log.)
- **NOT met, first:**
  1. **P3 (the hand-over continuous in light) is not met:** the deck carries 0.36-0.37 of geometric albedo where
     the data say 0.52 (Jupiter; its normalisation stops at the G-buffer's ceiling of albedo 1: a Lambert deck
     under its Rayleigh shell would need albedos over 1 on most of the bright zones), and the sky's far image
     carries 0.17-0.25 in the same measure (a third to a half of its design: sky-lighting-15). The light rises by
     about half across the hand-over (4 to 7 px); the colour holds within 2 %.
  2. **The deck's lighting is the core's sphere (core-14, blocking):** the core measures every pixel against the
     sphere of BodyDef.radius; on the oblate deck the sun's transmittance and the sky light are wrong in latitude
     bands (Jupiter: unattenuated equatorward of about 30 degrees, ground-level poleward of about 34). The pictures
     show it; the step is faint at these exposures but is there.
  3. **The rings cast no shadow (P5: core-15).** Saturn's pictures have none on the disc.
  4. **Exposure (core-16):** at Uranus and Neptune the meter settles 0.4 EV brighter than sunny 16; Uranus' centre
     goes nearly white in the tone curve's shoulder, Neptune is pale blue rather than deep blue.
  5. **The maps are not served by the frozen test server nor shipped (lead-19):** the labs read /data/defs/. The
     app registers the feature since a7886783 (app-integration-40) with the maps at '/defs': in the built game they
     are not there until lead-19 part 3, and the feature says so (an error per giant, no deck).
- **Last runs:** the pictures again with the atmosphere's browser suite on pages of 82bceece (spec-3.log): the
  giants' 8 of 8; the atmosphere's 62: 60 passed, 1 skipped, 1 failed: clouds.spec.ts "status" whose
  expectation predated the status's `refining` field (atmosphere-clouds-14), corrected in 7611dfd7 and NOT re-run.
  The frame's cost measured (below). The round ends here with a clean tree of mine.
- **Next round, from what this one found:** core-14 (the lighting in the sphere space) and the P3 decision
  (a backscattering law for decks, or the far image following the deck: core-14's owner, sky-lighting-15, the
  lead); then the deck's detail below its map's 55 km texel (from 3,000 km the deck is the map magnified eight
  times: soft), the hazes (the bluish rim at full phase), Saturn's ring shadow (core-15), and the frame's bodies
  (home-by-role-2 items 2-3).
- **Open requests against my paths not resolved this round:** atmosphere-clouds-14, -15, cockpit-20, core-9,
  ocean-12, ocean-14, presentation-sweep-8, sky-lighting-11, vehicle-pad-12 are the Earth's clouds and sky
  (they would move the Earth's pictures, which this round must not); terrain-render-14 is the Earth's ground.

## Running log

- beea31b0 start; the gate before flown on 37b2af9b (out/scratch/planet-render/gate-before-beea31b0.log, its
  pictures out/screens/planet-render/baselines-before-37b2af9b/).
- 3f618b8a, b8237224, cc0d30a5, d4fb5d30 this file; 954391ca, 431b4a33, 2b5eb392, 8fae4709 requests.
- ba20e43b, 5f76e91a, 1c6eeb91 the round's code; golden flight on the export of 9af70500: 38 of 39 (the
  tile-identity line), out/scratch/planet-render/mission-cc0d30a5.log.
- First pictures on 0d6d492f (spec-1.log): geometry and maps right; the lab's limb view looked away from the
  planet; rings three times too dark; Neptune OPAL-cyan. Fixed in 4203eba5; pictures again on 6c12b057
  (spec-2.log): the ones listed below.

## Acceptance, measured (pages of 6c12b057 unless said)

(a) Each giant, full disc at 20 radii at phase 0 / 90 / 150, the limb from 3,000 km, the terminator from 3 radii:
`out/screens/planet-render/<giant>-disc-0.png`, `-disc-90.png`, `-disc-150.png`, `-limb.png`, `-terminator.png`.
Looked at: Jupiter's belts and zones, the Great Red Spot in the southern hemisphere at about 22 S, the
equatorial zone with its blue-grey festoons, the north up; the limb a thin blue glow over the deck (about 10 px
at 6.8 km a px from 3,000 km: 2.5 scale heights). Saturn pale with faint bands. Uranus pale cyan and nearly
featureless (its centre too bright: item 4). Neptune light blue with its dark spot region and bright companion
clouds. A bluish rim at full phase on Jupiter and Saturn: the Rayleigh column above the 1-bar deck with no haze
(the hazes that darken the real limbs in blue are not modelled).

(b) Saturn's rings: `saturn-rings-above.png` (30 degrees above the ring plane, on the Sun's side: the Cassini
division, the C ring's ringlets, the planet's shadow across the rings behind it), `saturn-rings-edge.png` (in the
plane: the rings vanish, a thin line over the disc), `saturn-rings-unlit.png` (from the unlit side: the opaque B
ring dark, the A and C rings glowing in transmission), `saturn-rings-shadow.png` (the planet's shadow across the
rings). Captions: the rings cast no shadow on the planet (core-15). The Sun stood 17 degrees south of the ring
plane at the frozen time.

(c) Jupiter's limb against the computed outline of its ellipsoid at 20 radii (fov 7 degrees, jitter off, the
outline's 720 points projected with the unjittered matrices; the deck's edge found on the depth buffer along the
radius through each point, in steps of 0.05 px): 720 of 720 found, largest distance 0.70 px, mean 0.25 px (the
disc's radius 291.6 px). `jupiter-outline.png`.

(d) The approach, Jupiter at phase 45, 28 steps from 99 radii to 10 km over the deck (fov 50): a body on the
screen in every step (lit share 4.3e-4 at 99 radii, the whole frame from 29,000 km down), the exposure at
EV 10.30-10.39 throughout, the frame's mean luminance changing smoothly with the distance (between steps where
the deck fills the frame by at most 0.32 EV over a factor 1.65 of altitude). `jupiter-approach-00.png` ...
`-27.png`. The hand-over (phase 0.5, fov 60, 3 to 14 px): the table in sky-lighting-15: far image 0.17-0.25, deck
0.36-0.37, colour within 2 %.

(e) The frame's cost (class gpu, alone on the GPU; 2560 x 1440, quality 1, attribution mode, a 7 ms ballast;
five windows of 160 frames, the median of the windows' p50 / p99; pages of 0b0cfcfb; out/scratch/planet-render/
perf-1.log, out/screens/planet-render/perf.json):

| Scene | giants (G-buffer + rings) | atmosphere | core lighting p99 | frame p99 (with 7 ms ballast) |
|---|---|---|---|---|
| Jupiter's deck fills the frame, 1,000 km over it | 0.080 / 0.083 ms | 0.497 / 0.767 ms | 0.513 | 9.15 ms |
| Jupiter's limb from 3,000 km | 0.042 / 0.044 | 0.292 / 0.520 | 0.120 | 8.81 |
| Saturn's disc and rings fill the frame | 0.028 / 0.030 (rings 0.010) | 0.229 / 0.461 | 0.065 | 8.64 |
| Jupiter behind the camera (none in view) | 0.000 / 0.000 | 0.000 / 0.000 | 0.002 | 8.28 |

Against the LEO column: the deck stands in for the terrain's G-buffer line (1.5 ms): 0.08; the atmosphere 0.77 of
0.9; the rings 0.01 (no line; under the 0.1 a package without one may cost). With none in view the feature costs
nothing measurable. Every pipeline is created in `init` (`shaders.warm`); the app's cold start with the feature
registered (app-integration-40, built by app-integration-1 in a7886783): T1 did not move (5.57-5.64 s, their
measure).

(f) The image gate: before on 37b2af9b, 29 of 33 (others' four, since re-recorded by the lead). After on
913a96e4: 30 of 33, the three coastal views differing along the surf line only (the ocean's 37980769; see STATE).
The atmosphere's unit suites green (tests/unit/atmosphere: 57 of 57 with the new shape test).

(g) Exposure (request core-16): Jupiter EV 10.40 (sunny 16 at about 4,700 lux: 10.3; right), Saturn 8.65
(8.5; right), Uranus 6.09 (6.5: 0.4 EV too bright), Neptune 4.86 (5.2: 0.4 too bright).

(h) Credits: six entries in data/defs/visuals/credits.json for the published values the data use (NSSDC fact
sheets; refractivity; methane; tropopauses; zonal winds; ring photometry); the maps' own entries were there
(bodies-activation). The library's credits test is green; the menu's browser check of the Credits screen was not
run.

The normalisation per body (photometry.ts; status() of the feature): Jupiter k 1.237 (rule 2.3, ceiling 1.237),
rgb factor 1.19 / 1.26 / 1.13, model p 0.30; Saturn 1.023 (1.7), 1.03 / 1.01 / 1.17, 0.32; Uranus 1.214 (2.9),
1.25 / 1.17 / 1.71, 0.27; Neptune 1.244 (1.8), 1.68 / 1.17 / 1.57, 0.30 (targets 0.52, 0.47, 0.51, 0.41). The
flow (unit test and status): Jupiter period 4 h, largest displacement 0.75 degrees, shear 1.03; Saturn 1 h,
0.74, 0.75; Uranus 0.4 h, 0.87, 0.95; Neptune 0.3 h, 0.90, 1.40. VRAM: Jupiter's and Saturn's maps 44.7 MB each
with mips, Uranus' and Neptune's 2.8 MB each, the ring strip 8 KB: 95 MB with all four resident (a map is loaded
the first time its body is a frame body and kept). Uploads: 33.6 MB (Jupiter), 2.1 MB (Uranus, Neptune), all
through `takeUploadBytes` in bands.

## Design (what a maintainer must know)

- **Three parts, one owner each.** The DECK is a surface: `createGiantsFeature()` draws it into the G-buffer as
  the body's ellipsoid (`MATERIAL_TERRAIN`, roughness 1, albedo = the cloud-top map x the body's rgb factor, the
  ellipsoid's normal, exact depth and velocity); the frame's lighting lights it. The SHELL is the atmosphere
  feature's march, generic over the ellipsoid. The RINGS are the giants feature's transparent pass.
- **Which bodies.** Every FRAME body with `surface: 'none'` whose render data `render/<id>.deck.json` names a
  cloud-top map (the frame's lighting can light only a frame body). A giant that is not a frame body stays the
  sky's far image; above 32 px nothing draws it (only with a narrow field of view from outside its sphere of
  influence; the frame's body choice is home-by-role-2 items 2-3, a later round).
- **The deck, per pixel.** One quad over the bounding cone (the whole frame when the cone is wide or far off the
  axis); the view ray taken into the body's sphere space (ROOT axes scaled by R / a across the spin axis and R / c
  along it: the ellipsoid becomes the sphere of R = `BodyDef.radius`), met with the sphere by the cancellation-free
  formula from the camera's float64 altitude there, brought back. The limb is the ellipsoid's exactly.
- **The shell on the ellipsoid.** The atmosphere feature marches a body with a shape in the same sphere space
  (`atmoRayShaped`; uniform fields `shape0..3`, `shapeCam0..3`, `shapeAlt`); distances stay metres of the real ray
  (`AtmoRay.m` = sphere-space length of one metre); a body without a shape takes the arithmetic it took. THE ERROR
  IN THE SHELL'S THICKNESS: the scale height is a / R of the stated one at the equator and c / R at the poles
  (Jupiter +2.3 % / -4.4 %, Saturn +3.5 % / -6.6 %). Acceptable: the real polar scale height is smaller still
  (gravity: Jupiter's g is about 17 % larger at the poles), so the error has the right sign and is under the
  stated scale height's own uncertainty. The sun's path through the shell is taken in the sphere space too
  (optical depth off by up to (a - c) / R on a slanted path at mid-latitudes).
- **P3, the rule (photometry.ts), applied once a body at load as one factor:** the map is BALANCED to the
  chromaticity of `render.meanColor` (one luminance-neutral factor per channel), then scaled by k such that the
  disc at phase 0 (the Lambert deck seen through the shell, plane-parallel, single scattering) has the body's
  geometric albedo; k stops where 0.5 % of the balanced map (area-weighted) reaches albedo 1. All four bodies stop
  there: the shortfall is item 1.
- **P4, the flow (flow.ts).** Rotation is the body's rotation model; the zonal drift omega(latitude) = u / rho from
  the data's table as two phases of one period, each displaced by omega (f - 1/2) T and cross-faded with triangle
  weights that are 0 where a phase restarts; the phase is a function of the universe's time alone.
- **The rings.** An annulus in the equatorial plane; tau = -ln(1 - a) x `opticalDepthScale` from the strip; the lit
  face Chandrasekhar's single-scattering reflection, the unlit face its diffuse transmission; two Henyey-Greenstein
  lobes (backward g -0.35, forward g 0.7, share 0.08); scaled so that the strip's colour is the opaque ring's I/F
  at opposition; the planet's shadow the visible share of the solar disc behind the ellipsoid; premultiplied
  through `applyAtmosphere`, depth read-only.
- **Maps.** A worker fetches, decodes and measures the map; the main thread copies it in bands under the frame's
  upload budget, then one mip level a frame; until the map is whole the deck shows its disc-mean colour and
  `isIdle()` is false.

## Public API

```ts
import { createGiantsFeature } from '@/render/giants';
renderer.addFeature(createGiantsFeature({ defsUrl?: string /* '/defs' */, mapsUrl?: string /* defsUrl */ }));
// GiantsFeature: RenderFeature + status(): GiantStatus[] + spheroid(bodyId): Spheroid | null
// GiantStatus { bodyId, state: 'loading' | 'uploading' | 'ready' | 'error', error, normalisation, flow, vramBytes, uploadedBytes, rings }
```
Pure helpers (exported): `parseGiantData`, `mapOf`, `ringOf`, `zonalRates`, `flowPhases`, `flowBounds`,
`shellColumns`, `fullPhaseTerms`, `colourBalance`, `deckNormalisation`, `ceilingFactorOf`, `limbOutline`,
`toSphereSpace`. Atmosphere: `src/render/atmosphere/shape.ts` (`sphereSpaceOf`, `cameraInSphereSpace`,
`shellBoundScale`). Passes: `giants.gbuffer`, `giants.transparent` (attribution mode).

## Run and verify

```
npx vitest run tests/unit/giants tests/unit/atmosphere
node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/giants/giants.spec.ts --project=functional
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/giants/giants.perf.spec.ts --project=perf
```
Lab: `/labs/giants/?giant=saturn&radii=20&phase=30&tilt=0&paused=1` (`alt=` for the limb; `stars=0`); 
`window.__giants.view({ radii | altitude, phaseDeg, tiltDeg?, ring?: { elevationDeg, azimuthDeg }, look?, fovDeg? })`.

## Data (data/defs/render)

`<giant>.atmosphere.json`: the shell (Rayleigh computed from the gas data at 650 / 550 / 444 nm; methane for
Uranus and Neptune in the model's absorbing layer, a tent from the deck to the tropopause; every number's source
in `$sources`). `<giant>.deck.json`: the map, the zonal wind table (published profiles, read to about 20-30 m/s),
the flow's period; Saturn's ring section. The giants' body files changed in `render.atmosphere` only.
