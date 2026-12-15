/**
 * THE DECK CLOSE UP IS WEATHER, NOT GRAIN (planet-render round 4; the lead's request planet-render-2, ruling 2). What
 * the deck shader does below the map's resolution, and the pure pieces it is made of:
 *
 *   1. THE DETAIL MOVES THE LOOKUP AND ADDS NO COLOUR: a pixel shows the deck's albedo map at a DISPLACED latitude and
 *      longitude - the planet's own colours stirred, belt stuff drawn into zones and zone stuff into belts.
 *   2. THE DISPLACEMENT IS A FLOW: each octave the CURL of a noise potential, D = (dPsi/dn, -dPsi/de) on the sphere
 *      (east, north in metres), which has no divergence (it swirls, it does not pile up). The potential is
 *      Psi_k = a_k A(lat) psi(q_k), psi one small tiling noise volume (WEATHER_SIZE^3) that holds psi and its gradient
 *      (`potentialVolume`: one fetch an octave, the curl from the stored gradient), q_k the deck's point in cells of the
 *      octave's scale s_k (the latitude stretched where the wind shears, as round 3's detail: detail.ts stretchTable);
 *      a_k makes the octave's displacement `share` x s_k x A where A = 1, so that the far view is the near view's mean
 *      and nothing appears at a distance: each octave is always there, faded out only as it passes from eight pixels to four (at two to four pixels the
 *      displaced map read as a scaly texture over the whole disc: round 4's first pictures).
 *      Octaves from `largestKm` down by halves; each octave read where the coarser ones have moved the point (the
 *      cascade that folds the colours into eddies and filaments).
 *   3. IT IS STRONGEST WHERE THE PLANET SHEARS: A(lat) = calm + (1 - calm) |du/dlat| / max |du/dlat| (`shearProfile`,
 *      from the zonal wind the flow already reads; smoothed over a few degrees); A is inside the potential, so the field
 *      keeps no divergence where A changes.
 *   4. VORTICES ARE THINGS (`vortexSet`): named ones where the map holds them (the Great Red Spot, the white ovals) and a
 *      sparse seeded set per band; each a rotation of the lookup about its centre that winds the colours around it into
 *      a spiral (rigid per ring of its ellipse: no area changes), its core drawn from the band's lightest or reddest
 *      row (the map's own colours); they ride in the map's coordinates, so they drift with the zonal flow.
 *   5. IT MOVES AS WEATHER: the potential rides with the flow's two phases (flow.ts) - each phase restart, whose weight is
 *      0, brings the next realisation of the noise - so the weather turns over once a flow period, and nothing boils.
 *   6. THE COST IS DESIGNED IN: one 32^3 rgba8 volume (128 KB: it stays in cache), one fetch an octave, the octaves
 *      shared by the two phases (taken at the phases' weighted mean shift), the map read once per phase.
 * Pure float64, unit-tested (tests/unit/giants/weather.test.ts): the shader's twin is `weatherDisplacement`.
 */
import type { DeckRenderDef } from '@/core/contracts/defs';
import { prng } from './detail';

/** Edge of the potential volume (texels); it tiles. */
export const WEATHER_SIZE = 32;
/** Lattice cells of the gradient noise across the volume. */
export const WEATHER_CELLS = 8;
/** The most octaves a pixel evaluates. */
export const WEATHER_MAX_OCTAVES = 11;
/** RMS of the stored gradient's projection on a plane (each component of unit RMS): the octave's amplitude is divided by it. */
export const WEATHER_TANGENT_RMS = Math.SQRT2;
/** Stored values: 0.5 + v / WEATHER_RANGE in 8 bits, v clamped to +-WEATHER_RANGE / 2. */
export const WEATHER_RANGE = 8;

/** The fixed rotation between octaves (orthonormal; the shader's WEATHER_TURN), so that no octave's lattice lines up with another's. */
export const WEATHER_TURN: readonly number[] = [0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64];

/**
 * The potential volume: tileable 3D gradient noise psi (WEATHER_CELLS cells over WEATHER_SIZE texels) and its gradient
 * (per cell), at the texel centres; psi scaled to unit RMS, the gradient by one factor that gives each component unit
 * RMS. rgba8unorm, x fastest: r = psi, gba = d psi / dx, dy, dz, each stored as 0.5 + v / WEATHER_RANGE.
 */
export function potentialVolume(seed: number): Uint8Array {
  const N = WEATHER_SIZE;
  const C = WEATHER_CELLS;
  const per = N / C;
  const rnd = prng(seed * 7 + 3);
  const grad = new Float64Array(C * C * C * 3);
  for (let i = 0; i < C * C * C; i++) {
    const z = 2 * rnd() - 1;
    const phi = 2 * Math.PI * rnd();
    const r = Math.sqrt(1 - z * z);
    grad[i * 3] = r * Math.cos(phi);
    grad[i * 3 + 1] = r * Math.sin(phi);
    grad[i * 3 + 2] = z;
  }
  const wrap = (i: number): number => ((i % C) + C) % C;
  const g = (ix: number, iy: number, iz: number, fx: number, fy: number, fz: number): number => {
    const i = (wrap(iz) * C + wrap(iy)) * C + wrap(ix);
    return grad[i * 3]! * fx + grad[i * 3 + 1]! * fy + grad[i * 3 + 2]! * fz;
  };
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const noise = (px: number, py: number, pz: number): number => {
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fy = py - iy;
    const fz = pz - iz;
    const u = fade(fx);
    const v = fade(fy);
    const w = fade(fz);
    return lerp(
      lerp(lerp(g(ix, iy, iz, fx, fy, fz), g(ix + 1, iy, iz, fx - 1, fy, fz), u), lerp(g(ix, iy + 1, iz, fx, fy - 1, fz), g(ix + 1, iy + 1, iz, fx - 1, fy - 1, fz), u), v),
      lerp(lerp(g(ix, iy, iz + 1, fx, fy, fz - 1), g(ix + 1, iy, iz + 1, fx - 1, fy, fz - 1), u), lerp(g(ix, iy + 1, iz + 1, fx, fy - 1, fz - 1), g(ix + 1, iy + 1, iz + 1, fx - 1, fy - 1, fz - 1), u), v),
      w,
    );
  };
  const count = N * N * N;
  const psi = new Float64Array(count);
  const dpsi = new Float64Array(count * 3);
  const h = 1e-4;
  let s2 = 0;
  let g2 = 0;
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = (z * N + y) * N + x;
        const px = (x + 0.5) / per;
        const py = (y + 0.5) / per;
        const pz = (z + 0.5) / per;
        psi[i] = noise(px, py, pz);
        // The gradient per cell by central differences of the continuous noise (C2: the quintic fade).
        dpsi[i * 3] = (noise(px + h, py, pz) - noise(px - h, py, pz)) / (2 * h);
        dpsi[i * 3 + 1] = (noise(px, py + h, pz) - noise(px, py - h, pz)) / (2 * h);
        dpsi[i * 3 + 2] = (noise(px, py, pz + h) - noise(px, py, pz - h)) / (2 * h);
        s2 += psi[i]! ** 2;
        g2 += dpsi[i * 3]! ** 2 + dpsi[i * 3 + 1]! ** 2 + dpsi[i * 3 + 2]! ** 2;
      }
    }
  }
  const ps = 1 / Math.sqrt(s2 / count);
  const gs = 1 / Math.sqrt(g2 / (3 * count));
  const out = new Uint8Array(count * 4);
  const q = (v: number): number => Math.round((0.5 + Math.max(-WEATHER_RANGE / 2, Math.min(WEATHER_RANGE / 2, v)) / WEATHER_RANGE) * 255);
  for (let i = 0; i < count; i++) {
    out[i * 4] = q(psi[i]! * ps);
    out[i * 4 + 1] = q(dpsi[i * 3]! * gs);
    out[i * 4 + 2] = q(dpsi[i * 3 + 1]! * gs);
    out[i * 4 + 3] = q(dpsi[i * 3 + 2]! * gs);
  }
  return out;
}

/**
 * The weather's strength by latitude, at the rows of the flow's table (planetocentric -90 .. 90 every `stepDeg`):
 * A = calm + (1 - calm) x |du/dlat| / max |du/dlat| (u = omega rho / R up to a constant: the flow's angular rates
 * `rates` times cos(lat)), smoothed over +-`smoothDeg`, and its slope dA/dlat (per radian) between the rows.
 */
export function shearProfile(rates: Float64Array, stepDeg: number, calm: number, smoothDeg = 3): { amplitude: Float64Array; slope: Float64Array } {
  const n = rates.length;
  const d = Math.PI / 180;
  const u = Array.from(rates, (w, i) => w * Math.cos((-90 + i * stepDeg) * d));
  const shear = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = u[Math.max(0, i - 1)]!;
    const b = u[Math.min(n - 1, i + 1)]!;
    shear[i] = Math.abs(b - a) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * stepDeg * d);
  }
  const k = Math.max(0, Math.round(smoothDeg / stepDeg));
  const smooth = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    let c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) {
      s += shear[j]!;
      c++;
    }
    smooth[i] = s / c;
  }
  let max = 0;
  for (const v of smooth) max = Math.max(max, v);
  const amplitude = Float64Array.from(smooth, (v) => calm + (1 - calm) * (max > 0 ? v / max : 0));
  const slope = new Float64Array(n);
  for (let i = 0; i + 1 < n; i++) slope[i] = (amplitude[i + 1]! - amplitude[i]!) / (stepDeg * d);
  slope[n - 1] = slope[n - 2]!;
  return { amplitude, slope };
}

/** A table by latitude (rows -90 .. 90 every `stepDeg`) at lat (rad): the value, linear between rows, and the row's slope. */
export function tableAt(table: Float64Array, stepDeg: number, latRad: number): { value: number; slope: number } {
  const x = Math.min(Math.max((latRad * 180) / Math.PI + 90, 0) / stepDeg, table.length - 1);
  const i = Math.min(Math.floor(x), table.length - 2);
  const f = x - i;
  const a = table[i]!;
  const b = table[i + 1]!;
  return { value: a + (b - a) * f, slope: (b - a) / ((stepDeg * Math.PI) / 180) };
}

/** Trilinear sample of the potential volume (repeating), as the GPU's filtering sampler reads it: [psi, dx, dy, dz]. */
export function samplePotential(volume: Uint8Array, q: readonly [number, number, number]): [number, number, number, number] {
  const N = WEATHER_SIZE;
  // q in cells; texel centres at (i + 0.5) / (N / C) cells.
  const per = N / WEATHER_CELLS;
  const t = q.map((v) => v * per - 0.5);
  const i0 = t.map(Math.floor);
  const f = t.map((v, k) => v - i0[k]!);
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let dz = 0; dz < 2; dz++) {
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const w = (dx ? f[0]! : 1 - f[0]!) * (dy ? f[1]! : 1 - f[1]!) * (dz ? f[2]! : 1 - f[2]!);
        const x = (((i0[0]! + dx) % N) + N) % N;
        const y = (((i0[1]! + dy) % N) + N) % N;
        const z = (((i0[2]! + dz) % N) + N) % N;
        const o = ((z * N + y) * N + x) * 4;
        for (let c = 0; c < 4; c++) out[c]! += w * ((volume[o + c]! / 255 - 0.5) * WEATHER_RANGE);
      }
    }
  }
  return out;
}

/** The most vortices a deck draws (the shader's uniform array). */
export const MAX_VORTICES = 32;

/** One vortex as the shader takes it: centre (rad, the map's coordinates), semi-axes (m, east and north), winding. */
export interface Vortex {
  lat: number;
  lon: number;
  a: number;
  b: number;
  /** The lookup's turn at the centre (rad; positive anticlockwise seen from outside, north up), falling off outward. */
  turn: number;
  /** The core's lookup latitude (rad) and how much of the core is drawn from it (0: the map's own, a named vortex). */
  coreLat: number;
  coreWeight: number;
}

type VortexData = DeckRenderDef['detail']['vortices'];

/**
 * THE VORTICES OF A DECK (ruling 2 point 4): the named ones of the data where the map holds them, then per band of the
 * data `count` procedural ones, seeded (`seed`): longitude uniform, latitude within +-1 degree of the band's, the
 * semi-axis east-west uniform in the band's range and north-south by its aspect; a procedural vortex that would overlap
 * an earlier one (closer than the sum of their east-west semi-axes) is not placed. `coreLatOf(latRad, core)` gives the
 * latitude whose colour the core is drawn from (the band's lightest or reddest zonal row of the deck). At most
 * MAX_VORTICES.
 */
export function vortexSet(data: VortexData, seed: number, radius: number, coreLatOf: (latRad: number, core: 'light' | 'red') => number): Vortex[] {
  const d = Math.PI / 180;
  const out: Vortex[] = [];
  const far = (v: Vortex): boolean =>
    out.every((o) => {
      const dl = Math.abs(((((v.lon - o.lon) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      const dx = dl * radius * Math.cos(v.lat);
      const dy = (v.lat - o.lat) * radius;
      return Math.hypot(dx, dy) > v.a + o.a;
    });
  for (const n of data.named) {
    if (out.length >= MAX_VORTICES) break;
    out.push({ lat: n.latDeg * d, lon: n.lonDeg * d, a: n.semiAxesKm[0] * 1000, b: n.semiAxesKm[1] * 1000, turn: n.turns * 2 * Math.PI, coreLat: n.latDeg * d, coreWeight: 0 });
  }
  const rnd = prng(seed * 13 + 5);
  for (const band of data.bands) {
    for (let i = 0; i < band.count && out.length < MAX_VORTICES; i++) {
      const lat = (band.latDeg + (2 * rnd() - 1)) * d;
      const lon = (2 * rnd() - 1) * Math.PI;
      const a = (band.radiusKm[0] + (band.radiusKm[1] - band.radiusKm[0]) * rnd()) * 1000;
      const v: Vortex = { lat, lon, a, b: a * band.aspect, turn: band.turns * 2 * Math.PI, coreLat: coreLatOf(lat, band.core), coreWeight: 1 };
      if (far(v)) out.push(v);
    }
  }
  return out;
}

/**
 * THE SHADER's TWIN (deckVortices): the lookup (lat, lon; rad) after the vortices: within two semi-axes of a centre the
 * offset from it, in units of the semi-axes, turned by -turn x exp(-1.5 r^2) (the colour at a point came from where
 * the vortex had not yet turned it: rigid on each ellipse, no area changes); in the core (r under 0.45) the latitude
 * drawn toward the core's by coreWeight x (1 - smoothstep(0.15, 0.45, r)).
 */
export function vortexLookup(vortices: readonly Vortex[], radius: number, lat: number, lon: number): { lat: number; lon: number } {
  let la = lat;
  let lo = lon;
  for (const v of vortices) {
    const dl = ((((lo - v.lon) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const u = (dl * radius * Math.cos(v.lat)) / v.a;
    const w = ((la - v.lat) * radius) / v.b;
    const r2 = u * u + w * w;
    if (r2 >= 4) continue;
    const t = -v.turn * Math.exp(-1.5 * r2);
    const c = Math.cos(t);
    const s = Math.sin(t);
    const u2 = c * u - s * w;
    const w2 = s * u + c * w;
    const r = Math.sqrt(r2);
    const x = Math.min(Math.max((r - 0.15) / 0.3, 0), 1);
    const core = v.coreWeight * (1 - x * x * (3 - 2 * x));
    la = v.lat + (w2 * v.b) / radius;
    la += (v.coreLat - la) * core;
    lo = v.lon + (u2 * v.a) / (radius * Math.cos(v.lat));
  }
  return { lat: la, lon: lo };
}

/**
 * THE SHADER's TWIN (deckVortexCalm): how much of the weather the vortices leave at (lat, lon) in the map's coordinates -
 * 1 outside every vortex, smoothstep(0.6, 1.6, r) inside one (r in its semi-axes): a vortex is a coherent thing and the
 * turbulence goes round it. (The weather's displacement is multiplied by it: its divergence is then no longer nil
 * within 1.6 semi-axes of a vortex, where the vortex's own rotation, which keeps areas, takes over.)
 */
export function vortexCalm(vortices: readonly Vortex[], radius: number, lat: number, lon: number): number {
  let keep = 1;
  for (const v of vortices) {
    const dl = ((((lon - v.lon) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const u = (dl * radius * Math.cos(v.lat)) / v.a;
    const w = ((lat - v.lat) * radius) / v.b;
    const x = Math.min(Math.max((Math.hypot(u, w) - 0.6) / 1.0, 0), 1);
    keep = Math.min(keep, x * x * (3 - 2 * x));
  }
  return keep;
}

export interface WeatherParams {
  /** Mean radius of the deck (m): east-north metres to angles. */
  radius: number;
  /** The coarsest octave's scale (m) and each octave's displacement as a share of its scale where A = 1. */
  largest: number;
  share: number;
  /** The relief: an octave's height is relief x A x its scale x psi (its slope tilts the deck's normal). */
  relief: number;
  /** The noise's offset of this body and phase cycle (cells). */
  offset: [number, number, number];
  /** The stretched latitude G (detail.ts stretchTable), the strength A (shearProfile), their rows' step (deg). */
  stretch: Float64Array;
  amplitude: Float64Array;
  stepDeg: number;
}

/**
 * THE SHADER's TWIN (deckWeather): the displacement (east, north; m) of the lookup at the deck's point (lat, lon; rad)
 * for a pixel footprint (m), the octaves cascaded; with `octaves` the field of each octave at the point it was read
 * at (for the tests: each is a curl).
 */
export function weatherDisplacement(volume: Uint8Array, p: WeatherParams, lat: number, lon: number, footprint: number): { east: number; north: number; slopeE: number; slopeN: number; octaves: { lat: number; lon: number; east: number; north: number; fade: number; scale: number }[] } {
  let east = 0;
  let north = 0;
  let slopeE = 0;
  let slopeN = 0;
  let s = p.largest;
  const octaves: { lat: number; lon: number; east: number; north: number; fade: number; scale: number }[] = [];
  let M: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mul = (a: readonly number[], b: readonly number[]): number[] => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!));
  for (let k = 0; k < WEATHER_MAX_OCTAVES; k++) {
    const fade = Math.min(1, Math.max(0, Math.log2(s / footprint) - 2));
    if (fade <= 0) break;
    // The point as the coarser octaves have moved it.
    const la = lat + north / p.radius;
    const lo = lon + east / (p.radius * Math.max(Math.cos(lat), 0.05));
    const g = tableAt(p.stretch, p.stepDeg, la);
    const a = tableAt(p.amplitude, p.stepDeg, la);
    const cl = Math.cos(la);
    const sl = Math.sin(la);
    const pm = [cl * Math.cos(lo), cl * Math.sin(lo), g.value].map((v) => (v * p.radius) / s);
    const qv = [0, 1, 2].map((r) => M[r * 3]! * pm[0]! + M[r * 3 + 1]! * pm[1]! + M[r * 3 + 2]! * pm[2]! + p.offset[r]!) as [number, number, number];
    const n = samplePotential(volume, qv);
    // The gradient per metre in the embedding: M^T grad_q / s.
    const gw = [0, 1, 2].map((c) => (M[c]! * n[1] + M[3 + c]! * n[2] + M[6 + c]! * n[3]) / s);
    const eHat = [-Math.sin(lo), Math.cos(lo), 0];
    const nHat = [-sl * Math.cos(lo), -sl * Math.sin(lo), g.slope];
    const dPsiDe = gw[0]! * eHat[0]! + gw[1]! * eHat[1]!;
    const dPsiDn = gw[0]! * nHat[0]! + gw[1]! * nHat[1]! + gw[2]! * nHat[2]!;
    const amp = (fade * p.share * s * s) / WEATHER_TANGENT_RMS;
    const de = amp * (a.value * dPsiDn + (n[0] * a.slope) / p.radius);
    const dn = -amp * a.value * dPsiDe;
    // THE RELIEF: the octave's height relief x A x s x psi; its slope (dimensionless) east and north.
    slopeE += fade * p.relief * a.value * s * dPsiDe;
    slopeN += fade * p.relief * a.value * s * dPsiDn;
    octaves.push({ lat: la, lon: lo, east: de, north: dn, fade, scale: s });
    east += de;
    north += dn;
    // (The next octave: the lattice turned; its scale halved, which doubles the point's coordinates in cells.)
    M = mul(WEATHER_TURN, M);
    s *= 0.5;
  }
  return { east, north, slopeE, slopeN, octaves };
}
