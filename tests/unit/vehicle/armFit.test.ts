/**
 * The tower's arms on the vessel standing on the pad (src/render/vehicle/site/armFit.ts): every arm of every
 * pad meets the skin of every vehicle of the pad's class that it is meant for, or stays back; never one inside a
 * hull. Ka Lae LC-1 with the lunar stack keeps every arm it had (its reference images), and the vehicles that
 * now fly from it too (the Albatross, the Egret, the Pelican Heavy) take only the arms that meet them.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, LaunchSiteDef, PadDef } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { padsOf } from '@/core/defs/sites';
import { ARM_GAP, ARM_OVERLAP, armFit } from '@/render/vehicle/site/armFit';
import { buildVehicle } from '@/sim/vessel/assemble';

let defs: DefLibrary;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

/** A vehicle as it stands on a pad: its parts in the vessel frame and the height of its origin over the pad plane. */
function standing(vehicleId: string, pad: PadDef): { parts: { def: string; localPos: { x: number; y: number; z: number }; localRot: { x: number; y: number; z: number; w: number } }[]; height: number } {
  const v = buildVehicle(defs, vehicleId);
  let lo = Infinity;
  for (const p of v.parts) lo = Math.min(lo, p.pos.y + p.def.bounds.yMin);
  // (The sim stands the stack's lowest point - the hold-down clamps' feet - on the mount's deck.)
  return { parts: v.parts.map((p) => ({ def: p.def.id, localPos: p.pos, localRot: p.rot })), height: pad.mountHeight - lo };
}

/** The arms and crew arm of a pad's tower (its structure parameters). */
function towerOf(pad: PadDef): { arms: { y: number; reach: number }[]; crew: number } | null {
  const t = pad.structures.find((s) => s.model === 'pad.umbilicalTower');
  if (!t) return null;
  const p = t.params ?? {};
  const arms = String(p['arms'] ?? '')
    .split(';')
    .filter((e) => e.includes('@'))
    .map((e) => e.split('@')[1]!.split(',').map(Number))
    .map(([y, reach]) => ({ y: y!, reach: reach! }));
  return { arms, crew: typeof p['crewArmHeight'] === 'number' ? p['crewArmHeight'] : 119 };
}

/** The vehicles that fly from a pad of each class (their `padInterface.class`; the lunar stack states none: heavy). */
const CLASS_VEHICLES: Record<string, string[]> = {
  heavy: ['meridian-lunar', 'meridian-egret', 'meridian-albatross', 'meridian-pelican-heavy'],
  medium: ['solstice-kestrel', 'solstice-atoll', 'solstice-pelican'],
  light: ['azimuth-pathfinder'],
};
const vehiclesOfClass = (cls: string): string[] => CLASS_VEHICLES[cls] ?? [];

describe('the arms of a pad meet the vessel on it', () => {
  it('Ka Lae LC-1 with the lunar stack: every arm and the crew arm swing in, as in its reference images', () => {
    const site = defs.sites['ka-lae'] as LaunchSiteDef;
    const pad = padsOf(site)[0]!;
    const tower = towerOf(pad)!;
    const s = standing('meridian-lunar', pad);
    const fit = armFit(defs, s, s.height);
    for (const a of tower.arms) expect(fit.arm(a.y, a.reach), `arm at ${a.y} m`).toBe(true);
    expect(fit.crew(tower.crew)).toBe(true);
  });

  it('no arm of any pad stands inside a vehicle of its class; every vehicle of the class gets an arm', () => {
    const lines: string[] = [];
    for (const site of Object.values(defs.sites)) {
      for (const pad of padsOf(site)) {
        const tower = towerOf(pad);
        if (!tower) continue;
        for (const id of vehiclesOfClass(pad.class ?? 'heavy')) {
          const s = standing(id, pad);
          const fit = armFit(defs, s, s.height);
          const met = tower.arms.filter((a) => fit.arm(a.y, a.reach));
          lines.push(`${site.id}/${pad.id} ${id}: ${met.length} of ${tower.arms.length} arms${fit.crew(tower.crew) ? ', crew arm' : ''}`);
          expect(met.length, `${site.id}/${pad.id} ${id}: no arm meets it`).toBeGreaterThan(0);
        }
      }
    }
    console.log(lines.join('\n'));
  });

  it('an arm stays back from a hull wider than its reach and from the air beside a narrow one', () => {
    const pad = padsOf(defs.sites['ka-lae'] as LaunchSiteDef)[0]!;
    const s = standing('meridian-albatross', pad);
    const fit = armFit(defs, s, s.height);
    // LC-1's M-3 arm (3.56 m) at 100.4 m meets the Albatross's 9 m cruiser: it would stand 1 m inside it.
    expect(fit.arm(100.4, 3.56)).toBe(false);
    // Its crew arm at 120.2 m finds no hatch there (the habitat's is at the top of the stack).
    expect(fit.crew(120.2)).toBe(false);
    // An arm reaching 4.78 m meets the 9 m body (radius 4.5 and its fittings) at the same height.
    expect(fit.arm(100.4, 4.78)).toBe(true);
    expect(ARM_GAP).toBeGreaterThan(ARM_OVERLAP);
  });
});
