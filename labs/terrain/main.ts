/**
 * Terrain lab: the terrain feature alone (plus the lab stand-ins of labKit.ts) on the FakeSim.
 *
 * Query string, in addition to the lab app's own (scene=, body= / lat= / lon= / alt= / heading= / pitch=,
 * orbit= / target=, fov=, ev=, perf=features, scale=, governor=off, deterministic=1, paused=1):
 *   agl=<m>                 with body=...: place the eye this far above the GROUND (alt= is above the datum)
 *   sun=<az>,<el>           sun azimuth / elevation (deg) at the camera's site (body= or target=site:)
 *   subsolar=<lat>,<lon>    sub-solar point on the camera's body (deg, body-fixed)
 *   sky=<lux>               stand-in sky illuminance at zenith sun on bodies with an atmosphere (default 16000; 0 = none)
 *   magenta=1               magenta behind the body silhouette (holes and cracks); silhouette=<m> radius offset
 *   nearfield=<start>,<end> publish 'ocean.nearField' for the camera's body
 *   workers=<n>             tile workers (default 6 in the lab)   delay=<ms> artificial streaming delay
 *   cover=0                 no ground cover (tussocks, shrubs, trees, loose stones)
 *   rocks=0                 no rock field                          ballast=<iterations> GPU ballast pass
 *   morph=0                 geomorphing and fade-ins off (control experiment of the pop detector)
 *   hud=0                   no text overlay
 *   p.<body>.<key>=<n>      override a tunable of data/defs/render/<body>.surface.json (A/B comparisons)
 *   coverkinds=<ids>        draw only these kinds of ground cover; covershadow=0: the cover casts no shadow;
 *   leaftest=0              leaf sprays drawn whole; casters=0: terrain, rocks and cover cast no sun shadow
 *   source=pack&packs=<url> stream from packs (the pack list at <url>, e.g. the local stack's /packs.json) instead
 *                           of the plain files under /tiles; opfs=<bytes> puts the OPFS cache in front
 *
 * window.__terrain is the handle for specs.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { LocalSession } from '@/core/contracts/session';
import { layerHasTile, TILE_LAYER, type TileSourceSpec } from '@/core/contracts/terrain';
import { homeBodyId } from '@/core/defs/home';
import { dirToLatLon, latLonToDir, tileUvToDir, type TileKey } from '@/core/geo/cubeSphere';
import { decodeTileFile } from '@/core/geo/tileCodec';
import { createFakeSim, type FakeScene } from '@/core/fakes/fakeSim';
import { DEG, quat, v3 } from '@/core/math';
import { createLabApp, type LabApp } from '@/render/core/lab';
import { createTerrainFeature, type TerrainDebug, type TerrainFeature } from '@/render/terrain';
import { createTerrainProvider, type TerrainAuthority } from '@/terrain';
import { createTileSource } from '@/terrain/tileSource';
import { createBallast, createMagentaBackground, createNearFieldPublisher, createSkyStandIn, withSun, type SunSpec } from './labKit';

export interface TerrainLab {
  debug: TerrainDebug;
  provider: TerrainAuthority;
  /** Ground height (m above the reference radius) of the collision surface at a point; loads the data first. */
  groundHeight(bodyId: string, latDeg: number, lonDeg: number): Promise<number>;
  /** Place the camera on a body: `height` above the ground (agl = true) or above the datum. */
  placeCamera(bodyId: string, latDeg: number, lonDeg: number, height: number, headingDeg: number, pitchDeg: number, agl?: boolean): Promise<void>;
  setSun(spec: SunSpec): void;
  setNearField(v: { bodyId: string; fadeStart: number; fadeEnd: number } | null): void;
  setBallast(iterations: number): void;
  ballast(): number;
  /** Latitude and longitude (deg, body-fixed) of the point of a body under the camera. */
  cameraSubPoint(bodyId: string): { latDeg: number; lonDeg: number };
  /** The point of a body under the active vessel, and the vessel's height above the body's reference radius (m). */
  vesselSubPoint(bodyId: string): { latDeg: number; lonDeg: number; altitude: number };
  /** Copy the canvas (as presented this frame) into a 2-D canvas of the given size and return its RGBA bytes. Call right after renderFrame(). */
  grab(width: number, height: number): Uint8ClampedArray;
  /**
   * Reference decode of a tile's image data by paths the renderer does not use: the albedo through an
   * <img> element and a 2-D canvas (sRGB bytes), the water mask and land cover through tileCodec.
   */
  referenceTile(bodyId: string, key: TileKey): Promise<{ albedo: Uint8ClampedArray; watermask: Uint8Array | null; landcover: Uint8Array | null }>;
  /**
   * Compare GPU vertex heights of READY tiles of the body's deepest render level around a point with the
   * height authority's collision surface at the same vertices: `samples` vertices spread over the tiles.
   */
  surfaceMatch(bodyId: string, latDeg: number, lonDeg: number, samples: number): Promise<{ tiles: number; samples: number; maxAbs: number; rms: number }>;
  /** Altitude above the reference radius (m) of whatever 'scene.depth' holds at a pixel of the internal render target (NaN = sky). */
  probeAltitude(bodyId: string, px: number, py: number): Promise<number>;
  /**
   * Fly a scripted camera path over a point with the loop stopped, one rendered frame per step (waiting
   * for the next animation frame in between, so streaming runs in real time): the height falls (or rises)
   * exponentially from `from` to `to`.
   *
   * Every frame is taken from the canvas as presented (after the temporal filter and the tonemapper, at
   * half the canvas resolution) and compared with the previous one pixel by pixel (mean of the RGB
   * differences, 8-bit levels). Returned: the mean absolute difference per frame over the whole image, and
   * per frame and block of a 16 x 9 grid (`blocks`, frames x 144), plus the streaming queue and the deepest
   * level per frame. (Read back before the temporal filter, every high-contrast edge hops a whole pixel at
   * a time and drowns the measurement: the horizon alone changes its block by 3-5 levels every few frames.)
   */
  flyPath(spec: PathSpec): Promise<PathResult>;
  /**
   * Fly a camera OVER THE GROUND with the loop stopped, one rendered frame per animation frame (streaming, the
   * rock field's gathering and the material layers run in real time, as in a flight): along a heading at a
   * ground speed that changes linearly from `speedFrom` to `speedTo`, the height above the ground UNDER THE
   * CAMERA falling (or rising) exponentially. Nothing is compared: every frame's counts of what the terrain
   * still waits for are returned (`LiveResult`), and the canvas as presented at the frames named in `shots`.
   */
  flyLive(spec: LivePathSpec): Promise<LiveResult>;
}

export interface LivePathSpec {
  bodyId: string;
  latDeg: number;
  lonDeg: number;
  headingDeg: number;
  /** Ground speed at the start and at the end of the path, m/s. */
  speedFrom: number;
  speedTo: number;
  /** Height above the ground under the camera at the start and at the end, m. */
  from: number;
  to: number;
  pitchFromDeg: number;
  pitchToDeg: number;
  frames: number;
  /** Frames whose picture is returned (PNG data URLs, the canvas as presented). */
  shots: number[];
}

/** Per frame of a live path (index = frame). */
export interface LiveResult {
  /** Height above the ground and distance travelled, m. */
  height: number[];
  travelled: number[];
  rocks: number[];
  rocksUnbuilt: number[];
  cover: number[];
  coverUnbuilt: number[];
  coverFading: number[];
  /** Detail scales of the body's material set the camera could show, and how many are shown (fractional while one is let in). */
  scalesNeeded: number[];
  scalesShown: number[];
  /** The body's camera selection: tiles selected, in view, fading in, and the deepest level drawn. */
  selected: number[];
  visible: number[];
  fading: number[];
  deepest: number[];
  /** Tiles queued, baking or waiting for upload; tiles uploaded in the frame. */
  queue: number[];
  uploads: number[];
  shots: { frame: number; png: string }[];
}

export interface PathResult {
  diffs: number[];
  /** Mean absolute difference of each block, frame by frame (row-major, PATH_BLOCKS[0] x PATH_BLOCKS[1] per frame). */
  blocks: number[];
  queue: number[];
  deepest: number[];
}

export const PATH_BLOCKS: [number, number] = [16, 9];

export interface PathSpec {
  bodyId: string;
  latDeg: number;
  lonDeg: number;
  /** Heights above the ground (agl) or above the datum, m. */
  from: number;
  to: number;
  agl: boolean;
  headingDeg: number;
  /** Pitch at the start and at the end (deg, negative = down), interpolated with the logarithm of the height. */
  pitchFromDeg: number;
  pitchToDeg: number;
  frames: number;
}

declare global {
  interface Window {
    __terrain?: TerrainLab;
  }
}

const query = new URLSearchParams(location.search);
const pair = (key: string): [number, number] | null => {
  const v = query.get(key);
  if (!v) return null;
  const a = v.split(',').map(Number);
  return a.length === 2 && a.every(Number.isFinite) ? [a[0]!, a[1]!] : null;
};

async function boot(): Promise<void> {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const info = document.getElementById('info') as HTMLDivElement;
  let sun: SunSpec = null;
  let provider!: TerrainAuthority;
  let terrain!: TerrainFeature;
  const ballast = createBallast(Number(query.get('ballast') ?? 0));
  let nearField!: ReturnType<typeof createNearFieldPublisher>;
  let app!: LabApp;

  app = await createLabApp({
    canvas,
    name: 'terrain',
    autoReady: false,
    sim: (defs: DefLibrary): LocalSession => withSun(createFakeSim(defs, { scene: (query.get('scene') as FakeScene | null) ?? 'lowOrbit' }), () => sun),
    features: (defs) => {
      nearField = createNearFieldPublisher(defs, () => app.renderer.resources);
      const list = [createSkyStandIn(Number(query.get('sky') ?? 16000)), ballast.feature, nearField.feature];
      if (query.get('magenta') === '1') {
        const offset = query.has('silhouette') ? Number(query.get('silhouette')) : null;
        list.push(createMagentaBackground(offset === null ? {} : Object.fromEntries(Object.keys(defs.bodies).map((id) => [id, offset]))));
      }
      return list;
    },
  });
  const ctx = app.renderer.context;
  // One spec for the feature (main thread and workers) and for the lab's own height authority and reads.
  const packList = query.get('packs');
  if (query.get('source') === 'pack' && !packList) throw new Error('terrain lab: source=pack needs packs=<URL of the pack list>');
  const opfsBytes = Number(query.get('opfs') ?? 0);
  const sourceSpec: TileSourceSpec =
    query.get('source') === 'pack' ? { kind: 'pack', packListUrl: packList!, cache: opfsBytes > 0 ? { kind: 'opfs', maxBytes: opfsBytes } : null } : { kind: 'fetch', baseUrl: ctx.tilesUrl };
  const tileSource = createTileSource(sourceSpec);
  for (const [key, value] of query) {
    const m = /^p\.([\w-]+)\.(\w+)$/.exec(key);
    const surface = m ? ctx.defs.bodies[m[1]!]?.render.surface : undefined;
    if (m && surface) surface.params[m[2]!] = Number(value);
  }
  // `readerWait=<step>`: THE PAGE'S READER IS READY ONLY WHEN THE TERRAIN'S START HAS REACHED <step> (its measure
  // `terrain.init.<step>`), as the app's boot pack arrives while the start is under way. The lab's height authority
  // waits for it as the app's does, and the feature is told (`readerReady`): a start that needed the reader before
  // that step would never get there. The moment is the mark `lab.readerReady`.
  const waitStep = query.get('readerWait');
  const readerReady = waitStep
    ? new Promise<void>((resolve) => {
        new PerformanceObserver((list, observer) => {
          if (!list.getEntries().some((e) => e.name === `terrain.init.${waitStep}`)) return;
          observer.disconnect();
          performance.mark('lab.readerReady');
          resolve();
        }).observe({ type: 'measure' });
      })
    : undefined;
  terrain = createTerrainFeature(
    ctx,
    async () => {
      if (readerReady) await readerReady;
      provider = await createTerrainProvider(ctx.defs, tileSource);
      return provider;
    },
    // With performance attribution the rocks are a feature of their own, so their passes are timed alone.
    { streamer: { workers: Number(query.get('workers') ?? 6) }, tileSource: sourceSpec, rocks: query.get('rocks') !== '0', cover: query.get('cover') !== '0', rocksSeparate: query.get('perf') === 'features', ...(readerReady ? { readerReady } : {}) },
  );
  await app.renderer.addFeature(terrain);
  if (terrain.rocks) await app.renderer.addFeature(terrain.rocks);
  if (terrain.cover) await app.renderer.addFeature(terrain.cover);
  if (query.has('delay')) terrain.debug.setStreamDelay(Number(query.get('delay')));
  if (query.get('morph') === '0') terrain.debug.setMorphEnabled(false);
  // Measurement switches (A/B of what each part costs or draws): coverkinds=<ids>, covershadow=0, leaftest=0, casters=0.
  if (query.has('coverkinds')) terrain.debug.setCoverOptions({ kinds: query.get('coverkinds')!.split(',').filter(Boolean) });
  if (query.get('covershadow') === '0') terrain.debug.setCoverOptions({ shadows: false });
  if (query.get('leaftest') === '0') terrain.debug.setCoverOptions({ leafTest: false });
  if (query.get('casters') === '0') terrain.debug.setShadowCasting(false);
  if (query.has('coverlod')) {
    // coverlod=<shadow fine texels>,<shadow middle texels>,<shadow least texels>,<G-buffer fine pixels>
    //          [,<middle pixels of bushes and trees>,<their shadow middle texels>]
    const [shadowFineTexels, shadowMiddleTexels, shadowMinTexels, finePixels, woodyMiddlePixels, woodyShadowMiddleTexels] = query.get('coverlod')!.split(',').map(Number);
    if ([shadowFineTexels, shadowMiddleTexels, shadowMinTexels, finePixels].every((x) => Number.isFinite(x))) terrain.debug.setCoverOptions({ shadowFineTexels, shadowMiddleTexels, shadowMinTexels, finePixels });
    if (Number.isFinite(woodyMiddlePixels)) terrain.debug.setCoverOptions({ woodyMiddlePixels: woodyMiddlePixels! });
    if (Number.isFinite(woodyShadowMiddleTexels)) terrain.debug.setCoverOptions({ woodyShadowMiddleTexels: woodyShadowMiddleTexels! });
  }

  const cameraBody = (): string => {
    const s = app.camera.spec;
    if (s.type === 'surface') return s.bodyId;
    if (s.type === 'orbit' && 'bodyId' in s.target) return s.target.bodyId;
    const snap = app.snapshot();
    // (Where no vessel is active: the home body, the body of the launch sites; not the root of the body tree.)
    return snap.vessels.find((v) => v.id === snap.activeVesselId)?.bodyId ?? homeBodyId(app.defs);
  };

  const lab: TerrainLab = {
    debug: terrain.debug,
    provider,
    async groundHeight(bodyId, latDeg, lonDeg) {
      const dir = latLonToDir(latDeg * DEG, lonDeg * DEG);
      await provider.ensureLoaded(bodyId, dir, 300, 'lab:camera');
      return provider.heightAt(bodyId, dir);
    },
    async placeCamera(bodyId, latDeg, lonDeg, height, headingDeg, pitchDeg, agl = true) {
      const ground = agl ? await lab.groundHeight(bodyId, latDeg, lonDeg) : 0;
      app.camera.spec = { type: 'surface', bodyId, latDeg, lonDeg, alt: ground + height, headingDeg, pitchDeg };
    },
    setSun(spec) {
      sun = spec;
    },
    setNearField: (v) => nearField.set(v),
    setBallast: (n) => ballast.set(n),
    ballast: () => ballast.get(),
    cameraSubPoint(bodyId) {
      const b = app.snapshot().bodies.find((x) => x.id === bodyId)!;
      const ll = dirToLatLon(quat.rotateInv(b.qFixedToRoot, v3.sub(app.cameraState().positionRoot, b.rRoot)));
      return { latDeg: ll.lat / DEG, lonDeg: ll.lon / DEG };
    },
    vesselSubPoint(bodyId) {
      const snap = app.snapshot();
      const b = snap.bodies.find((x) => x.id === bodyId)!;
      const vessel = snap.vessels.find((x) => x.id === snap.activeVesselId)!;
      const rel = v3.sub(vessel.rRoot, b.rRoot);
      const ll = dirToLatLon(quat.rotateInv(b.qFixedToRoot, rel));
      return { latDeg: ll.lat / DEG, lonDeg: ll.lon / DEG, altitude: v3.len(rel) - app.defs.bodies[bodyId]!.radius };
    },
    grab: (() => {
      let scratch: HTMLCanvasElement | null = null;
      return (width: number, height: number): Uint8ClampedArray => {
        if (!scratch || scratch.width !== width || scratch.height !== height) {
          scratch = document.createElement('canvas');
          scratch.width = width;
          scratch.height = height;
        }
        const c2d = scratch.getContext('2d', { willReadFrequently: true })!;
        c2d.drawImage(canvas, 0, 0, width, height);
        return c2d.getImageData(0, 0, width, height).data;
      };
    })(),
    async referenceTile(bodyId, key) {
      const tileset = ctx.defs.bodies[bodyId]!.terrain!.tileset;
      const manifest = await tileSource.manifest(tileset);
      const albedoBytes = await tileSource.tile(tileset, TILE_LAYER.albedo, key);
      if (!albedoBytes) throw new Error(`terrain lab: "${tileset}" has no albedo tile ${key.face}/${key.level}/${key.x}/${key.y}`);
      // Decoded by an image element, as a page would show the file (not by the worker's createImageBitmap).
      const url = URL.createObjectURL(new Blob([albedoBytes as Uint8Array<ArrayBuffer>], { type: `image/${manifest.layers[TILE_LAYER.albedo]!.ext}` }));
      const img = new Image();
      img.src = url;
      await img.decode();
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const c2d = c.getContext('2d', { willReadFrequently: true })!;
      c2d.drawImage(img, 0, 0);
      const albedo = c2d.getImageData(0, 0, c.width, c.height).data;
      const u8 = async (layer: string): Promise<Uint8Array | null> => {
        const lm = manifest.layers[layer];
        if (!lm || !layerHasTile(lm, key)) return null;
        const bytes = await tileSource.tile(tileset, layer, key);
        if (!bytes) return null;
        const t = await decodeTileFile(bytes);
        return t.kind === 'u8' ? t.data : null;
      };
      return { albedo, watermask: await u8(TILE_LAYER.watermask), landcover: await u8(TILE_LAYER.landcover) };
    },
    async surfaceMatch(bodyId, latDeg, lonDeg, samples) {
      const level = ctx.defs.bodies[bodyId]!.terrain!.maxRenderLevel;
      const keys = terrain.debug.readyTiles(bodyId, level, latDeg, lonDeg, 24);
      if (keys.length === 0) return { tiles: 0, samples: 0, maxAbs: NaN, rms: NaN };
      await provider.ensureLoaded(bodyId, latLonToDir(latDeg * DEG, lonDeg * DEG), 400, 'lab:surface-match');
      const per = Math.ceil(samples / keys.length);
      let maxAbs = 0;
      let sum = 0;
      let count = 0;
      for (const [t, key] of keys.entries()) {
        const { heights } = await terrain.debug.readTile(bodyId, key);
        for (let s = 0; s < per && count < samples; s++) {
          // A fixed pseudo-random spread over the 65 x 65 vertices of each tile.
          const i = (s * 37 + t * 11) % 65;
          const j = (s * 53 + t * 29 + Math.floor(s / 65)) % 65;
          const gpu = heights[j * 65 + i]!;
          const cpu = provider.heightAt(bodyId, tileUvToDir(key, i / 64, j / 64));
          const d = Math.abs(gpu - cpu);
          maxAbs = Math.max(maxAbs, d);
          sum += d * d;
          count++;
        }
      }
      return { tiles: keys.length, samples: count, maxAbs, rms: Math.sqrt(sum / count) };
    },
    async probeAltitude(bodyId, px, py) {
      const depth = await app.renderer.readDepth();
      const d = depth.data[py * depth.width + px]!;
      if (!(d > 0)) return NaN;
      const cam = app.cameraState();
      const snap = app.snapshot();
      const body = snap.bodies.find((b) => b.id === bodyId)!;
      const tanY = Math.tan(cam.fovY / 2);
      const tanX = (tanY * depth.width) / depth.height;
      const ndcX = ((px + 0.5) / depth.width) * 2 - 1;
      const ndcY = 1 - ((py + 0.5) / depth.height) * 2;
      const viewZ = 0.05 / d;
      const pView = { x: ndcX * tanX * viewZ, y: ndcY * tanY * viewZ, z: -viewZ };
      const pRoot = v3.add(cam.positionRoot, quat.rotate(cam.qViewToRoot, pView));
      return v3.dist(pRoot, body.rRoot) - ctx.defs.bodies[bodyId]!.radius;
    },
    async flyPath(spec) {
      const ground = spec.agl ? await lab.groundHeight(spec.bodyId, spec.latDeg, spec.lonDeg) : 0;
      const diffs: number[] = [];
      const blocks: number[] = [];
      const queue: number[] = [];
      const deepest: number[] = [];
      const [bx, by] = PATH_BLOCKS;
      const w = canvas.width >> 1;
      const h = canvas.height >> 1;
      let prev: Uint8ClampedArray | null = null;
      const sums = new Float64Array(bx * by);
      const counts = new Float64Array(bx * by);
      app.setLoop(false);
      try {
        for (let f = 0; f < spec.frames; f++) {
          const t = f / Math.max(1, spec.frames - 1);
          const height = spec.from * (spec.to / spec.from) ** t;
          app.camera.spec = { type: 'surface', bodyId: spec.bodyId, latDeg: spec.latDeg, lonDeg: spec.lonDeg, alt: ground + height, headingDeg: spec.headingDeg, pitchDeg: spec.pitchFromDeg + (spec.pitchToDeg - spec.pitchFromDeg) * t };
          app.renderFrame(1 / 60);
          const now = lab.grab(w, h).slice();
          if (prev) {
            sums.fill(0);
            counts.fill(0);
            let total = 0;
            for (let y = 0; y < h; y++) {
              const row = Math.min(by - 1, Math.floor((y * by) / h)) * bx;
              for (let x = 0; x < w; x++) {
                const o = (y * w + x) * 4;
                const d = (Math.abs(now[o]! - prev[o]!) + Math.abs(now[o + 1]! - prev[o + 1]!) + Math.abs(now[o + 2]! - prev[o + 2]!)) / 3;
                const b = row + Math.min(bx - 1, Math.floor((x * bx) / w));
                sums[b] = sums[b]! + d;
                counts[b] = counts[b]! + 1;
                total += d;
              }
            }
            diffs.push(total / (w * h));
            for (let b = 0; b < bx * by; b++) blocks.push(Math.round((sums[b]! / counts[b]!) * 1000) / 1000);
          }
          prev = now;
          const st = terrain.debug.stats();
          queue.push(st.stream.queued + st.stream.loading + st.stream.uploading);
          deepest.push(st.bodies[spec.bodyId]?.deepestLevel ?? 0);
          await new Promise(requestAnimationFrame);
        }
      } finally {
        app.setLoop(true);
      }
      return { diffs, blocks, queue, deepest };
    },
    async flyLive(spec) {
      const radius = ctx.defs.bodies[spec.bodyId]!.radius;
      const r: LiveResult = { height: [], travelled: [], rocks: [], rocksUnbuilt: [], cover: [], coverUnbuilt: [], coverFading: [], scalesNeeded: [], scalesShown: [], selected: [], visible: [], fading: [], deepest: [], queue: [], uploads: [], shots: [] };
      // The heights along the whole track before the first frame, as discs of 400 m every 300 m, each under a
      // slot of its own (one disc of the track's length could be over the authority's budget): the camera's
      // height is then a plain query.
      const length = 0.5 * (spec.speedFrom + spec.speedTo) * (spec.frames / 60);
      const cosH = Math.cos(spec.headingDeg * DEG);
      const sinH = Math.sin(spec.headingDeg * DEG);
      const placeAt = (along: number): { latDeg: number; lonDeg: number } => ({
        latDeg: spec.latDeg + ((along * cosH) / radius) / DEG,
        lonDeg: spec.lonDeg + ((along * sinH) / (radius * Math.cos(spec.latDeg * DEG))) / DEG,
      });
      const slots: string[] = [];
      for (let along = 0; along <= length + 300; along += 300) {
        const p = placeAt(Math.min(along, length));
        const slot = `lab:path:${slots.length}`;
        slots.push(slot);
        await provider.ensureLoaded(spec.bodyId, latLonToDir(p.latDeg * DEG, p.lonDeg * DEG), 400, slot);
      }
      let travelled = 0;
      app.setLoop(false);
      try {
        for (let f = 0; f < spec.frames; f++) {
          const t = f / Math.max(1, spec.frames - 1);
          travelled += (spec.speedFrom + (spec.speedTo - spec.speedFrom) * t) / 60;
          const { latDeg, lonDeg } = placeAt(travelled);
          const height = spec.from * (spec.to / spec.from) ** t;
          const ground = provider.heightAt(spec.bodyId, latLonToDir(latDeg * DEG, lonDeg * DEG));
          app.camera.spec = { type: 'surface', bodyId: spec.bodyId, latDeg, lonDeg, alt: ground + height, headingDeg: spec.headingDeg, pitchDeg: spec.pitchFromDeg + (spec.pitchToDeg - spec.pitchFromDeg) * t };
          app.renderFrame(1 / 60);
          if (spec.shots.includes(f)) r.shots.push({ frame: f, png: canvas.toDataURL('image/png') });
          const st = terrain.debug.stats();
          const m = terrain.debug.materials()[spec.bodyId];
          const b = st.bodies[spec.bodyId];
          r.height.push(height);
          r.travelled.push(travelled);
          r.rocks.push(st.rocks.instances);
          r.rocksUnbuilt.push(st.rocks.unbuilt);
          r.cover.push(st.cover.instances);
          r.coverUnbuilt.push(st.cover.unbuilt);
          r.coverFading.push(st.cover.fading);
          r.scalesNeeded.push(m?.needed ?? 0);
          r.scalesShown.push(m?.shown ?? 0);
          r.selected.push(b?.selected ?? 0);
          r.visible.push(b?.visible ?? 0);
          r.fading.push(b?.fading ?? 0);
          r.deepest.push(b?.deepestLevel ?? 0);
          r.queue.push(st.stream.queued + st.stream.loading + st.stream.uploading);
          r.uploads.push(st.cpu.uploads);
          await new Promise(requestAnimationFrame);
        }
      } finally {
        app.setLoop(true);
        for (const slot of slots) provider.release(slot);
      }
      return r;
    },
  };
  window.__terrain = lab;

  // Camera and sun from the query string.
  const spec = app.camera.spec;
  if (spec.type === 'surface' && query.has('agl')) await lab.placeCamera(spec.bodyId, spec.latDeg, spec.lonDeg, Number(query.get('agl')), spec.headingDeg, spec.pitchDeg);
  const sunAzEl = pair('sun');
  const subsolar = pair('subsolar');
  if (sunAzEl) {
    const s = app.camera.spec;
    let site: { bodyId: string; latDeg: number; lonDeg: number } | null = null;
    if (s.type === 'surface') site = { bodyId: s.bodyId, latDeg: s.latDeg, lonDeg: s.lonDeg };
    else if (s.type === 'orbit' && 'latDeg' in s.target) site = { bodyId: s.target.bodyId, latDeg: s.target.latDeg, lonDeg: s.target.lonDeg };
    else {
      // Under the camera: its sub-point on the body it looks at.
      const bodyId = cameraBody();
      const b = app.snapshot().bodies.find((x) => x.id === bodyId)!;
      const ll = dirToLatLon(quat.rotateInv(b.qFixedToRoot, v3.sub(app.cameraState().positionRoot, b.rRoot)));
      site = { bodyId, latDeg: ll.lat / DEG, lonDeg: ll.lon / DEG };
    }
    sun = { kind: 'site', ...site, azDeg: sunAzEl[0], elDeg: sunAzEl[1] };
  } else if (subsolar) {
    sun = { kind: 'subsolar', bodyId: cameraBody(), latDeg: subsolar[0], lonDeg: subsolar[1] };
  }
  const nf = pair('nearfield');
  if (nf) nearField.set({ bodyId: cameraBody(), fadeStart: nf[0], fadeEnd: nf[1] });

  if (query.get('hud') !== '0') {
    app.onFrame(() => {
      const st = terrain.debug.stats();
      const lines = Object.entries(st.bodies).map(
        ([id, b]) => `${id}: ${b.visible}/${b.selected} tiles  L${b.deepestLevel}  water ${b.waterTiles}  casters ${b.casters}  cap ${b.cap.toFixed(1)}  v ${b.groundSpeed.toFixed(0)} m/s  fading ${b.fading}`,
      );
      const s = st.stream;
      info.textContent =
        `${lines.join('\n')}\n` +
        `queue ${s.queued}  loading ${s.loading}  uploading ${s.uploading}  ready ${s.ready}  free ${s.freeTileLayers}/${s.freeImageLayers}/${s.freeNightLayers}\n` +
        `uploaded ${s.uploadedTotal}  evicted ${s.evictedTotal}  cancelled ${s.cancelledTotal}  bake ${s.bakeMs.toFixed(1)} ms  image ${s.imageMs.toFixed(1)} ms\n` +
        `select ${st.selectMs.toFixed(2)} ms  records ${st.records}  rocks ${st.rocks.instances}  cover ${st.cover.instances}`;
    });
  }
  await app.testApi.api.waitFrames(2);
  app.testApi.markReady(app.testApi.api.errors.length === 0);
}

boot().catch((e: unknown) => {
  console.error(e);
});
