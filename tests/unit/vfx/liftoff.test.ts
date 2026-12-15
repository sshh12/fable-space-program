/**
 * A LIFT-OFF FROM AIRLESS GROUND (vfx round 3 of 2026-12-15; the Apollo 15 to 17 lift-off films): where a stage separates
 * within reach of the ground with no air about it, the director flings scraps of foil - chips that glint like mirrors -
 * and dust flat outward from the separation plane (director.ts, `particles.foil`); high above the ground, or in air, a
 * separation throws none.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { firstPresentableVehicleId } from '@/core/access/presentable';
import { partKey } from '@/core/access/snapshotAccess';
import type { DefLibrary } from '@/core/contracts/defs';
import type { FrameContext } from '@/core/contracts/render';
import type { PartSnapshot, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { quat } from '@/core/math/quat';
import { v3 } from '@/core/math/vec3';
import { loadVfxData, type VfxData } from '@/render/vfx';
import { EffectDirector, lowestPoint } from '@/render/vfx/director';
import type { DomainFrame } from '@/render/vfx/domain';
import { assembleVessel, vesselPartSnapshots } from '@/sim/vessel/public';

let defs: DefLibrary;
let data: VfxData;
let base: SimSnapshot;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  data = loadVfxData(defs);
  base = createFakeSim(defs, { scene: 'pad' }).peek();
});

const UP = { x: 0, y: 1, z: 0 };

/** The library's first vehicle standing upright at the ROOT origin on the Moon, a craft of its own. */
const stack = (): VesselSnapshot => {
  const parts = vesselPartSnapshots(assembleVessel(defs, firstPresentableVehicleId(defs)!, { craft: { craftId: 'craft-A', ownerId: null, name: 'A', joinedTick: 0 } }));
  return { ...base.vessels[0]!, id: 'A', bodyId: 'moon', parts, crafts: [{ ...base.vessels[0]!.crafts![0]!, id: 'craft-A', parent: null }], q: quat.identity(), rRoot: v3.zero(), vRoot: v3.zero() };
};

/** Height of a decoupler's separation plane over the vessel's origin (ROOT y; the vessel upright, unrotated). */
const planeHeight = (part: PartSnapshot): number => {
  const def = defs.parts[part.def]!;
  const m = def.modules.find((x) => x.type === 'decoupler');
  const planeY = m && m.type === 'decoupler' ? m.separationPlaneY : def.bounds.yMin;
  return part.localPos.y + quat.rotate(part.localRot, UP).y * planeY;
};

/** A surface domain on the Moon at the ROOT origin, axes ROOT's: domain coordinates are ROOT coordinates. */
const surfaceDomain: DomainFrame = {
  state: { kind: 'surface', bodyId: 'moon', origin: { x: 0, y: 1_737_400, z: 0 }, velocity: v3.zero() },
  rebase: null,
  reset: false,
  originRoot: v3.zero(),
  velocityRoot: v3.zero(),
  q: quat.identity(),
  up: UP,
  gravity: 1.62,
  altitude: 0,
};

/** The emitters the director starts at a separation whose plane stands `clearance` metres over the ground, in air of `air` (relative to sea level). */
const separationAt = (clearance: number, air: number) => {
  const v = stack();
  const decoupler = v.parts.find((p) => defs.parts[p.def]!.modules.some((m) => m.type === 'decoupler'))!;
  // The ground `clearance` under the plane: the director takes it from the radar (the lowest point over the ground).
  const ground = planeHeight(decoupler) - clearance;
  const radar = lowestPoint(defs, v, UP) - ground;
  const snapshot: SimSnapshot = {
    ...base,
    vessels: [v],
    activeVesselId: 'A',
    followedVesselId: 'A',
    readouts: { ...base.readouts, altitudeRadar: radar },
    events: [{ type: 'decoupled', ut: 0, vesselId: 'A', partId: partKey('craft-A', decoupler.instanceId), newVesselIds: [] }],
  };
  const frame = {
    snapshot,
    camera: { positionRoot: v3.zero() },
    qualityScale: 1,
    vesselPose: (id: string) => (id === 'A' ? { id, originRelCam: v3.zero(), q: v.q, prevOriginRelCam: v3.zero(), prevQ: v.q } : undefined),
  } as unknown as FrameContext;
  return new EffectDirector(defs, data).update(frame, surfaceDomain, [], 0, 1 / 60, air).emitters;
};

describe('a lift-off from airless ground', () => {
  it('flings mirror-bright foil and dust flat outward from a separation a few metres over the ground', () => {
    const F = data.particles.foil;
    const emitted = separationAt(3, 0);
    const foil = emitted.filter((e) => e.kind === 'chip');
    expect(foil.length).toBe(2);
    expect(foil.reduce((n, e) => n + e.count, 0)).toBe(Math.round(0.55 * F.count) + Math.round(0.45 * F.count));
    for (const e of foil) {
      // Mirrors (a dull chip has no kind extra), launched from flat out to some thirty degrees up.
      expect(e.aux).toEqual(F.glint);
      expect(e.polar[1]).toBeGreaterThan(Math.PI / 2);
      expect(e.polar[0]).toBeGreaterThan(Math.PI / 2 - 0.6);
    }
    const dust = emitted.filter((e) => e.kind === 'dust');
    expect(dust.length).toBe(1);
    expect(dust[0]!.count).toBe(F.dustCount);
    // The dust leaves the ground, not the plane.
    expect(v3.dot(UP, dust[0]!.pos)).toBeLessThan(v3.dot(UP, foil[0]!.pos) - 2.5);
  });

  it('throws none high over the ground, nor in air', () => {
    const F = data.particles.foil;
    expect(separationAt(F.maxHeight + 5, 0).filter((e) => e.kind === 'chip' || e.kind === 'dust')).toEqual([]);
    expect(separationAt(3, 0.5).filter((e) => e.kind === 'chip' || e.kind === 'dust')).toEqual([]);
  });
});
