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
 * The rig eases its look point and its default distance onto that sphere with a critically damped spring
 * (`SubjectSpring`, about 1.5 s to settle; no step in position or velocity when the canopies come out, when the
 * drogues give way to the mains, or when they collapse); the pilot's zoom and turn stay offsets on it (a factor on
 * the default distance, the angles about the look point).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { VesselSnapshot } from '@/core/contracts/sim';
import { quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';

/** Natural frequency of the subject's spring, 1/s (critically damped: 94 % of a change in 1.5 s). */
export const CHASE_SUBJECT_OMEGA = 3.2;

/**
 * How far up the picture a large subject is set, as a share of the half-height (the lens shift, CameraState.lensShift),
 * for a subject much larger than the craft: CHASE_SUBJECT_LIFT x (1 - 1 / factor), 0 for the craft alone. The HUD's
 * bottom housing (the navball, the speed readout) covers the lower 28 % of the picture's middle; framed about its
 * centre, a capsule under its canopies stood behind it (the flight-view round's first pictures,
 * out/screens/flight-view/chase-3-mains-plus-12s.png of commit 0c217bce): set this much higher, the capsule stands
 * clear of it and the canopies' tops below the altitude panel.
 */
export const CHASE_SUBJECT_LIFT = 0.26;

/** The lens shift (y, a share of the half-height) for a subject `factor` times the craft's radius. */
export function chaseSubjectLift(factor: number): number {
  return factor > 1 ? CHASE_SUBJECT_LIFT * (1 - 1 / factor) : 0;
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
      const R = md.canopyDiameter / 2;
      // The projected radius grows with the drag area (inflation is its share of the open canopy's).
      const rp = R * Math.sqrt(Math.min(1, Math.max(0.05, st.inflation)));
      // A cluster stands side by side about the lines' axis: its canopies' centres a little more than a diameter apart.
      const spread = md.count > 1 ? (1.25 * rp) / Math.sin(Math.PI / md.count) : 0;
      const attach = v3.add(p.localPos, quat.rotate(p.localRot, v3.fromTuple(md.attach)));
      // The skirt at the lines' end, the dome above it: the cluster's sphere about the canopy's middle.
      const centre = v3.addScaled(attach, dir, md.lineLength + 0.35 * rp);
      const g = grow(c, r, centre, rp + spread);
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
