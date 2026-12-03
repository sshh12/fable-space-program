/**
 * The body's low-resolution colour map (`globals.albedoLowRes` of the tile set: equirectangular, row 0 =
 * north, column 0 = longitude -180) on the CPU, so that things placed by the CPU (rocks) can take the
 * colour of the ground they stand on.
 */
import type { TileManifest, TileSource } from '@/core/contracts/terrain';
import type { Vec3, Vec3Tuple } from '@/core/math';
import { IMAGE_DECODE_OPTIONS } from './workerProtocol';

export const srgbToLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * Sampler of the linear albedo at a body-fixed direction. A tile set without the global map yields the
 * body's mean colour everywhere (`meanColor`, BodyDef.render.meanColor). The map is a plain file of the tile
 * set, read through the tile source like every other byte of it (`TileSource.file`).
 */
export async function loadLowResAlbedo(source: TileSource, manifest: TileManifest, meanColor: Vec3Tuple, between: () => Promise<void> = () => Promise.resolve()): Promise<(dir: Vec3) => Vec3Tuple> {
  const g = manifest.globals?.albedoLowRes;
  if (!g) return () => [meanColor[0], meanColor[1], meanColor[2]];
  const bytes = await source.file(manifest.tileset, g.path);
  const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: `image/${g.format}` }), IMAGE_DECODE_OPTIONS);
  const w = bitmap.width;
  const h = bitmap.height;
  const canvas = new OffscreenCanvas(w, h);
  const c2d = canvas.getContext('2d', { willReadFrequently: true })!;
  c2d.drawImage(bitmap, 0, 0);
  bitmap.close();
  await between();
  const px = c2d.getImageData(0, 0, w, h).data;
  // One power per distinct byte, not per channel of every pixel (a map of 1024 x 512 is 1.5 million of them).
  const table = new Float32Array(256);
  for (let v = 0; v < 256; v++) table[v] = srgbToLinear(v / 255);
  const lin = new Float32Array(w * h * 3);
  // (`between` after every 64 rows: the feature's start gives the thread away when it has held it for a while.)
  for (let y = 0; y < h; y++) {
    for (let i = y * w * 4, o = y * w * 3, end = (y + 1) * w * 4; i < end; i += 4, o += 3) {
      lin[o] = table[px[i]!]!;
      lin[o + 1] = table[px[i + 1]!]!;
      lin[o + 2] = table[px[i + 2]!]!;
    }
    if ((y & 63) === 63) await between();
  }
  return (dir: Vec3): Vec3Tuple => {
    const lon = Math.atan2(dir.y, dir.x);
    const lat = Math.atan2(dir.z, Math.hypot(dir.x, dir.y));
    const fx = (lon / (2 * Math.PI) + 0.5) * w - 0.5;
    const fy = (0.5 - lat / Math.PI) * h - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.min(h - 1, Math.max(0, Math.floor(fy)));
    const y1 = Math.min(h - 1, y0 + 1);
    const tx = fx - x0;
    const ty = Math.min(1, Math.max(0, fy - y0));
    const xa = ((x0 % w) + w) % w;
    const xb = (xa + 1) % w;
    const at = (x: number, y: number, c: number): number => lin[(y * w + x) * 3 + c]!;
    const mix = (c: number): number => (at(xa, y0, c) * (1 - tx) + at(xb, y0, c) * tx) * (1 - ty) + (at(xa, y1, c) * (1 - tx) + at(xb, y1, c) * tx) * ty;
    return [mix(0), mix(1), mix(2)];
  };
}
