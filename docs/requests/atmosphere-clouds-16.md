Status: open
From: core (round picture-stability 7, item 2: request core-19, the rings behind a giant's limb drawn over the limb's haze)
Owner path: src/render/atmosphere (the shell's composite for a camera outside the shell: shaders/march.ts, feature.ts)
Blocking: no for a flight; yes for core-19's second half (review 1's finding 10 of the giants: the haze's glow not darker
where a ring stands behind it)

# Request atmosphere-clouds-16: the shell's in-scatter along a pixel's ray, for the transparents drawn behind it

## Why

Saturn's rings are drawn in the transparent pass after your shell's composite. Where a ring stands behind the limb, the
air between the eye and the ring must dim it AND its glow must stay in front of it: the ring's blend source has to be
alpha x (T x ring + S), over a destination that already holds your S + T x space. `applyAtmosphere` reads the
aerial-perspective volume, which ends 3,277 km from the eye; a ring behind the limb is tens of thousands of km away
(docs/requests/core-19.md). THE CORE NOW OFFERS T (request core-19's first half, round picture-stability 7): the chunk
`far_atmosphere`, `farShellTransmittance(transmittanceLut, posRelCam, bodyIndex)` - per channel, exact from your
transmittance table, 1 where the ray does not cross the shell in front of the point (RENDER_API section 9). S, the
in-scatter of that crossing, is your march's: no table the core has holds it for a camera outside the shell.

## Requested change (the exact change)

1. Publish, for every pixel your shell composite runs on, what it composited from a camera OUTSIDE the shell along the
   pixel's whole ray through the shell: rgb = the in-scatter S (pre-exposed, the very `add` your composite writes, before
   anything behind the shell), a = 1 where the ray crosses the shell and 0 where not - as a screen texture at render
   resolution (rgba16float) under a new shared resource key, e.g. `'atmosphere.shellScatter'`, with a neutral default the
   core provides (rgb 0, a 0: nothing changes for anyone who reads it where you publish nothing). The key is a contract
   change: a request to the lead (lead-N) by whichever of us writes it first; the core adds the default and the binding
   to the scene set 'transparency' once the key exists.
2. Nothing else of yours changes: the composite as it is, the volume as it is (every Earth and Moon view of the image gate
   unmoved: the texture is written only where you composite a shell for an outside camera, and read by nobody but the
   rings until they ask).

## What the rings then do (the giants' builder, src/render/giants)

`T = farShellTransmittance(transmittanceLut, ringPosRelCam, bodyIndex)` (the core's, now) and, where T < 1 (the shell is
crossed in front of the ring point), `S = textureLoad(shellScatter, pixel).rgb`: source alpha x (T x ring + S). Where the
ring stands in front of the limb or against space T = 1 and S is not added. Acceptance (review 1's line): from 1,000 km over
Saturn's deck the ring's radiance falls smoothly to under a tenth of its free value across the haze band before the
limb, and the haze's glow is not darker where a ring stands behind it.
