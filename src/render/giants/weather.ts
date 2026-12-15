/**
 * THE DECK CLOSE UP IS WEATHER, NOT GRAIN (planet-render round 4; the lead's request planet-render-2, ruling 2), AND THE
 * WEATHER BEGINS WHERE THE MAP ENDS (round 5; request planet-render-3, ruling A). What the deck shader does below the
 * map's resolution, and the pure pieces it is made of:
 *
 *   1. THE DETAIL MOVES THE LOOKUP AND ADDS NO COLOUR OF ITS OWN: a pixel shows the deck's albedo map at a DISPLACED
 *      latitude and longitude.
 *   2. WHAT THE MAP RESOLVES, THE WEATHER DOES NOT REARRANGE (ruling A). The coarsest octave's wavelength is at most four
 *      of the map's texels (the displacement's power peaks at WEATHER_WAVELENGTH_CELLS cells of an octave: the feature
 *      refuses a `largestKm` whose wavelength is over four texels), and THE DISPLACEMENT NEVER FOLDS: at every octave
 *      the largest singular value of the displacement's gradient (metres per metre on the deck) stays under one half, so
 *      two points of the map never trade places (the unit case holds it over the volume and each giant's tables; scales
 *      are what a folded lookup looks like - round 4's share of 0.9 had a gradient of 9 at the noise's peaks). From any
 *      distance where the map's texel is under a pixel the disc is the map (every octave is then under four pixels and
 *      faded out). The only motions of resolved features are the zonal flow's (flow.ts) and the named vortices' turn.
 *   3. THE DISPLACEMENT IS A FLOW: each octave the CURL of a noise potential, D = (dPsi/dn, -dPsi/de) on the sphere (east,
 *      north in metres), no divergence. Psi_k = a_k (A / S)(lat) psi(q_k), psi one small tiling noise volume
 *      (WEATHER_SIZE^3, psi and its gradient: one fetch an octave), q_k the deck's point in cells of the octave's scale
 *      s_k with the latitude stretched by S (detail.ts stretchTable), each octave read where WEATHER_STIR times the
 *      coarser ones' displacement carried the point; the MAP is moved by the coarsest octave alone. THE FETCH IS SMOOTH (ruling C): the fraction of the lattice coordinate is warped by the quintic
 *      6t^5 - 15t^4 + 10t^3 before the filtered fetch, so the interpolation has no kink at a lattice plane (no
 *      straight-sided contour at any distance).
 *   4. IT IS DRAWN OUT ALONG THE JETS: an octave's cells are S times longer east-west than north-south, S = 1 + |du/dy| x
 *      turnoverHours - the length to which the local shear draws a feature out over the time the octave's noise lives
 *      (`weatherTables`; 1 where the wind's table is flat; about 2.3 on Jupiter's strongest flank). The amplitude is
 *      divided by S, so that the north-south displacement (which would fold an east-west edge) falls as the cell
 *      lengthens while the east-west one keeps the strength A.
 *   5. IT IS STRONGEST WHERE THE PLANET SHEARS AND LEAST AT THE JETS: A = calm + (1 - calm) (|du/dy| / max)^SHEAR_POWER
 *      from the wind table smoothed over WIND_SMOOTH_DEG (its extrema are its jets: |du/dy| is nil there), on rows every
 *      WEATHER_LAT_STEP_DEG (Jupiter's jets lie two to five degrees apart). The edges of belts are jets: the weather is
 *      least on them.
 *   6. VORTICES ARE THINGS: the NAMED ones of the data turn what the map shows inside them about their own centre, by an
 *      angle that returns - each flow phase turns the interior by turn x (shift / period) (flow.ts: the two phases are
 *      blended with weights nil where one restarts), so the Great Red Spot stays the map's oval and its interior turns.
 *   7. IT MOVES AS WEATHER: each octave's noise is moved through whole periods of the volume (finer faster).
 *   8. THE RELIEF: the same octaves carry a height relief x (A / S) x s_k x psi; its slope tilts the deck's normal
 *      (its north-south slope keeps the strength A, as the east-west displacement does). ITS COLOUR (ruling D): the
 *      octaves' psi x A, summed, moves the albedo along the map's own local light-dark axis (RELIEF_COLOUR).
 * Pure float64, unit-tested (tests/unit/giants/weather.test.ts): the shader's twin is `weatherDisplacement`.
 */
import type { DeckRenderDef } from '@/core/contracts/defs';
import type { ZonalWindTable } from './data';
import { stretchTable, prng } from './detail';
import { planetographicDeg, windAt } from './flow';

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
/**
 * The wavelength (cells of an octave) at which the displacement's power peaks: 1.6 measured on the volume's curl with the
 * quintic fetch (power spectrum along lines; its power-weighted mean wavelength 1.55). Ruling A's "wavelength" of an
 * octave is this times its scale.
 */
export const WEATHER_WAVELENGTH_CELLS = 1.6;
/** Rows of the weather's tables: planetocentric latitudes -90 .. 90 deg every WEATHER_LAT_STEP_DEG. */
export const WEATHER_LAT_STEP_DEG = 0.25;
export const WEATHER_LAT_ROWS = 180 / WEATHER_LAT_STEP_DEG + 1;
/** The wind table is smoothed over this (deg, a Gaussian's sigma) before its shear is taken: the tables are read to about a degree. */
export const WIND_SMOOTH_DEG = 1;
/**
 * The strength's power on the shear x (over the planet's largest): A = calm + (1 - calm) x^SHEAR_POWER. 0.5 lifts the
 * weak flanks between two jets (Jupiter's weakest, about 48 N, has 0.075 of the planet's largest shear: 0.35 + 0.65 x
 * 0.27 = 0.53 against 0.35) and keeps the strength smooth by latitude: a steeper rise from the jets makes the gradient
 * of the displacement's strength term spike (measured: 38 to 141 per unit share where 17 to 24).
 */
export const SHEAR_POWER = 0.5;

/**
 * THE RELIEF's COLOUR (ruling D of planet-render-3): the albedo moves along the map's local light-dark axis (photometry.ts
 * axisOfBlocks: one local standard deviation of the luminance) by relief x RELIEF_COLOUR x the colour's height, at most
 * one axis either way. The colour's height is the sum of the octaves' psi x A, each faded as its octave: every scale
 * carries the same share (the relief's height in units of each octave's own), so the fine contrast it makes is the
 * same from 3,000 km to 300 km and nothing appears at a distance. 20 with Jupiter's relief 0.04: a shift of 0.8 local
 * standard deviations per unit of height (the height's RMS about 1.5 with six octaves drawn); 5 left the deck with the
 * sun overhead at 0.6 % of fine contrast where 1.5 is asked (the tree's pages, 15:5xZ).
 */
export const RELIEF_COLOUR = 20;
/**
 * The relief (its slope and its colour's height) takes an octave in as it passes from sixteen pixels to eight - an octave
 * later than the displacement (eight to four): octaves of four to eight pixels drew the relief as a grain at 7,150 and
 * 3,000 km (the tree's pages, 15:5xZ), where the folds of the coarser ones are the fluid.
 */
export const reliefFade = (scale: number, footprint: number): number => Math.min(1, Math.max(0, Math.log2(scale / footprint) - 3));

/**
 * THE STIR OF THE RELIEF (round 5): each octave is read where WEATHER_STIR times the coarser octaves' displacement has
 * carried the point - round 4's strength (30 x 0.015 = 0.45 of a scale) - so the relief's height, its shading and its
 * colour, is folded into filaments and eddies (a fluid: out/scratch/planet-render/r5/probe-relief.ts drew the same
 * octaves carried once and thirty times: plain noise against marbling). The MAP's lookup is moved by the coarsest
 * octave's displacement alone, read where nothing has carried it: that one never folds (the unit case), and the finer
 * octaves - a percent and a half of scales under the map's texel - would move it by nothing to see. So no point of the
 * map trades places; the folds are the relief's own pattern.
 */
export const WEATHER_STIR = 30;

/** The fixed rotation between octaves (orthonormal; the shader's WEATHER_TURN), so that no octave's lattice lines up with another's. */
export const WEATHER_TURN: readonly number[] = [0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64];

/** The quintic 6t^5 - 15t^4 + 10t^3: the fetch's warp of a lattice fraction (C2 at the lattice planes). */
export const quintic = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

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
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const noise = (px: number, py: number, pz: number): number => {
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fy = py - iy;
    const fz = pz - iz;
    const u = quintic(fx);
    const v = quintic(fy);
    const w = quintic(fz);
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

/** The meridian's arc per radian of planetocentric latitude (m) on the spheroid a, c. */
function meridianArc(phi: number, a: number, c: number): number {
  const cc = Math.cos(phi);
  const ss = Math.sin(phi);
  const q = c * c * cc * cc + a * a * ss * ss;
  const r = (a * c) / Math.sqrt(q);
  const dr = (-(a * c) * (a * a - c * c) * ss * cc) / q ** 1.5;
  return Math.hypot(r, dr);
}

/**
 * The zonal wind's shear |du/dy| (1/s) at the weather's rows (planetocentric -90 .. 90 every WEATHER_LAT_STEP_DEG): the
 * table read in its own latitude (planetographic or planetocentric: flow.ts), smoothed by a Gaussian of WIND_SMOOTH_DEG,
 * differentiated along the meridian of the spheroid a, c, each row the least within half a row of it. Nil at the wind's
 * extrema - its jets - and on the row nearest each.
 */
export function windShear(table: ZonalWindTable, a: number, c: number): Float64Array {
  // On a grid ten times finer than the rows; each row then holds the least shear within half a row of it, so that the
  // row nearest a jet (which falls between rows) holds the jet's nil.
  const sub = 10;
  const n = (WEATHER_LAT_ROWS - 1) * sub + 1;
  const step = WEATHER_LAT_STEP_DEG / sub;
  const d = Math.PI / 180;
  const u = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const latC = -90 + i * step;
    u[i] = windAt(table, table.latitude === 'planetographic' ? planetographicDeg(latC, a, c) : latC);
  }
  const k = Math.ceil((3 * WIND_SMOOTH_DEG) / step);
  const kernel = Array.from({ length: 2 * k + 1 }, (_, j) => Math.exp(-0.5 * (((j - k) * step) / WIND_SMOOTH_DEG) ** 2));
  const smooth = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    let w = 0;
    for (let j = -k; j <= k; j++) {
      const x = i + j;
      if (x < 0 || x >= n) continue;
      s += kernel[j + k]! * u[x]!;
      w += kernel[j + k]!;
    }
    smooth[i] = s / w;
  }
  const fine = new Float64Array(n);
  for (let i = 1; i + 1 < n; i++) fine[i] = Math.abs(smooth[i + 1]! - smooth[i - 1]!) / (2 * step * d * meridianArc((-90 + i * step) * d, a, c));
  const shear = new Float64Array(WEATHER_LAT_ROWS);
  for (let r = 1; r + 1 < WEATHER_LAT_ROWS; r++) {
    let least = Infinity;
    for (let j = r * sub - sub / 2; j <= r * sub + sub / 2; j++) least = Math.min(least, fine[j]!);
    shear[r] = least;
  }
  return shear;
}

export interface WeatherTables {
  /** The strength A by row (calm .. 1). */
  strength: Float64Array;
  /** The cells' aspect S by row (>= 1): east-west over north-south. */
  aspect: Float64Array;
  /** The stretched latitude G by row (detail.ts stretchTable), the shader's `stretch`. */
  stretch: Float64Array;
  /** A / S by row: the amplitude inside the potential, the shader's `shear`. */
  amplitude: Float64Array;
}

/**
 * THE WEATHER's TABLES at its rows from the wind's shear (`windShear`, 1/s): A = calm + (1 - calm) (shear /
 * max)^SHEAR_POWER, S = 1 + shear x turnover (s), G = the latitude stretched by S, and A / S (the potential's factor).
 */
export function weatherTables(shear: Float64Array, calm: number, turnoverS: number): WeatherTables {
  let max = 0;
  for (const v of shear) max = Math.max(max, v);
  const strength = Float64Array.from(shear, (v) => calm + (1 - calm) * (max > 0 ? (v / max) ** SHEAR_POWER : 0));
  const aspect = Float64Array.from(shear, (v) => 1 + v * turnoverS);
  return { strength, aspect, stretch: stretchTable(aspect, WEATHER_LAT_STEP_DEG), amplitude: Float64Array.from(strength, (v, i) => v / aspect[i]!) };
}

/**
 * A table by latitude (rows -90 .. 90 every `stepDeg`) at lat (rad): the value, a Catmull-Rom spline through the rows (C1:
 * its slope has no step at a row, so the displacement built on it has no tear along a parallel), and its slope (per rad).
 */
export function tableAt(table: Float64Array, stepDeg: number, latRad: number): { value: number; slope: number } {
  const n = table.length;
  const x = Math.min(Math.max((latRad * 180) / Math.PI + 90, 0) / stepDeg, n - 1);
  const i = Math.min(Math.floor(x), n - 2);
  const f = x - i;
  const p0 = table[Math.max(i - 1, 0)]!;
  const p1 = table[i]!;
  const p2 = table[i + 1]!;
  const p3 = table[Math.min(i + 2, n - 1)]!;
  const c1 = p2 - p0;
  const c2 = 2 * p0 - 5 * p1 + 4 * p2 - p3;
  const c3 = 3 * (p1 - p2) + p3 - p0;
  return { value: p1 + 0.5 * f * (c1 + f * (c2 + f * c3)), slope: (0.5 * c1 + f * (c2 + 1.5 * f * c3)) / ((stepDeg * Math.PI) / 180) };
}

/**
 * Sample of the potential volume (repeating) as the shader reads it: the lattice fraction warped by the quintic, then the
 * GPU's trilinear filtering of [psi, dx, dy, dz].
 */
export function samplePotential(volume: Uint8Array, q: readonly [number, number, number]): [number, number, number, number] {
  const N = WEATHER_SIZE;
  // q in cells; texel centres at (i + 0.5) / (N / C) cells.
  const per = N / WEATHER_CELLS;
  const t = q.map((v) => v * per - 0.5);
  const i0 = t.map(Math.floor);
  const f = t.map((v, k) => quintic(v - i0[k]!));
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

/** One vortex as the shader takes it: centre (rad, the map's coordinates), semi-axes (m, east and north), its turn. */
export interface Vortex {
  lat: number;
  lon: number;
  a: number;
  b: number;
  /** The interior's turn over one flow period (rad; positive anticlockwise seen from outside, north up). */
  turn: number;
  /** The core's lookup latitude (rad) and how much of the core is drawn from it (0: the map's own, a named vortex). */
  coreLat: number;
  coreWeight: number;
}

type VortexData = DeckRenderDef['detail']['vortices'];

/**
 * THE VORTICES OF A DECK: the named ones of the data where the map holds them, then per band of the data `count`
 * procedural ones, seeded (`seed`): longitude uniform, latitude within +-1 degree of the band's, the semi-axis east-west
 * uniform in the band's range and north-south by its aspect; a procedural vortex that would overlap an earlier one
 * (closer than the sum of their east-west semi-axes) is not placed. `coreLatOf(latRad, core)` gives the latitude whose
 * colour a seeded core is drawn from (the band's lightest or reddest zonal row of the deck). At most MAX_VORTICES. (Round
 * 5, ruling A: a seeded vortex of the size the map resolves would rearrange what it resolves - the giants' data hold no
 * bands now.)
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

/** The share of a vortex's turn at r (its semi-axes): the whole inside 0.7, nil at its edge (smoothstep down from 0.7 to 1). */
export const vortexProfile = (r: number): number => {
  const x = Math.min(Math.max((r - 0.7) / 0.3, 0), 1);
  return 1 - x * x * (3 - 2 * x);
};

/**
 * THE SHADER's TWIN (deckVortices): the lookup (lat, lon; rad) of one flow phase after the vortices. `phase` is the
 * phase's place in its period less a half (shift / period, -0.5 .. 0.5): inside a vortex's ellipse the offset from its
 * centre, in units of the semi-axes, turned by -turn x phase x vortexProfile(r) (the colour at a point came from where
 * the vortex had not yet turned it: rigid on each ellipse, no area changes, the oval itself unmoved); the angle returns
 * with the phase. In a seeded core (r under 0.45) the latitude drawn toward the core's by coreWeight x
 * (1 - smoothstep(0.15, 0.45, r)).
 */
export function vortexLookup(vortices: readonly Vortex[], radius: number, lat: number, lon: number, phase: number): { lat: number; lon: number } {
  let la = lat;
  let lo = lon;
  for (const v of vortices) {
    const dl = ((((lo - v.lon) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const u = (dl * radius * Math.cos(v.lat)) / v.a;
    const w = ((la - v.lat) * radius) / v.b;
    const r2 = u * u + w * w;
    if (r2 >= 1) continue;
    const r = Math.sqrt(r2);
    const t = -v.turn * phase * vortexProfile(r);
    const c = Math.cos(t);
    const s = Math.sin(t);
    const u2 = c * u - s * w;
    const w2 = s * u + c * w;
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
 * turbulence goes round it.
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
  /** The coarsest octave's scale (m) and each octave's displacement as a share of its scale where A / S = 1. */
  largest: number;
  share: number;
  /** The relief: an octave's height is relief x (A / S) x its scale x psi (its slope tilts the deck's normal). */
  relief: number;
  /** The noise's offset of this body and phase cycle (cells). */
  offset: [number, number, number];
  /** The stretched latitude G and the potential's factor A / S (`weatherTables`) at the weather's rows. */
  stretch: Float64Array;
  amplitude: Float64Array;
}

/** The octaves' lattice turn of octave k (WEATHER_TURN^k, row-major). */
export function octaveTurn(k: number): number[] {
  const mul = (a: readonly number[], b: readonly number[]): number[] => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!));
  let M: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let i = 0; i < k; i++) M = mul(WEATHER_TURN, M);
  return M;
}

/**
 * One octave's field at the deck's point (la, lo; rad) where it is read: its displacement (east, north; m) and its
 * height's slope (east, north), with `fade` (0..1). M = octaveTurn(k), s = its scale (m). The tables are read once, at
 * the pixel's own latitude `lat0` (the octaves' points lie within a few km of it: the shader reads them once a pixel),
 * the stretched latitude carried from there along its slope.
 */
export function octaveField(volume: Uint8Array, p: WeatherParams, M: readonly number[], s: number, la: number, lo: number, fade: number, lat0 = la, rfade = fade): { east: number; north: number; slopeE: number; slopeN: number; height: number } {
  const g = tableAt(p.stretch, WEATHER_LAT_STEP_DEG, lat0);
  const a = tableAt(p.amplitude, WEATHER_LAT_STEP_DEG, lat0);
  const cl = Math.cos(la);
  const sl = Math.sin(la);
  const pm = [cl * Math.cos(lo), cl * Math.sin(lo), g.value + g.slope * (la - lat0)].map((v) => (v * p.radius) / s);
  const qv = [0, 1, 2].map((r) => M[r * 3]! * pm[0]! + M[r * 3 + 1]! * pm[1]! + M[r * 3 + 2]! * pm[2]! + p.offset[r]!) as [number, number, number];
  const n = samplePotential(volume, qv);
  // The gradient per metre in the embedding: M^T grad_q / s.
  const gw = [0, 1, 2].map((c) => (M[c]! * n[1] + M[3 + c]! * n[2] + M[6 + c]! * n[3]) / s);
  const eHat = [-Math.sin(lo), Math.cos(lo), 0];
  const nHat = [-sl * Math.cos(lo), -sl * Math.sin(lo), g.slope];
  const dPsiDe = gw[0]! * eHat[0]! + gw[1]! * eHat[1]!;
  const dPsiDn = gw[0]! * nHat[0]! + gw[1]! * nHat[1]! + gw[2]! * nHat[2]!;
  const amp = (fade * p.share * s * s) / WEATHER_TANGENT_RMS;
  return {
    east: amp * (a.value * dPsiDn + (n[0] * a.slope) / p.radius),
    north: -amp * a.value * dPsiDe,
    // THE RELIEF: the octave's height relief x (A / S) x s x psi; its slope east and north (faded by `rfade`, reliefFade).
    slopeE: rfade * p.relief * a.value * s * dPsiDe,
    slopeN: rfade * p.relief * a.value * s * dPsiDn,
    // ...and the colour's height: psi x A (A = (A / S) x S, S = G' / cos lat), faded as the relief.
    height: rfade * a.value * Math.max(g.slope / Math.max(Math.cos(lat0), 1e-3), 1) * n[0],
  };
}

/**
 * THE SHADER's TWIN (deckWeather): at the deck's point (lat, lon; rad) for a pixel footprint (m), the octaves cascaded -
 * each read where WEATHER_STIR times the coarser ones' displacement carried the point - each faded out as it passes from
 * eight pixels to four: the map's displacement (east, north; m: the coarsest octave's, read at the point itself), the
 * relief's slope and the colour's height (every octave's); with `octaves` the field of each octave where it was read.
 */
export function weatherDisplacement(volume: Uint8Array, p: WeatherParams, lat: number, lon: number, footprint: number): { east: number; north: number; slopeE: number; slopeN: number; height: number; octaves: { lat: number; lon: number; east: number; north: number; fade: number; scale: number }[] } {
  let east = 0;
  let north = 0;
  let slopeE = 0;
  let slopeN = 0;
  let height = 0;
  let s = p.largest;
  const octaves: { lat: number; lon: number; east: number; north: number; fade: number; scale: number }[] = [];
  let carriedE = 0;
  let carriedN = 0;
  for (let k = 0; k < WEATHER_MAX_OCTAVES; k++) {
    const fade = Math.min(1, Math.max(0, Math.log2(s / footprint) - 2));
    if (fade <= 0) break;
    // The point as the coarser octaves' flow, stirred, has carried it.
    const la = lat + carriedN / p.radius;
    const lo = lon + carriedE / (p.radius * Math.max(Math.cos(lat), 0.05));
    const f = octaveField(volume, p, octaveTurn(k), s, la, lo, fade, lat, reliefFade(s, footprint));
    octaves.push({ lat: la, lon: lo, east: f.east, north: f.north, fade, scale: s });
    if (k === 0) {
      east = f.east;
      north = f.north;
    }
    carriedE += WEATHER_STIR * f.east;
    carriedN += WEATHER_STIR * f.north;
    slopeE += f.slopeE;
    slopeN += f.slopeN;
    height += f.height;
    s *= 0.5;
  }
  return { east, north, slopeE, slopeN, height, octaves };
}
