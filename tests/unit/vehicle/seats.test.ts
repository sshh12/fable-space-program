/**
 * Parts stood on the side of a station's barrel (request fleet-data-9, item 2): a part stood by position on a
 * barrel's side has its base on the skin or outside it. The one that does not is pinned by name: the Atoll's aft
 * H port stands with its flat base 2.0 m from the axis of its 2.2 m barrel (the hull cuts its housing) - and it
 * cannot stand on the skin under the Atoll's fairing: with its base on the hull (on a saddle) its 2.9 m rim reaches
 * 3.47 m from the axis where the 6.6 m fairing's inner wall is at 3.24 m (parts.test.ts, 'nothing under a fairing
 * or boost cover reaches through it'). Which way out is the lead's (docs/handoff/fleet-pads.md, builder 2, item 5).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { presentableVehicles } from '@/core/access/presentable';
import type { DefLibrary } from '@/core/contracts/defs';
import type { PartSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { quat, v3 } from '@/core/math';
import { assembleVessel, vesselPartSnapshots } from '@/sim/vessel/public';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

describe('parts on the side of a barrel', () => {
  it('every part stood by position on the side of a station module has its base on the skin or outside it (one known fault, pinned)', () => {
    const rows: string[] = [];
    const inside: string[] = [];
    for (const vehicle of presentableVehicles(defs)) {
      const parts = vesselPartSnapshots(assembleVessel(defs, vehicle.id));
      const byId = new Map<string, PartSnapshot>(parts.map((p) => [p.instanceId, p]));
      for (const pl of vehicle.parts) {
        if (!pl.parent || pl.parentNode || !pl.position) continue;
        const parent = byId.get(pl.parent)!;
        if (defs.parts[parent.def]?.visual?.generator !== 'module.hab') continue;
        const child = byId.get(pl.id)!;
        // (On the side: the part's up is square to the barrel's axis.)
        const up = quat.rotateInv(parent.localRot, quat.rotate(child.localRot, v3.unitY()));
        if (Math.abs(up.y) > 1e-6) continue;
        const local = quat.rotateInv(parent.localRot, v3.sub(child.localPos, parent.localPos));
        const r = Math.hypot(local.x, local.z);
        const R = defs.parts[parent.def]!.bounds.radius;
        rows.push(`${vehicle.id}: ${pl.id} (${child.def}) at ${r.toFixed(3)} m from the axis of ${parent.def} (${R} m)`);
        if (r < R - 1e-4) inside.push(`${vehicle.id}: ${pl.id} ${r.toFixed(3)} m inside ${R}`);
      }
    }
    console.log(rows.join('\n'));
    expect(rows.length).toBeGreaterThanOrEqual(9);
    // KNOWN FAULT OF A DEFINITION (request fleet-data-9, item 2; the way out is the lead's): drop it when it is put right.
    expect(inside).toEqual(['solstice-atoll: sc-aft-port 2.000 m inside 2.2']);
  });
});
