# Render core API

For authors of `RenderFeature`s (terrain, atmosphere, sky, ocean, vehicle, cockpit, vfx, map/UI overlays)
and of lab pages. The contracts are `src/core/contracts/render.ts`; this file documents what the render
core (`src/render/core`) adds to them: exact WGSL layouts, bind group 0, shader chunks, the rules of every
hook, the mesh system, the lab app and the photometric conventions.

Import only from `@/render/core` (engine code) and `@/render/core/lab` (lab pages and specs).

```ts
import { coreOf, createRenderer, instanceInFrame, type CoreRenderer } from '@/render/core';
import { createLabApp, createLabPlanetFeature } from '@/render/core/lab';
```

Contents: 1 Quick start · 2 Frame graph and hook rules · 3 Bind groups · 4 Frame uniforms (group 0) ·
5 Shader library and chunks · 6 G-buffer · 7 Lighting inputs (what to publish) · 8 Sun shadows ·
9 Transparents · 10 Mesh system · 11 Utilities (`coreOf`) · 12 Photometric conventions · 13 Exposure,
TAA, governor · 14 Perf and attribution · 15 Lab app · 16 Checklist · 17 Recipes · 18 Changes in wave 2 ·
19 Additions of sub-wave 3.2 · 20 Quality settings (wave 4.1) · 21 Presentable vehicles (wave 4.1)

---

## 1. Quick start: a feature

```ts
export function createMyFeature(): RenderFeature {
  let ctx: RenderContext, batch: MeshBatch, model: ModelHandle;
  return {
    id: 'my-feature',                       // unique; prefix of your pass names and perf rows
    order: 0,                               // ascending within each hook, ties in registration order
    init(c) {
      ctx = c;
      const core = coreOf(c);               // helpers beyond the contract (section 11)
      batch = core.meshes.createBatch('my-feature');
      model = core.meshes.createModel(myModelData);
    },
    prepare(frame) {                        // CPU only: culling, uploads, frame.lights.push(...)
      batch.begin(frame);
      const v = frame.vesselPose(frame.snapshot.activeVesselId)!;
      batch.add(model, instanceInFrame(v, { x: 0, y: 0, z: 0 }, null, { bodyFixed: false }));
      batch.finish();
    },
    drawGBuffer(_frame, pass) { batch.drawGBuffer(pass); },
    drawShadow(_frame, pass, cascade) { batch.drawShadow(pass, cascade); },
    isIdle: () => coreOf(ctx).meshes.isIdle(),
  };
}
```

A lab page for it is section 15.

---

## 2. Frame graph and hook rules

`renderer.render(snapshot, camera, observers, realDt)` runs, in this order (ARCHITECTURE 10.0). In every
core-owned pass the core has already called `pass.setBindGroup(0, frame.frameBindGroup)`.

| # | Stage | Hook | Attachments / what you may sample |
|---|---|---|---|
| 0 | CPU | `prepare(frame)` | No GPU pass. Upload buffers, register `frame.lights`, call `setCloudShadowParams`. Frame uniforms are written AFTER all `prepare` hooks. |
| 1 | compute | `compute(frame, encoder)` | Your own compute/render passes. `scene.*` copies still hold the PREVIOUS frame. |
| 2 | sun shadows | `drawShadow(frame, pass, cascade)` | Once per cascade that is re-rendered this frame. Depth-only: `depth32float` layer, cleared to 1, compare `less` (standard Z, 0 at the sun side). The core has bound group 1 = cascade matrix (chunk `shadow_pass`). Rules in section 8. |
| 3 | G-buffer | `drawGBuffer(frame, pass)` | Colour: RT0 albedo `rgba8unorm-srgb`, RT1 normal `rg16float`, RT2 material `rgba8unorm`, RT3 velocity `rg16float`, RT4 extra `rgba8unorm`, RT5 emissive `rgba16float`. Depth `depth32float` writable, compare `greater`, cleared to 0. Use `GBufferOut` / `gbufferPack` (section 6). |
| 3a | copy | core | depth -> `'scene.depthOpaque'` |
| 4 | AO, contact shadows, deferred lighting | core | Writes the HDR target (`rgba16float`): lit colour + RT5 emissive, through `writeHdr`. |
| 4a | copy | core | HDR -> `'scene.colorCopy'`, only if a registered feature lists it in `requires`. |
| 5 | forward water | `drawWater(frame, pass)` | Colour: target 0 = HDR (blending allowed), target 1 = RT3 velocity. Depth writable, compare `greater-equal`. Sample the seabed from `'scene.depthOpaque'` and `'scene.colorCopy'`; the G-buffer inputs of the pixel underneath (far sheet or seabed) from `'gbuffer.albedo'` / `'gbuffer.normal'` / `'gbuffer.material'` (section 6). The pass is skipped when no feature has `drawWater`. |
| 5a | copy | core | depth -> `'scene.depth'`; 2 x 2 min/max -> `'scene.depthHalf'` (`rg32float`, r = farthest = min, g = nearest = max) |
| 6 | background | `drawBackground(frame, pass)` | Colour: HDR. Depth read-only; use compare `equal` with clip z = 0 so only sky pixels (depth == 0) are written. |
| 7 | atmosphere + clouds | `compositeAtmosphere(frame, encoder, hdrTarget)` | Your own passes; the last one blends into `hdrTarget` (loadOp `load`). May sample `'scene.depth'`, `'scene.depthHalf'`. Publish `'atmosphere.aerialPerspective'`, `'clouds.screen'`, `'clouds.depth'`. |
| 8 | offscreen transparents | `preTransparent(frame, encoder)` | Your own passes into your own targets (half-resolution volumes). Read `'scene.depth'` / `'scene.depthHalf'`. Never touch the HDR target. |
| 8a | copy | core | HDR -> `'scene.colorCopyTransparent'`, only if required. |
| 8b | exposure histogram | core | Of the HDR target as it is HERE: opaque geometry, water, atmosphere and clouds. What `drawTransparent` adds is not metered (section 13). |
| 9 | transparents | `drawTransparent(frame, pass)` | Colour: HDR with blending (premultiplied: `one`, `one-minus-src-alpha`; or dual-source). Depth read-only (`depthWriteEnabled: false`), compare `greater-equal`. Every fragment goes through `applyAtmosphere()` (section 9). |
| 10 | TAA / TAAU, bloom, tonemap | core | Dynamic resolution on GPU time; inputs sanitised. |
| 11 | LDR overlay | `drawOverlay(frame, pass)` | Colour: the canvas (`ctx.canvasFormat`), display resolution, sRGB-encoded values, no depth. Drawn after the tonemap in the same pass. |

Rules that hold everywhere:

- **Never bind a live attachment for sampling.** Depth and colour are sampled through the published copies
  only (`ctx.resources.get('scene.depth')` etc., or the binding sets of section 11). WebGPU rejects the
  pass otherwise.
- **Every HDR write goes through `writeHdr()`** (chunk `frame`): NaN and negatives to 0, clamp to
  `HDR_MAX` = 60000. Emissive in the G-buffer included (`gbufferPack` does it).
- `scene.depthOpaque` is valid from lighting to the end of the frame; `scene.depth` and `scene.depthHalf`
  from `drawBackground` on; in `prepare` / `compute` they hold the previous frame.
- Colour copies exist only when some registered feature has `requires: ['scene.colorCopy']` (or
  `'scene.colorCopyTransparent'`); otherwise the key returns a 1 x 1 black default.
- `'gbuffer.albedo'`, `'gbuffer.normal'` and `'gbuffer.material'` are the live RT0 / RT1 / RT2 of this frame
  (no copy). They may be read in every hook from `drawWater` on, where they are not attachments. **Never set
  a bind group that contains them inside `drawGBuffer`** (also not one that no draw uses): keep them in a
  bind group of their own.
- Pipelines must match the attachment formats of the pass exactly (all six targets in `drawGBuffer`, two in
  `drawWater`, one elsewhere) and the depth format `depth32float`.
- If you change the scissor rect or viewport inside a core-owned pass, restore the full target before
  returning (other features draw after you).
- Resolution: `frame.renderSize` is the internal resolution (all scene targets and copies), `frame.displaySize`
  the canvas. Internal resolution changes at run time (dynamic resolution): rebuild bind groups when
  `ctx.resources.version(key)` changes and size your own targets with `core.createTarget` (section 11).
- `ctx.resources.publish(key, value)` bumps the version only when `value` is a different object than the
  current one, so publishing the same view every frame is free.

---

## 3. Bind groups

`maxBindGroups` is 4. The plan:

| Group | Owner | Content |
|---|---|---|
| 0 | core, always | frame uniforms, shared samplers, blue noise (`ctx.frameBindGroupLayout`, `frame.frameBindGroup`); section 4 |
| 1 | the pass | In `drawShadow`: the core's cascade group (`coreOf(ctx).shadowPassLayout`, chunk `shadow_pass`), already bound. In every other hook: yours; put SharedResources here with `createSceneBindings` (shadow maps, LUTs, scene copies; section 11) |
| 2 | material | yours |
| 3 | object / instances | yours |

The core mesh system uses: G-buffer 0 frame / 1 instances / 2 material; shadow 0 frame / 1 cascade / 2 instances.

---

## 4. Frame uniforms (bind group 0)

`#include "frame"` declares everything below. Layout (every member is a `vec4` or `mat4x4`, 2768 bytes).

```wgsl
struct BodyUniform {      // 256 bytes; frame.bodies[i] <-> FrameContext.bodies[i] (the frame's bodies: the focus system by role, see below)
  center: vec4f,          // xyz = body centre relative to the camera (ROOT axes, m), w = reference radius (m)
  prevCenter: vec4f,      // xyz = centre relative to the PREVIOUS camera, w = atmosphere top radius (0 = none)
  cameraUp: vec4f,        // xyz = unit vector centre -> camera, w = camera distance from the centre (m)
  sunDir: vec4f,          // xyz = unit direction body -> star (ROOT), w = camera altitude above the radius (m, from f64)
  fixedX: vec4f,          // xyz = body-fixed +X in ROOT axes, w = atmosphere LUT layer (-1 = none)
  fixedY: vec4f,          // xyz = body-fixed +Y, w = sea-level radius (0 = no ocean)
  fixedZ: vec4f,          // xyz = body-fixed +Z (spin axis), w = flags BODY_FLAG_* as a float
  meanColor: vec4f,       // rgb = BodyDef.render.meanColor, a = geometricAlbedo
  hapke: vec4f,           // b0, hS, bP, cP
  ocean: vec4f,           // rgb = absorption per metre, a = wind speed at 10 m (m/s)
  rayleigh: vec4f,        // rgb = scattering per metre, a = scale height (m)
  mie: vec4f,             // scattering, absorption (per metre), scale height (m), phase g
  ozone: vec4f,           // rgb = absorption per metre, a = layer centre altitude (m)
  misc: vec4f,            // ozone half width (m), ground albedo, cloud bottom radius, cloud top radius (0 = no clouds)
  reserved0: vec4f, reserved1: vec4f,
}
struct LightUniform { posRange: vec4f, endKind: vec4f, intensity: vec4f, shape: vec4f }   // FrameContext.lights[i] (layout in chunksFrame.ts); evaluate with localLightSample() (chunk local_lights)
struct ShineLight { dir: vec4f, illuminance: vec4f }                         // planetshine, section 7 (dir.w = shining body's frame index, illuminance.a = its angular radius)

struct FrameUniforms {
  view: mat4x4f,               // ROOT axes -> view, rotation only (the eye is the origin)
  proj: mat4x4f,               // reversed-Z infinite, WITH TAA jitter
  projUnjittered: mat4x4f,
  viewProj: mat4x4f,           // proj * view: rasterise with this
  viewProjUnjittered: mat4x4f, // motion vectors: current position
  prevViewProj: mat4x4f,       // motion vectors: apply to the position relative to the PREVIOUS eye
  cameraRight: vec4f,          // xyz (ROOT), w = tan(fovX / 2)
  cameraUp: vec4f,             // xyz, w = tan(fovY / 2)
  cameraForward: vec4f,        // xyz, w = near plane (0.05 m)
  prevEyeOffset: vec4f,        // xyz = previous eye - current eye (m)
  renderSize: vec4f,           // w, h, 1/w, 1/h (internal resolution)
  displaySize: vec4f,          // w, h, 1/w, 1/h (canvas)
  jitter: vec4f,               // xy = jitter in render px, zw = in NDC (already inside proj)
  lensShift: vec4f,            // xy = CameraState.lensShift in NDC (already inside proj and projUnjittered), zw = 0; section 19.5
  time: vec4f,                 // realTime (s), realDt (s), frameIndex, animate (1 / 0)
  exposure: vec4f,             // exposure, ev100, qualityScale, renderScale
  sunDir: vec4f,               // xyz = unit direction to the star at the camera, w = angular radius (rad)
  sunIlluminance: vec4f,       // rgb = colour x illuminance at the camera (lux, unoccluded), a = lux
  misc: vec4f,                 // x = map fill light, y = sun visibility at the camera, zw = blue-noise offset
  counts: vec4u,               // x = bodies, y = lights, z = frame index, w = star body index (0xffffffff = none)
  cloudNear0: vec4f, cloudNear1: vec4f, cloudNear2: vec4f, cloudFar: vec4f,   // setCloudShadowParams, section 7
  bodies: array<BodyUniform, 4>,
  shine: array<ShineLight, 10>,       // receiver r (frame body index, or 4 = free space) owns entries 2r and 2r+1
  lights: array<LightUniform, 16>,
}
@group(0) @binding(0) var<uniform> frame: FrameUniforms;
@group(0) @binding(1) var linearClamp: sampler;                // trilinear, clamp
@group(0) @binding(2) var linearRepeat: sampler;               // trilinear, repeat
@group(0) @binding(3) var nearestClamp: sampler;               // non-filtering (depth textures, integer lookups)
@group(0) @binding(4) var shadowCompare: sampler_comparison;   // 'less-equal', linear
@group(0) @binding(5) var blueNoiseTex: texture_2d<f32>;       // 64 x 64 rgba8unorm, 4 decorrelated channels
@group(0) @binding(6) var anisoRepeat: sampler;                // trilinear, 8x anisotropic, repeat (fragment stage only)
```

TypeScript mirror: `FRAME_UNIFORM_OFFSET` / `FRAME_UNIFORM_FLOATS` (`frame/uniforms.ts`). `BODY_FLAG` =
`{ star: 1, atmosphere: 2, ocean: 4, hapke: 8, terrain: 16 }`. At most 4 bodies and 16 lights reach the
shaders (`MAX_BODIES`, `MAX_LIGHTS`). `FrameContext.bodies` is THE FRAME'S BODIES, not every snapshot body
(since 0ea4e4e2): the focus system chosen by role - the body of `snapshot.frame.origin`, its ancestors up to
the root (the star among them) and the origin body's attractor children - at most `MAX_BODIES`, in the order
of their ids, so that the list is the same on any body library (on the three-body library: `earth, moon,
sun` with the origin at the Earth and at the Moon). When more qualify, the origin's body and the star are
kept and the rest are taken by apparent angular radius at the camera (provisional: planet-render owns the
general design). The shine's sources and the occluders of the sun's visibility are the same focus system.
A feature that wants every body of the snapshot (the sky's far images do) walks `frame.snapshot.bodies` and
asks `frame.bodyPose(id)`; an index into `frame.bodies` is found by id every frame and may be absent.

Functions of the `frame` chunk:

| Function | Use |
|---|---|
| `writeHdr(rgb) -> vec3f`, `writeHdr4(rgba)` | mandatory clamp of every HDR write |
| `viewRay(uv) -> vec3f` | unnormalised camera-relative ray through a pixel centre (unit component along the view axis), jitter removed |
| `viewZFromDepth(d)`, `positionFromDepth(uv, d)` | reversed-Z depth -> metres along the view axis / camera-relative position |
| `projectToUv(posRelCam) -> vec4f` | xy = screen UV (y down, unjittered), z = depth, w = clip w |
| `velocityFromClip(currClipUnjittered, prevClip) -> vec2f` | RT3 value |
| `blueNoise(pixel: vec2u) -> vec4f` | 4 blue-noise values in [0, 1); re-offset per frame only while `frame.time.w == 1` |
| `nearestBody(posRelCam) -> i32`, `bodyFlags(i)`, `rootToFixed(i, v)` | body helpers |
| `luminance(rgb)`, `sq(x)`, `saturate3(v)` | small helpers; `PI`, `TWO_PI`, `HDR_MAX`, `NEAR_PLANE` constants |

UV convention: `uv = (0, 0)` is the top-left corner of the target; `ndc = (uv.x * 2 - 1, 1 - uv.y * 2)`.

### Precision rules (ARCHITECTURE section 4)

- World space on the GPU is **camera-relative with ROOT axes**. Compute `object - eye` in float64 on the CPU
  (`FrameContext.bodyPose(id)`, `vesselPose(id)`, or your own float64 maths), narrow to float32, add small
  local offsets in the shader. Clip position = `frame.viewProj * vec4f(posRelCam, 1)`.
- `prev*` values in `BodyPose` / `VesselPose` are relative to the **previous** eye, so
  `prevClip = frame.prevViewProj * vec4f(prevPosRelPrevEye, 1)` is exact under body rotation and orbital
  motion. For a point static in a body frame: `prev = prevCenterRelCam + rotate(prevQFixedToRoot, pFixed)`.
- A fullscreen pass that needs the previous position of a body-fixed point computes, per frame in float64,
  `dM = Rprev * R^T - I` and `t = prevCenter - Rprev * R^T * center` and uses `prev = p + dM * p + t`
  (see `lab/labPlanet.ts`).
- Depth is reversed-Z, infinite far: `depth = 0.05 / viewZ`, sky is exactly 0, compare `greater`.
- For bodies use `BodyUniform.cameraUp.w` (camera radius) and `sunDir.w` (camera altitude, from float64)
  instead of `length(center) - radius`, and the cancellation-free forms `altitudeAt` (chunk
  `atmosphere_common`) and `hitSphere` (`lab/labPlanet.ts`).

---

## 5. Shader library and chunks

`ctx.shaders.register(name, wgsl)` adds or REPLACES a chunk; `ctx.shaders.createModule(label, wgsl)` expands
`#include "name"` lines (each chunk at most once per module, nested includes allowed) and compiles.
Compile errors go to `window.__test.errors` with the expanded line. Pipelines built through
`coreOf(ctx).shaders.tracked(() => ...)` or `coreOf(ctx).fullscreenPipeline(...)` are rebuilt automatically
when a chunk they included is registered again (call `.get()` each frame to obtain the current pipeline).

| Chunk | Provides | Needs declared by the includer |
|---|---|---|
| `frame` | section 4 | - |
| `fullscreen` | `FullscreenOut { position, uv }`, `fullscreenVs` (draw 3 vertices) | - |
| `hash` | `HASH_WGSL` from `src/core`: `hash_u32`, `hash4`, `hash_to_unit` (bit-identical to TS) | - |
| `noise` | `valueNoise3`, `gradientNoise3`, `fbm3`, `interleavedGradientNoise` (includes `hash`) | - |
| `gbuffer` | section 6 | `frame` |
| `brdf` | `Surface`, `AmbientInput`, GGX isotropic + anisotropic (height-correlated Smith), Burley, multiscatter compensation, clearcoat, cloth sheen / translucency: `brdfStandardDirect/Ambient`, `brdfClothDirect/Ambient`, `D_GGX`, `V_SmithGGXCorrelated`, `D_GGX_Anisotropic`, `V_SmithGGXCorrelated_Anisotropic`, `F_Schlick`, `Fd_Burley`, `envBrdfApprox`, `energyCompensation`, `ggxAlpha` | - (includes `frame`, `gbuffer`) |
| `brdf_terrain` (overridable) | `brdfTerrainDirect`, `brdfTerrainAmbient` | `brdf` |
| `brdf_regolith` (overridable) | `brdfRegolithDirect`, `brdfRegolithAmbient`, `hapke`, `hapkeW` | `brdf`, `hapkeLut: texture_2d<f32>` |
| `brdf_water` (overridable) | `brdfWaterDirect`, `brdfWaterAmbient`, `waterAlpha`, `waterBodyColor` | `brdf` |
| `eclipse` | `discVisibleFraction(rs, ro, d)`, `sunVisibility(posRelCam, sunDir)` | - |
| `atmosphere_common` | `altitudeAt`, `transmittanceUvFromRMu` / `rMuFromTransmittanceUv`, `skyIrradianceUvFromRMuS` / `rMuSFromSkyIrradianceUv`, `skyViewUv`, `aerialSliceToDistance` / `aerialDistanceToSlice`, `atmosphereSunTransmittance(lut, bodyIndex, r, mu)` | - |
| `shadows` | `ShadowUniforms`, `sampleSunShadow(posRelCam, n, pixel)`, `sampleSunShadowSoft(posRelCam, n, pixel, softRadiusM)`, `sampleSunShadowHard(posRelCam, n)`, `shadowCascadeIndex(posRelCam)` | `shadowCascades`, `shadowU` (binding set `shadow`) |
| `shadow_pass` | `ShadowPassUniforms`, `shadowPass` at `@group(1) @binding(0)` | - |
| `cloud_shadow` | `cloudLight(pos, bodyIndex, up, r, sunDir) -> vec2f`: what the clouds leave of the sun's illuminance at a camera-relative point, x = the share in the direct beam, y = the share that arrives at all (beam + diffusely through the cloud; y - x is white light from the cloud base) (near map, depth-resolved; coverage map beyond). `cloudShadow(...) -> f32` = its y, for a shader that lights with one factor on the sun. What the deferred lighting uses; use it in every forward-lit shader instead of sampling `'clouds.shadowMap'` yourself | `cloudShadowMapTex`, `cloudCoverageMapTex` (binding set `cloudShadow`) |
| `transparency` | `applyAtmosphere(uv, distance, colour, alpha)` | `aerialPerspectiveTex`, `cloudsScreenTex`, `cloudsDepthTex`, `aerialTransmittanceTex` (binding set `transparency`) |
| `upsample` | `upsampleDepthAware(src, depthHalf, uv, fullDepth, useNearest)` | - |

### Pipelines created ahead (`shaders.warm`)

`device.createRenderPipeline` returns at once, but the GPU process compiles the pipeline on its main thread
when the command reaches it, one pipeline after the other, and everything behind it in the queue waits: the
frames, the uploads, the read-backs. On the pad the game created some eighty pipelines that way while it
started; the queue took 18 s to drain (the loading screen's "shader modules compiled" row, 2.1 s to 20.4 s
after navigation, 2026-11-12) and the first frame stood for 4.3 s inside the first hook that wrote to the
queue. `createRenderPipelineAsync` compiles on the browser's worker threads, several at a time, and leaves
the queue free. `coreOf(ctx).shaders.warm(items)` gets a tracked item's pipelines created that way without
changing the item (request `app-integration-11`):

```ts
// end of init(), where `a.get(); b.get(); c.get();` stood:
await coreOf(ctx).shaders.warm([a, b, c]);
```

- `items` are what `shaders.tracked(...)` and `fullscreenPipeline(...)` return. For each one that is not
  built, its build is run once without keeping the result, with `device.createRenderPipeline` and
  `createComputePipeline` replaced for the length of that call by functions that start the asynchronous
  creation of the same descriptor. When all of them exist (every item's pipelines in parallel), the items are
  built by their ordinary `get()`, whose synchronous creations the device answers from its cache. `get()`
  returns what it would have returned without `warm`; an item that is built costs nothing.
- A build must be repeatable (it is: it runs again whenever one of its chunks is replaced) and must not
  depend on anything but shader modules, layouts and the descriptor. A build that reads from a pipeline it
  has just created (`getBindGroupLayout`) is run again when that pipeline exists; a chunk replaced while
  the pipelines are being created (another feature's `init`) is followed AT ONCE: the creation of the new
  source begins at the registration, beside the stale one (which the browser cannot take back); the stale
  one is not waited for, no longer counts as outstanding, and its result is dropped (request `core-11`: it
  was waited for, and the cold start had the lighting created twice, one behind the other).
- Errors arrive where they did: an asynchronous creation that fails is left to `get()`, a build that throws
  makes `warm` reject with that error.
- Awaited at the end of `init` it keeps the order you had (the pipelines exist when `init` returns). Started
  earlier and awaited at the end, it runs beside the rest of your `init`:
  `const ahead = shaders.warm([a, b]); ...; await ahead;`. Not awaited at all it is still correct (a `get()`
  that comes first builds synchronously, as before), and `renderer.warm()` waits for it.
- `shaders.pendingCompilations()` and `compilations()` count pipelines that are being created ahead, so a
  loading screen that waits for 0 waits for them, and `renderer.isIdle()` is false meanwhile.
- A pipeline that is not created through a tracked item is wrapped in one:
  `const p = shaders.tracked(() => device.createRenderPipeline({...})); await shaders.warm([p]);` and
  `p.get()` where the pipeline was used. Pipelines with `layout: 'auto'` are answered from the cache as well
  (measured: 3 ms left for six of them against 0.6 ms with explicit layouts).

The core creates its own pipelines this way: tone map, AO, TAA, bloom, the exposure histogram, the half
depth and the mesh system's G-buffer and shadow pipelines from `createRenderer` on (not awaited: your
features start meanwhile), the lighting pipeline after every `addFeature` (it includes the BRDF chunks that
features replace). `await renderer.warm()` after the last `addFeature` resolves when all of that and
everything the features started exists: the first frame then compiles nothing of it (`createLabApp` does
this). `RendererOptions.pipelineWarm: false`, or `warm=0` in the address of any page, switches the creation
ahead off (every pipeline is compiled where it is first needed, as before): for comparison, and to rule the
asynchronous compiles out when a driver misbehaves.

**A host that starts features side by side** (the app's first stage; request `core-11`) says so, because the
lighting's pipeline takes the browser seconds and must be created once:

```ts
renderer.stageBegins();                    // before the stage's first addFeature
const starts = features.map((f) => renderer.addFeature(f));   // side by side
renderer.stageRegistered();                // when every feature that replaces a default chunk has registered its own
await Promise.all(starts);
await renderer.warm();                     // waits for all of it, as before (and ends a stage that was not ended)
```

Between the two calls a pipeline that includes a DEFAULT chunk of the core - `brdf_terrain`, `brdf_regolith`,
`brdf_water`, which the terrain's and the ocean's features replace in their `init`
(`CoreShaderLibrary.declareDefaults`) - is only noted: `shaders.warm` creates nothing for it
(`CoreShaderLibrary.hold()` / `release()`, `holding`), it counts as outstanding work, and `stageRegistered()`
begins its creation at once from the sources of the stage. A feature that replaces a default registers it
BEFORE ITS FIRST `await` in `init`: then the host can call `stageRegistered()` the moment the starts have
begun and the lighting is created beside them. Without the two calls nothing changes for a host: the lighting
is created ahead when the first feature's start has ended and again whenever a chunk it includes is replaced.
A chunk registered after `stageRegistered()` is followed the same way; a frame that comes before a pipeline
exists builds it on the spot, as always.

### Overridable BRDF chunks (fixed signatures)

The deferred lighting module includes `brdf_terrain`, `brdf_regolith` and `brdf_water` after `brdf`.
Register a chunk with the same name to replace the default; lighting is rebuilt on the next frame.
Each chunk must define exactly these two functions (helpers may be added, prefixed with the chunk's
topic to avoid name clashes):

```wgsl
// "brdf_terrain"  (MATERIAL_TERRAIN; s.param = wetness 0..1, not yet applied)
fn brdfTerrainDirect(s: Surface, l: vec3f) -> vec3f      // BRDF x NoL for a unit light direction l (ROOT axes)
fn brdfTerrainAmbient(s: Surface, a: AmbientInput) -> vec3f   // luminance (cd/m^2) from ambient light
// "brdf_regolith" (MATERIAL_REGOLITH; s.param = crater freshness 0..1)
fn brdfRegolithDirect(s: Surface, l: vec3f) -> vec3f
fn brdfRegolithAmbient(s: Surface, a: AmbientInput) -> vec3f
// "brdf_water"    (MATERIAL_WATER; s.param = encodeWaterDepth(depth), s.albedo = imagery colour)
fn brdfWaterDirect(s: Surface, l: vec3f) -> vec3f
fn brdfWaterAmbient(s: Surface, a: AmbientInput) -> vec3f
```

```wgsl
struct Surface {
  pos: vec3f, viewDist: f32,        // camera-relative position (m), distance from the eye
  n: vec3f, ao: f32,                // unit shading normal (ROOT axes); baked AO x screen-space AO
  v: vec3f, roughness: f32,         // unit vector to the eye; perceptual roughness
  albedo: vec3f, metallic: f32,     // linear base colour
  t: vec3f, anisotropy: f32,        // unit tangent; -1..1
  up: vec3f, altitude: f32,         // local vertical of the nearest body; height above its reference radius (m)
  clearcoat: f32, clearcoatRoughness: f32,
  param: f32,                       // RT2.a (MATERIAL_PARAM)
  lightAlpha: f32,                  // extra GGX alpha for the light being evaluated (sun: 0.6 x angular radius); use ggxAlpha(roughness, s.lightAlpha)
  materialId: u32, bodyIndex: i32,  // bodyIndex = nearest frame body, -1 = none
}
struct AmbientInput {           // the two irradiance terms are ALTERNATIVES (the probe already contains the sky): see section 7
  skyIrradiance: vec3f,     // lux from 'atmosphere.skyIrradianceLut', already tilted to the normal (terrain, water, regolith)
  envIrradiance: vec3f,     // lux from 'env.sh9' along the normal (standard, cloth; regolith on an airless body; 0 otherwise)
  envSpecular: vec3f,       // cd/m^2, 'env.probeCube' along the reflection vector at s.roughness (standard only)
  envSpecularCoat: vec3f,   // the same at the clearcoat roughness
  skyReflection: vec3f,     // cd/m^2, sky along the reflection vector, valid at any distance (terrain, water)
  specularOcclusion: f32,
}
```

`Direct` returns BRDF x cos(theta_i): the caller multiplies by the illuminance (lux) of the light and
gets luminance. Inside the lighting module these names are also in scope for overrides: every binding of
the sets `shadow`, `atmosphereLuts`, `env`, `cloudShadow`, `sceneDepthOpaque`, plus `hapkeLut`
(256 x 4 `r16float`: column = albedo, row = frame body, value = single-scattering albedo w).

Defaults: `brdf_terrain` = Lambert + a low GGX lobe (F0 0.02..0.04); `brdf_regolith` = the Hapke function
of rendering-design 8.2 with the albedo -> w inversion table (rendering at incidence 30 deg, emission 0
reproduces the albedo map exactly), freshness widening and weakening the opposition surge;
`brdf_water` = GGX with F0 0.02 and alpha from the Cox-Munk slope variance `0.003 + 0.00512 U10`
(`BodyUniform.ocean.a`), sky reflection, body colour `albedo * exp(-k d) + deep * (1 - exp(-k d))` with
`d = 2.5 * decodeWaterDepth(s.param)`.

A forward shader (ocean near field) that wants the same water shading includes `brdf` and `brdf_water`,
fills a `Surface` and an `AmbientInput` itself and calls the two functions.

---

## 6. G-buffer

`#include "gbuffer"` (needs `frame`).

```wgsl
struct GBufferOut {                 // return this from every drawGBuffer fragment shader
  @location(0) albedo: vec4f,       // rgb = base colour, write LINEAR (the target is sRGB); a = baked AO / cavity
  @location(1) normal: vec2f,       // octEncode(unit world normal, ROOT axes)
  @location(2) material: vec4f,     // perceptual roughness, metallic, material id / 255, material parameter
  @location(3) velocity: vec2f,     // UV-space velocity, current - previous
  @location(4) extra: vec4f,        // tangent angle, anisotropy * 0.5 + 0.5, clearcoat, clearcoat roughness
  @location(5) emissive: vec4f,     // pre-exposed emitted radiance through writeHdr, a = 1
}
fn gbufferPack(albedo: vec3f, ao: f32, n: vec3f, roughness: f32, metallic: f32, materialId: u32, param: f32,
               velocity: vec2f, emissivePreExposed: vec3f) -> GBufferOut     // RT4 = neutral (0, 0.5, 0, 0)
fn gbufferExtra(n: vec3f, tangent: vec3f, anisotropy: f32, clearcoat: f32, clearcoatRoughness: f32) -> vec4f
fn gbufferUnpack(albedoTexel: vec4f, normalTexel: vec4f, materialTexel: vec4f, extraTexel: vec4f) -> GBufferPixel
fn octEncode(n: vec3f) -> vec2f;  fn octDecode(e: vec2f) -> vec3f
fn tangentFrame(n: vec3f) -> mat3x3f            // canonical (tangent, bitangent, normal); continuous except at n = -Z
fn encodeTangentAngle(n, t) -> f32;  fn decodeTangentAngle(n, enc) -> vec3f
fn encodeWaterDepth(metres: f32) -> f32;  fn decodeWaterDepth(enc: f32) -> f32     // sqrt(depth / 200)
const MATERIAL_STANDARD = 0u; MATERIAL_TERRAIN = 1u; MATERIAL_REGOLITH = 2u; MATERIAL_WATER = 3u; MATERIAL_CLOTH = 4u; MATERIAL_DISPLAY = 5u;
const MATERIAL_INTERIOR = 6u;   // request core-22: a closed interior lit by its own feature (below)
```

`MATERIAL_INTERIOR` (request `core-22`, round picture-stability 9; TS twin `MATERIAL_ID.interior`): a surface of a closed
interior that is LIT BY ITS OWN FEATURE (the cockpit's cabin, its labels, screens and attitude ball). Its light is
complete in RT5, pre-exposed by the frame's CABIN exposure, `frame.cabinExposure` (equal to `frame.exposure` in exterior
and map views and with the renderer's two exposures off: section 13, "Two exposures in an interior view"). The deferred
pass writes RT5 and nothing else for such a pixel (no sun, ambient, planetshine, local light or probe; its sunlit share
0), whether the two exposures are on or off. RT0, RT2.r/g/a and RT4 are not read.

Typical fragment shader:

```wgsl
let vel = velocityFromClip(in.currClip, in.prevClip);        // both UNJITTERED clip positions from the vertex shader
var o = gbufferPack(albedo, ao, n, roughness, metallic, MATERIAL_STANDARD, wetness, vel, emissive_cd_m2 * frame.exposure.x);
o.extra = gbufferExtra(n, tangent, anisotropy, clearcoat, clearcoatRoughness);   // MATERIAL_STANDARD only
return o;
```

Material parameter (RT2.a) per id: standard and terrain = wetness; regolith = crater freshness; water =
`encodeWaterDepth(depth)`; cloth = translucency; display = brightness (the emitted colour itself goes to
RT5). RT4 is read for `MATERIAL_STANDARD` (tangent, anisotropy, clear coat) and, for `MATERIAL_TERRAIN` /
`MATERIAL_REGOLITH`, its b and a channels: RT4.b is free for the terrain's own BRDF chunk (the terrain
package writes the share of the sun that relief below the mesh keeps off the pixel there), RT4.a is the
smallest sun-shadow filter radius, `encodeShadowSoftness(radiusM)` (0 = none; 1.6 cm .. 16 km in 5.6 %
steps; `decodeShadowSoftness`; TS twins in `@/render/core`; request `terrain-render-4`). Every other material
writes the neutral value that `gbufferPack` sets. The mesh system writes RT4.a from
`PbrMaterialDef.shadowSoftness` for terrain and regolith materials.

`MATERIAL_DISPLAY` is an emitter behind a glass front. Write the image at FULL brightness to RT5 (cd/m^2
x exposure, as any emissive), the brightness 0..1 to RT2.a, the off-state colour of the panel to RT0 and
the roughness of the glass to RT2.r. The deferred pass shades it as a dielectric (F0 0.04, never
metallic, no wetness, no anisotropy or clearcoat) and emits `RT5 x brightness x (1 - (1 - NoV)^5)`: the
stated luminance head-on, fading into the reflection at grazing angles (the transmission of the glass
relative to normal incidence). Do not pre-multiply the brightness into RT5.

Emissive: luminance in cd/m^2 times `frame.exposure.x`. Velocity of sky pixels stays 0 (TAA reprojects
depth-0 pixels by camera rotation).

**Reading the G-buffer back** (hooks from `drawWater` on; added in wave 2 for request `ocean-1`). The keys
`'gbuffer.albedo'` (RT0; the target is sRGB, so a read returns linear colour; a = baked AO),
`'gbuffer.normal'` (RT1) and `'gbuffer.material'` (RT2) hold this frame's G-buffer at render resolution;
binding set `gbuffer` (section 11) declares `gbufferAlbedoTex`, `gbufferNormalTex`, `gbufferMaterialTex`.
Read with `textureLoad(tex, vec2i(fragCoord.xy), 0)` and decode with this chunk:

```wgsl
let m = textureLoad(gbufferMaterialTex, px, 0);              // roughness, metallic, id / 255, parameter
let id = u32(m.b * 255.0 + 0.5);                             // MATERIAL_WATER where the far sheet is underneath
let n = octDecode(textureLoad(gbufferNormalTex, px, 0).xy);  // unit normal, ROOT axes
let albedo = textureLoad(gbufferAlbedoTex, px, 0).rgb;       // linear; for water: the imagery colour
let depth = decodeWaterDepth(m.a);                           // metres, MATERIAL_WATER only
```

Or all at once: `gbufferUnpack(albedoTexel, normalTexel, materialTexel, vec4f(0.0, 0.5, 0.0, 0.0))` (RT4 is
not published: pass the neutral value). Inside `'ocean.nearField'.fadeStart` the far sheet is discarded, so
the three targets hold the seabed (terrain or regolith material) there and the sheet outside it. RT3
(velocity) is an attachment of the water pass, RT4 and RT5 are consumed by lighting: none of them is
published. Before the first frame the keys return 1 x 1 zero textures.

Far water (terrain): `MATERIAL_WATER`, albedo = imagery colour, roughness = resolved roughness (0 = none),
param = `encodeWaterDepth(depth)`, normal = the sea surface normal. Honour `'ocean.nearField'`
(`OceanNearField { bodyIndex: i32, fadeStart, fadeEnd, reserved: f32 }`, binding set `oceanNearField`):
discard the sheet where the eye distance is below `fadeStart` and `bodyIndex` is your body.

---

## 7. Lighting inputs: what features publish and how the core reads it

Deferred lighting per pixel: `sun illuminance x sunVisibility (eclipses, the body's own night side) x
atmosphere transmittance x cloud shadow x cascade shadow x contact shadow`, plus ambient, planetshine, local
lights, the map fill light and RT5 emissive. Eclipses and planetshine are computed by the core.

| Key | Format and meaning the core assumes | Default |
|---|---|---|
| `atmosphere.transmittanceLut` | `texture_2d_array<f32>` 256 x 64 `rgba16float`, one layer per body WITH an atmosphere, in frame-body order (layer index = `BodyUniform.fixedX.w`). Bruneton (r, mu) mapping = `transmittanceUvFromRMu`. rgb = transmittance to the top of the atmosphere for rays that do not hit the ground. | white |
| `atmosphere.skyIrradianceLut` | `texture_2d_array<f32>` 64 x 16, same layers; `skyIrradianceUvFromRMuS`. rgb = sky illuminance on a HORIZONTAL surface in lux (absolute, not pre-exposed). The core tilts it with `0.5 + 0.5 dot(n, up)`. | black |
| `atmosphere.skyViewLut` | `texture_2d<f32>` 192 x 108, `skyViewUv(dir, up, sunDir)`, rgb = sky luminance around the camera in cd/m^2. Used for water / terrain sky reflection within 50 km of the camera (beyond: sky irradiance / pi). | black |
| `env.probeCube` | `texture_cube<f32>` with mips, ROOT axes, cd/m^2 (not pre-exposed), GGX-prefiltered: mip = roughness x (mipCount - 1). Standard materials only. | black |
| `env.sh9` | uniform `array<vec4f, 9>`: IRRADIANCE coefficients (cosine lobe already convolved), lux, real SH basis in ROOT axes, order `Y00, Y1-1 (y), Y10 (z), Y11 (x), Y2-2 (xy), Y2-1 (yz), Y20 (3z^2-1), Y21 (xz), Y22 (x^2-y^2)` with the usual constants (0.282095, 0.488603, 1.092548, 0.315392, 0.546274). `E(n) = sum c_i Y_i(n)`. The probe INCLUDES the sky as seen from the active vessel (rendering-design 8.3). Standard and cloth; regolith on a body without an atmosphere table. | 0 |
| `clouds.shadowMap` | `texture_2d<f32>` (rgba16float), orthographic around the camera, projected along `L = cross(axisU, axisV)` (unit, towards the sun): r = optical depth of the whole layer on the texel's line AS THE GROUND SEES IT (beam and diffuse transmission together: `exp(-r)` is the share of the sun's illuminance that arrives at all), g = distance along `L` from the map plane at which the cloud begins on the sun side (-3.0e30: none), b = mean extinction behind that point (1/m), a = optical depth of the direct beam alone divided by r (1 and more; below 1, the default's 0 included, counts as 1: the whole shadow is then cast in the beam) (request `atmosphere-clouds-6`). Placement by `coreOf(ctx).setCloudShadowParams({ near: { bodyIndex, originRelCam, axisU, axisV, halfExtent, opticalDepthScale } })` every frame (`axisV = cross(L, axisU)`); uv = `0.5 + 0.5 * dot(p - origin, axis) / halfExtent`; for a receiver at `s = dot(p - origin, L)`: `tau = clamp((g - s) * b, 0, r) * scale`, all light = `exp(-tau / max(mu_s, 0.05))`, beam = `exp(-tau * a / max(mu_s, 0.05))`: none above the cloud, all of it deep below, the part above the receiver inside. Read it through the chunk `cloud_shadow` only. Fades to the far term over the outer eighth of the map. | off |
| `clouds.coverageMap` | `texture_2d<f32>` equirect (row 0 = north, column 0 = lon -180), r = coverage. `setCloudShadowParams({ far: { bodyIndex, layerRadius, opticalDepth, longitudeOffset } })`: all light = `exp(-c * opticalDepth / max(mu_s, 0.05))` with c = the coverage at the point where the sun ray crosses `layerRadius`, beam = the same with `c * (1 + 7 c)` (thin cloud passes most of its light in the beam, a deck almost none). | off |
| `FrameContext.lights` | push `LocalLight`s in `prepare`: point, capsule (closest point on the segment) or spot (`dirRelCam` beam axis, `cone` [inner, outer] half angles: full inside inner, smoothstep in the cosine to 0 at outer; intensity on the axis), `intensity` in cd, inverse square with a smooth window reaching 0 at `range`. Optional `radius` (m, requests `vfx-5`, `vehicle-pad-2`): the falloff is floored at 1 / radius^2 (never brighter than the source's surface) and the direction is tilted towards the receiver's normal by the radius, so a surface whose horizon cuts the source gets the part above it; 0 or absent is the point source exactly. At most 16 per frame. Unshadowed, except spots with `castShadow` (request `vehicle-pad-2`): a BUDGET of 2 (`SPOT_SHADOW_MAX`) of them get a 1024^2 perspective depth map each, rendered every frame from every core mesh batch's casters (vehicles, site structures; terrain and features' own geometry receive but do not cast), looked up in the deferred pass with a 3 x 3 bilinear PCF and a normal offset of 1.5 texels; such a light's `endKind.w` is 3 + map index; pass `core.spotShadows`, counter `spotShadows`. Any number may ask: the others light without a shadow, and nothing is logged for it (request `shell-menu-5`). Which two (`SpotShadowChooser`, `shadows/spotShadows.ts`): of the spots whose beam can reach the picture (the sphere round the beam's cone touches the camera's frustum; a spot that cannot light a visible pixel never takes a map) the two BRIGHTEST AT THE CAMERA (intensity on the axis / squared distance of the source, floored at a tenth of its range and at 1 m: the rule the core always had, so from a fresh start with every beam in the picture the choice is the old one; the lamps on the camera's side light the faces the camera sees), equal ones in the order of `frame.lights`; a spot that holds a map keeps it, and its layer, until another is 1.25 times as bright at the camera (`SPOT_SHADOW_KEEP`). So the set changes once per lamp the camera passes, after the point where two are equally bright, never back and forth, and a camera that sways about that point changes nothing; a cut of the camera and a frame-exact capture start the choice afresh. (A feature may hand `frame.lights` over sorted by distance, as the site feature does: a light's POSITION in the list is not its identity.) A light has no id: it is held as "the same lamp (range, cone, radius), pointing the same way within 0.2 rad, within a tenth of its range (2 m at least) of where it stood against the camera a frame ago". `CoreRenderer.spotShadowChoice()` reads the choice back and `setSpotShadowOverride(lights | null)` forces one for an A/B picture (debug). A caster whose level of detail has no triangles (a model's empty far LOD) is not drawn in any shadow pass. Forward shaders that light with `frame.lights` use `localLightSample(i, posRelCam, n) -> vec4f` (chunk `local_lights`): `lit += brdf(l.xyz) * frame.lights[i].intensity.rgb * l.w`; pass `n = vec3f(0.0)` for a volume. | - |

- Sun colour and illuminance come from `BodyDef.emission` and the distance (`frame.sun`); the direction used
  for a pixel is `BodyUniform.sunDir` of its nearest body.
- `sunVisibility()` (chunk `eclipse`) is the exact lens-area fraction of the solar disc against every
  non-star body, including the body the pixel is on: that is the planet's shadow, the terminator penumbra
  and both kinds of eclipse. Atmosphere shaders use the same function for the sun term of a sample.
- `atmosphereSunTransmittance` handles points above the shell (ray moved to its entry point) and clamps mu
  to the horizon; the solid body's shadow is NOT in it (multiply by `sunVisibility`).
- Planetshine: for each receiver (each frame body, and free space at the camera) the two strongest other
  bodies as directional lights, `E = E_sun x geometricAlbedo x (R / d)^2 x Phi(phase)` (Lambert sphere),
  coloured by `meanColor`, faded out closer than 4 R (there the environment probe must carry it). A pixel
  uses its nearest body's list when it is lower than half a radius above it, else the free-space list.
  It has no shadow map: it is multiplied by the pixel's BAKED occlusion (RT0.a), as the probe ambient is,
  so a closed interior that writes AO 0 receives no planetshine through its walls (request `cockpit-2`).
  Each light is also multiplied per pixel by `shineVisibility(pos, sh)` (chunk `eclipse`, request
  `sky-lighting-8`): the fraction of the shining body's disc that every OTHER non-star frame body leaves
  visible, the same lens-area overlap as `sunVisibility()`, with the shining body's angular radius as the
  source. The body the pixel is on is one of those occluders, so the Moon under a low orbit's horizon lights
  nothing and a Moon setting over the limb fades out over its own diameter. `ShineLight.dir.w` carries the
  shining body's frame index (-1 when it is not a frame body), `illuminance.a` its angular radius; the rgb
  stay the unoccluded value. A forward shader that copies the planetshine loop multiplies by
  `shineVisibility()` too. CPU twins: `shineVisibleFraction(point, shiningId, snapshot, defs)` and the optional
  last argument `visibleFrom` of `planetshineAt(...)`, which applies it.
- Cloth (`MATERIAL_CLOTH`) is lit on both sides (wrapped diffuse and translucency), so its sun-shadow
  lookup uses the normal turned towards the sun: a caster between the fabric and the sun shadows the lit
  side and the back-lit side alike (request `cockpit-1`). Every other material keeps the early-out for faces
  turned away from the sun.
- Ambient by material. The sky irradiance table and the probe are alternatives, never summed on one
  surface, because the probe already contains the sky: terrain and water use the table (never the probe);
  standard, cloth and display use `env.sh9` alone (+ `env.probeCube` specular for standard and display),
  so publishing the table does not change them; regolith uses the table on a body that has an atmosphere
  layer and `env.sh9` on an airless one, there multiplied by `smoothstep(-0.02, 0.08, sine of the sun's
  elevation at the pixel)`: the probe stands at the vessel (and is held while the camera is far from it),
  on the ground it stands for the light of the lit ground around a surface, and a place where the sun is
  under the horizon has none (the Moon's whole night side took the fill of the ground under a vessel over
  the day side: display level 37 beside the day side's 144 from 20,000 km, 0 now; with the sun 4.6 degrees
  up and more nothing changes). `brdfStandardAmbient` and `brdfClothAmbient` ignore
  `AmbientInput.skyIrradiance`; a forward shader that fills an `AmbientInput` itself follows the same rule.
- Clouds (request `atmosphere-clouds-6`). `cloudLight()` gives the beam share x and the total share y of
  the sun's illuminance. The sun term is multiplied by x: under an overcast the cast shadows of terrain
  and vehicles go, as they do in reality. The difference is ambient light from the cloud base, white and
  not directional: `E_sun (after eclipses and the atmosphere) x max(mu_s, 0) x (y - x)` is added to the
  horizontal sky irradiance, of which `mix(0.35, 1, x)` remains (under cloud about a third of the blue
  sky is seen), and the sum is weighted by `0.5 + 0.5 dot(n, up)` as the sky table always was; ambient
  occlusion applies, cast shadows do not. The far part of the water's and the terrain's sky reflection
  (`skyHorizontal / pi`) takes the same sum. So a horizontal matt surface under cloud receives the share
  y of its clear value (measured 0.560 against 0.561), a surface in a cast shadow y - x (0.452 against
  0.462 less the occlusion beside the caster). Standard, cloth and display surfaces take their ambient
  light from the probe, which is captured at the camera and does not hold the cloud over the surface: under
  cloud their `env.sh9` irradiance and `env.probeCube` reflection are scaled by the same `mix(0.35, 1, x)`
  and the cloud base is added as a uniform white sky over the surface (irradiance `cloudBase x (0.5 + 0.5
  dot(n, up))`, luminance `cloudBase / pi x (0.5 + 0.5 dot(reflection, up))` in the reflection). A matt
  standard surface under cloud receives y of its clear value as well (measured 0.562 against 0.561).
- `CameraState.fillLight` adds `albedo x fill x E_sun / pi` (map view only).

Cloud-shadow placement stays with `setCloudShadowParams` (lead decision on `docs/requests/render-core-1.md`,
declined): it is per-frame CPU data, and one path is clearer than a second, GPU-side one. The contract
comment of `'clouds.shadowMap'` in `src/core/contracts/render.ts` says so.

---

## 8. Sun shadows

Sampling (any shader, any pass after the shadow passes):

```wgsl
#include "shadows"
// + the declarations of createSceneBindings(group, first, ['shadow']):
//   var shadowCascades: texture_depth_2d_array;   var<uniform> shadowU: ShadowUniforms;
let lit = sampleSunShadow(posRelCam, normalRootAxes, vec2u(fragCoord.xy));   // 0 shadowed .. 1 lit
```

```wgsl
struct ShadowCascade {
  viewProj: mat4x4f,   // camera-relative ROOT axes -> shadow clip (xy in [-1, 1], z = 0 at the sun side .. 1), valid THIS frame
  params: vec4f,       // x = texel size along u (m), y = depth range (m), z = blend weight 0..1, w = texel size along v (m; smaller than x in a cascade fitted to its receivers)
  lightDir: vec4f,     // xyz = unit direction to the sun of this cascade (ROOT), w = half extent along u (m)
  axisU: vec4f,        // xyz = world direction of +u, w = array layer of 'shadow.cascades'
  axisV: vec4f,        // xyz = world direction of +v, w = flags: 1 = re-rendered every frame, 2 = fitted to a whole body
}
struct ShadowUniforms {                 // 'shadow.uniforms', 1056 bytes (SHADOW_UNIFORM_BYTES)
  count: vec4u,                         // x = cascades in use; cascades[0 .. count) in sampling order
  settings: vec4f,                      // penumbra slope (2 tan(sun angular radius)), 1 / map size, map size, normal offset (texels)
  cascades: array<ShadowCascade, 8>,
}
```

`sampleSunShadow` walks the cascades in order (camera-fitted from the finest outwards, then body-fitted),
takes the first one that contains the point, cross-fades to the next over the outer 10 % by blue-noise
dither (TAA resolves it), and filters with PCSS-lite: 8-tap blocker search, 12-tap rotated Vogel PCF whose
radius follows the blocker distance and the true solar angular size (min 1.5, max 12 texels), normal-offset
bias (0.7 texel x sin of the incidence angle) plus an exact receiver-plane depth bias per tap (so grazing
light, e.g. the terminator in a 1.9 km whole-body cascade, neither shows acne nor loses low relief). Returns
1 where no cascade covers the point, on faces turned away from the sun, and with the default resources.

The kernel turns per pixel (blue noise) so that its banding becomes noise the TAA averages. Where one shadow
texel covers several pixels (a receiver at arm's length: the well of a window seen from the cabin, a hull
seen from 2 m) that noise is coarser than the TAA hides, so the turning fades out between 2 and 8 pixels per
texel (`SHADOW_SPIN_FULL`, `SHADOW_SPIN_NONE`, the finer texel axis against the pixel footprint at the
receiver's distance) and the fixed pattern of bilinear comparisons is smooth (request `cockpit-10`:
row-to-row variation along an edge 0.35 m from the camera 0.08 -> 0.008). Receivers with fewer than 2
pixels per texel (every view of the ground from more than a few metres) are unchanged.

`sampleSunShadowHard(posRelCam, n)` (request `ocean-9`) is ONE hardware comparison tap (2 x 2 bilinear) in the
cascade that covers the point: no blocker search, no kernel, no noise, the same cascade selection, normal
offset and bias (the kernel's centre tap); at a cascade's border it takes this cascade and the next in the
proportions in which the filtered lookup dithers between them. For surfaces whose own detail hides a soft
edge (water). `shadowdebug=1` with flag 16 routes every lookup of a page through it, to look at it.
`sampleSunShadowSoft(posRelCam, n, pixel, softRadius)` is the same lookup with a smallest filter radius in
metres on the receiver (across the light; times NoL along it, where a metre of map covers 1 / NoL metres of
ground), up to the 12-texel maximum; `sampleSunShadow` is it with 0. The deferred pass uses it for
`MATERIAL_TERRAIN` and `MATERIAL_REGOLITH` with `decodeShadowSoftness(RT4.a)` (request `terrain-render-4`):
terrain whose shadow is cast by its own coarse mesh writes the size of its caster quads there and the
polygonal outline of a crater's shadow is softened to that size. It softens every shadow on that pixel, a
vessel's included: write 0 where such shadows fall (near the camera).

**Low sun.** At a sun elevation e one shadow texel covers 1 / sin(e) texels of ground along the light
(4 at 14 deg, 10 at 6 deg), so a one-texel step of a shadow edge is that long on the ground. Two things
keep the edges of the staggered cascades straight:

- *Receiver fit* (CPU, `cascadeMath.ts`). A staggered camera cascade holds body-fixed casters only, so
  everything it shadows is ground. Its footprint is narrowed along v (the map axis in the vertical plane
  of the light) from the square around the camera to the band that the terrain shell
  (`BodyDef.terrain.minElevation .. maxElevation`) occupies inside the cascade's reach (its radius, or the
  horizon if nearer): half height `radius x 2^(-k/2)`, k = 0..8, the narrowest step that holds the band
  with 25 % to spare. The map is turned so that v lies along the local vertical. The 200 km cascade of a
  100 km lunar orbit at 14 deg sun gets 2.8 times, the 1500 km cascade seen from 1000 km at 6 deg 5.7 times
  finer texels along the light. Band and orientation are kept from capture to capture (same texel grid)
  until the band no longer holds the ground, a narrower step would do, or the vertical has turned 10 deg;
  each of those re-phases the grid once. Cascades whose relief is as large as they are (8 km and below
  with the global elevation range) and all every-frame cascades stay square.
- *Receiver-space kernel* (shader). The PCF kernel is laid out along the receiver: "along" = the map
  direction in which the receiver plane recedes from the light, "across" = constant depth. In staggered
  cascades the 1.5 texel minimum is widened across the light until the kernel is round on the receiver
  (at most 4 times), which averages the steps of an edge instead of leaving them as teeth; taps in the
  widened part only count blockers that stand clear of the receiver plane by a slope of 0.3, so relief
  beside the receiver does not darken it. Every-frame cascades keep the round 1.5 texel minimum (thin
  shadows of nearby hardware stay crisp).

Measured on a 150 km straight ridge (`shadows.spec.ts`, 1280 x 720): low orbit at 14 deg, residual of the
shadow edge against a smooth curve 0.54 px rms / 0.99 px max with a 6.8 px penumbra (before: 1.33 / 2.33
px with 15 px); the terminator at 6 deg from 1000 km, 0.18 / 0.41 px (before: a comb of 70 km fringes).

Cascades (ARCHITECTURE 10.1): radii 12 m, 60 m, 300 m, 1.5 km, 8 km, 40 km, 200 km, 1500 km around the
camera (texel = 2 r / 2048 along u; along v the same or finer, see above), a `depth32float` 2048^2 x 8 array.

- **Interior camera.** Cascade 0 is anchored to the vessel the camera is inside and is 6 m in radius
  instead of 12 m (`INTERIOR_CASCADE_RADIUS`; 0.59 cm texels): sun patches through the windows are judged
  from 0.4 to 1 m away. Receivers farther than 6 m (seen through a window) use the 60 m cascade.
- **Anchoring.** Each cascade is captured in the body-fixed frame of the nearest body (cascade 0 in the
  active vessel's frame for an interior camera): light basis, extents and a texel-snapped centre are stored
  in anchor coordinates. `ShadowCascadeView.viewProj` and `shadow.uniforms` are re-derived EVERY frame in
  float64 as capture matrix x current anchor pose, so a cascade rendered several frames ago still matches
  the ground it was rendered from. The centre is snapped in whole texels RELATIVE to the previous capture
  of the same cascade, so the grid does not re-phase when the sun (and with it the light basis) turns.
- **Schedule.** `everyFrame` cascades: the 12 m and 60 m ones always, plus any cascade that a vessel reaches
  into unless the vessel and the room for its shadow fit in the next finer cascade (at most 4). The others
  are staggered: every 2nd, 2nd, 4th, 4th, 8th, 8th frame, and re-captured early when the sun has moved
  0.05 deg in the anchor frame (time warp) or the camera has moved 15 % of the radius.
- **Which cascades exist.** Cascades that reach neither a vessel nor the ground are dropped (low orbit:
  12 m, 60 m, 200 km, 1500 km). A terrain body gets a `fit: 'body'` cascade covering its whole sunlit
  disc (radius 1.1 x (R + maxElevation): 1.9 km per texel for the Moon) when it is the nearest body and its
  visible ground extends beyond the camera cascades (weight ramps with horizon distance / 1500 km from 0.8
  to 1.0, so the hand-over on approach is a cross-fade), or when it is another body larger than 64 px on
  screen (fades in from 32 px). At most 8 cascades: the four nearest camera cascades, then body cascades,
  then the far camera cascades.

**Rules for casters** (`drawShadow(frame, pass, cascade)`):

1. Pipeline: depth-only, `format: 'depth32float'`, `depthCompare: 'less'`, `depthWriteEnabled: true`,
   `primitive.unclippedDepth: true` (casters between the map and the sun are pancaked onto the near plane),
   cull `none` recommended, `depthBias: 2, depthBiasSlopeScale: 1.5`.
2. Layout: group 0 = `ctx.frameBindGroupLayout`, group 1 = `coreOf(ctx).shadowPassLayout`; both are already
   bound when the hook is called. `#include "shadow_pass"` and output
   `shadowPass.viewProj * vec4f(posRelCam, 1.0)`.
3. Draw **body-fixed casters** (terrain, rocks, site structures; anything static in `cascade.anchor`'s body
   frame) into every cascade whose anchor is their body. Draw **moving casters** (vessels, debris, canopies)
   ONLY when `cascade.everyFrame` is true. A staggered cascade must never contain anything that moves
   relative to its anchor.
4. Cull against `cascade.viewProj` (float64, this frame): `|clip.x|, |clip.y| <= 1 + margin`; skip casters
   smaller than half of `cascade.texelSize`. Do not cull by clip z on the sun side (pancaking). The
   footprint is not always a square around the camera (receiver fit, above): never cull by distance from
   the camera or by `cascade.farDistance`, only by the clip rectangle. `cascade.texelSize` is the texel
   along u, the coarser of the two: pick terrain LODs from it. `cascade.texelSizeV` is the texel along v
   (equal for a square cascade, finer for a receiver-fitted one).
5. `cascade.index` is the array layer (stable for the lifetime of a cascade), `cascade.fit` tells a
   whole-body cascade (`farDistance` is Infinity): terrain should draw coarse resident tiles of that body.

The mesh system implements rules 1-4 (`MeshInstance.bodyFixed`).

---

### 8.1 The rings' shadow in a shader of your own (request `core-15`, round picture-stability 6)

The deferred lighting multiplies the sun by the shadow of every frame body's rings (`ringSunTransmittance`, since
core-15's first half). Any other pass can do the same: add the scene binding set `'rings'` to the sets you give
`createSceneBindings` (it declares `ringDepthTex: texture_2d_array<f32>`, the shared resource `'rings.opticalDepth'`)
and `#include "rings"` in your module (it needs the frame uniforms and `linearClamp`, which every core module has),
then multiply your sun term by `ringSunTransmittance(posRelCam, sunDir)` where you multiply by `sunVisibility`.
The table: the normal optical depth by radius, layer i = frame body i (r16float, 512 x 1 x MAX_BODIES, mips averaged
in transmittance), published by the core every frame from `RingRenderDef.opticalDepth` (you publish nothing); texel x
of layer i is at radius `inner + (x + 0.5) / 512 x (outer - inner)` of `BodyUniform.rings`. The cost: one loop over
the frame bodies, one sample for each ringed body whose plane the sun ray from the point crosses; a frame without a
ringed body returns 1 at once. The CPU twin is `sunVisibilityAt` (frame/math.ts). Unit test
`tests/unit/render-core/ringsResource.test.ts`.

### 8.2 Ringshine: the rings light their own body's night side (request `core-18`, round picture-stability 7)

A ringed body's deck written into the G-buffer (the giants' deck: `MATERIAL_TERRAIN`) is lit by the deferred lighting with
the light of the body's own rings, where the sun is under the point's horizon (none where it stands 3 degrees over it,
`RINGSHINE_DAY_SIN`, a smoothstep between: the day side does not change). The core computes, on the CPU from the
definitions (`lighting/ringshine.ts` `ringshineTable`: the annulus of `BodyDef.rings[0]` in 32 radial bins of
`RingRenderDef.litIF` and `opticalDepth` x 48 sectors, the rings' own law as the giants' shader has it - lit face single
scattering, unlit face diffuse transmission, the two Henyey-Greenstein lobes, the planet's shadow on the ring), a table over
the latitude and the longitude from the sun's meridian (24 x 16, the body's sphere space): the irradiance on a face up per
unit of the sun's, per channel, and the light's mean direction. It is computed when the body enters the frame and again
when the sun's elevation over the ring plane has moved by a tenth of a degree (6 to 31 ms for Saturn, on the main thread);
the lighting samples it for a pixel of a ringed body within 2 % of its radius of its sphere (`ringshineLight`). A frame
without a ringed body computes, writes and runs none of it. You send nothing: what the core reads is `litIF`,
`opticalDepth`, `phase` and the ring's radii. Measured on the table (unit `tests/unit/render-core/ringshine.test.ts`, Saturn
at ring openings of 5 to 20 degrees, a Lambert deck of its geometric albedo 0.47): on the night hemisphere that faces the
lit face, 20 degrees from the equator, I/F 0.003 to 0.01 between the terminator and 140 degrees from the sun's meridian,
under a third of that at the midnight meridian under the rings the planet shadows; the unlit face's side gets the light the
rings pass. Not lit by it: a craft near the rings (the table is the deck's) and the environment probe. The A/B on one page:
`__core.setStages({ ringshine: false })` (a page with `coredebug=1`).

## 9. Transparents

Everything drawn in `drawTransparent` is drawn after the atmosphere and cloud composite, so it must apply
the aerial perspective and hide behind clouds itself:

```wgsl
#include "transparency"
// + createSceneBindings(group, first, ['transparency']):  aerialPerspectiveTex, cloudsScreenTex, cloudsDepthTex,
//   aerialTransmittanceTex, shellScatterTex (the last two in that order at the end: what you bind after the set moves by them)
let c = applyAtmosphere(uv, distanceFromEyeMetres, premultipliedPreExposedRgb, alpha);   // -> vec4f(rgb, alpha)
return vec4f(writeHdr(c.rgb), c.a);        // blend: src one, dst one-minus-src-alpha
```

- `'atmosphere.aerialPerspective'`: 32^3 `rgba16float`, xy = screen UV, w = `aerialDistanceToSlice(d) / 32`
  with `aerialSliceToDistance(s) = 50 m x (2^(s/2) - 1)` (texel centre of layer k is s = k + 0.5; 21 m to
  3277 km). rgb = in-scattered luminance from the eye to that distance in cd/m^2 (NOT pre-exposed),
  a = transmittance. Default (0, 0, 0, 1).
- `'clouds.screen'` (a = transmittance through the clouds) and `'clouds.depth'` (rg32float, metres from the
  eye: r = where the cloud in front of the pixel begins, g = where it ends or has become opaque; 3.0e38 =
  none): a fragment is attenuated by the cloud's transmittance in proportion to how far into that span it
  lies (`smoothstep(begin, end, distance)`): untouched in front of the cloud at any range, hidden behind it.
- With the default resources `applyAtmosphere` returns its input bit-exactly.
- Volumes: call it per march sample with the sample's distance, or once with the distance of the volume's
  centre when the volume is small against the atmosphere.
- BEYOND THE VOLUME'S RANGE (3,277 km; request `core-19`, round picture-stability 7): a transparent far behind a body's
  limb - a ring behind a giant - gets nothing from `applyAtmosphere` there. `#include "far_atmosphere"` (it includes
  `atmosphere_common`; add the scene binding set `'atmosphereLuts'` for `transmittanceLut`) and multiply your colour by
  `farShellTransmittance(transmittanceLut, posRelCam, bodyIndex)`: per channel the frame body's shell along the eye's ray
  up to a point OUTSIDE the shell, exact from the transmittance table (the whole crossing where the ray's closest approach
  to the body comes between the eye and the point under the shell's top; the whole way out from an eye inside the shell;
  1 elsewhere and for a body without an atmosphere table). The crossing's in-scatter S, which a ring behind the haze must
  add (source alpha x (T x ring + S), so that the haze's glow is not darker where the ring stands), is published by the
  atmosphere (request `atmosphere-clouds-16`, built in round picture-stability 8 by the lead's leave):
  `'atmosphere.shellScatter'`, rgba16float at render resolution, rgb = the in-scatter the atmosphere's composite added
  to the pixel along its whole ray (pre-exposed: the composite's own `add`), a = 1 where the composite changed the pixel
  (for a camera outside the shell: where the ray crosses it). It is written only in a frame whose camera is outside every
  shell the atmosphere draws (Saturn from over 600 km, the Earth from over 100 km), within the shells' screen rectangle;
  elsewhere and by default (0, 0, 0, 0). It is the LAST slot of the scene set `'transparency'` (`shellScatterTex`), and
  the chunk `transparency` reads it: `shellScatterAt(position.xy)`. HOW A RING BEHIND THE LIMB BLENDS (premultiplied,
  src one, dst one-minus-src-alpha, over a destination that already holds S + T x space): with
  `T = farShellTransmittance(transmittanceLut, ringPosRelCam, bodyIndex)` and `s = shellScatterAt(position.xy)`, beyond
  the aerial volume's range and where any channel of T is under 1 and s.a is 1, the source is `vec4f(T x c + alpha x
  s.rgb, alpha)` IN PLACE OF `applyAtmosphere` (whose volume holds the first 3,277 km of the same crossing), with c the
  ring's premultiplied pre-exposed colour (alpha x ring): that is alpha x (T x ring + S), and the result S + T x (alpha x
  ring + (1 - alpha) x space) - the haze's glow whole in front of the ring, the ring and what shows through it dimmed by T.
  Everywhere else (T 1: in front of the limb, against space; s.a 0: the camera inside a shell; within 3,277 km)
  `applyAtmosphere` as now (request core-19's dated section of round picture-stability 8 says it line by line). The chunk `far_atmosphere` was compiled on a page
  (`tests/browser/render-core/ringshine.spec.ts`); no pipeline of the game includes it yet.

Half-resolution volumes (plumes, smoke, plasma): render in `preTransparent` into
`core.createTarget(label, 'rgba16float', 0.5)` (same size as `'scene.depthHalf'`), marching each ray to
`viewZFromDepth(depthHalf.r)` (the FARTHEST depth of the 2 x 2 block); composite in `drawTransparent` with

```wgsl
#include "upsample"
let v = upsampleDepthAware(myHalfTex, sceneDepthHalfTex, uv, textureLoad(sceneDepthTex, pixel, 0), false);
```

which weights the four nearest half-resolution texels by bilinear weight x depth similarity and falls back
to the closest-depth texel at silhouettes. `labs/render-core/probes.ts` (`volume`) is a complete example.

Refraction (glass, heat shimmer): `requires: ['scene.colorCopyTransparent']` and sample it; for water use
`'scene.colorCopy'` + `'scene.depthOpaque'` in `drawWater`.

---

## 10. Mesh system

`const meshes = coreOf(ctx).meshes;`

```ts
interface MeshSystem {
  createModel(data: ModelData, options?: { lodPixels?: readonly number[] }): ModelHandle;
  registerProceduralTexture(id: string, texture: { width: number; height: number; data: Uint8Array }): void;  // rgba8
  createBatch(label: string): MeshBatch;
  isIdle(): boolean;                         // no texture still loading
  loads(): { pending: number; total: number }; // texture loads started so far / still outstanding (a loading screen's count)
}
interface MeshBatch {
  begin(frame: FrameContext): void;          // in prepare
  add(model: ModelHandle, instance: MeshInstance): void;
  finish(): void;                            // uploads; once per frame after the last add
  drawGBuffer(pass: GPURenderPassEncoder): void;
  drawShadow(pass: GPURenderPassEncoder, cascade: ShadowCascadeView): void;
  readonly stats: { instances: number; triangles: number; shadowTriangles: number };
  destroy(): void;
}
interface MeshInstance {
  originRelCam: Vec3; q: Quat;               // model origin relative to the camera (float64), model -> ROOT
  scale?: number | [number, number, number];
  prevOriginRelCam?: Vec3; prevQ?: Quat;     // previous frame, relative to the PREVIOUS eye (default: no screen motion)
  bodyFixed: boolean;                        // caster class (section 8)
  castShadow?: boolean;                      // default true
  temperature?: number;                      // K; above 500 K adds black-body emission (0.85 x (1 - 0.6 metallic) emissivity)
  soot?: number; frost?: number; wetness?: number;   // 0..1, multiplied by the vertex masks b / a (soot, frost)
  fade?: number;                             // dither fade 0..1 (1 = solid); below 0.5 the instance casts no shadow
  emissiveScale?: number;                    // multiplies PbrMaterialDef.emissive
  displayBrightness?: number;                // 'display' materials: brightness 0..1 -> RT2.a (default 1; section 6)
}
function instanceInFrame(parent: ParentPose, localPos: Vec3, localRot: Quat | null, rest): MeshInstance
// ParentPose = { originRelCam, q, prevOriginRelCam, prevQ }: a VesselPose is one; for a body use
// { originRelCam: pose.centerRelCam, q: pose.qFixedToRoot, prevOriginRelCam: pose.prevCenterRelCam, prevQ: pose.prevQFixedToRoot }
```

- `ModelData`: LOD 0 first; all LODs share `materials`. Vertex streams are used as given (positions,
  normals, tangents xyzw, uvs, optional masks rgba8: r = edge wear, g = baked AO, b = soot weight,
  a = frost weight; without masks: wear 0, the others 1).
- Materials (`PbrMaterialDef`): `shading` selects the material id; `anisotropy`, `clearcoat`,
  `clearcoatRoughness` go to RT4 (standard only); `translucency` to RT2.a (cloth); for `display` RT2.a is
  `MeshInstance.displayBrightness` and `emissive` is the image at full brightness; `emissive` in cd/m^2;
  `doubleSided` disables culling and flips the normal on back faces. Textures: `baseColor` and `emissive`
  are sRGB, `normal` is tangent-space (rgb * 2 - 1, +Y up in v), `orm` is r = AO, g = roughness factor,
  b = metallic factor; each string is a registered procedural id or a URL (absolute, or relative to
  `ctx.assetsUrl`), loaded with `createImageBitmap(..., { premultiplyAlpha: 'none', colorSpaceConversion:
  'none' })` and a full mip chain. Until a texture has loaded the factor alone is used.
- `alphaCutoff` (request `vehicle-pad-4`): a cut-out material (bar grating, perforated plate). The G-buffer
  shader and the shadow pass drop fragments whose base-colour alpha is under the cutoff (a model with such
  a material is drawn into the shadow maps per material group, the cut-out groups through a second shadow
  pipeline with uv and the base-colour texture; models without one keep the position-only pass). Near (a
  texel covers a pixel or more) the cut is dithered by half the alpha's screen gradient, which the TAA
  anti-aliases; far (4 texels per pixel and more, coarse mips) the test turns stochastic (keep with the
  mip-averaged alpha's probability), so a 77 % open grating stays 23 % covered at 60 m instead of vanishing
  or closing up. Measured on the lab's grating (`?grating=cutout|opaque`): bars 0.26 of the panel's pixels
  from 6 m, 0.23 from 60 m; its shadow passes 0.73 of the sun (open share 0.77), the opaque panel 0.
- `shadowSoftness` (terrain and regolith shading): written to RT4.a, see section 6.
- LOD: projected diameter of the bounding sphere in render pixels; LOD i + 1 replaces LOD i below
  `lodPixels[i]` (default 220, 60, 16). Within +-15 % of a switch size both LODs are drawn with
  complementary blue-noise dither patterns (TAA resolves the cross-fade); shadows use the dominant LOD.
- Culling: view frustum per instance for the G-buffer; cascade footprint and half-texel size for shadows.
- Specular anti-aliasing: Kaplanyan-Hill roughness widening from the screen-space normal derivatives.
- Wear / soot / frost / wetness are applied for `standard` and `terrain` shading. On `standard` materials
  (request `vehicle-pad-1`) soot and frost lie ON the paint, each as a DENSITY that is continuous in the
  layer's weight (instance value x vertex mask) and modulated by streaks in texture space (a noise of the
  mesh UV before `uvScale`: author UVs in metres, u round the part and v along it; where a cell is smaller
  than a pixel the pattern gives way to its mean). Frost is a coat with a thickness (request
  `vehicle-pad-11`): `density = saturate(weight x (0.75 + 0.5 x streaks))`, runnels of 8 cm x 1.2 m; the
  coat covers by `smoothstep(0, 0.6, density)`: a thin one is a translucent haze through which paint and
  markings show, greyed, from a weight of about 0.6 it is opaque rime, cool white (0.90, 0.94, 1.0) at
  roughness 0.95, no metal. Measured on the layers panel: at weight 0.35 every pixel between 1.96 and 2.72
  of the clean paint's level (the full coat: 3.16) and 99 % of the steps between neighbours under 0.05 of
  the way from paint to coat; the coverage mask it replaced had bare-ish and full-white pixels side by
  side there (1.72 to 3.23, steps to 0.47: dashes). Soot (request `vehicle-pad-7`):
  `density = saturate(weight x (0.67 + 0.66 x streaks))`, the streaks a noise in [0, 1] of cells 6 cm x 1.5 m
  (and 24 cm x 6 m) along v that gives way to its mean under a pixel. A thin deposit is a grey veil with a
  little warmth (the albedo is multiplied towards (0.42, 0.38, 0.33) by `smoothstep(0, 0.5, density)`:
  tiles, seams and markings still show), a thick one neutral black (towards (0.022, 0.021, 0.020) by
  `0.96 x smoothstep(0.2, 0.85, density)`; request `vehicle-pad-13`: it was a saturated brown, (0.50, 0.38,
  0.26) and (0.030, 0.024, 0.019) by `0.94 x smoothstep(0.3, 1, density)`); roughness goes to 0.92 by
  `smoothstep(0, 0.7, density)` and the metalness out by `smoothstep(0.15, 0.9, density)`. Weight 0.25 is
  a grey veil (about two thirds of the paint's luminance), 0.5 dark grey, 1 near black; nothing has an
  edge unless the weight has one. The clear
  coat and the anisotropy written to RT4 are multiplied by
  `(1 - smoothstep(0, 0.35, soot density)) x (1 - frost cover)`: a sooted or frosted tank has no mirror on
  top. `terrain` shading keeps plain blends of the masks (grime on site structures).
- **Wet line.** The mesh system reads `'ocean.wetness'` (published by the ocean feature: the physics swell
  plane, an influence radius and the wet line for up to 8 vessels at the water). A `standard` / `terrain`
  fragment within `plane.w` of a slot's plane point whose height above the plane is below the wet line
  (`normal.w`, 2 cm soft edge) gets wetness 1, combined by max with `MeshInstance.wetness`. Nothing to do in
  the vehicle package: a hull drawn through a `MeshBatch` shows its wet line as soon as the ocean publishes
  the buffer. With the default buffer (count 0) the output is unchanged bit for bit.
- One batch = one storage buffer and a handful of draw calls per (model, LOD, caster class, material).
  Use one batch per feature (or per logical group); `begin` / `finish` every frame.

Primitive builders for labs and props: `boxMesh`, `sphereMesh`, `planeMesh`, `cylinderMesh` (with tangents).

### 10.1 The texture store's uploads: a budget in BYTES a frame (core-textures, 2026-12-08; request fleet-pads-1)

What a frame hands the GPU process is bounded in bytes, not in the page's milliseconds (a band of rows costs the
page almost nothing and the GPU process a great deal: a whole 2048-square map in one frame was a batch of 511 ms
there). The store writes at the frame's beginning (`core.textures`, before the features' `prepare`): level 0 in
bands of whole rows, the mip chain a level a frame; a texture and its view are created when its decode ends,
never in a frame; a texture is bound only when its last level is whole (a material shows its neutral, then the
reduced copy, then the full map).

- `TEXTURE_UPLOAD_BYTES_PER_FRAME` (2 MiB, exported from '@/render/core'): derived from the GPU process's own
  cost, 0.29 to 0.46 ms a MiB of bands (0.83 at the worst fit), for 2 ms of it a frame.
- `MeshSystem.setTextureUploadBytes(bytes: number): void` - the frame's budget.
- `MeshSystem.setTextureUploadBudget(ms: number): void` - KEPT in its old unit: `ms / 2` times the default (the
  app's 2 is the default; a held transit's 8 is four times it).
- `MeshSystem.takeUploadBytes(bytes: number, label: string): boolean` - A FEATURE'S OWN WRITE COUNTED IN THE
  FRAME'S ONE BUDGET (true: write now, counted under `label`; false: a later frame). A feature takes what the
  store left. A feature that writes geometry or textures of its own in a frame asks here first.
- `MeshSystem.textureWrites(sinceMs: number): TextureUploadFrame[]` - the frames that wrote since that moment of
  the page's clock: `{ frame, at, budget, bytes, textures: TextureFrameWrite[], features: { label, bytes }[] }`,
  `TextureFrameWrite = { label ('mesh.tex.<url>'), bytes, bands, bandsLeft, mips, mipsLeft }`; the last 64 kept.
  It is what names a slow frame's writes (the app's legs spec reads it).
- `MeshSystem.textureUploads(): TextureUploadStats` - `{ pieces, images, bytes, budget, maxFrameBytes, maxPieces,
  lastMs, maxMs }`.
- `MipGenerator.generateLevel(texture, level): void` - one level from the one above (`generate`'s pass for it).

---

## 11. Utilities: `coreOf(ctx)`

```ts
interface CoreApi {
  meshes: MeshSystem;
  shaders: CoreShaderLibrary;                 // + has(), chunkVersion(), expand(), tracked(build), pendingCompilations(),
                                              //   compilations(): { pending, total } (modules and pipelines started / still compiling),
                                              //   warm(items): Promise<void>, warmed(), warming(): { pending, total } (section 5)
  mips: MipGenerator;                         // mips.generate(texture): render-based mip chain (needs RENDER_ATTACHMENT)
  shadowPassLayout: GPUBindGroupLayout;       // group 1 of drawShadow pipelines
  reportError(message: string): void;         // -> window.__test.errors
  createSceneBindings(group, firstBinding, sets): SceneBindings;
  fullscreenPipeline(desc): Tracked<GPURenderPipeline>;
  createTarget(label, format, scale, usage?): ManagedTarget;   // follows the internal resolution
  setCloudShadowParams(params): void;         // section 7
  addEmissiveHint(luminance, coverage, inside?): void; // exposure: a bright emitter over sky pixels; `inside`: one seen through a cabin's windows (section 13)
  sequenceIndex(): number;                    // the frame's place in the temporal sequences (section 13, "Frame-exact capture")
  createTextureChecked(desc): GPUTexture;     // out-of-memory error scope; use for every large allocation
}
```

**Binding sets.** `createSceneBindings(group, firstBinding, ['shadow', 'atmosphereLuts', ...])` returns
`{ wgsl, layoutEntries, nextBinding, entries(), version() }`: paste `wgsl` into the module, spread
`layoutEntries` into your bind group layout, rebuild the bind group from `entries()` whenever `version()`
changes. Sets and the names they declare:

| Set | Declarations |
|---|---|
| `shadow` | `shadowCascades: texture_depth_2d_array`, `shadowU: ShadowUniforms` (include chunk `shadows`) |
| `transparency` | `aerialPerspectiveTex: texture_3d<f32>`, `cloudsScreenTex`, `cloudsDepthTex: texture_2d<f32>`, `aerialTransmittanceTex: texture_3d<f32>` (last: request `atmosphere-clouds-4`) |
| `sceneDepth` / `sceneDepthOpaque` | `sceneDepthTex` / `sceneDepthOpaqueTex: texture_depth_2d` (read with `textureLoad`) |
| `sceneDepthHalf` | `sceneDepthHalfTex: texture_2d<f32>` (unfilterable; `textureLoad`) |
| `sceneColor` / `sceneColorTransparent` | `sceneColorTex` / `sceneColorTransparentTex: texture_2d<f32>` |
| `atmosphereLuts` | `transmittanceLut`, `skyIrradianceLut: texture_2d_array<f32>`, `skyViewLut: texture_2d<f32>` |
| `env` | `envProbeCube: texture_cube<f32>`, `envSh9: EnvSh9` (`struct EnvSh9 { c: array<vec4f, 9> }`) |
| `cloudShadow` | `cloudShadowMapTex`, `cloudCoverageMapTex: texture_2d<f32>` |
| `oceanNearField` | `oceanNearField: OceanNearField` |
| `oceanWetness` | `oceanWetness: OceanWetness` (`struct OceanVesselWater { plane, normal, params: vec4f }`, `struct OceanWetness { count: vec4u, vessels: array<OceanVesselWater, 8> }`; meaning in the `'ocean.wetness'` contract comment) |
| `plasmaWindow` | `plasmaWindow: vec4f` (`'vfx.plasmaWindow'`: rgb = the reentry sheath's luminance through a lee-side cabin window, cd/m^2; a = plasmaIntensity; published by vfx, default zero; request `cockpit-13`) |
| `gbuffer` | `gbufferAlbedoTex`, `gbufferNormalTex`, `gbufferMaterialTex: texture_2d<f32>` (`textureLoad`; never in a group set inside `drawGBuffer`) |

Visibility of the entries is fragment + compute (uniform buffers also vertex).

**Fullscreen passes.** `fullscreenPipeline({ label, fragment, targets, layouts?, depthStencil? })`: `fragment`
is WGSL with `@fragment fn fs(in: FullscreenOut) -> ...`; `frame` and `fullscreen` are included for you;
`layouts` are groups 1... Draw with `pass.setPipeline(p.get()); pass.draw(3);`. The triangle is at clip
z = 0: with `depthCompare: 'equal'` it touches sky pixels only, with `'less'` geometry pixels only.

**Targets.** `createTarget(label, format, scale)` returns `{ texture, view, size, version, destroy() }`;
texture and view are replaced (and `version` incremented) when the internal resolution changes.

Also exported from `@/render/core`: `MipGenerator`, `createSolidTexture`, `createTextureChecked`,
`readTexturePixels`, `f32ToF16` / `f16ToF32`, `mipCount`, frame maths (`buildProjection`, `taaJitter`,
`sunAt`, `sunVisibilityAt`, `planetshineAt`, `shineVisibleFraction`, `discVisibleFraction`), exposure helpers (`sunny16Ev`,
`exposureFromEv100`, `ev100ForMidGrey`).

`CoreRenderer` (what `createRenderer` returns) adds to the `Renderer` contract: `core`, `resources`
(`reset(key)`, `isDefault(key)`), `setDeterministic(on, { cycleNoise? })` (with `cycleNoise` the blue-noise offset `frame.misc.zw` keeps cycling from the count of frames since the call, reproducibly, so a jittered march resolves as in the running game: request `vfx-6`; lab query `&deterministic=1&noise=cycle`), `setJitter(enabled)` (identical sub-pixel sampling
every frame, for A/B readbacks), `setExposureOverride(ev100 | null)`, `exposureInfo()`,
`setContactShadow(params)` / `contactShadow()` / `contactShader` (the rules of the screen-space contact shadow,
section 13; for tuning and A/B pictures), `setShadowDebug(flags)` (switches of the sun-shadow filter, only in
a page opened with `shadowdebug=1`),
`readHdrPixels(target?, rect?)` and `readHdrStats(target?)` with target `'hdr'` (the scene target before
TAA, internal resolution) or `'resolved'` (TAA output, display resolution), `readDepth()` (`'scene.depth'`),
`resetPerf()`, `passStats()`, `featureOrder()`, `frameContext`.

`createRenderer(canvas, gpu, defs, options)`: `options.quality` (partial `QualitySettings`),
`tilesUrl` / `skyUrl` / `assetsUrl`, `onError`, `perfFeatures` (attribution mode), `governor` (partial
`GovernorConfig`: `budgetMs`, `pressure`, `share`, `pixelExponent`, `qualityExponent`, `qualityMin`, ...;
section 20.2).

---

## 12. Photometric conventions

Luminance in cd/m^2, illuminance in lux, linear sRGB primaries. Before writing to the HDR target multiply
by `frame.exposure.x` and clamp with `writeHdr`.

| Quantity | Value |
|---|---|
| Solar illuminance above the atmosphere | 128,000 lux (`BodyDef.emission`, scaled by 1 / d^2); colour (1.036, 0.994, 0.953) |
| Solar disc | angular radius 0.00465 rad; mean luminance E / (pi sin^2) = 1.9e9 cd/m^2 |
| Lambert surface, albedo rho, sun at incidence theta | L = rho E cos(theta) / pi: white (0.8) at normal incidence 32,600 cd/m^2; sunlit ground (0.25, about 100,000 lux through the atmosphere) about 8,000 = 10^4 cd/m^2; lunar regolith (0.12) 4,900 |
| Exposure | `exposure = 1 / (1.2 x 2^EV100)`; EV100 15 -> 2.54e-5 |
| Sunny 16 | `EV100 = log2(E / (1.2 pi))`: 128,000 lux -> 15.05. At that exposure a sunlit 18 % grey card is 0.18 in the HDR target, white (0.8) is 0.8 |
| Earthshine on the Moon at full Earth | 15 lux -> 0.57 cd/m^2 on regolith: 2.2e-5 at EV 15, 0.36 at EV -1 |
| Sun disc in the HDR target | 1.9e9 x exposure: 48,000 at EV 15, far above `HDR_MAX` at lower EV: saturates at 60,000 (intended; it still drives bloom) |
| Magnitude-0 star | 2.54e-6 lux; about 5 cd/m^2 over one 1440p pixel |
| `HDR_MAX` | 60,000 (pre-exposed). `rgba16float` overflows at 65,504 |

Emissive surfaces state luminance directly (`PbrMaterialDef.emissive`): a 300 cd/m^2 display is 0.0076 in
the HDR target at EV 15 (invisible in sunlight) and 0.25 at EV 10.

---

## 13. Exposure, TAA and the governor

- `frame.exposure` / `frame.ev100` are constant within a frame. Auto-exposure meters lit geometry only
  (depth != 0, luminance above 0.008 cd/m^2 and within 10 EV of the brightest lit pixels): arithmetic mean
  of the lit range to mid-grey with the compensation curve `clamp((EV - 4) x 0.08, -1, 0.8)`, capped so
  the 99th percentile stays below 4 x mid-grey. Below 0.5 % lit coverage the photometric prior is used
  alone (sunny 16 x sun visibility at the camera when a lit body, a lit vessel, any lit geometry or the
  unoccluded solar disc itself is in view; EV -6, the dark-adapted floor `EV_DARK_FLOOR`, otherwise: the
  Milky Way then lies two stops under mid-grey; the target is clamped to `EV_MIN` = -7 after compensation);
  between 0.5 % and 10 % the two are blended. The sun of the prior (and of the bounds under the sun) is the
  sun at the camera: above every atmosphere after the air on the way (request `sky-lighting-10`), inside one
  after its air less what a clear air mass under a high sun takes (`sunThroughAir`: the transmittance
  towards the sun, luminance-weighted, over `SUN_AIR_CLEAR` = 0.75, capped at 1; request
  `atmosphere-clouds-10`): unchanged with the sun 35 degrees up and more (0.03 EV at the 31 degrees of the
  mission's launch), 0.8 EV lower at 10 degrees, 1.6 at 1 degree seen from 7 km, five on the ground at
  sunrise, so a frame of dawn sky is not exposed as noon. **At twilight the sky counts** (request
  `atmosphere-clouds-11`): the sun's direct light dies in the last two degrees over the horizon (0.076 of it
  through the Earth's air at 2.3 degrees, 0.023 at 1 degree, 0.010 at half a degree) while the sky loses a
  stop, and after
  sunset the ground is lit by the sky alone, which is ten times brighter than the ground it lights: metered
  on geometry, the frame went to mid-grey ground under a white sky the moment the disc was gone. So where
  less than 5 % of the sun's light arrives directly (`SKY_SUN_NONE`; wholly from 0.5 %, `SKY_SUN_FULL`: the
  sun low, under the horizon, behind a mountain or the Moon) and the camera is inside an atmosphere, an
  exterior or map view is metered a second time with the sky's pixels counted as lit ones (what is brighter
  than their 90th percentile, the glow about the sun, at that level) and the rules under the sun let go, and
  the two targets are mixed by `twilightSkyWeight`; from 6 to 12 degrees under the horizon the sky hands
  back to the night's metering. The weight is 1 before the disc reaches the horizon: the target has no
  step there (over the Earth's ground it comes in between 1.6 and 0.5 degrees). Frames with the sun 2
  degrees up and more, the night and views from above the air are untouched. `CameraState.exposureCompensation` (EV, positive = brighter),
  `minEv100` (lower bound of EV100) and `kind: 'interior'` are honoured. An interior view meters the
  geometry within 8 m by its LOG-AVERAGE over everything above the floor, without the 10 EV range
  (request `cockpit-3`), with two terms on top (requests `cockpit-5`, `cockpit-6`): a night key (the target
  is `INTERIOR_NIGHT_KEY_EV` = 1.5 EV darker when the near log-mean is at or below 4 cd/m^2, not at all
  from 64 cd/m^2 up, smoothly in between, times the hidden part of the solar disc at the camera,
  `1 - sunVisibility`: a cabin lit by its floods and displays in the Earth's shadow or at night is
  displayed dim, a cabin that is as dim by day behind small windows is not) and a bounded highlight term
  (the 99th percentile of the near histogram is kept below `INTERIOR_HIGHLIGHT_CAP` = 48 x mid-grey, but it
  may raise the target by at most `INTERIOR_HIGHLIGHT_MAX_EV` = 1.25 EV above the log-average target). So
  sunlit hardware up to 48 x mid-grey keeps its surface, a sun patch several hundred times brighter than
  the cabin stops the camera down by 1.25 EV and still blows out, the shaded cabin sits a stop to two under
  mid-grey. Exterior and map metering do not know these terms.
- **The sun seen from space** (request `sky-lighting-10`). A camera above every atmosphere meters with the
  sun's illuminance after the air between it and the sun (`atmosphereTransmittanceAlong(point, dir,
  snapshot, defs)`, the CPU twin of the transmittance tables, luminance-weighted): just over the limb that
  air leaves a few per cent, and what is near the camera is lit by the same light. When the disc is in the
  frame, that illuminance is also a floor: the target is at least its sunny 16 minus
  `SUN_IN_FRAME_MARGIN_EV` = 1 (`MeterInput.sunInFrame`; exterior views only). A frame of night side with
  the sun rising over the limb was exposed for the night side (EV100 5.7: the arc burned white, the glare
  over everything); it is now exposed for the light it looks into (about EV100 9-10). With the sun well
  clear of the air nothing changes (the transmittance is 1); cameras inside an atmosphere are unchanged.
- **Bright areas of a few per cent** (request `cockpit-12`). Lit pixels more than `INTERIOR_BRIGHT_RATIO`
  = 16 times the cabin's log-mean, near (a sun patch on the console) or far (the Earth in a window), are
  counted. As their share of the frame grows from `INTERIOR_BRIGHT_FROM` = 1 % to `INTERIOR_BRIGHT_FULL` =
  8 %, the highlight cap tightens (log-linearly) from 48 to `INTERIOR_BRIGHT_CAP` = 12 x mid-grey, the 99th
  percentile of every lit pixel takes part, and the bound grows from 1.25 to `INTERIOR_BRIGHT_MAX_EV` = 3 EV.
  Only where that helps: when the bright area's median would still stand more than
  `INTERIOR_BRIGHT_HOPELESS_EV` = 3 EV over the cap at the full rule (direct sun on white paint, a window
  1,000 times the cabin) the extra stop-down fades out, since it would cost the cabin and save nothing.
  Example (unit test): a cabin at 30 cd/m^2 with a 5 % patch 6 EV above it is stopped down 1.9 EV; the patch
  shows at 235 / 255 (252 at the cabin's own exposure: flat white) and the cabin at 64 / 255 (125 alone).
  The seat's view with 8 % of day-side Earth (40-180 times the cabin) is stopped down 3 EV: cloud tops at
  +4.8 EV over mid-grey, land and ocean at +2.7, the cabin in the dark tones.
- **What fills the frame through the windows** (request `cockpit-7`). The lit geometry beyond 8 m (the
  full histogram minus the near one: the Earth, the Moon, the pad) is metered by the exterior rule
  (arithmetic mean of its lit range to mid-grey with the compensation curve, `HIGHLIGHT_CAP` on its 99th
  percentile, the bound under the sun). That value, `evOutside`, stops the interior target DOWN by the
  weight `smoothstep(INTERIOR_WINDOW_FROM = 0.1, INTERIOR_WINDOW_FULL = 0.4, share of the frame)`; it never
  opens the exposure (a night side in the window leaves a lit cabin alone), and sky pixels count for
  nothing (they are in neither histogram). From the seat the windows are a few per cent of the frame and
  the cabin is metered by the rules above (a bright Earth there brings the bright-area rule in); with the eye at the window the Earth is exposed as from outside and the
  window frame is a silhouette; between a tenth and four tenths the picture is in between (at a quarter of
  the frame the camera is half-way in EV: the cabin dark and the Earth still clipped), so aim views at one
  or the other. `exposureInfo()` reports `outsideFraction`, `evOutside` and `outsideWeight`. Lab:
  `window.__integration.sitAtWindowBelow(lean)` puts the eye `lean` of the way from the seat to the window.
- **The world in the windows of the seat's view** (request `cockpit-16`). From the seat the windows are
  2-8 % of the frame and a sunlit Earth, the lunar ground or a noon sky in them stand nine to ten stops over
  a cabin keyed to mid-grey: no single exposure and no tone curve shows both. Two things happen, both driven
  by "the outside": lit geometry beyond `INTERIOR_RANGE` plus the sky pixels between `LUMINANCE_FLOOR` and
  `SKY_METER_MAX` = 200,000 cd/m^2 (a THIRD histogram, of sky pixels only: a daylight sky, not black space,
  not the solar disc; it is used for nothing else). Its weight (`exposureInfo().farWeight`) is
  `smoothstep(INTERIOR_OUTSIDE_FROM = 0.2 %, INTERIOR_OUTSIDE_FULL = 0.8 % of the frame)` x
  `smoothstep(INTERIOR_OUTSIDE_OVER_FROM = 3, INTERIOR_OUTSIDE_OVER_FULL = 6 stops)` of its log-average over
  the cabin's: a night side, black space or a twilight no brighter than the cabin's lamps weigh nothing.
  (1) The key: the cabin's target is raised by `INTERIOR_OUTSIDE_KEY_EV` = 2.25 EV x the weight (the cabin's
  log-average at Y 0.04, as in photographs taken in a cabin: Apollo 7 and LM interiors sit at 0.03); the
  other interior rules only ever ask for more, the larger stop-down counts. (2) The outside's own exposure:
  the pixels beyond `INTERIOR_RANGE` (the sky included) are multiplied by `interiorFarGain(farLevel, ev100,
  farWeight)` <= 1, which puts the 90th percentile of the outside (`farLevel`) `INTERIOR_FAR_STOPS` = 3
  stops over mid-grey, just under the tone curve's white: cloud tops and a noon sky bright, sea and land in
  the mid-tones, the limb against black. It is one fullscreen triangle at the depth of the range with a
  multiplying blend (pass `core.interiorFar`, after `drawTransparent`, before the resolve and the bloom): the
  depth test is the mask, per pixel and jittered with the frame, so the window's edge is anti-aliased by
  the resolve and nothing is blurred into a halo; the bloom sees the window as it is shown. The gain follows
  its target over a quarter of a second (at once after a cut) and is 1 again once the windows fill the
  frame and the exposure itself is the outside's (the rule above). For feature authors: what you draw in
  `drawTransparent` over far pixels (glass, its reflections and dirt) is scaled with them; the HDR target
  after the frame holds the scaled values; the histograms are taken before (absolute luminance, unscaled).
  Sunlit hull within 8 m of the eye is cabin to the meter and stays clipped.
- **Two exposures in an interior view** (request `core-22`, round picture-stability 9; the lead's law of 2026-12-15: IN THE
  COCKPIT THE EYE SEES BOTH - the world through the windows exposed as the chase view of the same moment exposes it, the
  cabin as rule 9 exposes it, meeting at the window's frame). A switch, OFF until the lead turns it on in the game:
  `RendererOptions.twoExposures`, `coretwo=1|0` in a page's address, `VITE_CORE_TWO=1` in the env of a run's page server,
  the stage `meterTwoExposures` (`__core.setStages`). With it on, in an INTERIOR view: every G-buffer pixel whose material
  is `MATERIAL_INTERIOR` (section 6) is THE CABIN's, every other pixel - geometry or sky, the vessel's own hull in a
  window's well, an effect - THE OUTSIDE's. The meter's pass sorts its samples by the material id (the cabin's binned at
  their true luminance, the HDR value over `frame.cabinExposure`; a word of its buffer counts every cabin sample, those
  under the floor too) and meters twice (post/exposure.ts `outsideMeterInput`, `cabinMeterInput`, `MeterInput.cabinSamples`):
  THE OUTSIDE by every exterior rule of this section and 13.1 over its own samples, every share counted against them (the
  panes' hints, `inside`, as exterior hints of the outside, their coverage over its samples; an unmarked hint is not the
  interior view's; "something lit is in view" is the frame's, the sunlit vessel the eye sits in included: a window onto
  black space with the craft in the sun has the chase view's own prior, sunny 16), adapted by the exterior law (rule 5);
  THE CABIN by the interior rules (key, night key, highlights, bright areas against the frame's samples, rule 9) over its
  samples alone, without the window's stop-down, cockpit-16's key and the far gain (they read the outside, and the outside
  has its own exposure now), adapted by the interior law. THE FRAME IS EXPOSED FOR THE OUTSIDE: `frame.exposure` /
  `frame.ev100` are the outside's, and every feature draws, blooms and is resolved as in an exterior view of the same
  light; `core.interiorFar` does nothing. `frame.cabinExposure` / `frame.cabinEv100` are the cabin's: a feature that writes
  `MATERIAL_INTERIOR` writes their light pre-exposed by it (the cockpit's gain `cabinExposure / exposure`), and what it
  draws over the outside in `drawTransparent` at `frame.exposure`. The resolve writes each output pixel's class into the
  history's alpha (1 the outside, 0 the cabin) and rescales every tap of the history by its own class's exposure ratio
  (bilinear between at the window's edge: a pixel that was cabin and is window now keeps the cabin's ratio for what it
  held, then is clipped against this frame's neighbourhood); the bloom's history takes the frame's ratio. A cut cuts both
  (the cabin's exposure is the frame's in every other view, so a cut into the cockpit starts it where the chase view's
  stood); `renderExact` meters and holds both; `setExposureOverride` pins the frame's (the outside's),
  `setCabinExposureOverride(ev | null)` the cabin's; a rig's `exposureHint` steers the frame's; `exposureCompensation`
  applies to both, `minEv100` to the frame's. `exposureInfo()`: `twoExposures`, `cabinEv100`, `cabinTargetEv100`,
  `outsideShare`, `cabinOverride`. Exterior and map views, and interior views with the switch off, do not change (every
  recorded meter input to the bit; unit `tests/unit/render-core/exposureTwo.test.ts`). The cost: one readback a frame as
  before (four bytes more), one load of RT2 per meter sample while the switch is on.
- **The meter sees what is lit, not what emits** (request `vfx-4`). The histogram is taken before the
  transparent pass: terrain, water, clouds, hulls and whatever a plume LIGHTS are in it; the flame, the
  splash crown and the fireball are not, whether they stand in front of geometry or of the sky. And while
  the sun lights the scene (`sunVisibility` from 0.05, fully from 0.3) the metered pixels and the emitter
  hints may raise the target to at most `SUNLIT_HIGHLIGHT_MAX_EV` = 0.5 EV above sunny 16: sunlit white
  sits just under display white there, and anything brighter clips and blooms instead of turning noon
  into dusk. (A frame full of sunlit cloud or snow is therefore shown at half to two thirds of white; the
  mean alone would have put it at a third.) At night, in an eclipse and in a cabin nothing is bounded.
- **Daylight does not open up either** (request `vfx-7`). While the sun lights what is in the frame, the
  exterior target is also bounded from below, at sunny 16 minus `SUNLIT_SHADOW_MIN_EV` = 0.5 EV: a frame
  of dark ground with a sunlit hull in it (the chase view of a lift-off once the lit pad has left the
  frame) stays at the daylight exposure instead of opening by a stop or two, a sea of albedo 0.06 beside a
  white hull stays dark blue, and the sky no longer pumps as the lit share of the frame changes. Three
  gates, all of them needed before a camera would hold its exposure: the solar disc at the camera (the
  same `sunVisibility` ramp as the upper bound); sunlit surfaces in the frame (pixels at or above
  `SUNLIT_SURFACE` = 0.25 of a white surface square to the sun on 0.02 % to 0.2 % of the frame,
  `SUNLIT_EVIDENCE_FROM / _FULL`: an overcast, the shadow side of a hull lit by the planet, the night side
  under a sunlit orbit hold none and are metered as before); and the sun 10 to 25 degrees or more above
  the horizon of the ground under the camera (`MeterInput.sunElevationSin`, `SUNLIT_ELEVATION_MIN /
  _FULL`: a lunar landing under an 8 degree sun and a dawn splashdown are metered as before). The core
  computes the elevation for the nearest body; `exposureInfo().sunlitFloor` is the weight of the bound
  (0..1). Interior views are never bounded.
- **Brighter than the sun can make it** (request `vfx-8`). Under the same visibility gate, pixels and
  emitter hints above `SUNLIT_OVER_WHITE` = 1.5 times the luminance of a white surface square to the sun
  (ground under a flame, glints, the flame's own hint) may raise the exterior target by at most
  `SUNLIT_SPOT_MAX_EV` = 0.25 EV over what the frame without them asks for: they clip, as the flame does.
  The same quarter stop bounds the highlight term as such: the brightest per cent of a sunlit frame (a white
  mount, a hull, the apron in the outer light of a flame: at or under sunlit white, so not told from it by
  their luminance) raises the target by 0.25 EV at most over what the frame's mean and the prior ask for.
  A frame that is bright as a whole (sunlit cloud tops, snow) keeps the half stop of the upper bound through
  its mean. So a daylight lift-off holds its exposure within a quarter of a stop whether the apron under
  the flame is in the frame or not, and a white object on a few per cent of a daylight frame sits a little
  over 4 x mid-grey (within a tenth) instead of exactly under it; at night that apron is what the camera
  exposes for, as before.
- **A cut between views** (request `cockpit-14`). When `CameraState.kind` changes between two frames
  (chase to cockpit, flight to map, and back) the exposure follows the metered target with a time constant
  of `CUT_ADAPT_TAU` = 0.06 s for `CUT_ADAPT_SECONDS` = 0.75 s, in both directions and through the dark
  range: the new shot's exposure, a third of a second after the histogram of the new view has arrived,
  instead of an eye adapting at 0.8 EV/s (eleven stops from a sunlit exterior to the cabin were three to
  four seconds of black picture). Inside a view the rates are unchanged (`ADAPT_UP`, `ADAPT_DOWN`,
  `ADAPT_DARK`). A rig that wants no fast adaptation keeps its kind.
- **Emitters** (requests `vfx-1`, `vfx-4`). A plume, a reentry trail or a fireball is invisible to the
  meter. A feature that draws one and wants the camera to react calls
  `coreOf(ctx).addEmissiveHint(luminance, coverage)` in `prepare`, every frame it is in view:
  `luminance` = representative luminance of its visible part (cd/m^2), `coverage` = fraction of the frame
  it covers (over the sky or over geometry alike: neither part is metered otherwise). In exterior
  and map views the hint is added to the histogram as lit pixels of that luminance and coverage, and it
  raises the photometric prior towards the exposure that keeps the emitter below 4 x mid-grey: fully from
  1 % coverage (`EMISSIVE_FULL`), in proportion below, not at all under 0.02 %. So a trail across a night
  sky is exposed for the trail, RCS puffs on a lander in shadow stop the camera down part of the way, and
  in daylight a plume over the sky counts exactly like the same plume over the ground. Hints apply to the
  next frame's metering; adaptation speeds are unchanged. An interior view ignores them, because their
  provider does not know the cabin's windows. For an interior view there is the third argument (request
  `cockpit-19`): `addEmissiveHint(luminance, coverage, true)` from whoever knows the panes says "the panes
  show an emitter of this luminance (an entry sheath, a plume passing the windows), and they cover this
  share of the frame". It then counts as part of the outside seen through the windows, like a sunlit world
  or the daylight sky in them ("The world in the windows of the seat's view", below): from 0.2 to 0.8 % of
  the frame and three to six stops over the cabin, the cabin is keyed up to 2.25 EV low and the pixels
  beyond the cabin (what is drawn over them in `drawTransparent` included) are shown at their own exposure,
  the brightest tenth three stops over mid-grey. Exterior and map views ignore a hint so marked. Adaptation 2.5 EV/s towards brighter scenes, 0.8 EV/s towards darker ones, and exponential (the same constants as rates per second) while the gap is large: 70 % of a 15 EV jump is taken in half a second. Below EV -3 (`DARK_ADAPT_EV`) the fall is dark adaptation: a constant 0.12 EV/s (`ADAPT_DARK`), 25 s for the three stops down to the floor; the way back up keeps its rate, so one lit pixel in view ends it at once (request `sky-lighting-3`). Between 0.5 % and 10 % of the frame lit, the target is a mix of the photometric prior and the histogram; a lit area BRIGHTER than the prior (a plume and its cloud at night) is followed alone from 2 % (`LIT_FULL_BRIGHT`, request `vfx-3`).
- **Sunlit transparents** (request `core-17`, round picture-stability 6; `post/exposure.ts` `LitHint`, `withLitHints`).
  A surface the sun LIGHTS that you draw in `drawTransparent` (a ring system; a sunlit veil) is invisible to the meter
  like an emitter, but it is not one: tell it with `coreOf(ctx).addLitHint(luminance, coverage)` in `prepare`, every
  frame it is in view (several calls add up). `luminance` = the mean luminance of its visible lit pixels (cd/m^2, not
  pre-exposed; shadowed parts of it count at what they are), `coverage` = the share of the frame it covers. The meter
  adds its pixels to the histogram of lit geometry at that luminance and its coverage to the sunlit share of the frame
  (`MeterInput.lit`; rule 8 (b)'s `sunLitFraction`), so every rule reads it as a sunlit surface: the lit share and "something
  lit is in view" for the prior, the rules under the sun, the evidence of surfaces in the beam for the bound from below
  and the incident-light bound (a frame whose only lit thing is Saturn's rings, the camera in the sun: from the dark
  floor to sunny 16 of Saturn's light + 0.1, the A ring at about half of sunlit white). It raises no prior and the
  emitters' rules (3, 4, 7) do not see it. In an interior view it is part of what is seen beyond the cabin (it goes
  into the histogram, not the near one). Where it is drawn over geometry, both count. Without a hint nothing changes,
  to the bit. With the camera itself in a shadow (no sun at the camera) the rules under the sun do not hold there, and
  rule 10 of section 13.1 holds the told surface by the incident-light bound of the unoccluded sun that lights it (the
  rings alone from inside Saturn's shadow at EV 8.63, as with the camera in the sun). THAT SUN IS THE CORE's, NOT YOURS
  TO SEND (request core-21, round picture-stability 8): the star's illuminance at the camera's distance with no body and no
  air in the way (`MeterInput.sunUnoccluded`, stated in a frame with a told surface); for a surface outside every
  atmosphere it is the sun at the surface (Saturn's rings: within 0.3 % from 37 radii, 0.5 % from Iapetus's orbit). A TOLD
  SURFACE THAT IS OPAQUE GEOMETRY (request core-23, round picture-stability 9: a giant's cloud deck, its lit disc) is told
  with `addLitHint(luminance, coverage, true)`: the histogram already holds its pixels, so it adds none and no sunlit share,
  and it counts for rule 10 alone (its evidence and its seat). A told surface
  dimmer than a quarter of a white card in that sun (the rings' unlit face from inside the shadow, a fortieth of it) is no
  evidence of the beam: the frame is metered by its mean, the told surface about mid-grey (on the request's three hints
  alone EV 4.7 to 5.6). You send nothing new. Unit tests `tests/unit/render-core/exposureLitHint.test.ts`.
- TAA / TAAU: Halton(2, 3) jitter of 8 samples (8 / scale^2 when upscaling, at most 32) in `frame.proj`;
  the resolve runs at display resolution (jitter-aware 3 x 3 reconstruction, closest-depth velocity,
  5-tap Catmull-Rom history, YCoCg variance clip), RCAS sharpening in the tonemap pass. Write correct RT3
  velocity for everything that moves on screen, or it will ghost. History weight is halved when the view
  turns more than 2 deg per frame or at warp >= 50x. `frame.animate` is false in deterministic mode: do
  not animate noise then. The history is rescaled by this frame's exposure over the last one's before it is
  used (it is pre-exposed), so an adapting exposure leaves no brightness lag in the resolved image.
- **What is composited after the G-buffer has no velocity of its own.** Pixels covered by clouds, the
  atmosphere or a transparent carry the velocity of the opaque surface or sky behind them. That is
  intended (request `atmosphere-clouds-2`): the resolve's neighbourhood clip bounds what the wrong
  reprojection can do, and a volumetric feature keeps its own temporal filter with its own motion. Where
  that is not enough, the feature writes `'post.reactive'` (next item).
- **Reactive mask** (`'post.reactive'`, request `ocean-4`). A surface whose pattern changes without a motion
  vector that describes it (wind waves, a plume's turbulence) is blurred by its own history. A feature with
  `requires: ['post.reactive']` may draw into the mask (r8unorm, render resolution, cleared to 0 by the core
  every frame) in a pass of its own in `compositeAtmosphere` or `preTransparent`: the view from
  `ctx.resources.get('post.reactive')` as the only colour attachment, `loadOp: 'load'`, blend operation
  `max`, no depth attachment (test against `'scene.depth'` in the shader). The resolve multiplies the
  history weight of a pixel by `1 - value`. Measured on per-pixel noise that is new every frame: the
  frame-to-frame change of the resolved image is 0.06 with mask 0, 0.34 with 0.5 and 0.72 with 1. Use the
  smallest value that keeps the detail (0.3-0.5 for resolved waves): a reactive pixel is anti-aliased by
  this frame's 3 x 3 reconstruction alone.
- Screen-space AO (GTAO, 2 slices x 6 steps per side) and contact shadows (a march towards the sun over
  max(0.3 m, 1.5 % of the distance)) are computed at half resolution from `'scene.depthOpaque'` and RT1;
  AO multiplies ambient light only (`Surface.ao`), the contact term multiplies the sun.
- **The contact shadow near the camera** (requests `cockpit-10`, `vehicle-pad-10`; `lighting/ao.ts`). A depth
  buffer says what is in front of a point of the ray, not whether the ray goes through it. Beyond 8 m the
  march keeps its first rule: 10 samples, shadowed where a sample lies behind a surface by less than 0.6 x
  the march length. Near the camera that rule drew what is not there: a ray that passes behind the
  SILHOUETTE of a wall counted as inside it for 18 cm of depth, hit or missed by the jittered 3 cm steps (a
  one-bit stipple beside every cast shadow at arm's length, which is not the cascade filter's noise: with
  the contact shadow off it is gone, with the filter's turn or cross-fade off it stays), a thin rail shadowed
  everything within 18 cm behind it, and a face seen at a grazing angle shadowed itself where the depth of
  the pixel beside it was taken for its own. Within `nearRange` (8 m, dithered into the far rule):
  a surface point in the receiver's own tangent plane, or under it, is never in the way; where the ray goes
  behind a surface between two samples the place is found by bisection (4 steps) and the depth by which it
  is behind THERE decides; an occluder counts as `thicknessTexels` = 2 texels of the finest sun cascade
  thick (what the cascade cannot draw: 1.2 cm from a cabin, 2.3 cm outside), giving way to the far rule's
  thickness between 3 and 8 m; 20 samples; and an occluder only counts if it touches the receiver (the ray
  is behind it within one thickness of its start: a contact line), is thin (the ray is seen again within
  two thicknesses: a rail, a cable, a handle) or is entered through its visible face (`thinOnly`,
  `crossShare` = 0.3: the foot of a wall, where the cascades leak light): the cascade draws the shadows of
  the rest. Measured on the two requests' frames (`tests/browser/integration/contact.spec.ts`): isolated
  dark pixels on a window well's floor from the cabin 4.41 % -> 0.00 %; the band beside a grab bar from
  2.5 m 28.5 px wide and ragged -> a line of 15.3 px that stands off the bar. `ContactShadowParams` /
  `CONTACT_SHADOW_DEFAULT`; `CoreRenderer.setContactShadow` switches single rules (`CONTACT_SHADOW_LEGACY`
  is the first rule everywhere), and `contact=first` in a page's address runs the pass as it was. A rule
  that exists and is not the game's: `fade` / `interiorFade` (no contact shadow where a cascade texel covers
  many pixels).
- Bloom is threshold-free and linear (13-tap downsamples, no Karis average), mixed at 4 %, and shaped as a
  glare spread function (request `atmosphere-clouds-7`): of the energy it spreads, every level twice as
  wide carries `BLOOM_FALLOFF` = half of the one before, the widest included, which is a point spread that
  falls with about the third power of the distance, as the veiling glare of a lens does. A saturated
  source keeps a clipped core a few of its diameters across and a veil that falls steeply, with no
  plateau: the sun at EV 13 in a 60 degree view reads 255 out to 1.4 % of the frame height, 153 / 255 at
  5.6 %, 55 at 11 %, 7 at 21 %, 1.6 at 28 %. The widths are fixed relative to the FRAME, not in pixels:
  6 levels for a frame 720 pixels high, one more for every doubling (`bloomLevelCount`, `bloomWeights` in
  `src/render/core/post/postProcess.ts`), and the profile at 1440 is the one at 720 within 2 levels of
  255. The energy a source hands to the bloom is unchanged (4 % of it, conserved through the chain).
- The tonemapper is AgX with a linear toe (requests `sky-lighting-3`, `sky-lighting-7`): from 1 stop under
  mid-grey upwards the image is AgX alone (mid-grey at 117 of 255, 1 stop under it at 84); from 6 stops
  under it downwards display-linear = `TOE_GAIN` (0.48) x scene-linear on the colour as a whole, so a dim
  colour keeps its hue and a smooth falloff has no foot (a grey at -4 / -5 / -6 / -7 / -8 stops shows as
  15.4 / 8.3 / 4.4 / 2.2 / 1.1 of 255; the sigmoid alone gave 13 / 3.4 / 0.8 / 0.2 / 0.1 and turned a warm
  grey rust-brown on the way); a smoothstep in stops of scene luminance over the five stops between
  (`TOE_START_STOPS` -1, `TOE_FULL_STOPS` -6). The join is that wide because AgX's log-log slope there is
  1.5-1.9 and the toe's is 1: joined over one stop, every smooth gradient (a glare, a terminator, a
  twilight sky) lost 40 % of its display contrast within half a stop at 21 -> 16.5 of 255 and showed a
  contour there. Now the slope changes by at most 0.12 per quarter stop; no grey moved by more than 1.8 of
  255. Bright saturated colours desaturate towards white over the
  last four stops and are white from about 6.5 stops over mid-grey (an orange 1.6 : 0.8 : 0.2 shows as
  233, 204, 146 at +3 stops, 253, 241, 209 at +5). `displayLinear()` in `src/render/core/post/tonemap.ts`
  is the same arithmetic on the CPU; `tests/browser/render-core/exposure.spec.ts` holds the canvas to it.
- Saturated sources keep their energy (ARCHITECTURE 10.4): the spatial reconstruction of the resolve and the
  bloom chain are linear, and the history clip does not cut very bright values down, so a sun disc of a
  few pixels or a stable glint at `HDR_MAX` reaches the bloom. Measured on a 9-pixel disc at `HDR_MAX`:
  the resolved peak is 60,000 two frames after the disc appears and 95 % of the disc's energy is in the
  resolved image once it has settled. Fireflies are rejected in one place only, the temporal blend of the
  resolve, which runs in a reversible tonemap space: a value that is bright in one jittered frame and dark
  in the others converges towards the dark ones. Two consequences: a highlight smaller than a pixel that
  flickers under the jitter does not bloom (keep sub-pixel emitters stable; the mesh system widens
  roughness for specular AA), and a pixel that turns from dark to saturated takes time to be believed
  unless its whole 3 x 3 neighbourhood is bright: the core of a new source is there at once, its rim
  (and with it the full glow) builds up over about two seconds. Darkening is immediate.
- `frame.qualityScale` (0.5..1): multiply march step counts and particle counts by it. The core lowers it
  when the measured GPU time exceeds 92 % of the 11 ms budget and only when it is at 0.5 lowers the
  internal resolution (`QualitySettings.renderScaleMin..Max`, steps of 1/16). It restores in the opposite
  order, a step at a time, when the frame PREDICTED after the step is at or under 85 % of the budget, the
  share the calibration's solver fills a profile to (section 20.2: the measured time scaled by the cost
  model's exponents; the fixed recovery line of 72 % is gone since 2026-12-01). It is 1 in deterministic mode.

### Frame-exact capture (`renderExact`)

A reference image must be the same picture on every load (ARCHITECTURE 31.3; request `lead-3`). Everything
that integrates over frames is at another phase after another number of frames, so a capture "N frames after
idle" is not: `window.__test.renderExact(frames)` (contract `TestApi`; every page made with `createLabApp`
has it) restarts the sequences, renders exactly `frames` frames and holds the last one. It is
`CoreRenderer.renderExact(frames, renderFrame)`, where `renderFrame` is the page's own frame function at the
fixed deterministic step (it must end in exactly one `render`); a page with a loop of its own calls it from
its test hook and skips its frame while `renderer.holding` is true (the core refuses `render` during a hold
anyway). Precondition: deterministic mode, presentation time frozen, `isIdle()`.

What the core does, in this order:

1. **Restart, with the one step in the frame index.** `frame.frameIndex` steps by 2 to 65 frames, to
   `EXACT_METER_FRAMES` (16) short of a multiple of `SEQUENCE_ALIGN` (64): it stays monotonic (caches are
   stamped with it) and a continuity test (`last === frameIndex - 1`) fails once. From here to the last
   frame of the capture the frames are consecutive. The frame uniforms' `time.z` / `counts.z` count from 0
   (they are the frames since the last restart; the same as the frame index until the first restart). The
   TAA jitter index is 0 and the history is dropped; the blue-noise offset is at its origin;
   `frame.realTime` is 0; the first frame is its own predecessor (`prevSnapshot`, `prevCamera`); the
   sun-shadow cascades forget their captures (every cascade is rendered in the first frame, the stagger
   starts over); the emitter hints of the frame before are dropped. Then every feature's `resetTemporal()`
   is called (below).
2. **Exposure (the lead-in).** Metered from nothing over `EXACT_METER_FRAMES` frames of the restarted
   sequences: each waits for the histogram of the one before and takes its target at once, which is the
   value the scene settles at (not where the frames before the capture had left the adaptation). The value
   is then held for the capture. An exposure override (`setExposureOverride`, the labs' `ev=`) stays as it
   is; the lead-in frames are rendered all the same. If a feature is not idle after these frames (the step
   of 1 is a cut to some: the terrain fades every tile in again), the other 48 frames of the block of 64 are
   rendered, the sequences restart WITHOUT a step and the exposure is metered again, `EXACT_SETTLE_ROUNDS`
   (8) times at most. `exactInfo()` says how many rounds it took and who was busy after the first.
3. **The frames.** The sequences restart once more, without a step (features are told again): the first
   frame's `frameIndex` is a multiple of 64, so a phase taken from it with a power of two (`frameIndex & 3`,
   `frameIndex % 64`) starts at 0. Exactly `frames` frames are rendered in ONE task: nothing that arrives
   meanwhile (a tile, a decoded texture, a compiled module, a read-back) is taken in between them. `idle`
   in the result is false when the renderer was not idle before or after them: the harness then waits for
   idle and asks again.
4. **Hold.** `render` draws nothing until `renderExact` is called again or `setDeterministic(false)`;
   `waitFrames` keeps counting the display's frames. The promise resolves two animation frames after the
   last submit, when the held frame is on screen.

**What a feature must do** (`TemporalFeature`, exported by the core; add `resetTemporal?(): void` to your
feature object). The rule: after `resetTemporal()` the next frames depend on the scene and on the count of
frames since, never on the frames before. Reset there

- every history you blend with: reprojected clouds or volumes, accumulated foam or wetness, a progressive
  map that is refined over frames (shadow or coverage maps updated in rounds, an environment probe that
  converges), temporal filters of your own;
- every phase: a round robin (`face = n % 6`), a rotation of a noise or sample pattern, a jitter index, a
  stagger of updates. Take phases from `frame.frameIndex` with a power of two up to 16 (the sequences only
  start at frame indices that are multiples of 16), and everything else (a golden-ratio rotation, a round
  of 48 frames, a seed, an index into a sample table) from `coreOf(ctx).sequenceIndex()`: the frames since
  the sequences last started, 0 in the first frame of a capture and equal to `frame.frameIndex` until the
  first capture. The absolute frame index of a capture's first frame is a multiple of 64, a different one
  every time: a sequence that runs on it stands somewhere else in every capture. In a shader use
  `frame.time.z` (the same number);
- smoothed values that approach a target (a level-of-detail factor, an eased brightness): snap them to the
  target.

Nothing needs resetting that is a function of the snapshot and the camera alone, of `frame.realTime` (0 in
the capture) or of a history the core owns (`'scene.colorCopy'`, the TAA history, the shadow cascades, the
exposure). A feature whose history is keyed on frame continuity (`valid = last === frameIndex - 1`) and
whose phases are powers of two of `frame.frameIndex` is restarted by the step of 1 alone: its state in the
capture is that of the lead-in's frames (16, or 16 + 64 per extra round) and the capture's, from nothing.
`resetTemporal()` is called at every restart (before each metering and before the frames), so what it
restarts must be a function of the frames since, not work in flight. The core asks who is at work at the
end of the lead-in and after the capture's frames, never between a `resetTemporal()` and the frame after
it: a feature may stand at an origin there that its own `isIdle()` calls busy until its next frame (the
terrain's level ranges, snapped by the next selection; request `atmosphere-clouds-13`). Work that the
step itself starts (a fade, a map that is baked again) makes `isIdle()` false until it is done: the core
repeats the lead-in for it (step 2) and names the feature in `exactInfo().busyLeadIn`; a feature that is
still busy when the rounds are used up makes the capture `idle: false`, and the harness waits and asks
again.

Checked by `tests/browser/render-core/exact.spec.ts` (the same picture, to the bit, after another history
and on a fresh load; the hold) and `tests/unit/render-core/cascades.test.ts` (the scheduler after a reset);
the lead's proof over the integration lab is `tests/browser/shell/baseline-tooling.spec.ts`.

---

### 13.1 The look switch: the camera curve and the meter's bounds (requests `ocean-10`, `ocean-13`)

**THE GAME'S CURVE SINCE ROUND picture-stability 7 IS LOOK 11, THE FAMILY'S MEMBER 10b** (the lead's choice of 2026-12-15 on
the six-up sheets out/screens/picture-stability-7/j1-family/ and curve/; `DEFAULT_LOOK = 11`, post/tonemap.ts `FAMILY_10B`,
`agxFamily`). Its law: at and under a knee of 0.7 pre-exposed on the brightest inset channel, look 3 to the bit; above it
THE BRIGHTNESS from the brightest channel's shoulder with look 4's range - the knee's colour, all three channels by one
factor, its brightest display channel on a shoulder from its value and slope at the knee toward 1 (every grey look 4's: 1,
2, 4, 8, 16 x sunlit white at 233, 242, 246, 248, 250 of 255; the white card of the incident bound at 0.93 where it stood,
231) - and THE SATURATION given up along OKLab's hue by the stops over the knee: 6 % AT SUNLIT WHITE, 25 % AT TWICE, 55 %
AT FOUR TIMES, 85 % AT EIGHT, ALL AT SIXTEEN (a monotone cubic through the five points), the hue turned 0.4 of the way
toward the per-channel shoulder's (hueKeep 0.6). What it costs in hue (the twin, `family-table.txt` of round 7): a flame's
orange (1 : 0.42 : 0.14, OKLab 56 deg at the knee) turns toward yellow by 17, 13 and 10 degrees at 2, 4 and 8 x (73, 69,
66 deg; held at 56 by hueKeep 1, 92 / 74 / 69 under look 3); a sky blue (263 deg at the knee) turns toward cyan by 11, 6
and 5 degrees (252, 257, 258). ITS ONE FAULT, ACCEPTED BY THE LEAD AND NOT CURED: the sunset clouds are flatter than look
3's - an apricot-gold mass where look 3 has gold with relief: the cost of holding four stops over white in three tenths of
the display's range. Look 4 (the game's from 2026-12-15 to this flip) and look 3 are reachable on a measurement page only
(`corelook=4&coredebug=1`, `=3`; `__core.setLook`); the other members (10a, 10c, 10d) and looks 7 to 9 are gone from the
code (round 7's hand-off has their numbers). What follows of the switch's history is as it was written.

`RendererOptions.look`, `corelook=<n>` in a page's address, `VITE_CORE_LOOK=<n>` in the env of a run's page
server. THE SWITCH HAS THREE VALUES: 3, 2 and 1; anything else is the default. **Look 3 is the game's look
since the flip of 2026-12-01** (lead decision of 2026-12-01, commit `92a7368d`; `DEFAULT_LOOK = 3`): the
option, the tonemap pass and `displayLinear` / `agxDisplayLinear` default to it. It is look 2 AT AND UNDER
SUNLIT WHITE, TO THE BIT, and a long shoulder per channel above it ("The curve of look 3" below). THE METER
IS LOOK 2'S: its rules are not the curve's, and a `MeterInput` without `look` keeps them. **Look 2** (the
game's look from 2026-11-24 to the flip; docs/requests/ocean-10.md) stays reachable for one round as
`corelook=2`, to tell "my change" from "the new curve". **Look 1 is the game as it was before 2026-11-24,
to the pixel** (the tonemap pass compiles the text it always compiled and no rule of look 2 is evaluated);
it stays reachable as `corelook=1`. Each package re-states its level-holding tests ABOVE SUNLIT WHITE in its
next round (`NOTICE-core-7`, "The flip to look 3": nothing at or under it moves).

*The names, made one on 2026-12-02 (no pixel moved: the shader text of the default is the same to the byte
but for one comment, the CPU twin gives the same numbers, the image gate was run after it).* From the flip
to that day the shipped curve was called "look 3c" and was the switch's value 6 (`corelook=6`,
`LONG_SHOULDER[6]`), and the values 3, 4 and 5 were three rejected candidates. Those are deleted from the
shader's text generator, the CPU twin and the switch; the shipped curve IS look 3 (`corelook=3`,
`LONG_SHOULDER`, `Look = 1 | 2 | 3`). A page address or an env that still says `corelook=6` (or 4, 5) gets
the default, which is the same curve; documents of 2026-12-01 that say "3c" or "corelook=6" mean look 3.

**The curve of look 2** (`post/tonemap.ts`, `CAMERA_*`). The present curve from one stop under mid-grey
down (shadows, the toe, every dark scene) and mid-grey itself where it is (117 of 255); above it the
scene's own line (display-linear = 0.989 x scene-linear) up to 0.75 of display white, then a shoulder that
reaches white at 2.33 pre-exposed, 2.5 times sunlit white paper at sunny 16 (0.93), with no slope left
there; per channel on AgX's inset primaries, so a bright saturated colour still goes to white through AgX.
Greys, of 255:

| pre-exposed | 0.18 | 0.36 | 0.52 | 0.75 | 0.93 (sunlit white at sunny 16) | 1.3 | 1.86 | 2.33 | 4 | 8 |
|---|---|---|---|---|---|---|---|---|---|---|
| look 1 | 117 | 151 | 168 | 185 | 193 | 206 | 218 | 225 | 237 | 247 |
| look 2 | 117 | 161 | 190 | 224 | 241 | 253 | 255 | 255 | 255 | 255 |
| look 3 (the default; `corelook=3`) | 117 | 161 | 190 | 224 | 241 | 247 | 249 | 250 | 253 | 254 |

**The curve of look 3** (`LONG_SHOULDER`). Look 2 up to sunlit white (1.0 pre-exposed, 245 of 255), the
same lines on the same numbers. Above it every channel by itself along a shoulder that is white only at 16
pre-exposed (four stops over sunlit white), with four tenths of the colour held on its hue (look 2's value
of the colour at the knee's brightness, lifted): a sunset sky keeps its warm side and its clouds, a flame a
white core in an orange edge, a cloud deck or a window five to eight levels under look 2's white. Greys
above the table's: 245 at 1.0, 249 at 2, 255 at 16. An orange (1, 0.55, 0.25) at 2 / 4 / 16 times sunlit
white: 255,235,176 / 255,240,221 / 255,254,252 (look 2 at four times: 255,255,251). In warm highlights the
red channel can stand at 255 while the picture is not white (known, and accepted with the look).

The meter's bounds under the sun are not moved: it holds a daylight frame between sunny 16 - 0.5 EV and
+ 0.5 EV, so sunlit white lands between 253 and 211 of 255 with look 2 (it is 241 at sunny 16 itself), and
between 247 and 211 with look 3.

**The bound by the incident light, ON BY DEFAULT since 2026-12-02** (lead decision of that day, on the
maintainer's sheets; `post/exposure.ts`, `INCIDENT_MARGIN_EV`, `INCIDENT_BOUND_DEFAULT`,
`incidentBoundAsked`). TO TURN IT OFF, which is the meter as it was until then and is kept for one round:
`coreincident=0` in a page's address, `VITE_CORE_INCIDENT=0` in the env of a run's page server,
`RendererOptions.incidentBound: false`; on a page opened with `coredebug=1` also
`__core.setIncidentBound(on)`. (`coreincident=1` still means on.) A `MeterInput` states the bound itself
(`incidentBound`): one without the member is the meter without it, so no unit test of the meter moved with
the default. The half stop above sunny 16 that the highlight term may take is
what turns a frame of sunlit white (a cloud deck from orbit, snow, a white hull that is the only lit thing
in the frame) light grey: a reflected-light meter drags a white subject towards the middle. With the
bound, while the sun directly lights what is in the frame, the target is never darker than
`sunny16Ev(the sun's illuminance at the camera) + 0.1 EV`, where a perfect white diffuser square to the sun
stands at 0.93 pre-exposed (241 of 255). It only ever brightens. The illuminance is the meter's own
(`sunIlluminance x sunVisibility`: the star at the camera's distance, the visible share of its disc, the
air on the way as `sunThroughAir` counts it), so the bound follows the light (1.2 stops lower at Mars); it is
the light at the camera, not at each subject, and the meter is not told of clouds (under a cloud that dims
the direct sun the bound is too high by the cloud's transmittance: weaker, never wrong). Its weight is the
weight of the rules under the sun times the evidence of geometry in the beam (the bound from below's
evidence): none in a cabin, at night, at twilight, under an overcast, or where one emitter fills the frame.
Emitters, the sun's disc and glints do not move it: they clip or roll off. `ExposureInfo.incident` (the
weight) and `incidentEv` (what it took off the target) read it back. Unit tests
`tests/unit/render-core/exposureIncident.test.ts`; the A/B on the reference checkpoints:
`CURVE_AB=incident` (`tests/browser/integration/curve-ab.spec.ts`), sheets
`out/screens/core-support/curve-ab/incident-*.png`; what it does to which picture:
docs/handoff/core-support.md section 20 (a frame of sunlit white is brighter by up to 0.4 EV: the cloud deck
from 400 km 15.58 -> 15.18, the Earth from afar, a hull against black space; nothing gets darker and no
clipped share rises). The reference images it moves were re-recorded on 2026-12-02
(docs/handoff/lead-baseline-v2.md section 33).

**The meter of look 2** (`post/exposure.ts`, `METER2_*`; exterior and map views only, the cabin's metering
is untouched):

1. *The sky's bulk is held, by one stop at most* (lead decision of 2026-11-30; until commit 7a33550 it
   was held whatever it cost, which was three stops over an overcast sea and at sunset). Inside an
   atmosphere the target is raised towards the exposure that shows the sky's 90th percentile at 0.7
   pre-exposed (217 of 255), by the sky's share of the frame (none under 2 %, full from 10 %), within
   three bounds:
   (a) one stop at most (`METER2_SKY_HOLD_MAX_EV`) over the target the frame has without the rule: at
   sunset and at dawn the sky gets its stop, as a photographer gives it, and runs to white beyond it.
   Under an overcast (as read in c) the stop is counted from what the frame asks for without its
   highlights (its mean and the prior): nothing there is sunlit, what stands over the mean is the sea
   mirroring the bright band under the deck, and it has already taken 0.8 of a stop from 200 m up, so the
   sea is exposed alike from 2 m and from 200 m (ff09ca5; the first cut counted from the mean everywhere,
   which left the pad at sunset 0.4 of a stop for its sky);
   (b) never over the daylight bound for that sun (sunny 16 of the sun as it arrives + 0.5 EV, while the
   rules under the sun hold);
   (c) under an overcast the sky's bulk may stand at 0.95 pre-exposed (243 of 255,
   `METER2_SKY_MAX_OVERCAST`) before the rule acts at all. The meter is not told of the clouds; it reads an
   overcast from the frame: the sun stands 10 to 25 degrees up and more, no geometry in the frame is as
   bright as a surface in its beam (the evidence of the bound from below), and the sky's median is under
   0.15 to 0.2 of a white card lying on the ground in that beam (`METER2_OVERCAST_SKY_FULL` / `_NONE`; the
   game's overcasts: 0.08 to 0.14, a clear sky with its horizon in the frame: 0.19 to 0.23).
   By day it never binds. A sky that needs more than its stop runs to white: under an overcast the frame
   without its sky then stands at 0.08 to 0.11 pre-exposed (the pad's ground at noon: 0.073), under a low
   sun at 0.05 to 0.10, and the sky's bulk at 1.2 to 3.3 (the curve shows 253 of 255 from 1.3 and white
   from 2.33). The twilight metering of section 13 is not this rule and has no such bound: from the sun's
   last degree and a half on, sky and ground are metered together and the ground goes dark.
2. *Under a low sun a small bright subject does not set the exposure.* Inside an atmosphere, with the sun
   under 25 degrees (fully under 10) and above the end of twilight, and wherever the sky counts, for a frame
   that is a scene (lit pixels over 10 to 30 % of it): what stands more than 2 stops over the 75th
   percentile of the metered pixels counts at that level in the mean, and the highlight term may raise the
   target by 1 EV at most over what the mean and the prior ask for.
3. *A small emitter does not set the exposure at once.* A hint that covers up to 2 % of the frame may raise
   the target by 2 EV over what the frame without emitters asks for (not bounded from 6 %), and that frame
   counts as no darker than EV100 2: a pulse in a frame that is dark but for it puts the target at 4 (it
   was 12). An emitter that lasts earns its exposure: the bound rises by 4 EV for every second a small
   emitter has stood in the frame and falls at the same rate while it is gone (`MeterInput.emitterHeldSeconds`,
   kept by the meter and forgotten at a frame-exact restart), so a distant flame is exposed for after two
   to three seconds and a train of pulses earns nothing.
4. *An emitter that fills the frame is the scene.* From 10 to 20 % of the frame covered by one hint the
   rules under the sun let go.
5. *The meter stops down slowly* (lead decision of 2026-12-01; `METER2_STOP_DOWN_*`, `adaptEv100StoppingDownSlowly`,
   `lightRises`). The exposure RISES by half a stop a second while the frame is under three stops over
   its exposure; until then it rose by 2.5 EV/s at least and exponentially beyond (92 % of any jump within
   a second), and a splash crown one second long took the dawn splashdown from 9.55 to 11.69 and back.
   Opening up is as it was (0.8, and the slow dark adaptation under EV -3). Not slowed: a cut between
   views, the first frame, a frame-exact capture, a pinned exposure and a rig's hint (none of them comes
   through the law); the part of a jump beyond three stops (a frame that far over is white); and THE LIGHT
   ITSELF: while the meter's prior rises (the sun's light at the camera: a sunrise, the end of an eclipse,
   a lit body coming into a dark frame; an emitter told with `addEmissiveHint`: an ignition, a sheath)
   the exposure follows as before. What it slows is a brighter subject coming into the frame under the
   same light: a camera move, a canopy, a splash, cloud tops. A converged state is unchanged. Interior
   views keep the old law.
6. *The sun behind the limb's air does not light the frame* (round picture-stability 1, request `core-12`, B08;
   `MeterInput.sunDirectShare`, `SKY_SUN_FULL`, `SKY_SUN_NONE`). The rules under the sun (the cap over sunny 16, the
   bound from below, the incident-light bound) held from the solar disc's visible share alone. Above every atmosphere,
   at an orbital sunrise, the disc crosses the geometric limb while the limb's air still takes its light: the
   illuminance after the air is nothing or a few thousandths of the sun's, and the rules bound the exposure at sunny
   16 of that light - the target fell to `EV_MIN` for the three seconds of the crossing and the frame went white (EV
   5.2 to -2.3 from 400 km, then back to 6 in one step). Above the air the rules now hold by the share of the star's
   light that arrives (the visible share x the transmittance along the disc's centre ray), with the weights the sky's
   rule has for the same light inside an atmosphere: none under half a per cent (`SKY_SUN_FULL` = 0.005), whole from
   five (`SKY_SUN_NONE` = 0.05). Through the crossing the frame is metered as without a sun, and the rules come in as
   the light clears the air. With the air out of the way (the sun high over the limb, the Moon, a far camera) the
   share is the visible share and nothing changes; inside an atmosphere the sky's weight lets the rules go
   (`twilightSkyWeight`).
7. *A large emitter is never exposed more openly than its own light allows* (round picture-stability 1, request
   `core-12`, B09; `METER2_EMITTER_OWN_STOPS`, `METER2_EMITTER_OWN_FULL`, `drawnEmitter`, `EMITTER_AIM_*`). Whatever
   else the frame holds (a sun just over the limb and the bounds under it, a dark hull, the night), the target is at
   least the emitter's own exposure - the one that puts its luminance at the highlight cap (`HIGHLIGHT_CAP` x
   mid-grey), as the prior's emitter term does - less `METER2_EMITTER_OWN_STOPS` = 1 stop, by the share of the frame
   it covers: none under `METER2_EMITTER_SCENE_FROM` = 10 % (where rule 4 begins to call it the scene: a daylight
   flame of a few per cent of the frame still clips, requests `vfx-4`, `vfx-8`), whole from `METER2_EMITTER_OWN_FULL`
   = 15 %. Before it the trailer's sunrise entry fell about seven stops while the sheath covered a tenth of the frame,
   and the sheath was a white fireball from 16 to 120 m. It is a floor: it only stops down, and the top of the scale
   holds. THE SHARE AND THE LUMINANCE ARE THOSE OF WHAT IS DRAWN (round picture-stability 3, the lead's word): where
   an emitter tells its region (`EmissiveHint.region`), the meter measures the region's sampled pixels that the
   transparent pass made `DRAWN_GAIN` (1.25) times as bright and more (`MeterInput.histogramDrawn`); the emitter's
   level is their luminance-weighted mean, its share the part of them within `DRAWN_RANGE_STOPS` = 4 stops of it, and
   where that share is more than the hint's coverage, this rule and rule 4 take the drawn share and level. BY NIGHT
   THE RULE AIMS (round picture-stability 4, item 3; in the game since round 5, the stage `meterEmitterAim`,
   `MeterInput.emitterAim`): as far as the rules under the sun do not hold, the target is aimed so that the 98th
   percentile of the drawn emitter (`EMITTER_AIM_PERCENTILE`) stands at `EMITTER_AIM_PRE_EXPOSED` = 4 pre-exposed
   (246 of 255 on look 4's shoulder), by a weight in the logarithm of the drawn share from 0.05 to 1 % of the frame
   (`EMITTER_AIM_SHARE_FROM`, `_FULL`); by day the scene's exposure stands. Only an emitter that tells its region has
   a drawn histogram: today the entry's sheath (vfx/plasma.ts); a plume tells none.
8. *The shares that switched are weights* (round picture-stability 2, lead decision of 2026-12-08, B07; corrected in
   round 3; `shareWeight`, `histogramWeightOf`, `MeterInput.sunLitFraction`). Two parts of the meter switched at a
   share of the frame; both now weigh by it in the logarithm of the share, so that lit ground however little pulls
   the exposure in proportion and no phase of the jitter flips a rule from one frame to the next. (a) "Something lit
   is in view" (`LIT_PRESENT` = 0.02 %), once a switch between the dark floor and sunny 16 for the prior and on or off
   for the rules under the sun, is a weight over the decade under it. (b) The histogram against the prior for a lit
   area BRIGHTER than the prior asks for: once nothing under 0.5 % (`LIT_PRIOR_ONLY`), then linear to
   `LIT_FULL_BRIGHT` = 2 %; now, FOR SUNLIT GROUND, from `LIT_FROM` (0.05 %) to 2 % in the logarithm of the share,
   where the sun does not light the scene (by the weight of the rules under the sun). The share is the SUNLIT SURFACE
   as the lighting says it (`sunLitFraction`: each metered geometry pixel by the share of its light the sun's beam
   gives it, after the air, the eclipse, the cloud, the cascades and the contact shadow; counted by the histogram
   pass). Emitters and what they light (city lights, lamps, a plume and the ground it lights, a sheath) keep the
   linear ramp from 0.5 % and their own rules (the prior's emitter term, rules 3, 4, 7): with the lit share whatever
   lit it, the night side's city lights (0.82 % of the frame) had taken `leo-night` from EV -5.06 to 0.75. The log
   weight is on the bright side only: a lit area dimmer than the prior keeps its linear ramp (request `vfx-3`: a dim
   sparse area is shown dark, never washed). (c) The meter's sun is the picture's disc share where the disc is in the
   frame (`meterSunVisibility`, exposureMeter.ts `discVisibility`, summed over the jitter's cycle `DISC_CYCLE` = 8),
   the spheres' exact share where no point of it is: the two lunar sunrises of the measure (the terrain over the
   sphere, f-sunrise-moon; under it, f-sunrise-moon-low) follow the picture, with no near-black frame and no white
   one. Not changed, each already a smooth weight or not a share of lit ground: the ramp of a dim lit area, the
   evidence of sunlit surfaces (`SUNLIT_EVIDENCE_*`), the emitter's share in the prior (`EMISSIVE_FULL`), rules 1 to 4
   and 7, the cabin's rules and the lit range.
9. *The cabin's brightest tenth is held at or under 0.6 pre-exposed* (lead decision of 2026-12-15, round
   picture-stability 5, on round 4's proposal; `INTERIOR_TENTH_*`, `histogramQuantile`, `cabinTenthLift`; INTERIOR
   views, of every look: the one rule of this list for the cabin). The cabin is keyed by the log-mean of the geometry
   within 8 m, and a cabin by day holds many near-black pixels - the displays' backgrounds, the recesses - that pull
   that mean down: in the parking orbit (`sweep-cockpit-leo`) the camera opened to EV 3.92, the cabin's 90th
   percentile stood at 0.85 pre-exposed, the sunlit panel face at 237 of 255, the walls at 217 to 225 and the displays
   pale. A camera in a sunlit cabin keys the light. So the target is raised until the 90th percentile of the near
   histogram (every sample above the floor; interpolated in the logarithm within its bin, so that it moves with the
   counts and not by the bin's eighth of a stop) stands at 0.6 pre-exposed, under the display curve's knee (0.7): the
   lit paint a light mid-tone, the window's world allowed over. It is a FLOOR ON THE EV, SMOOTH: nothing while the
   tenth stands a quarter of a stop or more under the line (`INTERIOR_TENTH_SOFT_EV`), all of what it asks from as much
   over, C1 between; it only stops down, never opens the camera, and a cabin whose brightest tenth is under the line
   keeps its exposure to the bit. It acts on the target the cabin's other rules have set (the key, the highlights,
   the bright areas, the window), before the camera's own compensation and floor; the far pixels' gain
   (`interiorFarGain`) keeps the window's world at its level. On the recorded inputs: `sweep-cockpit-leo` EV 3.92 ->
   4.39 (its tenth 0.835 -> 0.6), `sweep-app-cockpit` (tenth 0.18) and `lunar-surface-cockpit` (0.11) unchanged. A
   `MeterInput` states it (`cabinTenth`): one without the member is the meter without the rule; the renderer asks for
   it by its stage `meterCabinTenth` (on; `__core.setStages({ meterCabinTenth: false })` on a page with `coredebug=1`
   for the A/B). Unit tests `tests/unit/render-core/exposureCabinTenth.test.ts`.
10. *A told sunlit surface brings the incident-light bound of the sun that lights it* (lead decision of 2026-12-15,
   round picture-stability 6, request `core-17`; `MeterInput.lit`, `LitHint`, section 13 "Sunlit transparents"). The
   incident-light bound holds by the sun AT THE CAMERA; a sunlit transparent told with `addLitHint` (Saturn's rings) is
   lit by the unoccluded sun wherever the camera stands. So, where the meter's input asks for the incident-light bound,
   the told surfaces in that sun's beam (luminance at `SUNLIT_SURFACE` of a white card in it and more, over
   `SUNLIT_EVIDENCE_FROM` to `_FULL` of the frame) hold the exterior target no darker than sunny 16 of the unoccluded
   sun + `INCIDENT_MARGIN_EV` - also from inside a planet's shadow, where the bound at the camera has no weight: the
   rings alone go from EV 9.54 (their mean) to 8.63, as with the camera in the sun. THE UNOCCLUDED SUN IS THE SUN AT THE
   SURFACE, NOT THE LIGHT AT THE CAMERA (the lead's ruling, built in round picture-stability 8 for request `core-21`;
   `MeterInput.sunUnoccluded`): the star's illuminance at the camera's distance with no body and no air in the way, which
   the renderer states in a frame with a told surface. Round 6 took `sunIlluminance`, which the renderer gives after the
   solid body - 0 lux in a planet's shadow - so every told surface stood "in the beam" of no sun and the bound was sunny 16
   of nothing: the rule itself sent the target to `EV_MIN` and the rings burned white with the stars up (EV -3.96, -4.67,
   -5.39 settled and still falling from 37, 15 and 6 radii). Now from there the rings' unlit face (a fortieth of a white
   card: no evidence of the beam) is metered by its mean, about mid-grey; with no sun at all (0 lux) there is no rule. For
   a told surface inside an air the unoccluded sun stands too high: the bound is weaker, never wrong. Not at twilight
   where the sky counts, not where one emitter fills the frame (rule 4), never in a cabin; it only ever brightens; without
   a told surface nothing changes (every recorded input to the bit). `ExposureInfo.incident` / `incidentEv` include it.
   Unit tests `tests/unit/render-core/exposureLitHint.test.ts`. RESTATED IN ROUND picture-stability 9 (request `core-23`, the
   lead's ruling on the giants' round 5 sheet, its third column): THE SEAT IS `TOLD_SEAT_EV` = 0.767 - a white card under
   that sun at 0.59 pre-exposed (sunny 16 + 0.767: Jupiter 11.06, Saturn 9.31 on the sheet's pages), not the general
   bound's 0.93 - AND THE RULE SETS THE TARGET THERE BY ITS WEIGHT, FROM EITHER SIDE, as an incident-light meter sets an
   exposure (a bound that only brightened left a giant's disc at the cap under the sun, sunny 16 + 0.5, or at the general
   bound's + 0.1, its zones in the display curve's shoulder). A giant's deck tells its lit disc (giants/deckHint.ts,
   `addLitHint(..., true)`: geometry, no pixel added), so its own seat governs it and not the general bound at the camera.
   The general bound (`INCIDENT_MARGIN_EV`, every frame without a told surface: every Earth and Moon view) does not move.
11. *An emitter that lights a scene may clip by two stops* (lead decision of 2026-12-15 on round picture-stability 6's sheet
   of the night lift-off, j3-night/sheet-night-stops.png; round picture-stability 7, item 3; `EMITTER_LIGHTS_STOPS`,
   `emitterLightsWeight`, `withEmitterLights`; `EmissiveHint.lights`, `MeterInput.emitterLights`). From the ground at
   2.8 km the night lift-off as metered was a spark in black; two stops more open the stack, the towers and the steam read
   in the flame's light and the steam keeps its billows (at four the steam's core is gone). So: where an emitter SAYS IT
   LIGHTS THE SCENE (`coreOf(ctx).addEmissiveHint(luminance, coverage, false, region, true)`: its feature puts its light
   on what stands about it - a plume's flame on the steam, the stack, the ground), NO SUN LIGHTS THE VIEW (1 - the sun's
   weight at the camera, `SUNLIT_VISIBILITY_MIN` to `_FULL`, times 1 - the evidence of sunlit surfaces in the frame,
   `SUNLIT_EVIDENCE_FROM` to `_FULL` of the lighting's `sunLitFraction`: a sunlit body or hull in view is a lit thing it
   does not light) and IT IS NOT THE SCENE (1 - rule 4's weight on its own coverage, 10 to 20 % of the frame), its hint
   is metered as if 2^(2 x the weight) times dimmer - in the histogram, the prior's emitter term and rule 3 alike - so
   where the hint holds the frame's exposure it holds it two stops more openly and the flame goes to white through the
   shoulder; where it does not hold it, the frame is metered by what it lights as before. Where such an emitter tells
   its region, rule 7's aim by night aims its hottest part the same two stops higher (16 pre-exposed at full weight).
   NOT: by day (the weight is 0 exactly: no day scene moves, every recorded day input to the bit); an emitter that does
   not say it - the entry's sheath, the subject, which lights nothing, keeps round 5's aim (17.42 at 16 m); an emitter
   that fills the frame (the night chase's flame, whose hint covers 28 % of the frame, is the scene: rule 4); an interior
   view (its hints are the panes'). On round 6's recorded input of the night lift-off from the ground at 2.8 km, the
   flame told: EV 15.41 -> 13.65. The renderer asks for the rule by its stage `meterEmitterLights` (on in the game); a
   measurement page may take the frame's brightest exterior hint for one that lights (`meterLightsAssumed`, off). Today
   no feature says it (request vfx-17 asks the plume's flame to): until then the rule moves nothing. Unit tests
   `tests/unit/render-core/exposureEmitterLights.test.ts`. THE LEAD's CHOICE (b) OF ROUND picture-stability 8's TWO (round 9):
   IN A FRAME WITH NO SUN ON THE VIEW IN WHICH ONE HINT SAYS IT LIGHTS THE SCENE, EVERY EXTERIOR EMITTER's HINT IS METERED
   TWO STOPS DIMMER - the flame and what glows with it, its steam and its cloud - each by the weight above with its OWN
   coverage in rule 4's term (a hint that fills the frame is still the scene). Round 8 found that the hint holding the night
   lift-off's exposure is the steam's (26,770 cd/m^2, no word of its own), the flame's being capped at the night's white
   (1,500) and counted as its glare (vfx-17 resolved, eedb945c: the flame says `lights`). By day the weight is 0 exactly;
   an interior hint (`inside`) is never dimmed.
12. *With nothing in the sun's beam, a hull in its own shadow opens the exposure* (round picture-stability 9, item 4; the
   lead's law after the mission critic's deep-space pictures: a craft alone against black is exposed for its sunlit hull; a
   hull in shadow with nothing else in frame is not left crushed when the exposure has room to open - and then the stars
   come out, as they do for an astronaut's eye in shadow; `MeterInput.litBodyInView`, `shadowOpens`, the stage
   `meterShadowOpens`, on in the game). "Something lit is in view" counted a vessel whenever it stood in the sun, the side
   the camera sees or not, so the prior was sunny 16 and a hull seen from its shadow side on a few per cent of the frame was
   held by the dim side's slow ramp (0.5 to 10 % of the frame, linear: request vfx-3) near the daylight exposure: black.
   Now, where the camera is in the sun and NOTHING IN THE FRAME STANDS IN ITS BEAM - no sunlit body (by its phase), no
   solar disc, no told surface (`litBodyInView` false) and no geometry at a quarter of a white card in that sun
   (`SUNLIT_SURFACE`, over `SUNLIT_EVIDENCE_FROM` to `_FULL` of the frame: the rule's weight is one less that evidence) - a
   vessel is a lit object only by what of it the frame shows lit, and a lit area dimmer than the prior counts by its share
   in the logarithm (`LIT_FROM` 0.05 % to `LIT_FULL_BRIGHT` 2 %), as sunlit ground brighter than the prior does: a hull on 3 %
   of the frame in a planet's shine of 2 cd/m^2 is metered by itself (EV about 3.3, where the brightest stars stand over
   white), and a hull with nothing on it above the floor leaves the dark-adapted floor (the stars and the Milky Way). A
   sunlit part in the frame, however small, is the brightest thing there and what a meter of reflected light exposes for:
   the rule acts on nothing (the lit range, 10 EV under the brightest, leaves the shadow side out). Not at night (no sun at
   the camera: the prior is the floor already), never in a cabin; without the stage, or with a lit body, the disc or a
   told surface in view, every input to the bit. Unit tests `tests/unit/render-core/exposureShadow.test.ts`.

*The top of the scale* (not a numbered rule; `METER2_EV_MAX`, `EV_MAX`): EV100 21 with look 2's meter (every look but
1; round picture-stability 2, lead decision of 2026-12-08), 16.5 with look 1. It is what the brightest emitter of the
game needs with a stop of margin: the entry's sheath at its stated flux asks for 19.96 at 16 m (19.63 at the lunar
return's peak); until then the top was 18 and the night entry's sheath sat there, a white ball at 16 m. Nothing by day
reaches it. The list's rules 1 to 11 are said in full in the text of `post/exposure.ts` (rule 5 at
`adaptEv100StoppingDownSlowly`, rule 9 at `INTERIOR_TENTH_*`, rule 11 at `EMITTER_LIGHTS_STOPS`); round picture-stability 6
brought this list up to them.

Measured (the A/B of 2026-11-17 for the two looks and of 2026-12-01 for the sky rule within its bounds,
`tests/browser/integration/curve-ab.spec.ts`; sheets under `out/screens/core-support/curve-ab/`, the sky
rule's as `meter2-*.png`). The dawn splashdown of the real app, EV100 before the contact / with the
canopies in the frame / 15 s after it: 8.9 / 12.5 / 8.5 with look 1 (the sea black for the eight seconds
of the canopies), 9.87 / 10.77 / 9.53 with look 2 (the sea's median at 85, 54 and 50, and 84 of 255). In
the first second after the contact the splash crown itself, a quarter of the lit pixels at ten times the
sea, takes the frame's own target up by 2.2 to 2.7 stops with either look, and the exposure follows it
(9.55 -> 11.69, still 11.05 a second later). Look 1 -> look 2: splashdown under overcast 9.89 -> 10.89;
the open sea under an overcast (the checkpoints `ocean-climb-2m` and `-200m`) 9.84 -> 10.84 and 11.02 ->
11.23; the pad at sunset 9.65 -> 10.15. In all of these the sky's bulk stands at 1.2 to 3.3 pre-exposed
and 5 to 23 % of the frame has a clipped channel: the sky's 90th percentile is 11 to 60 times the median
of what is under it there, which is more than the curve holds once the frame is exposed for what is under
the sky. The pad at noon, the lift-off, low orbit, the glint, the lunar surface and the night: unchanged
in exposure. Not cured by the meter: the entry's peak of g, where the vfx gives no hint (request `core-8`).

**How look 3 was chosen (history; the lead's orders of 2026-12-01; none of the rejected curves is in the
code since 2026-12-02).** Look 2 is white at 2.33 pre-exposed, 1.2 stops over sunlit white: a sunset sky, an
overcast sky over a sea exposed for, a cabin window, a sheath's core stand over it. Four candidates kept look
2 at and under a knee and gave what stands above it a shoulder that is white only at 16. Two held the colour
on its hue alone (the knee at sunlit white, and at 0.76 where look 2's own shoulder begins; then the switch's
values 3 and 4): they took a plume's white core and gave the canopies a salmon cast, and the lower knee put
sunlit white paper at 229; rejected. One ran the shoulder per channel and held no hue ("3b", then the value
5): the plume and the canopies as in look 2, the sunset sky a pale cream; rejected. The fourth ("3c", then
the value 6) is the per-channel shoulder with four tenths of the hue held: it is the game's look, LOOK 3.
Greys, of 255:

| pre-exposed | 0.75 | 0.93 | 1.0 | 1.3 | 2 | 4 | 8 | 16 |
|---|---|---|---|---|---|---|---|---|
| look 2 | 224 | 241 | 245 | 253 | 255 | 255 | 255 | 255 |
| look 3 (and the two rejected with the knee at sunlit white) | 224 | 241 | 245 | 247 | 249 | 253 | 254 | 255 |
| the rejected lower knee | 224 | 229 | 230 | 235 | 242 | 249 | 254 | 255 |

Measured by the maintainer on the reference checkpoints before the flip (2026-12-01, the pass switched on
one and the same frame with `__core.setLook`; sheets `out/screens/core-support/curve-ab/shoulder-*.png`,
numbers `curve-ab/shoulder/<name>.json`, where look 3 is still `look6`; docs/handoff/core-support.md section 18), look 2 -> look 3, in %
of the frame, pure white / a clipped channel: `pad-sunset` 10.5 -> 0.0 / 14.6 -> 5.2; `ocean-climb-2m`
18.2 -> 1.5 / 12.0 -> 0.2; `sweep-cockpit-leo` 6.2 -> 0.6 / 6.0 -> 3.5; `reentry-peak-heating` pure white
0.25 -> 0.13. No pixel at or under sunlit white changes; 30 of the 33 checkpoints move, 8 of them in more
than 1 % of their pixels. No curve gives a cloud deck relief that its exposure has taken: the two
checkpoints that pinned EV100 14 over a deck (`ocean-climb-400km`, `ocean-climb-20km`) are exposed by the
meter since the re-record that follows the flip.

**Read-outs for measurements.** `CoreRenderer.meterInput()` returns a copy of what the meter evaluated in
the last frame (its three histograms as arrays, the hints, the sun): a recorded scene's metering can be
replayed with `meterExposure(input)` outside the page. A page opened with `coredebug=1` finds
`globalThis.__core = { renderer, look, displayLevel(preExposed), setLook(look) }` (any page, the app's
included; nothing in the game reads it; `setLook` puts the tonemap pass under another curve from the next
frame on, for an A/B on one frame, and leaves the meter alone).

## 14. Perf and attribution

- Name your own passes `<featureId>.<pass>`: `timestampWrites: ctx.perf.gpuPass('my-feature.march')`
  (undefined without `timestamp-query`; pass it through). CPU zones: `ctx.perf.cpuBegin/cpuEnd(name)`;
  counters: `ctx.perf.counter(name, value)`.
- `window.__perf` (`PerfSnapshot`, computed on access): rAF, CPU and GPU percentiles over the last 300
  frames, `passes` (latest), `features` (p99 per feature id and `core`), `qualityScale`, `renderScale`.
  `cpu` is the zone named `'frame'` when the app brackets its frame function with
  `ctx.perf.cpuBegin('frame')` / `cpuEnd('frame')` (the lab app does), else the renderer's own time. The
  zone is still open while `renderer.render()` resolves its numbers, so its time enters the window when it
  closes (request `app-integration-1`; before that fix `cpu` was always the renderer's own time).
- Draws inside core-owned passes (`shadow`, `gbuffer`, `water`, `background`, `transparent`, `overlay`)
  cannot be timed separately in one pass. **Attribution mode** (`createRenderer(..., { perfFeatures: true })`
  or `?perf=features` in a lab) runs each feature's hook in its own pass named `<featureId>.<hook pass>`
  with loadOp `load`: `features[id].gpuMs` is then exact. Perf specs use it. In normal mode one frame in
  64 is rendered in attribution mode and the measured shares split the pass time, so the breakdown stays
  close without the extra passes.
- **Measure with the GPU busy.** An RTX 5090 with only a lab's 1-2 ms of work per frame clocks down:
  the same pass then reads 2-5 times longer and its p99 is unstable (TAA 0.32 ms idle, 0.10 ms inside a
  9 ms frame). Budgets are for the game's frame: add a ballast pass of about 7 ms while measuring (see
  `tests/browser/render-core/core.perf.spec.ts` and the `heavy` probe in `labs/render-core/probes.ts`,
  which encodes it in the `compute` hook, away from the core's copies) with `?governor=off&scale=1` so
  quality and resolution stay at 1. Calibrate any synthetic load while it is running, not on the idle
  GPU (`governor.perf.spec.ts`: a 40-iteration burst on the idle GPU read up to 6 times too slow).
- **A long pass disturbs what is encoded after it.** With the ballast first in the frame, the first compute
  pass behind it (the ocean's wake step, the sky's probe step) read about 0.23 ms too long in one frame out
  of four: 0.25 ms instead of 0.01-0.03, which is that pass's p99. Nothing placed in between took the time
  instead (an empty pass, a small draw, a second short burn, a small compute pass), and without the ballast
  the same passes show no such frames. When the features you measure have compute passes, encode the
  ballast LAST: `labs/integration/ballast.ts` draws it in the overlay hook (in attribution mode its own
  pass after the tone map) with a blend that keeps the canvas.
- **Report the median over several windows of each window's p99** (six windows of 240 frames in
  `tests/browser/integration/budget.perf.spec.ts`, as the ocean, atmosphere and vfx specs do). Another
  process's work on the GPU (a second browser, the compositor) adds a hitch of 1-2 ms to every pass of a
  frame; one such frame in a window of 240 IS that window's p99.
- `renderer.passStats()` gives p50 / p99 / mean per pass name; a pass that does not run in a frame counts
  as 0, so `mean` is the amortised cost (staggered shadow cascades).
- `core.copies` is not a pass: it is the time of the core's texture copies (depth -> `'scene.depthOpaque'`,
  HDR -> `'scene.colorCopy'`, depth -> `'scene.depth'`, HDR -> `'scene.colorCopyTransparent'`), which are
  encoded between passes. Each is timed as the gap from the end timestamp of the pass before it to the
  begin timestamp of the pass after it, and the sum is part of the frame's GPU total (what the governor
  acts on) and of the `core` feature row. All four copies at 1440p: 0.04 ms (p50), 0.05 ms (p99). Two
  caveats of a gap: for the last copy the pass before it is whatever a feature encoded last in
  `compositeAtmosphere` / `preTransparent`, so give every pass of yours a timestamp (`ctx.perf.gpuPass`)
  or its time is counted as a copy; and a gap also holds whatever of the pass before it is still in
  flight (a 7 ms fullscreen pass right before a copy left 0.23 ms in the gap in one frame out of five).
  When `core.copies` looks large in the integrated app, read its p50 and look at the pass before the copy.

---

## 15. Lab app

```ts
// labs/<package>/main.ts
import { createLabApp, createLabPlanetFeature } from '@/render/core/lab';
const app = await createLabApp({
  canvas: document.getElementById('viewport') as HTMLCanvasElement,
  name: 'my-package',
  scene: 'lowOrbit',                         // FakeSim scene (or ?scene=); or sim: mySim / (defs) => mySim
  features: [createLabPlanetFeature(), createMyFeature()],     // or (defs, sim) => [...]
});
```

It acquires the GPU, loads the defs, creates the FakeSim and the renderer, registers the features, runs the
loop, and wires `window.__test` completely (`ready`, `errors`, `adapter`, `state`, `isIdle`, `waitFrames`,
`perf`, `resetPerf`, `hdrStats`, `setDeterministic`, `setPaused`, `camera`, `setCameraOrbit`, `setView`,
`setControls`, `commands`). `window.__lab` is the returned `LabApp`: `renderer`, `sim`, `defs`, `camera`,
`snapshot()`, `cameraState()`, `setPaused`, `setDeterministic`, `onFrame(cb)`, `renderFrame(dt?)`,
`setLoop(running)`.

Options: `scene` | `sim` (a `Sim` or `(defs) => Sim`), `features` (array or `(defs, sim) => array`),
`camera` (a `LabCameraSpec` or `(snapshot, defs) => spec`; camera parameters in the query string win),
`cameraSettings`, `renderer` (RendererOptions), `onFrame`, `autoReady: false` when the page has set-up to
do after `createLabApp` returns (then call `app.testApi.markReady(true)` itself).

Query string: `scene=`, `perf=features`, `scale=<render scale>` (pins the internal resolution),
`governor=off` (pins qualityScale at 1), `ev=<forced EV100>`, `deterministic=1`, `paused=1`, and the camera:

```
body=<id>&lat=&lon=&alt=&heading=&pitch=            on a body (deg, m; heading clockwise from north)
vessel=<id|active>&offset=x,y,z[&look=x,y,z]        relative to a vessel, VES frame (m)
orbit=<yawDeg>,<pitchDeg>,<distance>[&target=vessel:<id>|body:<id>|site:<body>,<lat>,<lon>,<alt>]
fov=<deg>  kind=interior|external|map  ec=<EV>  minev=<EV100>  fill=<fraction>
```

The FakeSim behind a lab (`createFakeSim(defs, options)` in `src/core/fakes/fakeSim.ts`; pass it as `sim`)
takes, besides `scene`: `parts` + `stageLabels` + `vehicleId` (the real vehicle from the vessel facade:
`vesselPartSnapshots(assembleVessel(defs, vehicleId, { stagesAlreadyFired }))`; without `vehicleId` the
vessel belongs to no vehicle and features that look the vehicle up, such as the cockpit, draw nothing),
`location` (put a surface scene elsewhere), `altitude` (start of 'ascent' / 'chutes') and `ground`
(`{ height, originHeight, clearance? }`: the real ground under a surface scene, so that the vessel stands on
the baked terrain and `readouts.altitudeRadar` is measured from it; without it the scene stands on the
reference sphere, which suits the LabPlanet only). `labs/integration/main.ts` (`surfacePlace`) shows the
terrain lookup. Under parachutes the capsule hangs nose up.

Default: orbit the active vessel at three bounding radii. `window.__test.setCameraOrbit(yaw, pitch,
distance)` orbits the current target; `app.camera.spec = { type: 'free', positionRoot, qViewToRoot }`
places it programmatically. Mouse drag looks / orbits, the wheel zooms.

`createLabPlanetFeature(options?)`: every non-star body as an analytically ray-traced sphere in the G-buffer
with exact depth and velocity: `MATERIAL_REGOLITH` on Hapke bodies, `MATERIAL_TERRAIN` otherwise, albedo
from the tile set's `albedoLowRes` map when it exists (`maps: { [bodyId]: 'tileset' | 'none' | image }`,
`defaultMap`); on ocean bodies ocean-coloured texels become `MATERIAL_WATER` with an encoded depth, and
inside `'ocean.nearField'.fadeStart` the water sheet is replaced by the seabed. `seabedDepth: 'sheet'`
(default since request `ocean-2`): the seabed lies as deep as the sheet's encoded depth at that pixel (4 m on
turquoise shelves .. 200 m in open ocean) and carries the map colour the sheet would have written, so it
describes the same water as the sheet just outside `fadeStart`. `seabedDepth: <metres>`: a fixed sand floor
(the render-core lab: `?seabed=30`). No relief: a backdrop for labs, never used by the app.

Specs follow `tests/browser/shell/lab-template.spec.ts`: `openPage`, `assertDiscreteGpu`,
`window.__test.setDeterministic(true)` + `waitIdle` before screenshots, `expectNoErrors`.
`tests/browser/render-core/*.spec.ts` are worked examples (HDR readback, frame diffs, perf under the lock).

---

## 16. Checklist for a feature

- [ ] Unique `id`; own passes named `<id>.<pass>` with `ctx.perf.gpuPass`.
- [ ] Positions camera-relative from float64; `prev*` relative to the previous eye; RT3 velocity written.
- [ ] G-buffer through `gbufferPack`; emissive pre-exposed; correct `MATERIAL_ID` and parameter.
- [ ] Every HDR write through `writeHdr`; transparents through `applyAtmosphere`.
- [ ] Samples copies (`scene.*`), never live attachments; bind groups rebuilt on `resources.version` change;
      `gbuffer.*` only from `drawWater` on, in a bind group that is never set inside `drawGBuffer`.
- [ ] `drawShadow`: body-fixed casters in every cascade of their body, moving casters only when `cascade.everyFrame`.
- [ ] A pattern that evolves without a motion vector writes `'post.reactive'` (section 13) instead of blurring.
- [ ] Scales work with `frame.qualityScale`; no noise animation when `!frame.animate`; `isIdle()` reports loading.
- [ ] Lab page with `createLabApp`, spec with screenshots you looked at, perf spec under `withGpuLock` in attribution mode.

---

## 17. Recipes

Answers to the questions that come up in `docs/requests/`. Each recipe is what the lab probes and specs of
the core do themselves (`labs/render-core/probes.ts`, `tests/browser/render-core/framegraph.spec.ts`), so it
is tested code, not a sketch.

### 17.1 Composite a half-resolution volume (plume, smoke, plasma, fog)

March in `preTransparent` into your own half-resolution target against `'scene.depthHalf'`, composite in
`drawTransparent` with the depth-aware upsample and `applyAtmosphere`.

```ts
init(c) {
  ctx = c; core = coreOf(c);
  target = core.createTarget('my-vfx.half', 'rgba16float', 0.5);        // follows the internal resolution
  transp = core.createSceneBindings(1, 4, ['transparency']);             // aerial perspective + cloud occlusion
  marchLayout = c.device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } } ] });   // scene.depthHalf
  compLayout = c.device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },         // scene.depthHalf
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },                      // your half-res target
    { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },                      // scene.depth
    ...transp.layoutEntries ] });
  march = core.fullscreenPipeline({ label: 'my-vfx.march', layouts: [marchLayout], targets: [{ format: 'rgba16float' }], fragment: MARCH_WGSL });
  comp = core.fullscreenPipeline({ label: 'my-vfx.composite', layouts: [compLayout], fragment: COMPOSITE_WGSL,
    targets: [{ format: RENDER_FORMATS.hdr, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } }],
    depthStencil: { format: RENDER_FORMATS.depth, depthWriteEnabled: false, depthCompare: 'always' } });
},
preTransparent(frame, encoder) {
  const v = target.version + ctx.resources.version('scene.depthHalf') + ctx.resources.version('scene.depth') + transp.version();
  if (v !== version) { version = v; /* rebuild marchGroup and compGroup from target.view and ctx.resources.get(...) */ }
  const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target.view, loadOp: 'clear', storeOp: 'store' }],
    timestampWrites: ctx.perf.gpuPass('my-vfx.march') });               // every pass of yours gets a timestamp
  pass.setBindGroup(0, frame.frameBindGroup);
  pass.setPipeline(march.get()); pass.setBindGroup(1, marchGroup); pass.draw(3);
  pass.end();
},
drawTransparent(_frame, pass) { pass.setPipeline(comp.get()); pass.setBindGroup(1, compGroup); pass.draw(3); },
```

```wgsl
// MARCH_WGSL (frame and fullscreen chunks are included for you)
@fragment fn fs(in: FullscreenOut) -> @location(0) vec4f {
  let ray = viewRay(in.uv); let len = length(ray); let dir = ray / len;
  let tScene = viewZFromDepth(textureLoad(depthHalfTex, vec2i(in.position.xy), 0).r) * len;   // .r = FARTHEST of the 2 x 2 block
  let steps = max(4, i32(f32(BASE_STEPS) * frame.exposure.z));                                // exposure.z = qualityScale
  // ... march from the volume's entry to min(exit, tScene); accumulate PREMULTIPLIED, PRE-EXPOSED colour and alpha
  return vec4f(writeHdr(colour), alpha);
}
// COMPOSITE_WGSL
#include "upsample"
#include "transparency"
@fragment fn fs(in: FullscreenOut) -> @location(0) vec4f {
  let d = textureLoad(depthTex, vec2i(in.position.xy), 0);
  let v = upsampleDepthAware(volTex, depthHalfTex, in.uv, d, false);    // false: the source was marched to depthHalf.r
  let c = applyAtmosphere(in.uv, distanceToVolumeCentre, v.rgb, v.a);   // or per march sample for a volume that is large against the atmosphere
  return vec4f(writeHdr(c.rgb), c.a);
}
```

Rules: never write the HDR target in `preTransparent`; the composite pipeline has `depthWriteEnabled: false`
and blends `one, one-minus-src-alpha`; a draw that covers only part of the screen restores the scissor
before returning. Complete example: the `volume` probe.

### 17.2 Read the seabed, and the far sheet's inputs, in `drawWater`

`requires: ['scene.colorCopy']` on the feature. Two bind groups: the scene copies may be bound anywhere,
the G-buffer set only from `drawWater` on, so it gets a group of its own.

```ts
sceneB = core.createSceneBindings(1, 1, ['sceneDepthOpaque', 'sceneColor', 'oceanNearField']);   // group 1, after your uniform at binding 0
gbufB  = core.createSceneBindings(2, 0, ['gbuffer']);                                            // group 2: never set inside drawGBuffer
// layouts from sceneB.layoutEntries / gbufB.layoutEntries; rebuild a bind group when its version() changes
```

```wgsl
#include "gbuffer"
// + sceneB.wgsl and gbufB.wgsl
let px = vec2i(in.position.xy);
let dBed = textureLoad(sceneDepthOpaqueTex, px, 0);                  // reversed-Z depth of what is under the water
let bed = positionFromDepth(uv, dBed);                               // camera-relative, m (uv = fragCoord / renderSize)
let column = length(bed) - length(surfacePosRelCam);                 // water path along the view ray, m
let litBed = textureLoad(sceneColorTex, px, 0).rgb;                  // lit, pre-exposed: refract by offsetting px
let m = textureLoad(gbufferMaterialTex, px, 0);
if (u32(m.b * 255.0 + 0.5) == MATERIAL_WATER) {                      // the far sheet is underneath (outside fadeStart)
  let imagery = textureLoad(gbufferAlbedoTex, px, 0).rgb;            // s.albedo of the deferred pixel
  let encodedDepth = m.a;                                            // s.param of the deferred pixel
  let nSheet = octDecode(textureLoad(gbufferNormalTex, px, 0).xy);   // its normal; m.r = its roughness
  // fill Surface with exactly these and call brdfWaterDirect / brdfWaterAmbient: the same radiance as the deferred pixel
}
```

Inside `oceanNearField.fadeStart` the sheet is discarded by the terrain renderer, so `gbuffer.*` and the
copies hold the seabed there (its material id is terrain or regolith). When the refracted `px` is offset,
re-test the depth at the offset pixel (a refracted ray must not pick up something in front of the surface).

### 17.3 Cast a moving shadow (vessel, debris, canopy)

With the mesh system: `batch.add(model, { ..., bodyFixed: false })` and call `batch.drawShadow(pass, cascade)`
from your `drawShadow`; the batch skips cascades that are not re-rendered every frame. By hand:

```ts
drawShadow(frame, pass, cascade) {
  if (!cascade.everyFrame) return;                                   // a staggered cascade holds body-fixed casters only
  // cull against cascade.viewProj (float64): |clip.x|, |clip.y| <= 1 + margin; skip casters under half of cascade.texelSize
  pass.setPipeline(shadowPipeline);                                  // groups 0 (frame) and 1 (cascade) are already bound
  pass.setBindGroup(2, instances); pass.draw(...);
}
```

Pipeline: depth-only `depth32float`, `depthCompare: 'less'`, `depthWriteEnabled: true`,
`primitive: { unclippedDepth: true, cullMode: 'none' }`, `depthBias: 2, depthBiasSlopeScale: 1.5`; layout
group 0 = `ctx.frameBindGroupLayout`, group 1 = `coreOf(ctx).shadowPassLayout`; vertex shader
`#include "shadow_pass"` and `return shadowPass.viewProj * vec4f(posRelCam, 1.0);`. A caster that is static
in a body frame (pad structures, rocks) is the opposite case: `bodyFixed: true`, drawn into EVERY cascade
whose `anchor` is its body, including `fit: 'body'` ones. To receive the shadow in a forward shader: binding
set `shadow`, `#include "shadows"`, `sampleSunShadow(posRelCam, n, vec2u(fragCoord.xy))`.

### 17.4 Publish and consume a shared resource

```ts
// publisher (init, and again whenever the texture is re-created)
ctx.resources.publish('atmosphere.skyViewLut', lutTexture.createView());   // same object again = no version bump
// consumer: through a binding set where one exists ...
const b = coreOf(ctx).createSceneBindings(1, 0, ['atmosphereLuts']);
if (b.version() !== seen) { seen = b.version(); group = ctx.device.createBindGroup({ layout, entries: b.entries() }); }
// ... or directly
const view = ctx.resources.get('ui.navball');                              // always usable: the default until published
if (ctx.resources.version('ui.navball') !== seenNavball) { /* rebuild the bind group */ }
```

- A key means what its comment in `src/core/contracts/render.ts` says (format, units, validity). Publish
  views, not textures; keep the texture alive for as long as the view is published.
- Never cache a `get()` result across frames without watching `version()`: targets that follow the internal
  resolution (`scene.*`, `gbuffer.*`, anything from `createTarget`) are replaced when the governor changes it.
- Per-frame CPU parameters are not resources: cloud-shadow placement goes through
  `coreOf(ctx).setCloudShadowParams({ near, far })` in `prepare`, every frame.
- A value that only your package and its lab read does not need a key. A new key is a contract change: file
  a request with the format, the units, who publishes and the neutral default.
- The publisher of a key that the core reads during lighting (`atmosphere.*`, `env.*`, `clouds.shadowMap`,
  `clouds.coverageMap`) must have this frame's content in it before the lighting pass: update it in
  `compute`, not later.

### 17.5 Scale with `qualityScale`

`frame.qualityScale` (CPU) and `frame.exposure.z` (WGSL) are the same number, 0.5..1; it is 1 in
deterministic mode and with `?governor=off`.

```ts
prepare(frame) { particleCount = Math.max(MIN_PARTICLES, Math.round(maxParticles * frame.qualityScale)); }
```

```wgsl
let steps = max(MIN_STEPS, i32(f32(BASE_STEPS) * frame.exposure.z));
let dt = (tEnd - tStart) / f32(steps);          // the same integral with fewer, longer steps: jitter the start with blueNoise
```

- Scale sample counts (march steps, particles, taps), never the result: the image must converge to the same
  picture at every scale, only noisier or softer. Keep a floor under which the effect breaks.
- Do not branch on a threshold of the scale (a switch pops when the governor crosses it); a count that
  changes by one step per frame is hidden by TAA.
- Budgets of ARCHITECTURE 17.1 are stated at scale 1: perf specs run with `?governor=off&scale=1`. The core's
  own passes (AO, lighting, TAA, bloom) do not scale; only when the scale has reached 0.5 does the core lower
  the internal resolution.

### 17.6 Cloud shadow in a shader of your own (forward-lit surface, compute pass)

The deferred lighting applies the cloud shadow to everything in the G-buffer. A shader that lights by
itself (a forward-lit water surface, a cabin's ambient pass, a particle that takes sunlight) uses the same
lookup, never a copy of it:

```ts
const scene = coreOf(ctx).createSceneBindings(1, firstBinding, ['cloudShadow']);   // declares cloudShadowMapTex, cloudCoverageMapTex
```

```wgsl
#include "cloud_shadow"
// pos: camera-relative, ROOT axes; bi: index of the body the point belongs to (frame.bodies)
let rel = pos - frame.bodies[bi].center.xyz;
let r = length(rel);
let cl = cloudLight(pos, i32(bi), rel / r, r, frame.bodies[bi].sunDir.xyz);       // (1, 1) = no cloud between the point and the sun
// cl.x: share of the sun's illuminance in the direct beam -> multiply the sun term (cast shadows, speculars)
// cl.y - cl.x: share that the cloud base passes on -> ambient: E_sun * max(mu_s, 0) * (cl.y - cl.x), white,
//              weighted like the sky (0.5 + 0.5 * dot(n, up)), with ambient occlusion and without cast shadows;
//              and of the clear-sky ambient keep mix(0.35, 1.0, cl.x)
// cloudShadow(...) returns cl.y alone, for a shader with one factor on the sun (a particle, a cabin's fill)
```

- The near map is depth-resolved (section 7): a point above the cloud is not shaded by it, a point inside
  it by the part above it. A shader that reads `cloudShadowMapTex.r` by hand shades everything on the sun
  line, the cabin of a capsule that has climbed through the deck included (`docs/requests/cockpit-cs-1.md`).
- With nothing published the lookup returns exactly 1; no branch is needed for bodies without clouds.

### 17.7 Compose the features of the game (the app shell)

`labs/integration/features.ts` is the working example: every package's factory with the arguments its
hand-off documents, registered in the order terrain, vehicle, cockpit, ocean, sky, atmosphere, vfx
(`RenderFeature.order` decides the order inside each hook). One argument depends on what else is
loaded (request `cockpit-8`):

```ts
createVesselVisualFeature({ exteriorGlass: !cockpitLoaded })
```

The vehicle draws an opaque outer pane over every capsule window while the camera is outside the vessel.
With a cockpit feature the windows are the cockpit's: its interior is ordinary scene geometry behind its
own transparent glazing, so the pane must go or the chase camera sees a black sheet where the lit cabin
should show. Without a cockpit feature keep the default, or the capsule has holes. Checked by
`tests/browser/integration/lab.spec.ts` ("the capsule windows belong to the cockpit").

### 17.8 Create your pipelines off the main thread (`shaders.warm`)

What it is for and how it works: section 5, "Pipelines created ahead". The change in a feature is its `init`:

```ts
async init(ctx) {
  const core = coreOf(ctx);
  const march = core.fullscreenPipeline({ label: 'my.march', fragment: MARCH_FS, targets: [{ format: 'rgba16float' }], layouts: [marchLayout] });
  const draw = core.shaders.tracked(() => device.createRenderPipeline({ ...explicit layout, modules from core.shaders.createModule... }));
  // was: march.get(); draw.get();
  const ahead = core.shaders.warm([march, draw]);   // the asynchronous creations start here
  await loadMyData();                               // the rest of init runs beside them
  await ahead;                                      // the items are built: get() from now on costs nothing
}
```

- Keep `march.get()` where you draw (it is how a replaced chunk reaches you); only the forcing calls at the
  end of `init` go.
- Pipelines you make on first use (the first plume, the first splash) belong in the same list: created
  ahead they cost the frame that first draws them nothing.
- A pipeline you need INSIDE `init` (a bake pass) stays a plain `get()` before you use it, or is awaited
  first: `await core.shaders.warm([bake]); runBake(bake.get());`.
- Check: `?warm=0` gives the old behaviour for an A/B of your load; `tests/browser/render-core/warm.spec.ts`
  shows the measurement (six pipelines of 260 statements each: 886 ms one after the other, 184 ms ahead, and
  0.6 ms left for the GPU process when `get()` then creates them synchronously).

---

## 18. Changes in wave 2

Additive unless a migration is stated. Requests: `docs/requests/<id>.md`.

| Change | Request | Affects | Migration |
|---|---|---|---|
| `CoreShaderLibrary.warm(items)`, `warmed()`, `warming()`; `pendingCompilations()` / `compilations()` count pipelines that are being created ahead; `CoreRenderer.warm()`; `RendererOptions.pipelineWarm` and `warm=0` in a page's address; the core's own pipelines are created ahead (the lighting stage exists from `createRenderer` on), sections 5 and 17.8 | `app-integration-11` | every package that creates pipelines; src/app (the loading screen waits for them through `pendingCompilations()`) | None forced. To adopt: `await coreOf(ctx).shaders.warm([...])` where the forcing `get()`s of `init` stood (17.8) |
| Frame-exact capture: `CoreRenderer.renderExact(frames, renderFrame)`, `holding`, `exactInfo()`; `window.__test.renderExact` on every `createLabApp` page; `TemporalFeature.resetTemporal?()`; `frame.frameIndex` steps once per capture (before the lead-in) and the capture's first frame stands at a multiple of `SEQUENCE_ALIGN` (64); at a restart the frame uniforms' `time.z` / `counts.z` count from 0 (on the CPU: `CoreApi.sequenceIndex()`) and `frame.realTime` is 0; the lead-in is repeated while a feature is busy (`EXACT_SETTLE_ROUNDS`, `ExactInfo.rounds` / `.busyLeadIn`); section 13 | `lead-3` | every feature with accumulation of its own (reprojection, progressive maps, round robins); src/app (its test hook) | None without a history of your own. With one: add `resetTemporal()` (what must reset: section 13); a shader that used `frame.time.z` as an absolute frame count now gets frames since the last restart (the same number until a restart) |
| Interior views: a bright outside in the windows keys the cabin up to `INTERIOR_OUTSIDE_KEY_EV` (2.25) lower and is shown at its own exposure (pass `core.interiorFar`: a gain on the pixels beyond `INTERIOR_RANGE`, sky included, before the resolve and the bloom); a third histogram of sky pixels (`MeterInput.histogramSky`, `SKY_METER_MAX`); `MeterResult.farLevel / farWeight`, `interiorFarGain`, `exposureInfo().farGain / farLevel / farWeight`; section 13 | `cockpit-16` | cockpit (the seat's view shows the world in the windows; the cabin is about two stops darker there); anything drawn in `drawTransparent` over far pixels of an interior view is scaled with them | None in code; tests that read the HDR target of an interior view read the scaled values beyond 8 m |
| Mesh G-buffer shader, `standard` shading: soot is a density (continuous in the weight: a brown veil when thin, near black when thick, streaks of 6 cm x 1.5 m), `layerStreaks`; roughness, metalness and clear coat follow the density; section 10 | `vehicle-pad-7` | vehicle-pad (graded deposits instead of a mask); every `standard` material with a soot weight | None in code; a weight that had an edge at 0.36-0.63 by the old mask is graded (0.25: tan veil, 0.5: brown, 1: near black) |
| The meter's sun inside an atmosphere: the prior and the bounds under the sun use the sun through the camera's air, less what clear air under a high sun takes (`sunThroughAir`, `SUN_AIR_CLEAR` = 0.75) | `atmosphere-clouds-10` (part 1) | atmosphere, vfx, every daylight view at a low sun | None; unchanged with the sun 35 degrees up and more, up to a stop brighter at 10 degrees, two to five at dawn |
| `CoreShaderLibrary.compilations(): { pending, total }`, `MeshSystem.loads(): { pending, total }` (sections 10, 11); terrain: `TerrainDebug.residency(bodyId)`, `setUploadBudget(tiles, ms)`, `stats().lodScale / demand`, `StreamStats.stalled / droppedTotal / demandTiles / demandImages / lodScale` | `app-integration-11`, `-7` | the app's loading screen | None |
| Exposure after a cut: when `CameraState.kind` changes, the exposure follows the target with `CUT_ADAPT_TAU` (0.06 s) for `CUT_ADAPT_SECONDS` (0.75 s) (`adaptEv100Cut`), section 13 | `cockpit-14` | cockpit (the cabin is exposed a third of a second after C, not three to four seconds), map view, every screenshot taken shortly after a view change | None. Inside a view the adaptation rates are unchanged |
| Exposure under the sun: pixels and emitter hints above `SUNLIT_OVER_WHITE` (1.5) x sunlit white, and the highlight term (99th percentile) as such, raise the exterior target by at most `SUNLIT_SPOT_MAX_EV` (0.25 EV) over what the rest of the frame (its mean, the prior) asks for, section 13 | `vfx-8` | vfx (daylight lift-off: the flame-lit apron and the flame's hint no longer hold the meter on the +0.5 EV bound), ocean (sun glint), anything brighter than sunlit white by day | None in code. Daylight frames with a few per cent of white or brighter are up to 0.25 EV brighter than before (white sits up to a tenth over 4 x mid-grey); night, twilight below the gate and cabins unchanged |
| Exposure target bounded from below under the sun: sunny 16 - `SUNLIT_SHADOW_MIN_EV` (0.5) while sunlit surfaces are in the frame (`SUNLIT_SURFACE`, `SUNLIT_EVIDENCE_FROM / _FULL`) and the sun stands 10-25 degrees or more above the ground under the camera (`MeterInput.sunElevationSin`, `SUNLIT_ELEVATION_MIN / _FULL`); `MeterResult.sunlitFloor`, `exposureInfo().sunlitFloor`, section 13 | `vfx-7` | vfx (daylight lift-off: no pumping when the lit pad leaves the frame), every daylight exterior frame of dark ground or sea with a sunlit hull, cloud or beach in it (up to 2.5 EV darker than the meter alone chose: dark things stay dark by day) | None in code. Night, twilight, eclipse, overcast, low sun (under 10 degrees), views without a sunlit surface and cabins are metered as before |
| Mesh G-buffer shader, `standard` shading: a frost veil under the cells, `0.55 x smoothstep(0, 0.6, weight)`, clear coat covered by `max(cells, 0.8 x veil)`, section 10 | `vehicle-pad-6` | vehicle-pad (thin frost over markings) | None at frost weight 0 and 1; between, the paint is hazed evenly instead of left bare between the cells |
| `PbrMaterialDef.alphaCutoff`: alpha-tested materials in the mesh system's G-buffer and shadow passes (second shadow pipeline with uv for models that have one; stochastic coverage where the mips average the alpha), section 10 | `vehicle-pad-4` | vehicle-pad (gratings, perforated plate) | None: materials without it are drawn exactly as before. The material uniform grew to 80 bytes (internal) |
| Sun-shadow lookup: the kernel stops turning per pixel where a texel covers 2 to 8 pixels or more (`SHADOW_SPIN_FULL` / `_NONE`); `sampleSunShadowSoft(..., softRadius)`; terrain and regolith pixels take a smallest filter radius from RT4.a (`encodeShadowSoftness` / `decodeShadowSoftness`, `SHADOW_SOFTNESS_MIN_M` / `_MAX_M`), the mesh system writes it from `PbrMaterialDef.shadowSoftness`; sections 6 and 8 | `cockpit-10`, `terrain-render-4` | cockpit (window wells at arm's length), vehicle-pad (a hull seen from a metre or two), terrain (writes RT4.a) | None: receivers seen at under 2 pixels per texel and terrain that leaves RT4.a at 0 are unchanged. Close-up shadow edges are smooth instead of stippled |
| `LocalLight.kind` gained `'spot'` (`dirRelCam`, `cone`) and every light an optional `radius`; `LightUniform` gained `shape: vec4f` (xy = octahedral beam axis of a spot, z = cos inner, w = cos outer), `intensity.a` = source radius, `endKind.w` = 2 for a spot whose `endKind.xyz` is its own position; chunk `local_lights` with `localLightSample(i, posRelCam, n)`; the frame uniform buffer is 3024 bytes (was 2768; `lights` is the last member, no other offset moved), section 7 | `vfx-5`, `vehicle-pad-2` | vehicle-pad (floodlights and landing lamps as spots), vfx (plume and fireball lights with the flame's size); ocean and vfx (their forward copies of the light loop) | None for existing callers: a light without `radius` and kind point / capsule is lit exactly as before. WGSL that includes `frame` gets the new struct automatically; a forward light loop that wants spots and radii calls `localLightSample()` (a copy that reads `posRange` / `endKind` itself sees a spot as a point light of its axial intensity and ignores the radius: switch to the function) |
| `LocalLight.castShadow` (spots): perspective shadow maps for 2 such spots (`SPOT_SHADOW_MAX`; chosen by `SpotShadowChooser` since `shell-menu-5`, see section 7's `FrameContext.lights`; 1024^2, `src/render/core/shadows/spotShadows.ts`), drawn from every mesh batch (`MeshBatch.drawSpotShadow`, `MeshSystem.drawSpotShadows`), deferred lookup; `endKind.w` = 3 + map index | `vehicle-pad-2` (part 2) | vehicle-pad (floodlight banks, landing lamps: shadows of vehicle, tower, masts, legs) | None: spots without `castShadow` and every other light are unchanged. A forward copy of the light loop sees such a light (`endKind.w` >= 3) as a point light, as before for spots; `localLightSample()` treats it as a spot (unshadowed) |
| Planetshine is occluded per pixel by every other non-star body (`shineVisibility(pos, sh)` in chunk `eclipse`; `ShineLight.dir.w` = shining body's frame index, `illuminance.a` = its angular radius; CPU: `shineVisibleFraction`, `planetshineAt(..., max, visibleFrom?)`, `ShineLight.angularRadius?`), section 7 | `sky-lighting-8` | every package lit by the deferred pass at night: a vessel in low orbit is no longer lit by a Moon behind the Earth; ocean (its forward copy of the loop) | None in code. A forward shader that copies the planetshine loop multiplies each light by `shineVisibility(pos, sh)` to match the deferred result |
| Tone curve: AgX joins the linear toe over five stops (`TOE_START_STOPS` -3 -> -1, `TOE_FULL_STOPS` -4 -> -6; the join's middle, `TOE_GAIN` and the toe below -6 stops unchanged), section 13 | `sky-lighting-7` | every package: smooth gradients that crossed 17-21 of 255 (glare, terminators, twilight skies, shaded hulls) lose the contour there | None in code. Greys between 1 and 6 stops under mid-grey move by up to 1.8 of 255 (-3 stops 29.5 instead of 31, -4 stops 15.4 instead of 16.5); a dim colour inside the join is a little less saturated than AgX alone made it |
| FakeSim: `FakeSimOptions.legsDeployed` (start with the legs out); the integration lab's `lunarSurface` scene stands the lander on its deployed legs (`&legs=0` for stowed) | `vehicle-pad-5` | vehicle-pad and every view of the landed lander in the integration lab | None: the default is stowed as before; only the lab's landed scene opts in |
| FakeSim: `FakeSimOptions.vehicleId`, `ground`, `altitude`; `location` applies to every surface scene; the 'chutes' scene flies nose up (was nose down) | found by the budget pictures | every lab that flies real parts on the FakeSim | None for the options (additive). A lab that relied on the capsule being upside down under its canopies sees it upright |
| Exposure target: a lit area brighter than the prior takes over from 2 % of the frame instead of 10 % (`LIT_FULL_BRIGHT`) | `vfx-3` | vfx (night launch, fireballs), anything bright in a dark frame (lights on the lunar night side, city lights) | None. Such frames are exposed for the bright area sooner: darker surroundings, no white-out |
| `'clouds.depth'` is rg32float: r = where the cloud begins along the pixel's ray, g = where it ends (was r32float, one mean distance with a +-10 % band); `applyAtmosphere` attenuates by `smoothstep(r, g, distance)` | `atmosphere-clouds-1` | atmosphere (publisher), every transparent (through `applyAtmosphere`, no change), sky (tests `r < 3.0e38` only) | Publisher: write both distances; a texture that carries r alone gives a step at r. Readers that sampled the key themselves: r is now the BEGIN of the cloud, not its mean distance |
| Bloom reshaped into a glare spread function with level weights falling by half per octave and a level count that follows the frame height (`BLOOM_FALLOFF`, `bloomLevelCount`, `bloomWeights`), section 13 | `atmosphere-clouds-7` | every package with something saturated in the frame: sky (sun, flare), vfx (plumes, fireball), atmosphere (the sun over the limb) | None. The glow around saturated sources is tighter and brighter close to them and nearly gone at a fifth of the frame height; its total energy is unchanged |
| Clouds split the sun into beam and cloud-base light: chunk function `cloudLight() -> vec2f` (`cloudShadow()` = its y), `'clouds.shadowMap'.a` = beam optical depth / r, far term with `c (1 + 7 c)` in the beam; deferred lighting: sun x beam, cloud base and a reduced sky as ambient (sections 5, 7, 17.6) | `atmosphere-clouds-6` | atmosphere (publisher of the map: writes a); terrain, ocean (far sheet), vehicle, cockpit (what the deferred pass lights); ocean (near field) and every forward shader that lights with `cloudShadow()` or a copy of it | None in code: `cloudShadow()` keeps its signature and a map with a = 0 behaves as before. Pictures change under cloud: cast shadows fade with the beam, shaded surfaces of every material are lit by the cloud base instead of a dimmed sun, and the blue sky light (table or probe) falls to a third. A forward shader that should match the deferred result switches from `cloudShadow()` to `cloudLight()` (section 17.6) |
| `'clouds.shadowMap'` is depth-resolved (r, g, b as in section 7); new chunk `cloud_shadow` with the lookup the deferred lighting uses | `atmosphere-clouds-3` | atmosphere (publisher: nothing to change, the map already carries g and b); cockpit and ocean (their forward shaders sample the map themselves) | A publisher of a single-channel map casts no near shadow any more: write g and b. Forward-lit shaders: `#include "cloud_shadow"` and call `cloudShadow()` instead of an own copy of the r-only lookup, or surfaces above a deck stay in its shade |
| `SharedResourceMap['post.reactive']` and `'post.reactive'` in `RenderFeature.requires`; the TAA history is rescaled by the exposure ratio | `ocean-4` | ocean (near-field waves), later vfx; everyone benefits from the rescale | None. Without a feature that requires it the mask is a 1 x 1 zero and nothing changes |
| Deferred pass: regolith on an airless body takes `env.sh9` only where the sun is over the local horizon (`smoothstep(-0.02, 0.08, sin elevation)`), section 7 | found in the core's own suite (the lunar terminator tests) | every picture of the Moon that shows its night side or its terminator | None: the night side is black, shadows within 4.6 degrees of the terminator are darker; views with a higher sun are unchanged |
| Mesh G-buffer shader, `standard` shading: the soot ramp is close to neutral (veil (0.42, 0.38, 0.33), thick (0.022, 0.021, 0.020) by `0.96 x smoothstep(0.2, 0.85, density)`), section 10 | `vehicle-pad-13` | vehicle-pad (sooted tanks, the capsule's back shell) | None: the weights mean what they meant; a deposit is grey to black, not brown, and the thick part starts at a lower density |
| Mesh G-buffer shader, `standard` shading: frost is a coat with a thickness (density = weight x runnels, cover `smoothstep(0, 0.6, density)`, cool white, roughness 0.95); the coverage cells and the veil under them are gone; section 10 | `vehicle-pad-11` | vehicle-pad (frost on the tanks) | None: `MeshInstance.frost` and mask a mean what they meant; in-between weights are a haze now, not dashes, so weights kept out of that range can come back |
| The contact shadow's rules near the camera (within 8 m: the receiver's own plane never occludes, the place where the ray goes behind a surface found by bisection, occluders two texels of the finest cascade thick that touch the receiver, are thin or are entered through their visible face, 20 samples); `ContactShadowParams`, `CONTACT_SHADOW_DEFAULT` / `_LEGACY`, `CoreRenderer.setContactShadow` / `contactShadow` / `contactShader`, `RendererOptions.contactShader`, `contact=first`; section 13 | `cockpit-10`, `vehicle-pad-10` | every package with pictures at arm's length or of thin fittings (cockpit, vehicle-pad, vfx close-ups) | None. Fewer false shadows near the camera: re-take close-ups; NOTICE-core-6 |
| At twilight an exterior view counts the sky: `twilightSkyWeight`, `MeterInput.skyInAir` / `sunDirectShare`, `SKY_SUN_NONE` / `_FULL`, `TWILIGHT_SKY_FROM` / `_FULL`; section 13 | `atmosphere-clouds-11` | atmosphere-clouds, sky-lighting, anything pictured at dusk or dawn inside an atmosphere | None. The sun 2 degrees up and more, the night and space are metered as before; NOTICE-core-6 |
| `CoreApi.addEmissiveHint(luminance, coverage, inside)`: a hint marked `inside` is for an interior view (an emitter the cabin's panes show: its luminance there and the share of the frame the panes cover) and counts as the outside seen through the windows; `EmissiveHint.inside`; section 13 | `cockpit-19` | cockpit (the entry sheath in the panes: it knows the windows and reads `'vfx.plasmaWindow'`) | None: nothing passes the argument yet, and hints without it behave as before |
| `CoreApi.addEmissiveHint(luminance, coverage)`; `MeterInput.emissive`, `EmissiveHint`, `EMISSIVE_FULL` | `vfx-1` | vfx (plumes, trails, fireballs over sky pixels); sky if it wants its impostors metered | None. Without hints metering is unchanged |
| `INTERIOR_CASCADE_RADIUS` = 6 m: cascade 0 of an interior camera (vessel-anchored) is 6 m instead of 12 m (0.59 cm texels) | `cockpit-4` | cockpit | None. Receivers farther than 6 m from an interior camera use cascade 1 |
| `CoreRenderer.setDeterministic(on, { cycleNoise })`, `LabApp.setDeterministic(on, opts)`, lab query `noise=cycle` | `vfx-6` | vfx and every package that jitters a march with `blueNoise()` and shoots deterministic pictures | None: without the option the offset is [0, 0] as before |
| Mesh G-buffer shader, `standard` shading: soot and frost broken up in texture space, new soot and frost colours and roughness, clear coat and anisotropy covered by them (section 10) | `vehicle-pad-1` | vehicle-pad (tank frost, engine-section soot); any `standard` instance with `soot` or `frost` above 0 | None for instances with both at 0 (bit-identical). A partly sooted or frosted `standard` surface looks different: streaks instead of a film, no gloss under the layer. `terrain` shading is unchanged |
| The exposure histogram is taken before the transparent pass (frame graph step 8b); under the sun the target is bounded at sunny 16 + `SUNLIT_HIGHLIGHT_MAX_EV` (0.5) for metered pixels and emitter hints alike | `vfx-4` | vfx (flames, splashes, fireballs no longer stop the camera down; send a hint for an emitter in front of geometry if the camera should react); every bright daylight frame (cloud decks, snow, a white hull filling the frame: up to 0.65 EV brighter than before); night scenes unchanged | A transparent that was metered because it stood in front of geometry is not any more: add a hint where that was relied on |
| Dark floor `EV_DARK_FLOOR` -3 -> -6, `EV_MIN` -3 -> -7; dark adaptation below EV -3 at `ADAPT_DARK` = 0.12 EV/s (`DARK_ADAPT_EV`); the tone curve's toe is linear and hue-preserving below 4 stops under mid-grey (`TOE_GAIN`, `displayLinear`) | `sky-lighting-3` | every view with nothing lit in it (the night sky, deep space, the night side from orbit); every pixel darker than 3 stops under mid-grey in every package (deep shadow, unlit sides: lifted, e.g. 3.4 -> 8.9 of 255 at 5 stops under) | None in code. Specs that pinned the floor at -3 or the level of deep shadow must be re-measured; a frame with nothing lit takes 25 s longer to reach its darkest exposure |
| Integration lab: the vehicle feature is created with `exteriorGlass: false` when the cockpit package is loaded (section 17.7); lab helper `lookInThroughWindow(distance, window)` | `cockpit-8` | cockpit, vehicle-pad; the author of `src/app` | None in the packages. In the lab the capsule windows are open to the cabin from outside when both are loaded |
| `SharedResourceMap` key `'atmosphere.aerialTransmittance'` (32^3 rgba16float, rgb = per-channel transmittance, a = 1 when published; default rgb 1, a 0); `applyAtmosphere` uses it when published, else the mean of `'atmosphere.aerialPerspective'`.a; added LAST to the binding set `transparency` | `atmosphere-clouds-4` (lead decision) | atmosphere (publishes the volume), vfx, sky, vehicle, cockpit (their transparents through `applyAtmosphere`: reddened with distance as the ground behind them) | None in code: the slot is added through the helper, last in the set (nothing bound after the set moves; the cockpit's own bindings are below the set since its restructure). Until atmosphere publishes, the scalar path is used as before |
| `SharedResourceMap` key `'vfx.plasmaWindow'` (uniform, `PLASMA_WINDOW_BYTES` = 16), binding set `plasmaWindow`, default zero | `cockpit-13` | vfx (publishes it in prepare from `plasmaWindowRadiance`), cockpit (binds it for the cabin's entry light) | None; until vfx publishes, the default (zero) is bound |
| `PerfSnapshot.cpu` is the caller's whole `'frame'` zone when one is used (it was always `core.render`: the zone was still open when the numbers were resolved), section 14 | `app-integration-1` | the app shell, every lab (the lab app brackets its frame) | None in code. CPU numbers of pages that bracket a frame grow by what runs outside the renderer (simulation, HUD, map, input, audio) |
| Exposure from space: the meter's sun illuminance is attenuated by the air between the camera and the sun (`atmosphereTransmittanceAlong`); with the disc in the frame it is a floor (sunny 16 - `SUN_IN_FRAME_MARGIN_EV`; `MeterInput.sunInFrame`), section 13 | `sky-lighting-10` | sky (sun at the limb), every view from space towards the sun | None in code. Views from space with the sun in the frame are exposed at least for the sun's light at the camera (darker when the frame was mostly night side); views with the sun clear of the air and views from inside an atmosphere are unchanged |
| Interior metering: bright areas over 1-8 % of the frame (16 x the cabin and more, near or far) tighten the highlight cap to 12 x mid-grey and loosen the bound to 3 EV, unless they would blow out anyway (`INTERIOR_BRIGHT_RATIO / _FROM / _FULL / _CAP / _MAX_EV / _HOPELESS_EV`), section 13 | `cockpit-12` | cockpit; anything with `CameraState.kind === 'interior'` | None under 1 % of the frame. A cabin with a sun patch or a bright window of a few per cent is displayed up to 3 EV darker, the patch or the window in the shoulder instead of flat white |
| Interior metering: lit geometry beyond the cabin stops the exposure down from a tenth of the frame (`INTERIOR_WINDOW_FROM / FULL`), `MeterResult` and `exposureInfo()` gained `outsideFraction`, `evOutside`, `outsideWeight`, section 13 | `cockpit-7` | cockpit; anything with `CameraState.kind === 'interior'` | None below a tenth of the frame. An interior view in which the Earth, the Moon or the ground fill more than that through the windows is exposed darker, up to the exterior exposure at four tenths |
| Interior metering: night key (`INTERIOR_NIGHT_KEY_EV`, `INTERIOR_NIGHT_LOW / HIGH`) and bounded highlight term (`INTERIOR_HIGHLIGHT_CAP`, `INTERIOR_HIGHLIGHT_MAX_EV`), section 13 | `cockpit-5`, `cockpit-6` | cockpit; anything with `CameraState.kind === 'interior'` | None. A cabin out of the sun is displayed up to 1.5 EV darker; a cabin with sun in it up to 1.25 EV darker than before |
| Interior metering uses the log-average of the near histogram (`histogramStats(h, n, litRangeEv)` gained `logMean` and the range argument) | `cockpit-3` | cockpit; anything with `CameraState.kind === 'interior'` | None. A cabin with sun patches is exposed several stops brighter than before; a uniformly lit cabin is unchanged |
| Cloth looks the sun shadow up with the normal turned to the sun; planetshine is multiplied by the baked AO (RT0.a) | `cockpit-1`, `cockpit-2` | cockpit, vehicle-pad (canopies, blankets), anything that bakes AO into RT0.a | None. Surfaces with baked AO below 1 receive that much less planetshine |
| `SharedResourceMap` key `'ocean.wetness'` (uniform, `OCEAN_WETNESS_BYTES` = 400: water plane, influence radius and wet line per vessel at the water; layout in the contract comment), binding set `oceanWetness`; the mesh system applies it as a wet line on `standard` / `terrain` surfaces (section 10) | `ocean-3` | ocean (publishes), vehicle-pad (hulls get the line without a change) | None; the default (count 0) leaves every mesh pixel unchanged |
| LabPlanet: inside `'ocean.nearField'.fadeStart` the seabed follows the sheet (`seabedDepth: 'sheet'`, new default): sheet depth and map colour instead of a 30 m sand floor | `ocean-2` | ocean lab and specs; any lab that publishes a near field over the LabPlanet | A lab that relied on the fixed floor passes `seabedDepth: 30` |
| `SharedResourceMap` keys `'gbuffer.albedo'`, `'gbuffer.normal'`, `'gbuffer.material'` (live RT0 / RT1 / RT2, readable from `drawWater` on) and binding set `gbuffer` (section 6, section 11) | `ocean-1` | ocean (band between `fadeStart` and `fadeEnd`); anyone who wants the material under a pixel after lighting | None. Do not put the set into a bind group that is set inside `drawGBuffer` |

---

## 19. Additions of sub-wave 3.2 (the presentation sweep)

What the sweep added to the core and to the terrain feature. Everything is additive: a page that publishes no
rectangle, states no hint and no shift, and gives the terrain no source draws what it drew before, to the
bit (the reference images of `tests/browser/baselines.manifest.json` are the proof: 30 exact checkpoints at
0 differing pixels).

### 19.1 The frame rebase: what a holder of ROOT positions must do

ROOT positions (`BodySnapshot.rRoot`, `VesselSnapshot.rRoot`, `CameraState.positionRoot`, an explosion's
`posRoot`) are relative to the origin of `snapshot.frame` (`SnapshotFrame { epoch, origin, rebase, previous }`,
ARCHITECTURE section 3). A session REPLACES that origin, at a change of the sphere of influence of the
focus or when `setRenderRoot` is called: `epoch` goes up by one, and every ROOT position of the new snapshot
is stated about the new origin (in lunar orbit about the Moon, not 384,000 km from it). Nothing in the
renderer depends on where the origin is: the same frame handed to it about another origin is the same
picture to the bit (`tests/browser/integration/origin.spec.ts`).

**Inside one frame nothing is to be done.** The snapshot and the camera of a `render` call are of one epoch,
and everything `FrameContext` hands a feature is camera-relative (`bodies[i].centerRelCam`, `vessels[i]`,
`lights`, `sun`). Positions relative to a body or a vessel (body-fixed coordinates, a part frame, the effect
domain of vfx, the anchor of a shadow cascade) never need a rebase: keep state in those where you can.

**What the core does for you.** It holds the previous frame's snapshot and camera. When the epoch of
`snapshot.frame` is another than the one it last saw, it reads both in the new frame, each as of its own
time, before anything is formed from them. So `frame.prevSnapshot`, `frame.prevCamera`, `frame.prevEyeOffset`
(`prevEyeOffset` uniform), `BodyPose.prevCenterRelCam` and `VesselPose.prevOriginRelCam` are what they would
be had the origin always been the new one: no step in the picture, no motion-vector spike, no history reset.
A frame that cannot be reached from the last one drawn (the epoch went backwards or the history no longer
names the held epoch: another session) is the first frame of a new history (`historyReset`).

**What YOU must do if you keep a ROOT position or velocity from one frame to a later one** (a ghost of a
vessel that left the snapshot, a trail anchored in ROOT, a remembered camera, a cached world position):

```ts
import { observeFrame, rebaseHeldAt } from '@/core/access/frameAccess';
import { FrameEpochTracker, rebasePoint, rebaseVelocity } from '@/core/math/frame';

const epochs = new FrameEpochTracker();          // one per holder
// ... once per frame, before the held values are used:
const change = observeFrame(epochs, frame.snapshot.frame);     // never throws
if (change.kind === 'drop') held = null;                        // a new history: forget, as on a new session
else if (change.kind === 'rebase') {
  // A rebase is the OLD origin's position and velocity in the NEW frame at the time of THIS snapshot. What you
  // hold was taken `age` seconds of simulation time earlier, and the two origins move against each other
  // (the Moon about the Earth at 1 km/s: 16 m a frame): move it with the offset as it was then.
  const at = rebaseHeldAt(change.rebase, frame.snapshot.ut - held.ut);
  held.rRoot = rebasePoint(held.rRoot, at);
  held.vRoot = rebaseVelocity(held.vRoot, at);
}
```

- `observeFrame(tracker, frame): FrameChange` = `{ kind: 'same' } | { kind: 'rebase'; rebase } | { kind: 'drop' }`.
  The tracker works from the epoch the holder last observed (`SnapshotFrame.previous` lists the origins of
  the last `FRAME_HISTORY_EPOCHS` = 8 epochs in the current frame), so a holder need not see every snapshot.
- `rebaseHeldAt(rebase, age)`: `offset - velocity * age`, the same velocity. `age` 0 returns the rebase itself.
- `rebaseSnapshot(snapshot, rebase)`: a whole snapshot (bodies, vessels, explosion events) in the new frame.
- In `resetTemporal()` (a frame-exact capture) reset the tracker (`epochs.reset()`) with the rest of your history.
- Holders in the tree today: the core (previous snapshot and camera), the vessel feature (ghosts of vessels
  that left the snapshot), the view manager (the presented camera a blend starts from). Looked at and holding
  nothing in ROOT across frames: terrain, ocean, atmosphere, sky, shadows, effects (the effect domain is
  body-relative), the chase, cockpit and map rigs, the map scene.

**To test a holder.** Lab query `&frameorigin=<body id>` (every `createLabApp` page; `translateFrame` of
`@/render/core/lab`) hands the renderer the same frame about that body's centre: a feature that depends on
the origin shows a different picture. The integration lab has `&origin=root|focus` (the fake session's render
root) and `window.__integration.setRenderRoot(bodyId)` (a replacement between two frames). Unit tests of the
arithmetic: `tests/unit/fakes/frameAccess.test.ts`.

### 19.2 `CoreRenderer.readVelocity()`

```ts
readVelocity(): Promise<{ width: number; height: number; data: Float32Array }>
```

The velocity target (RT3, rg16float) of the frame last rendered, at the internal resolution: two floats per
pixel, row 0 = top, UV-space velocity `current - previous` (x right, y down; what a pixel moved since the
previous frame, as TAA reads it; 0 where nothing wrote a velocity). A readback that waits for the GPU: for
tests (the origin test compares it across a replacement of the origin), never per frame.

### 19.3 The UI scrim step

Menu panels are DOM over the canvas; their blurred backdrop is drawn by the core (CSS `backdrop-filter`
over the canvas is banned, ARCHITECTURE 18.8). Whoever owns the panels publishes their rectangles:

```ts
import { UI_SCRIM_BYTES } from '@/core/contracts/render';
import { writeScrimRects, type UiScrimRect } from '@/render/core';

const buffer = device.createBuffer({ label: 'menu.scrimRects', size: UI_SCRIM_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
writeScrimRects(device, buffer, []);                            // no panel yet
renderer.resources.publish('ui.scrimRects', buffer);            // once
// whenever a panel moves, fades or closes (also every frame of an animation), before the frame is rendered:
writeScrimRects(device, buffer, rects);                         // rects: readonly UiScrimRect[], at most UI_SCRIM_SLOTS = 8
```

`writeScrimRects` is `packScrimRects` and `queue.writeBuffer` in one, and it remembers what it wrote. The
core cannot read a GPU buffer while it encodes a frame, and it can draw the scrim only where the rectangles
are if it knows them (Cost, below). Two rules follow. A buffer written through `writeScrimRects` is ALWAYS
written through it: after a direct `queue.writeBuffer` the core would draw the scrim where the old
rectangles were. And it is written before `render`, not from a hook of the frame. A buffer that is only ever
written with `queue.writeBuffer(buffer, 0, packScrimRects(rects))`, as this section first described, still
gives the same picture: the core does not know its contents and draws the scrim over the whole frame, at
the flat cost of the sweep's pass in the table below.

`UiScrimRect { x0, y0, x1, y1, cornerRadius, blur, dim, opacity }`: the rectangle in DEVICE pixels of the
canvas, origin top-left (CSS pixels times the canvas's device pixel ratio); `cornerRadius` in device pixels
(clamped to half the shorter side); `blur` 0..1; `dim` 0..1 multiplies the backdrop's luminance; `opacity`
0..1 cross-fades the scrim over the sharp scene (fade a panel in with it: at 0 the rectangle changes
nothing). The edge is one pixel of coverage wide (anti-aliased, rounded corners included). Rectangles may
overlap; a later one is laid over an earlier one. A rectangle without an area covers nothing. More than eight
is an error in `packScrimRects` (a ninth panel would silently have no backdrop). The layout of the buffer is
the contract's (`UI_SCRIM_SLOTS`, `UI_SCRIM_BYTES` in `src/core/contracts/render.ts`).

**Where it happens.** In the tonemap pass (`core.tonemap`, `src/render/core/post/tonemap.ts`), on the
scene-linear, pre-exposed image after sharpening and the bloom mix and BEFORE the display transform, so a
backdrop is toned, dithered and exposed like the scene around it; overlays (`drawOverlay`) are drawn after
it and are not blurred. `c = mix(c, backdrop(uv, blur) * dim, coverage * opacity)` per rectangle, in the
order of the list.

**How it is drawn** (since 2026-11-17; finding 12 of the sweep's review). The pass has two shaders made of one
text. `TONEMAP_BASE_WGSL` is the pass without the scrim: no scrim binding, no scrim branch, to the character
the text the pass had before the scrim existed. It is drawn over the whole frame. `TONEMAP_WGSL` is the same
text with the scrim step in it; it is drawn after it, with the same triangle, inside scissor rectangles
only, and writes those pixels anew. The scissors (`scrimScissors`) are the boxes of the rectangles that can
change a pixel, grown to whole pixels and by one pixel more (the one-pixel ramp of the edge lies inside with
a pixel to spare), cut to the canvas, and made disjoint, so a pixel under two panels is shaded once; the
shader composes all rectangles in their order in whichever scissor a pixel lies. A rectangle without an
area, one of opacity 0 and one off the canvas have no scissor. So:

- no rectangle (the default of the key, an empty list, or only rectangles that cannot change a pixel): the
  pass before the scrim, one draw, nothing of the scrim bound;
- rectangles: that draw, then the scrim shader over the pixels of their scissors;
- scissors that hold more than `SCRIM_SPLIT_MAX_SHARE` = 60 % of the frame, or a buffer whose contents the
  core does not know: the scrim shader in ONE draw over the whole frame, which is the pass as the sweep
  built it.

The picture is the same in all three, to the bit. `tests/browser/render-core/scrim.spec.ts` captures the
page frame-exactly under the pass as it runs and under the one draw and compares the two: no rectangle
(also against the pass before the scrim), one rounded rectangle with its edges between pixels, two
overlapping rectangles in both orders, rectangles partly off the canvas, eight rectangles, a rectangle over
89 % of the frame with the scissors forced, a buffer written directly; no rectangle, the rounded one and the
two overlapping ones again under look 2 of the display curve; and the pad at noon and the low orbit of the
integration lab with no rectangle and under a menu's four panels. 0 pixels differ in every comparison
(2026-11-17, at 1280 x 720). An overlay drawn after the scrim is not cut by the scissors (the pass sets the
scissor back to the whole canvas).

**What `blur` is.** The backdrop is read from the DOWN chain of the bloom, which the frame builds anyway
(level `l` = the resolved image at `1 / 2^(l + 1)` of the display size, each a 13-tap average of the one
before). The scrim binds `SCRIM_LEVELS` = 6 of them, the widest six of the chain (`scrimLevelIndices`), and
`blur * 5` is a fractional index into them: the two nearest are mixed, each read through a four-tap tent so
that the texel grid of a small level does not show. The chain is counted from the frame height
(`bloomLevelCount`), so a `blur` is as wide RELATIVE TO THE FRAME at every resolution: at `blur` 0 a texel of
the level is 1/360 of the frame height (the image softened by two pixels at 720p, four at 1440p), at 0.6
1/45 of it (frosted glass), at 1 it is 1/11 of it (shapes and colours only).

**Cost** (`tests/browser/render-core/scrim.perf.spec.ts`, measured 2026-11-17: 2560 x 1440, RTX 5090, the GPU
at the load of a real frame (a ballast of 7.0 ms), GPU timestamps of `core.tonemap`, p50 / p99 in ms, each
the median of 8 windows of 180 frames; every series in one run on one page, the windows alternating;
the line of ARCHITECTURE is 0.1 ms for four rectangles). "Before the scrim" is the pass of 038cf6f, "the
sweep's pass" the one draw of 9c6d674; both are still in the tree, behind the lab's switch (below).

| rectangles | before the scrim | the sweep's pass | the pass now |
|---|---|---|---|
| none | 0.0315 / 0.0318 | 0.0326 / 0.0329 | 0.0315 / 0.0318 |
| one without an area | 0.0315 / 0.0319 | 0.1042 / 0.1053 | 0.0315 / 0.0319 |
| one over 5 % of the frame | 0.0315 / 0.0319 | 0.1050 / 0.1062 | 0.0376 / 0.0381 |
| one over 40 % | 0.0315 / 0.0319 | 0.1055 / 0.1067 | 0.0818 / 0.0832 |
| a menu's four panels, 57 % | - | 0.1096 / 0.1108 | 0.1004 / 0.1018 |
| one over 60 % | - | 0.1057 / 0.1068 | 0.1007 / 0.1018 |
| one over the whole frame | - | 0.1059 / 0.1072 | 0.1060 / 0.1071 (the one draw; with the scissors forced 0.1380 / 0.1413) |

- **No rectangle costs nothing**: the pass is the pass before the scrim, the same draw (0.0315 ms against
  0.0315). The sweep's pass took 0.0326: its branch on the header and its seven more bindings cost
  0.0011 ms (0.0004 ms in a first run of the same day, `out/core-support/scrim/run-1.log`).
- **A rectangle that cannot change a pixel costs nothing**: 0.0315 ms with one rectangle without an area
  (one of opacity 0 or off the canvas has no scissor either: the same draw). In the sweep's pass it cost
  0.073 ms, as much as any rectangle.
- **A rectangle costs by its area**: 0.006 ms for 5 % of the frame, 0.050 ms for 40 %, 0.069 ms for a
  menu's four panels (the sweep's pass: 0.078), that is 0.12 to 0.13 ms for a whole 1440p frame of
  scissors. A pixel inside a scissor is shaded twice: by the pass without the scrim, then by the scrim
  shader (which costs 0.106 ms for a whole frame in one draw).
- **Above 60 % of the frame the pass is the sweep's one draw again**, 0.074 ms over the pass without the
  scrim for the whole frame, where scissors would cost 0.107. At 60 % the two ways cost 0.069 ms
  (scissors) and 0.074 ms (one draw).
- A buffer the core does not know the contents of costs what the sweep's pass cost for the same rectangles.

A scissor's cost is per pixel, so it grows with the pixels of the display; no other size was measured.

**What the sweep's pass paid** was a flat 0.073 ms as soon as the header counted a rectangle, whatever
their number and area: 0.1042 ms with one rectangle without an area, 0.1059 with one over the whole
frame (every pixel reading its backdrop), 0.1096 with four panels. This section explained it by the
compiled shader evaluating "the taps of all eight slots for every pixel". That was an inference, not a
measurement, and it would be eight slots of at least eight filtered texture reads on each of 3.7 million
pixels, 2.4 x 10^8 reads in 0.07 ms. What is measured is only that the shader with the scrim step
costs that much more per frame of pixels than the shader without it once its loop is entered, with or
without coverage; which of its instructions that is was not isolated. The pass no longer depends on the
answer: the scrim shader runs inside the scissors only.

**Lab.** `window.__lab.setScrim(rects | null)` on every `createLabApp` page publishes rectangles as a menu
will (through `writeScrimRects`); `setScrim(rects, 'raw')` writes the buffer directly instead (the core does
not know its contents). `window.__lab.setTonemapPath('auto' | 'split' | 'single' | 'base')` is the switch
of the specs: `'auto'` the pass as it runs, `'single'` the sweep's one draw, `'base'` the pass before the
scrim whatever is published, `'split'` the scissors also above 60 % of the frame;
`window.__lab.tonemapDraw()` says what the pass drew in the last frame. Specs: the comparisons above
(`tests/browser/render-core/scrim.spec.ts`, pictures in `out/screens/render-core/scrim/`), the cost
(`tests/browser/render-core/scrim.perf.spec.ts`, the table in `out/core-support/scrim/scrim-perf.json`), and
the scrim over the live pad (`tests/browser/integration/menu-core.spec.ts`,
`out/screens/presentation-sweep/menu-core/scrim-*.png`). Unit tests of the layout, the levels, the coverage,
the scissors and the two shader texts: `tests/unit/render-core/scrim.test.ts`; of what the pass draws:
`tests/unit/render-core/tonemapDraw.test.ts`.

### 19.4 `CameraState.exposureHint`

```ts
exposureHint?: { targetEv100: number; rateEvPerS: number } | null
```

A rig that knows where the picture is going (the menu-to-pad transit) states the exposure to head for.
While a camera carries a hint, the exposure moves towards `targetEv100` by at most `rateEvPerS` times the
frame's time (linearly in EV: the rig states the rate; the frame's time is capped at 0.1 s as everywhere in
the meter) and lands exactly on it; the meter keeps reading the scene but its target is not followed, and
`exposureCompensation` and `minEv100` do not apply (the hint IS the exposure asked for). `rateEvPerS` 0 holds
the exposure where it is; `Infinity` is a cut to the target. When the hint ends (absent or null) the
exposure adapts from where it is to the metered target as it always does. In the first frame of a renderer
(nothing to move from) the exposure is on the hint's target at once.

- Not a hint (the scene is metered): absent, null, a target that is not a finite number, a rate that is
  negative or not a number (`exposureHintOf`).
- Precedence: `setExposureOverride` (the labs' `ev=`) > the hold of a frame-exact capture > the hint > the
  meter. A frame-exact capture (`renderExact`) with a hint holds the hint's target.
- `exposureInfo().hint` is the hint the last frame followed, or null; `targetEv100` there stays the meter's.
- The view manager hands on the hint of the view a blend goes TO for the whole blend.
- Pure functions: `exposureHintOf(camera)`, `followExposureHint(current, targetEv100, rateEvPerS, dt)` (exported).
- Lab: `&evhint=<EV100>,<EV per second>` or `__lab.camera.settings.exposureHint = { ... }`.

### 19.5 `CameraState.lensShift`

```ts
lensShift?: [number, number]      // fraction of the half viewport, x right, y up; absent = [0, 0]
```

A shift lens: the whole picture moves by that fraction of the half viewport, so a rig can stand its subject
beside a menu panel without turning the camera. `[0.25, 0]` puts what was in the centre a quarter of the
half width (an eighth of the width) to the right. The view axis, the field of view, the perspective and the
depth are unchanged; the frame simply shows another window of the same image plane. The core holds each
component within -1..1 (the view axis stays inside the frame) and ignores a shift that is not two finite
numbers (`lensShiftOf(camera)`).

**In the core.** `proj` and `projUnjittered` carry the shift the way the jitter is carried (`clip.xy += shift
* clip.w`; `buildProjection(fovY, w, h, jitterPx, lensShift)`), so everything that is rasterised or
projected with `frame.viewProj`, `frame.viewProjUnjittered` or `frame.prevViewProj` follows by itself,
motion vectors included (a shift that changes from one frame to the next is motion of the whole picture).
`frame.lensShift.xy` (new member of `FrameUniforms`, after `jitter`) is the shift in NDC units. Rays: `viewRay(uv)`
and the new `ndcRay(ndc)` of the frame chunk subtract it; `cameraRight.w` / `cameraUp.w` are still the
tangents of half the field of view (the size of a pixel does not change) and `cameraForward` is still the
view axis (view depth = `dot(p, cameraForward.xyz)`).

**Rules for a feature.**
- A ray from a screen position: `viewRay(uv)` or `ndcRay(ndc)`, never `cameraForward + right * ndc.x * tan
  + ...` by hand (three shaders did; they call `ndcRay` now).
- A screen position from a view-space point: the matrices, or `ndc = tangent / tanHalf + shift` (CPU:
  `(m[0] * x + m[8] * z) / -z` with `m = frame.projUnjittered`; `m[8]`, `m[9]` are minus the shift).
- Culling against the camera's frustum: the frustum is NOT symmetric about the view axis under a shift.
  `frustumTangents(tanX, tanY, lensShiftOf(frame.camera))` gives the four sides (`-left * depth <= x <= right
  * depth`, `-bottom * depth <= y <= top * depth`); without a shift left = right = tanX, to the bit.

**Who honours it (each looked at):** the core (projection, uniforms, TAA's sky reprojection, mesh culling of
every `MeshBatch`, the meter's "lit object in view" and "sun in frame"); terrain (the frustum of the
selection, and with it the cover and the rocks); ocean (patch culling); atmosphere (the screen bounds of the
march and of the clouds, the cloud rays and their reprojection); sky (stars, bodies, sun disc: through the
matrices and `viewRay`; the lens flare places its ghosts about the centre of the FRAME, as without a shift,
and their bounds follow the shift); vfx (the smoke's screen rectangle, the emitter hints; particles, plumes
and trails are rasterised with the matrices); vehicle, site structures and cockpit (mesh batches and the
matrices); shadows (cascades are anchored on bodies and vessels, not fitted to the frustum); the map's 2D
projection (`MapProjection`: principal point and matrix), so markers and labels stay on their objects.
**Not done:** `src/app/framing.ts` (the test hooks `bodiesInFrame` / `groundSamples` of the app) assumes no
shift, and the app's camera key of the frozen start (`src/app/game.ts`) does not include it (request
`presentation-sweep-11`); the HUD's navball and the cockpit displays are screen-fixed and do not move with it (by design).

Proof: `tests/browser/integration/menu-core.spec.ts`, the pad at noon shifted by 128 x 128 pixels against the
unshifted frame, where both show the scene (681,984 pixels). The GEOMETRY is the unshifted frame's moved by
128 x 128 pixels: the depth buffers differ by more than a thousandth in 5 pixels (0.001 %; 10.4 % would
against the pixel beside the right one). The PICTURE is the same to the bit in 88.3 % of those pixels and
differs by 0.13 levels in the mean (6.42 for a shift one pixel off), by more than 8 levels in 0.04 %; the lit
scene before the temporal resolve differs by more than a twentieth in 0.07 %. What is left is what reads
screen-space volumes and neighbourhoods (the aerial perspective's froxels, bloom, ambient occlusion at the
frame's edge). The shift of such a comparison must be a multiple of 128 pixels: the blue-noise tile is 64
pixels, and the passes at half the resolution see a shift of 64 full-resolution pixels as HALF a tile (the
first version of this test shifted by 128 x 64 and reported thin geometry as "lit differently": that was the
test's artefact, found by the independent review). The strips the shift brings into the frame (terrain, sea,
sky, the pad's structures) are drawn: no black pixel. Unit tests: `tests/unit/render-core/frameMath.test.ts`
("lens shift"), `lensShiftConsumers.test.ts`, `tests/unit/vfx/lensShift.test.ts` (no vfx shader forms a ray by
hand; the particle step forms the previous frame's ray with the previous frame's shift).
Lab: `&lensshift=<x>,<y>` or `__lab.camera.settings.lensShift = [x, y]`. The view manager blends the shift
between two views.

### 19.6 The terrain feature's tile source

```ts
createTerrainFeature(ctx, terrainProviderFactory, { tileSource?: TileSourceSpec, ... })
```

Where the terrain reads its tiles is plain data (`TileSourceSpec` of `src/core/contracts/terrain.ts`,
ARCHITECTURE 10.2): `{ kind: 'fetch', baseUrl }` (plain files; the default is `ctx.tilesUrl`, so a page that
passes nothing asks for the same URLs as before) or `{ kind: 'pack', packListUrl, cache? }` (packs from the
mirrors of a pack list, with the OPFS cache in front when asked for). The feature turns the one spec into a
`TileSource` (`createTileSource` of `src/terrain/tileSource.ts`) on the main thread, for what it reads
itself (manifests, the low-resolution colour map as a file of the set, the land cover of the ground cover),
and hands it to every tile worker in its init message (`WorkerInit.source`, URLs made absolute), which does
the same. A tile job asks for all of its reads in one turn (heights, albedo, water mask, land cover, the
tile's night image), because a pack source collects what is asked together into one ranged request. The
sets a source serves are listed by it (`listTileSets`: the dev server's `<baseUrl>/index.json`, or the sets
of the pack list). Give the height authority of `terrainProviderFactory` a source of the same spec.

Proof: `tests/browser/terrain/source.spec.ts`, inside the local stack: seven views of Earth and the Moon
through a `fetch` spec and through a `pack` spec are the same frames to the bit, and the pack page asks the
page's server for no tile file. Terrain lab: `&source=pack&packs=<pack list URL>[&opfs=<bytes>]`.

Not through the seam (they read `ctx.tilesUrl` themselves, files of a tile set, not tiles): the clouds'
coverage map (`src/render/atmosphere/clouds.ts`), the sky probe's low-resolution albedo
(`src/render/sky/probe.ts`) and the LabPlanet (`src/render/core/lab/labPlanet.ts`). A page that has only
packs needs them moved to `TileSource.file(set, path)`; `RenderContext` has no tile source to give them
(request `presentation-sweep-7`). The same holds for everything read from `ctx.skyUrl` (the star catalogue
and the sky maps: the packed file set `sky`) and from `ctx.assetsUrl` (models, textures, material sets,
the leaf atlas, audio: the packed file set `assets`): an app on packs alone needs every reader of those two
URLs moved to a file source as well; grep `skyUrl` and `assetsUrl` under src/ for the list.

### 19.7 Changes of sub-wave 3.2

| Change | Affects | Migration |
|---|---|---|
| The previous frame's snapshot and camera are rebased at a new frame epoch (19.1) | every feature that reads `frame.prevSnapshot` / `prevEyeOffset`; holders of ROOT positions | A holder rebases with `observeFrame` / `rebaseHeldAt` |
| `CoreRenderer.readVelocity()` (19.2) | tests | None |
| UI scrim step in `core.tonemap`; `packScrimRects`, `UiScrimRect`, `SCRIM_LEVELS`, `scrimLevelIndices`, `scrimLevelOf`, `scrimCoverage`; `LabApp.setScrim` (19.3) | the menu and settings packages | None without rectangles |
| The scrim is drawn inside the scissors of the rectangles, and with no rectangle the tonemap pass is the pass before the scrim (2026-11-17; 19.3): `writeScrimRects`, `scrimScissors`, `ScrimScissor`; `TONEMAP_BASE_WGSL`, `tonemapBaseWgsl`; `PostOutputs.scrimLevels` carries the display size; `LabApp.setScrim(rects, 'raw')`, `setTonemapPath`, `tonemapDraw` | whoever publishes `'ui.scrimRects'` | Write the buffer with `writeScrimRects(device, buffer, rects)` instead of `queue.writeBuffer(buffer, 0, packScrimRects(rects))`, always and before `render`; a buffer written the old way keeps the picture and the flat cost |
| `CameraState.exposureHint` honoured; `exposureHintOf`, `followExposureHint`; `ExposureInfo.hint` (19.4) | camera rigs | None without a hint |
| `CameraState.lensShift` honoured; `FrameUniforms.lensShift` (the struct grew by one vec4: `OFFSET.bodies` 164 -> 168, 3024 -> 3040 bytes); chunk function `ndcRay(ndc)`; `lensShiftOf`, `frustumTangents`; `buildProjection(..., lensShift)`, `Projection.lensShift` (19.5) | every feature that forms rays or culls by hand | Rays through `viewRay` / `ndcRay`; culling through `frustumTangents` |
| `TerrainFeatureOptions.tileSource`; `WorkerInit.source` replaces `tilesUrl`; `TileStreamer(ctx, defs, bodyIds, options, source?)`; `loadLowResAlbedo(source, manifest, meanColor)` (was `tilesUrl`); `TileResult.bakeMs` / `imageMs` are the job's time until the bake is done and what the images took beyond it (19.6) | the app shell, the terrain lab | None for the default |
| Lab camera: `&lensshift=`, `&evhint=`, `LabCameraSettings.lensShift` / `exposureHint`; lab app: `&frameorigin=` | labs | None |

## 20. Quality settings (wave 4.1, `capability-settings`)

ARCHITECTURE 18.8 and 24; the contract is `FeatureQualityDecl`, `QualityProfile` and `Renderer.setQuality`
(`src/core/contracts/render.ts`); the core's side is `src/render/core/quality.ts`; the calibration, the
presets and the settings screen's model are `src/bench` (docs/handoff/capability-settings.md).

### 20.1 Declare a setting, read its level

```ts
// src/render/<pkg>/quality.ts
export const MY_QUALITY: FeatureQualityDecl = {
  featureId: 'my-feature',
  settings: [{
    id: 'mySetting', label: 'My setting',
    levels: [
      { name: 'low', params: { steps: 16 } }, { name: 'medium', params: { steps: 24 } },
      { name: 'high', params: { steps: 28 } }, { name: 'ultra', params: { steps: 32 } },   // Ultra = today's value
    ],
    apply: 'live',                                   // or 'rebuild'
    costModel: { exponent: 1, ratios: { low: 0.5, medium: 0.75, high: 0.9, ultra: 1 }, constantMs: 0 },
    weight: 2,                                       // what the solver gives a level of it against the others
  }],
};

// the feature object
quality: MY_QUALITY,
// where the number is used (every frame for a live setting):
const steps = coreOf(ctx).quality.params('mySetting', MY_QUALITY)['steps']!;
// a 'rebuild' setting, in init:
coreOf(ctx).quality.onRebuild('mySetting', async (p) => { /* reallocate what p sizes */ });
```

- The core registers `RenderFeature.quality` in `addFeature`, before `init`. Pass your own declaration to
  `params` as well: a page that wraps your feature without forwarding `quality` still works (the
  declaration is registered on first use). A second instance of the same feature (another id, the same
  declaration) shares the setting; a different declaration of a taken id is refused.
- **Ultra must be the parameters you used before the setting existed**: with no profile, and with the
  Ultra preset, the picture and the cost are today's (`tests/browser/bench/settings.spec.ts` holds
  `pad-noon` to the bit; the reference images are the gate).
- A live setting must not branch on a threshold that pops: scale counts, as with `frame.qualityScale`
  (17.5). Every pipeline a level needs is created in `init` (`shaders.warm`), so changing a level compiles
  nothing (the core's AO creates one pipeline per sampling of its levels).
- `apply: 'rebuild'`: `Renderer.setQuality` fades the frame out (0.35 s), awaits every rebuild callback,
  fades in (0.65 s), then resolves. In deterministic mode there is no fade. Calls run one after another.

### 20.2 The profile

`renderer.setQuality({ pixelCap, renderScaleMin, targetFps, levels })`:

- `pixelCap` (megapixels) caps the internal resolution at `min(1, sqrt(pixelCap / display MP))` of the
  display (`renderScaleCap`; recomputed on `resize`): presets 0.9, 1.6, 2.4 MP and NATIVE on top
  (`NATIVE_PIXEL_CAP`, a cap no display reaches: the display's own pixels, as before profiles existed).
- The governor's resolution floor (`resolutionLimits(profile, w, h, interior)`, fix round of 2026-11-30):
  `renderScaleMin` is a FRACTION OF THE CAP's scale (0.6 in the table: the dynamic resolution moves between
  0.6 of the cap and the cap on every display), never under `pixelFloor` megapixels (0.9; a cap at or under
  it has no dynamic range), and in an INTERIOR view neither the cap nor the floor is under
  `interiorPixelMin` megapixels (the instrument displays stay legible; the limits follow `camera.kind`
  from one frame to the next). The two minima are optional members of `ResolutionProfile extends
  QualityProfile` (request capability-settings-3 asks for them in the contract). A scale pinned by
  `RendererOptions.quality` (the labs' and the app's `scale=`) wins over all of it.
- The governor's budget is `0.66 x 1000 / targetFps` (`governorBudgetMs`: 11 ms at 60 fps, as before); a
  `budgetMs` in `RendererOptions.governor` wins.
- THE GOVERNOR'S RULE travels with the profile (`ResolutionProfile.governor: GovernorRule`, optional; second
  fix round of 2026-12-01, `post/governor.ts`): `pressure` (it trims above this share of the budget: 0.92),
  `share` (it restores a step while the frame predicted after the step is at or under this share: the
  solver's, 0.85), `pixelExponent` and `qualityExponent` (the prediction: the measured time times the ratio
  of the pixel counts to the power `pixelExponent` for a resolution step, or the ratio of the quality scales
  to the power `qualityExponent` for a quality step). A profile the solver
  chose is therefore a fixed point: trimmed by a peak, it comes back to its cap (within 300 frames by the
  unit test, 1.85 s after a one-second doubled load on the real renderer); a load between the two lines
  moves nothing. A step up that is followed by a trim within 90 frames has failed and the next one waits
  (300 frames, doubling to 4,800). Without a profile, or with one that has no rule, the defaults are the
  same numbers (`DEFAULT_GOVERNOR`; data/defs/render/quality.json `governor` and `solver.budgetShare`):
  `governorRuleOf(profile.governor)` is what `setQuality` takes, so a profile WITHOUT a rule runs on the
  defaults and never on the rule of the profile that was in force before it (review 2, finding 10: it kept
  that one's pixel exponent).
  Request capability-settings-7 asks for the member in the contract.
- A RAISED pixel cap takes effect at once: `setQuality` with a higher cap puts the scale on the new cap on
  the next frame (`governorRetarget`) and the governor judges it after its cooldown. A cap that rose for
  another reason (a smaller window, the cabin's minimum) is approached by the restore rule; a lower cap is
  followed at once, as before.
- A setting not listed in `levels` is at 'ultra'. `coreOf(ctx).quality.profile()` is the profile in force
  (null before the first `setQuality`: every setting at 'ultra', no pixel cap, the renderer as it was).
- The deprecated `RenderContext.quality` (`QualitySettings`) is kept equal to the resolved profile until the
  lead retires it (request capability-settings-1); no feature reads it.

### 20.3 The settings of the tree

| Setting | Declared by | Apply | Parameters low / medium / high / ultra | Where it acts |
|---|---|---|---|---|
| `shadows` | core | rebuild | `mapSize` 1024 / 1536 / 2048 / 2048 | side of the sun-shadow cascade array (`ShadowSystem.setMapSize`; republishes `'shadow.cascades'`) |
| `ambientOcclusion` | core | live | `slices` x `steps` 2x4 / 2x4 / 2x6 / 2x6 (always two slices: one slice over-states the occlusion of grazing surfaces through the clamp at 1, and the exposure meter then brightens the whole picture) | the GTAO pass (`lighting/ao.ts`, one pipeline per sampling) |
| `clouds` | atmosphere | live | `steps` 48 / 64 / 80 / 96 | the step budget of a cloud ray (`clouds.ts stepBudget`), before `qualityScale` |
| `atmosphere` | atmosphere | live | `steps` 12 / 16 / 20 / 24 | samples of a shell that fills the view (`select.ts baseSteps`) |
| `terrain` | terrain | live | `pxPerQuad` 14 / 11 / 9 / 8 | the on-screen quad size the LOD selection aims at (`lodK`) |
| `effects` | vfx | live | `particles` 0.4 / 0.6 / 0.8 / 1, `march` 0.6 / 0.8 / 1 / 1 | particle emission rates and the step counts of every ray-marched volume, on top of `qualityScale` |

The pixel cap and the floor are the profile's own members, not settings. The ocean has no setting: its near
pass is per-pixel shading and follows the pixel cap (a near-range knob was built and measured to change
nothing at the splashdown, and taken out). Not implemented this wave (no consumer exists yet): "other craft detail" (full-detail remote vessels; the vehicle feature has no
remote-vessel LOD until `fleet-models-pads`) and "texture budget" (reduced mips of vehicle and cockpit
textures: the core's texture manager loads every level). Their cost models are measured in the hand-off.

### 20.4 For measurements

- `CoreRenderer.setPerfAttribution(on)`: attribution mode from now on (section 14), the runtime form of
  `RendererOptions.perfFeatures`.
- `CoreRenderer.setGovernor(on)`: off pins the quality scale at 1 and the resolution at the profile's cap
  (what `governor=off` does for a page, at run time).
- `CoreRenderer.onGpuFrame(fn)`: every frame's GPU passes as they are read back (`GpuFrameRecord`: total,
  passes, the main thread's frame time); the calibration's frame log. `null` stops it.
- `CoreRenderer.governorState()`: `{ on, qualityScale, renderScale, renderScaleMin, renderScaleMax, budgetMs,
  gpuMs, atFloor }`. AT THE FLOOR (`atFloor`) is the quality scale and the render scale both at their
  minimum AND the smoothed GPU frame over the budget: a profile without dynamic range that holds its frame
  rate is not at the floor. The app counts the share of a session there (`FloorMeter` of src/bench).
- A `setQuality` that has not finished (queued, fading out or in, rebuilding) is work in progress:
  `isIdle()` is false and the busy list of a frame-exact capture names `core.quality`, so a capture started
  without awaiting the change waits for it instead of landing inside the fade.

## 21. Presentable vehicles (wave 4.1; requests fleet-data-2, capability-settings-2, fleet-data-3)

The library holds vehicles whose models are a later package's: a part's `PartDef.visual` is `null` until its
model is authored, and stand-ins are forbidden. Lead decision of 2026-11-24:

> A vehicle is PRESENTABLE when every one of its parts has a visual definition.

It is derived from the definitions in ONE place, `src/core/access/presentable.ts` (functions of the
`DefLibrary`; no list of names, no flag in a file). Nothing else decides it.

| member | for |
| --- | --- |
| `isPresentableVehicle(defs, vehicleId): boolean` | the rule itself (false for an id the library does not hold) |
| `presentableVehicleIds(defs): string[]` | **the menu**: the vehicles it offers, in the library's order |
| `presentableVehicles(defs): VehicleDef[]` | a feature that prepares something per vehicle at start-up |
| `firstPresentableVehicleId(defs): string \| null` | **a lab or a test** that wants "a vehicle of the library" (it does not take `Object.keys(defs.vehicles)[0]`: the order of the library carries no meaning) |
| `presentableLibrary(defs): DefLibrary` | a page that wants nothing in it that cannot be shown: the presentable vehicles and the scenarios that fly them |
| `isPresentableVessel(defs, vessel): boolean` | a feature that draws something of a vessel of a snapshot: judged by the vessel's own parts, no allocation |
| `partHasVisual(defs, partDefId)`, `partsWithoutVisual(defs, partDefIds)` | the parts behind an answer (a test that checks models holds the parts that have one) |

What the features do with it:

- **The vessel feature** (`createVesselVisualFeature`) builds at start-up the models of the presentable
  vehicles only: nothing is built, logged or thrown for the others. A vessel of a snapshot one of whose parts
  has no visual is NOT DRAWN at all (not the half of it that has models, no shadow, no fading copy when it
  leaves), and the feature says so in `VesselVisualFeature.status()`:
  `{ notPresentable: { vehicleId, parts }[] }`, ONE entry per vehicle id (`CraftSnapshot.vehicleId` of the craft
  that holds the part) with the part definitions that have no visual, however many vessels and frames. `stats.notShown` counts the vessels
  of the last frame that were passed over. It is the feature's only report: no `reportError`, no console line
  (a data-only scenario in a lab stays clean under `expectNoErrors`). A host that wants to tell the player
  reads `status()`.
- **The effects** (`createVfxFeature`) draw nothing of a vessel that is not presentable: no plume, no plasma
  sheath or trail, no canopy, and no effect at its events (also not at the explosion that ends it).
- **The cockpit feature** (`createCockpitFeature`) does not draw the cabin of a vessel that is not presentable
  (a cabin without the vehicle around it is half a vessel); it goes on to the next vessel with a cabin.
- **The app** opens, when no `?scenario=` is given, the first mission scenario in id order whose vehicle is
  presentable (`defaultScenario` of src/app/settings.ts); a scenario asked for by name is opened whatever it
  flies.
- **The engine voices** are not touched: sound follows the simulation, and every engine definition of the
  library has its sound profile and its plume look (`checkPartSounds`, `loadVfxData` hold all parts to that
  at start-up, as before: those are data, not models).
- **Sites and pads**: a pad without structures builds an empty runtime in the site feature (nothing drawn,
  nothing reported); the terrain keeps a ground plan for the first `MAX_SITES` pads (request
  presentation-sweep-6).

Rules for a feature author:

- A feature that prepares per-vehicle resources at start-up enumerates `presentableVehicles(ctx.defs)`,
  never `Object.values(defs.vehicles)`.
- A feature that draws something of a vessel asks `isPresentableVessel(ctx.defs, vessel)` and passes over the
  vessel; it never reports per part or per frame.
- A missing model is not an error of the page. It is a state of the library, read from `status()`.

Tests: `tests/unit/fakes/presentable.test.ts` (the function, on a library with vehicles that lack visuals),
`tests/unit/vfx/director.test.ts` (no effect of a vessel that is not presentable), `src/app/settings.test.ts`
(the default scenario), `tests/browser/integration/presentable.spec.ts` (the lab on the whole library starts
clean; a vessel that is not presentable is not drawn, nor its plumes and its cabin, and its vehicle is named
once; the lab's `&novisual=<part>` takes a visual away in memory).
