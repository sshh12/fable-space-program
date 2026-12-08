/**
 * The deck's ellipsoid on the CPU (float64): the 1-bar spheroid of `BodyDef.shape` (a body without one is the
 * sphere of its radius) and its SPHERE SPACE, ROOT axes scaled by R / a across the spin axis and R / c along it,
 * which maps the ellipsoid onto the sphere of the body's radius R. The atmosphere feature marches the shell in the
 * same space (src/render/atmosphere/shape.ts holds the same three lines: render packages never import each other).
 * Lines tangent to the ellipsoid are tangent to the sphere in that space, so the limb seen from a point is the
 * image of a circle: `limbOutline` (the 1-px outline test of Jupiter's limb).
 */
import type { BodyDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3, type Vec3 } from '@/core/math';

export interface Spheroid {
  /** Equatorial and polar radius (m) and the body's reference radius R. */
  a: number;
  c: number;
  R: number;
}

export function spheroidOf(def: BodyDef): Spheroid {
  return { a: def.shape?.equatorialRadius ?? def.radius, c: def.shape?.polarRadius ?? def.radius, R: def.radius };
}

export const spinAxis = (pose: BodyPose): Vec3 => quat.rotate(pose.qFixedToRoot, { x: 0, y: 0, z: 1 });

/** A vector (ROOT axes) into the sphere space (inverse = true: back out of it). */
export function toSphereSpace(v: Vec3, axis: Vec3, s: Spheroid, inverse = false): Vec3 {
  const along = v3.dot(v, axis);
  const e = inverse ? s.a / s.R : s.R / s.a;
  const p = inverse ? s.c / s.R : s.R / s.c;
  return v3.add(v3.scale(v3.sub(v, v3.scale(axis, along)), e), v3.scale(axis, along * p));
}

/** The camera in the sphere space: unit direction from the centre (ROOT axes), distance, altitude above R. */
export function cameraInSphereSpace(pose: BodyPose, s: Spheroid): { up: Vec3; distance: number; altitude: number } {
  const p = toSphereSpace(v3.neg(pose.centerRelCam), spinAxis(pose), s);
  const distance = v3.len(p);
  return { up: v3.scale(p, 1 / distance), distance, altitude: distance - s.R };
}

/**
 * The limb of the ellipsoid as the camera sees it: `n` camera-relative points (ROOT axes, m) on the ellipsoid where
 * the line of sight is tangent to it. Empty when the camera is inside.
 */
export function limbOutline(pose: BodyPose, s: Spheroid, n: number): Vec3[] {
  const axis = spinAxis(pose);
  const cam = toSphereSpace(v3.neg(pose.centerRelCam), axis, s);
  const d = v3.len(cam);
  if (d <= s.R) return [];
  // Tangent points of the sphere R seen from cam: a circle about cam's direction.
  const u = v3.scale(cam, 1 / d);
  const centre = v3.scale(u, (s.R * s.R) / d);
  const radius = s.R * Math.sqrt(1 - (s.R * s.R) / (d * d));
  const helper = Math.abs(u.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  const e1 = v3.normalize(v3.cross(u, helper));
  const e2 = v3.cross(u, e1);
  const out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const onSphere = v3.add(centre, v3.add(v3.scale(e1, radius * Math.cos(t)), v3.scale(e2, radius * Math.sin(t))));
    out.push(v3.add(pose.centerRelCam, toSphereSpace(onSphere, axis, s, true)));
  }
  return out;
}

/** Radius (m) of the bounding sphere of the deck: the larger of its two radii. */
export const boundingRadius = (s: Spheroid): number => Math.max(s.a, s.c);
