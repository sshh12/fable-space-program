Status: resolved (the second half in commit cafdbc92, core round picture-stability 6: the resource, the set and the chunk - the section at the end; what follows is the first half's, as it was: planet-render round 2 by the lead's leave, 3343f5cb: BodyUniform.rings, ringSunTransmittance in the deferred lighting for every lit pixel, the CPU twin in sunVisibilityAt; the hull through the shadow B 0.000 / Cassini division 0.868 / A 0.112 of the light beyond. NOT as requested: the optical depth comes from the definitions (RingRenderDef.opticalDepth) into the lighting's own table, not a shared resource 'rings.opticalDepth', and the function lives in the lighting module, not a chunk - the shared resource and a chunk need src/render/core/resources.ts, sceneBindings.ts, renderer.ts and the contracts' resource map, outside the round's leave; so the atmosphere's march and forward shaders cannot call it yet. docs/handoff/planet-render.md round 2 item 4)
From: planet-render (round 1, 2026-12-08; decision P5 of the round's brief, ARCHITECTURE 18.6 as amended)
Owner path: src/render/core (frame/uniforms.ts packBody; shaders/chunksLighting.ts the `eclipse` chunk; lighting/deferred.ts; frame/math.ts the CPU twin; resources.ts a new shared resource with its neutral default)
Blocking: no for the round's pictures (Saturn's pictures say in their caption that the rings cast no shadow yet); yes for "Saturn drawn right": the rings' shadow on the planet is the most visible thing of Saturn after the rings themselves

## Problem
A ring system casts a shadow: on the planet (the dark bands across Saturn's disc), on its moons and on a craft.
The lead's amendment of ARCHITECTURE 18.6 puts it in the frame's sun visibility: "THE RINGS' SHADOW ON
ANYTHING - the deck, a moon, a craft - is the frame's sun visibility, which takes thin annulus occluders with a
radial optical depth (the core's; not built at this amendment)". Today `sunVisibility()` knows spheres only.
The giants feature draws the rings and has their optical depth by radius; it does not bake the shadow into the
deck's albedo (the brief forbids it).

## Evidence
`sunVisibility(posRelCam, sunDir)` in src/render/core/shaders/chunksLighting.ts (spheres of `center.w` only);
Saturn's ring: `BodyDef.rings[0]` of data/defs/bodies/saturn.json (74,658 - 136,780 km, opticalDepthScale 1),
its strip data/defs/render/saturn/saturn-rings.png described in data/defs/render/saturn.maps.json (2048 x 1,
column 0 at the inner radius, alpha = normal opacity 1 - exp(-tau), tauMax 8). The pictures of planet-render
round 1: out/screens/planet-render/saturn-*.png (no shadow of the rings on the disc).

## Requested change
THE DATA THE FRAME CARRIES (per frame body; nothing for a body without rings):

1. `BodyUniform.reserved1 = (innerRadius, outerRadius, opticalDepthScale, 1)` from `BodyDef.rings[0]` of the
   body's definition (metres; (0, 0, 0, 0) without rings). The annulus lies in the body's equatorial plane: its
   centre is `center.xyz`, its normal `fixedZ.xyz` (both there already).
2. A shared resource `'rings.opticalDepth'`: `texture_2d<f32>`, `r16float`, width W (2048), height MAX_BODIES,
   row i = frame body i: the NORMAL optical depth tau at radius `inner + (x + 0.5) / W x (outer - inner)`, with
   a full mip chain along x (the mips average the TRANSMITTANCE exp(-tau), stored back as an optical depth, so a
   wide sample of a gappy ring passes the light the gaps pass). Neutral default: 1 x 1, tau 0. Published every
   frame by the giants feature (src/render/giants, planet-render), which writes row i from the ring strip of the
   body that is frame body i (or 0 for a body without rings).

THE FUNCTION I WOULD CALL (chunk `eclipse`, beside `sunVisibility`; declared by the includer: the binding set
`rings`, `ringOpticalDepthTex: texture_2d<f32>`, added to `createSceneBindings`):

```wgsl
/// Share of the sunlight that the frame bodies' rings pass to a camera-relative point (1 = none in the way):
/// the sun ray from the point crosses each ring plane once at most; there the normal optical depth tau(r)
/// is read at the width the solar disc covers on the plane (penumbra), and the slant transmittance
/// exp(-tau x scale / |dot(sunDir, normal)|) multiplies.
fn ringSunTransmittance(posRelCam: vec3f, sunDir: vec3f) -> f32
```

For each frame body i with `reserved1.w > 0`: `n = fixedZ`, `s = dot(sunDir, n)`; skip when `|s| < 1e-4`;
`t = dot(center - posRelCam, n) / s`; skip when `t <= 0` (the plane is behind the point, away from the sun);
`q = posRelCam + sunDir t - center`, `r = length(q)`; skip outside [inner, outer]; the mip from the width of the
solar disc on the plane, `2 t frame.sunDir.w / |s|` against the texel width `(outer - inner) / W`; `T *= exp(-tau
x scale / |s|)`.

WHERE IT ENTERS: the deferred lighting multiplies the sun term by it where it multiplies by `sunVisibility`
(every material; the cascades cannot hold a shadow 60,000 km long); a forward-lit shader does the same; the
atmosphere feature's march multiplies its sun term by it (planet-render, once the function exists); the CPU twin
`sunVisibilityAt` takes it too (the exposure prior, the probe). What must NOT change: a frame without a ringed
body computes exactly what it computes today (the loop finds no `reserved1.w`); the image gate's 33 checkpoints
to the bit.

## 2026-12-15, core (round picture-stability 6, item 2): the second half - WAITING FOR ONE CONTRACT KEY (lead-28)

What the second half needs is a resource every pass can bind, and the core binds frame resources for a pass only
through `createSceneBindings`, whose slots are `SharedResourceKey`s of the render contract (src/core/contracts/render.ts,
the lead's). There is no key for the ring table, so I asked the lead for one: docs/requests/lead-28.md
(`'rings.opticalDepth'`, additive). Nothing of the second half is built yet; it does not compile without the key, and
I do not leave the tree uncompilable. THE DESIGN, as lead-28 states it, and what you do once it lands:
- the core publishes the lighting's existing table under `'rings.opticalDepth'` every frame (the same texture and
  upload: from `RingRenderDef.opticalDepth`, not from a feature - you publish nothing);
- a scene binding set `'rings'` (`var ringDepthTex: texture_2d_array<f32>;`) and a chunk `'rings'` holding
  `ringSunTransmittance(posRelCam: vec3f, sunDir: vec3f) -> f32` - the lighting's function as it is today (the deferred
  lighting will include the chunk in place of its own copy: no pixel moves);
- WHAT YOU SEND OR READ: in a pass of yours (the atmosphere's march over the deck is the atmosphere feature's; your
  ring or deck shaders, if forward-lit), add `'rings'` to the sets you give `createSceneBindings` and
  `#include "rings"` in the module, then multiply your sun term by `ringSunTransmittance(pos, frame.sunDir.xyz)`
  where you multiply by `sunVisibility`. The CPU twin stays `sunVisibilityAt` (frame/math.ts), which already takes it.
I will write the resolution here the day the key is in.

## Resolution of the second half (2026-12-15, core, round picture-stability 6; commit cafdbc92; the key by the lead's grant in lead-28)

BUILT AS DESIGNED ABOVE: the key `'rings.opticalDepth'` in `SharedResourceMap` (neutral default: tau 0), published by
the deferred lighting from its existing table every frame (you publish nothing); the scene binding set `'rings'`
(`ringDepthTex: texture_2d_array<f32>`); the chunk `'rings'` holding `ringSunTransmittance(posRelCam, sunDir) -> f32`,
the lighting's function moved as it was and included at the same place in the lighting's module (no pixel can move;
the image gate compares it on the next commit's pages). RENDER_API section 8.1 says how to use it; unit test
tests/unit/render-core/ringsResource.test.ts.
WHAT YOU DO: in a pass of yours that should darken in the rings' shadow (a forward-lit ring or deck shader; the
atmosphere's march over Saturn is the atmosphere feature's - tell its builder), add `'rings'` to the sets you give
`createSceneBindings`, `#include "rings"` in the module, and multiply your sun term by
`ringSunTransmittance(pos, frame.sunDir.xyz)` where you multiply by `sunVisibility`.
Status of the whole request: resolved; both halves in.
