import { describe, expect, it } from 'vitest';
import type { LocalLight } from '@/core/contracts/render';
import { mat4, v3, type Mat4, type Vec3 } from '@/core/math';
import { frustumTangents } from '@/render/core/frame/math';
import { SPOT_SHADOW_KEEP, SPOT_SHADOW_MAX, SpotShadowChooser, sphereCoverage, spotBrightnessAtCamera, spotReachSphere, spotReachesPicture, spotViewProj, type SpotChoiceView } from '@/render/core/shadows/spotShadows';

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
const viewOf = (eye: Vec3, target: Vec3): SpotChoiceView => ({ view: lookRotation(eye, target), side: SIDE });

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

/** The two brightest at the camera among the spots that ask: the rule as it was, every frame afresh. */
const asItWas = (lights: LocalLight[]): LocalLight[] =>
  lights
    .filter((l) => l.kind === 'spot' && l.castShadow === true)
    .sort((a, b) => spotBrightnessAtCamera(b) - spotBrightnessAtCamera(a))
    .slice(0, SPOT_SHADOW_MAX);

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

  it('from a fresh start the maps go to the spots that ask and are brightest at the camera, at most SPOT_SHADOW_MAX, the brightest in layer 0: the rule as it was, wherever every beam reaches the picture', () => {
    const lights: LocalLight[] = [spot(1e5, 50), spot(1e6, 50), spot(1e7, 50, false), spot(1e6, 500), { kind: 'point', posRelCam: { x: 1, y: 0, z: 0 }, intensity: [1e9, 1e9, 1e9], range: 10 }];
    const chosen = new SpotShadowChooser().choose(lights, ahead);
    expect(SPOT_SHADOW_MAX).toBe(2);
    expect(chosen).toEqual([
      { light: lights[1], slot: 0 },
      { light: lights[0], slot: 1 },
    ]);
    expect(chosen.map((c) => c.light)).toEqual(asItWas(lights));
    // On the pad from 190 m and from 340 m, anywhere on an orbit: every mast's beam reaches the picture, and a
    // fresh choice is the one the core always made (the two nearest), in the same layers.
    for (const [distance, height] of [[190, 60], [340, 135]] as const) {
      for (let deg = 3; deg < 360; deg += 7) {
        const eye = orbitEye(deg, distance, height);
        const lights = padLights(eye);
        for (const l of lights) expect(spotReachesPicture(l, viewOf(eye, AIM))).toBe(true);
        const fresh = new SpotShadowChooser().choose(lights, viewOf(eye, AIM));
        expect(fresh.map((c) => c.light)).toEqual(asItWas(lights));
        expect(fresh.map((c) => c.slot)).toEqual([0, 1]);
      }
    }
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
    expect(spotReachesPicture(behind, ahead)).toBe(false);
    const lights = [behind, spot(1e4, 80), spot(2e4, 80)];
    expect(asItWas(lights)[0]).toBe(behind);
    expect(new SpotShadowChooser().choose(lights, ahead).map((c) => lights.indexOf(c.light))).toEqual([2, 1]);
    // Alone it still takes none: a map is spent only where it can be seen.
    expect(new SpotShadowChooser().choose([behind], ahead)).toEqual([]);
    // The same lamp turned towards the view counts in full (the camera is inside its reach).
    const turned = { ...behind, dirRelCam: { x: 1, y: 0, z: 0 } };
    expect(sphereCoverage(spotReachSphere(turned).center, spotReachSphere(turned).radius, ahead)).toBe(1);
  });

  it('a night pad with every floodlight in view: over a slow orbit of the camera the set changes once per mast passed, after the point where two masts are equally bright, and not back on the way back at that place', () => {
    // A stronger bank on the tower beside the vehicle and four masts round the pad; the camera goes round at 190 m,
    // 60 m up, in steps of 0.1 degrees (0.33 m of camera travel), there and back.
    const tower = (eye: Vec3): LocalLight => ({ kind: 'spot', posRelCam: v3.sub({ x: 12, y: 0, z: 95 }, eye), dirRelCam: v3.normalize({ x: -0.2, y: 0, z: -1 }), cone: [30 * DEG, 50 * DEG], intensity: [3e7, 3e7, 3e7], range: 200, radius: 0.8, castShadow: true });
    const sceneAt = (deg: number): { eye: Vec3; lights: LocalLight[] } => {
      const eye = orbitEye(deg, 190, 60);
      return { eye, lights: padLights(eye, [tower(eye)]) };
    };
    const chooser = new SpotShadowChooser();
    const first = sceneAt(10);
    let last = chooser.choose(first.lights, viewOf(first.eye, AIM)).map((c) => ({ index: first.lights.indexOf(c.light), slot: c.slot }));
    // The tower's bank and the nearest mast: the first frame is the rule as it was.
    expect(last.map((c) => c.index)).toEqual(asItWas(first.lights).map((l) => first.lights.indexOf(l)));
    const there: number[] = [];
    const back: number[] = [];
    const plain: number[] = [];
    let before = asItWas(first.lights)
      .map((l) => first.lights.indexOf(l))
      .sort()
      .join();
    const walk = (deg: number, into: number[], countPlain: boolean): void => {
      const s = sceneAt(deg);
      // Every beam reaches into the picture throughout.
      for (const l of s.lights) expect(spotReachesPicture(l, viewOf(s.eye, AIM))).toBe(true);
      const now = chooser.choose(s.lights, viewOf(s.eye, AIM)).map((c) => ({ index: s.lights.indexOf(c.light), slot: c.slot }));
      expect(now.length).toBe(2);
      if (now.map((c) => c.index).join() !== last.map((c) => c.index).join()) into.push(Math.round(deg));
      // A light that still casts is still in its layer.
      for (const c of now) expect(c.slot).toBe(last.find((p) => p.index === c.index)?.slot ?? c.slot);
      last = now;
      const old = asItWas(s.lights)
        .map((l) => s.lights.indexOf(l))
        .sort()
        .join();
      if (countPlain && old !== before) plain.push(Math.round(deg));
      before = old;
    };
    for (let step = 1; step <= 3600; step++) walk(10 + step * 0.1, there, true);
    for (let step = 3599; step >= 0; step--) walk(10 + step * 0.1, back, false);
    // The rule as it was changes the second mast where two are equally near: at 90, 180, 270 and 360 degrees.
    expect(plain).toEqual([90, 180, 270, 360]);
    // With the hold: as many changes, each later on the way there (and earlier on the way back): never at the same place.
    expect(there.length).toBe(4);
    expect(back.length).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(there[i]! - plain[i]!, `the change after ${plain[i]} degrees, there`).toBeGreaterThanOrEqual(3);
      expect(there[i]! - plain[i]!).toBeLessThanOrEqual(20);
      expect(plain[i]! - back[3 - i]!, `the change before ${plain[i]} degrees, back`).toBeGreaterThanOrEqual(3);
    }
    // A camera that sways 2 degrees either way about an equal point changes nothing, whichever pair it came with.
    for (const from of [80, 100]) {
      const sway = new SpotShadowChooser();
      const cast = (deg: number): string => {
        const s = sceneAt(deg);
        return sway
          .choose(s.lights, viewOf(s.eye, AIM))
          .map((c) => s.lights.indexOf(c.light))
          .sort()
          .join();
      };
      const start = cast(from);
      for (let deg = from; from < 90 ? deg <= 88 : deg >= 92; deg += from < 90 ? 0.1 : -0.1) expect(cast(deg)).toBe(start);
      for (let i = 0; i < 600; i++) expect(cast(90 + 2 * Math.sin(i / 30) * (from < 90 ? -1 : 1)), `frame ${i} from ${from} degrees`).toBe(start);
    }
  });

  it('a holder gives way only to a spot that is SPOT_SHADOW_KEEP times as bright at the camera; a dimmed lamp is the same lamp; a cut of the camera starts afresh', () => {
    expect(SPOT_SHADOW_KEEP).toBe(1.25);
    // Three lamps of three builds side by side 80 m ahead, lighting the same ground: as bright at the camera as their gains.
    const lamp = (i: number, gain: number, shift = 0): LocalLight => ({ kind: 'spot', posRelCam: { x: 80 + shift, y: i - 1, z: 20 }, dirRelCam: { x: 0, y: 0, z: -1 }, cone: [15 * DEG, 35 * DEG], intensity: [1e6 * gain, 1e6 * gain, 1e6 * gain], range: 60, radius: 0.1 * (i + 1), castShadow: true });
    const scene = (gains: [number, number, number], shift = 0): LocalLight[] => gains.map((g, i) => lamp(i, g, shift));
    const cast = (c: SpotShadowChooser, lights: LocalLight[]): number[] => c.choose(lights, ahead).map((x) => lights.indexOf(x.light)).sort();
    const layerOf = (c: SpotShadowChooser, lights: LocalLight[], lampIndex: number): number | undefined => c.choose(lights, ahead).find((x) => lights.indexOf(x.light) === lampIndex)?.slot;
    const chooser = new SpotShadowChooser();
    for (const l of scene([1, 1, 1])) expect(spotBrightnessAtCamera(l) / spotBrightnessAtCamera(scene([1, 1, 1])[0]!)).toBeCloseTo(1, 3);
    expect(cast(chooser, scene([0.97, 1.03, 0.9]))).toEqual([0, 1]);
    const layerOfLamp0 = layerOf(chooser, scene([0.97, 1.03, 0.9]), 0);
    // The third grows brighter: at 1.2 times the lighter holder it has no map, at 1.3 times it takes that holder's, in its layer.
    expect(cast(chooser, scene([0.97, 1.03, 0.97 * 1.2]))).toEqual([0, 1]);
    expect(cast(chooser, scene([0.97, 1.03, 0.97 * 1.3]))).toEqual([1, 2]);
    expect(layerOf(chooser, scene([0.97, 1.03, 0.97 * 1.3]), 2)).toBe(layerOfLamp0);
    // Dimmed again to less than the one it displaced: it is the same lamp and holds (a fresh choice has lamps 0 and 1).
    expect(cast(chooser, scene([0.97, 1.03, 0.9]))).toEqual([1, 2]);
    expect(cast(new SpotShadowChooser(), scene([0.97, 1.03, 0.9]))).toEqual([0, 1]);
    // The camera glides 3 m a frame: the holders are found where they stood within a tenth of their range.
    for (let i = 1; i <= 5; i++) expect(cast(chooser, scene([0.97, 1.03, 0.9], -3 * i))).toEqual([1, 2]);
    // A cut (40 m in one frame): nothing stands where a holder stood, and the choice is the fresh one. restart() does the same in place.
    expect(cast(chooser, scene([0.97, 1.03, 0.9], -55))).toEqual([0, 1]);
    const again = new SpotShadowChooser();
    cast(again, scene([0.97, 1.03, 0.9]));
    cast(again, scene([0.97, 1.03, 0.97 * 1.3]));
    expect(cast(again, scene([0.97, 1.03, 0.9]))).toEqual([1, 2]);
    again.restart();
    expect(cast(again, scene([0.97, 1.03, 0.9]))).toEqual([0, 1]);
  });

  it('lamps that light different places: the map follows the camera from one to the other once, late, and a camera that sways between them changes nothing', () => {
    // A lamp that always casts and three alike 400 m apart on a line, each lighting the ground under it; the camera
    // looks down from 1,500 m and glides along the line, there and back, 2 m a frame.
    const lamps = (eye: Vec3): LocalLight[] => [
      { kind: 'spot', posRelCam: v3.sub({ x: 400, y: 30, z: 80 }, eye), dirRelCam: { x: 0, y: 0, z: -1 }, cone: [20 * DEG, 40 * DEG], intensity: [9e6, 9e6, 9e6], range: 120, castShadow: true },
      ...[0, 400, 800].map((x): LocalLight => ({ kind: 'spot', posRelCam: v3.sub({ x, y: 0, z: 40 }, eye), dirRelCam: { x: 0, y: 0, z: -1 }, cone: [15 * DEG, 35 * DEG], intensity: [1e6, 1e6, 1e6], range: 60, castShadow: true })),
    ];
    const eyeAt = (x: number): Vec3 => ({ x, y: 0, z: 1500 });
    const chooser = new SpotShadowChooser();
    const cast = (x: number): number[] => {
      const l = lamps(eyeAt(x));
      return chooser
        .choose(l, viewOf(eyeAt(x), { x, y: 1, z: 0 }))
        .map((c) => l.indexOf(c.light))
        .sort();
    };
    expect(cast(0)).toEqual([0, 1]);
    const there: number[] = [];
    let last = '0,1';
    for (let x = 2; x <= 800; x += 2) {
      const now = cast(x).join();
      if (now !== last) there.push(x);
      last = now;
    }
    expect(last).toBe('0,3');
    const back: number[] = [];
    for (let x = 798; x >= 0; x -= 2) {
      const now = cast(x).join();
      if (now !== last) back.push(x);
      last = now;
    }
    // Lamps 1 and 3 are equally bright at 400 m; lamp 2 is never 1.25 times as bright as the holder on the way.
    expect(there.length).toBe(1);
    expect(back.length).toBe(1);
    expect(there[0]!).toBeGreaterThan(600);
    expect(back[0]!).toBeLessThan(200);
    expect(last).toBe('0,1');
    // Back to the middle lamp (which is the brightest there, by less than the hold) and swaying about it by 150 m either way.
    for (let x = 2; x <= 400; x += 2) expect(cast(x)).toEqual([0, 1]);
    for (let i = 0; i < 400; i++) expect(cast(400 + 150 * Math.sin(i / 60))).toEqual([0, 1]);
    chooser.restart();
    expect(cast(400)).toEqual([0, 2]);
  });
});
