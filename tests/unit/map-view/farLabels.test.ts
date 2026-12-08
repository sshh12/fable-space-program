/**
 * THE MAP NAMES WHAT BELONGS TO THE VIEW (flight-view round, 2026-12-08; the lead's finding 2: at the Earth's scale
 * the mission's maps named PLUTO, CERES, SATURN, URANUS, MARS and VENUS in their margins, with their moons as
 * counts and Saturn's sphere as a ring, because they lay in that direction). The rule (src/map/bodyOrbits.ts
 * `labelledBodies`): a body is named when it is in the focus system (the focus body, its parent, its moons), the
 * pilot's target or on her path, or when the view is wide enough that its orbit is in the picture; anything else
 * in the picture is a dot. And the sites and recovery zones belong to their body: drawn when it is in focus.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { CameraState } from '@/core/contracts/render';
import type { SimSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { quat } from '@/core/math/quat';
import { DEG } from '@/core/math/scalar';
import { v3, type Vec3 } from '@/core/math/vec3';
import { labelledBodies, orbitLineView } from '@/map/bodyOrbits';
import { MapController } from '@/map/controller';
import { ICON, type DrawList } from '@/map/drawList';
import { lookAtCamera } from '@/map/testing/camera';

const CSS: [number, number] = [1920, 1080];
let defs: DefLibrary;
let s: SimSnapshot;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  s = createFakeSim(defs, { scene: 'lowOrbit', renderRoot: 'rootBody' }).snapshot();
});

const pos = (id: string): Vec3 => s.bodies.find((b) => b.id === id)!.rRoot;
const focusOn = (c: CameraState, bodyId: string): CameraState => ({ ...c, focusBodyId: bodyId });
const texts = (list: DrawList): string[] => list.texts.flat().map((t) => t.text);

/** A map camera at `dist` from the Earth's centre looking at it, turned so that `farId` lies `offDeg` to the side in the picture. */
function earthViewWith(farId: string, dist: number, offDeg: number): CameraState {
  const earth = pos('earth');
  const toFar = v3.normalize(v3.sub(pos(farId), earth));
  // The eye on the far body's side of the Earth, swung about the picture's vertical by offDeg: the Earth at the
  // centre, the far body (as good as at infinity) offDeg from the centre on the opposite side of the picture.
  const axis = v3.normalize(v3.cross(toFar, v3.cross(v3.unitZ(), toFar)));
  const back = quat.rotate(quat.fromAxisAngle(axis, offDeg * DEG), v3.neg(toFar));
  return focusOn(lookAtCamera(v3.addScaled(earth, back, dist), earth), 'earth');
}

function frame(camera: CameraState): { list: DrawList; map: MapController } {
  const map = new MapController(defs);
  map.setActive(true);
  const list = map.frame(s, camera, CSS)!;
  return { list, map };
}

describe('the map names the focus system, the target and the path, and bodies whose orbit the view holds', () => {
  it.each(['mars', 'venus', 'saturn', 'pluto', 'ceres', 'uranus'])('at the Earth (25,000 km) %s in the picture is an unnamed dot: no name, no count, no sphere', (farId) => {
    const camera = earthViewWith(farId, 2.5e7, 18);
    const { list, map } = frame(camera);
    const scene = map.currentScene!;
    const far = scene.bodies.find((b) => b.bodyId === farId)!;
    expect(far, `${farId} is in the scene`).toBeDefined();
    expect(far.front && far.x > 0 && far.x < CSS[0] && far.y > 0 && far.y < CSS[1], `${farId} in the picture at ${far.x}, ${far.y}`).toBe(true);
    expect(far.labelled).toBe(false);
    const name = defs.bodies[farId]!.name.toUpperCase();
    expect(texts(list)).not.toContain(name);
    // its dot is drawn where it is; no count badge anywhere near it, no sphere-of-influence ring about it
    const near = (x: number, y: number): boolean => Math.hypot(x - far.x, y - far.y) < 30;
    expect(list.icons.flat().some((i) => i.shape === ICON.bodyDisc && near(i.x, i.y))).toBe(true);
    expect(list.texts.flat().filter((t) => /^\+\d+$/.test(t.text) && near(t.x, t.y))).toEqual([]);
    expect(scene.lines.some((l) => l.kind === 'soi' && l.id.endsWith(farId))).toBe(false);
    // its moons are not drawn beside it (a planet that is not named does not stand for its system)
    for (const b of scene.bodies) if (defs.bodies[b.bodyId]?.parent === farId) throw new Error(`${b.bodyId} drawn beside the unnamed ${farId}`);
    // the focus system is named: the Earth's Moon
    expect(labelledBodies(s, defs, camera, orbitLineView(s, defs, camera)).has('moon')).toBe(true);
  });

  it('zoomed out of the Earth to 1.5e12 m: the planets whose orbits the picture holds are named, the others not', () => {
    const earth = pos('earth');
    const camera = focusOn(lookAtCamera(v3.addScaled(earth, v3.unitZ(), 1.5e12), earth), 'earth');
    const set = labelledBodies(s, defs, camera, orbitLineView(s, defs, camera));
    for (const id of ['mercury', 'venus', 'mars']) expect(set.has(id), id).toBe(true);
    for (const id of ['saturn', 'uranus', 'neptune', 'pluto']) expect(set.has(id), id).toBe(false);
    // moons of other planets are never named from here
    for (const id of ['phobos', 'titan', 'io']) expect(set.has(id), id).toBe(false);
  });

  it("a body on the pilot's path or her target is named wherever it lies", () => {
    const camera = earthViewWith('mars', 2.5e7, 18);
    const onPath: SimSnapshot = { ...s, patches: { current: [{ ...s.patches.current[0]!, nextBodyId: 'mars' }], planned: [] } };
    expect(labelledBodies(onPath, defs, camera, orbitLineView(onPath, defs, camera)).has('mars')).toBe(true);
    const targeted: SimSnapshot = { ...s, readouts: { ...s.readouts, target: { ...(s.readouts.target ?? ({} as NonNullable<SimSnapshot['readouts']['target']>)), ref: { kind: 'body', id: 'saturn' } } } };
    expect(labelledBodies(targeted, defs, camera, orbitLineView(targeted, defs, camera)).has('saturn')).toBe(true);
  });

  it('the launch site and the recovery zones are drawn with their body in focus, not with another in focus; the landing target always', () => {
    const earth = pos('earth');
    const moon = pos('moon');
    const onEarth = frame(focusOn(lookAtCamera(v3.addScaled(earth, v3.normalize(v3.sub(earth, moon)), 3e7), earth), 'earth')).map.currentScene!;
    expect(onEarth.targets.some((t) => t.target.kind === 'site')).toBe(true);
    expect(onEarth.targets.some((t) => t.target.kind === 'recovery')).toBe(true);
    expect(onEarth.lines.some((l) => l.kind === 'recoveryZone')).toBe(true);
    // The same Earth seen past the Moon, the Moon in focus: none of the Earth's sites and zones.
    const onMoon = frame(focusOn(lookAtCamera(v3.addScaled(moon, v3.normalize(v3.sub(moon, earth)), 2e7), earth), 'moon')).map.currentScene!;
    expect(onMoon.targets.filter((t) => t.target.kind !== 'landing')).toEqual([]);
    expect(onMoon.lines.some((l) => l.kind === 'recoveryZone')).toBe(false);
    expect(onMoon.targets.some((t) => t.target.kind === 'landing')).toBe(s.surfaceTargets.some((t) => t.kind === 'landing'));
  });
});
