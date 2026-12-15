Status: resolved (planet-render round 2 by the lead's leave, e26d09b7: BodyUniform.shape, bodyToSphere, nearestBody, the deferred lighting's upA / sunA, sunVisibility / shineVisibility and the CPU twins in the sphere space; image gate 30 of 33 on f4c167a4, every Earth and Moon view exact; docs/handoff/planet-render.md round 2 item 3. RENDER_API section 4 should name BodyUniform.shape, the lead's document)
From: planet-render (round 1, 2026-12-08)
Owner path: src/render/core (frame/uniforms.ts packBody; shaders/chunksFrame.ts nearestBody; shaders/chunksLighting.ts sunVisibility, shineVisibility, atmosphereSunTransmittance; lighting/deferred.ts the per-pixel body geometry; frame/math.ts their CPU twins)
Blocking: yes   (decisions P1 + P2 of planet-render round 1: the giants' decks are lit by the frame's one lighting; on an oblate deck that lighting's atmosphere lookups are wrong in latitude bands)

## Problem
The deferred lighting takes every pixel's geometry against the SPHERE of `BodyDef.radius` of its nearest body:
`r = length(pos - center)`, `up = rel / r`, `bodyRadius = center.w`, and from them the sun's transmittance
(`atmosphereSunTransmittance(lut, bi, r, muS)`), the sky irradiance (`skyIrradianceUvFromRMuS(max(r, rb), ...)`,
read only while `r < prevCenter.w`) and the body's own shadow (`sunVisibility`, the body as a sphere of
`center.w`). A giant's deck is the ellipsoid of `BodyDef.shape` (ARCHITECTURE 8.3; 18.6 as amended on
2026-12-08), and its shell is marched in the body's SPHERE SPACE (the atmosphere feature,
src/render/atmosphere/shape.ts): ROOT axes scaled by R / a across the spin axis and by R / c along it, which
maps the ellipsoid onto the sphere of R = `BodyDef.radius`. Measured against R instead, the deck is not on the
shell's ground: Jupiter's equator (a = 71,492 km) lies 1,581 km ABOVE R (69,911 km), outside the 300 km shell,
its poles (c = 66,854 km) 3,057 km BELOW it. So equatorward of about 30 degrees the core gives the deck the sun
UNATTENUATED and no sky light, poleward of about 34 degrees the ground-level transmittance and sky light, with a
step between (at noon the blue sunlight differs by 22 % across it; at low sun by much more). Saturn (+2,036 /
-3,868 km against a 600 km shell), Uranus (+197 / -389 km, shell 300 km) and Neptune (+142 / -281 km, shell
250 km) the same.

## Evidence
src/render/core/lighting/deferred.ts lines 503-511 (`r`, `s.up`, `bodyRadius`), 101-116 (sun term), 312-334
(ambient); src/render/core/shaders/chunksLighting.ts `sunVisibility` (297-309), `atmosphereSunTransmittance`
(444-462). The numbers above are BodyDef.radius and BodyDef.shape of data/defs/bodies/{jupiter,saturn,uranus,
neptune}.json against the shells' topAltitude in data/defs/render/<id>.atmosphere.json. The pictures of
planet-render round 1 (out/screens/planet-render/, docs/handoff/planet-render.md) show the deck lit this way;
their captions say so.

## Requested change
For a frame body with `BodyDef.shape`, take the pixel's body geometry in the body's sphere space, as the
atmosphere feature marches the shell (src/render/atmosphere/shape.ts is the CPU form):

1. `packBody` (frame/uniforms.ts): `BodyUniform.reserved0 = (R / a, R / c, 1, 0)` for a body with a shape,
   `(1, 1, 0, 0)` without (R = `BodyDef.radius`, a / c = `shape.equatorialRadius` / `polarRadius`). The spin axis
   is `fixedZ` already. Nothing else of the block changes; `center.w` stays R, `prevCenter.w` stays R + top.
2. A helper in the `frame` chunk, `bodyToSphere(i, v) -> vec3f`: `let z = fixedZ.xyz; let s = reserved0;
   let along = dot(v, z); return (v - z * along) * s.x + z * (along * s.y);` (identity when s.z == 0).
3. In the deferred lighting, for a pixel whose nearest body has a shape: `rel = bodyToSphere(bi, pos - center)`,
   `r = length(rel)`, `up_s = rel / r`, `sunDir_s = normalize(bodyToSphere(bi, sunDir))`, and `muS = dot(up_s,
   sunDir_s)` for `atmosphereSunTransmittance` and the sky irradiance lookup; `s.altitude = r - R`. The tilt of the
   sky irradiance and the BRDF keep the real normal `s.n` and the real `sunDir`; `s.up` (the ambient's tilt
   `0.5 + 0.5 dot(n, up)`) becomes the ellipsoid's normal direction, `normalize(bodyToSphere(bi, up_s))`.
4. `nearestBody`: the altitude of a shaped body is `length(bodyToSphere(i, pos - center)) - center.w` (the
   ellipsoid, not the sphere of R, decides which body a point is on).
5. `sunVisibility` / `shineVisibility` / `atmoSunVisibility`-style occluders: a shaped body occludes as the sphere
   R of its sphere space: take `toBody` and the light direction through `bodyToSphere` before the lens-area test
   (its angular radius and the separation in that space). Its penumbra is then the ellipsoid's within the
   distortion of the angles there (under 5 % on Saturn).
6. The CPU twins in frame/math.ts (`sunVisibilityAt`, `shineVisibleFraction`, the transmittance integral of
   `planetshineAt`'s far formula) the same way.

What must NOT change: every body without a shape (the Earth, the Moon, the 25 solid bodies) takes exactly the
arithmetic of today (branch on `reserved0.z`; the image gate's 33 checkpoints to the bit). The atmosphere tables
keep their parameterisation (they are the sphere space's: rb = `center.w`, rt = `prevCenter.w`).
