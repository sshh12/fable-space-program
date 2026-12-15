/**
 * Pieces of the deck's weather below its map (planet-render round 3 made them for the detail's first form; round 4,
 * the lead's request planet-render-2 ruling 2, replaced that form - a pattern added to the map - by the weather of
 * weather.ts, which moves the map's lookup and adds no colour): a small deterministic generator, and the stretched
 * latitude that draws features out east-west where the zonal wind shears. Pure float64, unit-tested.
 */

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
 * The stretched latitude coordinate of the weather's noise, at rows by latitude (planetocentric -90 .. 90 every
 * `stepDeg`): G(lat) = integral of s(lat) cos(lat) dlat from the equator, s the cells' aspect at the row (weather.ts
 * weatherTables: 1 + the wind's shear x the noise's lifetime). With the noise sampled at (cos lat cos lon, cos lat sin
 * lon, G(lat)) a feature is s times shorter north-south than east-west; at the poles the stretched axis is the vertical
 * and features are round. G is monotonic.
 */
export function stretchTable(aspect: Float64Array, stepDeg: number): Float64Array {
  const n = aspect.length;
  const d = Math.PI / 180;
  const s = aspect;
  const G = new Float64Array(n);
  const mid = (n - 1) / 2;
  // Trapezoids of s(lat) cos(lat) outward from the equator's row.
  const f = (i: number): number => s[i]! * Math.cos((-90 + i * stepDeg) * d);
  for (let i = mid + 1; i < n; i++) G[i] = G[i - 1]! + 0.5 * (f(i - 1) + f(i)) * stepDeg * d;
  for (let i = mid - 1; i >= 0; i--) G[i] = G[i + 1]! - 0.5 * (f(i + 1) + f(i)) * stepDeg * d;
  return G;
}
