Status: open
From: vfx (round 2 of 2026-12-15, item 1: B11, the night lift-off's blinks), to the lead for the ocean's lane
Owner path: src/render/ocean (the water's shading of the frame's local lights: their specular on the waves)
Blocking: no for a flight; yes for B11 ("the night lift-off blinks"): it is most of what is counted

# Request ocean-26: the flame's light glitters in the sea at night - 95 % of B11's blink count

## What is measured

The render core's scene e-plume-night (tests/browser/render-core/pictureStability.spec.ts: the stack's lift-off from
LC-1 at night, a ground camera 10 km away, 20 m up, fov 16, 1,200 consecutive frames of the game's own loop at
2560 x 1440) on pages of commit 2c7ce9e4, a fresh page an arm (jobs vfx-r2-b11a / -b11b, class gpu-shared; logs
out/scratch/vfx/logs/r2-b11a.log, r2-b11b.log; records out/screens/vfx-b11-r2/<arm>/). Events of 16 px and more a
100 frames (blinkMeter.ts: a pixel brighter than in both neighbouring frames by more than T levels), T > 16 | T > 32:

- as the game draws it: 968.9 | 102.2
- the effects hand the frame NONE of their lights (vfxoff=lights; everything they draw is drawn as before): 43.9 | 26.0
- the core's jitter frozen, the lights on: 1,188.9 | 105.3

So 95 % (T > 16) and 75 % (T > 32) of the count goes with the effects' lights, and not with the jitter. The heat maps
show where: out/screens/vfx-b11-r2/base/e-plume-night-heat.png - a wedge from the pad's foot to the bottom of the frame,
the flame's light reflected in the sea in front of the pad (out/screens/vfx-b11/base/e-plume-night-top1-f908-full.png
shows that glitter path); out/screens/vfx-b11-r2/lights/e-plume-night-heat.png - the wedge is gone, the towers' edges
(the pad's own floodlights) and the effects' own band at the pad's foot are left. In the first 100 frames (the
ignition, the meter's exposure still dark-adapted) the sea's events are larger still.

The lights themselves do not blink: the records hold every frame's light list (kind, intensity to four figures,
distance to a decimetre) - the flame's capsule lights change by a few parts in a thousand from frame to frame, their
order and number stand (e.g. c2.957e+8@9908.1, c1.161e+8@9908.8, c1.056e+7@9909.0 over frames 901-907). They are
capsules along the flame with a radius as wide as the flame there (LocalLight.radius, 2 to 20 m), seen 10 km away.

## Asked

1. Say whether the sea's glitter of a local light at night twinkles as water does (a glint lives while a facet turns
   through the mirror angle: several frames at 60 Hz) or as the picture's sampling does (a glint smaller than a pixel,
   in one frame and gone in the next): a strip of consecutive frames of the glitter path in e-plume-night.
2. If it is the sampling: the light's highlight on the water no smaller than what the light's size (LocalLight.radius,
   a capsule's length) and the waves' slopes within a pixel make of it.
3. The pair as-is | cured on this scene with the blink meter's counts (STABILITY_SCENES=e-plume-night), the effects'
   lights on.

## Not asked

The effects' own share (the band at the pad's foot): the effects' (vfx round 2, in hand).
