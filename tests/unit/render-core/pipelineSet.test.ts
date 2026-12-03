/**
 * The render core's pipeline set (src/render/core/shaders/pipelineSet.ts: the ocean's pattern for every feature;
 * cold-start, the lead's rule of 2026-12-03): every pipeline of a feature is created ahead and asynchronously,
 * `ready()` says whether a frame may use them, and nothing is ever made synchronously that was not made
 * asynchronously before - also for a build that makes bind groups from what it has just created.
 */
import { describe, expect, it } from 'vitest';
import { createShaderLibrary } from '@/render/core/shaders/library';
import { PipelineSet } from '@/render/core/shaders/pipelineSet';

interface Described {
  label: string;
  layout: unknown;
  vertex?: { module: { code: string } };
  compute?: { module: { code: string } };
}

function fakeDevice() {
  const log: string[] = [];
  const waiting: (() => void)[] = [];
  const asyncMade = new Set<string>();
  // (What the real device answers from its cache: a creation whose source and layout are those of one it has made.)
  const key = (d: Described): string => `${(d.vertex ?? d.compute)!.module.code}\n${JSON.stringify(d.layout)}`;
  const pipeline = (d: Described): unknown => ({ label: d.label, getBindGroupLayout: () => ({ of: d.label }) });
  const sync = (d: Described): unknown => {
    log.push(`${asyncMade.has(key(d)) ? 'cached' : 'SYNC'} ${d.label}`);
    return pipeline(d);
  };
  const later = (d: Described): Promise<unknown> => {
    log.push(`async ${d.label}`);
    return new Promise((resolve) => {
      waiting.push(() => {
        asyncMade.add(key(d));
        resolve(pipeline(d));
      });
    });
  };
  const device = {
    createShaderModule: (d: { label: string; code: string }) => ({ label: d.label, code: d.code, getCompilationInfo: () => Promise.resolve({ messages: [] }) }),
    createRenderPipeline: sync,
    createComputePipeline: sync,
    createRenderPipelineAsync: later,
    createComputePipelineAsync: later,
    createBindGroup: (d: { label: string }) => {
      log.push(`group ${d.label}`);
      return { label: d.label };
    },
  };
  /** Let every asynchronous creation started so far finish, and the promise chains run. */
  const settle = async (): Promise<void> => {
    for (let round = 0; round < 4; round++) {
      for (const w of waiting.splice(0)) w();
      for (let i = 0; i < 12; i++) await Promise.resolve();
    }
  };
  return { device: device as unknown as GPUDevice & { createBindGroup(d: { label: string; layout: unknown }): unknown }, log, settle };
}

function setup() {
  const d = fakeDevice();
  const errors: string[] = [];
  const lib = createShaderLibrary(d.device, (m) => errors.push(m));
  lib.register('cabin', 'const CABIN = 1;');
  lib.register('scene', 'const SCENE = 1;');
  lib.register('other', 'const OTHER = 1;');
  const pipes = new PipelineSet(lib, 'cockpit', (m) => errors.push(m));
  const layout = { explicit: 1 } as unknown as GPUPipelineLayout;
  const interior = pipes.add((module) => {
    const m = module('cockpit.interior', '#include "cabin"\n#include "scene"\nfn fs() {}');
    return d.device.createRenderPipeline({ label: 'cockpit.interior', layout, vertex: { module: m, entryPoint: 'vs' } });
  });
  const ambient = pipes.add((module) => d.device.createComputePipeline({ label: 'cockpit.ambient', layout, compute: { module: module('cockpit.ambient', '#include "cabin"\nfn main() {}'), entryPoint: 'main' } }));
  return { ...d, lib, pipes, interior, ambient, errors, layout };
}

describe('a feature\'s pipeline set', () => {
  it('creates everything ahead and asynchronously on the first ready(), and says ready only when all of it exists', async () => {
    const s = setup();
    expect(s.pipes.size).toBe(2);
    expect(s.pipes.current()).toBe(false);
    expect(s.pipes.ready()).toBe(false);
    expect(s.log).toEqual(['async cockpit.interior', 'async cockpit.ambient']);
    // Asked again in the frames meanwhile: nothing more is started, nothing is made on the spot.
    expect(s.pipes.ready()).toBe(false);
    expect(s.pipes.settled()).toBe(false);
    expect(s.log).toHaveLength(2);
    await s.settle();
    expect(s.pipes.ready()).toBe(true);
    expect(s.pipes.settled()).toBe(true);
    expect(s.log.filter((l) => l.startsWith('SYNC'))).toEqual([]);
    expect(s.log.filter((l) => l.startsWith('cached'))).toEqual(['cached cockpit.interior', 'cached cockpit.ambient']);
    const before = s.log.length;
    s.interior.get();
    s.ambient.get();
    expect(s.log).toHaveLength(before);
    expect(s.errors).toEqual([]);
  });

  it('a chunk of one pipeline replaced: not ready, created ahead again, nothing on the spot; a chunk of none: still ready', async () => {
    const s = setup();
    s.pipes.ready();
    await s.settle();
    s.lib.register('other', 'const OTHER = 2;');
    expect(s.pipes.ready()).toBe(true);
    s.log.length = 0;
    s.lib.register('scene', 'const SCENE = 2;');
    expect(s.pipes.current()).toBe(false);
    expect(s.pipes.settled()).toBe(false);
    expect(s.pipes.ready()).toBe(false);
    expect(s.log).toEqual(['async cockpit.interior']);
    await s.settle();
    expect(s.pipes.ready()).toBe(true);
    expect(s.log).toEqual(['async cockpit.interior', 'cached cockpit.interior']);
  });

  it('a chunk replaced while the creation is under way is followed: ready only with the pipelines of the new source', async () => {
    const s = setup();
    s.pipes.ready();
    s.lib.register('cabin', 'const CABIN = 2;');
    expect(s.pipes.ready()).toBe(false);
    await s.settle();
    expect(s.pipes.ready()).toBe(true);
    expect(s.log.filter((l) => l.startsWith('SYNC'))).toEqual([]);
    expect(s.log.filter((l) => l.startsWith('async'))).toEqual(['async cockpit.interior', 'async cockpit.ambient', 'async cockpit.interior', 'async cockpit.ambient']);
  });

  it('a build that makes a group from the pipeline it has just created: the pipeline once asynchronously, never on the spot', async () => {
    const d = fakeDevice();
    const lib = createShaderLibrary(d.device, () => {});
    const pipes = new PipelineSet(lib, 'cockpit', () => {});
    const layout = { explicit: 2 } as unknown as GPUPipelineLayout;
    const copy = pipes.add((module) => {
      const pipeline = d.device.createComputePipeline({ label: 'cockpit.probe.copy', layout, compute: { module: module('cockpit.probe.copy', 'fn main() {}'), entryPoint: 'main' } });
      return { pipeline, group: d.device.createBindGroup({ label: 'cockpit.probe.copy', layout: pipeline.getBindGroupLayout(0) }) };
    });
    expect(pipes.ready()).toBe(false);
    await d.settle();
    expect(pipes.ready()).toBe(true);
    expect(d.log.filter((l) => l.startsWith('async'))).toEqual(['async cockpit.probe.copy']);
    expect(d.log.filter((l) => l.startsWith('SYNC'))).toEqual([]);
    expect(d.log[d.log.length - 1]).toBe('group cockpit.probe.copy');
    expect((copy.get().pipeline as unknown as { label: string }).label).toBe('cockpit.probe.copy');
  });

  it('A SHADER THAT DOES NOT COMPILE ENDS IN THE WORDS OF A SYNCHRONOUS FAILURE: the compile error once on the error list, and the creation handed to the device\'s own synchronous call', async () => {
    // A device as the real one behaves: the module says what is wrong with it, the asynchronous creation
    // rejects, the synchronous one returns a pipeline and raises the device's validation error (the renderer's
    // `uncapturederror` handler puts it on the page's error list: `deviceErrors` stands for that list here).
    const log: string[] = [];
    const deviceErrors: string[] = [];
    const rejections: (() => void)[] = [];
    const bad = { messages: [{ type: 'error', lineNum: 2, linePos: 7, message: "unresolved identifier 'cabinLigth'" }] };
    const device = {
      createShaderModule: (d: { label: string; code: string }) => ({ label: d.label, code: d.code, getCompilationInfo: () => Promise.resolve(bad) }),
      createRenderPipeline: (d: { label: string }) => {
        log.push(`SYNC ${d.label}`);
        deviceErrors.push(`Invalid ShaderModule "${d.label}"`);
        return { label: d.label };
      },
      createRenderPipelineAsync: (d: { label: string }) => {
        log.push(`async ${d.label}`);
        return new Promise((_resolve, reject) => rejections.push(() => reject(new Error(`Invalid ShaderModule "${d.label}"`))));
      },
      createComputePipeline: () => ({}),
      createComputePipelineAsync: () => Promise.resolve({}),
    } as unknown as GPUDevice;
    const errors: string[] = [];
    const lib = createShaderLibrary(device, (m) => errors.push(m));
    const pipes = new PipelineSet(lib, 'cockpit', (m) => errors.push(m));
    pipes.add((module) => device.createRenderPipeline({ label: 'cockpit.interior', layout: {} as GPUPipelineLayout, vertex: { module: module('cockpit.interior', 'fn fs() {\n  let x = cabinLigth;\n}'), entryPoint: 'vs' } }));
    expect(pipes.ready()).toBe(false);
    for (let round = 0; round < 4; round++) {
      for (const r of rejections.splice(0)) r();
      for (let i = 0; i < 12; i++) await Promise.resolve();
    }
    // The compile error, in the library's words, ONCE (the module was asked for twice: the run that found the
    // pipeline, the build for keeps); the device was then asked synchronously, where its own error is raised.
    expect(errors).toEqual(["shader compile error in cockpit.interior:2:7: unresolved identifier 'cabinLigth'  >>  let x = cabinLigth;"]);
    expect(log).toEqual(['async cockpit.interior', 'SYNC cockpit.interior']);
    expect(deviceErrors).toEqual(['Invalid ShaderModule "cockpit.interior"']);
    // Nothing is left under way: the feature is not busy for ever over a shader that will never compile.
    expect(pipes.settled()).toBe(true);
  });

  it('a build that throws is reported once, under the feature\'s name, and nothing is started again', async () => {
    const d = fakeDevice();
    const errors: string[] = [];
    const lib = createShaderLibrary(d.device, () => {});
    const pipes = new PipelineSet(lib, 'cockpit', (m) => errors.push(m));
    pipes.add(() => {
      throw new Error('no such layout');
    });
    expect(pipes.ready()).toBe(false);
    await d.settle();
    expect(pipes.ready()).toBe(false);
    await d.settle();
    expect(errors).toEqual(['cockpit: a pipeline could not be built: no such layout']);
    expect(pipes.settled()).toBe(true);
    expect(pipes.current()).toBe(false);
  });
});
