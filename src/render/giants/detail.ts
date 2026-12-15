/**
 * THE DECK'S DETAIL BELOW ITS MAP (planet-render round 3, item 1; the lead's request planet-render-1: no new real map,
 * detail below the texel is procedural). What the deck shader adds to the map, and the pure pieces it is made of:
 *
 *   - THE MAP IS TRUSTED DOWN TO ITS SOURCE'S RESOLUTION (`detail.resolvedKm` of the deck data): below it the map is
 *     drawn at the mip level of that resolution (its noise and its magnified texels are not shown), and the scales
 *     below are the procedural detail's.
 *   - THE DETAIL IS MADE FROM THE MAP'S OWN LOCAL CONTRAST: the worker measures, once at load, the RMS of the map's
 *     luminance at the resolved scale less its mean over about four times that scale, over a window of about eight,
 *     relative to the local mean (`localContrast`): the detail's amplitude is that times the body's `detail.gain`
 *     (busier where the map is busy, calm where it is calm; a featureless map gets none).
 *   - OCTAVES FROM TWICE THE RESOLVED SCALE DOWN TO THE PIXEL, each half the scale of the one before and
 *     DETAIL_OCTAVE_GAIN times its amplitude (a nearly flat spectrum: photographs of Jupiter have the same few per cent
 *     of fine contrast from whole-disc views to Juno's closest), each faded out as it passes under two pixels (so the
 *     far view is the map exactly: the detail is a zero-mean modulation and is always there, filtered by the pixel's
 *     footprint, never switched on at a distance).
 *   - SHAPED BY THE FLOW: sampled at the deck's point carried by the zonal flow's two phases (flow.ts; blended so as to
 *     keep its variance), each octave's coordinates displaced by the coarser octaves (eddies, filaments), and the
 *     latitude coordinate stretched where the zonal wind shears (`stretchTable`: features drawn out east-west along the
 *     jets, round where the wind is even, round near the poles).
 *   - THE MAP'S OWN COLOURS SWIRLED: the coarsest octaves also displace the map's lookup by up to `detail.warp` of their
 *     scale, so the map's own colour boundaries curl at the scales just under its resolution.
 *   - DETERMINISTIC: the noise is a tileable volume made at init from `detail.seed` (`noiseVolume`).
 * Pure float64, unit-tested.
 */

/** Edge of the noise volume (texels); it tiles. */
export const NOISE_SIZE = 64;
/** Lattice cells of the gradient noise across the volume: a cell is NOISE_SIZE / NOISE_CELLS texels. */
export const NOISE_CELLS = 16;
/** Each octave's amplitude over the one before (half its scale). */
export const DETAIL_OCTAVE_GAIN = 0.85;
/** The most octaves a pixel evaluates (from twice the resolved scale down; 14 halvings reach 1/8000 of it). */
export const DETAIL_MAX_OCTAVES = 14;
/** The local contrast map stores min(1, contrast / LOCAL_CONTRAST_SCALE) in 8 bits. */
export const LOCAL_CONTRAST_SCALE = 0.1;
/** Where the zonal wind shears hardest, features are this many times as long east-west as north-south (1 + this). */
export const DETAIL_SHEAR_STRETCH = 4;

/** A small deterministic generator (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The noise volume: four independent channels of tileable 3D gradient noise (period NOISE_CELLS cells over NOISE_SIZE
 * texels), each scaled to unit RMS and stored as 0.5 + n / 8 (n clamped to +-4) in 8 bits: the shader reads
 * n = (texel - 0.5) x 8. rgba8unorm, x fastest.
 */
export function noiseVolume(seed: number): Uint8Array {
  const N = NOISE_SIZE;
  const C = NOISE_CELLS;
  const per = N / C;
  const out = new Uint8Array(N * N * N * 4);
  const values = new Float64Array(N * N * N);
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  for (let ch = 0; ch < 4; ch++) {
    const rnd = prng(seed * 4 + ch + 1);
    // Unit gradients on the lattice, uniform on the sphere.
    const grad = new Float64Array(C * C * C * 3);
    for (let i = 0; i < C * C * C; i++) {
      const z = 2 * rnd() - 1;
      const phi = 2 * Math.PI * rnd();
      const r = Math.sqrt(1 - z * z);
      grad[i * 3] = r * Math.cos(phi);
      grad[i * 3 + 1] = r * Math.sin(phi);
      grad[i * 3 + 2] = z;
    }
    const g = (ix: number, iy: number, iz: number, fx: number, fy: number, fz: number): number => {
      const i = ((((iz % C) + C) % C) * C + (((iy % C) + C) % C)) * C + (((ix % C) + C) % C);
      return grad[i * 3]! * fx + grad[i * 3 + 1]! * fy + grad[i * 3 + 2]! * fz;
    };
    let s2 = 0;
    for (let z = 0; z < N; z++) {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          // Texel centres in cell units.
          const px = (x + 0.5) / per;
          const py = (y + 0.5) / per;
          const pz = (z + 0.5) / per;
          const ix = Math.floor(px);
          const iy = Math.floor(py);
          const iz = Math.floor(pz);
          const fx = px - ix;
          const fy = py - iy;
          const fz = pz - iz;
          const u = fade(fx);
          const v = fade(fy);
          const w = fade(fz);
          const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
          const n = lerp(
            lerp(lerp(g(ix, iy, iz, fx, fy, fz), g(ix + 1, iy, iz, fx - 1, fy, fz), u), lerp(g(ix, iy + 1, iz, fx, fy - 1, fz), g(ix + 1, iy + 1, iz, fx - 1, fy - 1, fz), u), v),
            lerp(lerp(g(ix, iy, iz + 1, fx, fy, fz - 1), g(ix + 1, iy, iz + 1, fx - 1, fy, fz - 1), u), lerp(g(ix, iy + 1, iz + 1, fx, fy - 1, fz - 1), g(ix + 1, iy + 1, iz + 1, fx - 1, fy - 1, fz - 1), u), v),
            w,
          );
          values[(z * N + y) * N + x] = n;
          s2 += n * n;
        }
      }
    }
    const rms = Math.sqrt(s2 / values.length);
    for (let i = 0; i < values.length; i++) {
      const n = Math.max(-4, Math.min(4, values[i]! / rms));
      out[i * 4 + ch] = Math.round((0.5 + n / 8) * 255);
    }
  }
  return out;
}

/**
 * The stretched latitude coordinate of the detail's noise, at the rows of the flow's table (planetocentric -90 .. 90
 * every `stepDeg`): G(lat) = integral of s(lat) cos(lat) dlat from the equator, s = 1 + DETAIL_SHEAR_STRETCH x
 * |du / dlat| / max |du / dlat| (the zonal wind's shear, u = omega cos(lat) up to the radius, `rates` the flow's
 * angular rates; smoothed over +-`smoothDeg`). With the noise sampled at (cos lat cos lon, cos lat sin lon, G(lat)) a
 * feature is s times shorter north-south than east-west; at the poles the stretched axis is the vertical and features
 * are round. G is monotonic.
 */
export function stretchTable(rates: Float64Array, stepDeg: number, smoothDeg = 4): Float64Array {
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
  const s = Array.from(smooth, (v) => 1 + (max > 0 ? (DETAIL_SHEAR_STRETCH * v) / max : 0));
  const G = new Float64Array(n);
  const mid = (n - 1) / 2;
  // Trapezoids of s(lat) cos(lat) outward from the equator's row.
  const f = (i: number): number => s[i]! * Math.cos((-90 + i * stepDeg) * d);
  for (let i = mid + 1; i < n; i++) G[i] = G[i - 1]! + 0.5 * (f(i - 1) + f(i)) * stepDeg * d;
  for (let i = mid - 1; i >= 0; i--) G[i] = G[i + 1]! - 0.5 * (f(i + 1) + f(i)) * stepDeg * d;
  return G;
}

/**
 * THE DETAIL'S TINT: how each channel follows the luminance between the map's own belts and zones. `rows`: the map's
 * zonal means (linear RGB, row 0 north, planetocentric), `balance`: what the deck multiplies each channel by (the
 * brightest and darkest rows are chosen by the balanced luminance). Within 0.6 of the radius of the equator (asin 0.6),
 * rows smoothed over 2 % of the radius: the darkest over the brightest row per channel r_c and in luminance r_Y;
 * exponent e_c = ln r_c / ln r_Y (clamped to 0.2 .. 3), so that a detail D scales the albedo by exp(e_c D): a darker
 * stroke takes the belts' colour, a brighter one the zones'. A map with no bands (r_Y over 0.95) gets (1, 1, 1).
 */
export function detailTint(rows: ArrayLike<number>, h: number, balance: readonly [number, number, number]): [number, number, number] {
  const scan = Math.asin(0.6);
  const half = Math.max(0, Math.round(0.01 / (Math.PI / h)));
  const luma = [0.2126, 0.7152, 0.0722];
  let hi: number[] | null = null;
  let lo: number[] | null = null;
  let hiL = -Infinity;
  let loL = Infinity;
  for (let j = 0; j < h; j++) {
    if (Math.abs((0.5 - (j + 0.5) / h) * Math.PI) > scan) continue;
    const v = [0, 0, 0];
    let n = 0;
    for (let q = Math.max(0, j - half); q <= Math.min(h - 1, j + half); q++) {
      for (let c = 0; c < 3; c++) v[c]! += rows[q * 3 + c]! * balance[c]!;
      n++;
    }
    const l = (luma[0]! * v[0]! + luma[1]! * v[1]! + luma[2]! * v[2]!) / n;
    if (l > hiL) {
      hiL = l;
      hi = v;
    }
    if (l < loL) {
      loL = l;
      lo = v;
    }
  }
  if (!hi || !lo || !(hiL > 0) || loL / hiL > 0.95) return [1, 1, 1];
  const rY = Math.log(loL / hiL);
  return [0, 1, 2].map((c) => Math.min(3, Math.max(0.2, Math.log(Math.max(lo![c]! / hi![c]!, 1e-3)) / rY))) as [number, number, number];
}

/** A centred box mean of radius r along the rows (wrapping: longitude) and down the columns (edge repeated). */
function boxWrap(a: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return a;
  const k = 2 * r + 1;
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let j = -r; j <= r; j++) s += a[row + (((j % w) + w) % w)]!;
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / k;
      s += a[row + ((x + r + 1) % w)]! - a[row + (((x - r) % w) + w) % w]!;
    }
  }
  const out = new Float32Array(w * h);
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += tmp[Math.min(h - 1, Math.max(0, j)) * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / k;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x]! - tmp[Math.max(0, y - r) * w + x]!;
    }
  }
  return out;
}

/**
 * The map's LOCAL CONTRAST at its resolved scale, at half the map's resolution, 8 bits (min(1, c /
 * LOCAL_CONTRAST_SCALE)): `luma` the map's linear luminance (w x h, equirectangular), `texelKm` its equatorial texel,
 * `resolvedKm` the source's resolution. Ls = the map over the resolved scale (box of radius round(resolved / texel /
 * 2), twice), Lc = Ls over about four times that (radius round(2 resolved / texel), twice), c = sqrt(the mean over a
 * window of about eight resolved scales of ((Ls - Lc) / Lc)^2): the map's own contrast in the two octaves above its
 * resolution. (Jupiter's Cassini map: median 0.027, 90th percentile 0.051; Saturn's 0.0026; Uranus' 0.0057;
 * Neptune's 0.0080, its stains to 0.03.)
 */
export function localContrast(luma: Float32Array, w: number, h: number, texelKm: number, resolvedKm: number): { data: Uint8Array; width: number; height: number } {
  const r = Math.max(0, Math.round(resolvedKm / texelKm / 2));
  const r2 = Math.max(1, Math.round((2 * resolvedKm) / texelKm));
  const rw = Math.max(2, Math.round((4 * resolvedKm) / texelKm));
  const ls = boxWrap(boxWrap(luma, w, h, r), w, h, r);
  const lc = boxWrap(boxWrap(ls, w, h, r2), w, h, r2);
  const d2 = new Float32Array(w * h);
  for (let i = 0; i < d2.length; i++) d2[i] = ((ls[i]! - lc[i]!) / Math.max(lc[i]!, 1e-4)) ** 2;
  const m = boxWrap(boxWrap(d2, w, h, rw), w, h, rw);
  const W = Math.max(1, w >> 1);
  const H = Math.max(1, h >> 1);
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * 2 * w + x * 2;
      const v = 0.25 * (m[i]! + m[i + 1]! + m[i + w]! + m[i + w + 1]!);
      data[y * W + x] = Math.round(Math.min(1, Math.sqrt(v) / LOCAL_CONTRAST_SCALE) * 255);
    }
  }
  return { data, width: W, height: H };
}
