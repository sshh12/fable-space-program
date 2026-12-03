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
import { describe, expect, it } from 'vitest';
import type { AdvanceReport, MergedFragment } from '@/sim/island';
import { isRetired } from '@/universe/lineage';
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
    // (AN ID IS WELDED ONCE: the island never issues the id of a welded piece again, so every weld names another row.)
    expect(new Set(welds.map((w) => w.vesselId)).size).toBe(welds.length);
    const destroyed = new Set(rg.fates.map((x) => x.vesselId));
    let live = 0;
    for (const id of followed) {
      const row = rg.u.vessels.get(id)!;
      expect(row.status, id).toBe('tombstone');
      expect(isRetired(row), `${id} is the row of a piece a weld ended`).toBe(true);
      // (The vessel its parts went into: the one weld of that id.)
      expect(row.mergedInto, id).toBe(welds.find((w) => w.vesselId === id)!.intoVesselId);
      expect(row.crafts, id).toEqual([]);
      // ITS LINEAGE ENDS AT A VESSEL OF THE ISLAND, OR AT ONE THAT WAS DESTROYED SINCE (a piece welded into a stage
      // that hit the ground a second later: whatever pointed at the piece now points at nothing, which is true).
      const end = rg.u.vessel(id);
      if (end !== null) {
        expect(members, `${id} leads to ${end.id}`).toContain(end.id);
        live++;
        continue;
      }
      let last = row;
      for (let next = rg.u.vessels.get(last.mergedInto!); next; next = next.mergedInto !== null ? rg.u.vessels.get(next.mergedInto) : undefined) last = next;
      expect(last.status, `the chain of ${id} ends at a tombstone`).toBe('tombstone');
      expect(rg.u.vessels.has(last.mergedInto!), `the vessel ${last.mergedInto} that ${id} ends at has no row`).toBe(false);
      expect(destroyed.has(last.mergedInto!), `${id} ends at ${last.mergedInto}, which the island reported destroyed`).toBe(true);
    }
    expect(live, 'welded pieces whose lineage ends at a vessel of the island').toBeGreaterThan(0);
    rg.host.dispose();
  }, 120_000);

  // REQUEST contact-docking-2, SECTION 3, AS THE ISLAND FLIES IT SINCE ITS 3a66d9f1 (the island retires the id of a
  // welded piece and issues the next generation for a piece that breaks off later under the same root part). Until
  // then the island issued `alpha~vela-2v` twice, for two craft, and the directory reopened the first one's
  // tombstone: the lineage of the first was gone. NOW THE TWO ARE TWO ROWS, each with its own lineage, and the
  // directory itself never lets a row a weld ended be borne again (`lineage.isRetired`), whoever says the id.
  rule('lineage.retired', 'A WELD, THEN A BREAK UNDER THE SAME ROOT: the second piece bears the next generation of the id and has a row of its own; the first row stays the tombstone of the first piece, with its lineage; and a vessel born under an id a weld retired is refused by the directory, the tombstone untouched', async () => {
    const rg = await hostRig(rulesWith({ docking: { islandVesselBudget: 6 } }), { recordOps: true, padDuties: false });
    rg.parked('alpha', 'ann', 0, undefined, FERRY);
    rg.parked('beta', null, 60, undefined, FERRY, -150);
    const { islandId } = rg.seat('ann', 'alpha');
    const welds: MergedFragment[] = [];
    rg.host.listener = {
      ...rg.host.listener,
      advanced: (id: string, report: AdvanceReport) => {
        if (id === islandId && report.merged) welds.push(...report.merged);
      },
    };
    await rg.fly(8);
    // The flight of the request: one root part bore two pieces, the second after the first was welded away.
    const generations = welds.map((w) => w.vesselId).filter((id) => /~\d+$/.test(id));
    expect(generations.length, `the welds: ${welds.map((w) => `${w.vesselId} > ${w.intoVesselId}`).join(', ')}`).toBeGreaterThan(0);
    const second = generations[0]!;
    const first = second.replace(/~\d+$/, '');
    const firstWeld = welds.find((w) => w.vesselId === first)!;
    const secondWeld = welds.find((w) => w.vesselId === second)!;
    expect(firstWeld, `${first} was welded before ${second} came to be`).toBeDefined();
    expect(welds.indexOf(firstWeld)).toBeLessThan(welds.indexOf(secondWeld));
    // TWO ROWS, TWO LINEAGES: neither took the other's place.
    const a = rg.u.vessels.get(first)!;
    const b = rg.u.vessels.get(second)!;
    expect(a).toMatchObject({ status: 'tombstone', mergedInto: firstWeld.intoVesselId });
    expect(b).toMatchObject({ status: 'tombstone', mergedInto: secondWeld.intoVesselId });
    expect(isRetired(a) && isRetired(b)).toBe(true);
    expect(a.lineageTick!).toBeLessThan(b.lineageTick!);
    // THE DIRECTORY'S OWN LINE: a vessel born under the retired id (an island that knows nothing of the weld) is refused, and said.
    const record = rg.u.islands.get(islandId)!;
    const logs = (): number => rg.u.effects.filter((e) => e.kind === 'log' && e.what === 'born').length;
    const before = logs();
    const lineage = { mergedInto: a.mergedInto, lineageTick: a.lineageTick };
    const born = rg.u.holder.born(islandId, { id: first, kind: 'debris', crafts: [], bodyId: record.bodyId, landed: false, r: { x: 7e6, y: 0, z: 0 }, v: { x: 0, y: 7500, z: 0 }, radius: 1, massKg: 10 }, record.epoch);
    expect(born, 'a row a weld ended is never reopened by another craft').toBeNull();
    expect(logs() - before).toBe(1);
    expect({ status: a.status, mergedInto: a.mergedInto, lineageTick: a.lineageTick }).toEqual({ status: 'tombstone', ...lineage });
    expect(record.vessels.has(first)).toBe(false);
    rg.host.dispose();
  }, 120_000);

  // REQUEST universe-directory-32, SECTION 3: THE RETIRED IDS TRAVEL WITH A VESSEL THAT CHANGES ISLANDS (the island's
  // half is `Island.retire`, contact-docking's 34b19d7b). The pieces of the wreck part: each leaves the island of
  // the meeting for an island of its own, or for a stay outside every island. What the island of the meeting had
  // retired goes with each: an island that takes one in retires those ids too (the `add` row holds them, so a
  // restored host repeats it), and one that waits outside has them written beside it.
  it('the pieces of the wreck part: every island that takes one in has retired what the island of the meeting had, a piece outside the islands has those ids written beside it, and a host restored from the store holds the same', async () => {
    const rg = await hostRig(rulesWith({ docking: { islandVesselBudget: 6 } }), { recordOps: true, padDuties: false });
    rg.parked('alpha', 'ann', 0, undefined, FERRY);
    rg.parked('beta', null, 60, undefined, FERRY, -150);
    const { islandId } = rg.seat('ann', 'alpha');
    await rg.fly(8);
    const retired = [...rg.host.islands.get(islandId)!.island.retiredIds()];
    expect(retired.length).toBeGreaterThan(3);
    const wreck = (id: string): boolean => id.startsWith('alpha~') || id.startsWith('beta~');
    /** The islands other than the meeting's that hold a piece of the wreck, and the pieces the directory holds outside every island. */
    const elsewhere = (): { islands: string[]; outside: string[] } => {
      const islands = [...rg.host.islands.values()].filter((h) => h.id !== islandId && h.island.members.some((m) => wreck(m.vessel.id))).map((h) => h.id);
      const outside = [...rg.u.vessels.values()].filter((r) => wreck(r.id) && r.status !== 'tombstone' && r.islandId === null).map((r) => r.id);
      return { islands, outside };
    };
    for (let k = 0; k < 240 && elsewhere().islands.length + elsewhere().outside.length === 0; k++) await rg.fly(1);
    const moved = elsewhere();
    expect(moved.islands.length + moved.outside.length, 'a piece of the wreck left the island of the meeting').toBeGreaterThan(0);
    for (const id of moved.islands) expect(rg.host.islands.get(id)!.island.retiredIds(), `island ${id} took a piece in`).toEqual(expect.arrayContaining(retired));
    rg.u.flush();
    const beside = rg.storage.read()!.rows.get('host')!;
    for (const id of moved.outside) expect(beside.get(`retired/${id}`), `${id} waits outside the islands`).toEqual(expect.arrayContaining(retired));
    // A RESTORED HOST HOLDS THE SAME: every island's retired ids and hash.
    const before = [...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}=${h.island.hash()}:${h.island.retiredIds().join(',')}`).sort();
    await rg.restore();
    expect([...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}=${h.island.hash()}:${h.island.retiredIds().join(',')}`).sort()).toEqual(before);
    rg.host.dispose();
  }, 300_000);
});
