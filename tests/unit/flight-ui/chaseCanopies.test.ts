/**
 * THE CHASE VIEW FRAMES WHAT THE CRAFT IS (flight-view round, 2026-12-08; the lead's finding 3: under drogues and
 * mains the mission's chase pictures showed the capsule alone, the risers leaving the top of the frame and no
 * canopy in any picture). The rule (src/camera/chaseSubject.ts, chaseRig.ts): with canopies out the subject is the
 * capsule and its canopies as drawn, eased in as they open, across from the drogues to the mains, and back at the
 * splash; the pilot's zoom stays a factor on the default distance.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { CameraInput, CameraState } from '@/core/contracts/render';
import type { DefLibrary } from '@/core/contracts/defs';
import type { ModuleState, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';
import { chaseSubject, createChaseRig, vesselComRoot, vesselRadiusAboutCom } from '@/camera';
import { labVehicleParts, tagLabVehicle, withLabVehicle } from '../../../labs/flight-ui/labVehicle';

let defs: DefLibrary;
let base: SimSnapshot;
beforeAll(async () => {
  defs = withLabVehicle(await loadDefs(fsDefSource()));
  base = tagLabVehicle(createFakeSim(defs, { scene: 'chutes', parts: labVehicleParts(defs) }).snapshot());
});

const CAPSULE = 'kestrel-capsule';
const IDLE: CameraInput = { yaw: 0, pitch: 0, zoom: 1 };
const DT = 1 / 60;
const ASPECT = 16 / 9;

type Chutes = { drogue?: { state: 'reefed' | 'full' | 'cut'; inflation: number }; main?: { state: 'reefed' | 'full' | 'cut'; inflation: number } };

/** The chutes scene's vessel as the capsule alone, its parachute modules in the given states (lines along the capsule's apex), `t` seconds on its fall. */
function capsule(chutes: Chutes, t = 0, situation: VesselSnapshot['situation'] = 'flying'): SimSnapshot {
  const def = defs.parts[CAPSULE]!;
  const modules: ModuleState[] = def.modules.map((m): ModuleState => {
    if (m.type !== 'parachute') return { type: 'light', on: false };
    const c = chutes[m.mode];
    return { type: 'parachute', state: c ? c.state : 'stowed', inflation: c ? c.inflation : 0, deployAge: c ? 1 : -1, envelope: 'safe', lineDir: { x: 0, y: 1, z: 0 } };
  });
  const v0 = base.vessels.find((x) => x.id === base.activeVesselId)!;
  const part = { ...v0.parts[0]!, def: CAPSULE, localPos: v3.zero(), localRot: quat.identity(), modules };
  // Falling at 8 m/s along the local vertical.
  const down = v3.normalize(v3.neg(v0.r));
  const v: VesselSnapshot = { ...v0, parts: [part], comLocal: { x: 0, y: 1, z: 0 }, boundingRadius: 3.2, situation, rRoot: v3.addScaled(v0.rRoot, down, 8 * t), r: v3.addScaled(v0.r, down, 8 * t) };
  return { ...base, vessels: [v, ...base.vessels.filter((x) => x.id !== v0.id)] };
}

/** Normalised picture coordinates (y up, -1..1), the lens shift included (the frame point the view axis passes through). */
function project(c: CameraState, p: Vec3): { x: number; y: number } | null {
  const q = quat.rotateInv(c.qViewToRoot, v3.sub(p, c.positionRoot));
  if (q.z >= 0) return null;
  const t = Math.tan(c.fovY / 2);
  const shift = c.lensShift ?? [0, 0];
  return { x: q.x / (-q.z * t * ASPECT) + shift[0], y: q.y / (-q.z * t) + shift[1] };
}
const inFrame = (q: { x: number; y: number } | null): boolean => q !== null && Math.abs(q.x) < 1 && Math.abs(q.y) < 1;
/**
 * Clear of the HUD in the middle of a 2560 x 1440 picture: above its bottom housing (the speed readout's top at
 * 1030 px: y > -0.43) and below the altitude panel (its foot at 155 px: y < 0.78).
 */
const clearOfHud = (q: { x: number; y: number } | null): boolean => q !== null && q.y > -0.43 && q.y < 0.78;

/** The top of a canopy cluster's dome, ROOT (the skirt at the lines' end, the dome a radius above it). */
function domeTop(s: SimSnapshot, mode: 'drogue' | 'main'): Vec3 {
  const v = s.vessels[0]!;
  const md = defs.parts[CAPSULE]!.modules.find((m) => m.type === 'parachute' && m.mode === mode)!;
  if (md.type !== 'parachute') throw new Error('not a parachute');
  const attach = v3.fromTuple(md.attach);
  return v3.add(v.rRoot, quat.rotate(v.q, v3.addScaled(attach, { x: 0, y: 1, z: 0 }, md.lineLength + 0.6 * md.canopyDiameter / 2)));
}

describe('the chase view frames the craft and its canopies', () => {
  it('the subject: the capsule alone, larger with the drogues, larger again with the mains, the capsule alone at the splash', () => {
    const r = (s: SimSnapshot): number => vesselRadiusAboutCom(defs, s.vessels[0]!) ?? s.vessels[0]!.boundingRadius;
    const none = capsule({});
    expect(chaseSubject(defs, none.vessels[0]!, r(none))).toMatchObject({ factor: 1, canopies: 0 });
    const dr = capsule({ drogue: { state: 'full', inflation: 1 } });
    const drogues = chaseSubject(defs, dr.vessels[0]!, r(dr));
    const mn = capsule({ drogue: { state: 'cut', inflation: 0 }, main: { state: 'full', inflation: 1 } });
    const mains = chaseSubject(defs, mn.vessels[0]!, r(mn));
    expect(drogues.canopies).toBe(1);
    expect(drogues.factor).toBeGreaterThan(3);
    expect(mains.factor).toBeGreaterThan(2 * drogues.factor);
    // The subject's centre lies up the lines (the capsule's apex, its +Y, in ROOT).
    const up = quat.rotate(mn.vessels[0]!.q, { x: 0, y: 1, z: 0 });
    expect(v3.dot(v3.normalize(mains.offset), up)).toBeGreaterThan(0.99);
    const splashed = capsule({ main: { state: 'full', inflation: 1 } }, 0, 'splashed');
    expect(chaseSubject(defs, splashed.vessels[0]!, r(splashed))).toMatchObject({ factor: 1, canopies: 0 });
  });

  it('frames the capsule and its canopies under the drogues and under the mains, eased in without a jump and back at the splash; her zoom stays a factor', () => {
    const rig = createChaseRig({ defs });
    const seq: { s: SimSnapshot; c: CameraState }[] = [];
    let t = 0;
    const run = (seconds: number, at: (t: number) => SimSnapshot, input: CameraInput = IDLE): void => {
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n; i++) {
        t += DT;
        const s = at(t);
        seq.push({ s, c: rig.update(s, input, DT) });
      }
    };
    rig.activate(null, capsule({}, 0));
    // The capsule falling alone; the player zooms out a little.
    run(1, (t) => capsule({}, t));
    run(0.25, (t) => capsule({}, t), { ...IDLE, zoom: 1.02 });
    run(1, (t) => capsule({}, t));
    const zoom = rig.offsets.zoom;
    expect(zoom).toBeGreaterThan(1.05);
    const alone = seq[seq.length - 1]!;
    expect(inFrame(project(alone.c, domeTop(alone.s, 'drogue')))).toBe(false);
    const deployAt = seq.length;
    // Drogues: reefed for a second (a quarter of the area), then open over a second.
    const t0 = t;
    const drogue = (t: number) => (t - t0 < 1 ? { state: 'reefed' as const, inflation: 0.25 } : { state: 'full' as const, inflation: Math.min(1, 0.25 + 0.75 * (t - t0 - 1)) });
    run(5, (t) => capsule({ drogue: drogue(t) }, t));
    const underDrogues = seq[seq.length - 1]!;
    expect(inFrame(project(underDrogues.c, domeTop(underDrogues.s, 'drogue'))), 'the drogues in the picture').toBe(true);
    expect(inFrame(project(underDrogues.c, vesselComRoot(underDrogues.s.vessels[0]!))), 'the capsule in the picture').toBe(true);
    expect(clearOfHud(project(underDrogues.c, domeTop(underDrogues.s, 'drogue'))), `the drogues clear of the HUD ${JSON.stringify(project(underDrogues.c, domeTop(underDrogues.s, 'drogue')))}`).toBe(true);
    expect(clearOfHud(project(underDrogues.c, vesselComRoot(underDrogues.s.vessels[0]!))), `the capsule clear of the HUD ${JSON.stringify(project(underDrogues.c, vesselComRoot(underDrogues.s.vessels[0]!)))}`).toBe(true);
    expect(rig.offsets.zoom).toBeCloseTo(zoom, 9);
    // Mains: the drogues cut, the mains reefed then open.
    const t1 = t;
    const main = (t: number) => (t - t1 < 2 ? { state: 'reefed' as const, inflation: 0.1 } : { state: 'full' as const, inflation: Math.min(1, 0.1 + 0.45 * (t - t1 - 2)) });
    run(8, (t) => capsule({ drogue: { state: 'cut', inflation: 0 }, main: main(t) }, t));
    const underMains = seq[seq.length - 1]!;
    expect(inFrame(project(underMains.c, domeTop(underMains.s, 'main'))), 'the mains in the picture').toBe(true);
    expect(inFrame(project(underMains.c, vesselComRoot(underMains.s.vessels[0]!))), 'the capsule in the picture').toBe(true);
    expect(clearOfHud(project(underMains.c, domeTop(underMains.s, 'main'))), `the mains clear of the HUD ${JSON.stringify(project(underMains.c, domeTop(underMains.s, 'main')))}`).toBe(true);
    expect(clearOfHud(project(underMains.c, vesselComRoot(underMains.s.vessels[0]!))), `the capsule clear of the HUD ${JSON.stringify(project(underMains.c, vesselComRoot(underMains.s.vessels[0]!)))}`).toBe(true);
    expect(rig.subject.factor).toBeGreaterThan(8);
    expect(rig.offsets.zoom).toBeCloseTo(zoom, 9);
    // The splash: the canopies collapse; the view eases back to the capsule within three seconds.
    run(3, (t) => capsule({ main: { state: 'full', inflation: 1 } }, t, 'splashed'));
    expect(rig.subject.factor).toBeLessThan(1.1);
    expect(v3.len(rig.subject.offset)).toBeLessThan(1);
    expect(seq[seq.length - 1]!.c.lensShift?.[1] ?? 0, 'the lens shift back to (nearly) none').toBeLessThan(0.03);
    // ...and none at all for the craft alone before the canopies (the default framing, unchanged).
    expect(alone.c.lensShift).toBeUndefined();
    // No jump anywhere: the eye relative to the capsule moves smoothly (no frame's step beyond twice its
    // neighbours' plus a centimetre), and the first frame after each change barely moves.
    const rel = (i: number): Vec3 => v3.sub(seq[i]!.c.positionRoot, vesselComRoot(seq[i]!.s.vessels[0]!));
    const steps: number[] = [];
    for (let i = 1; i < seq.length; i++) steps.push(v3.dist(rel(i - 1), rel(i)));
    for (let i = 1; i < steps.length - 1; i++) expect(steps[i]!, `frame ${i}`).toBeLessThanOrEqual(2.2 * Math.max(steps[i - 1]!, steps[i + 1]!) + 0.01);
    expect(steps[deployAt - 1]!).toBeLessThan(0.05);
  });
});
