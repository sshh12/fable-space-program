/**
 * The SPHERE SPACE of a body with a shape (`BodyDef.shape`, an oblate spheroid; planet-render round 1, ARCHITECTURE
 * 18.6 as amended on 2026-12-08): ROOT axes scaled by R / a across the body's spin axis and by R / c along it, with
 * R = `BodyDef.radius`, a and c the equatorial and polar radii. It maps the ellipsoid onto the sphere of radius R,
 * and the shell of the atmosphere (R + topAltitude in this space) onto an ellipsoidal shell over it. The tables of
 * the atmosphere are those of the sphere; a body with a shape is marched in this space (shaders/model.ts,
 * `atmoRayShaped`). Pure float64, unit-tested.
 *
 * What it costs: altitudes are sphere-space altitudes, so the shell's scale height in metres is the stated one times
 * a / R at the equator and c / R at the poles (Jupiter +2.3 % / -4.4 %, Saturn +3.5 % / -6.6 %). Gravity makes the
 * real polar scale height smaller than the equatorial one by more than that (Jupiter's g is about 17 % larger at the
 * poles): the error is under the uncertainty of the stated scale height and has the right sign.
 */
import type { BodyDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3, type Vec3 } from '@/core/math';

export interface SphereSpace {
  /** R / a: the scale across the spin axis. */
  equatorialScale: number;
  /** R / c: the scale along the spin axis. */
  polarScale: number;
}

/** The sphere space of a body, or null for a body without a shape (a sphere: nothing is scaled). */
export function sphereSpaceOf(def: BodyDef): SphereSpace | null {
  const s = def.shape;
  if (!s) return null;
  return { equatorialScale: def.radius / s.equatorialRadius, polarScale: def.radius / s.polarRadius };
}

/** A vector (ROOT axes) into the sphere space of a body whose spin axis is `axis` (unit, ROOT axes). */
export function toSphereSpace(v: Vec3, axis: Vec3, s: SphereSpace): Vec3 {
  const along = v3.dot(v, axis);
  return v3.add(v3.scale(v3.sub(v, v3.scale(axis, along)), s.equatorialScale), v3.scale(axis, along * s.polarScale));
}

/** The camera in a body's sphere space (float64): unit direction from the centre, distance, altitude above R. Null for a sphere. */
export function cameraInSphereSpace(pose: BodyPose, def: BodyDef): { up: Vec3; distance: number; altitude: number } | null {
  const s = sphereSpaceOf(def);
  if (!s) return null;
  const axis = quat.rotate(pose.qFixedToRoot, { x: 0, y: 0, z: 1 });
  const p = toSphereSpace(v3.neg(pose.centerRelCam), axis, s);
  const distance = v3.len(p);
  return { up: v3.scale(p, 1 / distance), distance, altitude: distance - def.radius };
}

/** How much larger than in its sphere space a body's shell reaches in real space, at most: max(a, c) / R (1 for a sphere). */
export function shellBoundScale(def: BodyDef): number {
  const s = def.shape;
  return s ? Math.max(s.equatorialRadius, s.polarRadius) / def.radius : 1;
}
