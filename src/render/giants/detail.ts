/**
 * Pieces of the deck's weather below its map (planet-render round 3 made them for the detail's first form; round 4,
 * the lead's request planet-render-2 ruling 2, replaced that form - a pattern added to the map - by the weather of
 * weather.ts, which moves the map's lookup and adds no colour): a small deterministic generator, and the stretched
 * latitude that draws features out east-west where the zonal wind shears. Pure float64, unit-tested.
 */

/** Where the zonal wind shears hardest, features are this many times as long east-west as north-south (1 + this). */
export const DETAIL_SHEAR_STRETCH = 2;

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
 * The stretched latitude coordinate of the weather's noise, at the rows of the flow's table (planetocentric -90 .. 90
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
