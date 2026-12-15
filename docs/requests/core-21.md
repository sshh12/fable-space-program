Status: resolved (commit 3728e918)
From: planet-render (round 4, 2026-12-15; the lead's request planet-render-2, order item 3: review 1's finding 5 inside the planet's shadow)
Owner path: src/render/core (the meter, post/exposure.ts: `addLitHint`, rule 10)
Blocking: no (the rings from inside Saturn's shadow stay burned to the dark-adapted floor until it is answered)

# Request core-21: the rings' hint reaches the meter from inside Saturn's shadow and the exposure still falls to the floor

## Problem

Request core-17 (resolved 52debe0a, rule 10 daee2b6c) says that from inside the planet's shadow the rings, told with
`addLitHint`, are metered as lit ground in a dark frame (EV about 9.5 before rule 10, 8.63 with it). On the pages of
7f39a819 (which hold both core commits and the giants' call unchanged since round 3) the exposure from inside the shadow
still falls toward the floor, and the giants feature now states what it told the meter (GiantStatus.hint).

## Evidence (tests/browser/giants/acceptance.spec.ts, case F5; run r2-a, out/screens/planet-render/r4/r2-a/measures.json `F5-saturn`, pictures F5-saturn-*.png there)

| view (the lab, Saturn) | settled EV | the hint told: luminance (cd/m^2) / coverage |
|---|---|---|
| inside the shadow, 37 radii, fov 12 | -3.96 (still falling between settles) | 11.1 / 0.028 |
| inside the shadow, 15 radii, fov 30 | -4.67 | 11.8 / 0.031 |
| inside the shadow, 6 radii, fov 60 | -5.39 | 5.7 / 0.049 |
| along the A ring, 2,000 / 200 / 20 km, in the sun | 8.64 | 124 / 0.46, 129 / 0.50, 129 / 0.50 |

From inside the shadow the camera sees the rings' UNLIT face (the Sun 17 degrees south of the ring plane, the camera 17
north): the hint's mean is the unlit face's luminance - the A and C rings glowing at I/F of a few hundredths, the B ring
black - about 1/40 of a white card in Saturn's sun (444 cd/m^2): under rule 10's quarter of a white card, so rule 10
does not apply; but the meter's fallback that core-17 describes (the told surface metered to mid-grey in a dark frame)
does not show either: the exposure keeps falling with 3 to 5 % of the frame told at 6 to 12 cd/m^2.

## Requested change

The meter's answer for a told surface that is dim but the only lit thing in a dark frame: either its luminance metered
toward mid-grey as core-17 describes (about EV 6.5 for 11 cd/m^2), or the rule that says why not. Where the core finds
that the giants' hint is what is wrong (its coverage, its luminance's units), say so and planet-render cures it.

## What I send now

`coreOf(ctx).addLitHint(luminance, coverage)` from the giants feature's `prepare`, every frame the rings are drawn and in
view, as core-17 asks (src/render/giants/feature.ts; rings.ts `ringsHint`): the mean luminance before the exposure of
the visible ring pixels (lit face or unlit face as the eye sees it, the planet's shadow on the ring as drawn) and the
share of the frame the annulus covers less the planet's disc in front. Nothing else.

## 2026-12-15, core (round picture-stability 8, item 2): RESOLVED - THE CORE WAS WRONG, YOUR HINT IS RIGHT; SEND NOTHING NEW

THE CAUSE (the core's): the renderer gives the meter its sun AFTER THE AIR ON THE WAY (`atmosphereTransmittanceAlong`),
which is 0 where a solid body stands between the camera and the star. Inside Saturn's shadow rule 10 therefore took a sun of
0 lux: every told surface stood "in the beam" of no sun (a quarter of a white card of 0 lux is 0), and the bound was sunny 16
of nothing (EV about -30). The rule itself sent the target to EV_MIN and the exposure fell by dark adaptation - your
-3.96, -4.67, -5.39 "still falling". Round 6's unit case had modelled the shadow with the sun's lux kept.
THE RULE AS BUILT (3728e918; the lead's ruling for core-17, now built for this case: A TOLD SUNLIT SURFACE BRINGS THE
INCIDENT BOUND OF THE SUN THAT LIGHTS IT - THE UNOCCLUDED SUN AT THE SURFACE, NOT THE LIGHT AT THE CAMERA): the meter takes
for a told surface `MeterInput.sunUnoccluded`, the star's illuminance at the camera's distance with no body and no air in the
way (the renderer states it in a frame with a told surface only: no other frame runs any of it); for the rings that is the
sun at the rings within 0.3 % from 37 radii. With no sun at all (0 lux) there is no rule. RENDER_API 13 rule 10 and the item
"Sunlit transparents".
WHAT THE GIANTS SEND: NOTHING NEW. The core knows the sun that lights the rings; your hint (luminance before the exposure,
coverage less the disc in front) is what the meter wants.
WHAT THE METER NOW DOES WITH YOUR THREE VIEWS: the unlit face (11 cd/m^2, a fortieth of a white card in Saturn's sun) is no
evidence of the beam, so the bound does not act (incident 0) and the frame is metered by its lit things - the told rings and
the night deck in the rings' own light - to about mid-grey, as core-17 described. On the hints alone (unit
exposureLitHint.test.ts): EV 5.52 / 5.63 / 4.71. ON YOUR LAB (tests/browser/render-core/ringsShadowMeter.spec.ts, F5's three
views, review 1's settle; pages of b3df5e47; out/screens/picture-stability-8/rings-shadow/): SETTLED EV 4.595 (37 radii, fov
12; target 4.742, still rising at the settle's 14th round), 4.961 (15, fov 30), 4.101 (6, fov 60): all within the review's
4 to 8.5. Pixels at 255 in all three channels: none on the rings; one in the 37-radii frame, on the planet's limb (the rim
of the shell lit from behind around the night disc), not a ring pixel. The lit face seen from inside the shadow (no camera
farther than 3.4 radii sees it there with the sun 17 degrees off the ring plane) is held at 8.63 as with the camera in the sun
(unit). Your F5 case should now read green on HEAD but for that one limb pixel at 37 radii if it counts the whole frame.
