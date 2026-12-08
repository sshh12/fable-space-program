/**
 * A stage's painted markings stand over its skin at every LOD (fleet-pads, builder 2: the Azimuth S1's wordmark
 * broke into dashes on the pad). A marking is a patch 4 mm over the skin, lathed in columns that are chords of its
 * arc; a chord dips under the arc between its ends, and where it dips under the skin the skin covers the ink.
 * A stage whose visual file states `markingsSag` has columns short enough at every LOD: no point of a patch's
 * edges is under the skin's radius. (The stages that do not state it keep their columns of 0.25 / 0.5 / 1.5 m
 * by LOD and their models to the byte: on 4.5 m the first dips 1.7 mm, under the 4 mm the patch stands off.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { padsOf } from '@/core/defs/sites';
import { quat, v3 } from '@/core/math';
import { generatePart } from '@/render/vehicle/parts';
import { parseList } from '@/render/vehicle/parts/common';
import { assembleVessel, vesselPartSnapshots } from '@/sim/vessel/public';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

describe('the markings of a stage stand over its skin', () => {
  it('every stage that states markingsSag: the lowest point of every edge of its markings, at every LOD, is over the skin', () => {
    const stated = Object.values(defs.parts).filter((p) => p.visual?.generator === 'stage.tank' && typeof p.visual.params?.['markingsSag'] === 'number');
    // (The Azimuth's two stages and the Solstice's first.)
    expect(stated.map((p) => p.id).sort()).toEqual(['azimuth-s1', 'azimuth-s2', 'solstice-s1']);
    for (const part of stated) {
      const R = part.bounds.radius;
      const sag = part.visual!.params!['markingsSag'] as number;
      const model = generatePart(defs, part).models['markings'];
      expect(model, `${part.id}: a markings model`).toBeDefined();
      model!.lods.forEach((lod, k) => {
        const p = lod.positions;
        const idx = lod.indices;
        let lowest = Infinity;
        for (let t = 0; t < idx.length; t += 3) {
          for (let e = 0; e < 3; e++) {
            const a = idx[t + e]! * 3;
            const b = idx[t + ((e + 1) % 3)]! * 3;
            // The edge's lowest point on the way round: its midpoint's distance from the axis.
            const mx = (p[a]! + p[b]!) / 2;
            const mz = (p[a + 2]! + p[b + 2]!) / 2;
            lowest = Math.min(lowest, Math.hypot(mx, mz));
          }
        }
        // Over the skin by the stand-off less the stated dip (a float32 position: 0.2 mm of slack).
        expect(lowest - R, `${part.id} LOD ${k}: the lowest point of a marking's edge over the skin, m`).toBeGreaterThanOrEqual(0.004 - sag - 2e-4);
      });
    }
  });
});

/**
 * Where the menu's turntable opens on a craft (the lead's item of 2026-12-08: a family's wordmark reads from the
 * menu's first view of its craft). The shell's own data: the turntable's opening yaw (src/app/menu.ts,
 * `turntable.yaw`: the eye's bearing from the craft, east = 0, north = 90 degrees; it drifts from there by day), the
 * display craft standing on a pad of the home site with its attitude as src/sim/view/presentation.ts gives it (nose
 * up, +Z against the pad's launch azimuth, +X = Y x Z), and a stage's azimuth phi pointing along
 * (sin phi, 0, cos phi) of its part frame (src/render/vehicle/geom/builder.ts `polar`).
 */
function turntableAzimuth(defs: DefLibrary, vehicleId: string, partInstance: string): number {
  const menu = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', 'src', 'app', 'menu.ts'), 'utf8');
  const yaw = Number(/const turntable = \{ yaw: ([0-9.]+)/.exec(menu)?.[1]);
  expect(yaw, 'src/app/menu.ts states the turntable\'s opening yaw').toBeGreaterThan(0);
  const azimuths = new Set(Object.values(defs.sites).flatMap((s) => padsOf(s).map((p) => p.azimuthDeg)));
  // Every pad of every site launches along the same azimuth: one opening for every pad the craft may stand on.
  expect(azimuths.size).toBe(1);
  const az = ([...azimuths][0]! * Math.PI) / 180;
  const E = v3.new(1, 0, 0);
  const N = v3.new(0, 1, 0);
  const U = v3.new(0, 0, 1);
  const Z = v3.neg(v3.add(v3.scale(E, Math.sin(az)), v3.scale(N, Math.cos(az))));
  const X = v3.cross(U, Z);
  const eye = v3.add(v3.scale(E, Math.cos(yaw)), v3.scale(N, Math.sin(yaw)));
  const part = vesselPartSnapshots(assembleVessel(defs, vehicleId)).find((p) => p.instanceId === partInstance)!;
  let best = 0;
  let bestDot = -Infinity;
  for (let k = 0; k < 36000; k++) {
    const phi = (k / 100) * (Math.PI / 180);
    const d = quat.rotate(part.localRot, v3.new(Math.sin(phi), 0, Math.cos(phi)));
    const world = v3.add(v3.add(v3.scale(X, d.x), v3.scale(U, d.y)), v3.scale(Z, d.z));
    const dot = v3.dot(world, eye);
    if (dot > bestDot) {
      bestDot = dot;
      best = k / 100;
    }
  }
  return best;
}

describe('a family\'s wordmark reads from the menu\'s first view of its craft', () => {
  it('the Solstice\'s and the Azimuth\'s first stages carry their wordmark where the turntable opens and half a turn from it, under a thin veil of frost', () => {
    for (const [vehicle, partId, mark] of [
      ['azimuth-pathfinder', 'azimuth-s1', 'wordmark-azimuth'],
      ['solstice-kestrel', 'solstice-s1', 'wordmark-solstice'],
    ] as const) {
      const inst = vesselPartSnapshots(assembleVessel(defs, vehicle)).find((p) => p.def === partId)!.instanceId;
      const phi = turntableAzimuth(defs, vehicle, inst);
      const params = defs.parts[partId]!.visual!.params;
      const at = parseList(String(params['decals'])).filter((e) => e.name === mark).map((e) => e.n[0]!);
      const off = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
      expect(at.length, `${partId}: two wordmarks`).toBe(2);
      expect(Math.min(...at.map((a) => off(a, phi))), `${partId}: a wordmark at the opening's ${phi.toFixed(2)} degrees`).toBeLessThan(1);
      expect(Math.min(...at.map((a) => off(a, phi + 180))), `${partId}: and one half a turn from it`).toBeLessThan(1);
      expect(params['markingsFrost'], `${partId}: the ink's veil of frost`).toBeLessThanOrEqual(0.15);
    }
  });
});
