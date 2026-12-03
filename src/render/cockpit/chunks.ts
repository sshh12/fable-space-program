/**
 * The full detail level of an interior in chunks: what the feature draws of it is the chunks the camera's
 * frustum reaches. Pure (the cabin's worker builds the chunks beside the geometry; the feature selects the
 * runs every frame).
 */
import type { Vec3 } from '@/core/math';
import type { CockpitModel } from './build';
import { VERTEX_STRIDE } from './mesh';

/** A run of consecutive triangles of one assembly of the full detail level, with its bounding sphere (part frame). */
export interface Chunk {
  start: number;
  count: number;
  centre: Vec3;
  radius: number;
  family: string;
}
/** Triangles per chunk of the full detail level (frustum culling granularity). */
const CHUNK_TRIANGLES = 768;
/** Margin of a chunk's bounding sphere for its animated controls (levers, guards, hand controllers), m. */
const CHUNK_MARGIN = 0.04;

/**
 * The chunks of the full detail level: runs of at most CHUNK_TRIANGLES consecutive triangles of one assembly
 * (the builders emit part after part, so a run is a patch of wall, a row of switches, one couch pad), each
 * with the sphere that holds it.
 */
export function buildChunks(model: Pick<CockpitModel, 'mesh'>): Chunk[] {
  const mesh = model.mesh;
  const f32 = new Float32Array(mesh.vertices);
  const r = mesh.ranges.lod0!;
  const chunks: Chunk[] = [];
  const close = (start: number, end: number, group: number): void => {
    if (end <= start) return;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = start; i < end; i++) {
      const o = (mesh.indices[i]! * VERTEX_STRIDE) / 4;
      for (let k = 0; k < 3; k++) {
        const x = f32[o + k]!;
        if (x < min[k]!) min[k] = x;
        if (x > max[k]!) max[k] = x;
      }
    }
    const centre = { x: (min[0]! + max[0]!) / 2, y: (min[1]! + max[1]!) / 2, z: (min[2]! + max[2]!) / 2 };
    let r2 = 0;
    for (let i = start; i < end; i++) {
      const o = (mesh.indices[i]! * VERTEX_STRIDE) / 4;
      r2 = Math.max(r2, (f32[o]! - centre.x) ** 2 + (f32[o + 1]! - centre.y) ** 2 + (f32[o + 2]! - centre.z) ** 2);
    }
    chunks.push({ start, count: end - start, centre, radius: Math.sqrt(r2) + CHUNK_MARGIN, family: mesh.groupNames[group]!.split(':')[0]! });
  };
  let start = r.start;
  let group = -1;
  for (let i = r.start; i < r.start + r.count; i += 3) {
    const g = mesh.vertexGroup[mesh.indices[i]!]!;
    if (g !== group || i - start >= CHUNK_TRIANGLES * 3) {
      close(start, i, group);
      start = i;
      group = g;
    }
  }
  close(start, r.start + r.count, group);
  return chunks;
}

/**
 * The index runs to draw: the chunks whose sphere reaches into the view frustum (the four side planes of
 * `viewProj`, camera-relative ROOT; part frame -> ROOT by the rotation rows `rot` and `origin`), neighbours
 * merged into one draw. `cull` false: every chunk; chunks of the `without` families are left out.
 */
export function visibleRuns(chunks: readonly Chunk[], viewProj: ArrayLike<number>, rot: ArrayLike<number>, origin: Vec3, cull: boolean, without: readonly string[] = []): { start: number; count: number }[] {
  const m = viewProj;
  // Planes row3 +- row0, row3 +- row1 of the column-major matrix, normalised.
  const planes: [number, number, number, number][] = [];
  for (const [row, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const a = m[3]! + sign * m[row]!;
    const b = m[7]! + sign * m[4 + row]!;
    const c = m[11]! + sign * m[8 + row]!;
    const d = m[15]! + sign * m[12 + row]!;
    const l = Math.hypot(a, b, c) || 1;
    planes.push([a / l, b / l, c / l, d / l]);
  }
  const runs: { start: number; count: number }[] = [];
  for (const ch of chunks) {
    if (without.length > 0 && without.includes(ch.family)) continue;
    if (cull) {
      const p = ch.centre;
      const x = rot[0]! * p.x + rot[1]! * p.y + rot[2]! * p.z + origin.x;
      const y = rot[3]! * p.x + rot[4]! * p.y + rot[5]! * p.z + origin.y;
      const z = rot[6]! * p.x + rot[7]! * p.y + rot[8]! * p.z + origin.z;
      if (planes.some((pl) => pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < -ch.radius)) continue;
    }
    const last = runs[runs.length - 1];
    if (last && last.start + last.count === ch.start) last.count += ch.count;
    else runs.push({ start: ch.start, count: ch.count });
  }
  return runs;
}
