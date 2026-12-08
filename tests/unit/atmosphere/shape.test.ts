/**
 * The sphere space of a body with a shape (src/render/atmosphere/shape.ts; planet-render round 1): the ellipsoid
 * onto the sphere of the body's radius, the camera placed there in float64, the shell's bound, and the stated cost
 * in the shell's thickness at the equator and the poles.
 */
import { describe, expect, it } from 'vitest';
import type { BodyDef } from '@/core/contracts/defs';
import type { BodyPose } from '@/core/contracts/render';
import { quat, v3 } from '@/core/math';
import { cameraInSphereSpace, shellBoundScale, sphereSpaceOf, toSphereSpace } from '@/render/atmosphere/shape';

const jupiter = { id: 'jupiter', radius: 69911e3, shape: { equatorialRadius: 71492e3, polarRadius: 66854e3 } } as unknown as BodyDef;
const earth = { id: 'earth', radius: 6371e3 } as unknown as BodyDef;

describe('the sphere space of a body with a shape', () => {
  it('a sphere has none; an ellipsoid maps onto the sphere of its radius', () => {
    expect(sphereSpaceOf(earth)).toBeNull();
    expect(shellBoundScale(earth)).toBe(1);
    const s = sphereSpaceOf(jupiter)!;
    const z = { x: 0, y: 0, z: 1 };
    expect(v3.len(toSphereSpace({ x: 71492e3, y: 0, z: 0 }, z, s))).toBeCloseTo(69911e3, 3);
    expect(v3.len(toSphereSpace({ x: 0, y: 0, z: 66854e3 }, z, s))).toBeCloseTo(69911e3, 3);
    expect(shellBoundScale(jupiter)).toBeCloseTo(71492 / 69911, 12);
  });

  it('the stated cost: a scale height a / R of the stated one at the equator, c / R at the poles', () => {
    const s = sphereSpaceOf(jupiter)!;
    // A sphere-space altitude h is a real height h / scale along the radial line.
    expect(1 / s.equatorialScale - 1).toBeCloseTo(0.0226, 3);
    expect(1 / s.polarScale - 1).toBeCloseTo(-0.0437, 3);
  });

  it('places the camera in float64: its altitude over the deck from 1 m up to lunar distances', () => {
    const tilt = quat.fromAxisAngle({ x: 1, y: 0, z: 0 }, 0.4);
    const axis = quat.rotate(tilt, { x: 0, y: 0, z: 1 });
    for (const h of [1, 1000, 3.0e6, 4.0e8]) {
      // A camera h metres above the equator along the body's +X (fixed), and one above the pole.
      for (const [dir, r] of [[quat.rotate(tilt, { x: 1, y: 0, z: 0 }), 71492e3], [axis, 66854e3]] as const) {
        const pose = { centerRelCam: v3.scale(dir, -(r + h)), qFixedToRoot: tilt } as unknown as BodyPose;
        const cam = cameraInSphereSpace(pose, jupiter)!;
        const scale = dir === axis ? 69911e3 / 66854e3 : 69911e3 / 71492e3;
        expect(cam.altitude / (h * scale)).toBeCloseTo(1, 6);
        expect(v3.dot(cam.up, dir)).toBeCloseTo(1, 12);
      }
    }
  });
});
