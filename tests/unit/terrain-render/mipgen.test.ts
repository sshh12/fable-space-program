/**
 * The tile pools' mip generator creates nothing in a frame (the lead's item of 2026-12-03 from the app's cold
 * start; and the uploads of 4.6 ms for two to four tiles in the flight spec): `BatchMipGenerator` (gpuPools.ts)
 * has ONE pipeline per texture format, made ahead with the asynchronous call, and a batch of any size is encoded
 * without creating anything - the places a batch does not fill are scratch layers. On a device that records
 * every call, in the order it was made.
 */
import { describe, expect, it, vi } from 'vitest';
import type { RenderContext } from '@/core/contracts/render';
import { registerCore, type CoreApi } from '@/render/core/coreApi';
import { createShaderLibrary } from '@/render/core/shaders/library';
import { BatchMipGenerator, LayerPool, MAX_BATCH } from '@/render/terrain/gpuPools';

vi.stubGlobal('GPUShaderStage', { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 });
vi.stubGlobal('GPUBufferUsage', { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128 });
vi.stubGlobal('GPUTextureUsage', { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 });

interface Call {
  kind: string;
  label: string;
}

interface FakePipeline {
  label: string;
  targets: number;
}

interface FakeView {
  texture: string;
  layer: number;
  mip: number;
  size: number;
}

interface FakePass {
  label: string;
  attachments: { view: FakeView; storeOp: string }[];
  pipeline: FakePipeline | null;
  draws: number;
}

/** A device that records, and whose asynchronous creations resolve when the test says so. */
function recordingDevice() {
  const calls: Call[] = [];
  const waiting: (() => void)[] = [];
  const passes: FakePass[] = [];
  const uniforms: { label: string; data: number[] }[] = [];
  const device = {
    createSampler: () => ({}),
    createBindGroupLayout: (d: { label?: string }) => ({ label: d.label ?? '' }),
    createBindGroup: (d: object) => {
      calls.push({ kind: 'BindGroup', label: '' });
      return d;
    },
    createPipelineLayout: (d: object) => d,
    createBuffer: (d: { label?: string }) => ({ label: d.label ?? '', destroy() {} }),
    createShaderModule: (d: { label: string; code: string }) => {
      calls.push({ kind: 'ShaderModule', label: d.label });
      return { label: d.label, code: d.code, getCompilationInfo: () => Promise.resolve({ messages: [] }) };
    },
    createRenderPipeline: (d: { label: string; fragment?: { targets: unknown[] } }): FakePipeline => {
      calls.push({ kind: 'RenderPipeline', label: d.label });
      return { label: d.label, targets: d.fragment?.targets.length ?? 0 };
    },
    createRenderPipelineAsync: (d: { label: string; fragment?: { targets: unknown[] } }): Promise<FakePipeline> => {
      calls.push({ kind: 'RenderPipelineAsync', label: d.label });
      return new Promise((resolve) => waiting.push(() => resolve({ label: d.label, targets: d.fragment?.targets.length ?? 0 })));
    },
    createTexture: (d: { label: string; size: number[] }) => ({
      label: d.label,
      destroy() {},
      createView: (v: { baseArrayLayer?: number; baseMipLevel?: number } = {}): FakeView => ({ texture: d.label, layer: v.baseArrayLayer ?? -1, mip: v.baseMipLevel ?? -1, size: d.size[0]! >> (v.baseMipLevel ?? 0) }),
    }),
    createCommandEncoder: () => ({
      beginRenderPass: (d: { label: string; colorAttachments: { view: FakeView; storeOp: string }[] }) => {
        const pass: FakePass = { label: d.label, attachments: d.colorAttachments.map((a) => ({ view: a.view, storeOp: a.storeOp })), pipeline: null, draws: 0 };
        passes.push(pass);
        return {
          setPipeline: (p: FakePipeline) => {
            pass.pipeline = p;
          },
          setBindGroup() {},
          draw() {
            pass.draws++;
          },
          end() {},
        };
      },
    }),
    queue: {
      writeBuffer(buffer: { label: string }, _offset: number, data: ArrayLike<number>) {
        uniforms.push({ label: buffer.label, data: Array.from(data) });
      },
    },
  };
  /** Let every asynchronous creation started so far resolve, and what follows from it run. */
  const settle = async (): Promise<void> => {
    for (let round = 0; round < 4; round++) {
      for (const go of waiting.splice(0)) go();
      for (let i = 0; i < 20; i++) await Promise.resolve();
    }
  };
  return { device: device as unknown as GPUDevice, calls, passes, uniforms, settle };
}

describe('BatchMipGenerator: one pipeline per format, made ahead; a batch of any size creates nothing', () => {
  const setUp = () => {
    const gpu = recordingDevice();
    const errors: string[] = [];
    const lib = createShaderLibrary(gpu.device, (m) => errors.push(m));
    const ctx = { device: gpu.device, shaders: lib, perf: { gpuPass: () => undefined } } as unknown as RenderContext;
    registerCore(ctx, { shaders: lib, reportError: (m: string) => errors.push(m), createTextureChecked: (d: GPUTextureDescriptor) => gpu.device.createTexture(d) } as unknown as CoreApi);
    const pools = [
      new LayerPool(ctx, 'terrain.heights', 'r32float', 65, 32, false, 4),
      new LayerPool(ctx, 'terrain.normals', 'rgba8unorm', 256, 32, true, 4),
      new LayerPool(ctx, 'terrain.albedo', 'rgba8unorm-srgb', 256, 32, true, 4),
      new LayerPool(ctx, 'terrain.aux', 'rg8unorm', 256, 32, true, 2),
      new LayerPool(ctx, 'terrain.night', 'r8unorm', 130, 32, true, 1),
    ];
    return { gpu, ctx, pools, mips: new BatchMipGenerator(ctx) };
  };

  it('prepare makes four pipelines with the asynchronous call, each with MAX_BATCH targets, and is ready when they exist', async () => {
    const { gpu, pools, mips } = setUp();
    expect(mips.ready).toBe(false);
    const done = mips.prepare(pools);
    expect(mips.ready).toBe(false);
    expect(gpu.calls.filter((c) => c.kind === 'RenderPipelineAsync').map((c) => c.label).sort()).toEqual(['terrain.mipgen.r8unorm', 'terrain.mipgen.rg8unorm', 'terrain.mipgen.rgba8unorm', 'terrain.mipgen.rgba8unorm-srgb']);
    expect(gpu.calls.filter((c) => c.kind === 'RenderPipeline')).toEqual([]);
    expect(gpu.calls.filter((c) => c.kind === 'ShaderModule').length).toBe(1);
    await gpu.settle();
    await done;
    expect(mips.ready).toBe(true);
  });

  it('batches of one to eight layers and more: nothing is created, the passes are the same number, the unfilled places are scratch layers of the same size', async () => {
    const { gpu, pools, mips } = setUp();
    const done = mips.prepare(pools);
    await gpu.settle();
    await done;
    const created = gpu.calls.length;
    const encoder = gpu.device.createCommandEncoder();
    for (const pool of pools.slice(1)) {
      for (let n = 1; n <= MAX_BATCH; n++) {
        const layers = Array.from({ length: n }, (_, i) => 3 + i);
        const from = gpu.passes.length;
        const uniformsFrom = gpu.uniforms.length;
        mips.generate(encoder, pool, layers);
        const passes = gpu.passes.slice(from);
        // One pass per mip level below the first, whatever the number of layers.
        expect(passes.length, `${pool.label}, ${n} layers`).toBe(pool.mipLevels - 1);
        passes.forEach((p, k) => {
          const mip = k + 1;
          expect(p.attachments.length).toBe(MAX_BATCH);
          expect(p.pipeline!.label).toBe(`terrain.mipgen.${pool.format}`);
          expect(p.pipeline!.targets).toBe(MAX_BATCH);
          expect(p.draws).toBe(1);
          p.attachments.forEach((a, i) => {
            // Every attachment of a pass has the size of the pool's mip.
            expect(a.view.size, `${pool.label} mip ${mip} attachment ${i}`).toBe(pool.size >> mip);
            if (i < n) {
              expect(a.view).toMatchObject({ texture: pool.label, layer: layers[i], mip });
              expect(a.storeOp).toBe('store');
            } else {
              expect(a.view).toMatchObject({ texture: `terrain.mipgen.scratch.${pool.label}`, layer: i - n, mip: mip - 1 });
              expect(a.storeOp).toBe('discard');
            }
          });
        });
        // The layers sampled: the batch's, and its first layer in the places it does not fill.
        const u = gpu.uniforms.slice(uniformsFrom);
        expect(u.length).toBe(1);
        expect(u[0]!.data).toEqual([...layers, ...new Array<number>(MAX_BATCH - n).fill(layers[0]!)]);
      }
    }
    // More than a batch: two batches.
    const from = gpu.passes.length;
    mips.generate(encoder, pools[1]!, Array.from({ length: 11 }, (_, i) => i));
    expect(gpu.passes.length - from).toBe(2 * (pools[1]!.mipLevels - 1));
    // A pool without mips, and no layers: nothing.
    mips.generate(encoder, pools[0]!, [1, 2]);
    mips.generate(encoder, pools[1]!, []);
    expect(gpu.passes.length - from).toBe(2 * (pools[1]!.mipLevels - 1));
    expect(gpu.calls.filter((c) => c.kind !== 'BindGroup').length, 'modules and pipelines created by the uploads').toBe(created);
  });

  it('the bind groups of the mip passes are made once (a pool, a level, a uniform buffer) and reused by every later batch', async () => {
    const { gpu, pools, mips } = setUp();
    const done = mips.prepare(pools);
    await gpu.settle();
    await done;
    const encoder = gpu.device.createCommandEncoder();
    const binds = (): number => gpu.calls.filter((c) => c.kind === 'BindGroup').length;
    const before = binds();
    // Sixteen batches turn the ring of uniform buffers once: one bind group a level of the pool for each.
    for (let k = 0; k < 16; k++) mips.generate(encoder, pools[1]!, [k]);
    const made = binds() - before;
    expect(made).toBe(16 * (pools[1]!.mipLevels - 1));
    // Every later batch, of any size: none.
    for (let k = 0; k < 40; k++) mips.generate(encoder, pools[1]!, [k, k + 1, k + 2].slice(0, 1 + (k % 3)));
    expect(binds() - before).toBe(made);
  });

  it('a pool that was not prepared is refused, not answered by a creation on the spot', async () => {
    const { gpu, pools, mips } = setUp();
    const done = mips.prepare(pools.slice(0, 2));
    await gpu.settle();
    await done;
    const created = gpu.calls.length;
    expect(() => mips.generate(gpu.device.createCommandEncoder(), pools[3]!, [0])).toThrow(/was not prepared/);
    expect(gpu.calls.length).toBe(created);
  });
});
