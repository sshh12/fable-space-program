/**
 * The site feature's cull of a whole pad (src/render/vehicle/viewCull.ts): a pad is skipped only when neither it
 * nor any shadow it can cast is in the camera's frustum. The property held here: whatever `visible` culls has
 * no point - of the sphere, or of the sphere swept along its shadow - inside the frustum the mesh batches draw
 * (the side planes of the unjittered projection, a lens shift included, in front of the eye).
 */
import { describe, expect, it } from 'vitest';
import { mat4, quat, v3, type Quat, type Vec3 } from '@/core/math';
import { buildProjection, frustumTangents } from '@/render/core/frame/math';
import { ViewCull } from '@/render/vehicle/viewCull';

const W = 2560;
const H = 1440;

function frameOf(qViewToRoot: Quat, fovY: number, lensShift: [number, number] = [0, 0]) {
  const projection = buildProjection(fovY, W, H, [0, 0], lensShift);
  return { view: mat4.viewRotation(qViewToRoot), projUnjittered: projection.projUnjittered, camera: { lensShift } } as unknown as Parameters<ViewCull['begin']>[0];
}

/** Is the camera-relative point inside the frustum (no far plane), as the batches see it? */
function inside(frame: Parameters<ViewCull['begin']>[0], p: Vec3, lensShift: [number, number]): boolean {
  const m = frame.view;
  const x = m[0]! * p.x + m[4]! * p.y + m[8]! * p.z;
  const y = m[1]! * p.x + m[5]! * p.y + m[9]! * p.z;
  const depth = -(m[2]! * p.x + m[6]! * p.y + m[10]! * p.z);
  const side = frustumTangents(1 / frame.projUnjittered[0]!, 1 / frame.projUnjittered[5]!, lensShift);
  return depth > 0 && x <= depth * side.right && -x <= depth * side.left && y <= depth * side.top && -y <= depth * side.bottom;
}

/** A small deterministic generator (the test is the same on every run). */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('ViewCull: the cull of a whole pad', () => {
  const look = quat.identity(); // looking along ROOT -Z
  const frame = frameOf(look, 0.8);
  const cull = new ViewCull();
  cull.begin(frame);
  const down = v3.normalize({ x: 0, y: -1, z: 0 });

  it('a pad in front is in the view; one behind the eye is not, unless its shadow falls into the view', () => {
    expect(cull.visible({ x: 0, y: 0, z: -3000 }, 300, down, 0)).toBe(true);
    expect(cull.visible({ x: 0, y: 0, z: 3000 }, 300, down, 0)).toBe(false);
    // Its shadow toward the view: long enough to reach in front of the eye, or not.
    const forward = { x: 0, y: 0, z: -1 };
    expect(cull.visible({ x: 0, y: 0, z: 3000 }, 300, forward, 4000)).toBe(true);
    expect(cull.visible({ x: 0, y: 0, z: 3000 }, 300, forward, 2000)).toBe(false);
    // A low sun: unbounded along the shadow - it reaches the view when it runs toward it, never when it runs away.
    expect(cull.visible({ x: 0, y: 0, z: 3000 }, 300, forward, Infinity)).toBe(true);
    expect(cull.visible({ x: 0, y: 0, z: 3000 }, 300, { x: 0, y: 0, z: 1 }, Infinity)).toBe(false);
    // The eye inside a pad's bounds: always in the view.
    expect(cull.visible({ x: 0, y: -200, z: 100 }, 300, down, 0)).toBe(true);
  });

  it('a pad off to a side is culled by that side plane, and is in the view as soon as its bounds reach into it', () => {
    const tanX = (1 / frame.projUnjittered[0]!) as number;
    const z = -5000;
    const edge = -z * tanX;
    // (The bound of a side plane is the sphere's distance from it: radius * hypot(1, tangent) along x.)
    const r = 200;
    const margin = r * Math.hypot(1, tanX);
    expect(cull.visible({ x: edge + margin - 1, y: 0, z }, r, down, 0)).toBe(true);
    expect(cull.visible({ x: edge + margin + 1, y: 0, z }, r, down, 0)).toBe(false);
    expect(cull.visible({ x: -(edge + margin + 1), y: 0, z }, r, down, 0)).toBe(false);
  });

  it('NEVER culls what can be seen: 20,000 random spheres and sweeps, three cameras (a lens shift among them); every culled one has no point of its capsule in the frustum', () => {
    const cameras: [Quat, number, [number, number]][] = [
      [quat.identity(), 0.8, [0, 0]],
      [quat.normalize({ x: 0.2, y: 0.5, z: -0.1, w: 0.84 }), 1.26, [0, 0]],
      [quat.normalize({ x: -0.3, y: 0.1, z: 0.4, w: 0.86 }), 0.42, [0.3, -0.2]],
    ];
    const rand = rng(7);
    let culled = 0;
    let seen = 0;
    for (const [q, fov, shift] of cameras) {
      const f = frameOf(q, fov, shift);
      const c = new ViewCull();
      c.begin(f);
      for (let i = 0; i < 20_000 / cameras.length; i++) {
        const centre = { x: (rand() - 0.5) * 20_000, y: (rand() - 0.5) * 20_000, z: (rand() - 0.5) * 20_000 };
        const r = 10 + rand() * 600;
        const dir = v3.normalize({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 });
        const kind = rand();
        const length = kind < 0.3 ? 0 : kind < 0.5 ? Infinity : rand() * 8000;
        if (c.visible(centre, r, dir, length)) {
          seen++;
          continue;
        }
        culled++;
        // Points of the capsule: along the sweep (an unbounded one to 100 km), on the surface of each sphere.
        const reach = length === Infinity ? 100_000 : length;
        for (let s = 0; s <= 40; s++) {
          const at = v3.addScaled(centre, dir, (reach * s) / 40);
          for (let k = 0; k < 26; k++) {
            const u = v3.normalize({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5 });
            const p = v3.addScaled(at, u, r * rand() ** 0.33);
            if (inside(f, p, shift)) throw new Error(`culled, yet a point of it is in the view: centre ${JSON.stringify(centre)} r ${r} sweep ${JSON.stringify(dir)} x ${length}`);
          }
        }
      }
    }
    // (Both outcomes are exercised.)
    expect(culled).toBeGreaterThan(5_000);
    expect(seen).toBeGreaterThan(1_000);
  });
});
