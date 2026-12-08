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
  if (v.situation === 'landed' || v.situation === 'splashed' || v.situation === 'prelaunch') return alone;
  let c = v.comLocal;
  let r = r0;
  let canopies = 0;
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
      // The projected radius grows with the drag area (inflation is its share of the open canopy's), never thinner
      // than the streaming canopy; the cloth stands at most its length above the skirt.
      const rp = R * Math.max(Math.sqrt(Math.min(1, Math.max(0, st.inflation))), style.streamRadius);
      const height = R * style.goreLengthRatio * (1 - style.ventFraction);
      const L = md.lineLength;
      // Each canopy's sphere about the middle of its cylinder (skirt to the cloth's top, its radius with the flutter;
      // a streaming canopy - not yet filled - whips sideways by up to 0.22 of its height at its free end).
      const whip = st.inflation < 0.08 ? 0.22 * height : 0;
      const own = Math.hypot(rp * (1 + CANOPY_FLUTTER) + whip, height / 2);
      // A cluster: the canopies' axes tilted out by the effects' cluster angle (its slack at its largest, 1.47, and
      // its sway, 3 %), so their middles stand on a circle about the lines' axis.
      const circum = md.count > 1 ? (1.47 * 1.03 * rp * style.clusterGap) / Math.sin(Math.PI / md.count) : 0;
      const tilt = Math.asin(Math.min(0.8, circum / Math.max(L, 1e-3)));
      const reach = L + height / 2;
      const attach = v3.add(p.localPos, quat.rotate(p.localRot, v3.fromTuple(md.attach)));
      const centre = v3.addScaled(attach, dir, reach * Math.cos(tilt));
      const g = grow(c, r, centre, reach * Math.sin(tilt) + own);
      c = g.c;
      r = g.r;
      canopies++;
    }
  }
  if (canopies === 0) return alone;
  return { offset: quat.rotate(v.q, v3.sub(c, v.comLocal)), factor: r / r0, vesselRadius: r0, canopies };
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

  reset(to: ChaseSubject | null = null): void {
    this.offset = to ? to.offset : v3.zero();
    this.logFactor = to ? Math.log(to.factor) : 0;
    this.vel = v3.zero();
    this.logVel = 0;
  }

  step(to: ChaseSubject, dt: number, omega = CHASE_SUBJECT_OMEGA): void {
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
