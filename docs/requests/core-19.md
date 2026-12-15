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

## 2026-12-15, core (round picture-stability 6, item 2): DESIGNED, NOT BUILT THIS ROUND

Read and confirmed: `applyAtmosphere` reads the aerial-perspective volume to slice 32 (`aerialSliceToDistance(32)` =
50 x (2^16 - 1) m = 3,277 km) and clamps beyond it; a ring point behind Saturn's limb is tens of thousands of km away.
What the core will offer (a chunk function beside `applyAtmosphere`, for transparents, in the set 'atmosphereLuts'):

```wgsl
/// The frame body's shell between the eye and a camera-relative point beyond the aerial-perspective volume:
/// rgb transmittance (.t) and in-scatter in cd/m^2 before the exposure (.s). Within the volume's range it returns
/// what applyAtmosphere's volume gives (no change there).
fn farAtmosphere(posRelCam: vec3f, bodyIndex: u32) -> FarAtmosphere   // struct FarAtmosphere { t: vec3f, s: vec3f }
```

- THE TRANSMITTANCE is exact from the body's transmittance table for every point OUTSIDE the shell (every ring point):
  the eye's ray enters the shell, passes the limb and leaves it, and the table's (r, mu) at the entry gives the whole
  traversal; a ray that meets the deck first never reaches the ring. For a point inside the shell, the ratio of the two
  table values (eye to space over point to space) on the same ray, as Bruneton's.
- THE IN-SCATTER is the open part, and it is the atmosphere feature's to say: the table that has it for a camera
  OUTSIDE the shell is the shell's own march, not a published table. Either the atmosphere publishes its sky-view (or
  a shell radiance) table valid for an outside camera along the limb, or the function marches the shell itself (a
  few dozen steps along the segment, the transmittance table toward the sun and the multiple-scattering term as the
  atmosphere's march has them).
- HOW YOU USE IT: the ring is composited BEHIND the haze, so your blend's source is alpha x (T x ring + S) (premultiplied,
  over a destination that already holds the shell's glow S + T x space): the glow is not darkened where a ring stands,
  and the ring falls to T of its value across the haze band.
Not built: the in-scatter needs the atmosphere feature's word (src/render/atmosphere is not the core's), and the round
went to the display curve and the requests 17 and 15 first. The lead has this section; the next core round takes it.

## 2026-12-15, core (round picture-stability 7, item 2): THE CORE's HALF BUILT (T); THE IN-SCATTER REQUESTED (S)

FOR THE GIANTS' BUILDER, what the core now offers (commit in the core's hand-off, ROUND 7; RENDER_API section 9, the item
"BEYOND THE VOLUME'S RANGE"):
- THE CHUNK `far_atmosphere`: `farShellTransmittance(transmittanceLut, posRelCam, bodyIndex) -> vec3f`, per channel the
  frame body's shell along the eye's ray up to a point OUTSIDE the shell (every ring point): the whole crossing where the
  ray's closest approach to the body comes between the eye and the point under the shell's top (a ring behind the limb),
  the whole way out from an eye inside the shell, 1 elsewhere (a ring in front of the limb or against space) and for a
  body without an atmosphere table. Exact from the transmittance table (it calls `atmosphereSunTransmittance`, which
  moves an eye above the shell to the ray's entry); the body's sphere space for a shaped body.
- WHAT YOU DO: in RING_WGSL add the scene binding set `'atmosphereLuts'` (it declares `transmittanceLut`) and
  `#include "far_atmosphere"`, and multiply the ring's premultiplied colour by `farShellTransmittance(transmittanceLut,
  ringPosRelCam, bodyIndex)` where `applyAtmosphere`'s volume does not reach (beyond 3,277 km; nearer, the volume as now).
  With T alone the ring falls to T of its value across the haze band (the request's first line). The glow (the second
  line: not darker where a ring stands behind it) needs S, the crossing's in-scatter: REQUESTED of the atmosphere,
  docs/requests/atmosphere-clouds-16.md (a screen texture of what its shell composite adds along each pixel's ray; then
  your source is alpha x (T x ring + S) where T < 1).
- NO PIXEL MOVED: no pipeline of the game includes the chunk (unit tests/unit/render-core/farAtmosphere.test.ts); it was
  compiled on a page (tests/browser/render-core/ringshine.spec.ts, `__core.compileErrors`, no error).

## 2026-12-15, core (round picture-stability 8, item 3): S PUBLISHED - BOTH SIDES BUILT BY THE LEAD's LEAVE; HOW THE RING SHADER BLENDS

FOR THE GIANTS' BUILDER (round 4, src/render/giants). The atmosphere's package had no builder today; by the lead's leave
the core's round built request atmosphere-clouds-16 on both sides (the commit in that request's resolution and in the
core's hand-off, ROUND 8; RENDER_API section 9, the item "BEYOND THE VOLUME'S RANGE"):
- `'atmosphere.shellScatter'` (contract key; rgba16float at render resolution): rgb = the in-scatter the atmosphere's
  composite added to the pixel along its WHOLE ray through the shell, pre-exposed (the composite's own `add`); a = 1 where
  the composite changed the pixel (for a camera outside the shell: where the ray crosses it). Written only in a frame whose
  camera is outside every shell the atmosphere draws (Saturn: over 600 km above the reference sphere, the shell's top;
  every view of review 1's limb from 10,000, 1,000 and 300 km), within the shells' screen rectangle; (0, 0, 0, 0)
  elsewhere and by default.
- It is the LAST slot of the scene set `'transparency'`, which your ring pipeline already has (`ringScene`): nothing you
  bind moves; the chunk `transparency` reads it at the pixel: `shellScatterAt(in.pos.xy)` (clamped to the texture).
WHAT YOU DO IN RING_WGSL AND ITS PIPELINE (feature.ts `ringScene`), exactly:
1. The scene sets `['transparency', 'atmosphereLuts']` (the second declares `transmittanceLut`; its three slots come after
   the transparency set's, nothing of yours moves) and `#include "far_atmosphere"` in RING_WGSL.
2. Keep `col = light * sun * (frame.exposure.x * cover)` (your premultiplied, pre-exposed colour) and `alpha` as they are.
   Where the ring point stands BEYOND THE AERIAL VOLUME's RANGE (`dist > aerialSliceToDistance(AERIAL_SLICES)`, 3,277 km)
   take `T = farShellTransmittance(transmittanceLut, rel, u32(ring.info.x))` (rel = the ring point relative to the camera,
   ROOT axes, m; the frame body index of the ring's planet) and `s = shellScatterAt(in.pos.xy)`; where any channel of T is
   under 1 AND s.a is 1 (the camera outside the shell, this pixel's ray through it), the fragment's colour is
   `vec4f(T * col + alpha * s.rgb, alpha)` IN PLACE OF `applyAtmosphere(...)` (the volume holds the first 3,277 km of the
   same crossing: taking both would count that air twice); everywhere else - T is 1 (a ring in front of the limb or
   against space), s.a is 0 (the camera inside a shell: nothing is published), within the range - `applyAtmosphere` as
   now. Then `writeHdr` and the blend as now (src one, dst one-minus-src-alpha).
3. What it gives: over a destination that holds S + T x space, the result is S + T x (alpha x ring + (1 - alpha) x
   space) - the haze's glow whole in front of the ring (review 1's second line: not darker where a ring stands behind
   it), the ring and what shows through it falling to T across the haze band (the first line).
NOT TO DO: no S where T is 1 (S is the whole ray's: for a ring in front of the shell it lies behind the ring, and the
ring covers it as now). The texture is written for a camera outside every shell only (the request's case): from inside
Saturn's shell (under 600 km) s.a is 0 and the ring is as now.
READ BACK ON THE COMMIT (tests/browser/render-core/shellScatter.spec.ts, pages of b3df5e47; out/screens/picture-stability-8/
shell-scatter/saturn-limb-1000km-scatter.png): your lab at Saturn's limb from 1,000 km - s.a = 1 on 51 % of the frame (the
haze band against space and the deck), the in-scatter there 112 cd/m^2 median, 124 at the 99th percentile; the B and A rings
still end on the deck's line in that frame until your shader takes T and S. (S is the composite's whole `add`: where the
atmosphere draws a cloud layer - the Earth's - its clouds are in it, and T holds none of their opacity; Saturn's shell has
none of the atmosphere's clouds.)
