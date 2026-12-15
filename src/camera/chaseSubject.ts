/**
 * THE CHASE VIEW'S SUBJECT: WHAT THE CRAFT IS AT THIS MOMENT (flight-view round, 2026-12-08; the lead's finding 3:
 * under parachutes the chase camera framed the capsule alone, the risers left the top of the picture and no
 * canopy was in any of the mission's pictures).
 *
 * The subject is the vessel's drawn extent: the sphere about its centre of mass that holds its parts
 * (`vesselRadiusAboutCom`), and with canopies out (a parachute module `reefed` or `full`, the vessel in the air:
 * not landed, not splashed - at the splash they collapse on the water) each canopy cluster as it is drawn
 * (src/render/vfx/chutes.ts: the skirt at the end of the lines, `lineLength` from the attach point along the
 * module's `lineDir`; the dome above it; a cluster of `count` canopies side by side). `chaseSubject` returns the
 * smallest sphere found by growing the vessel's sphere over each canopy's: its centre's offset from the centre
 * of mass (ROOT axes) and its radius as a factor on the vessel's own radius (1 and no offset without canopies).
 *
 * THE CANOPY AS DRAWN (flight-view round 2: under the reefed mains the canopies left the top of the picture - a reefed
 * canopy is a bulb on a long throat of cloth, and round 1's sphere took it for a dome a third of its radius tall).
 * Each canopy is bounded as the effects draw it (src/render/vfx/canopyModel.ts, from the canopy style of the effects'
 * data, data/defs/visuals/plumes.json `parachutes`): its skirt at the end of the lines, its cloth above it no higher
 * than the cloth's length from the vent to the skirt (`goreLengthRatio` x (1 - `ventFraction`) of the radius R,
 * whatever the inflation: the cloth cannot stand taller than it is long), no wider than its projected radius
 * (R sqrt(inflation), never under the streaming canopy's `streamRadius`) and the cloth's flutter (CANOPY_FLUTTER);
 * a cluster's canopies stand round the lines' axis, their axes tilted out so that neighbours stand `clusterGap`
 * diameters apart (the effects' `clusterAngle`, with its slack at its largest).
 *
 * The rig eases its look point and its size onto that sphere with a critically damped spring (`SubjectSpring`,
 * about 1.5 s to settle; no step in position or velocity when the canopies come out, when the drogues give way to
 * the mains, or when they collapse), and FITS IT INTO THE FREE AREA OF THE PICTURE (`chaseFreeFrame`; chaseRig.ts):
 * the pilot's zoom and turn stay offsets on it (a factor on the default distance, the angles about the look point).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { VesselSnapshot } from '@/core/contracts/sim';
import { getSection } from '@/core/defs/loader';
import { quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';

/** Natural frequency of the subject's spring, 1/s (critically damped: 94 % of a change in 1.5 s). */
export const CHASE_SUBJECT_OMEGA = 3.2;

/**
 * THE FREE AREA OF THE PICTURE (flight-view round 2): the rectangle a page's flight display leaves free of its
 * panels - for the HUD, between its top plates and its bottom housing, between its side columns (`HudImpl.freeArea`,
 * read from its own layout) - in any one unit (CSS pixels), with the picture's size in the same unit. The chase rig
 * is given it by the page (`ChaseRigOptions.freeArea`); none given: the whole picture.
 */
export interface ChaseFreeArea {
  width: number;
  height: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The subject's picture is held this share of the free area's half-extent inside it, on every side. */
export const CHASE_FREE_MARGIN = 0.08;

/**
 * How a subject is framed in a picture's free area: `shift` the lens shift (CameraState.lensShift: x right, y up,
 * fractions of the half viewport) that puts the view axis - the subject's centre - at the free area's centre, and
 * `tan` the tangent of the largest angular radius a sphere about the axis may have to stand inside it with the margin.
 * Without a free area: the whole picture, its height bounding (no shift).
 */
export function chaseFreeFrame(area: ChaseFreeArea | null, fovY: number): { shift: [number, number]; tan: number } {
  const tanY = Math.tan(fovY / 2);
  const keep = 1 - CHASE_FREE_MARGIN;
  if (!area || !(area.width > 0) || !(area.height > 0) || !(area.x1 > area.x0) || !(area.y1 > area.y0)) return { shift: [0, 0], tan: keep * tanY };
  const top = 1 - (2 * area.y0) / area.height;
  const bottom = 1 - (2 * area.y1) / area.height;
  const left = (2 * area.x0) / area.width - 1;
  const right = (2 * area.x1) / area.width - 1;
  const aspect = area.width / area.height;
  const half = Math.min((top - bottom) / 2, ((right - left) / 2) * aspect);
  return { shift: [(left + right) / 2, (top + bottom) / 2], tan: keep * half * tanY };
}

/** The distance from which a sphere of radius `radius` about the view axis subtends an angular radius of tangent `tan`. */
export function chaseFitDistance(radius: number, tan: number): number {
  return (radius * Math.sqrt(1 + tan * tan)) / tan;
}

/**
 * How much of the free-area framing a subject `factor` times the craft's radius takes (0: the craft alone, framed
 * as it always was - the default distance, no lens shift; 1: from twice the craft's radius on). A smooth step: the
 * subject's spring moves the factor without a step, and the framing follows it.
 */
export function chaseFreeWeight(factor: number): number {
  const t = Math.min(1, Math.max(0, factor - 1));
  return t * t * (3 - 2 * t);
}

/** The cloth's flutter, breathing and pleats move it at most this share of its radius out (canopyModel / chutes.ts' shader). */
export const CANOPY_FLUTTER = 0.25;

/** The canopy style numbers the bound reads (data/defs/visuals/plumes.json `parachutes.<mode>`). */
interface CanopyStyle {
  ventFraction: number;
  goreLengthRatio: number;
  clusterGap: number;
  streamRadius: number;
}
const styles = new WeakMap<DefLibrary, Record<string, CanopyStyle>>();
function canopyStyle(defs: DefLibrary, mode: string): CanopyStyle {
  let all = styles.get(defs);
  if (!all) {
    all = getSection<{ parachutes: Record<string, CanopyStyle> }>(defs, 'visuals/plumes').parachutes;
    styles.set(defs, all);
  }
  const s = all[mode];
  if (!s || ![s.ventFraction, s.goreLengthRatio, s.clusterGap, s.streamRadius].every((x) => typeof x === 'number' && Number.isFinite(x))) {
    throw new Error(`chaseSubject: visuals/plumes parachutes.${mode} states no canopy style (ventFraction, goreLengthRatio, clusterGap, streamRadius)`);
  }
  return s;
}

export interface ChaseSubject {
  /** Offset of the subject's centre from the vessel's centre of mass, ROOT axes, m. */
  offset: Vec3;
  /** The subject's radius over the vessel's own radius about its centre of mass (1: the vessel alone). */
  factor: number;
  /** The vessel's own radius about its centre of mass, m (what `factor` multiplies). */
  vesselRadius: number;
  /** Canopy clusters counted (0: the vessel alone). */
  canopies: number;
}

/** Grow sphere (c, r) to hold sphere (c2, r2). */
function grow(c: Vec3, r: number, c2: Vec3, r2: number): { c: Vec3; r: number } {
  const d = v3.dist(c, c2);
  if (d + r2 <= r) return { c, r };
  if (d + r <= r2) return { c: c2, r: r2 };
  const R = (d + r + r2) / 2;
  return { c: v3.add(c, v3.scale(v3.sub(c2, c), (R - r) / d)), r: R };
}

/**
 * The vessel's drawn extent now (see the header). `vesselRadius` is the radius about the centre of mass the rig
 * frames the vessel by (`vesselRadiusAboutCom`, else the bounding radius).
 */
export function chaseSubject(defs: DefLibrary, v: VesselSnapshot, vesselRadius: number): ChaseSubject {
  const r0 = Math.max(0.5, vesselRadius);
  const alone: ChaseSubject = { offset: v3.zero(), factor: 1, vesselRadius: r0, canopies: 0 };
  let c = v.comLocal;
  let r = r0;
  let canopies = 0;
  for (const s of canopySpheres(defs, v)) {
    const g = grow(c, r, s.centre, s.radius);
    c = g.c;
    r = g.r;
    canopies++;
  }
  if (canopies === 0) return alone;
  return { offset: quat.rotate(v.q, v3.sub(c, v.comLocal)), factor: r / r0, vesselRadius: r0, canopies };
}

/**
 * Each deployed canopy cluster as drawn: its sphere's centre in the VES frame and its radius, m. None for a craft on
 * the ground or the water (at the splash the canopies collapse on the water), or with no canopy reefed or full.
 * The projected radius grows with the drag area (inflation is its share of the open canopy's), never thinner than the
 * streaming canopy; the cloth stands at most its length above the skirt. Each canopy's sphere is about the middle of
 * its cylinder (skirt to the cloth's top, its radius with the flutter; a streaming canopy - not yet filled - whips
 * sideways by up to 0.22 of its height at its free end); a cluster's canopies have their axes tilted out by the
 * effects' cluster angle (its slack at its largest, 1.47, and its sway, 3 %), their middles on a circle about the
 * lines' axis.
 */
export function canopySpheres(defs: DefLibrary, v: VesselSnapshot): { centre: Vec3; radius: number }[] {
  const out: { centre: Vec3; radius: number }[] = [];
  if (v.situation === 'landed' || v.situation === 'splashed' || v.situation === 'prelaunch') return out;
  for (const p of v.parts) {
    const def = defs.parts[p.def];
    if (!def) continue;
    for (let mi = 0; mi < p.modules.length; mi++) {
      const st = p.modules[mi]!;
      const md = def.modules[mi];
      if (st.type !== 'parachute' || md?.type !== 'parachute' || (st.state !== 'reefed' && st.state !== 'full')) continue;
      const len = v3.len(st.lineDir);
      if (!(len > 0)) continue;
      const dir = v3.scale(st.lineDir, 1 / len);
      const style = canopyStyle(defs, md.mode);
      const R = md.canopyDiameter / 2;
      const rp = R * Math.max(Math.sqrt(Math.min(1, Math.max(0, st.inflation))), style.streamRadius);
      const height = R * style.goreLengthRatio * (1 - style.ventFraction);
      const L = md.lineLength;
      const whip = st.inflation < 0.08 ? 0.22 * height : 0;
      const own = Math.hypot(rp * (1 + CANOPY_FLUTTER) + whip, height / 2);
      const circum = md.count > 1 ? (1.47 * 1.03 * rp * style.clusterGap) / Math.sin(Math.PI / md.count) : 0;
      const tilt = Math.asin(Math.min(0.8, circum / Math.max(L, 1e-3)));
      const reach = L + height / 2;
      const attach = v3.add(p.localPos, quat.rotate(p.localRot, v3.fromTuple(md.attach)));
      out.push({ centre: v3.addScaled(attach, dir, reach * Math.cos(tilt)), radius: reach * Math.sin(tilt) + own });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ THE FLIGHT's LAW
//
// AT THE DEFAULT FRAMING THE CRAFT AND WHAT ITS ENGINE DOES ARE NEVER UNDER THE HUD (the lead's law of 2026-12-15,
// app builder 8; mission-pictures review 1, faults 11 and 5: at lift-off the navball covered the flame, in the lunar
// descent the engine and the ground under it, under the chutes the risers ran behind the altitude plate). A rig given
// the page's free area (`ChaseRigOptions.freeArea`: the game, the flight-ui lab) frames the craft's BOX TOGETHER WITH
// WHAT IT IS DOING inside that rectangle:
//  - the craft's box: the box of its parts' envelope cylinders (`PartDef.bounds`) in the craft's own axes;
//  - while an engine burns, the first lengths of its plume: CHASE_PLUME_DIAMETERS exit diameters from each nozzle
//    along its exhaust (more of it at a higher throttle), widening as a flame does;
//  - near a surface, the ground under it: within CHASE_GROUND_NEAR craft sizes of the ground (radar altitude) the
//    point under its lowest point, eased out by CHASE_GROUND_FAR sizes (the descent's last tens of metres, a lift-off);
//  - once a chute is out, its canopies and their lines (each cluster's sphere as drawn, `canopySpheres`);
//  - in an entry (`chaseEntryShare`), the first CHASE_TRAIL_SIZES craft sizes of the trail behind it.
// The fit (`chaseFit`) is exact for a perspective camera: the least distance from which every point stands inside the
// free rectangle (CHASE_FREE_MARGIN of its half-extent inside each edge) with the look point moved in the picture's
// plane to centre them; the rig eases the fit with the subject's spring and keeps the player's zoom a factor on it.

/** Plume framed behind a burning engine's nozzle, in exit diameters at full throttle (the bright flame's first lengths). */
export const CHASE_PLUME_DIAMETERS = 12;
/** ...its half-width at that length, a share of the length (a sea-level flame widening at about 10 degrees). */
export const CHASE_PLUME_SPREAD = 0.18;
/** The ground under the craft is framed whole within this many craft sizes of it (radar altitude)... */
export const CHASE_GROUND_NEAR = 3;
/** ...and not at all from this many on (eased between: no step in the framing). */
export const CHASE_GROUND_FAR = 6;
/** The ground's patch about the point under the craft, as a share of the craft's size (its feet and shadow). */
export const CHASE_GROUND_PATCH = 0.6;
/** The entry's trail framed behind the craft, in craft sizes, at the full entry share. */
export const CHASE_TRAIL_SIZES = 3;
/** The fit never puts the eye nearer than this share of the craft's size in front of the nearest point. */
const CHASE_NEAR_SHARE = 0.25;

/**
 * The craft's box in its own (VES) axes, m: the box of its parts' envelope cylinders (`PartDef.bounds`); null when no
 * part states one.
 */
export function craftBoxOf(defs: DefLibrary, v: VesselSnapshot): { lo: Vec3; hi: Vec3 } | null {
  let lo: Vec3 | null = null;
  let hi: Vec3 | null = null;
  for (const p of v.parts) {
    const b = defs.parts[p.def]?.bounds;
    if (!b) continue;
    const axis = quat.rotate(p.localRot, v3.unitY());
    const mid = v3.add(p.localPos, v3.scale(axis, 0.5 * (b.yMax + b.yMin)));
    const h = 0.5 * (b.yMax - b.yMin);
    // A cylinder's extent along a frame axis e: |a.e| h + R sqrt(1 - (a.e)^2).
    const ext = (a: number): number => Math.abs(a) * h + b.radius * Math.sqrt(Math.max(0, 1 - a * a));
    const e = { x: ext(axis.x), y: ext(axis.y), z: ext(axis.z) };
    const l = v3.sub(mid, e);
    const u = v3.add(mid, e);
    lo = lo ? { x: Math.min(lo.x, l.x), y: Math.min(lo.y, l.y), z: Math.min(lo.z, l.z) } : l;
    hi = hi ? { x: Math.max(hi.x, u.x), y: Math.max(hi.y, u.y), z: Math.max(hi.z, u.z) } : u;
  }
  return lo && hi ? { lo, hi } : null;
}

/** What the law's extent needs of the moment besides the vessel (all optional: absent, the term is left out). */
export interface ChaseExtentContext {
  /** Radar altitude of the craft's lowest point over the ground or sea under it, m (the active craft's read-out). */
  radarAltitude?: number | null;
  /** Unit local vertical at the craft, ROOT (away from its body). */
  up?: Vec3 | null;
  /** The entry share now (0..1, eased) and the unit air-relative velocity, ROOT. */
  entryShare?: number;
  airDir?: Vec3 | null;
}

export interface ChaseExtent {
  /** Points whose hull the default framing holds, ROOT axes, as offsets from the centre of mass, m (the craft's box first: 8). */
  points: Vec3[];
  /** Spheres the default framing holds whole (the canopy clusters): centres as offsets from the centre of mass, ROOT, and radii, m. */
  spheres: { centre: Vec3; radius: number }[];
  /** The craft's size (its box's half-diagonal), m. */
  size: number;
}

/** The craft's box with what it is doing (see THE FLIGHT's LAW above). */
export function chaseExtent(defs: DefLibrary, v: VesselSnapshot, ctx: ChaseExtentContext = {}): ChaseExtent {
  const toRoot = (pVes: Vec3): Vec3 => quat.rotate(v.q, v3.sub(pVes, v.comLocal));
  const points: Vec3[] = [];
  const box = craftBoxOf(defs, v);
  let size: number;
  if (box) {
    for (const x of [box.lo.x, box.hi.x]) for (const y of [box.lo.y, box.hi.y]) for (const z of [box.lo.z, box.hi.z]) points.push(toRoot({ x, y, z }));
    size = Math.max(0.5, 0.5 * v3.dist(box.lo, box.hi));
  } else {
    // No part states an envelope: the bounding sphere about the VES origin, as a cube.
    const r = Math.max(0.5, v.boundingRadius);
    for (const x of [-r, r]) for (const y of [-r, r]) for (const z of [-r, r]) points.push(toRoot({ x, y, z }));
    size = r * Math.sqrt(3);
  }
  // The ground under the craft (near a surface): the plane `radar` under the box's lowest point along the local vertical.
  const up = ctx.up ?? null;
  const radar = ctx.radarAltitude;
  const grounded = up !== null && radar !== undefined && radar !== null && Number.isFinite(radar) && v.situation !== 'splashed';
  let lowest = 0;
  if (up) for (const q of points) lowest = Math.min(lowest, v3.dot(q, up));
  const groundLevel = grounded ? lowest - Math.max(0, radar) : -Infinity;
  /** A plume's point no lower than the ground under the craft: the flame spreads on the ground, it does not go into it. */
  const onGround = (q: Vec3): Vec3 => {
    if (!up) return q;
    const h = v3.dot(q, up);
    return h < groundLevel ? v3.addScaled(q, up, groundLevel - h) : q;
  };
  // The plume's first lengths while an engine burns.
  for (const p of v.parts) {
    const def = defs.parts[p.def];
    if (!def) continue;
    for (let mi = 0; mi < p.modules.length; mi++) {
      const st = p.modules[mi]!;
      const md = def.modules[mi];
      if (st.type !== 'engine' || md?.type !== 'engine' || !(st.thrust > 0)) continue;
      const share = Math.sqrt(Math.min(1, Math.max(0.0625, st.throttleActual)));
      for (const n of md.nozzles) {
        const exit = toRoot(v3.add(p.localPos, quat.rotate(p.localRot, v3.fromTuple(n.pos))));
        const dir = v3.normalize(quat.rotate(v.q, quat.rotate(p.localRot, v3.fromTuple(n.dir))));
        const len = CHASE_PLUME_DIAMETERS * n.exitDiameter * share;
        const end = v3.addScaled(exit, dir, len);
        const a = v3.normalize(v3.cross(dir, Math.abs(dir.x) < 0.9 ? v3.unitX() : v3.unitY()));
        const b = v3.cross(dir, a);
        const w = CHASE_PLUME_SPREAD * len + 0.5 * n.exitDiameter;
        points.push(onGround(exit), ...[v3.addScaled(end, a, w), v3.addScaled(end, a, -w), v3.addScaled(end, b, w), v3.addScaled(end, b, -w)].map(onGround));
      }
    }
  }
  // The ground under it near a surface: the point under the box's lowest point, with a patch about it.
  if (grounded && up && radar !== undefined && radar !== null) {
    const t = Math.min(1, Math.max(0, (radar / size - CHASE_GROUND_NEAR) / (CHASE_GROUND_FAR - CHASE_GROUND_NEAR)));
    const w = 1 - t * t * (3 - 2 * t);
    if (w > 0) {
      const under = v3.scale(up, lowest - w * Math.max(0, radar));
      const a = v3.normalize(v3.cross(up, Math.abs(up.x) < 0.9 ? v3.unitX() : v3.unitY()));
      const b = v3.cross(up, a);
      const r = CHASE_GROUND_PATCH * size * w;
      points.push(under, v3.addScaled(under, a, r), v3.addScaled(under, a, -r), v3.addScaled(under, b, r), v3.addScaled(under, b, -r));
    }
  }
  // The canopies and their lines (the lines run from the craft to the canopies: inside the hull of both), each cluster
  // held whole as the sphere that bounds it as drawn.
  const spheres = canopySpheres(defs, v).map((c) => ({ centre: toRoot(c.centre), radius: c.radius }));
  // The entry's trail.
  const share = ctx.entryShare ?? 0;
  if (share > 0 && ctx.airDir) {
    const back = v3.neg(ctx.airDir);
    const end = v3.scale(back, CHASE_TRAIL_SIZES * size * share);
    const a = v3.normalize(v3.cross(back, Math.abs(back.x) < 0.9 ? v3.unitX() : v3.unitY()));
    const b = v3.cross(back, a);
    const w = 0.6 * size;
    points.push(v3.addScaled(end, a, w), v3.addScaled(end, a, -w), v3.addScaled(end, b, w), v3.addScaled(end, b, -w));
  }
  return { points, spheres, size };
}

/** The free rectangle in picture coordinates (NDC: x right, y up): its centre and half-extents with the margin. */
export interface ChaseFreeRect {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
}

/** The free rectangle of `area` (null: the whole picture), CHASE_FREE_MARGIN inside each edge. */
export function chaseFreeRect(area: ChaseFreeArea | null): ChaseFreeRect {
  const keep = 1 - CHASE_FREE_MARGIN;
  if (!area || !(area.width > 0) || !(area.height > 0) || !(area.x1 > area.x0) || !(area.y1 > area.y0)) return { cx: 0, cy: 0, hw: keep, hh: keep };
  const top = 1 - (2 * area.y0) / area.height;
  const bottom = 1 - (2 * area.y1) / area.height;
  const left = (2 * area.x0) / area.width - 1;
  const right = (2 * area.x1) / area.width - 1;
  return { cx: (left + right) / 2, cy: (top + bottom) / 2, hw: (keep * (right - left)) / 2, hh: (keep * (top - bottom)) / 2 };
}

/**
 * THE FIT: for a camera of orientation `qView` (view +Z toward the viewer) and vertical field `fovY` over a picture of
 * `aspect`, the least distance `d` from the look point and the look point's move in the picture's plane (`tx` right,
 * `ty` up, m) from which every one of `points` (offsets from the centre of mass, ROOT) stands inside `rect` once the
 * lens shift puts the view axis at the rectangle's centre. Exact under perspective: a point at (x, y) across the axis
 * and z beyond the look point is inside when |x - tx| <= hw tanX (d + z); over all pairs this is
 * d >= [max(x/k - z) + max(-x/k - z)] / 2 (k = hw tanX), and likewise for y. A sphere of radius r is inside a side's
 * plane exactly when its centre is r sqrt(1 + k^2) inside the point's bound (the plane's normal is (1, -k) / sqrt(1 + k^2)
 * in x and z): each of `spheres` enters as its centre moved out by that much toward each side.
 */
export function chaseFit(
  points: readonly Vec3[],
  spheres: readonly { centre: Vec3; radius: number }[],
  qView: { x: number; y: number; z: number; w: number },
  fovY: number,
  aspect: number,
  rect: ChaseFreeRect,
  size: number,
): { tx: number; ty: number; d: number } {
  const right = quat.rotate(qView, v3.unitX());
  const up = quat.rotate(qView, v3.unitY());
  const fwd = quat.rotate(qView, { x: 0, y: 0, z: -1 });
  const tanY = Math.tan(fovY / 2);
  const kx = Math.max(1e-6, rect.hw * tanY * aspect);
  const ky = Math.max(1e-6, rect.hh * tanY);
  let ax = -Infinity;
  let bx = -Infinity;
  let ay = -Infinity;
  let by = -Infinity;
  let near = -Infinity;
  // Each item: its x and y across the axis, z beyond the look point, and how far out it reaches toward the sides
  // (0 for a point; r sqrt(1 + k^2) for a sphere) and toward the eye (r).
  const items: { x: number; y: number; z: number; ex: number; ey: number; ez: number }[] = [];
  for (const p of points) items.push({ x: v3.dot(p, right), y: v3.dot(p, up), z: v3.dot(p, fwd), ex: 0, ey: 0, ez: 0 });
  for (const s of spheres) {
    const c = s.centre;
    items.push({ x: v3.dot(c, right), y: v3.dot(c, up), z: v3.dot(c, fwd), ex: s.radius * Math.sqrt(1 + kx * kx), ey: s.radius * Math.sqrt(1 + ky * ky), ez: s.radius });
  }
  for (const it of items) {
    ax = Math.max(ax, (it.x + it.ex) / kx - it.z);
    bx = Math.max(bx, (-it.x + it.ex) / kx - it.z);
    ay = Math.max(ay, (it.y + it.ey) / ky - it.z);
    by = Math.max(by, (-it.y + it.ey) / ky - it.z);
    near = Math.max(near, -it.z + it.ez);
  }
  if (items.length === 0) return { tx: 0, ty: 0, d: size };
  const d = Math.max((ax + bx) / 2, (ay + by) / 2, near + CHASE_NEAR_SHARE * size);
  // The look point's move: the middle of the interval every item allows at that distance.
  let lox = -Infinity;
  let hix = Infinity;
  let loy = -Infinity;
  let hiy = Infinity;
  for (const it of items) {
    const depth = d + it.z;
    lox = Math.max(lox, it.x + it.ex - kx * depth);
    hix = Math.min(hix, it.x - it.ex + kx * depth);
    loy = Math.max(loy, it.y + it.ey - ky * depth);
    hiy = Math.min(hiy, it.y - it.ey + ky * depth);
  }
  return { tx: (lox + hix) / 2, ty: (loy + hiy) / 2, d };
}

/** The entry's sheath is framed from this plasma intensity (`VesselAeroState.plasmaIntensity`, the effects' own driver)... */
export const CHASE_ENTRY_FROM = 0.02;
/** ...and wholly from this one. */
export const CHASE_ENTRY_FULL = 0.12;

/** The entry share the moment asks for (before easing): 0 outside an entry's sheath, 1 in it, smooth between. */
export function chaseEntryTarget(v: VesselSnapshot): number {
  const p = v.aero?.plasmaIntensity ?? 0;
  const t = Math.min(1, Math.max(0, (p - CHASE_ENTRY_FROM) / (CHASE_ENTRY_FULL - CHASE_ENTRY_FROM)));
  return t * t * (3 - 2 * t);
}

/**
 * A critically damped spring on the subject (offset, ROOT axes, and the log of the factor), stepped exactly for
 * a constant target over each frame: x(t) = x* + (d + (u + w d) t) e^(-w t), d = x - x*, u = x'.
 */
export class SubjectSpring {
  offset: Vec3 = v3.zero();
  private vel: Vec3 = v3.zero();
  logFactor = 0;
  private logVel = 0;

  reset(to: Pick<ChaseSubject, 'offset' | 'factor'> | null = null): void {
    this.offset = to ? to.offset : v3.zero();
    this.logFactor = to ? Math.log(to.factor) : 0;
    this.vel = v3.zero();
    this.logVel = 0;
  }

  step(to: Pick<ChaseSubject, 'offset' | 'factor'>, dt: number, omega = CHASE_SUBJECT_OMEGA): void {
    const t = Math.max(0, dt);
    const e = Math.exp(-omega * t);
    const one = (x: number, u: number, target: number): [number, number] => {
      const d = x - target;
      const c = u + omega * d;
      return [target + (d + c * t) * e, (u - omega * c * t) * e];
    };
    const [x, ux] = one(this.offset.x, this.vel.x, to.offset.x);
    const [y, uy] = one(this.offset.y, this.vel.y, to.offset.y);
    const [z, uz] = one(this.offset.z, this.vel.z, to.offset.z);
    this.offset = { x, y, z };
    this.vel = { x: ux, y: uy, z: uz };
    [this.logFactor, this.logVel] = one(this.logFactor, this.logVel, Math.log(to.factor));
  }

  get factor(): number {
    return Math.exp(this.logFactor);
  }
}
