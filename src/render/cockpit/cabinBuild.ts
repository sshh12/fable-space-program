/**
 * What is computed for one cabin before anything of it reaches the GPU, as one pure function: the interior
 * (build.ts: three detail levels, 330 thousand vertices for the Kestrel), the BVHs of the two reduced levels
 * for the occlusion bake, and the full level's chunks. It took the page's main thread 0.7 to 1.2 s in one task
 * at the feature's start (cold-start, 2026-12-03); the feature now runs it in a worker (cabinWorker.ts) when a
 * cabin is first in the scene or asked for, and the arrays come back as transferables: nothing of them is
 * copied on the way.
 *
 * The same function on the same definitions gives the same bytes wherever it runs
 * (tests/unit/cockpit/cabinBuild.test.ts holds the message that crosses to `buildCockpitModel` on the spot).
 */
import type { CapsuleMouldLineDef } from '@/core/contracts/defs';
import { buildCockpitModelFrom, meshBvh, meshPositions, type CockpitModel } from './build';
import type { Bvh } from './bvh';
import type { Region } from './cabin/shell';
import { buildChunks, type Chunk } from './chunks';
import type { CockpitLayoutDef } from './layout';
import { mouldOf, openingsOf } from './mould';

/** What the worker is asked: a layout (validated by the page) and the mould line it names. */
export interface CabinRequest {
  layoutId: string;
  layout: CockpitLayoutDef;
  mould: CapsuleMouldLineDef;
}

/**
 * A region of the shell as it crosses: its opening by id (an opening carries its outline as a function, which
 * no message can hold; the page finds the opening again in the mould line it sent).
 */
export type CabinRegion = Omit<Region, 'opening'> & { opening: string };

export interface CabinBuild {
  /** The interior without its layout and mould: the page holds those (they are the definitions it sent). */
  model: Omit<CockpitModel, 'layout' | 'mould' | 'regions'> & { regions: CabinRegion[] };
  /** The BVHs of the two reduced detail levels (the occlusion bake's; the full level's is the model's). */
  bvhLod1: Bvh;
  bvhLod2: Bvh;
  /** The full detail level in chunks (chunks.ts). */
  chunks: Chunk[];
}

/**
 * The worker's answer: the build, and the label atlas painted from its labels in the worker (atlas.ts on the
 * worker's OffscreenCanvas; request cockpit-24: eight megapixels painted on the page's main thread were one step
 * of 32 to 33 ms at the title's key), transferred as an ImageBitmap that the upload copies in bands.
 */
export type CabinAnswer = { ok: true; build: CabinBuild; atlas: ImageBitmap } | { ok: false; error: string };

export function buildCabin(req: CabinRequest): CabinBuild {
  const m = buildCockpitModelFrom(req.layoutId, req.layout, req.mould);
  const model: CabinBuild['model'] = {
    layoutId: m.layoutId,
    mesh: m.mesh,
    materialNames: m.materialNames,
    controls: m.controls,
    displays: m.displays,
    navball: m.navball,
    windows: m.windows,
    floods: m.floods,
    couches: m.couches,
    labels: m.labels,
    regions: m.regions.map((r) => ({ ...r, opening: r.opening.id })),
    bvh: m.bvh,
    triangles: m.triangles,
  };
  const positions = meshPositions(m.mesh);
  return { model, bvhLod1: meshBvh(m.mesh, 'lod1', positions), bvhLod2: meshBvh(m.mesh, 'lod2', positions), chunks: buildChunks(m) };
}

/** Every array of a build, for the message's transfer list: they move, none is copied. */
export function cabinTransfer(build: CabinBuild): ArrayBuffer[] {
  const mesh = build.model.mesh;
  const bvhs = [build.model.bvh, build.bvhLod1, build.bvhLod2];
  return [mesh.vertices, mesh.indices.buffer as ArrayBuffer, mesh.vertexGroup.buffer as ArrayBuffer, ...bvhs.flatMap((b) => [b.nodes, b.tris.buffer])];
}

/** The interior of a build with the definitions it was built from. */
export function cabinModel(build: CabinBuild, layout: CockpitLayoutDef, mould: CapsuleMouldLineDef): CockpitModel {
  const openings = openingsOf(mouldOf(mould));
  const regions = build.model.regions.map((r): Region => {
    const opening = openings.find((o) => o.id === r.opening);
    if (!opening) throw new Error(`cockpit ${build.model.layoutId}: the mould line has no opening "${r.opening}"`);
    return { ...r, opening };
  });
  return { ...build.model, regions, layout, mould };
}
