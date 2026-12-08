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

/** The strip's premultiplied mip chain: level k has width / 2^k texels of (r a, g a, b a, a), linear. */
export function ringMips(rgba: ArrayLike<number>, width: number): Float32Array[] {
  const levels = ringMipCount(width);
  if (rgba.length < width * 4) throw new Error(`the ring strip holds ${rgba.length / 4} texels, ${width} expected`);
  const out: Float32Array[] = [];
  const first = new Float32Array(width * 4);
  for (let i = 0; i < width; i++) {
    const a = rgba[i * 4 + 3]! / 255;
    for (let c = 0; c < 3; c++) first[i * 4 + c] = srgbToLinear(rgba[i * 4 + c]!) * a;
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
