Status: open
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
