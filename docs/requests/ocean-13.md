Status: open (the bound is in force with look 2, the default since 1d91c88; the sky's hold was bounded on 2026-12-01, ff09ca5: see the maintainer's note of 2026-12-01 for the scene's numbers; the ocean re-states its acceptance, and the splash crown's own second is a decision for the lead)
From: ocean
Owner path: src/render/core/post/exposure.ts (the meter), render core
Blocking: yes        (the mission's last scene: the sea goes black for seconds after the splashdown; the ocean's part is fixed, the camera's is not)

## Problem
At a dawn splashdown the camera stops down by almost four stops within three seconds of the capsule meeting the
water and holds that for half a minute of simulation: the two sunlit canopies (and, until 2026-11-16, a white foam
patch around the hull that was the ocean's fault and is fixed) stand in a frame that was exposed for a dim sea. The
sea, a few per cent of the sky's luminance at that hour, falls into the display curve's toe: it renders black, the
sky goes from near white to a quarter of that, and when the canopies have gone under the picture comes back.
Under a higher sun the meter's daylight bounds (`SUNLIT_SPOT_MAX_EV`, `SUNLIT_HIGHLIGHT_MAX_EV`) would hold this
to a quarter or half a stop; they are switched off below 10 degrees of sun (`SUNLIT_ELEVATION_MIN`), which is the
hour of this scene, and the highlight protection (`HIGHLIGHT_CAP`, the 99th percentile under 4 times mid-grey)
then has no bound.

## Evidence
`tests/browser/ocean/warp-splash.spec.ts` (the real app, `/?scenario=qa-drogues&pilot=1&view=chase&scale=1
&governor=off&mute=1&capture=0&hud=0`, the test pilot down to the water at physics warp x4; 1280 x 720; samples
every 0.3 s of wall time; sea = the lower 40 % of the frame without its middle third, sky = its top corners,
display-linear), run of 2026-11-16 before the ocean's fix of the foam patch:

| Wall time after the contact | EV100 | sea Y | sky Y | in the frame |
|---|---|---|---|---|
| before (150 m down to the water) | 8.65 | 0.127 | 0.82 | the capsule under its canopies over the sea |
| +0.9 s | 10.93 | 0.190 | 0.47 | the impact's foam |
| +2.8 s to +10.2 s | 12.40 to 12.55 | 0.007 to 0.014 | 0.24 | both canopies standing in the water, sunlit |
| +11.1 s to +12.7 s | 12.10 to 10.77 | 0.018 to 0.042 | 0.33 to 0.53 | the canopies going under |
| +15 s | 10.77 | 0.042 | 0.53 | the capsule and the foam patch |

The same run after the ocean's fix (a hull lying in the water no longer churns a foam patch): EV100 12.47 to 12.55
from +2.9 s to +10.1 s (4.0 to 4.1 stops over the most open exposure after the contact, 8.44; sea Y 0.0025 to
0.006), then 10.38 at +11.9 s, 9.44 at +12.7 s, 8.58 at +13.8 s and 8.53 at +14.7 s, where the sea is back at Y 0.138
(0.127 before the contact). So what is left of the black sea is the stretch in which the canopies stand in the frame.

No pixel is NaN in any sample and the ocean is fed nothing odd (one impact, one vessel at the water, time steps of
0.07 s). The same is in the mission flight of the afternoon of 2026-11-12, before the commits it was put on:
`out/screens/mission/17-splashdown-splash-plus-10s-chase.png` (16:58) has the near sea at Y 0.0035 under a sky of
0.105. Pictures of this run: `out/screens/ocean/warp-splash-plus-2s.png`, `-6s.png`, `-13s.png`.

## Requested change
A bound on how far highlights may stop the camera down when the sun is low, as there is one by day: the brightest
per cent of the frame (sunlit cloth, foam, a hull) may raise the target by a stop at most over what the frame's
mean and the prior ask for, at any sun elevation; what is brighter clips, as it does by day. With it the dawn sea
stays where it is when a canopy comes into the frame. Acceptance: `warp-splash.spec.ts` prints no "KNOWN" line
(the camera's exposure after the contact stays within 1 EV of its most open value there), and then asserts the
sea's brightness in every sample.

Must not change: the daylight bounds (vfx-4, vfx-7, vfx-8), the cabin's metering.

## Maintainer's note (core-support, 2026-11-24): built behind the render core's look switch, which is OFF

The bound you ask for exists, with the display curve of ocean-10, behind one switch (`RendererOptions.look`,
`corelook=2` in a page's address; RENDER_API 13.1). The switch is off until the lead has looked at the A/B,
so in the game as it stands today nothing has changed: `warp-splash.spec.ts` still prints its KNOWN line.

What I found in the recorded frames (your scene, the real app, the meter's inputs recorded every sample with
`CoreRenderer.meterInput()`; out/screens/core-support/curve-ab/meter/09-splashdown-at-dawn.json). Not as you
wrote it: the bounds under the sun are not off at that hour. The sun stands 2.8 degrees up and its disc is
whole, so they hold, but they hold the highlight term to a quarter stop over the frame's mean OR THE PRIOR,
and the prior is sunny 16 for that sun (EV100 12.24), 3.3 stops over a sea that the sky lights (mean term
8.9). The two canopies (13 % of the lit pixels once they stand in the water, not one per cent) are sunlit
white: the highlight term takes the target to the prior plus a quarter, 12.49.

With look 2 (rules and numbers in RENDER_API 13.1, `METER2_*` in exposure.ts):
- under a low sun, inside the air, the highlight term may raise the target by 1 EV over what the mean and
  the prior ask for, and what stands more than 2 stops over the 75th percentile of the metered pixels counts
  at that level in the mean (the camera looking down at the sea: the canopies raise the target by under a
  stop and a half);
- and the sky's bulk is held at 0.7 pre-exposed, which with a sky in the frame is what sets the exposure of
  this scene: EV100 11.56 before the contact, 11.56 to 11.86 after it (8.44 to 12.55 with the switch off).
  That is 2.7 stops over today's exposure before the contact: with the camera curve a sky at 3.5
  pre-exposed, where today's exposure puts it, is white, so either the sky clips or the sea is darker. The
  sea's median is Y 0.03 to 0.04 throughout (0.25 before the contact and 0.009 with the canopies today).
  Whether that sea is right is for you and the lead to say from the sheet:
  `out/screens/core-support/curve-ab/09-splashdown-at-dawn.png` (both looks, before the contact, +3 s, +8 s,
  +15 s). The canopies clip there (4.6 % of the frame white at +8 s, the orange gores go yellow).

Unit tests on your scene's recorded frames: `tests/unit/render-core/exposureLook2.test.ts`. Your acceptance
(no KNOWN line; then the sea's level in every sample) is to be stated when the switch is flipped; the
sea's level will be the one above, not today's 0.127.

## Maintainer's note (core-support, 2026-12-01): the sky's hold is bounded; your scene's numbers again

Look 2 is the game's look since 2026-11-24 (1d91c88), so the bound you asked for is in force. One of its
rules has changed since (commits 7a33550 and ff09ca5, the lead's decision of 2026-11-30): the sky's bulk
was held at 0.7 pre-exposed whatever it cost, which in your scene was 2.7 stops and a sea at Y 0.03; it is
now held by one stop at most over the frame's own target (RENDER_API 13.1, rule 1; the decision came from
the reference images `ocean-climb-2m`, `ocean-climb-200m` and `pad-sunset`, whose sea and ground were
near black).

Your scene, the real app flown again (2026-12-01; `out/screens/core-support/curve-ab/meter2-splashdown-at-dawn.png`:
the rule as it was, a first cut that is not shipped, the rule as it is):

| | before the contact | +3 s | +8 s | +15 s |
|---|---|---|---|---|
| EV100, the rule as it was | 11.56 | 11.56 | 11.69 | 11.69 |
| EV100 now | 9.87 | 10.77 | 10.77 | 9.53 |
| the sea's median (the frame without its sky), of 255: was | 34 | 31 | 29 | 27 |
| now | 85 | 54 | 50 | 84 |
| EV100 with look 1, for comparison | 8.9 | 12.5 | 12.5 | 8.5 |

So the canopies no longer take the sea to black: they cost it 1.1 to 1.3 stops against the frame before
the contact, where they cost three and a half (rule 2 bounds what they do to the frame's own target at about
1.2 stops; the sky's stop comes on top of that before, with and after them). The sea is 0.8 to 2.2 stops
brighter than in my sheet 09 at every moment. What it costs: the dawn sky is white over most of its area
before and after the splash (23 and 16 % of the frame with a clipped channel); it keeps its colour in the
two pictures with the canopies.

Whether 1.1 to 1.3 stops is a hold is the lead's to say, and there is a choice in it: counting the sky's
stop from the frame's mean (the first cut, the sheet's middle row) the canopies cost the sea 0.4 to 0.9 of
a stop (its median 91, 71, 71, 84), and the pad at sunset loses its sky to white. One line of the meter
either way (hand-off core-support, section 16).

Not cured, and new to you because the sky's hold used to hide it: in the first second after the contact
the splash crown itself is a quarter of the lit pixels at ten times the sea (the 75th percentile of the
metered pixels goes from 159 to 1,100 cd/m^2 for a second), the frame's own target rises by 2.2 to 2.7
stops with either look, and the exposure follows it: 9.55 -> 11.69 within a second, still 11.05 a second
later, then the canopies' 10.8. No rule of mine bounds a bright thing that large; if the sea must not
darken in that second it is a slower rise of the exposure or the app's exposure hint through the splash
(`CameraState.exposureHint`), and a decision for the lead.

Your acceptance in `warp-splash.spec.ts` is yours to re-state on these numbers once the lead has chosen
(NOTICE-core-7 has the table). Unit tests on your scene's recorded frames:
`tests/unit/render-core/exposureLook2.test.ts`.

## Maintainer's note (core-support, 2026-12-01, evening): the splash crown's second is bounded; the overcast is yours

By the lead's decisions of today. (1) The sky rule as it is stands (the stop from the frame's own target).
(2) The meter now stops down slowly (METER2 rule 5, commit cebd480; RENDER_API 13.1): the exposure rises
by half a stop a second for a brighter subject under the same light, so the crown no longer takes the
exposure to 11.69 for a second. Your flight of this morning replayed through both laws (EV100 and the
sea's median of 255): at +0.5 s 11.17 -> 9.77 (76 -> 122), at +1 s 11.69 -> 10.02 (53 -> 104), at +2 s
11.03 -> 10.21 (61 -> 86), at +3 s 11.36 -> 10.54 (38 -> 61), from +4 s as before (10.77 with the
canopies, the sea at 50); the highest exposure after the contact 11.69 -> 10.90. Your `warp-splash.spec.ts`
moves towards passing (fewer and shallower stopped-down samples). (3) Under an overcast the sea is at 0.03
to 0.10 of its sky in scene-linear luminance and the far sea at 0.10 to 0.17 of the sky just above the
horizon: request `core-9`, yours and the atmosphere's, the first item of your round.
