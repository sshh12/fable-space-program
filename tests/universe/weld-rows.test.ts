/**
 * THE DIRECTORY'S ROWS FOLLOW A WELD OF DEBRIS (request universe-directory-26, the rows; `UniverseHost.welded`,
 * `lineage.weld`, switch `host.welds`).
 *
 * The island welds a piece of debris into another of its vessels when it holds more vessels than its budget (or
 * a step has more pairs in contact than the rules allow) and says so in `AdvanceReport.merged`. Nothing told the
 * directory: the row of the welded piece stood among the island's vessels, a row that is no member, for good.
 *
 * THE SCENE: a ferry is hit at 150 m/s and both craft break into more pieces than the island's vessel budget,
 * stated at 6 for this flight (it is a field of the rules; the default is 64). The island welds pieces at the
 * control ticks that follow until it is at its budget.
 *
 *   the rows are the members   at the end every vessel the directory counts in the island is a member of it, and
 *                              every member has its row.
 *   the lineage                the row of every piece that was welded and had a row is a tombstone; its
 *                              lineage (a piece welded into a piece that was welded on) ends at a vessel of the
 *                              island, the one the island's last weld of that chain names.
 */
import { describe, expect } from 'vitest';
import type { AdvanceReport, MergedFragment } from '@/sim/island';
import { rulesWith } from './fixtures';
import { FERRY, hostRig } from './hostRig';
import { rule } from './mutation';

describe('the directory\'s rows follow a weld of debris (request universe-directory-26)', () => {
  rule('host.welds', 'a wreck above the island\'s vessel budget: the island welds pieces of debris, and the row of every welded piece is a tombstone whose lineage ends at a vessel of the island; the rows the directory counts in the island are its members', async () => {
    const rg = await hostRig(rulesWith({ docking: { islandVesselBudget: 6 } }), { recordOps: true, padDuties: false });
    rg.parked('alpha', 'ann', 0, undefined, FERRY);
    rg.parked('beta', null, 60, undefined, FERRY, -150);
    const { islandId } = rg.seat('ann', 'alpha');
    const welds: MergedFragment[] = [];
    /** The welded pieces that had a row when the island said so. */
    const hadRow = new Set<string>();
    rg.host.listener = {
      ...rg.host.listener,
      advanced: (id: string, report: AdvanceReport) => {
        if (id === islandId && report.merged) welds.push(...report.merged);
      },
    };
    // (Asked before the host follows the report: `ops` is told before the births and the welds are entered.)
    rg.host.taps.push({
      ops: (id) => {
        if (id !== islandId) return;
        for (const rec of rg.u.vessels.values()) if (rec.status !== 'tombstone' && rec.islandId === islandId) hadRow.add(rec.id);
      },
    });
    await rg.fly(8);
    // The scene did what it is for: the island was above its budget and welded, by that rule.
    expect(welds.length).toBeGreaterThan(3);
    expect(new Set(welds.map((w) => w.rule))).toEqual(new Set(['budget']));
    const h = rg.host.islands.get(islandId)!;
    const members = h.island.members.map((m) => m.vessel.id).sort();
    expect(members.length).toBeLessThanOrEqual(6);
    // THE ROWS ARE THE MEMBERS.
    expect([...rg.u.islands.get(islandId)!.vessels].sort()).toEqual(members);
    for (const id of members) expect(rg.u.vessels.get(id)?.status === 'attended' || rg.u.vessels.get(id)?.status === 'unattended', id).toBe(true);
    // THE LINEAGE of every welded piece that had a row: a tombstone that names the vessel its parts went into, and so on to a vessel of the island.
    const followed = [...new Set(welds.map((w) => w.vesselId))].filter((id) => hadRow.has(id));
    expect(followed.length).toBeGreaterThan(0);
    for (const id of followed) {
      const row = rg.u.vessels.get(id)!;
      expect(row.status, id).toBe('tombstone');
      // (The vessel its parts went into when its row was a vessel's: the first weld of that id.)
      expect(row.mergedInto, id).toBe(welds.find((w) => w.vesselId === id)!.intoVesselId);
      expect(row.crafts, id).toEqual([]);
      const end = rg.u.vessel(id);
      expect(end !== null && members.includes(end.id), `${id} leads to ${end?.id}`).toBe(true);
    }
    rg.host.dispose();
  }, 120_000);
});
