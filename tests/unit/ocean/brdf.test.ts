/**
 * Energy of the water's shading (brdf_water, CPU reference brdfModel.ts): what a water surface mirrors and what it
 * lets in never add up to more than what arrives, per point and per direction; under a sky of one luminance the
 * water is never brighter than that sky; and under cloud it mirrors the sky that lights it (visual round 3: a sea
 * under an overcast stood at 1.3 to 1.7 times the deck above it). The chunk's source is held to the formulas.
 */
import { describe, expect, it } from 'vitest';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import {
  cloudBaseIlluminance,
  cloudBaseLight,
  cloudShowsSky,
  facetIntegral,
  WATER_IMAGERY_DEPTH,
  waterAmbientRadiance,
  waterBodyTransmission,
  waterBodyTransmissionAmbient,
  waterFresnel,
  waterImageryShare,
  waterMirrorLift,
  waterMirrorReflectance,
  waterRefractedCos,
  waterRrs,
  waterSkyUnderCloud,
} from '@/render/ocean/brdfModel';
import { coxMunkVariance, oceanTunables } from '@/render/ocean/params';
import { CLOUD_GRID_TURNS, CLOUD_GRID_WGSL } from '@/render/ocean/shaders/cloudGridWgsl';
import { buildWaterBrdfWgsl, WATER_CLOUD_LOOK_WGSL } from '@/render/ocean/shaders/waterBrdf';

const defs = await loadDefs(fsDefSource());
const earth = Object.values(defs.bodies).find((b) => b.ocean !== null)!;
const t = oceanTunables(earth)!;
/** Per channel: u = bb / (a + bb) and kappa = a + bb of the body's water. */
const optics = [0, 1, 2].map((c) => ({ u: t.backscatter[c]! / (t.absorption[c]! + t.backscatter[c]!), kappa: t.absorption[c]! + t.backscatter[c]! }));
const cosines = Array.from({ length: 41 }, (_, i) => Math.max(i / 40, 1e-3));
const depths = [0, 0.05, 0.3, 1, 3, 10, 30, 100, 1e4];
const albedos = [0, 0.1, 0.3, 0.6, 1];
/** Largest diffuse reflectance (pi Rrs) of the water with its bed, over depths, bed albedos, the tint's range and the three channels. */
function largestBodyReflectance(muW: number, muV: number): number {
  let max = 0;
  for (const o of optics) for (const d of depths) for (const a of albedos) for (const tint of [0.25, 1, 4]) max = Math.max(max, Math.PI * waterRrs(o.u, o.kappa, d, a, muW, muV, tint));
  return max;
}

describe('brdf_water, energy', () => {
  it('a light: the mirrored share and the share let in add up to at most the light', () => {
    for (const noL of cosines) {
      const reflected = waterFresnel(noL);
      expect(reflected).toBeGreaterThanOrEqual(0.02);
      expect(reflected).toBeLessThanOrEqual(1);
      for (const noV of cosines) {
        const transmission = waterBodyTransmission(noL, noV);
        expect(transmission).toBeGreaterThanOrEqual(0);
        // What enters is at most what is not mirrored (the 0.9604 is the two crossings at normal incidence, which Rrs holds).
        expect(transmission * 0.9604).toBeLessThanOrEqual(1 - reflected + 1e-12);
        // And of what enters, the column and the bed send back less than all of it.
        const back = transmission * largestBodyReflectance(waterRefractedCos(noL), waterRefractedCos(noV));
        expect(reflected + back).toBeLessThanOrEqual(1);
      }
    }
  });

  it('the water with its bed returns less than it is given, whatever the depth and the bed', () => {
    for (const muW of [0.67, 0.86, 1]) for (const muV of [0.67, 0.8, 1]) expect(largestBodyReflectance(muW, muV)).toBeLessThan(0.96);
    // Deep water of this body: a few per cent, blue-green.
    const deep = optics.map((o) => Math.PI * waterRrs(o.u, o.kappa, 1e4, 0, 0.86, 1));
    expect(deep[2]!).toBeGreaterThan(deep[0]!);
    expect(Math.max(...deep)).toBeLessThan(0.08);
  });

  it('under a sky of one luminance the water is never brighter than the sky, foam or no foam', () => {
    const L = 1000;
    let worst = 0;
    for (const noV of cosines) {
      for (const sigma of [0, 0.05, Math.sqrt(coxMunkVariance(t.windSpeed)), 0.4]) {
        const mirrored = waterMirrorReflectance(noV, sigma);
        // A share of the sky, whatever the roughness (a rough sea mirrors less than a flat one at the horizon, and
        // a little more from about 25 degrees up: the next tests).
        expect(mirrored).toBeGreaterThanOrEqual(0.02);
        expect(mirrored).toBeLessThanOrEqual(1);
        for (const o of optics) {
          for (const d of depths) {
            for (const a of albedos) {
              for (const foam of [0, 0.3, 1]) {
                const out = waterAmbientRadiance({ mirroredSky: L, skyIrradiance: Math.PI * L, noV, sigma, rrs: waterRrs(o.u, o.kappa, d, a, 0.86, waterRefractedCos(noV), 4), foamCoverage: foam, foamAlbedo: t.foamAlbedo });
                worst = Math.max(worst, out / L);
              }
            }
          }
        }
        expect(mirrored + waterBodyTransmissionAmbient(noV) * largestBodyReflectance(0.86, waterRefractedCos(noV))).toBeLessThanOrEqual(1);
      }
    }
    expect(worst).toBeLessThanOrEqual(1);
  });
});

describe('brdf_water, what the visible facets mirror (the fits against the integral over a Gaussian sea)', () => {
  // Slope variances of both components together: the sea of this body's wind, half and a fifth of it (the near
  // field with part of the slopes resolved), a calm sea.
  const variances = [coxMunkVariance(t.windSpeed), 0.02, 0.008, 0.002];
  const degrees = [0.2, 1, 2, 4, 8, 12, 20, 30, 45];

  it('the mean reflectance: within 0.035 of the integral from the horizon to 45 degrees', () => {
    let worst = 0;
    for (const variance of variances) {
      const sigma = Math.sqrt(variance);
      for (const deg of degrees) {
        const grazing = (deg * Math.PI) / 180;
        const truth = facetIntegral(grazing, sigma).reflectance;
        const fit = waterMirrorReflectance(Math.sin(grazing), sigma);
        worst = Math.max(worst, Math.abs(fit - truth));
      }
    }
    expect(worst).toBeLessThan(0.035);
  });

  it('at the horizon a sea of 7 m/s mirrors 0.41 to 0.45 of its sky, a flat one nearly all; from 30 degrees up a rough sea mirrors more than a flat one', () => {
    const sigma = Math.sqrt(coxMunkVariance(7));
    expect(facetIntegral(0.0035, sigma).reflectance).toBeGreaterThan(0.43);
    expect(facetIntegral(0.0035, sigma).reflectance).toBeLessThan(0.46);
    expect(waterMirrorReflectance(0.0035, sigma)).toBeGreaterThan(0.41);
    expect(waterMirrorReflectance(0.0035, sigma)).toBeLessThan(0.45);
    // (Until 2026-12-02 the fit took the sigma of both slope components for that of one: 0.30.)
    expect(waterMirrorReflectance(0.0035, 0.001)).toBeGreaterThan(0.97);
    for (const deg of [30, 45]) {
      const noV = Math.sin((deg * Math.PI) / 180);
      expect(facetIntegral((deg * Math.PI) / 180, sigma).reflectance).toBeGreaterThan(waterFresnel(noV));
      expect(waterMirrorReflectance(noV, sigma)).toBeGreaterThan(waterFresnel(noV));
    }
    // Looking straight down the roughness changes nothing.
    expect(waterMirrorReflectance(1, sigma)).toBeCloseTo(0.02, 3);
  });

  it('the mean mirrored ray: 2 sigma of one component above the flat sea\'s at the horizon, below it from 20 degrees up', () => {
    for (const variance of variances) {
      const sigma = Math.sqrt(variance);
      const one = sigma / Math.SQRT2;
      // On the horizon: within 0.45 sigma of the integral. A degree or two above it the fit (made for the sea of
      // 7 m/s, where a ray turned by a sigma sees another sky) turns the ray up as well, by no more than the integral.
      expect(Math.abs(waterMirrorLift(Math.sin(0.0035), sigma) - facetIntegral(0.0035, sigma).lift)).toBeLessThan(0.45 * one);
      for (const deg of [1, 2]) {
        const grazing = (deg * Math.PI) / 180;
        expect(waterMirrorLift(Math.sin(grazing), sigma)).toBeGreaterThan(0);
        expect(waterMirrorLift(Math.sin(grazing), sigma)).toBeLessThan(facetIntegral(grazing, sigma).lift + 0.2 * one);
      }
      expect(waterMirrorLift(1e-4, sigma)).toBeCloseTo(2 * one, 2);
    }
    // The sea of 7 m/s, from the horizon to 8 degrees: within 0.4 sigma (3 degrees).
    for (const deg of [0.2, 1, 2, 4, 8]) {
      const grazing = (deg * Math.PI) / 180;
      const s7 = Math.sqrt(coxMunkVariance(7));
      expect(Math.abs(waterMirrorLift(Math.sin(grazing), s7) - facetIntegral(grazing, s7).lift)).toBeLessThan((0.4 * s7) / Math.SQRT2);
    }
    // The sea of 7 m/s: the far sea mirrors the sky some 15 degrees up; from 20 degrees the ray lies under the flat sea's.
    const sigma = Math.sqrt(coxMunkVariance(7));
    expect(facetIntegral(0.0035, sigma).lift).toBeGreaterThan(0.24);
    expect(facetIntegral(0.0035, sigma).lift).toBeLessThan(0.28);
    for (const deg of [20, 30]) {
      const grazing = (deg * Math.PI) / 180;
      expect(facetIntegral(grazing, sigma).lift).toBeLessThan(0);
      expect(waterMirrorLift(Math.sin(grazing), sigma)).toBeLessThan(0);
      // (The fit is the smaller turn there.)
      expect(waterMirrorLift(Math.sin(grazing), sigma)).toBeGreaterThan(facetIntegral(grazing, sigma).lift);
    }
  });
});

describe('brdf_water, the imagery counts over a shelf only', () => {
  it('full to 60 m, nothing from 150 m', () => {
    expect(WATER_IMAGERY_DEPTH).toEqual([60, 150]);
    for (const d of [0, 10, 60]) expect(waterImageryShare(d)).toBe(1);
    expect(waterImageryShare(105)).toBeCloseTo(0.5, 9);
    for (const d of [150, 200, 4000, 1e4]) expect(waterImageryShare(d)).toBe(0);
  });

  it('deep water takes nothing from the fragment under it: the same whatever its albedo and tint (request lead-9)', () => {
    for (const o of optics) {
      for (const d of [150, 200, 4000]) {
        const plain = waterRrs(o.u, o.kappa, d, 0, 0.86, 0.8, 1);
        for (const a of albedos) for (const tint of [0.25, 1, 4]) expect(waterRrs(o.u, o.kappa, d, a, 0.86, 0.8, tint)).toBe(plain);
      }
      // Over a shelf both count.
      expect(waterRrs(o.u, o.kappa, 5, 0.6, 0.86, 0.8, 1)).toBeGreaterThan(waterRrs(o.u, o.kappa, 5, 0, 0.86, 0.8, 1));
      expect(waterRrs(o.u, o.kappa, 30, 0, 0.86, 0.8, 4)).toBeGreaterThan(waterRrs(o.u, o.kappa, 30, 0, 0.86, 0.8, 1));
    }
  });
});

describe('brdf_water, the sky it mirrors under cloud', () => {
  const sunE = 80000;
  it('an open or broken sky, or a clear ray under a deck: the published sky, to the bit', () => {
    for (const muS of [0.05, 0.5, 1]) for (const up of [0, 0.3, 1]) expect(cloudShowsSky(1, muS, up)).toBe(1);
    for (const sky of [0, 3.7, 4212.5, 1e5]) {
      // An open or broken sky (closed 0): whatever cloud the mirrored ray meets, whether the sun reaches the water
      // or a cumulus shades it, the published sky (which holds its clouds, sunlit). (The flaw of 16.9: the mirror
      // took the sun's share on the water for the share of the sky.)
      for (const show of [0, 0.4, 1]) expect(waterSkyUnderCloud(sky, 2000, 8000, show, 0)).toBe(sky);
      // Under a deck, a ray that meets no cloud (its edge, a hole): the sky is all there.
      expect(waterSkyUnderCloud(sky, 2000, cloudBaseIlluminance(sunE, 0.5, 1, 1), cloudShowsSky(1, 0.5, 0.3), 1)).toBe(sky);
    }
  });

  it('under a closed deck: its under-side, the same in every direction, whatever the published sky holds', () => {
    const base = cloudBaseIlluminance(sunE, 0.5, 0, 0.2);
    expect(base).toBeCloseTo(8000, 6);
    for (const sky of [0, 5000, 1e6]) for (const up of [0, 0.2, 1]) expect(waterSkyUnderCloud(sky, 3000, base, cloudShowsSky(0, 0.5, up), 1)).toBeCloseTo(base / Math.PI, 9);
    // No sun over the horizon, no cloud base.
    expect(cloudBaseIlluminance(sunE, -0.1, 0, 0.2)).toBe(0);
  });

  it('through a veil the clear sky\'s mean shows, not the published table\'s own bright cloud', () => {
    // Under a deck, a ray that keeps 0.4 of the sky behind a thin part of it: 0.4 of the clear sky's mean and the
    // veil's under-side; the published sky (which holds a sunlit cloud there, ten times the clear sky) not at all.
    const base = cloudBaseIlluminance(sunE, 0.5, 0.2, 0.7);
    expect(waterSkyUnderCloud(60000, 6000, base, 0.4, 1)).toBeCloseTo(0.4 * 6000 + base / Math.PI, 6);
    // From 0.6 of the sky on the published sky comes in, and is all of it for a clear ray.
    expect(waterSkyUnderCloud(60000, 6000, 0, 0.8, 1)).toBeCloseTo(60000 * 0.5 * 0.8 + 6000 * 0.5 * 0.8, 6);
    // A cover half way between broken and closed: half of each.
    expect(waterSkyUnderCloud(5000, 6000, base, 0.4, 0.5)).toBeCloseTo(0.5 * 5000 + 0.5 * (0.4 * 6000 + base / Math.PI), 6);
  });

  it('a thin cloud hides less of the sky along a steep ray than along a flat one', () => {
    // The beam of a sun 30 degrees up keeps a half: optical depth 0.35 straight up.
    expect(cloudShowsSky(0.5, 0.5, 0.5)).toBeCloseTo(0.5, 12);
    expect(cloudShowsSky(0.5, 0.5, 1)).toBeCloseTo(Math.SQRT1_2, 12);
    expect(cloudShowsSky(0.5, 0.5, 0.25)).toBeCloseTo(0.25, 12);
    // A ray on the horizon counts as 4.6 degrees up, a sun on it as 2.9.
    expect(cloudShowsSky(0.5, 0.5, 0)).toBe(cloudShowsSky(0.5, 0.5, 0.08));
    expect(cloudShowsSky(0.5, 0, 0.5)).toBe(cloudShowsSky(0.5, 0.05, 0.5));
  });

  it('the cloud base: as much light as the scene is lit with from it, in the colour of what falls on the cloud', () => {
    const lum = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    // A beam reddened by the air on its way to the sea, and the blue sky's irradiance.
    const sun: [number, number, number] = [96000, 80000, 56000];
    const sky: [number, number, number] = [5000, 9000, 19000];
    for (const muS of [0.2, 0.57, 1]) {
      const light = cloudBaseLight(sun, muS, 0.05, 0.3, sky);
      expect(lum(light)).toBeCloseTo(cloudBaseIlluminance(lum(sun), muS, 0.05, 0.3), 6);
      // Nearer to white than the beam alone.
      expect(light[0] / light[2]).toBeLessThan(sun[0] / sun[2]);
      expect(light[0] / light[2]).toBeGreaterThan(sky[0] / sky[2]);
    }
    expect(cloudBaseLight(sun, 0.5, 1, 1, sky)).toEqual([0, 0, 0]);
    expect(cloudBaseLight(sun, -0.1, 0, 0.3, sky)).toEqual([0, 0, 0]);
    // The deferred variant of the chunk and the near field's cloud grid ask how closed the cover is over the region
    // and, under a deck only, look the cloud up where the sea's mirrored ray meets the layer: one lookup each, with
    // the same functions (WATER_CLOUD_LOOK_WGSL). The forward variant looks nothing up: it takes the grid's cell.
    const forward = buildWaterBrdfWgsl([], { fieldFromPass: true });
    const deferred = buildWaterBrdfWgsl([]);
    const grid = CLOUD_GRID_WGSL('');
    expect(deferred.split('cloudLight(').length - 1).toBe(1);
    expect(grid.split('cloudLight(').length - 1).toBe(1);
    expect(forward.split('cloudLight(').length - 1).toBe(0);
    expect(deferred).toContain('let cl = cloudLight(look.xyz, s.bodyIndex, s.up, length(look.xyz - b.center.xyz), sunDir);');
    expect(grid).toContain('let cl = cloudLight(look.xyz, bi, s.up, length(look.xyz - b.center.xyz), sunDir);');
    expect(deferred).toContain('if (closed <= 0.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }');
    for (const chunk of [forward, deferred, grid]) {
      expect(chunk).toContain(WATER_CLOUD_LOOK_WGSL);
      expect(chunk).toContain('return smoothstep(0.4, 0.7, textureSampleLevel(cloudCoverageMapTex, linearClamp, uv, level).r);');
    }
    for (const chunk of [deferred, grid]) expect(chunk).toContain('let closed = waterCloudClosed(s);');
    // A cell without a deck holds closed = 0, and the forward pass's mirror is then the published sky exactly.
    expect(grid).toContain('var out = vec4f(0.0, 0.0, 0.0, 1.0);');
    // Under a deck a cell holds the mean, over sixteen rays of the sea's image, of the three factors of
    // waterCloudMirror that the clouds decide; the deferred variant's single ray is the mean ray (turn 0).
    expect(grid).toContain('sum += vec3f((1.0 - clear) * show, max(cl.y - cl.x, 0.0), clear * show);');
    expect(grid).toContain('out = vec4f(closed, sum / 16.0);');
    expect(deferred).toContain('fn waterCloudLook(s: Surface, r: f32, sunDir: vec3f) -> vec4f { return waterCloudLookTurned(s, r, sunDir, 0.0); }');
    // The rays' turns: the middles of sixteen strata of equal weight of a standard normal law (the upper eight).
    const phi = (z: number): number => {
      // (Abramowitz and Stegun 26.2.17, good to 7.5e-8.)
      const t = 1 / (1 + 0.2316419 * z);
      return 1 - (Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    };
    CLOUD_GRID_TURNS.forEach((z, i) => expect(phi(z)).toBeCloseTo((8 + i + 0.5) / 16, 3));
    // With one ray, the forward pass's formula on the cell's three factors is waterCloudMirror's on that ray: the
    // veil's share of the clear sky's mean, the cloud base's light (the model's cloudBaseLight), the published
    // sky's share.
    for (const [beamShare, totalShare, power] of [[0.05, 0.3, 0.6], [0.7, 0.9, 2], [1, 1, 1], [0, 0.4, 0.2]] as const) {
      const show = beamShare ** power;
      const clear = Math.min(1, Math.max(0, (show - 0.6) / 0.4)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, (show - 0.6) / 0.4)));
      const cell = [(1 - clear) * show, Math.max(totalShare - beamShare, 0), clear * show];
      const base = cloudBaseLight(sun, 0.5, beamShare, totalShare, sky);
      // waterCloudFromGrid's cloud-base term: whole x (luminance(beam) x cell[1] / luminance(whole)).
      const beam = sun.map((c) => c * 0.5);
      const whole = beam.map((c, k) => c + sky[k]!);
      whole.forEach((c, k) => expect((c * lum(beam) * cell[1]!) / lum(whole)).toBeCloseTo(base[k]!, 6));
      expect(cell[0]! + cell[2]!).toBeCloseTo(show, 12);
    }
    // (The forward variant sets the two factors once per pixel, for the pass to hand to every waterSkyRadiance of
    // the pixel: looked up inside, they were inlined at each of the pass's calls and cost the near pass a third of a
    // millisecond; worked out per pixel at all, 0.08 ms under any sky.)
    expect(forward).toContain('fn waterCloudAlong(s: Surface) -> vec4f { return waterCloudIn; }');
    expect(forward).toContain('fn waterCloudFromGrid(g: vec4f, sunE: vec3f, muS: f32, skyE: vec3f) -> vec4f {');
    expect(forward).toContain('if (g.x <= 0.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }');
    expect(forward).toContain('return vec4f((skyE * g.y + under) * (deck / PI), 1.0 - deck + deck * g.w);');
    expect(forward).not.toContain('let closed = waterCloudClosed(s);');
    expect(deferred).not.toContain('waterCloudIn');
    expect(forward).not.toContain('skyIrradianceUvFromRMuS(max(r, b.center.w), muS');
    expect(deferred).toContain('return waterCloudMirror(closed, cl, look.w, sunE, muS, skyE);');
  });

  it('never more than the published sky, the clear sky\'s mean and the light the cloud passes on together', () => {
    for (const sky of [100, 3000, 20000]) {
      for (const muS of [0.05, 0.3, 1]) {
        for (const total of [0, 0.1, 0.5, 1]) {
          for (const beam of [0, 0.05, 0.5, 1].filter((x) => x <= total)) {
            for (const up of [0, 0.5, 1]) {
              for (const closed of [0, 0.7, 1]) {
                const show = cloudShowsSky(beam, muS, up);
                expect(show).toBeGreaterThanOrEqual(0);
                expect(show).toBeLessThanOrEqual(1);
                const under = (sunE * muS * (total - beam)) / Math.PI;
                const mirrored = waterSkyUnderCloud(sky, 4000, cloudBaseIlluminance(sunE, muS, beam, total), show, closed);
                // (A cloud that passed all of the sun on diffusely would have the luminance sunE muS / pi.)
                expect(mirrored).toBeLessThanOrEqual((Math.max(sky, 4000) + under) * (1 + 1e-12));
                expect(mirrored).toBeGreaterThanOrEqual(Math.min(sky, closed * under) - 1e-9);
              }
            }
          }
        }
      }
    }
  });

  it('a sea under an overcast is darker than the deck at every angle: 0.4 to 0.5 of it at the horizon, a few per cent looked down on (requests core-9; the blocker of round 3)', () => {
    const sigma = Math.sqrt(coxMunkVariance(t.windSpeed));
    const base = cloudBaseIlluminance(sunE, 0.5, 0, 0.2);
    const deck = base / Math.PI;
    // The deferred pass lights the sea with a third of the clear sky's irradiance and the cloud base: a clear sky of up to three times the cloud base's light.
    for (const clearIrradiance of [0, base, 3 * base]) {
      const irradiance = 0.35 * clearIrradiance + base;
      for (const noV of cosines) {
        // The published sky may hold anything: it is not seen under the deck.
        const mirroredSky = waterSkyUnderCloud(1e6, clearIrradiance / Math.PI, base, cloudShowsSky(0, 0.5, noV), 1);
        let out = 0;
        for (const o of optics) out = Math.max(out, waterAmbientRadiance({ mirroredSky, skyIrradiance: irradiance, noV, sigma, rrs: waterRrs(o.u, o.kappa, 1e4, 0, 0.86, waterRefractedCos(noV)), foamCoverage: 0, foamAlbedo: t.foamAlbedo }));
        expect(out).toBeLessThan(0.55 * deck);
        // The far sea (the eye's ray within a degree of it): the reference photographs' 0.45 of the sky.
        if (noV < 0.02) expect(out).toBeGreaterThan(0.4 * deck);
        // Looked down on from 45 degrees and steeper: Fresnel's few per cent and the water's own light.
        if (noV > 0.7) expect(out).toBeLessThan(0.12 * deck);
      }
    }
  });
});

describe('brdf_water, the chunk says the same', () => {
  const wgsl = buildWaterBrdfWgsl([]);
  it.each([
    'fn waterFresnel(mu: f32) -> f32 { return 0.02 + 0.98 * pow5(1.0 - saturate(mu)); }',
    'let sigma = max(alpha / (WATER_GGX_KAPPA * 1.41421356), 1e-4);',
    'let om = 1.0 - saturate(sqrt(NoV * NoV + sq(1.2 * sigma)));',
    'let fresnel = 0.02 + 0.98 * (pow5(om) + 10.0 * om * om * om * sigma * sigma * (NoV * NoV / (NoV * NoV + 9.0 * sigma * sigma)));',
    'let lift = sigma * 2.0 * (1.0 - x / 1.7) / (1.0 + 0.25 * x * x);',
    'let t = (1.0 - waterFresnel(NoL)) * (1.0 - waterFresnel(NoV)) / 0.9604;',
    'let t = (1.0 - 0.066) * (1.0 - waterFresnel(NoV)) / 0.9604;',
    'const WATER_IMAGERY_DEPTH0 = 60.0;',
    'const WATER_IMAGERY_DEPTH1 = 150.0;',
    'o.shelf = 1.0 - smoothstep(WATER_IMAGERY_DEPTH0, WATER_IMAGERY_DEPTH1, o.depth);',
    // (waterTintScale is 1 but where the near field hands in a bright bed: request ocean-23.)
    'deep *= mix(vec3f(1.0), tint, p.w * o.shelf * waterTintScale);',
    'var<private> waterTintScale: f32 = 1.0;',
    'let rrs = column + bottomAlbedo * (o.shelf * tb / PI);',
    'r.total = 0.5 * rrs / (1.0 - 1.5 * rrs);',
    'let beam = sunE * muS;',
    'return vec4f(whole * (luminance(beam) * share / max(luminance(whole), 1e-9)), cl.x);',
    'let muF = max(dot(s.up, sunDir), 0.05);',
    'let muD = max(du, 0.08);',
    'let show = pow(clamp(cl.x, 0.0, 1.0), power);',
    'let clear = smoothstep(0.6, 1.0, show);',
    'return vec4f((skyE * ((1.0 - clear) * show / PI) + under) * deck, 1.0 - deck + deck * clear * show);',
    'return sky * cl.a + cl.rgb;',
    'let spec = waterSkyRadiance(s, m.xyz, alpha) * m.w;',
    'return (spec + body) * (1.0 - c) + foam * c;',
  ])('%s', (line) => {
    expect(wgsl).toContain(line);
  });

  it('the mirror as it was is a debug switch, off in the shipped chunk', () => {
    expect(wgsl).toContain('const WATER_CLOUD_MIRROR = 1.0;');
    expect(buildWaterBrdfWgsl([], { cloudMirror: false })).toContain('const WATER_CLOUD_MIRROR = 0.0;');
  });
});
