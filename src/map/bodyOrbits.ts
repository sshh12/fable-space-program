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

/**
 * THE MAP'S FOCUS BODY: the camera's `focusBodyId`; for a craft in focus the body whose sphere it is in; with
 * neither (a lab's free camera) the body of the view's frame.
 */
export function mapFocusBodyId(snapshot: SimSnapshot, camera: Pick<CameraState, 'focusBodyId' | 'focusVesselId'>): string {
  if (camera.focusBodyId) return camera.focusBodyId;
  const v = camera.focusVesselId ? snapshot.vessels.find((x) => x.id === camera.focusVesselId) : undefined;
  return v ? v.bodyId : snapshot.frame.origin.bodyId;
}

/**
 * WHICH BODIES THE MAP NAMES (flight-view round, 2026-12-08; the lead's finding 2: at the Earth's scale the map
 * named PLUTO, CERES, SATURN, URANUS, MARS and VENUS in its margins because they lay in that direction). A body is
 * LABELLED when
 *   1. it is in the FOCUS SYSTEM: the map's focus body F (`mapFocusBodyId`), F's parent, F's attractor moons;
 *   2. it is the pilot's target, or on her path: the body of a patch of the current or the planned trajectory,
 *      the next body of one, or the body of a marker on one;
 *   3. the view is wide enough that its orbit is in the picture: its orbit line is drawn in this view
 *      (`bodyOrbitLineDrawn`) and its farthest distance from its parent is within the picture's half-height at
 *      the parent (`viewExtentAt`).
 * Anything else that lies in the picture by its direction alone is drawn as a dot: no name, no count, no sphere of
 * influence, never a cluster's head (the caller's part). A moon whose planet is neither labelled nor the star is
 * not drawn at all (a second dot on its planet's).
 */
export function labelledBodies(snapshot: SimSnapshot, defs: DefLibrary, camera: Pick<CameraState, 'positionRoot' | 'fovY' | 'focusBodyId' | 'focusVesselId'>, view: OrbitLineView): ReadonlySet<string> {
  const ids = new Set<string>();
  const focusId = mapFocusBodyId(snapshot, camera);
  ids.add(focusId);
  const parent = defs.bodies[focusId]?.parent ?? null;
  if (parent !== null) ids.add(parent);
  for (const b of snapshot.bodies) {
    const def = defs.bodies[b.id];
    if (def?.parent === focusId && def.gravityRole === 'attractor') ids.add(b.id);
  }
  const target = snapshot.readouts.target?.ref;
  if (target?.kind === 'body') ids.add(target.id);
  for (const list of [snapshot.patches.current, snapshot.patches.planned]) {
    for (const p of list) {
      ids.add(p.bodyId);
      if (p.nextBodyId) ids.add(p.nextBodyId);
      for (const m of p.markers) ids.add(m.bodyId);
    }
  }
  for (const b of snapshot.bodies) {
    if (ids.has(b.id) || !b.orbit) continue;
    const def = defs.bodies[b.id];
    if (!def?.parent || def.gravityRole !== 'attractor' || !bodyOrbitLineDrawn(defs, b.id, view)) continue;
    const p = snapshot.bodies.find((x) => x.id === def.parent);
    if (!p) continue;
    const far = b.orbit.period !== null ? b.orbit.a * (1 + b.orbit.e) : Infinity;
    if (far <= viewExtentAt(camera, p.rRoot)) ids.add(b.id);
  }
  return ids;
}

/** Whether an unlabelled body is drawn as a dot (true) or not at all: a moon of a planet that is itself unnamed is not. */
export function unlabelledBodyDrawn(defs: DefLibrary, bodyId: string, starId: string, labelled: ReadonlySet<string>): boolean {
  const parent = defs.bodies[bodyId]?.parent ?? null;
  return parent === null || parent === starId || labelled.has(parent);
}
