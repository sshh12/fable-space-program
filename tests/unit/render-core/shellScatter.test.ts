/**
 * THE SHELL's IN-SCATTER FOR A TRANSPARENT BEHIND A BODY's LIMB, the core's side (request atmosphere-clouds-16, core-19's
 * second half; round picture-stability 8, item 3, by the lead's leave for the key): the key 'atmosphere.shellScatter' is
 * the LAST slot of the scene binding set 'transparency' (nothing bound before it moves), and the chunk 'transparency'
 * reads it with `shellScatterAt(pixel)`. Everything the chunk had is as it was, to the byte (applyAtmosphere unchanged:
 * no transparent's picture can move by it).
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { RenderContext, SharedResourceKey } from '@/core/contracts/render';
import { createSceneBindings } from '@/render/core/sceneBindings';
import { TRANSPARENCY_WGSL } from '@/render/core/shaders/chunksLighting';

/** GPUShaderStage.FRAGMENT | COMPUTE (the constants of the WebGPU spec: 2 and 4), as the scene sets give a texture. */
const FRAGMENT_COMPUTE = 2 | 4;

describe("the key 'atmosphere.shellScatter' in the scene set 'transparency' (request atmosphere-clouds-16)", () => {
  it('the set declares the four textures it had, in their order, and the shell in-scatter last: a filterable 2d texture from the key', () => {
    (globalThis as unknown as { GPUShaderStage: Record<string, number> }).GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
    const views = new Map<SharedResourceKey, object>();
    const ctx = { resources: { get: (k: SharedResourceKey) => views.get(k) ?? views.set(k, { key: k }).get(k), version: () => 0 } } as unknown as RenderContext;
    const b = createSceneBindings(ctx, 1, 3, ['transparency']);
    expect(b.wgsl.split('\n')).toEqual([
      '@group(1) @binding(3) var aerialPerspectiveTex: texture_3d<f32>;',
      '@group(1) @binding(4) var cloudsScreenTex: texture_2d<f32>;',
      '@group(1) @binding(5) var cloudsDepthTex: texture_2d<f32>;',
      '@group(1) @binding(6) var aerialTransmittanceTex: texture_3d<f32>;',
      '@group(1) @binding(7) var shellScatterTex: texture_2d<f32>;',
    ]);
    expect(b.nextBinding).toBe(8);
    expect(b.layoutEntries[4]).toEqual({ binding: 7, visibility: FRAGMENT_COMPUTE, texture: { sampleType: 'float', viewDimension: '2d' } });
    expect(b.entries()[4]).toEqual({ binding: 7, resource: { key: 'atmosphere.shellScatter' } });
  });

  it("the chunk reads it at the pixel, clamped to the texture; everything the chunk had is as it was, to the byte", () => {
    expect(TRANSPARENCY_WGSL).toContain("//   shellScatterTex: texture_2d<f32>        ('atmosphere.shellScatter')\n");
    expect(TRANSPARENCY_WGSL).toContain('fn shellScatterAt(pixel: vec2f) -> vec4f {\n  let size = vec2i(textureDimensions(shellScatterTex));\n  return textureLoad(shellScatterTex, clamp(vec2i(pixel), vec2i(0), size - vec2i(1)), 0);\n}\n');
    // The chunk without the new declaration's comment and the new function is the chunk of round picture-stability 7.
    const before = TRANSPARENCY_WGSL.replace("//   shellScatterTex: texture_2d<f32>        ('atmosphere.shellScatter')\n", '').replace(/\n\/\/\/ The shell's in-scatter[\s\S]*$/, '');
    expect(createHash('sha256').update(before).digest('hex').slice(0, 16)).toBe('1db9866d0084afaf');
  });
});
