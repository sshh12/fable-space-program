Status: notice
From: core-support (shared-code maintainer), 2026-11-24, commits ff3b69e, c01ecc6, 2d3ee9d, 3883d51, ce14791 (the look switch), 0a1db8b, 4df6664 (read-outs), 8b93e39, affe39a (the scrim), 89cb2f2 (the perf recorder)
To: every package that takes pictures or holds levels through the display curve; the UI package (the scrim)

## As it stood until the flip (2026-11-24, before 1d91c88): nothing moved
(Kept as written. The section "The flip" below is what holds now.)
- **The render core has one switch, `RendererOptions.look`, and it is OFF (look 1).** With it off the tonemap
  pass compiles the text it always compiled and the meter evaluates none of the new rules: the lead's 33
  reference images compare at 0 pixels on the tree with the switch in it. Nobody has to do anything.
- **What the switch holds** (RENDER_API section 13.1): look 2 = the camera curve above mid-grey (sunlit white
  paper at sunny 16 from 193 to 241 of 255, white reached at 2.5 times sunlit white, shadows and mid-grey
  where they are) and the meter's bounds for exterior views (the sky's bulk held at 0.7 pre-exposed; under
  a low sun and for small emitters a small bright subject no longer sets the exposure; an emitter that
  fills the frame is the scene; the scale ends at EV100 18). It is built for the lead's decision on request
  ocean-10. It is NOT flipped, and no package re-states a level test for it until the lead orders that.
- **To look at your own scenes under it**: add `corelook=2` to a page's address (any lab, the app), or run a
  suite with `VITE_CORE_LOOK=2` in the environment. The A/B the lead decides from:
  `out/screens/core-support/curve-ab/` (thirteen contact sheets, `tests/browser/integration/curve-ab.spec.ts`).
- **What will move when it is flipped** (so that you can plan): every daylight picture's highlights (whites
  from about 200 to 250 of 255, cloud tops, frost, steam, glints); every level-holding test that reads a
  display level above mid-grey; the cabin's windows and sun patches (they clip: the gain on the outside of
  a cabin was set for the present curve); dawn, dusk and overcast frames with sky in them (the meter holds
  the sky, the ground and the sea are darker). Nothing below one stop under mid-grey moves; night scenes
  move only in their brightest pixels.

## Additive, in force now
- `CoreRenderer.meterInput()`: a copy of what the meter evaluated in the last frame, for replaying its rules
  outside the page. `coredebug=1` in a page's address publishes `globalThis.__core` (the renderer, the look,
  `displayLevel(preExposed)`) for measurement specs.
- **The UI scrim** (`'ui.scrimRects'`; RENDER_API 19.3): with no rectangle the tonemap pass is the pass
  before the scrim; a rectangle costs by its area (drawn inside scissors). Whoever publishes rectangles
  writes the buffer with `writeScrimRects(device, buffer, rects)` (exported by the core), always and before
  `render`: a plain `queue.writeBuffer` still gives the right picture at the old flat cost (0.073 ms), and
  mixing the two on one buffer leaves stale scissors.
- `Perf` (the frame-time recorder) takes an optional clock as its third constructor argument.

## The flip (2026-11-24, commit 1d91c88): look 2 is the default; what is expected to be red, and why

By the lead's decision in docs/requests/ocean-10.md the render core's default is look 2 since 1d91c88.
Look 1 is still there for one round (`corelook=1` in a page's address, `RendererOptions.look`,
`VITE_CORE_LOOK=1` for a whole run): use it to tell "my change" from "the new look" while you re-state.
My own suites are re-stated and green (render-core unit 339 of 339 with camera and the boundary test;
render-core browser; the lab's exposure, contact, exact and shadows specs). **I ran nobody else's suite
under look 2.** The list below is what I expect from my A/B (`out/screens/core-support/curve-ab/`) and from
reading which specs hold display levels; a spec may also pass.

Until the lead's records agent has re-recorded them:
- `tests/browser/shell/baselines.record.spec.ts` (the image gate, and every `expectBaseline` in a package's
  spec): every checkpoint with anything brighter than a stop under mid-grey differs from its reference.
  Night checkpoints differ in their brightest pixels only.
- the budget baseline: the tonemap and exposure line is 0.055 ms (0.048 with look 1), nothing else moved.

Each owner re-states in its next round; what I expect, by package:
- **cockpit** (`cockpit/world.spec.ts`, `cockpit/app.spec.ts`): pane medians and frame levels of the seat
  views. The cabin's metering and its gain on the outside (`INTERIOR_FAR_STOPS`, the highlight cap) are
  unchanged and were set for the old curve: the sun patch is white (5 % patch: under 246 before, 255 now)
  and erases the display under it; cloud tops in the window stand at 254 and up (under 225 before).
- **vfx** (`vfx/effects.spec.ts`, `vfx/lunar.spec.ts`, the lift-off and reentry matrices): whatever was
  placed several stops over white for the old long shoulder clips: steam's brightest lobes (6 % of the
  lift-off frame white, 0 before), the sheath (at the peak of heating the target is 18.0 where it was
  16.5: the scale's top moved), flames and thruster pulses (a pulse no longer stops the camera down: the
  target stays within 2 EV, so the pulse itself is far over white), the canopies at dawn (orange gores go
  yellow). And request `core-8`: the sheath's hint at the peak of g.
- **ocean** (`ocean/warp-splash.spec.ts`, `ocean/integrated.spec.ts`, `ocean/foam.spec.ts`,
  `ocean/handover.spec.ts`): at dawn and under overcast the meter holds the sky and the sea is darker: the
  dawn splashdown stands at EV100 11.6 throughout (8.4 to 12.5 before) with the sea's median at Y 0.03 to
  0.04 (the spec's KNOWN line should go; a bound on the sea's level set for 0.127 will fail); under
  overcast 11.7 with the sea at Y 0.11 (9.9, 0.32 before). Foam and glint levels above mid-grey are higher.
- **atmosphere** (`atmosphere/screens.spec.ts`, `sky.spec.ts`, `integrated.spec.ts`, `clouds.spec.ts`,
  `cloudlight.spec.ts`, `explore.spec.ts`): mean-luma and clipped-share bounds of the pad pictures. Noon:
  the same exposure, brighter highlights (p95 Y 0.31 -> 0.36 in my pad frame). Sunset, twilight and
  overcast frames: the sky's 90th percentile is held at 0.7 pre-exposed, so frames that were exposed for
  the ground are darker on the ground and their sky is no longer near white. Cloud tops are white.
- **sky-lighting** (`sky/flare.spec.ts`, `stars.spec.ts`, `sun.spec.ts`, `views.spec.ts`, `impostor.spec.ts`,
  `probe.spec.ts`, `integration.spec.ts`): display levels of anything over mid-grey (the disc, flare
  profiles stated in display levels, a body's lit face); what is under a stop below mid-grey is unchanged
  (star fields, the Milky Way).
- **vehicle** (`vehicle/screens.spec.ts`, `adhoc.spec.ts`): levels on white hardware and frost (the frosted
  barrel's p95 Y 0.47 -> 0.72; sunlit white 185-205 -> 225-253 of 255), ratios between frosted and bare
  paint measured in display levels.
- **terrain** (`terrain/integrated.spec.ts`, `integrity.spec.ts`, `pops.spec.ts`, `views.spec.ts`,
  `source.spec.ts`): bounds stated in display levels on sunlit ground (regolith p95 Y 0.40 -> 0.52), and
  pop or seam thresholds in levels: the same scene step is up to twice as many levels above mid-grey.
- **map-view** (`map-view/real-planet.spec.ts`): cloud tops and the lit disc in display levels.
- **app, mission, flight-ui** (`app/app.spec.ts`, `mission/lunar-direct.spec.ts`, `flight-ui/screens.spec.ts`):
  picture statistics with bounds near white, and exposure values asserted at the entry and the splashdown
  (the entry's peak of heating 18.0, was 16.5; the dawn splashdown 11.6 throughout).
- Perf specs are not expected to move.

## The sky rule within bounds (2026-12-01, commits 7a33550 and ff09ca5): what the list above says of the sky's hold is void

The reference images under look 2 had the overcast sea and the pad at sunset near black, and the lead
decided (2026-11-30): the sky rule may darken a frame by one stop at most, never past the daylight bound
for that sun, and under an overcast the sky may stand at 0.95 pre-exposed before the rule acts. METER2
rule 1 is rebuilt to that (RENDER_API 13.1, rule 1, has it with its numbers; `exposure.ts`). A changed
behaviour, announced here; nothing is removed from the API (`METER2_SKY_MAX` is still 0.7; new exports:
`METER2_SKY_HOLD_MAX_EV` 1, `METER2_SKY_MAX_OVERCAST` 0.95, `METER2_OVERCAST_SKY_FULL` 0.15 / `_NONE` 0.2).

**What moves**: with look 2, an exterior or map frame inside an atmosphere whose sky stood over 0.7
pre-exposed at the frame's own exposure: an overcast, a low sun, dawn and dusk down to the sun's last
degree and a half (from there the twilight metering takes over, which is not this rule and has no such bound).
Such a frame was exposed for its sky; it is now exposed one stop at most over its own target (under an
overcast: over what its mean asks for), and its sky runs to white. Measured (EV100, as it was -> now; the
median of the frame without its sky, of 255; the share of the frame with a clipped channel):

| scene | EV100 | non-sky median | clipped |
|---|---|---|---|
| open sea under an overcast, 2 m (`ocean-climb-2m`) | 13.06 -> 10.84 | 22 -> 78 | 0.0 -> 11.9 % |
| the same from 200 m (`ocean-climb-200m`) | 13.06 -> 11.23 | 29 -> 78 | 0.0 -> 6.4 % |
| the pad at sunset, the sun 3 degrees up (`pad-sunset`) | 12.19 -> 10.15 | 16 -> 57 | 2.3 -> 14.6 % |
| splashdown under overcast (the ocean's `overcast-sea-sun35`) | 11.69 -> 10.89 | 67 -> 96 | 0.2 -> 4.8 % |
| dawn splashdown of the app: before the contact | 11.56 -> 9.87 | 34 -> 85 | 4.3 -> 23.3 % |
| contact + 3 s and + 8 s (the canopies in the frame) | 11.56, 11.69 -> 10.77, 10.77 | 31, 29 -> 54, 50 | 11.6, 11.2 -> 10.5, 13.9 % |
| contact + 15 s | 11.69 -> 9.53 | 27 -> 84 | 3.4 -> 15.9 % |

**What does not**: every frame by day and everything outside an atmosphere (the rule did not bind there and
does not): `pad-noon`, `leo-day`, `splashdown`, `parachute-descent` and `sweep-app-pad` came out identical
to the bit before and after the change.

For the lists above:
- **ocean**: the dawn splashdown no longer "stands at EV100 11.6 throughout" with the sea at Y 0.03: it
  stands at 9.5 to 9.9 before and after and at 10.65 to 10.9 while the canopies are in the frame (8.5 / 12.5
  / 8.5 with look 1), the sea's median at 85, 50 to 54, and 84 of 255 (27 to 34 before). NEW TO KNOW: in
  the first second after the contact the splash crown itself (a quarter of the lit pixels at ten times the
  sea) takes the frame's own target up by 2.2 to 2.7 stops, with either look, and the exposure follows it
  (9.55 -> 11.69 within a second, 11.05 a second later); the sky's hold used to hide that. Under overcast:
  10.89, not 11.69; the sea's median at 96 of 255, the sky near white (it was light grey with its texture).
- **atmosphere**: sunset and overcast frames are exposed for what is under the sky again, a stop at most
  over the frame's own target; their sky is white over much of its area (5 to 23 % of the frame with a
  clipped channel in the scenes above), not "held at 0.7". Clipped-share bounds of such frames will say so.
  Twilight frames (the sun under a degree and a half, where sky and ground are metered together) are
  metered as they were (my synthetic dusk: 10.69 -> 10.68).
- **app, mission, flight-ui**: an exposure asserted at the dawn splashdown: the numbers above, not 11.6.
- **the reference images**: `ocean-climb-2m`, `ocean-climb-200m` and `pad-sunset` differ from their
  references in the whole frame until the lead's records agent has re-recorded them (PACKAGE_RULES 15a
  names them stale); no other checkpoint moves.
- **one decision is the lead's still** (hand-off core-support, section 16): under a low sun the sky's stop
  counts from the frame's own target (as shipped: the sunset sky keeps its upper half, the sea at dawn is
  1.1 to 1.3 stops darker while the canopies stand in the frame) or from its mean (the first cut: the
  sunset sky a blank, 0.4 to 0.9 at dawn). Whichever it is, `pad-sunset` is the only checkpoint it moves.

## The meter stops down slowly (2026-12-01, commit cebd480): METER2 rule 5, and whose tests it can move

By the lead's decision of 2026-12-01 (for the dawn splashdown's first second: the splash crown took the
exposure from 9.55 to 11.69 and the sea two stops down). With look 2, in EXTERIOR AND MAP views, the
exposure now RISES by half a stop a second (`METER2_STOP_DOWN_EV_PER_S`) while the frame is under three
stops over its exposure (`METER2_STOP_DOWN_GAP_EV`); until now it rose by 2.5 EV/s at least and
exponentially beyond (92 % of any jump within a second). RENDER_API 13.1, rule 5.

**Not slowed** (so that nothing of these moves):
- opening up (a darker frame): as it was;
- a cut between views (`CameraState.kind` changes), the first frame of a page, a frame-exact capture
  (`renderExact`, `captureDeterministic`, `captureReference`, `openCheckpoint`), a pinned exposure (`ev=`,
  `setExposureOverride`), a rig's `exposureHint`: none of them comes through the law;
- a converged state: no reference image moves (held: all 33 checkpoints against their references in the
  run of this commit, see the hand-off);
- an interior view (the cabin's metering is not touched) and look 1;
- THE LIGHT ITSELF: while the meter's prior rises (the sun's light at the camera: a sunrise, the end of an
  eclipse, a lab's sun turned to day, a lit body coming into a dark frame; an emitter the effects announce
  with `addEmissiveHint`: an ignition, a plume, a sheath, a fireball) the exposure follows as it always
  did. So an ignition is NOT slowed: the vfx's night lift-off (`vfx/liftoff.spec.ts` "lift-off at night",
  "the pad cloud has no level edge", `vfx/exposure.spec.ts` "at night the plume lights the pad",
  `vfx/matrix.spec.ts`), which a plain rate limit would have left over-exposed for seconds, is metered as
  before;
- a frame more than three stops over its exposure: the part beyond three stops is taken at the old rate.

**What it does slow**: a brighter SUBJECT coming into an exterior or map frame under unchanged light: a
camera moved or orbited to a brighter view, a glide between two places in the same sunlight, a canopy, a
splash, a hull, cloud tops. Up to three stops at half a stop a second: a test that measures a display
level, a picture statistic or an EV a FIXED time after such an event (not after the exposure has
converged) sees the frame brighter than before, by up to the part of the gap not yet closed. I ran nobody
else's suite; by reading (a read-only survey of tests/browser and tests/unit, 2026-12-01):

| test | event | wait | what may move |
|---|---|---|---|
| `menu/legibility.spec.ts` "day" and "states" (:46, :114) | the glide from the dark earth hero (the dawn terminator from 800 km) to the daylight turntable, site and pad heroes: the same sunlight, a brighter frame | about 2.5 s after the glide | PLAUSIBLE: the backdrop is still up to a stop brighter when the texts' contrast (4.5:1) is measured |
| `menu/gallery.spec.ts` day variants (:30) | the same glides | the same | PLAUSIBLE: plate mean spread (5 levels) over a brighter backdrop |
| `ocean/integrated.spec.ts` (:14) | `orbitVesselPoint` to 26 m from the capsule | 60 frames + idle 30 | possible if the new view is the brighter one: display-referred sea against sky |
| `vfx/lunar.spec.ts` hover on the Moon (:49) | `orbitVesselPoint` after the page's own start | 240 frames | possible if the orbit view is brighter than the lab's first view (sky under 0.02 of white, ground contrast) |
| `terrain/integrity.spec.ts` ocean near field (:153) | the water sheet comes back after the meter opened on the seabed | 240 frames | unlikely (a gap under two stops closes in four seconds) |
| `ocean/warp-splash.spec.ts` (:40) | the canopies and the foam at the contact (the scene the rule is for) | sampled for 15 s | moves towards passing: fewer and shallower stopped-down samples |
| `mission/lunar-direct.spec.ts` chase pictures at stops (:353), `app/app.spec.ts` picture stops (:493) | staging, descent, chutes, splash | 0.2 to 10 s | soft bounds only (`assertRealImage`); pictures a little brighter |

For the menu: a glide between heroes is a camera move to the meter, not a cut. If the texts must stand on
a settled backdrop at once, the menu's rig can carry its `exposureHint` through the glide as it does
through the transit (the hint's target and rate take the place of the meter), or wait for the exposure
(`exposureInfo().ev100` against `targetEv100`) before it measures.

Helpers that wait a fixed number of frames where they mean "the exposure has settled" (they were right
by the old speed, not by construction): `atmosphere/lab.ts` `settle` (24), `vehicle/lab.ts` `settle` /
`shot` (72), `vfx/helpers.ts` `runAndSettle` (40), `integration/helpers.ts` `settle` (8), `terrain/util.ts`
`settle`, `menu/menuPage.ts` `settle` (40) and `heroSettled` (20). After a cut, a load or a sun the test
turned they still are; after a camera move to a brighter view they are not.

**Additive, off by default** (as it stood on 2026-12-01; SUPERSEDED on 2026-12-02, see "The names made one"
at the end of this file): candidates "look 2 with a long shoulder" for the lead's A/B behind the display
curve's switch, then its values 3 and 4 (RENDER_API 13.1); `__core.setLook(look)` on pages opened with
`coredebug=1`. Nothing read them in the game, and they are deleted.

## Resolution
Notice only.

## The flip to look 3 (2026-12-01; the commit of this section): what moves, and what cannot

By the lead's decision of 2026-12-01 the render core's default display curve is **look 3** (`DEFAULT_LOOK` in
`src/render/core/post/tonemap.ts`; from the flip to 2026-12-02 it was called "look 3c" and was `corelook=6`
on the switch: see "The names made one" at the end of this file). The meter's rules, the exposure and the
slow stop-down are as they were: they are look 2's and do not follow the default.

- **AT AND UNDER SUNLIT WHITE (pre-exposed 1.0, display level 245) NOTHING MOVES.** The picture is look 2's
  to the bit (measured before the flip on the 33 reference checkpoints: no pixel under white changed).
- **ABOVE IT a level test must be re-stated.** A grey that look 2 showed at 253 to 255 (1.3 pre-exposed and
  up) stands at 247 to 254 and is 255 only from 16 pre-exposed. A saturated bright colour keeps part of its
  hue instead of going white or yellow (an orange at four times sunlit white: 255,240,221 where it was
  255,255,251). The shares of "pure white" and of "a clipped channel" in skies, cloud tops, windows,
  sheaths and plumes fall (the pad at sunset: pure white 10.5 -> 0 %, a clipped channel 14.6 -> 5.2 %). A
  plume's core is white only where it stands over 16 pre-exposed.
- **To tell "my change" from "the new curve"**: `corelook=2` in a page's address (or `VITE_CORE_LOOK=2` for
  a whole run, `RendererOptions.look: 2`) is the look as it was until the flip, for one round. Look 1 is
  still `corelook=1`.
- **The reference images** are re-recorded by the lead's records agent straight after the flip: 30 of the
  33 move with the curve (eight in more than 1 % of their pixels: `ocean-climb-400km`, `pad-sunset`,
  `ocean-climb-20km`, `ocean-climb-2m`, `ocean-climb-200m`, `sweep-cockpit-leo`, `sweep-app-cockpit`,
  `lunar-surface-cockpit`); with them the three that were stale since the meter's sky rule, and the two
  cloud-deck views that pinned EV100 14 and are exposed by the meter from then on. Until the manifest of
  that re-record is committed the image gate is red for everyone; after it the gate is yours again.
- **Unit tests re-stated with the flip** (the render core's own): `tonemap.test.ts` (the default, then the
  switch's value 6 and 3 since 2026-12-02; under sunlit white it equals look 2 to the bit, above it it is
  never brighter) and `exposureGovernor.test.ts` (the cabin's 5 % sun patch: 255 with look 2, 252 with the
  default). The features' unit suites did not move. The render core's browser spec that states the page's
  look (`render-core/scrim.spec.ts`) is re-stated with the flip as well. A FEATURE'S browser spec that holds a level above white
  (the cockpit's, the vfx's, the ocean's, the atmosphere's and the sky's level tests) is its owner's to
  re-state in the next round, by the rule above.

## The names made one (2026-12-02): the shipped curve is LOOK 3, `corelook=3`; the switch has the values 3, 2 and 1

No pixel moved and no behaviour of the game changed. What changed is what things are called.

- **Before** (from the flip, 92a7368d, to 2026-12-02): the default curve was called "look 3c" and was the
  switch's value 6 (`corelook=6`, `DEFAULT_LOOK = 6`, `LONG_SHOULDER[6]`); the values 3, 4 and 5 were three
  rejected candidates (the colour held on its hue alone; that with a lower knee; the shoulder per channel
  without the held share, "3b").
- **Now**: the default curve is **look 3** (`corelook=3`, `DEFAULT_LOOK = 3`, `Look = 1 | 2 | 3`,
  `LONG_SHOULDER` is one record). The rejected candidates are deleted from the shader's text generator, the
  CPU twin (`agxDisplayLinear`) and the switch. **Look 2** (`corelook=2`) and **look 1** (`corelook=1`) stay
  reachable for one more round, as before.
- **A page address or a server env that still says `corelook=6`** (or 4, 5, or anything that is not 1, 2 or 3)
  gets the default, which is the same curve as before. `RendererOptions.look` and `__core.setLook` take 1, 2
  or 3 (a TypeScript error otherwise).
- **Proof that nothing moved**: the shader text of the default look, with and without the scrim, is the old
  text to the byte except one comment line (sha256 of the text without comments equal); the texts of looks
  1 and 2 are equal to the byte; the CPU twin gives the same numbers for 8,112 values over eight colours and
  21 stops (`out/scratch/core-support-2/look_snapshot.ts`, `look-before.json` against `look-after.json`); the
  image gate after the renaming is in docs/handoff/core-support.md section 20.
- **Unit tests re-stated**: `tonemapShoulder.test.ts` now states the shipped curve alone (5 tests; the 9 that
  held the deleted candidates are gone); `tonemap.test.ts` (the default is 3).
- **FOR THE LEAD, places outside the core's paths that still name the old numbers** (not edited by the
  maintainer):
  - `tests/browser/baselines.manifest.json`: NO page URL of the manifest names a look value (none has
    `corelook=` or `look=`); the 33 `note` texts of the re-record say "the candidate 3c; corelook=6 on the
    switch" (lines 68, 132, 243, 343, 443, 507, 586, 665, 729, 793, 870, 947, 1024, 1101, 1180, 1280, 1379,
    1443, 1507, 1571, 1635, 1702, 1766, 1830, 1894, 1958, 2036, 2112, 2215, 2279, 2401, 2470, 2539): true of
    the day they were written; `corelook=6` now means "the default", so each stays right in effect.
  - `docs/PACKAGE_RULES.md` 15a (line 193: "the candidate "3c", `corelook=6` on the switch").
  - `docs/STATUS.md` lines 19 and 27 ("3c").
  - `docs/handoff/lead-baseline-v2.md` lines 1812, 1873 to 1876, 2058 to 2059 (its own log of the flip: "the
    renaming ... is NOT made" is now made).
  - `tests/browser/shell/baseline-look.spec.ts`: a custody run of the default must now say
    `BASELINE_EXPECT_LOOK=3` (the page reports `__core.look` 3 where it reported 6).
  - `tests/browser/integration/budget.perf.spec.ts` `BUDGET_LOOK=1|2`: unaffected.

## The incident-light bound is the default (2026-12-02; the commit of this section)

By the lead's decision of 2026-12-02 the meter's bound by the incident light is ON by default
(`INCIDENT_BOUND_DEFAULT` in `src/render/core/post/exposure.ts`; it was a candidate behind `coreincident=1`
for a day).

- **What it does**: by day, while the sun directly lights what is in the frame, the exposure is never
  darker than sunny 16 for the sun at the camera plus 0.1 EV (a perfect white diffuser square to the sun at
  241 of 255). It has one side: it only ever makes a frame BRIGHTER, by 0.4 EV at most.
- **What moves**: a frame that is mostly sunlit white and that the meter used to stop down for its
  highlights: a cloud deck from orbit, the Earth from afar, a sunlit hull against black space, the pad in
  full sun by a few hundredths of a stop. Nothing moves in a cabin, at night, at twilight, under an
  overcast, where an emitter fills the frame, or on the Moon's surface (regolith stands two stops under
  the bound).
- **To tell "my change" from "the bound"**: `coreincident=0` in a page's address (or `VITE_CORE_INCIDENT=0`
  for a whole run, `RendererOptions.incidentBound: false`) is the meter as it was, for one round.
- **Unit tests**: a `MeterInput` states the bound itself; one without `incidentBound` is the meter without
  it, so no unit test of the meter moves. `tests/unit/render-core/exposureIncident.test.ts` states the
  default (`incidentBoundAsked`). A BROWSER test of yours that holds a level or an EV100 in a sunlit-white
  frame may read up to 0.4 EV brighter: re-state it by the rule above, or pin `coreincident=0` if the test
  is about something else.
- **The reference images**: the maintainer's batch names six that move (`ocean-climb-400km`,
  `leo-nadir-day`, `translunar-earth`, `sweep-hud-leo`, `sweep-separation-debris`, `sweep-app-pad`). The
  lead's records agent re-records what the gate shows moving straight after this commit, together with
  three pages that no longer pin an exposure (`lunar-terminator-20000km`, `lunar-terminator-5000km`,
  `shoreline`). Until the manifest of that re-record is committed the image gate is red on those
  checkpoints for everyone.
