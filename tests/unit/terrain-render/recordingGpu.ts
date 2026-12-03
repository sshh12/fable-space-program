/**
 * A render context whose device only records: what the terrain's renderers (rocks.ts, cover.ts) need to be
 * constructed and to run their `prepare` in Node, without a GPU. Their pipelines belong to a set that only its
 * owner asks to be built (pipelines.ts: the feature; here nobody), and neither a `prepare` nor a draw creates
 * one; buffers, layouts and bind groups are plain objects, and buffer writes are counted by label.
 *
 * Importing this module defines the two WebGPU flag tables the renderers read at construction.
 */
import { vi } from 'vitest';
import type { BodyPose, FrameContext, RenderContext } from '@/core/contracts/render';
import { quat, v3, type Vec3 } from '@/core/math';
import { registerCore, type CoreApi } from '@/render/core/coreApi';
import { createShaderLibrary } from '@/render/core/shaders/library';
import type { ViewFrustum } from '@/render/terrain/quadtree';

vi.stubGlobal('GPUShaderStage', { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 });
vi.stubGlobal('GPUBufferUsage', { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128 });

export interface RecordingContext {
  ctx: RenderContext;
  /** Buffer writes so far, by the buffer's label. */
  writes: Map<string, number>;
  /** Errors reported to the core. */
  errors: string[];
}

export function recordingContext(): RecordingContext {
  const writes = new Map<string, number>();
  const errors: string[] = [];
  const device = {
    createBuffer: (d: { label?: string }) => ({ label: d.label ?? '', destroy() {} }),
    createBindGroupLayout: (d: { label?: string }) => ({ label: d.label ?? '' }),
    createBindGroup: (d: { label?: string }) => ({ label: d.label ?? '' }),
    createPipelineLayout: (d: object) => d,
    createShaderModule: (d: { label: string; code: string }) => ({ label: d.label, code: d.code, getCompilationInfo: () => Promise.resolve({ messages: [] }) }),
    createRenderPipeline: (d: { label: string }) => ({ label: d.label }),
    queue: {
      writeBuffer(buffer: { label: string }) {
        writes.set(buffer.label, (writes.get(buffer.label) ?? 0) + 1);
      },
    },
  } as unknown as GPUDevice;
  const shaders = createShaderLibrary(device, (m) => errors.push(m));
  const ctx = { device, shaders, frameBindGroupLayout: { label: 'frame' } } as unknown as RenderContext;
  registerCore(ctx, { shaders, shadowPassLayout: { label: 'shadowPass' }, reportError: (m: string) => errors.push(m) } as unknown as CoreApi);
  return { ctx, writes, errors };
}

/** An observer of a body at a unit direction and a height above the reference radius (body-fixed). */
export function observerAt(radius: number, dir: Vec3, altitude: number): { pos: Vec3; r: number; dir: Vec3 } {
  const r = radius + altitude;
  return { pos: v3.scale(dir, r), r, dir };
}

/** A frame with one body whose fixed frame is the root frame and whose centre is where the camera says. */
export function frameOf(frameIndex: number, bodyId: string, cameraFixed: Vec3, radius: number): FrameContext {
  const pose: BodyPose = {
    id: bodyId,
    centerRelCam: v3.neg(cameraFixed),
    qFixedToRoot: quat.identity(),
    prevCenterRelCam: v3.neg(cameraFixed),
    prevQFixedToRoot: quat.identity(),
    cameraFixed,
    cameraAltitude: v3.len(cameraFixed) - radius,
    sunDir: { x: 1, y: 0, z: 0 },
  };
  return { frameIndex, realDt: 1 / 60, camera: { fovY: Math.PI / 3 }, renderSize: [2560, 1440], bodies: [pose] } as unknown as FrameContext;
}

/** A camera at `eye` (body-fixed) that looks along the ground towards `forward` with a field of 90 degrees both ways. */
export function levelFrustum(eye: Vec3, up: Vec3, forward: Vec3): ViewFrustum {
  const right = v3.normalize(v3.cross(forward, up));
  const plane = (a: Vec3, sign: number): Vec3 => v3.normalize(v3.addScaled(forward, a, sign));
  return { eye, planes: [plane(right, -1), plane(right, 1), plane(up, -1), plane(up, 1)] };
}
