/**
 * WHICH BODIES' ORBIT LINES A MAP VIEW DRAWS (package home-by-role, the lead's decision of 2026-12-02).
 * PROVISIONAL: the system map is map-multiplayer's to design; until then this is the rule, and it is today's
 * picture on a library whose star is not above its bodies in the tree.
 *
 * S is the star (the snapshot's `starId`), F the body of the view's frame (`snapshot.frame.origin`: the sphere
 * of influence the view's focus is in). The SYSTEM HEAD of a body is the ancestor-or-self whose parent is S: the
 * planet a moon belongs to, a planet itself. On a library where the star is not above a body (the tree hangs
 * from the home planet and the star is drawn by a formula), and for S itself, it is the root of the body's tree.
 *
 *   1. A body whose parent is NOT S (a moon): its line is drawn exactly when its system head is F's system
 *      head, the view being inside its planetary system; at every zoom.
 *   2. A body whose parent IS S (a planet, a dwarf planet): its line is drawn only when F is S, or when the
 *      view's extent exceeds the sphere of influence of F's system head: the player has zoomed out of the
 *      planet's sphere. A head without a sphere of influence (the root of a tree) is never left.
 *   3. A body that is not an attractor, or has no parent or no orbit, has no line (the caller's test, as ever).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { CameraState } from '@/core/contracts/render';
import type { SimSnapshot } from '@/core/contracts/sim';
import { v3, type Vec3 } from '@/core/math/vec3';

/** The system head of a body (see the header). An id the library does not know is its own head. */
export function systemHead(defs: DefLibrary, bodyId: string, starId: string): string {
  let id = bodyId;
  // A tree is no deeper than it has bodies: no loop on a broken parent chain.
  for (let depth = Object.keys(defs.bodies).length; depth > 0; depth--) {
    const parent = defs.bodies[id]?.parent ?? null;
    if (parent === null || parent === starId) return id;
    id = parent;
  }
  return id;
}

/**
 * THE VIEW'S SYSTEM: the body of the view's frame (`snapshot.frame.origin`), its ancestors up to the root of the
 * tree, the star, and the frame body's attractor children. The bodies a line of the view can go behind before
 * any other: the map's occluders are chosen by it (scene.ts with occlusion.ts `orderOccluders`), as the
 * renderer's frame bodies are by the same rule (src/render/core/frame/bodies.ts `focusSystem`).
 */
export function viewSystem(snapshot: SimSnapshot, defs: DefLibrary): ReadonlySet<string> {
  const frameBodyId = snapshot.frame.origin.bodyId;
  const ids = new Set<string>([frameBodyId, snapshot.starId]);
  let parent = defs.bodies[frameBodyId]?.parent ?? null;
  // A tree is no deeper than it has bodies: no loop on a broken parent chain.
  for (let depth = Object.keys(defs.bodies).length; parent !== null && depth > 0; depth--) {
    ids.add(parent);
    parent = defs.bodies[parent]?.parent ?? null;
  }
  for (const b of snapshot.bodies) {
    const def = defs.bodies[b.id];
    if (def?.parent === frameBodyId && def.gravityRole === 'attractor') ids.add(b.id);
  }
  return ids;
}

/**
 * The extent of a map view at a point: half the height of the picture at the point's distance from the eye, m
 * (what of the plane through the point, facing the camera, fits between the middle and the upper edge).
 */
export function viewExtentAt(camera: Pick<CameraState, 'positionRoot' | 'fovY'>, pointRoot: Vec3): number {
  return v3.dist(camera.positionRoot, pointRoot) * Math.tan(camera.fovY / 2);
}

/** What the rule needs of a view, taken once per scene (`orbitLineView`). */
export interface OrbitLineView {
  starId: string;
  /** The body of the view's frame, and its system head. */
  frameBodyId: string;
  frameHeadId: string;
  /** True when the view's extent exceeds the sphere of influence of the frame body's system head. */
  beyondHead: boolean;
}

/** The view of a scene for the rule: the snapshot's frame and star, and the camera's extent at the frame body's system head. */
export function orbitLineView(snapshot: SimSnapshot, defs: DefLibrary, camera: Pick<CameraState, 'positionRoot' | 'fovY'>): OrbitLineView {
  const starId = snapshot.starId;
  const frameBodyId = snapshot.frame.origin.bodyId;
  const frameHeadId = systemHead(defs, frameBodyId, starId);
  const head = snapshot.bodies.find((b) => b.id === frameHeadId);
  const soi = head?.soiRadius ?? null;
  const beyondHead = head !== undefined && soi !== null && soi > 0 && viewExtentAt(camera, head.rRoot) > soi;
  return { starId, frameBodyId, frameHeadId, beyondHead };
}

/** True when the orbit line of body `bodyId` (an attractor with a parent and an orbit) is drawn in the view (rules 1 and 2 of the header). */
export function bodyOrbitLineDrawn(defs: DefLibrary, bodyId: string, view: OrbitLineView): boolean {
  const parent = defs.bodies[bodyId]?.parent ?? null;
  if (parent !== view.starId) return systemHead(defs, bodyId, view.starId) === view.frameHeadId;
  return view.frameBodyId === view.starId || view.beyondHead;
}
