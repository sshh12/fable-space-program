/**
 * THE ENDED IDS ARE BOUNDED BY THE MEMBERS ALIVE, NOT BY THE ISLAND'S LIFE (way 2 of docs/handoff/contact-docking.md 17.3c,
 * the lead's decision of 2026-12-08; built by builder 16 with island codec version 6 and vessel codec version 5). Builder
 * 12's case measured the growth of the island's own retired set: 19.7 bytes of the island's blob - and of its hash's input -
 * a weld, for the island's life. RESTATED TO THE BOUND: a wreck of two pieces of one lineage under a vessel budget of one
 * (the cover is welded into the tower at every control tick), the cover's part broken off again after each weld under the
 * next id the island issues (`<cover>~<n>`), N times; then the two pieces leave. THE ISLAND'S BYTES FOLLOW THE MEMBERS ALIVE:
 * after every weld the island's blob is the same size whatever N (one record a root, its generation counted: the tower and
 * the cover each keep `{ lineage, root, through: n }`), the id issued is still never one that ended, and when the pieces
 * have left the island's bytes are what an island that never held them has at that tick (to the byte).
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

describe('the ended ids of an island, bounded', () => {
  it("a piece welded and broken off again N times: the island's blob is the same size after every weld; the ids issued never one that ended; the pieces gone, the island's bytes are those of an island that never held them", () => {
    const rules: UniverseRules = wreckRules({}, { islandVesselBudget: 1 });
    const deps: IslandDeps = { ...s.deps, rules };
    const island = createIsland(deps, { id: 'i-1', tick: TICK0 - 5, bodyId: 'earth' });
    island.recordOps = true;
    const before = island.encode({ names: false });
    const tower = debrisOf(pieces.find((p) => p.mp.mass > 3000 && p.mp.mass <= 5000)!, 'alpha', v3.zero());
    const cover = debrisOf(pieces[0]!, 'alpha', { x: 30, y: 0, z: 0 });
    cover.r.x -= vesselClearance(tower, cover) - 1;
    island.add(tower);
    island.add(cover);
    const coverId = cover.id;
    const coverRoot = cover.crafts[0]!.root;
    const toControlTick = (i: Island): AdvanceReport[] => {
      const reports: AdvanceReport[] = [];
      do reports.push(i.step());
      while (i.tick % 4 !== 0);
      return reports;
    };
    const rows: string[] = [];
    const sizes: number[] = [];
    let id = coverId;
    for (let n = 1; n <= 32; n++) {
      // THE WELD: the cover (under its n-th id) into the tower (two members over a budget of one).
      const welds = toControlTick(island).flatMap((r) => r.merged ?? []);
      expect(welds.map((w) => w.vesselId), `weld ${n}`).toEqual([id]);
      // One record of the root, its generation n: the ids `<cover>`, `~2` .. `~n` all ended, kept by the tower.
      expect(island.member(tower.id)!.vessel.endedIds, `after weld ${n}`).toEqual([{ lineage: 'alpha', root: coverRoot, through: n }]);
      expect(island.retiredIds()).toHaveLength(n);
      const blob = island.encode({ names: false }).length;
      sizes.push(blob);
      if ([1, 2, 4, 8, 16, 32].includes(n)) rows.push(`N ${n}: the island's blob ${blob} B (${blob - sizes[0]!} B since the first weld)`);
      // THE BREAK: the cover's part leaves the tower again, under the next id the island issues.
      id = `${coverId}~${n + 1}`;
      const welded = island.member(tower.id)!;
      const op: IslandOp = { op: 'split', slot: welded.slot, cutJoints: [welded.vessel.parts.findIndex((p) => p.instanceId === coverRoot)], newVesselIds: [id] };
      island.applyOp(op);
      expect(island.member(id), `the break ${n}`).not.toBeNull();
      // The new piece keeps them too: it holds a craft of the lineage.
      expect(island.member(id)!.vessel.endedIds).toEqual([{ lineage: 'alpha', root: coverRoot, through: n }]);
    }
    console.log(`THE ENDED IDS, BOUNDED (one weld and one break a control tick, a cover's id ${coverId.length} characters):\n  ${rows.join('\n  ')}\n  every weld: ${sizes.join(' ')}`);
    // THE BOUND: the blob does not grow with N. What differs from weld to weld is the state's own (a float the codec writes
    // by a tag of its own - an infinity, a zero - is shorter than one written whole), never a byte a weld: the generation is
    // one byte up to 127. (Before, 19.7 B a weld: 610 B from the first to the 32nd.)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(16);
    expect(sizes[31]! - sizes[0]!).toBeLessThan(19);
    // THE PIECES LEAVE: the island's bytes are what they were before the pile came, but for its tick - those of an island that
    // never held them, made at the tick it stands at - to the byte.
    island.remove(tower.id, 'left');
    island.remove(id, 'left');
    expect(island.retiredIds()).toEqual([]);
    const never = createIsland(deps, { id: 'i-1', tick: island.tick, bodyId: 'earth' });
    expect(island.encode({ names: false })).toEqual(never.encode({ names: false }));
    expect(island.encode({ names: false }).length).toBe(before.length);
  });
});
