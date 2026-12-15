/**
 * WGSL of the giants feature.
 *
 * DECK (drawGBuffer): the body's ellipsoid, ray-traced per pixel inside a quad that covers its bounding sphere: the
 * view ray is taken into the body's sphere space (ellipsoid -> sphere of radius R), met with the sphere by the
 * cancellation-free formula from the camera's float64 altitude, and brought back. Writes the G-buffer like any
 * surface: albedo = the deck's albedo map (the cloud-top map un-printed at load, photometry.ts; two phases of the zonal
 * flow, flow.ts), the ellipsoid's normal, MATERIAL_TERRAIN (rough, no metal), exact depth and velocity. The
 * frame's one lighting lights it; nothing here shades.
 *
 * RINGS (drawTransparent): an annulus in the body's equatorial plane. Each element is a classical many-particle
 * layer of the strip's optical depth: on the face the Sun lights, Chandrasekhar's single-scattering reflection;
 * seen from the other face, the diffuse transmission; two Henyey-Greenstein lobes (backward, forward). The planet's
 * shadow on the rings is analytic here: the visible share of the solar disc behind the ellipsoid, taken in the
 * sphere space. Premultiplied over the scene, through applyAtmosphere.
 */
import { FLOW_LAT_ROWS, FLOW_LAT_STEP_DEG } from './flow';
import { MAX_VORTICES, WEATHER_CELLS, WEATHER_MAX_OCTAVES, WEATHER_RANGE, WEATHER_TANGENT_RMS, WEATHER_TURN } from './weather';

/** vec4s that hold the flow's angular rates (FLOW_LAT_ROWS floats), and as many the weather's stretched latitude and strength. */
export const RATE_VEC4S = Math.ceil(FLOW_LAT_ROWS / 4);

/** Floats of the deck uniform block, and where its arrays begin. */
export const DECK_OCTAVES_AT = 56;
export const DECK_RATES_AT = DECK_OCTAVES_AT + 4 * WEATHER_MAX_OCTAVES;
export const DECK_STRETCH_AT = DECK_RATES_AT + 4 * RATE_VEC4S;
export const DECK_SHEAR_AT = DECK_STRETCH_AT + 4 * RATE_VEC4S;
export const DECK_VORTICES_AT = DECK_SHEAR_AT + 4 * RATE_VEC4S;
export const DECK_UNIFORM_FLOATS = DECK_VORTICES_AT + 8 * MAX_VORTICES;

/** The octaves' turn as WGSL (column-major: column c holds row-major entries c, 3 + c, 6 + c, so that M v is weather.ts's). */
const TURN_WGSL = `mat3x3f(${[0, 3, 6, 1, 4, 7, 2, 5, 8].map((i) => WEATHER_TURN[i]!.toFixed(2)).join(', ')})`;

const DECK_STRUCT = /* wgsl */ `
struct DeckU {
  info: vec4f,     // x = frame body index, y = map width (texels), z = 0, w = 1 when the map is bound (0: its disc-mean colour)
  shape: vec4f,    // x = R / a, y = R / c (scales into the sphere space), z = R (m), w = equatorial radius a (m)
  cam: vec4f,      // the camera in the sphere space: xyz = unit direction from the centre (ROOT axes), w = distance from the centre (m)
  flow: vec4f,     // x = camera altitude above R in the sphere space (m, from float64), y = weight of flow phase 0, z, w = shift of phases 0 and 1 (s)
  quad: vec4f,     // xyz = unit direction to the body's centre (ROOT axes), w = tan of the bounding cone's half angle (0 = the whole frame)
  quadU: vec4f,    // xyz = unit axis across the cone
  quadV: vec4f,    // xyz = the second axis across the cone
  mean: vec4f,     // rgb = the deck's disc-mean albedo (drawn while the map is being uploaded)
  dm0: vec4f,      // motion of a body-fixed point since the previous frame: prev = p + dM p + t (previous-eye-relative)
  dm1: vec4f,
  dm2: vec4f,
  t: vec4f,
  weather: vec4f,  // THE WEATHER (weather.ts): x = the map's lowest mip level (its resolved scale), y = the coarsest octave's scale (m), z = the share, w = 1: drawn (0: the map alone, an A/B switch)
  weather2: vec4f, // x = the vortices' count, y = the radius the weather's metres are taken on (m), z = the relief (a height of relief x A x scale an octave; 0: none)
  octave: array<vec4f, ${WEATHER_MAX_OCTAVES}>,  // xyz = each octave's offset in the potential (cells): the body's, and the turnover's in z
  rates: array<vec4f, ${RATE_VEC4S}>,   // angular rate of the zonal drift (rad/s) at planetocentric latitudes -90 .. 90 every ${FLOW_LAT_STEP_DEG} deg
  stretch: array<vec4f, ${RATE_VEC4S}>, // the weather's stretched latitude G at the same latitudes (detail.ts stretchTable)
  shear: array<vec4f, ${RATE_VEC4S}>,   // the weather's strength A at the same latitudes (weather.ts shearProfile)
  vortices: array<vec4f, ${2 * MAX_VORTICES}>, // per vortex: (lat, lon, a, b) and (turn, the core's latitude, the core's weight, 0) (weather.ts Vortex)
}
`;

export const DECK_WGSL = /* wgsl */ `
#include "frame"
#include "gbuffer"
${DECK_STRUCT}
@group(1) @binding(0) var<uniform> deck: DeckU;
@group(1) @binding(1) var cloudMap: texture_2d<f32>;
@group(1) @binding(2) var mapSampler: sampler;
@group(1) @binding(3) var potential: texture_3d<f32>;
@group(1) @binding(4) var potentialSampler: sampler;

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

/// A table by latitude (rows -90 .. 90 every ${FLOW_LAT_STEP_DEG} deg; weather.ts tableAt): x = the value, linear between
/// rows, y = the row's slope (per rad). which: 0 the stretched latitude G, 1 the weather's strength A.
fn deckTable(which: u32, lat: f32) -> vec2f {
  let x = clamp((lat * ${(180 / Math.PI).toFixed(10)} + 90.0) / ${FLOW_LAT_STEP_DEG.toFixed(1)}, 0.0, ${(FLOW_LAT_ROWS - 1).toFixed(1)});
  let i = min(u32(floor(x)), ${FLOW_LAT_ROWS - 2}u);
  let f = x - f32(i);
  var a: f32;
  var b: f32;
  if (which == 0u) {
    a = deck.stretch[i / 4u][i % 4u];
    b = deck.stretch[(i + 1u) / 4u][(i + 1u) % 4u];
  } else {
    a = deck.shear[i / 4u][i % 4u];
    b = deck.shear[(i + 1u) / 4u][(i + 1u) % 4u];
  }
  return vec2f(mix(a, b, f), (b - a) / ${((FLOW_LAT_STEP_DEG * Math.PI) / 180).toFixed(10)});
}

/// The octaves' turn (weather.ts WEATHER_TURN), so that no octave's lattice lines up with another's.
const WEATHER_TURN = ${TURN_WGSL};

/// THE WEATHER (weather.ts weatherDisplacement, its twin): the displacement of the lookup (east, north; m) at the
/// deck's point (lat, lon). Each octave is the curl of the potential A psi, read where the coarser octaves have moved
/// the point; a share of its own scale; faded out as it passes from eight pixels to four.
fn deckWeather(lat0: f32, lon0: f32, footprint: f32) -> vec4f {
  let R = deck.weather2.y;
  var d = vec2f(0.0);
  // THE RELIEF (the lead's word on round 4: the deck has relief): a height of the cloud tops from the same potential,
  // relief x A x s_k x psi an octave; its slope (east, north) tilts the deck's normal.
  var slope = vec2f(0.0);
  var s = deck.weather.y;
  var m = mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0);
  let toEast = 1.0 / (R * max(cos(lat0), 0.05));
  for (var k = 0u; k < ${WEATHER_MAX_OCTAVES}u; k++) {
    let fade = saturate(log2(s / footprint) - 2.0);
    if (fade <= 0.0) { break; }
    let la = lat0 + d.y / R;
    let lo = lon0 + d.x * toEast;
    let g = deckTable(0u, la);
    let a = deckTable(1u, la);
    let cl = cos(la);
    let sl = sin(la);
    let co = cos(lo);
    let so = sin(lo);
    let q = m * (vec3f(cl * co, cl * so, g.x) * (R / s)) + deck.octave[k].xyz;
    let n = (textureSampleLevel(potential, potentialSampler, q * ${(1 / WEATHER_CELLS).toFixed(6)}, 0.0) - 0.5) * ${WEATHER_RANGE.toFixed(1)};
    let gw = (transpose(m) * n.yzw) / s;
    let amp = fade * deck.weather.z * s * s * ${(1 / WEATHER_TANGENT_RMS).toFixed(6)};
    let gE = dot(gw, vec3f(-so, co, 0.0));
    let gN = dot(gw, vec3f(-sl * co, -sl * so, g.y));
    d += amp * vec2f(a.x * gN + n.x * a.y / R, -a.x * gE);
    slope += (fade * deck.weather2.z * a.x * s) * vec2f(gE, gN);
    m = WEATHER_TURN * m;
    s *= 0.5;
  }
  return vec4f(d, slope);
}

/// How much of the weather a vortex leaves at (lat, lon) in the map's coordinates (weather.ts vortexCalm): 1 outside every
/// vortex, falling to 0 at a centre - a vortex is a coherent thing, the turbulence goes round it.
fn deckVortexCalm(lat: f32, lon: f32) -> f32 {
  let R = deck.weather2.y;
  var keep = 1.0;
  let count = u32(deck.weather2.x);
  for (var i = 0u; i < count; i++) {
    let v0 = deck.vortices[2u * i];
    let dl = (fract((lon - v0.y) / TWO_PI + 0.5) - 0.5) * TWO_PI;
    let u = dl * R * cos(v0.x) / v0.z;
    let w = (lat - v0.x) * R / v0.w;
    keep = min(keep, smoothstep(0.6, 1.6, sqrt(u * u + w * w)));
  }
  return keep;
}

/// THE VORTICES (weather.ts vortexLookup, its twin): the lookup (lat, lon) wound about each vortex's centre, rigid on
/// each ellipse, more at the centre; the core drawn toward its latitude.
fn deckVortices(lat: f32, lon: f32) -> vec2f {
  let R = deck.weather2.y;
  var la = lat;
  var lo = lon;
  let count = u32(deck.weather2.x);
  for (var i = 0u; i < count; i++) {
    let v0 = deck.vortices[2u * i];
    let v1 = deck.vortices[2u * i + 1u];
    let dl = (fract((lo - v0.y) / TWO_PI + 0.5) - 0.5) * TWO_PI;
    let cv = cos(v0.x);
    let u = dl * R * cv / v0.z;
    let w = (la - v0.x) * R / v0.w;
    let r2 = u * u + w * w;
    if (r2 >= 4.0) { continue; }
    let t = -v1.x * exp(-1.5 * r2);
    let c = cos(t);
    let sn = sin(t);
    let u2 = c * u - sn * w;
    let w2 = sn * u + c * w;
    let core = v1.z * (1.0 - smoothstep(0.15, 0.45, sqrt(r2)));
    la = v0.x + w2 * v0.w / R;
    la += (v1.y - la) * core;
    lo = v0.y + u2 * v0.z / (R * cv);
  }
  return vec2f(la, lo);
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
  // The normal the lighting sees: the ellipsoid's, tilted by the weather's relief.
  var shade = n;
  if (deck.info.w > 0.5) {
    // Equirectangular in body-fixed axes: row 0 = north, column 0 = longitude -180, planetocentric latitude.
    let qf = rootToFixed(bi, q);
    let lat = asin(clamp(qf.z / length(qf), -1.0, 1.0));
    let lon = atan2(qf.y, qf.x);
    // The zonal flow: each phase shows the map displaced eastward by omega x shift.
    let omega = deckRate(lat);
    // Mip from the pixel's footprint on the deck (the map's texel is 2 pi a / width at the equator), never finer than
    // the map's resolved scale: below it the map holds its source's noise, not the planet.
    let footprint = t * 2.0 * frame.cameraUp.w * frame.renderSize.w / max(dot(n, -d), 0.05);
    let lod = max(log2(max(footprint * deck.info.y / (TWO_PI * deck.shape.w), 1.0)), deck.weather.x);
    // THE WEATHER (weather.ts): the lookup moved by the flow's octaves (one field for both phases), then, in each
    // phase's map coordinates, wound by the vortices. The map is the deck's albedo (un-printed at load, photometry.ts):
    // a pixel shows the colour the map holds at the displaced place, and nothing else.
    var dLat = 0.0;
    var dLon = 0.0;
    if (deck.weather.w > 0.5) {
      // (Calmed inside the vortices, which ride in the map's coordinates: the phases' blend has no mean shift, flow.ts.)
      let calm = deckVortexCalm(lat, lon);
      let w = deckWeather(lat, lon, footprint) * calm;
      dLat = w.y / deck.weather2.y;
      dLon = w.x / (deck.weather2.y * max(cos(lat), 0.05));
      // The relief tilts the normal: east and north on the deck from the spin axis (ROOT axes).
      let east = normalize(cross(z, n) + vec3f(1e-7, 0.0, 0.0));
      let north = cross(n, east);
      shade = normalize(n - east * w.z - north * w.w);
    }
    let la = clamp(lat + dLat, -0.5 * PI, 0.5 * PI);
    var p0 = vec2f(la, lon - omega * deck.flow.z + dLon);
    var p1 = vec2f(la, lon - omega * deck.flow.w + dLon);
    if (deck.weather.w > 0.5) {
      p0 = deckVortices(p0.x, p0.y);
      p1 = deckVortices(p1.x, p1.y);
    }
    let c0 = textureSampleLevel(cloudMap, mapSampler, vec2f(p0.y / TWO_PI + 0.5, 0.5 - p0.x / PI), lod).rgb;
    let c1 = textureSampleLevel(cloudMap, mapSampler, vec2f(p1.y / TWO_PI + 0.5, 0.5 - p1.x / PI), lod).rgb;
    albedo = mix(c1, c0, deck.flow.y);
  }

  let prev = p + vec3f(dot(deck.dm0.xyz, p), dot(deck.dm1.xyz, p), dot(deck.dm2.xyz, p)) + deck.t.xyz;
  let g = gbufferPack(albedo, 1.0, shade, 1.0, 0.0, MATERIAL_TERRAIN, 0.0,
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
  strip: vec4f,    // x = the strip's width (texels at level 0), y = its last mip level, z = 1: filtered over the pixel's footprint (0: round 1's sampling, an A/B switch), w = the brightness's exponent on the optical depth (rings.ts ringColours)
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

/// A hash of an integer to [0, 1) (PCG).
fn ringHash(i: u32) -> f32 {
  var v = i * 747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  v = (v >> 22u) ^ v;
  return f32(v) * (1.0 / 4294967296.0);
}

/// Smooth value noise along the radius, zero mean, about unit range: x in cells.
fn ringNoise(x: f32) -> f32 {
  let i = floor(x);
  let f = x - i;
  let u = f * f * (3.0 - 2.0 * f);
  let n = u32(i);
  return mix(ringHash(n), ringHash(n + 1u), u) * 2.0 - 1.0;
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
  // Ringlets under the strip's texel (round 3): the optical depth modulated by radius, zero mean, octaves from the
  // texel down by halves, each faded out as it passes under two of the pixel's radial footprints (the far view is the
  // strip); the brightness follows the optical depth as the strip's colours do (rings.ts ringColours).
  var fine = 0.0;
  var sc = texelWidth;
  var amp = 0.3;
  for (var k = 0u; k < 8u; k++) {
    let fade = saturate(log2(sc / dr) - 1.0);
    if (fade <= 0.0) { break; }
    fine += fade * amp * ringNoise(r / sc + f32(k) * 37.0);
    sc *= 0.5;
    amp *= 0.8;
  }
  let ringlet = max(1.0 + fine, 0.2);
  let tau = -log(max(1.0 - opacity, 1e-4)) * ring.info.w * ringlet;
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
  let k = texel.rgb * pow(ringlet, ring.strip.w) * (pf / pOpposition) * (2.0 / PI);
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
