/**
 * WHEN the vehicle's and the launch complex's textures are asked for, and how many megabytes that is
 * (request vehicle-pad-14). Counted on a mesh store that records what it is asked: the features' models are
 * generated at their start, and no texture is asked for until a vessel with the part, or a pad, is in the
 * scene. The megabytes are the files' sizes on disk (public/assets/vehicle and its coarse/ copies), printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { firstPresentableVehicleId, presentableVehicles } from '@/core/access/presentable';
import type { DefLibrary } from '@/core/contracts/defs';
import type { CameraState, FrameContext, ModelData, RenderContext } from '@/core/contracts/render';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { padLocationOf, padsOf } from '@/core/defs/sites';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { DEG, mat4, quat, v3, type Vec3 } from '@/core/math';
import { registerCore, type CoreApi } from '@/render/core/coreApi';
import { buildBodyPoses, buildProjection, buildVesselPoses } from '@/render/core/frame/math';
import { COARSE_TEXTURE_DIVISOR, coarseTextureFile, materialTextureColour, materialTextureFiles } from '@/render/vehicle/materials';
import { createSiteFeature } from '@/render/vehicle/siteFeature';
import { createVesselVisualFeature } from '@/render/vehicle/vesselFeature';
import { assembleVessel, vesselPartSnapshots } from '@/sim/vessel/public';

const ASSETS = path.resolve(__dirname, '..', '..', '..', 'public', 'assets');
const mb = (files: Iterable<string>, of: (f: string) => string = (f) => f): number => {
  let bytes = 0;
  for (const f of files) bytes += fs.statSync(path.join(ASSETS, of(f))).size;
  return bytes / 1e6;
};

/** A mesh store that records which textures it is asked for, and when: asked like the real one's. */
function recordingStore() {
  const asked = new Set<string>();
  const coarse = new Map<string, string>();
  let models = 0;
  const meshes = {
    createModel(data: ModelData) {
      models++;
      let done = false;
      const handle = {
        name: data.name,
        lodCount: data.lods.length,
        boundsCenter: [0, 0, 0] as [number, number, number],
        boundsRadius: 1,
        triangles: data.lods.map((l) => l.indices.length / 3),
        requestTextures() {
          if (done) return;
          done = true;
          for (const m of data.materials) for (const f of Object.values(m.textures ?? {})) if (f) asked.add(f);
        },
        destroy() {},
      };
      return handle;
    },
    createBatch: () => ({
      begin() {},
      add(model: { requestTextures(): void }) {
        model.requestTextures();
      },
      finish() {},
      drawGBuffer() {},
      drawShadow() {},
      drawSpotShadow() {},
      destroy() {},
      stats: { instances: 0, triangles: 0, shadowTriangles: 0 },
    }),
    registerCoarseTexture: (id: string, c: string) => void coarse.set(id, c),
  };
  return { meshes, asked, coarse, models: () => models };
}

let defs: DefLibrary;
let pad: SimSnapshot;

let vehicleId: string;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  // The fake's pad scene with its vessel as one launched craft of the library's first presentable vehicle.
  const base = createFakeSim(defs, { scene: 'pad' }).peek();
  vehicleId = firstPresentableVehicleId(defs)!;
  const parts = vesselPartSnapshots(assembleVessel(defs, vehicleId, { craft: { craftId: 'craft-1', ownerId: null, name: 'one', joinedTick: 0 } }));
  const vessel: VesselSnapshot = { ...base.vessels[0]!, parts, crafts: [{ ...base.vessels[0]!.crafts![0]!, id: 'craft-1', parent: null }] };
  pad = { ...base, vessels: [vessel] };
});

function contextFor(store: ReturnType<typeof recordingStore>): RenderContext {
  const ctx = { defs, perf: { cpuBegin() {}, cpuEnd() {}, counter() {} } } as unknown as RenderContext;
  registerCore(ctx, { meshes: store.meshes } as unknown as CoreApi);
  return ctx;
}

/** A frame of `snapshot` seen from `eye` (ROOT), as the render core hands it to the features' `prepare`. */
function frameOf(snapshot: SimSnapshot, eye: Vec3, index: number): FrameContext {
  const camera: CameraState = { mode: 'chase', kind: 'external', positionRoot: eye, qViewToRoot: quat.identity(), fovY: 0.8, insideVesselId: null, focusVesselId: null, focusBodyId: null, exposureCompensation: 0, minEv100: null, fillLight: 0 };
  const vessels = buildVesselPoses(snapshot, snapshot, camera, camera);
  const projection = buildProjection(camera.fovY, 1280, 720, [0, 0]);
  return {
    frameIndex: index,
    realTime: index / 60,
    realDt: 1 / 60,
    snapshot,
    prevSnapshot: snapshot,
    camera,
    prevCamera: camera,
    renderSize: [1280, 720],
    displaySize: [1280, 720],
    view: mat4.viewRotation(camera.qViewToRoot),
    proj: projection.proj,
    projUnjittered: projection.projUnjittered,
    bodies: buildBodyPoses(snapshot, snapshot, camera, camera, defs),
    vessels,
    vesselPose: (id: string) => vessels.find((v) => v.id === id),
    lights: [],
    animate: true,
  } as unknown as FrameContext;
}

/** The centre of a pad in ROOT of `snapshot`, lifted by `up` metres. */
function overPad(snapshot: SimSnapshot, siteId: string, padId: string, up: number): Vec3 {
  const site = defs.sites[siteId]!;
  const at = padLocationOf(site, padId);
  const body = snapshot.bodies.find((b) => b.id === site.bodyId)!;
  const dir = latLonToDir(at.latDeg * DEG, at.lonDeg * DEG);
  return v3.add(body.rRoot, quat.rotate(body.qFixedToRoot, v3.scale(dir, defs.bodies[site.bodyId]!.radius + up)));
}

describe('the material library and its reduced copies', () => {
  it('every texture has its reduced copy on disk, a quarter of the side, and the features tell the store of each', () => {
    const files = materialTextureFiles();
    expect(files.length).toBe(materialTextureColour().size);
    const size = (f: string): [number, number] => {
      const b = fs.readFileSync(path.join(ASSETS, f));
      return [b.readUInt32BE(16), b.readUInt32BE(20)];
    };
    for (const f of files) {
      const [w, h] = size(f);
      expect(size(coarseTextureFile(f)), coarseTextureFile(f)).toEqual([w / COARSE_TEXTURE_DIVISOR, h / COARSE_TEXTURE_DIVISOR]);
    }
    const store = recordingStore();
    createVesselVisualFeature().init!(contextFor(store));
    expect([...store.coarse.keys()].sort()).toEqual(files);
    for (const [f, c] of store.coarse) expect(c).toBe(coarseTextureFile(f));
    console.log(`the material library: ${files.length} maps, ${mb(files).toFixed(2)} MB; their reduced copies ${mb(files, coarseTextureFile).toFixed(2)} MB`);
  });
});

describe('when the vehicle feature asks for textures', () => {
  it('none at its start and none for a scene without a craft; a craft in the scene asks for the maps of its parts, every model of them', () => {
    const store = recordingStore();
    const feature = createVesselVisualFeature();
    feature.init!(contextFor(store));
    // The models of every presentable vehicle's parts are generated at the start (staging builds no geometry).
    expect(store.models()).toBeGreaterThan(0);
    expect(store.asked.size).toBe(0);
    // The menu's universe: no vessel.
    const eye = overPad(pad, Object.keys(defs.sites)[0]!, padsOf(Object.values(defs.sites)[0]!)[0]!.id, 800_000);
    feature.prepare!(frameOf({ ...pad, vessels: [] }, eye, 0));
    expect(store.asked.size).toBe(0);
    // The craft enters the scene.
    feature.prepare!(frameOf(pad, eye, 1));
    const want = new Set<string>();
    for (const p of pad.vessels[0]!.parts) {
      const visual = feature.partVisual(p.def)!;
      for (const model of Object.values(visual.models)) for (const m of model.materials) for (const f of Object.values(m.textures ?? {})) if (f) want.add(f);
    }
    expect(want.size).toBeGreaterThan(0);
    expect(feature.stats.vessels).toBe(1);
    expect([...store.asked].sort()).toEqual([...want].sort());
    // Not the launch complex's: no map of the ground or the pad's deck is among them.
    const library = materialTextureFiles();
    expect(store.asked.size).toBeLessThan(library.length);
    console.log(
      `megabytes of textures before a first frame with a craft in it: BEFORE ${mb(library).toFixed(2)} MB in ${library.length} files, asked at the features' start, craft or no craft; ` +
        `AFTER nothing until a craft is in the scene, then for "${vehicleId}" ${mb(store.asked, coarseTextureFile).toFixed(2)} MB of reduced copies in ${store.asked.size} files first, ` +
        `and its ${mb(store.asked).toFixed(2)} MB of full maps behind them, replaced in place`,
    );
    // A second frame asks for nothing more.
    const before = store.asked.size;
    feature.prepare!(frameOf(pad, eye, 2));
    expect(store.asked.size).toBe(before);
  });

  it('askTextures asks ahead: one vehicle, or every presentable one', () => {
    const store = recordingStore();
    const feature = createVesselVisualFeature();
    feature.init!(contextFor(store));
    const vehicles = presentableVehicles(defs);
    feature.askTextures(vehicles[0]!.id);
    const one = store.asked.size;
    expect(one).toBeGreaterThan(0);
    feature.askTextures();
    expect(store.asked.size).toBeGreaterThanOrEqual(one);
    for (const v of vehicles) {
      console.log(`  vehicle "${v.id}": ${(() => {
        const s = recordingStore();
        const f = createVesselVisualFeature();
        f.init!(contextFor(s));
        f.askTextures(v.id);
        return `${s.asked.size} maps, ${mb(s.asked, coarseTextureFile).toFixed(2)} MB reduced, ${mb(s.asked).toFixed(2)} MB full`;
      })()}`);
    }
  });
});

describe('when the site feature asks for textures', () => {
  it('none at its start and none from the menu orbit; a pad asks for its maps when the camera or a vessel is within its draw distance', () => {
    const store = recordingStore();
    const feature = createSiteFeature({ padElevation: () => 0 });
    feature.init!(contextFor(store));
    expect(store.models()).toBeGreaterThan(0);
    expect(store.asked.size).toBe(0);
    const site = Object.values(defs.sites).find((s) => s.bodyId === pad.vessels[0]!.bodyId)!;
    const first = padsOf(site)[0]!;
    // From 800 km over the pad, the scene without a vessel: nothing.
    const far = overPad(pad, site.id, first.id, 800_000);
    feature.prepare!(frameOf({ ...pad, vessels: [] }, far, 0));
    expect([feature.stats.pads, store.asked.size]).toEqual([0, 0]);
    // A craft stands on a pad of the site and the camera is still 800 km up: the pad is not drawn, and its
    // maps are asked for (the transit's gate waits for them with the craft's).
    feature.prepare!(frameOf(pad, far, 1));
    expect(feature.stats.pads).toBe(0);
    const withCraft = store.asked.size;
    expect(withCraft).toBeGreaterThan(0);
    console.log(`the launch complex with a craft on it: ${withCraft} maps, ${mb(store.asked, coarseTextureFile).toFixed(2)} MB reduced, ${mb(store.asked).toFixed(2)} MB full`);
    // The camera at the pad: drawn; nothing new is asked for by the pad that was asked already.
    const near = overPad(pad, site.id, first.id, 300);
    feature.prepare!(frameOf(pad, near, 2));
    expect(feature.stats.pads).toBeGreaterThan(0);
  });

  it('the camera alone brings a pad into the scene', () => {
    const store = recordingStore();
    const feature = createSiteFeature({ padElevation: () => 0 });
    feature.init!(contextFor(store));
    const site = Object.values(defs.sites)[0]!;
    const snapshot = { ...pad, vessels: [] };
    feature.prepare!(frameOf(snapshot, overPad(pad, site.id, padsOf(site)[0]!.id, 300), 0));
    expect(feature.stats.pads).toBeGreaterThan(0);
    expect(store.asked.size).toBeGreaterThan(0);
  });

  it('askTextures asks ahead for a site', () => {
    const store = recordingStore();
    const feature = createSiteFeature({ padElevation: () => 0 });
    feature.init!(contextFor(store));
    feature.askTextures(Object.keys(defs.sites)[0]!);
    expect(store.asked.size).toBeGreaterThan(0);
  });
});
