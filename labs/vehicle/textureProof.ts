/**
 * THE PROOF THAT THE MESH STORE ENDS WITH THE TEXTURES IT ALWAYS HAD (cold-start, the vehicle's textures): for
 * every texture of the material library, every mip level of the texture the store shows AT REST (after the
 * reduced copy, the piecewise upload and the replacement in place) is compared, byte for byte, with the same
 * file loaded THE OLD WAY - the whole image written in one call, then the mip chain - on the same device.
 *
 * "Coarse first changes what is seen while loading, never what is seen at rest": this is the at-rest half,
 * texture by texture, level by level. The lab runs it (`window.__veh.textureProof()`); the spec that asserts
 * it is tests/browser/cold-start/textureProof.spec.ts.
 */
import type { RenderContext } from '@/core/contracts/render';
import { boxMesh, coreOf, mipCount, readTexturePixels } from '@/render/core';
import { MATERIAL_IDS, materialDef, materialTextureColour } from '@/render/vehicle/materials';

export interface TextureProofRow {
  file: string;
  srgb: boolean;
  width: number;
  height: number;
  levels: number;
  /** Null: the store shows nothing of the file (it was not asked for, or is not in). */
  shown: { width: number; height: number; levels: number; format: string } | null;
  /** Per level that differs: the level, the bytes that differ and the largest difference of one byte. */
  differing: { level: number; bytes: number; max: number }[];
}

/** The file loaded as the mesh store loaded it before the piecewise upload: one copy of the whole image, then the mips. */
async function oldWay(ctx: RenderContext, file: string, srgb: boolean): Promise<GPUTexture> {
  const res = await fetch(`${ctx.assetsUrl}/${file}`);
  if (!res.ok) throw new Error(`texture proof: ${file}: HTTP ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const tex = ctx.device.createTexture({
    label: `proof.${file}`,
    format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm',
    size: [bitmap.width, bitmap.height],
    mipLevelCount: mipCount(bitmap.width, bitmap.height),
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT,
  });
  ctx.device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: tex, premultipliedAlpha: false }, [bitmap.width, bitmap.height]);
  bitmap.close();
  coreOf(ctx).mips.generate(tex);
  return tex;
}

/** The bytes of one mip level as they are stored (a copy texture to texture, then out: no sampling, no conversion). */
async function levelBytes(ctx: RenderContext, texture: GPUTexture, level: number): Promise<Uint8Array> {
  const width = Math.max(1, texture.width >> level);
  const height = Math.max(1, texture.height >> level);
  // (readTexturePixels reads level 0 of what it is given: a one-level copy of the level.)
  const one = ctx.device.createTexture({ label: 'proof.level', format: texture.format, size: [width, height], usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
  const encoder = ctx.device.createCommandEncoder({ label: 'proof.level' });
  encoder.copyTextureToTexture({ texture, mipLevel: level }, { texture: one }, [width, height]);
  ctx.device.queue.submit([encoder.finish()]);
  const bytes = new Uint8Array(await readTexturePixels(ctx.device, one, { x: 0, y: 0, width, height }, 4));
  one.destroy();
  return bytes;
}

export interface UploadWayRow {
  file: string;
  srgb: boolean;
  /** Bytes of level 0 that differ from the whole-image copy, and the largest difference, per way of writing it. */
  ways: Record<string, { bytes: number; max: number; firstRow: number }>;
}

/**
 * HOW A WAY OF WRITING LEVEL 0 COMPARES WITH ONE COPY OF THE WHOLE IMAGE (the old way), for one file:
 *   rows64       `copyExternalImageToTexture` of bands of 64 rows into the same rows of the texture;
 *   staged64     each band of 64 rows copied whole into a texture of its own size, then texture to texture;
 *   twice        the whole image, copied a second time into another texture (the same call twice: is the call
 *                itself repeatable?).
 * Level 0 alone: the mip chain is made from it by the same generator in every way.
 */
export async function uploadWays(ctx: RenderContext, file: string, srgb: boolean): Promise<UploadWayRow> {
  const device = ctx.device;
  const res = await fetch(`${ctx.assetsUrl}/${file}`);
  if (!res.ok) throw new Error(`texture proof: ${file}: HTTP ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const W = bitmap.width;
  const H = bitmap.height;
  const format: GPUTextureFormat = srgb ? 'rgba8unorm-srgb' : 'rgba8unorm';
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT;
  const make = (label: string, w = W, h = H): GPUTexture => device.createTexture({ label: `proof.${label}`, format, size: [w, h], mipLevelCount: mipCount(w, h), usage });
  const whole = make('whole');
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: whole, premultipliedAlpha: false }, [W, H]);
  const twice = make('twice');
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: twice, premultipliedAlpha: false }, [W, H]);
  const rows64 = make('rows64');
  for (let row = 0; row < H; row += 64) {
    device.queue.copyExternalImageToTexture({ source: bitmap, origin: [0, row] }, { texture: rows64, origin: [0, row], premultipliedAlpha: false }, [W, Math.min(64, H - row)]);
  }
  const staged64 = make('staged64');
  for (let row = 0; row < H; row += 64) {
    const rows = Math.min(64, H - row);
    const band = device.createTexture({ label: 'proof.band', format, size: [W, rows], usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.copyExternalImageToTexture({ source: bitmap, origin: [0, row] }, { texture: band, premultipliedAlpha: false }, [W, rows]);
    const encoder = device.createCommandEncoder({ label: 'proof.band' });
    encoder.copyTextureToTexture({ texture: band }, { texture: staged64, origin: [0, row] }, [W, rows]);
    device.queue.submit([encoder.finish()]);
    band.destroy();
  }
  bitmap.close();
  const reference = await levelBytes(ctx, whole, 0);
  const out: UploadWayRow = { file, srgb, ways: {} };
  for (const [name, tex] of [['twice', twice], ['rows64', rows64], ['staged64', staged64]] as const) {
    const b = await levelBytes(ctx, tex, 0);
    let bytes = 0;
    let max = 0;
    let firstRow = -1;
    for (let i = 0; i < reference.length; i++) {
      const d = Math.abs(reference[i]! - b[i]!);
      if (d > 0) {
        bytes++;
        if (d > max) max = d;
        if (firstRow < 0) firstRow = Math.floor(i / 4 / W);
      }
    }
    out.ways[name] = { bytes, max, firstRow };
    tex.destroy();
  }
  whole.destroy();
  return out;
}

/** Compare every library texture as the store shows it now with the file loaded the old way. */
export async function textureProof(ctx: RenderContext): Promise<TextureProofRow[]> {
  const meshes = coreOf(ctx).meshes;
  // Every material of the library is asked for, also one that no model of this scene uses (the foil
  // markings' ORM map): a one-triangle model of each, never drawn. Then the store's frames bring them in.
  for (const id of MATERIAL_IDS) {
    meshes.createModel({ name: `proof.${id}`, lods: [boxMesh(1, 1, 1)], materials: [materialDef(id)] }).requestTextures();
  }
  while (!meshes.isIdle()) await new Promise((resolve) => requestAnimationFrame(resolve));
  const rows: TextureProofRow[] = [];
  for (const [file, srgb] of [...materialTextureColour()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const want = await oldWay(ctx, file, srgb);
    const row: TextureProofRow = { file, srgb, width: want.width, height: want.height, levels: want.mipLevelCount, shown: null, differing: [] };
    const shown = meshes.textureOf(file, srgb);
    if (shown) {
      row.shown = { width: shown.width, height: shown.height, levels: shown.mipLevelCount, format: shown.format };
      if (shown.width === want.width && shown.height === want.height && shown.mipLevelCount === want.mipLevelCount && shown.format === want.format) {
        for (let level = 0; level < want.mipLevelCount; level++) {
          const a = await levelBytes(ctx, want, level);
          const b = await levelBytes(ctx, shown, level);
          let bytes = 0;
          let max = 0;
          for (let i = 0; i < a.length; i++) {
            const d = Math.abs(a[i]! - b[i]!);
            if (d > 0) {
              bytes++;
              if (d > max) max = d;
            }
          }
          if (bytes > 0) row.differing.push({ level, bytes, max });
        }
      }
    }
    want.destroy();
    rows.push(row);
  }
  return rows;
}
