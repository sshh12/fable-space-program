/**
 * What stands from frame to frame (rest.ts): the view a camera selection is kept for, with the tolerances that a
 * view at rest in a flight needs (a bias computed again in every frame, a camera that sits on a craft on its
 * legs), and the request-only pass that asked for nothing.
 */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math';
import type { LodObserverFixed, ViewFrustum } from '@/render/terrain/quadtree';
import { KEEP_PLANE_TOLERANCE, KEEP_TOLERANCE_M, PREFETCH_REST_FRAMES, prefetchRests, sameView, WALK_WHY, type KeptView, type PrefetchRest } from '@/render/terrain/rest';

const R = 1_737_400;
const observer = (x: number, y: number, z: number, bias: number, vessel: boolean, cap = 19): LodObserverFixed => {
  const r = Math.hypot(x, y, z);
  return { pos: { x, y, z }, r, dir: { x: x / r, y: y / r, z: z / r }, bias, vessel, cap };
};
const planes = (turn = 0): [Vec3, Vec3, Vec3, Vec3] => {
  const s = Math.SQRT1_2;
  const c = Math.cos(turn);
  const t = Math.sin(turn);
  // Four side planes of a square frustum about +x, turned by `turn` about z.
  const rot = (p: Vec3): Vec3 => ({ x: p.x * c - p.y * t, y: p.x * t + p.y * c, z: p.z });
  return [rot({ x: s, y: -s, z: 0 }), rot({ x: s, y: s, z: 0 }), rot({ x: s, y: 0, z: -s }), rot({ x: s, y: 0, z: s })];
};
const frustumOf = (eye: Vec3, turn = 0): ViewFrustum => ({ eye, planes: planes(turn) });

describe('the view a kept selection stands for', () => {
  const camera = observer(R + 12, 30, 5, 0, false);
  const craft = observer(R + 3, 0, 0, 4.2, true);
  const kept: KeptView = { frame: 100, version: 7, K: 1.25, cap: 19, observers: [camera, craft].map((o) => ({ ...o, pos: { ...o.pos } })), planes: planes().map((p) => ({ ...p })) };
  const same = (observers: LodObserverFixed[], frustum = frustumOf(camera.pos), K = 1.25, cap = 19): number => sameView(kept, observers, frustum, K, cap);

  it('the same view stands', () => {
    expect(same([camera, craft])).toBe(WALK_WHY.kept);
  });

  it('a bias that is computed again in every frame, last bits apart, is the same bias (it was compared exactly: never kept with a craft in the view)', () => {
    expect(same([camera, { ...craft, bias: craft.bias + 3e-13 }])).toBe(WALK_WHY.kept);
    expect(same([camera, { ...craft, bias: craft.bias + 0.9 * KEEP_TOLERANCE_M }])).toBe(WALK_WHY.kept);
    expect(same([camera, { ...craft, bias: craft.bias + 2 * KEEP_TOLERANCE_M }])).toBe(WALK_WHY.observerKind);
  });

  it('a camera and a craft within the tolerance of where they stood at the walk stand; beyond it the tree is walked, and the read-out says who moved', () => {
    const near = 0.9 * KEEP_TOLERANCE_M;
    const far = 2 * KEEP_TOLERANCE_M;
    expect(same([{ ...camera, pos: { ...camera.pos, y: camera.pos.y + near } }, craft])).toBe(WALK_WHY.kept);
    expect(same([camera, { ...craft, pos: { ...craft.pos, z: craft.pos.z - near } }])).toBe(WALK_WHY.kept);
    expect(same([{ ...camera, pos: { ...camera.pos, y: camera.pos.y + far } }, craft])).toBe(WALK_WHY.cameraMoved);
    expect(same([camera, { ...craft, pos: { ...craft.pos, z: craft.pos.z - far } }])).toBe(WALK_WHY.observerMoved);
  });

  it('the tolerance is about where the observers stood AT THE WALK: a drift is followed, not accumulated', () => {
    // Ten steps of a third of the tolerance: the third is still kept, the fourth is beyond.
    const step = KEEP_TOLERANCE_M / 3;
    const at = (n: number): LodObserverFixed[] => [{ ...camera, pos: { ...camera.pos, x: camera.pos.x + n * step } }, craft];
    expect(same(at(2))).toBe(WALK_WHY.kept);
    expect(same(at(4))).toBe(WALK_WHY.cameraMoved);
  });

  it('a frustum turned by less than the tolerance stands (the planes were compared to a billionth); a turn beyond it does not', () => {
    expect(same([camera, craft], frustumOf(camera.pos, 4e-8))).toBe(WALK_WHY.kept);
    expect(same([camera, craft], frustumOf(camera.pos, 0.5 * KEEP_PLANE_TOLERANCE))).toBe(WALK_WHY.kept);
    expect(same([camera, craft], frustumOf(camera.pos, 3 * KEEP_PLANE_TOLERANCE))).toBe(WALK_WHY.frustum);
  });

  it('the ranges, the caps, the number and the kind of the observers are compared exactly', () => {
    expect(same([camera, craft], frustumOf(camera.pos), 1.2500001)).toBe(WALK_WHY.K);
    expect(same([camera, craft], frustumOf(camera.pos), 1.25, 18.5)).toBe(WALK_WHY.cap);
    expect(same([camera])).toBe(WALK_WHY.observers);
    expect(same([camera, { ...craft, vessel: false }])).toBe(WALK_WHY.observerKind);
    expect(same([camera, { ...craft, cap: 12 }])).toBe(WALK_WHY.observerKind);
  });
});

describe('a request-only pass that asked for nothing', () => {
  const eye: Vec3 = { x: R + 3000, y: 0, z: 0 };
  const rest: PrefetchRest = { frame: 200, version: 11, K: 1.25, cap: 19, eye, reach: 150, planes: null };
  const rests = (over: Partial<{ frame: number; version: number; K: number; cap: number; eye: Vec3; planes: Vec3[] | null }> = {}, r: PrefetchRest | null = rest): boolean =>
    prefetchRests(r, over.frame ?? 208, over.version ?? 11, over.K ?? 1.25, over.cap ?? 19, over.eye ?? eye, over.planes === undefined ? null : over.planes);

  it('rests while the tiles held, the ranges and its viewpoint are what they were', () => {
    expect(rests()).toBe(true);
    expect(rests({ eye: { x: eye.x, y: 140, z: 0 } })).toBe(true);
  });

  it('is walked again when a tile arrived or went, the ranges or the cap changed, or the viewpoint has left its reach', () => {
    expect(rests({ version: 12 })).toBe(false);
    expect(rests({ K: 1.2 })).toBe(false);
    expect(rests({ cap: 18 })).toBe(false);
    expect(rests({ eye: { x: eye.x, y: 160, z: 0 } })).toBe(false);
  });

  it('never rests longer than a touched tile is protected from eviction, nor across a step back of the frame index, nor without a pass before it', () => {
    expect(rests({ frame: 200 + PREFETCH_REST_FRAMES })).toBe(true);
    expect(rests({ frame: 201 + PREFETCH_REST_FRAMES })).toBe(false);
    expect(PREFETCH_REST_FRAMES).toBeLessThan(90);
    expect(rests({ frame: 199 })).toBe(false);
    expect(rests({}, null)).toBe(false);
  });

  it('the pass ahead of the camera rests only under the camera planes it was walked with (to half a degree)', () => {
    const withPlanes: PrefetchRest = { ...rest, planes: planes() };
    expect(rests({ planes: planes(0.004) }, withPlanes)).toBe(true);
    expect(rests({ planes: planes(0.05) }, withPlanes)).toBe(false);
    // A pass with planes of its own does not stand for one under the camera's, nor the other way round.
    expect(rests({ planes: planes() })).toBe(false);
    expect(rests({ planes: null }, withPlanes)).toBe(false);
  });
});
