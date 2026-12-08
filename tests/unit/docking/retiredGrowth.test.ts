/**
 * WHAT `retired` COSTS AS IT GROWS (review 1's note; the lead's decision of 2026-12-08 on builder 12's design,
 * docs/handoff/contact-docking.md 17.3c: DECIDED, NOT BUILT - the ended ids kept by the vessel that can derive them again,
 * with the next codec version that comes for another reason). Until then an island retires one vessel id a weld for its
 * whole life, in its bytes and its hash. THE CASE MEASURES IT: a wreck of two pieces under a vessel budget of one (the cover
 * is welded into the tower at every control tick), the cover's part broken off again after each weld under the next id the
 * island issues (`<cover>~<n>`), N times: the number of retired ids, the bytes their strings are, and the island's blob, as
 * a function of N. Printed; what is asserted is that it grows by one id a weld and never shrinks (that is the finding).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { UniverseRules } from '@/core/contracts/net';
import { v3 } from '@/core/math/vec3';
import { createIsland, type AdvanceReport, type Island, type IslandDeps, type IslandOp } from '@/sim/island';
import { vesselClearance, type Vessel } from '@/sim/vessel';
import { loadLibrary, setup, TICK0, type Setup } from '../sim-island/helpers';
import { debrisOf, shedPieces, wreckRules } from './wreckScenes';

let s: Setup;
let pieces: Vessel[];
beforeAll(async () => {
  s = setup(await loadLibrary());
  pieces = shedPieces(s);
});

const utf8 = (x: string): number => new TextEncoder().encode(x).length;

describe('the retired ids of an island, measured', () => {
  it('a piece welded and broken off again N times: one retired id a weld, never fewer, its bytes in the island\'s blob (and so in its hash) for the island\'s life', () => {
    const rules: UniverseRules = wreckRules({}, { islandVesselBudget: 1 });
    const deps: IslandDeps = { ...s.deps, rules };
    const island: Island = createIsland(deps, { id: 'i-1', tick: TICK0 - 5, bodyId: 'earth' });
    const tower = debrisOf(pieces.find((p) => p.mp.mass > 3000 && p.mp.mass <= 5000)!, 'alpha', v3.zero());
    const cover = debrisOf(pieces[0]!, 'alpha', { x: 30, y: 0, z: 0 });
    cover.r.x -= vesselClearance(tower, cover) - 1;
    island.add(tower);
    island.add(cover);
    island.recordOps = true;
    const coverId = cover.id;
    const coverRoot = cover.crafts[0]!.root;
    const toControlTick = (): AdvanceReport[] => {
      const reports: AdvanceReport[] = [];
      do reports.push(island.step());
      while (island.tick % 4 !== 0);
      return reports;
    };
    // (Measured at each weld, when the island is the same shape every time - the tower alone - but for what it has retired.)
    let blob1 = 0;
    let strings1 = 0;
    let atLast = { blob: 0, strings: 0 };
    const rows: string[] = [];
    let id = coverId;
    let previous = 0;
    for (let n = 1; n <= 32; n++) {
      // THE WELD: the cover (under its n-th id) into the tower.
      const welds = toControlTick().flatMap((r) => r.merged ?? []);
      expect(welds.map((w) => w.vesselId), `weld ${n}`).toEqual([id]);
      const retired = island.retiredIds();
      expect(retired.length, `after weld ${n}`).toBe(n);
      expect(retired.length).toBeGreaterThan(previous);
      previous = retired.length;
      const strings = retired.reduce((t, x) => t + utf8(x), 0);
      const blob = island.encode({ names: false }).length;
      if (n === 1) {
        blob1 = blob;
        strings1 = strings;
      }
      atLast = { blob, strings };
      if ([1, 2, 4, 8, 16, 32].includes(n)) rows.push(`N ${n}: ${retired.length} ids, their strings ${strings} B, the island's blob ${blob} B (+${blob - blob1} B since the first weld)`);
      // THE BREAK: the cover's part leaves the tower again, under the next id the island issues.
      id = `${coverId}~${n + 1}`;
      const welded = island.member(tower.id)!;
      const op: IslandOp = { op: 'split', slot: welded.slot, cutJoints: [welded.vessel.parts.findIndex((p) => p.instanceId === coverRoot)], newVesselIds: [id] };
      island.applyOp(op);
      expect(island.member(id), `the break ${n}`).not.toBeNull();
    }
    console.log(`THE RETIRED IDS AS THEY GROW (one weld and one break a control tick, a cover's id ${utf8(coverId)} B long):\n  ${rows.join('\n  ')}`);
    // One id a weld for as long as the island lives: from the first weld to the 32nd the blob of the same shape grew by at
    // least the 31 strings more it retired (each with its length).
    expect(island.retiredIds().length).toBe(32);
    expect(atLast.blob - blob1).toBeGreaterThanOrEqual(atLast.strings - strings1);
    console.log(`  per weld: ${((atLast.blob - blob1) / 31).toFixed(1)} B of the island's blob (and of its hash's input), for the island's life`);
  });
});
