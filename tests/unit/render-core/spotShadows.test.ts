import { describe, expect, it } from 'vitest';
import type { LocalLight } from '@/core/contracts/render';
import { mat4, v3, type Mat4, type Vec3 } from '@/core/math';
import { frustumTangents } from '@/render/core/frame/math';
import { SPOT_SHADOW_KEEP, SPOT_SHADOW_MAX, SpotShadowChooser, sphereCoverage, spotReachSphere, spotShadowScore, spotViewProj, type SpotChoiceView } from '@/render/core/shadows/spotShadows';

const DEG = Math.PI / 180;

/** ROOT -> view rotation of a camera at `eye` looking at `target`, z up (view: x right, y up, -z forward; column-major). */
function lookRotation(eye: Vec3, target: Vec3): Mat4 {
  const f = v3.normalize(v3.sub(target, eye));
  const r = v3.normalize(v3.cross(f, { x: 0, y: 0, z: 1 }));
  const u = v3.cross(r, f);
  const m = new Float64Array(16);
  m.set([r.x, u.x, -f.x, 0, r.y, u.y, -f.y, 0, r.z, u.z, -f.z, 0, 0, 0, 0, 1]);
  return m;
}

const SIDE = frustumTangents(Math.tan(22.5 * DEG) * (16 / 9), Math.tan(22.5 * DEG), [0, 0]);

/** A camera at `eye` (world, m) looking at `target`. */
function viewOf(eye: Vec3, target: Vec3): SpotChoiceView {
  return { view: lookRotation(eye, target), side: SIDE };
}

/** A pad: four floodlight masts on the corners of a square of half side 90 m, 60 m up, all aimed at a vehicle on the centre. */
const MASTS: Vec3[] = [
  { x: 90, y: 90, z: 60 },
  { x: -90, y: 90, z: 60 },
  { x: -90, y: -90, z: 60 },
  { x: 90, y: -90, z: 60 },
];
const AIM: Vec3 = { x: 0, y: 0, z: 30 };

/** The masts' lights as a feature registers them for a camera at `eye`: new objects every frame, camera-relative. */
function padLights(eye: Vec3, extra: LocalLight[] = []): LocalLight[] {
  const masts = MASTS.map(
    (p): LocalLight => ({ kind: 'spot', posRelCam: v3.sub(p, eye), dirRelCam: v3.normalize(v3.sub(AIM, p)), cone: [24 * DEG, 44 * DEG], intensity: [4e6, 3.9e6, 3.7e6], range: 260, radius: 1.2, castShadow: true }),
  );
  return [...extra, ...masts];
}

const orbitEye = (azimuthDeg: number, distance = 340, height = 135): Vec3 => ({ x: distance * Math.cos(azimuthDeg * DEG), y: distance * Math.sin(azimuthDeg * DEG), z: height });

/** Which masts cast (their numbers, sorted) and the layer of each, for one frame of `chooser`. */
function castAt(chooser: SpotShadowChooser, eye: Vec3, lights = padLights(eye)): { masts: number[]; slots: Map<number, number> } {
  const chosen = chooser.choose(lights, viewOf(eye, AIM));
  const slots = new Map<number, number>();
  for (const c of chosen) slots.set(MASTS.findIndex((p) => v3.dist(v3.sub(p, eye), c.light.posRelCam) < 1e-6), c.slot);
  return { masts: [...slots.keys()].sort(), slots };
}

describe('spot-light shadow maps (request vehicle-pad-2)', () => {
  it('project along the beam: depth 0 at near, 1 at far, the cone edge on the map edge', () => {
    const pos = { x: 10, y: -4, z: 7 };
    const axis = v3.normalize({ x: 0.3, y: -0.2, z: -1 });
    const half = (30 * Math.PI) / 180;
    const m = spotViewProj(pos, axis, half, 0.1, 50);
    const ndc = (p: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
      const c = mat4.transformPoint(m, p);
      return { x: c.x / c.w, y: c.y / c.w, z: c.z / c.w };
    };
    const onAxis = (d: number): { x: number; y: number; z: number } => ndc(v3.addScaled(pos, axis, d));
    expect(onAxis(0.1).z).toBeCloseTo(0, 9);
    expect(onAxis(50).z).toBeCloseTo(1, 9);
    expect(Math.abs(onAxis(20).x)).toBeLessThan(1e-9);
    expect(Math.abs(onAxis(20).y)).toBeLessThan(1e-9);
    // Depth grows with the distance along the beam.
    expect(onAxis(10).z).toBeLessThan(onAxis(20).z);
    // A point 30 deg off the axis lies on the circle inscribed in the map (the cone touches its edges).
    const side = v3.normalize(v3.cross(axis, { x: 0, y: 0, z: 1 }));
    const edge = ndc(v3.addScaled(pos, v3.add(v3.scale(axis, Math.cos(half)), v3.scale(side, Math.sin(half))), 20));
    expect(Math.hypot(edge.x, edge.y)).toBeCloseTo(1, 9);
  });
});

describe('the budget of shadowed spots (request shell-menu-5)', () => {
  const ahead: SpotChoiceView = { view: lookRotation({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), side: SIDE };
  const spot = (intensity: number, x: number, castShadow = true): LocalLight => ({ kind: 'spot', posRelCam: { x, y: 0, z: 20 }, dirRelCam: { x: 0, y: 0, z: -1 }, intensity: [intensity, intensity, intensity], range: 100, castShadow });

  it('gives the maps to the spots that ask for one and count most in the picture, at most SPOT_SHADOW_MAX, the brightest in layer 0', () => {
    const lights: LocalLight[] = [spot(1e5, 50), spot(1e6, 50), spot(1e7, 50, false), spot(1e6, 500), { kind: 'point', posRelCam: { x: 1, y: 0, z: 0 }, intensity: [1e9, 1e9, 1e9], range: 10 }];
    const chosen = new SpotShadowChooser().choose(lights, ahead);
    expect(SPOT_SHADOW_MAX).toBe(2);
    expect(chosen).toEqual([
      { light: lights[1], slot: 0 },
      { light: lights[0], slot: 1 },
    ]);
  });

  it('is decided by the order of frame.lights when two spots count the same, and is the same on every call from a fresh start', () => {
    const lights: LocalLight[] = [spot(1e6, 50), spot(1e6, 50), spot(1e6, 50)];
    for (let i = 0; i < 3; i++) expect(new SpotShadowChooser().choose(lights, ahead).map((c) => lights.indexOf(c.light))).toEqual([0, 1]);
  });

  it('the sphere round a beam holds its cone: the apex, the axis end and the rim, for narrow and wide cones', () => {
    for (const outerDeg of [10, 30, 44, 45, 60, 80]) {
      const l: LocalLight = { kind: 'spot', posRelCam: { x: 3, y: -2, z: 9 }, dirRelCam: v3.normalize({ x: 0.2, y: 0.5, z: -1 }), cone: [0, outerDeg * DEG], intensity: [1, 1, 1], range: 70 };
      const s = spotReachSphere(l);
      const axis = l.dirRelCam!;
      const perp = v3.normalize(v3.cross(axis, { x: 0, y: 0, z: 1 }));
      const rim = v3.addScaled(l.posRelCam, v3.add(v3.scale(axis, Math.cos(outerDeg * DEG)), v3.scale(perp, Math.sin(outerDeg * DEG))), 70);
      for (const p of [l.posRelCam, rim, v3.addScaled(l.posRelCam, axis, 70 * Math.cos(outerDeg * DEG))]) expect(v3.dist(p, s.center), `${outerDeg} deg`).toBeLessThanOrEqual(s.radius * (1 + 1e-9));
      expect(s.radius).toBeLessThanOrEqual(70 + 1e-9);
    }
  });

  it('a spot whose beam cannot reach a visible pixel takes no map, however bright and near it is', () => {
    // 30 m behind the camera, shining away from the view: bright at the camera, and nothing it lights is in the picture.
    const behind: LocalLight = { kind: 'spot', posRelCam: { x: -30, y: 0, z: 0 }, dirRelCam: { x: -1, y: 0, z: 0 }, cone: [10 * DEG, 30 * DEG], intensity: [1e9, 1e9, 1e9], range: 60, castShadow: true };
    const reach = spotReachSphere(behind);
    expect(sphereCoverage(reach.center, reach.radius, ahead)).toBe(0);
    expect(spotShadowScore(behind, ahead)).toBe(0);
    const lights = [behind, spot(1e4, 80), spot(2e4, 80)];
    expect(new SpotShadowChooser().choose(lights, ahead).map((c) => lights.indexOf(c.light))).toEqual([2, 1]);
    // Alone it still takes none: a map is spent only where it can be seen.
    expect(new SpotShadowChooser().choose([behind], ahead)).toEqual([]);
    // The same lamp turned towards the view counts in full (the camera is inside its reach).
    expect(sphereCoverage(spotReachSphere({ ...behind, dirRelCam: { x: 1, y: 0, z: 0 } }).center, spotReachSphere(behind).radius, ahead)).toBe(1);
  });

  it('a night pad with every floodlight in view: two masts cast, and over a slow orbit of the camera each change of the set is made once and kept', () => {
    const chooser = new SpotShadowChooser();
    let last = castAt(chooser, orbitEye(0));
    expect(last.masts.length).toBe(2);
    const changes: { deg: number; from: number[]; to: number[] }[] = [];
    // One revolution in steps of 0.05 degrees (0.3 m of camera travel at 340 m).
    for (let step = 1; step <= 7200; step++) {
      const deg = step * 0.05;
      const eye = orbitEye(deg);
      // Every mast's beam reaches into the picture throughout.
      for (const l of padLights(eye)) expect(spotShadowScore(l, viewOf(eye, AIM))).toBeGreaterThan(0);
      const now = castAt(chooser, eye);
      expect(now.masts.length).toBe(2);
      if (now.masts.join() !== last.masts.join()) changes.push({ deg, from: last.masts, to: now.masts });
      // A mast that still casts is still in its layer.
      for (const [mast, slot] of now.slots) if (last.slots.has(mast)) expect(slot).toBe(last.slots.get(mast));
      last = now;
    }
    // Four masts on a square: the pair nearest the camera changes four times a revolution, one mast at a time,
    // and each change comes AFTER the point where the two masts count the same (45, 135, 225, 315 degrees): 21
    // degrees of the orbit later with a hold of 1.25 (34 degrees with 1.5: the scores cross slowly at 340 m).
    expect(changes.map((c) => Math.round(c.deg))).toEqual([66, 156, 246, 336]);
    for (const c of changes) expect(c.to.filter((m) => !c.from.includes(m)).length).toBe(1);
    // Without the hold the same orbit changes at the equal points themselves.
    const plain: number[] = [];
    let before = '';
    for (let step = 0; step <= 7200; step++) {
      const eye = orbitEye(step * 0.05);
      const set = castAt(new SpotShadowChooser(), eye).masts.join();
      if (step > 0 && set !== before) plain.push(Math.round(step * 0.05));
      before = set;
    }
    expect(plain).toEqual([45, 135, 225, 315]);
  });

  it('a camera that sways about the point where two masts are equally near changes nothing, in either direction', () => {
    for (const start of [40, 50]) {
      const chooser = new SpotShadowChooser();
      const first = castAt(chooser, orbitEye(start)).masts;
      for (let i = 1; i <= 600; i++) {
        const eye = orbitEye(45 + 5 * Math.cos((i / 60) * Math.PI) * (start < 45 ? -1 : 1));
        expect(castAt(chooser, eye).masts, `frame ${i} from ${start} deg`).toEqual(first);
      }
    }
    // The two starts hold different pairs at the same place: the choice has a memory, and restart() clears it.
    const a = new SpotShadowChooser();
    const b = new SpotShadowChooser();
    for (let i = 0; i <= 50; i++) {
      castAt(a, orbitEye(40 + i * 0.1));
      castAt(b, orbitEye(50 - i * 0.1));
    }
    const at45 = orbitEye(45);
    expect(castAt(a, at45).masts).not.toEqual(castAt(b, at45).masts);
    a.restart();
    b.restart();
    expect(castAt(a, at45).masts).toEqual(castAt(b, at45).masts);
  });

  it('the hold is a factor of SPOT_SHADOW_KEEP on the score, follows a lamp that is being dimmed, and ends at a cut of the camera', () => {
    expect(SPOT_SHADOW_KEEP).toBe(1.25);
    const chooser = new SpotShadowChooser();
    // Holders: masts 0 and 3 (the camera on the +x side). A lamp on the vehicle is switched on between the masts.
    const eye = orbitEye(0);
    expect(castAt(chooser, eye).masts).toEqual([0, 3]);
    const lamp = (gain: number, at: Vec3): LocalLight => ({ kind: 'spot', posRelCam: v3.sub({ x: 20, y: 0, z: 40 }, at), dirRelCam: { x: 0, y: 0, z: -1 }, cone: [16 * DEG, 46 * DEG], intensity: [gain, gain, gain], range: 260, radius: 0.09, castShadow: true });
    const mastScore = spotShadowScore(padLights(eye)[0]!, viewOf(eye, AIM));
    const unit = spotShadowScore(lamp(1, eye), viewOf(eye, AIM));
    // 1.2 times a holder's score does not displace it; 1.3 times does (the lamp is first in frame.lights both times).
    expect(chooser.choose(padLights(eye, [lamp((1.2 * mastScore) / unit, eye)]), viewOf(eye, AIM)).some((c) => c.light.radius === 0.09)).toBe(false);
    expect(chooser.choose(padLights(eye, [lamp((1.3 * mastScore) / unit, eye)]), viewOf(eye, AIM)).some((c) => c.light.radius === 0.09)).toBe(true);

    // A glide of 0.6 m a frame past the equal point: masts 0 and 3 hold to 50 degrees, where a fresh choice has 0 and 1.
    const gliding = new SpotShadowChooser();
    for (let i = 0; i <= 100; i++) expect(castAt(gliding, orbitEye(40 + i * 0.1)).masts, `frame ${i}`).toEqual([0, 3]);
    const at50 = orbitEye(50);
    expect(castAt(new SpotShadowChooser(), at50).masts).toEqual([0, 1]);
    // Dimmed to a third between two frames: the same lamps hold.
    const dimmed = padLights(at50).map((l) => ({ ...l, intensity: [l.intensity[0] / 3, l.intensity[1] / 3, l.intensity[2] / 3] as [number, number, number] }));
    expect(castAt(gliding, at50, dimmed).masts).toEqual([0, 3]);
    // A cut of the camera (to the pad's far side and back, 680 m a frame): nothing stands where a holder stood,
    // and the choice at 50 degrees is the fresh one.
    castAt(gliding, orbitEye(230));
    expect(castAt(gliding, at50).masts).toEqual([0, 1]);
  });
});
