/**
 * The rows of an instance's 3 x 4 transform (model -> camera-relative ROOT axes), written into an array the
 * mesh batch keeps: the rotation of `q` with the scale per axis, and the origin in the fourth column.
 *
 * The batch built them from `mat3.fromQuat(q)`, a new array of nine numbers for every instance and again for
 * its pose of the frame before, in every batch it is added to, every frame. The terms here are that
 * function's, in its order (tests/unit/render-core/instanceRows.test.ts holds them to the bit).
 */
import type { Quat, Vec3 } from '@/core/math';

export function instanceRows(out: Float64Array, origin: Vec3, q: Quat, sx: number, sy: number, sz: number): void {
  const x = q.x;
  const y = q.y;
  const z = q.z;
  const w = q.w;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;
  out[0] = (1 - 2 * (yy + zz)) * sx;
  out[1] = 2 * (xy - wz) * sy;
  out[2] = 2 * (xz + wy) * sz;
  out[3] = origin.x;
  out[4] = 2 * (xy + wz) * sx;
  out[5] = (1 - 2 * (xx + zz)) * sy;
  out[6] = 2 * (yz - wx) * sz;
  out[7] = origin.y;
  out[8] = 2 * (xz - wy) * sx;
  out[9] = 2 * (yz + wx) * sy;
  out[10] = (1 - 2 * (xx + yy)) * sz;
  out[11] = origin.z;
}
