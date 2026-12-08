# planet-render: hand-off

Round 1 (2026-12-08): the four giants (Jupiter, Saturn, Uranus, Neptune) drawn right from any distance, with
Saturn's rings (ARCHITECTURE 18.6 as amended on 2026-12-08). This file is a running state from the first
hour; the STATE section is always true.

## STATE

- **Built and committed:** ba20e43b the shell on the ellipsoid in the atmosphere feature
  (src/render/atmosphere/shape.ts and the `atmoRayShaped` path of shaders/model.ts); 5f76e91a the giants' render
  data (data/defs/render/<giant>.atmosphere.json, <giant>.deck.json; the giants' `render.atmosphere`; six credit
  entries) and the giants feature (src/render/giants: the deck in the G-buffer, the rings) with unit tests;
  1c6eeb91 the giants lab (labs/giants), the specs (tests/browser/giants), the registration in labs/integration.
- **Proven:** unit tests (tests/unit/giants, tests/unit/atmosphere, the library's credits: green). THE GOLDEN
  FLIGHT on the export of 9af70500 (HEAD, with 5f76e91a's body files): 38 of 39, the one red the tile-identity
  line that waits for the user (out/scratch/planet-render/mission-cc0d30a5.log). THE IMAGE GATE BEFORE any page
  change of mine (on 37b2af9b, out/scratch/planet-render/gate-before-beea31b0.log, pictures in
  out/screens/planet-render/baselines-before-37b2af9b/): **29 of 33 the same; NOT leo-night / leo-nadir-night
  (both the same there) but pad-noon (8,185 px, max 162 levels, mean 0.0704, p99.9 17), pad-sunset (5,945 px,
  max 106, mean 0.0238, p99.9 7), shoreline (16,498 px, max 163, mean 0.1534, p99.9 47) and sweep-app-pad (mean
  0.0431 against 0.02, p99.9 11, max 116, 0.5 % of pixels) differ**: other builders' work in progress on that
  HEAD. The after-run is compared with these. No picture of mine yet.
- **Found so far (each has its request):**
  1. **core-14 (blocking for a right deck):** the render core's lighting measures every pixel against the SPHERE
     of `BodyDef.radius`; on an oblate deck that puts Jupiter's equator 1,581 km above the shell's ground (outside
     its 300 km shell) and its poles 3,057 km below it, so the sun's transmittance and the sky light the core gives
     the deck are wrong in latitude bands (a step at about 30-34 degrees of latitude on Jupiter). The shell itself
     (mine) is marched on the ellipsoid. Until core-14 is built every deck picture shows the core's spherical
     lookups; their captions say so.
  2. **P3 cannot be met as said for Jupiter (and nearly not for Uranus):** a Lambert deck (the frame's terrain
     material) has p = 2/3 of its disc-mean albedo; Jupiter's map has a disc mean of 0.40 and p = 0.52 needs 0.78
     (17 % of the map would go over 1, the G-buffer's ceiling). Real Jupiter backscatters (phase integral about
     0.94 against a Lambert sphere's 1.5). The rule is built with a ceiling (k stops where 0.5 % of the map
     reaches 1) and the shortfall is said per body (`GiantStatus.normalisation`).
  3. **lead-19:** the browser tests' page server serves only the JSON files of /defs/ (the giants' maps are a
     404 there) and the build ships no map; the labs read them at /data/defs/ (Vite's own static path).
  4. **core-15:** the rings' shadow on the planet (P5) belongs in the frame's sun visibility: requested with the
     data and the function. Saturn's pictures have no ring shadow on the disc; their captions say so.
- **Next:** the first pictures (labs/giants, tests/browser/giants/giants.spec.ts), look, iterate; the hand-over
  and approach measures; perf; the image gate after.
- **Pictures:** none yet (they go to out/screens/planet-render/).

## Running log

- 2026-12-08 beea31b0: read the brief, ARCHITECTURE 8.5 / 18 / 18.6 amended / 29.1, RENDER_API, the
  research (solar-system 3-5), the bake and atmosphere hand-offs, the sky's impostor code. Image gate flown on
  HEAD before any change (out/scratch/planet-render/gate-before-beea31b0.log; it waited behind another
  builder's mission run on the GPU).
- 3f618b8a this file; 954391ca requests core-14, core-15, lead-19; 431b4a33 request app-integration-40.

## Design (what a maintainer must know)

- **Three parts, one owner each.** The DECK is a surface: `createGiantsFeature()` draws it into the G-buffer as
  the body's ellipsoid (`MATERIAL_TERRAIN`, roughness 1, albedo = the cloud-top map x the body's factor k, the
  ellipsoid's normal, exact depth and velocity); the frame's lighting lights it. The SHELL is the atmosphere
  feature's march, now generic over the ellipsoid (below). The RINGS are the giants feature's transparent pass.
- **Which bodies.** Every FRAME body with `surface: 'none'` whose render data `render/<id>.deck.json` names a
  cloud-top map (the frame's lighting can light only a frame body). A giant that is not a frame body stays the
  sky's far image; above 32 px nothing draws it (only with a narrow field of view from outside its sphere of
  influence; the frame's body choice is the core's, home-by-role-2 items 2-3).
- **The deck, per pixel.** One quad over the bounding cone (the whole frame when the cone is wide or far off the
  axis); the view ray is taken into the body's sphere space (ROOT axes scaled by R / a across the spin axis and
  R / c along it: the ellipsoid becomes the sphere of R = `BodyDef.radius`), met with the sphere by the
  cancellation-free formula from the camera's float64 altitude there, and brought back. The limb is therefore
  the ellipsoid's exactly.
- **The shell on the ellipsoid.** The atmosphere feature marches a body with a shape in the same sphere space:
  `atmoRay` takes the scaled, renormalised direction and the camera placed there in float64 (uniform fields
  `shape0..3`, `shapeCam0..3`, `shapeAlt`), returns its distances in metres of the real ray with `m` = the
  sphere-space length of one metre along it; altitudes, the sun's zenith angle and the tables are the sphere's.
  A body without a shape takes the arithmetic it took before. The cost: the shell's scale height is a / R of the
  stated one at the equator and c / R at the poles (Jupiter +2.3 % / -4.4 %, Saturn +3.5 % / -6.6 %). The real
  polar scale height is smaller still (gravity: Jupiter's g is about 17 % larger at the poles), so the error has
  the right sign and is under the uncertainty of the stated scale height: acceptable. The sun's path through the
  shell is taken in the sphere space too: an optical depth error of up to (a - c) / R (6.6 % Jupiter, 10 %
  Saturn) on a slanted sun path at mid-latitudes.
- **P3, the rule (src/render/giants/photometry.ts), applied once a body at load as one factor k on the map:** k
  makes the disc at phase 0 (the deck as a Lambert surface seen through the shell) have the body's geometric
  albedo in luminance: `p = sum_c Y_c (k <A>_c D_c + S_c)`, D the deck through the shell, S the shell's single
  scattering at 180 degrees (plane-parallel layer over the deck), <A> the map's linear disc mean with the
  full-phase weights cos^3(latitude) measured by the map worker. Left out (measured instead): multiple
  scattering, the shell's sphericity, the ellipsoid's projected area against the far image's sphere. The
  ceiling: k stops where 0.5 % of the map (area-weighted) reaches 1.
- **P4, the flow (src/render/giants/flow.ts).** Rotation is the body's rotation model (the map is in the
  body-fixed frame). The zonal drift omega(latitude) = u / rho from the table, as two phases of one period
  (data: `flowPeriodHours`), each displaced by omega (f - 1/2) T, cross-faded with triangle weights that are 0
  where a phase restarts; the phase is a function of the universe's time alone. Bounds (unit test): Jupiter
  period 4 h, Saturn 1 h, Uranus 0.4 h, Neptune 0.3 h; no point is ever displaced by more than 1 degree, no two
  latitudes shear by more than 1.5 degrees.
- **The rings.** An annulus quad in the equatorial plane; per pixel the strip's opacity gives the normal optical
  depth tau = -ln(1 - a) x `opticalDepthScale`; the lit face is Chandrasekhar's single-scattering reflection of
  the layer, the unlit face its diffuse transmission; two Henyey-Greenstein lobes (data: backward g -0.35,
  forward g 0.7, forward share 0.08); the planet's shadow is the visible share of the solar disc behind the
  ellipsoid (taken as the sphere R of its sphere space); premultiplied over the scene through `applyAtmosphere`,
  depth read-only (behind the planet hidden, in front drawn over it). Not drawn: the rings' shadow on anything
  (core-15), Saturnshine on the rings' night side.
- **Maps.** The worker fetches and decodes the map off the main thread and measures it (disc mean, area mean,
  a histogram of the brightest channel); the main thread copies it to a `rgba8unorm-srgb` texture in bands of
  rows under the frame's upload budget (`MeshSystem.takeUploadBytes`), then one mip level a frame; until the map
  is whole the deck shows its disc-mean colour and `isIdle()` is false. A map is loaded the first time its body
  is a frame body and kept.
