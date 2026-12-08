/**
 * WGSL of the giants feature.
 *
 * DECK (drawGBuffer): the body's ellipsoid, ray-traced per pixel inside a quad that covers its bounding sphere: the
 * view ray is taken into the body's sphere space (ellipsoid -> sphere of radius R), met with the sphere by the
 * cancellation-free formula from the camera's float64 altitude, and brought back. Writes the G-buffer like any
 * surface: albedo = the cloud-top map (two phases of the zonal flow, flow.ts) times the body's factor k
 * (photometry.ts), the ellipsoid's normal, MATERIAL_TERRAIN (rough, no metal), exact depth and velocity. The
 * frame's one lighting lights it; nothing here shades.
 *
 * RINGS (drawTransparent): an annulus in the body's equatorial plane. Each element is a classical many-particle
 * layer of the strip's optical depth: on the face the Sun lights, Chandrasekhar's single-scattering reflection;
 * seen from the other face, the diffuse transmission; two Henyey-Greenstein lobes (backward, forward). The planet's
 * shadow on the rings is analytic here: the visible share of the solar disc behind the ellipsoid, taken in the
 * sphere space. Premultiplied over the scene, through applyAtmosphere.
 */
import { FLOW_LAT_ROWS, FLOW_LAT_STEP_DEG } from './flow';

/** vec4s that hold the flow's angular rates (FLOW_LAT_ROWS floats). */
export const RATE_VEC4S = Math.ceil(FLOW_LAT_ROWS / 4);

/** Floats of the deck uniform block. */
export const DECK_UNIFORM_FLOATS = 4 * (14 + RATE_VEC4S);

const DECK_STRUCT = /* wgsl */ `
struct DeckU {
  info: vec4f,     // x = frame body index, y = map width (texels), z = 0, w = 1 when the map is bound (0: its disc-mean colour)
  shape: vec4f,    // x = R / a, y = R / c (scales into the sphere space), z = R (m), w = equatorial radius a (m)
  cam: vec4f,      // the camera in the sphere space: xyz = unit direction from the centre (ROOT axes), w = distance from the centre (m)
  flow: vec4f,     // x = camera altitude above R in the sphere space (m, from float64), y = weight of flow phase 0, z, w = shift of phases 0 and 1 (s)
  quad: vec4f,     // xyz = unit direction to the body's centre (ROOT axes), w = tan of the bounding cone's half angle (0 = the whole frame)
  quadU: vec4f,    // xyz = unit axis across the cone
  quadV: vec4f,    // xyz = the second axis across the cone
  mean: vec4f,     // rgb = the map's disc-mean linear colour (drawn while the map is being uploaded)
  dm0: vec4f,      // motion of a body-fixed point since the previous frame: prev = p + dM p + t (previous-eye-relative)
  dm1: vec4f,
  dm2: vec4f,
  t: vec4f,
  factor: vec4f,   // rgb = what the map is multiplied by: the load normalisation's k x the colour balance (photometry.ts)
  ceil: vec4f,     // x = the albedo's knee, y = its ceiling (photometry.ts softCeiling)
  rates: array<vec4f, ${RATE_VEC4S}>,   // angular rate of the zonal drift (rad/s) at planetocentric latitudes -90 .. 90 every ${FLOW_LAT_STEP_DEG} deg
}
`;

export const DECK_WGSL = /* wgsl */ `
#include "frame"
#include "gbuffer"
${DECK_STRUCT}
@group(1) @binding(0) var<uniform> deck: DeckU;
@group(1) @binding(1) var cloudMap: texture_2d<f32>;
@group(1) @binding(2) var mapSampler: sampler;

struct VOut {
  @builtin(position) pos: vec4f,
}

@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  let corner = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  var o: VOut;
  if (deck.quad.w <= 0.0) {
    o.pos = vec4f(corner, 0.0, 1.0);
    return o;
  }
  // A square across the bounding cone one metre in front of the eye: its image holds the cone's.
  let p = deck.quad.xyz + (deck.quadU.xyz * corner.x + deck.quadV.xyz * corner.y) * deck.quad.w;
  o.pos = frame.viewProj * vec4f(p, 1.0);
  return o;
}

struct Out {
  @location(0) albedo: vec4f,
  @location(1) normal: vec2f,
  @location(2) material: vec4f,
  @location(3) velocity: vec2f,
  @location(4) extra: vec4f,
  @location(5) emissive: vec4f,
  @builtin(frag_depth) depth: f32,
}

/// Distance along unit ray d (from the eye) to the sphere rs about the centre; the eye at r0 = rs + h along 'up'.
/// Cancellation-free near the surface and from far away. -1 = miss.
fn deckHitSphere(d: vec3f, up: vec3f, r0: f32, h: f32, rs: f32) -> f32 {
  let mu = dot(d, up);
  if (h <= 0.0 || mu >= 0.0) { return -1.0; }
  let c = cross(d, up);
  let disc = rs * rs - r0 * r0 * dot(c, c);
  if (disc < 0.0) { return -1.0; }
  return h * (2.0 * rs + h) / (r0 * -mu + sqrt(disc));
}

/// Angular rate of the zonal drift (rad/s) at planetocentric latitude lat (rad): linear in the table.
fn deckRate(lat: f32) -> f32 {
  let x = clamp((lat * ${(180 / Math.PI).toFixed(10)} + 90.0) / ${FLOW_LAT_STEP_DEG.toFixed(1)}, 0.0, ${(FLOW_LAT_ROWS - 1).toFixed(1)});
  let i = min(u32(floor(x)), ${FLOW_LAT_ROWS - 2}u);
  let f = x - f32(i);
  let a = deck.rates[i / 4u][i % 4u];
  let b = deck.rates[(i + 1u) / 4u][(i + 1u) % 4u];
  return mix(a, b, f);
}

/// The deck's albedo ceiling (photometry.ts ceilingOf): the texel compressed by its brightest channel, so that its
/// hue is kept; as scaled below the knee, above it compressed towards the ceiling, which it never passes.
fn deckSoftCeiling(x: vec3f) -> vec3f {
  let knee = deck.ceil.x;
  let room = deck.ceil.y - knee;
  let m = max(x.r, max(x.g, x.b));
  if (m <= knee) { return x; }
  return x * ((knee + room * (1.0 - exp(-(m - knee) / room))) / m);
}

@fragment fn fs(in: VOut) -> Out {
  let bi = u32(deck.info.x);
  let b = frame.bodies[bi];
  let uv = in.pos.xy * frame.renderSize.zw;
  let d = normalize(viewRay(uv));
  let z = b.fixedZ.xyz;
  // Into the sphere space, met with the sphere R, back out.
  let along = dot(d, z);
  let ds = (d - z * along) * deck.shape.x + z * (along * deck.shape.y);
  let m = length(ds);
  let dn = ds / m;
  let ts = deckHitSphere(dn, deck.cam.xyz, deck.cam.w, deck.flow.x, deck.shape.z);
  if (ts < 0.0) { discard; }
  let t = ts / m;
  let p = d * t;
  let qs = deck.cam.xyz * deck.cam.w + dn * ts;
  let qa = dot(qs, z);
  let q = (qs - z * qa) / deck.shape.x + z * (qa / deck.shape.y);
  // The ellipsoid's normal: the gradient of |S q|^2, S^2 q.
  let qz = dot(q, z);
  let n = normalize((q - z * qz) * (deck.shape.x * deck.shape.x) + z * (qz * deck.shape.y * deck.shape.y));

  var albedo = deck.mean.rgb;
  if (deck.info.w > 0.5) {
    // Equirectangular in body-fixed axes: row 0 = north, column 0 = longitude -180, planetocentric latitude.
    let qf = rootToFixed(bi, q);
    let lat = asin(clamp(qf.z / length(qf), -1.0, 1.0));
    let lon = atan2(qf.y, qf.x);
    // The zonal flow: each phase shows the map displaced eastward by omega x shift.
    let omega = deckRate(lat);
    let v = 0.5 - lat / PI;
    let u0 = (lon - omega * deck.flow.z) / TWO_PI + 0.5;
    let u1 = (lon - omega * deck.flow.w) / TWO_PI + 0.5;
    // Mip from the pixel's footprint on the deck (the map's texel is 2 pi a / width at the equator).
    let footprint = t * 2.0 * frame.cameraUp.w * frame.renderSize.w / max(dot(n, -d), 0.05);
    let lod = log2(max(footprint * deck.info.y / (TWO_PI * deck.shape.w), 1.0));
    let c0 = textureSampleLevel(cloudMap, mapSampler, vec2f(u0, v), lod).rgb;
    let c1 = textureSampleLevel(cloudMap, mapSampler, vec2f(u1, v), lod).rgb;
    albedo = mix(c1, c0, deck.flow.y);
  }
  albedo = deckSoftCeiling(albedo * deck.factor.rgb);

  let prev = p + vec3f(dot(deck.dm0.xyz, p), dot(deck.dm1.xyz, p), dot(deck.dm2.xyz, p)) + deck.t.xyz;
  let g = gbufferPack(albedo, 1.0, n, 1.0, 0.0, MATERIAL_TERRAIN, 0.0,
                      velocityFromClip(frame.viewProjUnjittered * vec4f(p, 1.0), frame.prevViewProj * vec4f(prev, 1.0)), vec3f(0.0));
  var o: Out;
  o.albedo = g.albedo;
  o.normal = g.normal;
  o.material = g.material;
  o.velocity = g.velocity;
  o.extra = g.extra;
  o.emissive = g.emissive;
  o.depth = frame.cameraForward.w / max(t * dot(d, frame.cameraForward.xyz), 1e-6);
  return o;
}
`;

/** Floats of the ring uniform block. */
export const RING_UNIFORM_FLOATS = 4 * 8;

export const RING_WGSL = (sceneBindings: string): string => /* wgsl */ `
#include "frame"
#include "eclipse"
#include "transparency"
struct RingU {
  info: vec4f,     // x = frame body index, y = inner radius (m), z = outer radius (m), w = optical depth scale
  centre: vec4f,   // xyz = body centre relative to the camera (ROOT, m)
  axisX: vec4f,    // xyz = body-fixed +X (ROOT axes): the ring plane is spanned by X and Y
  axisY: vec4f,
  axisZ: vec4f,    // xyz = the spin axis, the ring plane's normal
  shape: vec4f,    // x = R / a, y = R / c (the sphere space of the planet's shadow), z = R (m)
  phase: vec4f,    // x = backward HG g, y = forward HG g, z = forward share
  strip: vec4f,    // x = the strip's width (texels at level 0), y = its last mip level, z = 1: filtered over the pixel's footprint (0: round 1's sampling, an A/B switch)
}
@group(1) @binding(0) var<uniform> ring: RingU;
@group(1) @binding(1) var ringTex: texture_2d<f32>;
${sceneBindings}

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) plane: vec2f,     // position in the ring plane from the centre (m)
}

@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  let corner = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // (5 % beyond the outer radius: room for the edge's coverage, which reaches half a footprint past it.)
  let r = ring.info.z * 1.05;
  let local = corner * r;
  var o: VOut;
  o.pos = frame.viewProj * vec4f(ring.centre.xyz + ring.axisX.xyz * local.x + ring.axisY.xyz * local.y, 1.0);
  o.plane = local;
  return o;
}

fn ringHg(c: f32, g: f32) -> f32 {
  // Henyey-Greenstein in the cosine of the scattering angle, normalised to 1 over the sphere's 4 pi.
  return (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-5), 1.5);
}

/// Visible share of the solar disc at a ring point (relative to the planet's centre, m): the ellipsoid as the
/// sphere R of its sphere space.
fn ringPlanetShadow(rel: vec3f, sunDir: vec3f) -> f32 {
  let z = ring.axisZ.xyz;
  let a = dot(rel, z);
  let q = (rel - z * a) * ring.shape.x + z * (a * ring.shape.y);
  let sa = dot(sunDir, z);
  let s = normalize((sunDir - z * sa) * ring.shape.x + z * (sa * ring.shape.y));
  let dist = length(q);
  let ro = asin(min(ring.shape.z / dist, 1.0));
  let toCentre = -q / dist;
  let sep = atan2(length(cross(toCentre, s)), dot(toCentre, s));
  return discVisibleFraction(frame.sunDir.w, ro, sep);
}

@fragment fn fs(in: VOut) -> @location(0) vec4f {
  let r = length(in.plane);
  // THE PIXEL'S FOOTPRINT ON THE RING PLANE, radially (m), taken before anything leaves the uniform control flow.
  // The rings are filtered over it here, analytically: the frame's TAA jitter moves every sample of the pass, but
  // eight jittered samples cannot resolve a strip with tens of texels to a pixel nor an edge that a single sample
  // decides, and the resolve's clip then keeps their flicker.
  let dr = max(length(vec2f(dpdx(r), dpdy(r))), 1e-3);
  let inner = ring.info.y;
  let outer = ring.info.z;
  // The annulus' edges: the share of a box of width dr about r that lies inside [inner, outer].
  var cover = saturate((r - inner) / dr + 0.5) * saturate((outer - r) / dr + 0.5);
  // The strip over the same footprint: its mips average the premultiplied colour and the opacity (rings.ts), so a
  // wide sample of a gappy ring passes the light its gaps pass. Level from the footprint against the texel.
  let texelWidth = (outer - inner) / ring.strip.x;
  var lod = clamp(log2(dr / texelWidth), 0.0, ring.strip.y);
  if (ring.strip.z < 0.5) {
    // (The A/B switch: round 1's sampling, the strip's full resolution and hard edges.)
    lod = 0.0;
    cover = select(0.0, 1.0, r >= inner && r <= outer);
  }
  if (cover <= 0.0) { discard; }
  let x = clamp((r - inner) / (outer - inner), 0.0, 1.0);
  let s = textureSampleLevel(ringTex, linearClamp, vec2f(x, 0.5), lod);
  let opacity = s.a;
  let texel = vec4f(s.rgb / max(opacity, 1e-4), opacity);
  let tau = -log(max(1.0 - opacity, 1e-4)) * ring.info.w;
  if (tau <= 0.0) { discard; }
  let rel = ring.axisX.xyz * in.plane.x + ring.axisY.xyz * in.plane.y;
  let pos = ring.centre.xyz + rel;
  let dist = length(pos);
  let v = -pos / dist;
  let bi = u32(ring.info.x);
  let sunDir = frame.bodies[bi].sunDir.xyz;
  let nz = ring.axisZ.xyz;
  let mu = max(abs(dot(v, nz)), 1e-3);
  let mu0 = max(abs(dot(sunDir, nz)), 1e-3);
  // Scattering angle: between the sunlight's direction of travel (-sunDir) and the way to the eye (v).
  let cosTheta = dot(-sunDir, v);
  let pf = (1.0 - ring.phase.z) * ringHg(cosTheta, ring.phase.x) + ring.phase.z * ringHg(cosTheta, ring.phase.y);
  let pOpposition = (1.0 - ring.phase.z) * ringHg(-1.0, ring.phase.x) + ring.phase.z * ringHg(-1.0, ring.phase.y);
  // The strip's colour is the reflectance (I/F) of the ring where it is opaque, seen at opposition with the eye and
  // the Sun at one elevation: the layer's single-scattering law is scaled to it (2 mu0 / (mu0 + mu) = 1 there).
  let k = texel.rgb * (pf / pOpposition) * (2.0 / PI);
  var light = vec3f(0.0);
  if (dot(v, nz) * dot(sunDir, nz) > 0.0) {
    // The lit face: single-scattering reflection of the layer.
    light = k * (mu0 / (mu0 + mu)) * (1.0 - exp(-tau * (1.0 / mu + 1.0 / mu0)));
  } else {
    // The unlit face: diffuse transmission through the layer (its limit where mu = mu0).
    let e0 = exp(-tau / mu0);
    let e = exp(-tau / mu);
    let dm = mu0 - mu;
    var trans = tau * e0 / mu0;
    if (abs(dm) > 1e-4) { trans = mu0 * (e0 - e) / dm; }
    light = k * max(trans, 0.0);
  }
  let sun = frame.sunIlluminance.rgb * ringPlanetShadow(rel, sunDir);
  let alpha = (1.0 - exp(-tau / mu)) * cover;
  let c = applyAtmosphere(in.pos.xy * frame.renderSize.zw, dist, light * sun * (frame.exposure.x * cover), alpha);
  return vec4f(writeHdr(c.rgb), c.a);
}
`;
