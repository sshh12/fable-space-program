# Hand-off: fleet-models (models of the fleet's parts; running state)

STATE (always true): started 2026-12-07. PRESENTABLE: ALL EIGHT. `meridian-lunar` (before this package),
`solstice-kestrel` and `solstice-atoll` (6cca7845, pictures accepted by the lead), `solstice-pelican` and
`azimuth-pathfinder` (6304db4c, 7fddf9cb; pictures sent), `meridian-egret`, `meridian-albatross`,
`meridian-pelican-heavy` (step 3). `dock-adapter-h-c` (in no vehicle) has its model too: no part is without one.
NEXT: the pictures of step 3, B15 (request vehicle-pad-15), the image gate, the flown lift-off, the turntable.
Open request: docs/requests/fleet-data-9.md (the Kestrel LF's tower on its port, the Atoll's aft port inside the
hull).

## The three families' looks (decided before modelling; held to)

- MERIDIAN (heavy; drawn before this package, not changed by it): grey cryogenic barrels with weld lands, black
  corrugated intertanks and a black thrust skirt, white forward skirts, an orange-foam M-2 and a white-foam M-3,
  black carbon interstages, navy wordmarks and roundels.
- SOLSTICE (medium): one fat GLOSS-WHITE first stage on a common bulkhead (no intertank band), a short black thrust
  skirt with a black ring over it and two large engines; two flush white systems tunnels down its flanks over the
  engines and a third, narrower one; a stringer-ribbed forward skirt under a broad RED band; a RED interstage. Its
  upper stage is the shared Meridian M-3 (white foam); its adapter and fairings are white with a red band at the
  base (a tangent-ogive fairing; a boat-tailed three-petal fairing round the Kestrel's service module).
- AZIMUTH (light): a slender BLACK CARBON-COMPOSITE rocket, the weave of its plies in every stage, the fairing
  and the interstage; YELLOW rings at the stage joints and round the fairing's base; five small engines under a
  short carbon thrust skirt, a bare-aluminium payload adapter; on the light pads' small hold-down clamps (the
  same drawing as the heavy clamp, made smaller). The upper stage's attitude thrusters stand in blocks on its
  forward skirt. Its probe is a gold-blanketed octagonal bus with body-mounted solar cells.

The lead's notes on the Solstice pictures (2026-12-07), cured with the Azimuth step: (1) the pale rectangle in the
black thrust skirt was an access door drawn with edge wear over its whole panel: the S1's skirt is stringer-ribbed
now with no door (and `doorWear` keeps new doors dark); (2) the first stage's bells are the Meridian M-1's Atlas
(ONE part definition, `atlas-9m`, drawn in the lunar stack: any change to it moves the image gate's pixels, the
lead's decision): the new engines (Wren-1, Wren-1V, Lyra-K, Canopus-N) carry the new opt-in detail of
`engine.liquid` (`gasSide` 'tinted': a heat-tinted tube-wall band round the throat and the channel wall's
striation down the bell; `injectorFace`: rows of elements and the igniter's boss up the throat;
`turbineExhaust`: the gas generator's duct down the bell), and the Atlas takes them the day the lead says the
gate may move; (3) the clamps in the space picture were the lab posing every part of the vehicle at stage 0: the
simulation's `releaseClamps` cuts them off as ONE landed structure that stays on the pad (src/sim/vessel/staging.ts),
and tests/browser/vehicle/fleet-liftoff.spec.ts flies the lift-off in the game and holds that no clamp rides on
the climbing craft, with a picture at +5 s.

## Log

| Step | What | Commit |
|---|---|---|
| 1 | Solstice launcher (`solstice-s1`, `solstice-interstage`), `adapter-4m-6m6`, `kestrel-sm-fairing`, `fairing-6m6-ogive`; the docking hardware of 88609907 brought inside its bounds (`atoll-core` 2.29 m against 2.2 with its dish stowed on the forward cone, `dock-port-c`/`-h` without the skirt under the base, `rcs-quad-220`/`-440` 0.269 m against 0.28 and their plate 12 mm under the base); `solstice-kestrel` and `solstice-atoll` presentable | 6cca7845 |
| 2 | `pelican-tank` (module.hab: an MLI-wrapped tug body with radiators, fill couplings, a boss under its side port); the Azimuth family: `azimuth-s1`, `azimuth-s2` (with its RCS blocks), `azimuth-interstage`, `azimuth-payload-adapter`, `azimuth-fairing`, `launch-clamp-s` (the heavy clamp's drawing stretched), `wren-1` / `wren-1v` (one chamber, two bells), `lyra-k`, `pathfinder-bus` (new generator `probe.bus`); the lead's three notes on step 1; `solstice-pelican` and `azimuth-pathfinder` presentable | 6304db4c, 7fddf9cb |
| 3 | The Meridian 9 m vehicles: `tank-lh2-9m` (white-foam cruiser tanks, cryocooler fairings, a ribbed forward deck cone for the depot's avionics ring), `nose-cap-9m` (cork-nosed tangent ogive, MERIDIAN wordmarks), `adapter-9m` (carbon interstage over the reactors), `thrust-structure-9m` (`structure.thrust`: thrust cones, three shadow shields, beams, feed lines), `truss-9m` (`structure.truss`: longerons and diagonals, radiators, RCS spheres, port rings, quad brackets, floodlight), `canopus-n` (`engine.liquid` reactor: pressure vessel, shield, drum actuators, long regenerative bell and radiative extension), `albatross-hab` (module.hab: windows, rails, dish on the forward cone), `egret-tank` (lander.descent: the four lobes the quads stand on), `egret-cabin` (the Kestrel mould line closed by a flat aft bulkhead, white blankets); `dock-adapter-h-c` (`dock.adapter`: an H mechanism turned over under a C one on a ribbed tunnel) | this commit |

## Cost of a vessel's draw (each vehicle whole on the pad)

Triangles of the full stack by LOD (tests/unit/vehicle/parts.test.ts, the budget's line: LOD 0 at most 1.6 M, LOD 2
under 60 k, LOD 1 under 0.4 of LOD 0) and draw items (the vessel feature's `stats.instances` in the vehicle lab:
one item a posed model; the mesh batch draws them by model):

Height, largest diameter (over the retro motors and the RCS pods), their ratio and lift-off mass are
`analyzeVehicle`'s, from the definitions (the body's own diameter beside it):

| Vehicle | Height, m | Largest diameter, m (body) | Height / diameter (body) | Lift-off, t | LOD 0 | LOD 1 | LOD 2 | Items |
|---|---|---|---|---|---|---|---|---|
| meridian-lunar (unchanged) | 110.5 | 9.50 (9.0) | 11.6 (12.3) | 2,756.1 | 1,299,720 | 309,086 | 28,928 | 125 |
| solstice-kestrel | 55.9 | 8.00 (6.6) | 7.0 (8.5) | 601.0 | 474,840 | 124,958 | 12,806 | 48 |
| solstice-atoll | 56.6 | 8.00 (6.6) | 7.1 (8.6) | 611.5 | 459,576 | 121,084 | 13,924 | 51 |
| solstice-pelican | 56.6 | 8.00 (6.6) | 7.1 (8.6) | 612.3 | 417,752 | 107,116 | 10,756 | 40 |
| azimuth-pathfinder | 29.7 | 2.20 (2.2) | 13.5 (13.5) | 60.7 | 396,588 | 91,872 | 8,248 | 38 |
| meridian-egret | 108.4 | 9.50 (9.0) | 11.4 (12.0) | 2,748.5 | 1,156,800 | 273,498 | 24,268 | 116 |
| meridian-albatross | 152.0 | 9.50 (9.0) | 16.0 (16.9) | 2,771.7 | 1,394,160 | 332,324 | 27,792 | 97 |
| meridian-pelican-heavy | 122.9 | 9.50 (9.0) | 12.9 (13.7) | 2,752.4 | 1,143,154 | 268,704 | 22,220 | 80 |

The Albatross is as slender as it looks: 152 m on a 9 m body (16.9), half again the lunar stack's 12.3; the
depot 13.7. (The definition's matter: no change here.)

The Egret's three landing legs stand STOWED folded up beside the cabin, their pads above the cabin's top (the
Heron's legs, one part definition, `lander.legs`); the deploy turns them down
(out/screens/fleet-models/meridian-egret/landing-gear-half.png halfway, landing-gear-below.png deployed).

Every new vehicle has fewer items than the lunar stack, and only the Albatross more LOD-0 triangles (+7 %; a
stage's LOD 0 is drawn only where it is 700 px or more across). The GPU and CPU lines of vehicle.perf.spec.ts (G-buffer under 0.8 ms,
shadows under 0.4 ms, instance update under 0.3 ms) were NOT re-measured on the new vehicles.

## Generators changed (every change leaves the lunar stack's models byte-identical: a hash of every model of every LOD of its parts, before and after, out/scratch/fleet-models/hashmodels.ts)

- `fairing.petals`: `nose` 'ellipse' (as before) or 'ogive' (tangent ogive from `shoulderY` closed by a spherical
  blunt of `tipRadius` at the apex; inner wall the true offset); `baseRadius` + `boatTail` (the petals stand on a
  seat narrower than the barrel and flare out in a straight cone); `frames` / `frameYs` / `frameDepth`;
  `baseRingDepth`. Rails, edge beams, latches, hinge fittings and fasteners follow the boat-tail and stop where an
  ogive has narrowed to a third of a metre.
- `stage.ring`: `seatRadius` / `seatHeight` (a ledge round the top for a fairing that shares the top node with the
  payload it encloses), `bands`, `decals`, `doors`; stringers leave the doors' and umbilicals' panels smooth.
- `stage.tank`: `holdDownDepth` / `holdDownWidth` (a slender stage's posts stay inside its radius and a twentieth).
- `module.hab`: `railStandoff`, `floodDepth`, `bosses` (machined collars under side ports: the flat base meets
  metal all round), the antenna as two models posed by the antenna module (`boom`, `dish`: stowed down the forward
  cone, deployed along its normal; param "phiDeg,boom,dishRadius").
- `module.service`: the engine mount is a ring round the engine's flange (it reached 5 cm into the engine).
- `rcs.quad`: `plateSink` (default 12 mm).
- Step 2 on: `engine.liquid` `powerheadScale` / `injectorDepth` / `chamberLength` / `pumpLength` (one chamber,
  two bells), `gasSide` 'tinted', `injectorFace`, `turbineExhaust`, `reactor` / `reactorRadius` (a nuclear
  thermal engine: pressure vessel, internal shield, control-drum actuators); `stage.tank` `rcsBlocks` (the stage's
  own rcs module drawn in blocks), `clearPanels`, `doorWear`, `topDeckRadius` / `topDeckDrop` (a ribbed cone and
  ring for a narrower part on the top node); `stage.interstage` `ventWidth` / `ventHeight` / `doorWear`;
  `pad.clamp` `scaleXZ` / `scaleY` (common.ts `scaleModel`); `fairing.petals` `vent`, `door`, `latches`,
  `hinges` and the edge fittings kept inside their petal on a slender fairing; `capsule.mouldline` closes a
  cabin without a heatShield module with a flat aft bulkhead. New generators: `probe.bus` (probe.ts),
  `structure.thrust` and `structure.truss` (cruiser.ts), `dock.adapter` (dock.ts).

## Tests changed (tests/unit/vehicle/parts.test.ts) and why

- Mated interfaces: every node joint of a vehicle is checked (was: at least 30, the lunar stack's count); a
  fairing's ring is looked for out to 6 % past the node's size (it stands on a seat outside the payload that shares
  its node).
- Fairing clearance: the cover's inner envelope per 5 degrees of azimuth (a vertex is held to every sector within
  a degree of it): the petals' edge fittings no longer narrow the cover a petal's breadth away.
- Triangle budgets: at most 1.6 M at LOD 0 for every stack; at least 1.0 M for a stack of 90 m and more (the
  lunar one), and 6,000 a metre of height for every stack.
- The escape tower's windows: a tower that stands where its model does not fit is named, and the one known case is
  pinned with its request (fleet-data-9).

## Proofs after the vehicles

- Image gate (compare only, `BASELINE_ACTUAL_DIR=out/screens/fleet-models/baselines`): 33 of 33 on the pages of
  6ec6057a (every fleet commit, the bus's rework and B15 in it). The lunar stack's models are byte-identical at
  every step (out/scratch/fleet-models/hashmodels.ts).
- The shared engine (the Solstice's first-stage bells are the lunar stack's `atlas-9m`): with the new engine detail
  switched on in the lab only (`vparam=atlas-9m:gasSide=tinted,injectorFace=true`), the chase view and the 100 m
  pad view are indistinguishable from the part as it is (out/screens/fleet-models/shared-engine/): the lead's word,
  the part stays as it is.
- A flown lift-off in the game (tests/browser/vehicle/fleet-liftoff.spec.ts, `solstice-kestrel` from its pad, +7 s,
  101 m): the climbing craft carries 22 parts and no clamp; the four clamps are one landed vessel
  (out/screens/fleet-models/solstice-kestrel/liftoff-plus5s.png).
- The menu's "Choose a craft" offers all eight (tests/browser/vehicle/fleet-turntable.spec.ts, the game's menu path
  over the empty universe; the list is `presentableVehicleIds`, the `firstOffer` crafts first): one picture each,
  out/screens/fleet-models/<vehicle>/menu-turntable.png, every craft on the turntable at Ka Lae LC-1.
- At-head proofs (vehicle, render/vehicle, fakes, core defs and fakes, audio, cockpit, vfx, session, sky, fleet
  validate, app settings, boundaries): 7fddf9cb 98 files, 868 tests; 07221acc (after dd52e02a, every vehicle
  presentable) 98 files, 869 tests. 864e750b ALONE IS RED in the fairing-clearance case (the ogive fairing's latch
  count was left out of it; dd52e02a puts it in).

## Not taken, and why

- B14 (cut canopies with teal stripes on the water): the canopies are the effects package's
  (src/render/vfx/chutes.ts), not this package's.
- The bare pads (request fleet-data-6): `siteGround` throws for a pad with structures and no survey, and the
  survey tool (tools/vehicle/site-ground.ts, outside this package's paths) surveys the FIRST pad of a site only;
  each new pad needs `pads[<id>].survey` written by that tool, then its structures. Not started.
No new marking could be added: the decal atlas is baked by tools/vehicle (not this package's path); the new
families wear the library's generic markings (flag, stencils, placards), no wordmark of their own.
