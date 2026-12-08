/**
 * The giants feature (planet-render round 1; ARCHITECTURE 18.6 as amended on 2026-12-08): the DECK of every frame
 * body without a surface (`surface: 'none'`) whose render data names a cloud-top map, drawn INTO THE G-BUFFER as
 * the body's ellipsoid (the frame's one lighting lights it like the ground; its shell is the atmosphere feature's),
 * and the RINGS of a body whose render data has a ring section, drawn as a transparent annulus with the planet's
 * shadow on it. Nothing names a body: the bodies differ by data only (data.ts).
 *
 * Frame:
 *   prepare           start loading a frame giant's data the first time it is a frame body; write its uniforms;
 *                     upload its map in bands under the frame's byte budget (RENDER_API 10.1, takeUploadBytes),
 *                     then its mip levels one a frame; the deck shows its disc-mean colour until the map is whole
 *   drawGBuffer       the deck: one quad over its bounding cone, ray-traced per pixel (shaders.ts)
 *   drawTransparent   the rings
 *
 * The rings' shadow ON the planet (and on a moon or a craft) is not drawn here: it belongs in the frame's sun
 * visibility (the render core's; docs/requests, planet-render round 1).
 */
import type { BodyDef } from '@/core/contracts/defs';
import { RENDER_FORMATS, type FrameContext, type RenderContext, type RenderFeature } from '@/core/contracts/render';
import { mat3, quat, v3, type Vec3 } from '@/core/math';
import { cameraBasis, coreOf, createSceneBindings, mipCount, type CoreApi, type SceneBindings, type Tracked } from '@/render/core';
import { giantDataOf, mapOf, ringOf, type GiantData, type MapDescriptor } from './data';
import { halfTexels, ringMips } from './rings';
import { boundingRadius, cameraInSphereSpace, spheroidOf, type Spheroid } from './ellipsoid';
import { flowBounds, flowPhases, FLOW_LAT_ROWS, zonalRates } from './flow';
import { HISTOGRAM_TOP, type MapStats, type MapWorkerReply, type MapWorkerRequest } from './mapStats';
import { CENTRE_BAND_DEG, deckNormalisation, EMPTY_SHELL, shellColumns, type DeckNormalisation } from './photometry';
import { DECK_UNIFORM_FLOATS, DECK_WGSL, RING_UNIFORM_FLOATS, RING_WGSL } from './shaders';

export interface GiantsFeatureOptions {
  /** Feature id (prefix of its passes) and order within each hook. */
  id?: string;
  order?: number;
  /** Where the definitions' files are served (the map descriptors `<defsUrl>/render/<id>.maps.json`); default '/defs'. */
  defsUrl?: string;
  /** Where the maps under data/defs/render are served, as the base of the descriptors' paths (`<mapsUrl>/render/<path>`); default `defsUrl`. */
  mapsUrl?: string;
  /**
   * The rings filtered over each pixel's footprint (the default) or, false, sampled at the strip's full resolution
   * with hard edges as round 1 drew them: an A/B switch for pictures and measures (the giants lab's `ringFilter=0`).
   */
  ringFilter?: boolean;
}

export interface GiantStatus {
  bodyId: string;
  state: 'loading' | 'uploading' | 'ready' | 'error';
  error: string | null;
  /** The load normalisation (photometry.ts) and the map's measures it came from. */
  normalisation: (DeckNormalisation & { discMean: [number, number, number]; areaMean: [number, number, number] }) | null;
  /** The flow's period (s) and bounds (deg): the largest displacement of a point and shear between latitudes. */
  flow: { periodS: number; maxShiftDeg: number; maxShearDeg: number } | null;
  /** Bytes of the body's textures in video memory (the map with its mips, the ring strip). */
  vramBytes: number;
  /** Bytes written by this feature for the body so far, all counted in the frame's upload budget. */
  uploadedBytes: number;
  rings: boolean;
}

export interface GiantsFeature extends RenderFeature {
  status(): GiantStatus[];
  /** The spheroid of a body as the deck draws it (tests: the outline of the limb). */
  spheroid(bodyId: string): Spheroid | null;
}

interface MapUpload {
  texture: GPUTexture;
  width: number;
  height: number;
  bitmap: ImageBitmap | null;
  rowsDone: number;
  levelsDone: number;
  levels: number;
}

/** The ring strip on the GPU: rgba16float, its premultiplied mip chain along the radius (rings.ts). */
interface RingStrip {
  texture: GPUTexture;
  width: number;
  /** The levels as half-float texels, written one after another under the frame's byte budget. */
  levels: Uint16Array<ArrayBuffer>[];
  levelsDone: number;
}

interface Giant {
  id: string;
  state: GiantStatus['state'];
  error: string | null;
  data: GiantData | null;
  spheroid: Spheroid;
  rates: Float64Array | null;
  periodS: number;
  stats: MapStats | null;
  norm: DeckNormalisation | null;
  map: MapUpload | null;
  ring: { inner: number; outer: number; scale: number; strip: RingStrip; phase: GiantData['rings'] } | null;
  uploaded: number;
  deckBuffer: GPUBuffer;
  deckData: Float32Array<ArrayBuffer>;
  deckGroup: GPUBindGroup | null;
  ringBuffer: GPUBuffer;
  ringData: Float32Array<ArrayBuffer>;
  ringGroup: GPUBindGroup | null;
  ringGroupVersion: number;
  /** This frame: draw the deck / the rings. */
  drawDeck: boolean;
  drawRings: boolean;
}

const BAND_ROWS = [128, 32, 8];

export function createGiantsFeature(options: GiantsFeatureOptions = {}): GiantsFeature {
  const id = options.id ?? 'giants';
  const defsUrl = options.defsUrl ?? '/defs';
  const mapsUrl = options.mapsUrl ?? defsUrl;
  const ringFilter = options.ringFilter ?? true;
  let ctx: RenderContext;
  let core: CoreApi;
  let device: GPUDevice;
  let deckLayout: GPUBindGroupLayout;
  let ringLayout: GPUBindGroupLayout;
  let deckPipeline: Tracked<GPURenderPipeline>;
  let ringPipeline: Tracked<GPURenderPipeline>;
  let ringScene: SceneBindings;
  let mapSampler: GPUSampler;
  let worker: Worker | null = null;
  let nextRequest = 1;
  const waiting = new Map<number, (r: MapWorkerReply) => void>();
  const giants = new Map<string, Giant>();
  let frameGiants: Giant[] = [];

  const fail = (g: Giant, message: string): void => {
    if (g.state === 'error') return;
    g.state = 'error';
    g.error = message;
    core.reportError(`${id}: ${g.id}: ${message}`);
  };

  const fetchJson = async (path: string): Promise<unknown> => {
    const res = await fetch(`${defsUrl}/${path}`);
    if (!res.ok) throw new Error(`${defsUrl}/${path}: HTTP ${res.status}`);
    return res.json() as Promise<unknown>;
  };

  const ask = (url: string, measure: boolean, row: boolean, meanColor: [number, number, number] = [1, 1, 1]): Promise<MapWorkerReply> => {
    worker ??= new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module', name: `${id}-maps` });
    worker.onmessage = (e: MessageEvent<MapWorkerReply>) => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      done?.(e.data);
    };
    const request: MapWorkerRequest = { id: nextRequest++, url, measure, row, centreBandDeg: CENTRE_BAND_DEG, meanColor };
    return new Promise((resolve, reject) => {
      waiting.set(request.id, (r) => ('error' in r ? reject(new Error(r.error)) : resolve(r)));
      worker!.postMessage(request);
    });
  };
  const decode = async (url: string, measure: boolean, meanColor?: [number, number, number]): Promise<{ bitmap: ImageBitmap; stats: MapStats | null }> => {
    const r = await ask(url, measure, false, meanColor);
    if (!('bitmap' in r)) throw new Error(`${url}: the map worker answered without an image`);
    return { bitmap: r.bitmap, stats: r.stats };
  };
  const decodeRow = async (url: string): Promise<{ row: Uint8Array; width: number }> => {
    const r = await ask(url, false, true);
    if (!('row' in r)) throw new Error(`${url}: the map worker answered without the strip's texels`);
    return { row: r.row, width: r.width };
  };

  /** One frame's work on the ring strip: its levels, whole, while the frame's byte budget lasts. True when all are written. */
  const stepRing = (g: Giant, s: RingStrip, label: string): boolean => {
    while (s.levelsDone < s.levels.length) {
      const level = s.levels[s.levelsDone]!;
      if (!core.meshes.takeUploadBytes(level.byteLength, label)) return false;
      const width = level.length / 4;
      device.queue.writeTexture({ texture: s.texture, mipLevel: s.levelsDone }, level, { bytesPerRow: width * 8 }, [width, 1]);
      g.uploaded += level.byteLength;
      s.levelsDone++;
    }
    return true;
  };

  const makeUpload = (label: string, bitmap: ImageBitmap, mips: boolean): MapUpload => {
    const levels = mips ? mipCount(bitmap.width, bitmap.height) : 1;
    const texture = core.createTextureChecked({
      label,
      format: 'rgba8unorm-srgb',
      size: [bitmap.width, bitmap.height],
      mipLevelCount: levels,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    return { texture, width: bitmap.width, height: bitmap.height, bitmap, rowsDone: 0, levelsDone: 0, levels };
  };

  /** One frame's work on an upload: bands of level 0 within what the frame's byte budget leaves, then one mip level. True when whole. */
  const stepUpload = (g: Giant, u: MapUpload, label: string): boolean => {
    if (u.bitmap) {
      for (const rows of BAND_ROWS) {
        while (u.rowsDone < u.height) {
          const n = Math.min(rows, u.height - u.rowsDone);
          const bytes = n * u.width * 4;
          if (!core.meshes.takeUploadBytes(bytes, label)) break;
          device.queue.copyExternalImageToTexture({ source: u.bitmap, origin: [0, u.rowsDone] }, { texture: u.texture, origin: [0, u.rowsDone, 0] }, [u.width, n]);
          u.rowsDone += n;
          g.uploaded += bytes;
        }
        if (u.rowsDone >= u.height) break;
      }
      if (u.rowsDone < u.height) return false;
      u.bitmap.close();
      u.bitmap = null;
      u.levelsDone = 1;
      return u.levels === 1;
    }
    if (u.levelsDone < u.levels) {
      core.mips.generateLevel(u.texture, u.levelsDone);
      u.levelsDone++;
    }
    return u.levelsDone >= u.levels;
  };

  const load = async (g: Giant, def: BodyDef): Promise<void> => {
    const data = giantDataOf(def);
    g.data = data;
    g.rates = zonalRates(data.deck.zonalWind, g.spheroid.a, g.spheroid.c);
    g.periodS = data.deck.flowPeriodHours * 3600;
    const mapsFile = `render/${data.deck.maps}`;
    const map: MapDescriptor = mapOf(await fetchJson(mapsFile), mapsFile, data.deck.map, 'equirect');
    let ringStrip: { desc: MapDescriptor; file: string } | null = null;
    if (data.rings) {
      const ringFile = `render/${data.rings.maps}`;
      ringStrip = { desc: mapOf(await fetchJson(ringFile), ringFile, data.rings.map, 'radial'), file: ringFile };
    }
    const decoded = await decode(`${mapsUrl}/render/${map.path}`, true, def.render.meanColor);
    if (decoded.bitmap.width !== map.width || decoded.bitmap.height !== map.height) {
      throw new Error(`${map.path} is ${decoded.bitmap.width} x ${decoded.bitmap.height}, its descriptor says ${map.width} x ${map.height}`);
    }
    const stats = decoded.stats!;
    g.stats = stats;
    const atm = def.render.atmosphere;
    g.norm = deckNormalisation(data.deck.photometry, { top: HISTOGRAM_TOP, balance: stats.balance, centreArea: stats.centreArea, centreSums: stats.centreSums, wholeArea: stats.wholeArea }, atm ? shellColumns(atm) : EMPTY_SHELL);
    g.map = makeUpload(`${id}.map.${g.id}`, decoded.bitmap, true);
    if (ringStrip && data.rings) {
      const geometry = ringOf(def, ringStrip.desc, ringStrip.file);
      const strip = await decodeRow(`${mapsUrl}/render/${ringStrip.desc.path}`);
      const levels = ringMips(strip.row, strip.width).map(halfTexels);
      const texture = core.createTextureChecked({
        label: `${id}.rings.${g.id}`,
        format: 'rgba16float',
        size: [strip.width, 1],
        mipLevelCount: levels.length,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      g.ring = { inner: geometry.innerRadius, outer: geometry.outerRadius, scale: geometry.opticalDepthScale, strip: { texture, width: strip.width, levels, levelsDone: 0 }, phase: data.rings };
    }
    g.state = 'uploading';
  };

  const giantOf = (def: BodyDef): Giant => {
    let g = giants.get(def.id);
    if (g) return g;
    g = {
      id: def.id,
      state: 'loading',
      error: null,
      data: null,
      spheroid: spheroidOf(def),
      rates: null,
      periodS: 0,
      stats: null,
      norm: null,
      map: null,
      ring: null,
      uploaded: 0,
      deckBuffer: device.createBuffer({ label: `${id}.deck.${def.id}`, size: DECK_UNIFORM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
      deckData: new Float32Array(DECK_UNIFORM_FLOATS),
      deckGroup: null,
      ringBuffer: device.createBuffer({ label: `${id}.rings.${def.id}`, size: RING_UNIFORM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
      ringData: new Float32Array(RING_UNIFORM_FLOATS),
      ringGroup: null,
      ringGroupVersion: -1,
      drawDeck: false,
      drawRings: false,
    };
    giants.set(def.id, g);
    const giant = g;
    load(giant, def).catch((err: unknown) => fail(giant, err instanceof Error ? err.message : String(err)));
    return g;
  };

  /** Write the deck's uniforms for this frame; false when the deck is not in view. */
  const writeDeck = (g: Giant, frame: FrameContext, index: number, mapWhole: boolean): boolean => {
    const pose = frame.bodies[index]!;
    const s = g.spheroid;
    const dist = v3.len(pose.centerRelCam);
    const bound = boundingRadius(s);
    const dir = v3.scale(pose.centerRelCam, 1 / dist);
    const basis = cameraBasis(frame.camera);
    const tanY = Math.tan(frame.camera.fovY / 2);
    const tanX = (tanY * frame.renderSize[0]) / frame.renderSize[1];
    const halfDiag = Math.atan(Math.hypot(tanX, tanY));
    const alpha = dist > bound ? Math.asin(bound / dist) : Math.PI;
    const offAxis = Math.acos(Math.max(-1, Math.min(1, v3.dot(dir, basis.forward))));
    if (offAxis > halfDiag + alpha + 0.01) return false;
    // A quad across the cone, or the whole frame where the cone is wide or far off the axis.
    const whole = alpha > 0.9 || offAxis > 1.0;
    const helper = Math.abs(dir.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    const e1 = v3.normalize(v3.cross(dir, helper));
    const e2 = v3.cross(dir, e1);
    const cam = cameraInSphereSpace(pose, s);
    const flow = flowPhases(frame.snapshot.ut, g.periodS);
    const d = g.deckData;
    const k = g.norm!.rgbFactor;
    d.set([index, g.map!.width, 0, mapWhole ? 1 : 0], 0);
    d.set([k[0], k[1], k[2], 0], 48);
    d.set([g.norm!.knee, g.norm!.ceiling, 0, 0], 52);
    d.set([s.R / s.a, s.R / s.c, s.R, s.a], 4);
    d.set([cam.up.x, cam.up.y, cam.up.z, cam.distance], 8);
    d.set([cam.altitude, flow.weight[0], flow.shift[0], flow.shift[1]], 12);
    d.set([dir.x, dir.y, dir.z, whole ? 0 : Math.tan(alpha) * 1.02], 16);
    d.set([e1.x, e1.y, e1.z, 0], 20);
    d.set([e2.x, e2.y, e2.z, 0], 24);
    const mean = g.stats!.discMean;
    d.set([mean[0], mean[1], mean[2], 0], 28);
    // prev = Rp R^T (p - c) + cp = p + (Rp R^T - I) p + (cp - Rp R^T c), in float64 (as the lab planet does).
    const m = mat3.mul(mat3.fromQuat(pose.prevQFixedToRoot), mat3.transpose(mat3.fromQuat(pose.qFixedToRoot)));
    const t = v3.sub(pose.prevCenterRelCam, mat3.mulVec(m, pose.centerRelCam));
    const dm = mat3.fromQuat(quat.mul(pose.prevQFixedToRoot, quat.conj(pose.qFixedToRoot)));
    d.set([dm[0]! - 1, dm[1]!, dm[2]!, 0], 32);
    d.set([dm[3]!, dm[4]! - 1, dm[5]!, 0], 36);
    d.set([dm[6]!, dm[7]!, dm[8]! - 1, 0], 40);
    d.set([t.x, t.y, t.z, 0], 44);
    const rates = g.rates!;
    for (let i = 0; i < FLOW_LAT_ROWS; i++) d[56 + i] = rates[i]!;
    device.queue.writeBuffer(g.deckBuffer, 0, d);
    if (!g.deckGroup) {
      g.deckGroup = device.createBindGroup({
        label: `${id}.deck.${g.id}`,
        layout: deckLayout,
        entries: [
          { binding: 0, resource: { buffer: g.deckBuffer } },
          { binding: 1, resource: g.map!.texture.createView() },
          { binding: 2, resource: mapSampler },
        ],
      });
    }
    return true;
  };

  const writeRings = (g: Giant, frame: FrameContext, index: number): void => {
    const pose = frame.bodies[index]!;
    const r = g.ring!;
    const s = g.spheroid;
    const x = quat.rotate(pose.qFixedToRoot, { x: 1, y: 0, z: 0 });
    const y = quat.rotate(pose.qFixedToRoot, { x: 0, y: 1, z: 0 });
    const z = quat.rotate(pose.qFixedToRoot, { x: 0, y: 0, z: 1 });
    const c: Vec3 = pose.centerRelCam;
    const phase = r.phase!.phase;
    g.ringData.set([index, r.inner, r.outer, r.scale, c.x, c.y, c.z, 0, x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, s.R / s.a, s.R / s.c, s.R, 0, phase.backwardG, phase.forwardG, phase.forwardShare, 0, r.strip.width, r.strip.levels.length - 1, ringFilter ? 1 : 0, 0]);
    device.queue.writeBuffer(g.ringBuffer, 0, g.ringData);
    const version = ringScene.version();
    if (!g.ringGroup || g.ringGroupVersion !== version) {
      g.ringGroupVersion = version;
      g.ringGroup = device.createBindGroup({
        label: `${id}.rings.${g.id}`,
        layout: ringLayout,
        entries: [{ binding: 0, resource: { buffer: g.ringBuffer } }, { binding: 1, resource: r.strip.texture.createView() }, ...ringScene.entries()],
      });
    }
  };

  const feature: GiantsFeature = {
    id,
    order: options.order ?? 0,

    async init(c) {
      ctx = c;
      core = coreOf(c);
      device = c.device;
      mapSampler = device.createSampler({
        label: `${id}.map`,
        addressModeU: 'repeat',
        addressModeV: 'clamp-to-edge',
        magFilter: 'linear',
        minFilter: 'linear',
        mipmapFilter: 'linear',
        maxAnisotropy: 8,
      });
      deckLayout = device.createBindGroupLayout({
        label: `${id}.deck`,
        entries: [
          { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        ],
      });
      ringScene = createSceneBindings(c, 1, 2, ['transparency']);
      ringLayout = device.createBindGroupLayout({
        label: `${id}.rings`,
        entries: [
          { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          ...ringScene.layoutEntries,
        ],
      });
      const gbufferTargets: GPUColorTargetState[] = [
        { format: RENDER_FORMATS.gbufferAlbedo },
        { format: RENDER_FORMATS.gbufferNormal },
        { format: RENDER_FORMATS.gbufferMaterial },
        { format: RENDER_FORMATS.gbufferVelocity },
        { format: RENDER_FORMATS.gbufferExtra },
        { format: RENDER_FORMATS.hdr },
      ];
      deckPipeline = core.shaders.tracked(() => {
        const module = core.shaders.createModule(`${id}.deck`, DECK_WGSL);
        return device.createRenderPipeline({
          label: `${id}.deck`,
          layout: device.createPipelineLayout({ label: `${id}.deck`, bindGroupLayouts: [c.frameBindGroupLayout, deckLayout] }),
          vertex: { module, entryPoint: 'vs' },
          fragment: { module, entryPoint: 'fs', targets: gbufferTargets },
          primitive: { topology: 'triangle-strip', cullMode: 'none' },
          depthStencil: { format: RENDER_FORMATS.depth, depthWriteEnabled: true, depthCompare: 'greater' },
        });
      });
      ringPipeline = core.shaders.tracked(() => {
        const module = core.shaders.createModule(`${id}.rings`, RING_WGSL(ringScene.wgsl));
        return device.createRenderPipeline({
          label: `${id}.rings`,
          layout: device.createPipelineLayout({ label: `${id}.rings`, bindGroupLayouts: [c.frameBindGroupLayout, ringLayout] }),
          vertex: { module, entryPoint: 'vs' },
          fragment: {
            module,
            entryPoint: 'fs',
            targets: [{ format: RENDER_FORMATS.hdr, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } } }],
          },
          primitive: { topology: 'triangle-strip', cullMode: 'none' },
          depthStencil: { format: RENDER_FORMATS.depth, depthWriteEnabled: false, depthCompare: 'greater-equal' },
        });
      });
      await core.shaders.warm([deckPipeline, ringPipeline]);
    },

    prepare(frame) {
      frameGiants = [];
      for (let i = 0; i < frame.bodies.length; i++) {
        const def = ctx.defs.bodies[frame.bodies[i]!.id];
        if (!def || def.surface !== 'none') continue;
        const g = giantOf(def);
        g.drawDeck = false;
        g.drawRings = false;
        frameGiants.push(g);
        if (g.state !== 'uploading' && g.state !== 'ready') continue;
        let whole = stepUpload(g, g.map!, `${id}.map.${g.id}`);
        if (g.ring) whole = stepRing(g, g.ring.strip, `${id}.rings.${g.id}`) && whole;
        if (whole) g.state = 'ready';
        g.drawDeck = writeDeck(g, frame, i, g.map!.levelsDone >= g.map!.levels);
        if (g.ring && g.ring.strip.levelsDone >= g.ring.strip.levels.length) {
          writeRings(g, frame, i);
          g.drawRings = true;
        }
      }
    },

    drawGBuffer(_frame, pass) {
      let set = false;
      for (const g of frameGiants) {
        if (!g.drawDeck || !g.deckGroup) continue;
        if (!set) {
          pass.setPipeline(deckPipeline.get());
          set = true;
        }
        pass.setBindGroup(1, g.deckGroup);
        pass.draw(4);
      }
    },

    drawTransparent(_frame, pass) {
      let set = false;
      for (const g of frameGiants) {
        if (!g.drawRings || !g.ringGroup) continue;
        if (!set) {
          pass.setPipeline(ringPipeline.get());
          set = true;
        }
        pass.setBindGroup(1, g.ringGroup);
        pass.draw(4);
      }
    },

    isIdle() {
      return frameGiants.every((g) => g.state === 'ready' || g.state === 'error');
    },

    dispose() {
      for (const g of giants.values()) {
        g.map?.texture.destroy();
        g.ring?.strip.texture.destroy();
        g.deckBuffer.destroy();
        g.ringBuffer.destroy();
      }
      worker?.terminate();
    },

    status() {
      return [...giants.values()].map((g) => {
        const bounds = g.rates ? flowBounds(g.rates, g.periodS) : null;
        const mapBytes = g.map ? Math.round((g.map.width * g.map.height * 4 * 4) / 3) : 0;
        return {
          bodyId: g.id,
          state: g.state,
          error: g.error,
          normalisation: g.norm && g.stats ? { ...g.norm, discMean: g.stats.discMean, areaMean: g.stats.areaMean } : null,
          flow: bounds ? { periodS: g.periodS, maxShiftDeg: (bounds.maxShiftRad * 180) / Math.PI, maxShearDeg: (bounds.maxShearRad * 180) / Math.PI } : null,
          vramBytes: mapBytes + (g.ring ? g.ring.strip.levels.reduce((a, l) => a + l.byteLength, 0) : 0),
          uploadedBytes: g.uploaded,
          rings: g.ring !== null,
        };
      });
    },

    spheroid(bodyId) {
      const def = ctx.defs.bodies[bodyId];
      return def ? spheroidOf(def) : null;
    },
  };
  return feature;
}
