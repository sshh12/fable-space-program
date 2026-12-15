/**
 * The ring strip as the rings' shader samples it (planet-render round 2, item 2): a mip chain along the radius,
 * built once at load from the strip's 8-bit row, so that a pixel samples the strip over its own radial footprint
 * (no shimmer, no stair-stepped gap edges). Level 0 is the strip; each level averages two texels of the one above,
 * PREMULTIPLIED: alpha = the normal opacity 1 - exp(-tau) (its average is one minus the mean transmittance: a wide
 * sample of a gappy ring passes the light its gaps pass), rgb = the linear colour (the ring's I/F where it is
 * opaque) times the opacity (the colour of what is there, weighted by how much is there). Pure, unit-tested.
 */

/** The linear value of an 8-bit sRGB-encoded component. */
const srgbToLinear = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Levels of a strip `width` texels long (down to one texel; the width must be a power of two). */
export function ringMipCount(width: number): number {
  if (!(width > 0) || (width & (width - 1)) !== 0) throw new Error(`a ring strip must be a power of two wide (it is ${width})`);
  return Math.log2(width) + 1;
}

/**
 * The strip's premultiplied mip chain: level k has width / 2^k texels of (r a, g a, b a, a), linear. `colour` (linear
 * RGB per texel, the ring's I/F where it is opaque: `ringColours`) replaces the strip's own colour when given.
 */
export function ringMips(rgba: ArrayLike<number>, width: number, colour?: Float32Array): Float32Array[] {
  const levels = ringMipCount(width);
  if (rgba.length < width * 4) throw new Error(`the ring strip holds ${rgba.length / 4} texels, ${width} expected`);
  const out: Float32Array[] = [];
  const first = new Float32Array(width * 4);
  for (let i = 0; i < width; i++) {
    const a = rgba[i * 4 + 3]! / 255;
    for (let c = 0; c < 3; c++) first[i * 4 + c] = (colour ? colour[i * 3 + c]! : srgbToLinear(rgba[i * 4 + c]!)) * a;
    first[i * 4 + 3] = a;
  }
  out.push(first);
  for (let k = 1; k < levels; k++) {
    const up = out[k - 1]!;
    const n = up.length / 8;
    const level = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) level[i * 4 + c] = 0.5 * (up[i * 8 + c]! + up[i * 8 + 4 + c]!);
    out.push(level);
  }
  return out;
}

/**
 * THE RINGS' SUNLIT FACE FROM PUBLISHED PHOTOMETRY (planet-render round 3, item 3; review 1's finding 2): the ring's
 * I/F where opaque, per texel, such that the rings' own law (the shader's lit face: single scattering of a layer of
 * the strip's optical depth, two Henyey-Greenstein lobes) gives, averaged over each published region, the published
 * I/F at the published geometry (phase `phaseDeg`, the eye and the Sun at one elevation, each of `elevationsDeg`,
 * the factors of the elevations averaged). Within a region the opaque I/F goes as (tau / mean tau)^`tauExponent`
 * (the denser ring the brighter: the structure of the opaque B ring, which the saturated law alone cannot show), the
 * region's mean kept. A region without its own photometry (`scaleOf`) takes another's times a factor.
 */
export interface RingRegion {
  name: string;
  fromKm: number;
  toKm: number;
  /** Published I/F per channel at each of `elevationsDeg` (650 / 550 / 444 nm), over [sampleFromKm, sampleToKm]. */
  iF?: [number, number, number][];
  sampleFromKm?: number;
  sampleToKm?: number;
  /** Instead of iF: this region's opaque I/F is that region's times `factor`. */
  scaleOf?: { region: string; factor: number };
}

export interface RingPhotometry {
  regions: RingRegion[];
  phaseDeg: number;
  elevationsDeg: number[];
  tauExponent: number;
}

/** Henyey-Greenstein in the cosine of the scattering angle (the shader's ringHg). */
const hg = (c: number, g: number): number => (1 - g * g) / Math.pow(Math.max(1 + g * g - 2 * g * c, 1e-5), 1.5);

/** The lit face's I/F of a layer of optical depth tau whose I/F where opaque is 1 (the shader's law), the eye and Sun at mu. */
export function litFaceIF(tau: number, mu: number, phaseDeg: number, phase: { backwardG: number; forwardG: number; forwardShare: number }): number {
  const pf = (c: number): number => (1 - phase.forwardShare) * hg(c, phase.backwardG) + phase.forwardShare * hg(c, phase.forwardG);
  // Scattering angle between the sunlight's direction of travel and the way to the eye: 180 deg less the phase.
  const c = -Math.cos((phaseDeg * Math.PI) / 180);
  return (pf(c) / pf(-1)) * (1 - Math.exp(-2 * tau / mu));
}

/**
 * Per texel of a strip `width` long from `innerKm` to `outerKm` with normal opacity `alpha` (0..1, 1 - exp(-tau)
 * before the definition's opticalDepthScale `tauScale`): linear RGB, the ring's I/F where opaque.
 */
export function ringColours(alpha: ArrayLike<number>, width: number, innerKm: number, outerKm: number, tauScale: number, p: RingPhotometry, phase: { backwardG: number; forwardG: number; forwardShare: number }): Float32Array {
  const r = (i: number): number => innerKm + ((i + 0.5) / width) * (outerKm - innerKm);
  const tau = Array.from({ length: width }, (_, i) => -Math.log(Math.max(1 - alpha[i]!, Math.exp(-8))) * tauScale);
  const out = new Float32Array(width * 3);
  const regionOf = (km: number): RingRegion | undefined => p.regions.find((g) => km >= g.fromKm && km < g.toKm);
  const factor = new Map<string, [number, number, number]>();
  const meanTau = new Map<string, number>();
  for (const g of p.regions) {
    const idx = Array.from({ length: width }, (_, i) => i).filter((i) => r(i) >= g.fromKm && r(i) < g.toKm);
    if (idx.length === 0) throw new Error(`ring region ${g.name} (${g.fromKm}-${g.toKm} km) holds no texel of the strip`);
    meanTau.set(g.name, idx.reduce((s, i) => s + tau[i]!, 0) / idx.length);
  }
  const shape = (g: RingRegion, i: number): number => Math.pow(Math.max(tau[i]!, 1e-4) / meanTau.get(g.name)!, p.tauExponent);
  for (const g of p.regions) {
    if (!g.iF) continue;
    const idx = Array.from({ length: width }, (_, i) => i).filter((i) => r(i) >= (g.sampleFromKm ?? g.fromKm) && r(i) < (g.sampleToKm ?? g.toKm));
    if (idx.length === 0) throw new Error(`ring region ${g.name}: its sample holds no texel of the strip`);
    const f: [number, number, number] = [0, 0, 0];
    p.elevationsDeg.forEach((el, e) => {
      const mu = Math.sin((el * Math.PI) / 180);
      const model = idx.reduce((s, i) => s + shape(g, i) * litFaceIF(tau[i]!, mu, p.phaseDeg, phase), 0) / idx.length;
      for (let c = 0; c < 3; c++) f[c]! += g.iF![e]![c]! / model / p.elevationsDeg.length;
    });
    factor.set(g.name, f);
  }
  for (const g of p.regions) {
    if (g.iF) continue;
    const base = factor.get(g.scaleOf?.region ?? '');
    if (!base) throw new Error(`ring region ${g.name}: no photometry and no region to scale`);
    factor.set(g.name, base.map((v) => v * g.scaleOf!.factor) as [number, number, number]);
  }
  for (let i = 0; i < width; i++) {
    const g = regionOf(r(i));
    if (!g) continue;
    const f = factor.get(g.name)!;
    const s = shape(g, i);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = f[c]! * s;
  }
  return out;
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** IEEE half of a float (round to nearest even; overflow to infinity, subnormals kept). */
export function toHalf(value: number): number {
  f32[0] = value;
  const x = u32[0]!;
  const sign = (x >>> 16) & 0x8000;
  const exp = (x >>> 23) & 0xff;
  let mant = x & 0x7fffff;
  if (exp === 0xff) return sign | 0x7c00 | (mant ? 0x200 : 0);
  const e = exp - 127 + 15;
  if (e >= 0x1f) return sign | 0x7c00;
  if (e <= 0) {
    if (e < -10) return sign;
    mant |= 0x800000;
    const shift = 14 - e;
    let half = mant >>> shift;
    const rest = mant & ((1 << shift) - 1);
    const mid = 1 << (shift - 1);
    if (rest > mid || (rest === mid && (half & 1))) half++;
    return sign | half;
  }
  let half = (e << 10) | (mant >>> 13);
  const rest = mant & 0x1fff;
  // (A carry out of the mantissa steps the exponent, and from the largest finite value to infinity.)
  if (rest > 0x1000 || (rest === 0x1000 && (half & 1))) half++;
  return sign | half;
}

/** A level as rgba16float texels. */
export function halfTexels(level: Float32Array): Uint16Array<ArrayBuffer> {
  const out = new Uint16Array(level.length);
  for (let i = 0; i < level.length; i++) out[i] = toHalf(level[i]!);
  return out;
}
