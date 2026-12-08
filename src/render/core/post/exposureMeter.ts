/**
 * GPU side of auto-exposure: a compute pass builds three 256-bin log-luminance histograms of the HDR scene
 * (every 4th pixel in x and y, luminance above the absolute floor): geometry (depth != 0), geometry within
 * INTERIOR_RANGE of the eye, and the sky pixels up to SKY_METER_MAX (what an interior view sees of the
 * daylight sky through its windows; request cockpit-16). The bins are read back asynchronously and evaluated
 * on the CPU by the rules in exposure.ts (ARCHITECTURE 10.4).
 *
 * THE SOLAR DISC AS THE PICTURE SHOWS IT (round picture-stability, request core-12, B07). The same pass tests
 * DISC_SAMPLES points of the solar disc (a Vogel disc, as the flare's visibility test) against the frame's own
 * depth ('scene.depth', with the frame's jittered projection, as it was rasterised): a point in the frame is seen
 * where the depth is the sky's, or where what stands in front of it is nearer than DISC_NEAR_OCCLUDER (the
 * craft, a tower, the cabin: they hide the disc from the eye, not the sun from the scene); a point outside the
 * frame is seen unless a frame body's reference sphere is in its way. The counts ride with the histograms
 * (four words after them) and `discVisibility()` gives the share seen, for the meter only: where a body's
 * terrain is lower than its mean sphere the picture shows the disc before the sphere test lets it rise
 * (`sunVisibilityAt`, frame/math.ts), and the meter sat at the dark floor while the disc and its glare were
 * drawn (a white frame at a lunar sunrise from orbit, 13 EV in a second when the sphere let the sun up).
 *
 * THE SUNLIT SHARE OF THE FRAME (round picture-stability 3; METER2 rule 8 (b) weighs by it): every geometry pixel the
 * histogram counts also adds the share of its light that the sun's beam gives it, as the lighting wrote it
 * ('scene.sunLit'). Not derived from luminance: city lights, lamps and the ground a flame lights are as bright as
 * sunlit ground at night and count nothing here (`MeterInput.sunLitFraction`).
 */
import type { FrameContext, RenderContext } from '@/core/contracts/render';
import type { Perf } from '../perf';
import type { CoreShaderLibrary, Tracked } from '../shaders/library';
import { adaptEv100, adaptEv100Cut, adaptEv100StoppingDownSlowly, lightRises, HISTOGRAM_BINS, HISTOGRAM_MIN_LOG2, HISTOGRAM_RANGE_LOG2, INTERIOR_RANGE, LUMINANCE_FLOOR, meterExposure, SKY_METER_MAX, smallEmitterInFrame, type MeterInput, type MeterResult } from './exposure';
import { DEFAULT_LOOK } from './tonemap';

/** Histograms in the buffer: geometry, near geometry, sky. */
const SECTIONS = 3;
/** After them, the solar disc's counts: points in the frame, of those seen; points outside it, of those seen. */
const DISC_WORDS = 4;
/**
 * Then one word: the metered geometry pixels' sunlit shares summed, in 1/SUN_LIT_UNIT (round picture-stability 3).
 * Each pixel the histogram counts adds the share of its light that the sun's beam gives it, as the lighting wrote it
 * ('scene.sunLit', lighting/deferred.ts SUN_LIT_FORMAT); summed in the workgroup first (one global add a workgroup).
 */
const SUN_LIT_WORDS = 1;
export const SUN_LIT_UNIT = 255;
const BUFFER_BYTES = (HISTOGRAM_BINS * SECTIONS + DISC_WORDS + SUN_LIT_WORDS) * 4;
/** Points of the solar disc the meter tests. */
export const DISC_SAMPLES = 64;
/** Geometry nearer than this (m) in front of the disc does not hide the sun from the scene (the craft, a tower, the cabin). */
export const DISC_NEAR_OCCLUDER = 4000;
/**
 * Readbacks of the disc's counts summed for its share (round picture-stability 2): the jitter's cycle. Where the disc
 * grazes a skyline a point of it falls on one side or the other by the jitter's phase, and since the meter's sun is
 * the picture's share (renderer.ts) a lunar sunrise from orbit flipped the target between 8.9 and 11.3 on every
 * other frame while the disc came out of the terrain (one point of 64 seen, then none). Summed over the cycle the
 * share is the cycle's.
 */
export const DISC_CYCLE = 8;

const STRIDE = 4;

const HISTOGRAM_CS = /* wgsl */ `
#include "frame"
struct Histogram { bins: array<atomic<u32>, ${HISTOGRAM_BINS * SECTIONS + DISC_WORDS + SUN_LIT_WORDS}> }
@group(1) @binding(0) var<storage, read_write> histogram: Histogram;
@group(1) @binding(1) var hdrTex: texture_2d<f32>;
@group(1) @binding(2) var depthTex: texture_depth_2d;
@group(1) @binding(3) var sunLitTex: texture_2d<f32>;
const DISC = ${HISTOGRAM_BINS * SECTIONS}u;
const SUN_LIT = DISC + ${DISC_WORDS}u;
var<workgroup> sunLitLocal: atomic<u32>;

/// True when the ray from the eye along unit d meets the reference sphere of a non-star frame body the eye is above.
fn discBodyHides(d: vec3f) -> bool {
  for (var i = 0u; i < frame.counts.x; i++) {
    if ((bodyFlags(i) & BODY_FLAG_STAR) != 0u || frame.bodies[i].sunDir.w <= 0.0) { continue; }
    let c = frame.bodies[i].center.xyz;
    let R = frame.bodies[i].center.w;
    if (dot(d, c) <= 0.0) { continue; }
    let cr = cross(d, c);
    if (dot(cr, cr) < R * R) { return true; }
  }
  return false;
}

/// The solar disc against the frame's depth: one point a thread (a Vogel disc of ${DISC_SAMPLES}).
@compute @workgroup_size(${DISC_SAMPLES})
fn disc(@builtin(local_invocation_index) li: u32) {
  let s = frame.sunDir.xyz;
  let rs = frame.sunDir.w;
  if (rs <= 0.0 || frame.counts.w == 0xffffffffu) { return; }
  let a = select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(s.z) > 0.9);
  let e1 = normalize(cross(s, a));
  let e2 = cross(s, e1);
  let r = sqrt((f32(li) + 0.5) / ${DISC_SAMPLES}.0) * rs;
  let phi = f32(li) * 2.39996323;
  let d = normalize(s + (e1 * cos(phi) + e2 * sin(phi)) * tan(r));
  let c = frame.viewProj * vec4f(d, 0.0);
  if (c.w > 0.0) {
    let ndc = c.xy / c.w;
    let uv = vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
    if (all(uv >= vec2f(0.0)) && all(uv < vec2f(1.0))) {
      let size = vec2f(textureDimensions(depthTex));
      let depth = textureLoad(depthTex, vec2i(uv * size), 0);
      atomicAdd(&histogram.bins[DISC], 1u);
      // Seen: the sky, or something near the eye (its distance along the ray from the depth's view distance).
      if (depth == 0.0 || viewZFromDepth(depth) / max(dot(d, frame.cameraForward.xyz), 1e-4) < ${DISC_NEAR_OCCLUDER}.0) {
        atomicAdd(&histogram.bins[DISC + 1u], 1u);
      }
      return;
    }
  }
  atomicAdd(&histogram.bins[DISC + 2u], 1u);
  if (!discBodyHides(d)) { atomicAdd(&histogram.bins[DISC + 3u], 1u); }
}

/// One sampled pixel into the histograms; returns its sunlit share in 1/${SUN_LIT_UNIT} (metered geometry only, else 0).
fn meterPixel(p: vec2u) -> u32 {
  let d = textureLoad(depthTex, p, 0);
  // Absolute luminance in cd/m^2 (the target is pre-exposed).
  let lum = luminance(writeHdr(textureLoad(hdrTex, p, 0).rgb)) / frame.exposure.x;
  if (!(lum >= ${LUMINANCE_FLOOR})) { return 0u; }
  let b = u32(clamp((log2(lum) - (${HISTOGRAM_MIN_LOG2}.0)) / ${HISTOGRAM_RANGE_LOG2}.0 * ${HISTOGRAM_BINS}.0, 0.0, ${HISTOGRAM_BINS - 1}.0));
  if (d == 0.0) {
    // Sky: never metered as lit geometry. Counted apart for what a cabin's windows show of a daylight sky
    // (black space is under the floor; the solar disc and its glare are over the limit).
    if (lum <= ${SKY_METER_MAX}.0) { atomicAdd(&histogram.bins[${2 * HISTOGRAM_BINS}u + b], 1u); }
    return 0u;
  }
  atomicAdd(&histogram.bins[b], 1u);
  if (viewZFromDepth(d) < ${INTERIOR_RANGE}.0) { atomicAdd(&histogram.bins[${HISTOGRAM_BINS}u + b], 1u); }
  return u32(round(saturate(textureLoad(sunLitTex, p, 0).r) * ${SUN_LIT_UNIT}.0));
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32) {
  let size = textureDimensions(hdrTex);
  let p = id.xy * ${STRIDE}u + vec2u(${STRIDE >> 1}u);
  var sunLit = 0u;
  if (p.x < size.x && p.y < size.y) { sunLit = meterPixel(p); }
  if (sunLit > 0u) { atomicAdd(&sunLitLocal, sunLit); }
  workgroupBarrier();
  if (li == 0u) {
    let n = atomicLoad(&sunLitLocal);
    if (n > 0u) { atomicAdd(&histogram.bins[SUN_LIT], n); }
  }
}
`;

/** The disc's counts as read back: points in the frame and of those seen; points outside it and of those seen. */
export interface DiscCounts {
  onScreen: number;
  onScreenSeen: number;
  offScreen: number;
  offScreenSeen: number;
}

/**
 * The share of the solar disc the picture shows, from the meter's counts; null where the depth has nothing to
 * say (no point of the disc in the frame: the reference spheres alone decide, `sunVisibilityAt`, exactly).
 */
export function discVisibilityOf(c: DiscCounts | null): number | null {
  if (!c || c.onScreen <= 0) return null;
  const all = c.onScreen + c.offScreen;
  return all > 0 ? (c.onScreenSeen + c.offScreenSeen) / all : null;
}

/** The disc's counts of several readbacks, summed (null for none). */
export function sumDiscCounts(ring: readonly DiscCounts[]): DiscCounts | null {
  if (ring.length === 0) return null;
  const s: DiscCounts = { onScreen: 0, onScreenSeen: 0, offScreen: 0, offScreenSeen: 0 };
  for (const c of ring) {
    s.onScreen += c.onScreen;
    s.onScreenSeen += c.onScreenSeen;
    s.offScreen += c.offScreen;
    s.offScreenSeen += c.offScreenSeen;
  }
  return s;
}

export class ExposureMeter {
  private readonly layout: GPUBindGroupLayout;
  private readonly pipeline: Tracked<{ histogram: GPUComputePipeline; disc: GPUComputePipeline }>;
  private readonly buffer: GPUBuffer;
  private disc: DiscCounts | null = null;
  /** The last DISC_CYCLE readbacks of the disc's counts (summed into `disc`). */
  private discRing: DiscCounts[] = [];
  private readonly free: GPUBuffer[] = [];
  private inFlight = 0;
  private group: GPUBindGroup | null = null;
  private hdr: GPUTextureView | null = null;
  private depth: GPUTextureView | null = null;
  private sunLitView: GPUTextureView | null = null;
  /** The share of the frame that is sunlit geometry, as the last histogram read back counted it (round picture-stability 3). */
  private sunLitFraction = 0;
  private pendingRead: { buffer: GPUBuffer; samples: number } | null = null;
  /** Reads under way, and the count of restarts: a read started before a restart is dropped when it arrives. */
  private readonly reads = new Set<Promise<void>>();
  private generation = 0;
  private histogram = new Uint32Array(HISTOGRAM_BINS);
  private histogramNear = new Uint32Array(HISTOGRAM_BINS);
  private histogramSky = new Uint32Array(HISTOGRAM_BINS);
  private sampleCount = 1;
  private input: MeterInput | null = null;
  private emitterHeld = 0;
  /** METER2, rule 5: the meter's prior of about a second ago, and whether the light itself is rising. */
  private lightSlow: number | null = null;
  private lightRising = false;
  private result: MeterResult = { targetEv100: 0, litFraction: 0, histogramWeight: 0, evHistogram: 0, evPrior: 0, outsideFraction: 0, evOutside: 0, outsideWeight: 0, sunlitFloor: 0, farLevel: 0, farWeight: 0, incident: 0, incidentEv: 0 };
  private sunVis = 1;

  constructor(
    private readonly ctx: RenderContext,
    shaders: CoreShaderLibrary,
  ) {
    const device = ctx.device;
    this.layout = device.createBindGroupLayout({
      label: 'core.histogram',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'depth' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
      ],
    });
    this.buffer = device.createBuffer({ label: 'core.histogram', size: BUFFER_BYTES, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    // One module, two entry points: the histograms and the solar disc (both created ahead with the core's).
    this.pipeline = shaders.tracked(() => {
      const module = shaders.createModule('core.histogram', HISTOGRAM_CS);
      const layout = device.createPipelineLayout({ bindGroupLayouts: [ctx.frameBindGroupLayout, this.layout] });
      return {
        histogram: device.createComputePipeline({ label: 'core.histogram', layout, compute: { module, entryPoint: 'main' } }),
        disc: device.createComputePipeline({ label: 'core.histogramDisc', layout, compute: { module, entryPoint: 'disc' } }),
      };
    });
  }

  /** The share of the solar disc the last metered picture shows (null: no point of it in the frame). */
  discVisibility(): number | null {
    return discVisibilityOf(this.disc);
  }

  /** The stage's tracked pipelines, for `shaders.warm`. */
  pipelines(): Tracked<unknown>[] {
    return [this.pipeline];
  }

  /** Target EV100 for this frame from the most recent histogram that has been read back. */
  evaluate(input: Omit<MeterInput, 'histogram' | 'histogramNear' | 'histogramSky' | 'sampleCount' | 'emitterHeldSeconds' | 'sunLitFraction'>, dt = 0): MeterResult {
    this.sunVis = input.sunVisibility;
    // How long a small emitter has stood in the frame (METER2, rule 3): it earns the exposure by lasting, and
    // loses what it earned at the same rate while it is gone (a train of pulses earns nothing).
    const small = smallEmitterInFrame(input.emissive);
    this.emitterHeld = small ? this.emitterHeld + Math.max(0, dt) : Math.max(0, this.emitterHeld - Math.max(0, dt));
    this.input = { ...input, emitterHeldSeconds: this.emitterHeld, histogram: this.histogram, histogramNear: this.histogramNear, histogramSky: this.histogramSky, sampleCount: this.sampleCount, sunLitFraction: this.sunLitFraction };
    this.result = meterExposure(this.input);
    // Whether the light itself is rising (METER2, rule 5): then the exposure follows it as it always did.
    const light = lightRises(this.lightSlow, this.result.evPrior, dt);
    this.lightSlow = light.slow;
    this.lightRising = light.rising;
    return this.result;
  }

  /**
   * A copy of what the last evaluation metered (the three histograms as plain arrays): with it the meter's
   * rules can be replayed outside the page (`meterExposure(input)`), on a recorded scene.
   */
  inputSnapshot(): MeterInput | null {
    const m = this.input;
    if (!m) return null;
    return { ...m, emissive: m.emissive ? m.emissive.map((e) => ({ ...e })) : undefined, histogram: Array.from(m.histogram), histogramNear: Array.from(m.histogramNear), ...(m.histogramSky ? { histogramSky: Array.from(m.histogramSky) } : {}) } as MeterInput;
  }

  /** The temporal sequences start again (a frame-exact capture): what a small emitter has earned by lasting is forgotten. */
  restartEmitterHold(): void {
    this.emitterHeld = 0;
    this.lightSlow = null;
    this.lightRising = false;
  }

  /** The exposure a step on: with look 2, in exterior and map views, it stops down slowly unless the light itself rises (METER2, rule 5). */
  adapt(current: number, target: number, dt: number): number {
    const m = this.input;
    if (!m || (m.look ?? DEFAULT_LOOK) === 1 || m.kind === 'interior' || this.lightRising) return adaptEv100(current, target, dt);
    return adaptEv100StoppingDownSlowly(current, target, dt);
  }

  /** The same within CUT_ADAPT_SECONDS of a cut between views (request cockpit-14). */
  adaptAfterCut(current: number, target: number, dt: number): number {
    return adaptEv100Cut(current, target, dt);
  }

  last(): MeterResult {
    return this.result;
  }

  lastSunVisibility(): number {
    return this.sunVis;
  }

  /**
   * `sunLit`: the lighting's sunlit share of each pixel ('scene.sunLit', lighting/deferred.ts SUN_LIT_FORMAT); `disc`
   * false leaves the test of the solar disc out (the perf A/B's switch `meterDisc`: its counts then stay as last read).
   */
  run(encoder: GPUCommandEncoder, frame: FrameContext, perf: Perf, frameGroup: GPUBindGroup, hdr: GPUTextureView, depth: GPUTextureView, sunLit: GPUTextureView, disc = true): void {
    const device = this.ctx.device;
    if (!this.group || hdr !== this.hdr || depth !== this.depth || sunLit !== this.sunLitView) {
      this.hdr = hdr;
      this.depth = depth;
      this.sunLitView = sunLit;
      this.group = device.createBindGroup({
        label: 'core.histogram',
        layout: this.layout,
        entries: [
          { binding: 0, resource: { buffer: this.buffer } },
          { binding: 1, resource: hdr },
          { binding: 2, resource: depth },
          { binding: 3, resource: sunLit },
        ],
      });
    }
    const gx = Math.ceil(frame.renderSize[0] / STRIDE);
    const gy = Math.ceil(frame.renderSize[1] / STRIDE);
    encoder.clearBuffer(this.buffer);
    const pipelines = this.pipeline.get();
    const pass = encoder.beginComputePass({ label: 'histogram', timestampWrites: perf.gpuPass('core.histogram') });
    pass.setPipeline(pipelines.histogram);
    pass.setBindGroup(0, frameGroup);
    pass.setBindGroup(1, this.group);
    pass.dispatchWorkgroups(Math.ceil(gx / 8), Math.ceil(gy / 8));
    if (disc) {
      pass.setPipeline(pipelines.disc);
      pass.dispatchWorkgroups(1);
    }
    pass.end();
    if (this.inFlight < 3) {
      const buffer = this.free.pop() ?? device.createBuffer({ label: 'core.histogramRead', size: BUFFER_BYTES, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      encoder.copyBufferToBuffer(this.buffer, 0, buffer, 0, BUFFER_BYTES);
      this.pendingRead = { buffer, samples: Math.floor((frame.renderSize[0] + STRIDE - (STRIDE >> 1) - 1) / STRIDE) * Math.floor((frame.renderSize[1] + STRIDE - (STRIDE >> 1) - 1) / STRIDE) };
    }
  }

  /** Call after queue.submit(): starts the asynchronous read of this frame's histogram. */
  afterSubmit(): void {
    const read = this.pendingRead;
    if (!read) return;
    this.pendingRead = null;
    this.inFlight++;
    const generation = this.generation;
    const done = read.buffer.mapAsync(GPUMapMode.READ).then(
      () => {
        const data = new Uint32Array(read.buffer.getMappedRange().slice(0));
        read.buffer.unmap();
        this.free.push(read.buffer);
        this.inFlight--;
        if (generation !== this.generation) return;
        this.histogram = data.subarray(0, HISTOGRAM_BINS);
        this.histogramNear = data.subarray(HISTOGRAM_BINS, 2 * HISTOGRAM_BINS);
        this.histogramSky = data.subarray(2 * HISTOGRAM_BINS, 3 * HISTOGRAM_BINS);
        this.sampleCount = Math.max(1, read.samples);
        const d = SECTIONS * HISTOGRAM_BINS;
        this.discRing.push({ onScreen: data[d]!, onScreenSeen: data[d + 1]!, offScreen: data[d + 2]!, offScreenSeen: data[d + 3]! });
        if (this.discRing.length > DISC_CYCLE) this.discRing.shift();
        this.disc = sumDiscCounts(this.discRing);
        this.sunLitFraction = data[d + DISC_WORDS]! / SUN_LIT_UNIT / this.sampleCount;
      },
      () => {
        this.inFlight--;
      },
    );
    this.reads.add(done);
    void done.then(() => this.reads.delete(done));
  }

  /**
   * Forget what was metered (frame-exact capture, CoreRenderer.renderExact): the next evaluation has no
   * histogram, which is the prior alone, and a read that is still under way is dropped when it arrives.
   */
  restart(): void {
    this.generation++;
    this.histogram = new Uint32Array(HISTOGRAM_BINS);
    this.histogramNear = new Uint32Array(HISTOGRAM_BINS);
    this.histogramSky = new Uint32Array(HISTOGRAM_BINS);
    this.sampleCount = 1;
    this.sunLitFraction = 0;
    this.disc = null;
    this.discRing = [];
  }

  /** Resolves when every read started so far has arrived: the next evaluation sees the last submitted frame. */
  settled(): Promise<void> {
    return Promise.all([...this.reads]).then(() => undefined);
  }
}
