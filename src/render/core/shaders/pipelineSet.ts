/**
 * A feature's pipelines, none of which is created in a frame or synchronously in its start (the ocean's
 * pattern, src/render/ocean/pipelines.ts, for every feature: request app-integration-11 part 1; the lead's rule
 * of 2026-12-03 for the cold start).
 *
 * Every pipeline of the feature is added in its `init`; the first `ready()` (the end of `init`) starts the
 * creation of all of them ahead and asynchronously (`shaders.warm`: `create...PipelineAsync` on the browser's
 * worker threads, counted by `pendingCompilations()`, waited for by `renderer.warm()`). A frame asks `ready()`
 * before it uses any of them:
 *
 *  - true: every pipeline is built from the chunks as they are now, and its `get()` creates nothing;
 *  - false: one is not built yet, or a chunk it includes was replaced since (another feature's `init`, a change
 *    of the quality level). The creation of what is missing has been started, asynchronously again; the frame
 *    draws what it can without the set and the feature reports busy (`settled()` false).
 *
 * A FEATURE THAT USES A SET REPORTS `isIdle()` FALSE UNTIL THE PIPELINES ITS VIEW NEEDS ARE READY (`settled()`
 * is the word for it): the harness waits for idle before a frame-exact capture, the app before it reveals a
 * view, and neither may take a picture of a half-made feature.
 *
 * A PIPELINE THAT FAILS ENDS IN THE WORDS IT ALWAYS ENDED IN. A shader that does not compile is reported by the
 * library when the module's compilation ends (`shader compile error in <label>:<line>: ...`, once: the run that
 * finds the pipelines and the build for keeps share the module); a creation that fails asynchronously is left to
 * the build for keeps, whose synchronous creation the device answers with its validation error on the
 * renderer's error path, as it did when that call was the only one. Neither is a rejected promise nobody
 * reads; the page's error list has both (tests/unit/render-core/pipelineSet.test.ts has the case).
 *
 * `Tracked` does not say whether its value is current, and its `get()` would build on the spot, so the set keeps
 * the library's own record beside it: the chunks each run of a build included, with their versions at that run
 * (every module of a build goes through `module`, which notes them), adopted as the built value's whenever the
 * item's `generation` has moved.
 *
 * A build may read from a pipeline it has just created (`getBindGroupLayout`) and may make bind groups: `warm`
 * runs it again once that pipeline exists. GIVE EVERY PIPELINE OF A SET AN EXPLICIT LAYOUT: when the build runs
 * for keeps, the device answers its synchronous creation from its cache only for a descriptor equal to the one
 * created ahead, and a layout of 'auto' is a layout of that one pipeline's own, made anew by each creation.
 */
import type { FullscreenPipelineDesc } from '../coreApi';
import type { CoreShaderLibrary, Tracked } from './library';

/** Creates a shader module through the library (`#include` expansion, error reports) and notes its chunks. */
export type ModuleOf = (label: string, wgsl: string) => GPUShaderModule;

/** Adds a build to a set: what a helper class takes instead of the whole set. */
export type AddPipeline = <T>(build: (module: ModuleOf) => T) => Tracked<T>;

/**
 * A pipeline that draws one fullscreen triangle (draw(3); group 0 = the frame), added to a set: the pipeline
 * `CoreApi.fullscreenPipeline` builds from the same description, created ahead with the set's others.
 */
export function addFullscreenPipeline(add: AddPipeline, ctx: { device: GPUDevice; frameBindGroupLayout: GPUBindGroupLayout }, desc: FullscreenPipelineDesc): Tracked<GPURenderPipeline> {
  return add((module) => {
    const m = module(desc.label, `#include "frame"\n#include "fullscreen"\n${desc.fragment}`);
    return ctx.device.createRenderPipeline({
      label: desc.label,
      layout: ctx.device.createPipelineLayout({ label: desc.label, bindGroupLayouts: [ctx.frameBindGroupLayout, ...(desc.layouts ?? [])] }),
      vertex: { module: m, entryPoint: 'fullscreenVs' },
      fragment: { module: m, entryPoint: 'fs', targets: desc.targets },
      primitive: { topology: 'triangle-list' },
      depthStencil: desc.depthStencil,
    });
  });
}

interface Entry {
  item: Tracked<unknown>;
  /** The chunks the latest run of the build included, with their versions at that run. */
  seen: Map<string, number>;
  /** The same of the run whose value the item holds; null = never built. */
  built: Map<string, number> | null;
  generation: number;
}

export class PipelineSet {
  private readonly entries: Entry[] = [];
  /** A creation ahead is under way. */
  private running = false;
  /** A build threw: reported once, nothing is started again. */
  private failed = false;

  /** `name`: the feature's, for the one report of a build that failed. */
  constructor(
    private readonly lib: CoreShaderLibrary,
    private readonly name: string,
    private readonly report: (message: string) => void,
  ) {}

  /** A pipeline (or several, or a pipeline with what is made from it) built from modules made with `module`. Its `get()` is for frames that asked `ready()`. */
  readonly add: AddPipeline = <T>(build: (module: ModuleOf) => T): Tracked<T> => {
    const entry: Entry = { item: null as unknown as Tracked<unknown>, seen: new Map(), built: null, generation: 0 };
    const module: ModuleOf = (label, wgsl) => {
      try {
        for (const n of this.lib.expand(label, wgsl).includes) entry.seen.set(n, this.lib.chunkVersion(n));
      } catch {
        // An unknown chunk: createModule reports it.
      }
      return this.lib.createModule(label, wgsl);
    };
    const item = this.lib.tracked(() => {
      entry.seen = new Map();
      return build(module);
    });
    entry.item = item;
    entry.generation = item.generation;
    this.entries.push(entry);
    return item;
  };

  /** Adopt the record of every build that has run for keeps since the last look. */
  private adopt(): void {
    for (const e of this.entries) {
      if (e.item.generation === e.generation) continue;
      e.generation = e.item.generation;
      e.built = e.seen;
    }
  }

  /** Every pipeline is built from the chunks as they are now. Starts nothing. */
  current(): boolean {
    // (A run for the creation ahead replaces `seen` without building: nothing is adopted while one is under way;
    // its end adopts.)
    if (!this.running) this.adopt();
    for (const e of this.entries) {
      if (e.built === null) return false;
      for (const [n, v] of e.built) if (this.lib.chunkVersion(n) !== v) return false;
    }
    return true;
  }

  /** `current()`; when not, the creation ahead of what is missing is started (once: it follows replaced chunks itself). */
  ready(): boolean {
    if (this.current()) return true;
    if (this.running || this.failed) return false;
    this.running = true;
    const done = (): void => {
      this.running = false;
      this.adopt();
    };
    this.creation = this.lib.warm(this.entries.map((e) => e.item)).then(done, (e: unknown) => {
      done();
      this.failed = true;
      this.report(`${this.name}: a pipeline could not be built: ${e instanceof Error ? e.message : String(e)}`);
    });
    return false;
  }

  /** The creation ahead that is under way, or the last one: resolved when it has ended, whichever way. */
  private creation: Promise<void> = Promise.resolve();

  /**
   * For work OUTSIDE a frame that needs a pipeline of the set (a table baked once, a map packed when its file
   * arrives): resolves true when the set is ready - starting the creation ahead if it has to, and following a
   * chunk replaced meanwhile - or false when a build has failed and it never will be (reported).
   */
  async whenReady(): Promise<boolean> {
    for (;;) {
      if (this.ready()) return true;
      if (this.failed) return false;
      await this.creation;
    }
  }

  /** Nothing is being created and nothing will be: the pipelines are current, or a build failed. */
  settled(): boolean {
    return !this.running && (this.failed || this.current());
  }

  /** How many builds the set holds (a read-out for tests and the hand-off's counts). */
  get size(): number {
    return this.entries.length;
  }
}
