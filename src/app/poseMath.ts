/**
 * Small pose mathematics of the app's own camera moves (the menu's glides, the hand-over to the flight's rigs):
 * a smooth step, a turn between two unit directions along the great circle, and the move of an eye about a pivot
 * in log distance (the same shape the view manager blends two flight views with).
 */
import { quat, type Quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';

/** Smoother step: zero first and second derivative at both ends. */
export const smoother = (x: number): number => x * x * x * (x * (6 * x - 15) + 10);

/** Between two unit directions along the great circle (a plain mix passes through the globe for directions far apart). */
export function slerpDir(a: Vec3, b: Vec3, t: number): Vec3 {
  const d = Math.min(1, Math.max(-1, v3.dot(a, b)));
  const th = Math.acos(d);
  if (th < 1e-4) return v3.lerp(a, b, t);
  if (Math.PI - th < 1e-3) {
    // Opposite points: any great circle will do; take the one through an orthogonal direction.
    const mid = v3.normalize(v3.anyOrthogonal(a));
    return t < 0.5 ? slerpDir(a, mid, t * 2) : slerpDir(mid, b, t * 2 - 1);
  }
  return v3.add(v3.scale(a, Math.sin((1 - t) * th) / Math.sin(th)), v3.scale(b, Math.sin(t * th) / Math.sin(th)));
}

export interface Pose {
  positionRoot: Vec3;
  qViewToRoot: Quat;
}

/**
 * From pose `a` to pose `b` about `pivot` at `k` in 0..1: the direction from the pivot turns along the great
 * circle, the distance moves in its logarithm (a move from orbit to a pad spends its time near the pad), the
 * view turns by slerp. `lift` (>= 0) adds to the logarithm of the distance in the middle of the move.
 */
export function mixAbout(pivot: Vec3, a: Pose, b: Pose, k: number, lift = 0): Pose {
  const ra = v3.sub(a.positionRoot, pivot);
  const rb = v3.sub(b.positionRoot, pivot);
  const la = Math.log(Math.max(v3.len(ra), 1e-3));
  const lb = Math.log(Math.max(v3.len(rb), 1e-3));
  const dir = v3.normalize(slerpDir(v3.normalize(ra), v3.normalize(rb), k));
  return {
    positionRoot: v3.add(pivot, v3.scale(dir, Math.exp(la + (lb - la) * k + Math.sin(Math.PI * k) * lift))),
    qViewToRoot: quat.normalize(quat.slerp(a.qViewToRoot, b.qViewToRoot, k)),
  };
}
