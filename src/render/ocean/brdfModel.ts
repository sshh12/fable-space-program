/**
 * The energy terms of brdf_water on the CPU (float64): what the WGSL of shaders/waterBrdf.ts computes for the share
 * of light a water surface mirrors, the share it lets in and out again, what the water column and the bed send
 * back, and the sky the surface mirrors under cloud. The reference of tests/unit/ocean/brdf.test.ts, which also
 * holds the chunk to these formulas (it looks the expressions up in the chunk's source).
 */
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export const WATER_IOR = 1.34;

/** Fresnel reflectance of the water surface at incidence cosine mu (Schlick, F0 0.02): waterFresnel. */
export const waterFresnel = (mu: number): number => 0.02 + 0.98 * (1 - clamp01(mu)) ** 5;

/** Cosine of the refracted (in-water) zenith angle for an above-water cosine mu: waterRefractedCos. */
export const waterRefractedCos = (mu: number): number => Math.sqrt(Math.max(1 - (1 - mu * mu) / (WATER_IOR * WATER_IOR), 0));

/**
 * Mean Fresnel reflectance of the facets a viewer sees (waterMirror().w) on a sea whose unresolved slopes have the
 * root mean square `sigma` (BOTH components together: sqrt of the slope variance; one component has sigma / sqrt 2)
 * for a view at cosine `noV` to the shading normal. A fit to the integral over a Gaussian sea with every facet
 * weighted by the area it shows the viewer (facetIntegral, the test's reference): at grazing angles the incidence
 * cosine of the facets seen does not fall below about 1.2 times one component's sigma; above the horizon the
 * convexity of Fresnel's curve adds 10 (1 - mu)^3 sigma^2 (its second derivative), which the first term already
 * holds at grazing angles.
 */
export function waterMirrorReflectance(noV: number, sigma: number): number {
  const s = Math.max(sigma / Math.SQRT2, 1e-4);
  const c = Math.max(noV, 1e-4);
  const om = 1 - clamp01(Math.hypot(c, 1.2 * s));
  return Math.min(1, 0.02 + 0.98 * (om ** 5 + 10 * om ** 3 * s * s * ((c * c) / (c * c + 9 * s * s))));
}

/**
 * How far (rad) the mean ray the visible facets mirror lies above a flat sea's mirror ray (waterMirror's lift;
 * each facet weighted by the area it shows and by what it reflects): 2 sigma of one component at the horizon,
 * nothing at about 1.7 sigma above the plane, and below the flat sea's ray further up (the facets tilted away from
 * the viewer reflect most).
 */
export function waterMirrorLift(noV: number, sigma: number): number {
  const s = Math.max(sigma / Math.SQRT2, 1e-4);
  const x = Math.max(noV, 1e-4) / s;
  return (s * 2 * (1 - x / 1.7)) / (1 + 0.25 * x * x);
}

/**
 * The integral the two fits stand for: a sea of Gaussian slopes (`sigma` = root mean square of both components
 * together) seen at `grazing` rad above its mean plane; every facet that faces the viewer weighted by its
 * projected area. Returns the mean Fresnel reflectance and the reflectance-weighted mean elevation of the mirrored
 * rays above the flat sea's (rad). No masking of one wave by another (it takes the lowest facets of a sea seen
 * under a degree or two, and lowers the reflectance there by a few hundredths).
 */
export function facetIntegral(grazing: number, sigma: number, steps = 240): { reflectance: number; lift: number } {
  const s = sigma / Math.SQRT2;
  const v = [Math.cos(grazing), 0, Math.sin(grazing)];
  let w = 0;
  let wf = 0;
  let wfe = 0;
  const reach = 5;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const sx = (-reach + (2 * reach * (i + 0.5)) / steps) * s;
      const sy = (-reach + (2 * reach * (j + 0.5)) / steps) * s;
      const nl = Math.hypot(sx, sy, 1);
      const c = (sx * v[0]! + v[2]!) / nl;
      if (c <= 0) continue;
      const p = Math.exp(-(sx * sx + sy * sy) / (2 * s * s)) * c * nl;
      const f = waterFresnel(c);
      w += p;
      wf += p * f;
      wfe += p * f * Math.asin(Math.max(-1, Math.min(1, (2 * c) / nl - v[2]!)));
    }
  }
  return { reflectance: wf / w, lift: wfe / wf - grazing };
}

/**
 * Depths (m) between which the imagery colour of the fragment under the water stops counting (waterOptics().shelf):
 * over a shelf it is the colour of the water and of its bed, over deep water it says nothing about either.
 */
export const WATER_IMAGERY_DEPTH: readonly [number, number] = [60, 150];

/** How far the imagery colour counts for water of this depth (waterOptics().shelf): 1 over a shelf .. 0 over deep water. */
export function waterImageryShare(depth: number): number {
  const t = clamp01((depth - WATER_IMAGERY_DEPTH[0]) / (WATER_IMAGERY_DEPTH[1] - WATER_IMAGERY_DEPTH[0]));
  return 1 - t * t * (3 - 2 * t);
}

/** Share of a light along cosine noL that the body term works with for a view along noV (waterBodyDirect's t). */
export const waterBodyTransmission = (noL: number, noV: number): number => ((1 - waterFresnel(noL)) * (1 - waterFresnel(noV))) / 0.9604;

/** The same for the diffuse light of the sky (waterBodyAmbient's t). */
export const waterBodyTransmissionAmbient = (noV: number): number => ((1 - 0.066) * (1 - waterFresnel(noV))) / 0.9604;

/**
 * Above-surface remote-sensing reflectance (1/sr) of one channel (waterRrsOf().total): u = bb / (a + bb), kappa =
 * a + bb (1/m), depth (m), the bed's albedo, the in-water cosines of the light and the view; deepScale = the
 * imagery tint on the deep term (0.25 to 4) where the imagery counts in full. Tint and bed fade out with the depth
 * (waterImageryShare): from WATER_IMAGERY_DEPTH[1] the result holds neither.
 */
export function waterRrs(u: number, kappa: number, depth: number, bottomAlbedo: number, muW: number, muV: number, deepScale = 1): number {
  const du = 1.03 * Math.sqrt(1 + 2.4 * u);
  const db = 1.04 * Math.sqrt(1 + 5.4 * u);
  const mw = Math.max(muW, 0.05);
  const mv = Math.max(muV, 0.05);
  const tc = Math.exp(-(1 / mw + du / mv) * kappa * depth);
  const tb = Math.exp(-(1 / mw + db / mv) * kappa * depth);
  const shelf = waterImageryShare(depth);
  const rrs = (0.084 + 0.17 * u) * u * (1 + (deepScale - 1) * shelf) * (1 - tc) + bottomAlbedo * ((shelf * tb) / Math.PI);
  return (0.5 * rrs) / (1 - 1.5 * rrs);
}

/**
 * Illuminance of a horizontal face by the cloud base (waterCloudTerms().rgb, the deferred pass's cloudBase): what the
 * cloud passes on diffusely of a sun of illuminance sunE (after the air) standing at zenith cosine muS, for the
 * shares of cloudLight (beam, and beam plus diffuse).
 */
export const cloudBaseIlluminance = (sunE: number, muS: number, beamShare: number, totalShare: number): number => (muS > 0 && totalShare > beamShare ? sunE * muS * (totalShare - beamShare) : 0);

const luminance = (c: readonly [number, number, number]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * The cloud base's light on a horizontal face as the water mirrors it (waterCloudTerms().rgb), linear RGB: as much
 * light as cloudBaseIlluminance (of the sun's rgb illuminance sunE), in the colour of what falls on the cloud, the
 * beam and the clear sky's irradiance skyE together.
 */
export function cloudBaseLight(sunE: readonly [number, number, number], muS: number, beamShare: number, totalShare: number, skyE: readonly [number, number, number]): [number, number, number] {
  const share = totalShare - beamShare;
  if (share <= 0 || muS <= 0) return [0, 0, 0];
  const beam: [number, number, number] = [sunE[0] * muS, sunE[1] * muS, sunE[2] * muS];
  const all: [number, number, number] = [beam[0] + skyE[0], beam[1] + skyE[1], beam[2] + skyE[2]];
  const k = (luminance(beam) * share) / Math.max(luminance(all), 1e-9);
  return [all[0] * k, all[1] * k, all[2] * k];
}

/**
 * The share of the sky behind a cloud that shows along a ray of up-component `rayUp` (waterCloudAlong().a), from
 * the share `beamShare` the cloud leaves of the sun's beam (cloudLight().x) for a sun at zenith cosine `muS`: the
 * optical depth the beam met, taken along the ray (cloudLight's floor on the sun's cosine; a ray counts as at
 * least 4.6 degrees high).
 */
export const cloudShowsSky = (beamShare: number, muS: number, rayUp: number): number => clamp01(beamShare) ** (Math.max(muS, 0.05) / Math.max(rayUp, 0.08));

/**
 * The sky a water surface mirrors under cloud (waterSkyRadiance with waterCloudMirror). `sunShare` = the share of
 * the sun's beam that reaches the water itself: there the published sky is the sky. Where a cloud keeps the sun
 * off the water, the cloud that the sea's mirrored ray meets shows its under-side, whose luminance is the
 * illuminance the cloud sends down (`cloudBase`, lux on a horizontal face) / pi in every direction; the sky behind
 * it shows by `skyShare` (cloudShowsSky): the published sky where the ray is clear or nearly so (from 0.6), the
 * clear sky's mean luminance (`clearSkyMean`: its irradiance of a horizontal face / pi) through thinner veils.
 */
export function waterSkyUnderCloud(publishedSky: number, clearSkyMean: number, cloudBase: number, skyShare: number, sunShare: number): number {
  const lit = clamp01(sunShare);
  const t = clamp01((skyShare - 0.6) / 0.4);
  const clear = t * t * (3 - 2 * t);
  return publishedSky * (lit + (1 - lit) * clear * skyShare) + (1 - lit) * (clearSkyMean * (1 - clear) * skyShare + cloudBase / Math.PI);
}

/** Radiance a water surface sends to the eye under the sky's diffuse light (brdfWaterAmbient), one channel. */
export function waterAmbientRadiance(o: { mirroredSky: number; skyIrradiance: number; noV: number; sigma: number; rrs: number; foamCoverage: number; foamAlbedo: number }): number {
  const spec = o.mirroredSky * waterMirrorReflectance(o.noV, o.sigma);
  const body = o.rrs * o.skyIrradiance * waterBodyTransmissionAmbient(o.noV);
  const foam = o.skyIrradiance * (o.foamAlbedo / Math.PI);
  return (spec + body) * (1 - o.foamCoverage) + foam * o.foamCoverage;
}
