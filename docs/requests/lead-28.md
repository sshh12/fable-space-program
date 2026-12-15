Status: resolved (commit cafdbc92; granted by the lead on 2026-12-15 - "add the one key yourself, with the comment as your request words it" - and built as designed below)
From: core (round picture-stability 6, item 2: request core-15's second half, the rings' shadow as a resource of the frame)
Owner path: src/core/contracts/render.ts (SharedResourceMap)
Blocking: yes for core-15's second half (the atmosphere's march and every forward-lit shader cannot see the rings' shadow until it is in); no for anything else of the round

## Problem
The rings' shadow is in the deferred lighting only (core-15, resolved in part at 3343f5cb): the normal optical depth of
each frame body's rings by radius is a texture the lighting stage owns (`lighting/deferred.ts`, `ringDepth`:
`r16float`, RING_DEPTH_WIDTH 512 x 1 x MAX_BODIES layers, RING_DEPTH_LEVELS 10 mips averaged in transmittance, from
`RingRenderDef.opticalDepth`), and `ringSunTransmittance` is a function in the lighting's own module. The giants'
builder asked for it as a resource every pass can read (the atmosphere feature's march over Saturn's deck, a
forward-lit shader on a craft). A pass reads a frame resource through `createSceneBindings` (src/render/core/
sceneBindings.ts), and every slot there is a `SharedResourceKey`: there is no key for this table.

## Requested change
One key in `SharedResourceMap` (additive):

```ts
/**
 * The frame bodies' rings: the NORMAL optical depth tau by radius, layer i = frame body i (r16float, 512 x 1 x
 * MAX_BODIES, a full mip chain along x whose mips average the transmittance exp(-tau), stored back as an optical
 * depth). Texel x of layer i is at radius inner + (x + 0.5) / 512 x (outer - inner) of BodyUniform.rings (x, y);
 * a body without rings has tau 0. Published by the core every frame from the definitions (RingRenderDef.opticalDepth);
 * neutral default 1 x 1 x 1, tau 0. Read it through the scene binding set 'rings' and the chunk 'rings'
 * (ringSunTransmittance); RENDER_API section 8.
 */
'rings.opticalDepth': GPUTextureView;
```

## What the core does once the key is in (designed, not built: it does not compile without the key)
- `resources.ts`: the neutral default (a 1 x 1 x 1 `r16float` 2d-array view, tau 0).
- The lighting stage publishes its `ringDepth` view under the key (the texture and its upload stay where they are).
- `sceneBindings.ts`: a set `'rings'` with the one slot `var ringDepthTex: texture_2d_array<f32>;`.
- The shader library: a chunk `'rings'` holding `ringSunTransmittance(posRelCam, sunDir) -> f32` exactly as the lighting
  has it today (it reads `frame` and `linearClamp`, and the includer's `ringDepthTex`); the deferred lighting includes it
  in place of its own copy (the same text: no pixel moves - the image gate compared).
- RENDER_API section 8: "The rings' shadow in a shader of your own" (the set, the chunk, the cost: one loop over the
  frame bodies, one sample per ringed body whose plane the sun ray crosses).
- Unit: the set's declaration and layout; the chunk's text equals the lighting's function; the twin (frame/math.ts)
  as today.
The atmosphere's march over Saturn (src/render/atmosphere, the atmosphere feature's) and the giants' forward shaders
then add the set and the include; that is theirs.
