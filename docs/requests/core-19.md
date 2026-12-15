Status: open
From: planet-render (round 3; review 1's finding 10, the lead's ruling in docs/requests/planet-render-1.md, item 5)
Owner path: src/render/core/shaders/chunksLighting.ts (`applyAtmosphere`, the aerial-perspective volume), with the
atmosphere feature's shell (src/render/atmosphere)
Blocking: no for my items; yes for review 1's finding 10's line

## Problem
Where Saturn's rings pass behind the planet near its limb and the haze is more than a pixel thick, the B and A rings
keep their full colour through the whole haze band and end on a ruled line at the deck (Cassini's PIA11616,
"Atmospheric Distortion", shows the air dimming them). The rings take the air between eye and ring from
`applyAtmosphere` (src/render/giants/shaders.ts, RING_WGSL), which reads the aerial-perspective volume: 32 slices to
3,277 km from the eye (`aerialDistanceToSlice`, chunksLighting.ts:460, 749). The limb's air is tens of thousands of km
away: neither extinction nor in-scatter reaches a ring behind it, and the opaque ring then covers the shell's own glow,
which was drawn before it. TRACED (review 1), confirmed by reading the chunk.

## Evidence
docs/qa/v2/planet-render.review-1.md finding 10: `montage/zoom-r2-saturn-limb.png`, `montage/approach-saturn.png` (limb
views from 10,000, 1,000, 300 and 100 km) and `night-saturn.png` under out/scratch/planet-render-review-1/. Lab:
`/labs/giants/?giant=saturn&paused=1&alt=1000000&phase=45`.

## Requested change
For a transparent surface beyond the aerial-perspective volume's range, the transmittance and in-scatter of the
frame body's shell along the eye's ray up to that surface (the shell's own march, or its transmittance LUT on the ray's
segment through the shell, plus the in-scatter as the far path gives it): exposed to transparents as one function, so
that the giants' ring shader asks `applyAtmosphere`'s far counterpart with the ring point's distance and direction.
What must NOT change: anything within the volume's range (every Earth and Moon view of the image gate), the shell's
own picture. Acceptance (review 1's line): from 1,000 km over Saturn's deck, the ring's radiance falls smoothly to under
a tenth of its free value across the haze band before the deck's limb, and the haze's glow is not darker where a ring
stands behind it.
