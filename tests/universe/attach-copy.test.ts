/**
 * THE ISLAND FUZZER'S SEEDS 1268 AND 1842, REDUCED (builder F5; found by the gate's second thousand: seed 1268,
 * operation 15, and seed 1842, operation 24, both an `attach`: "s3 is in island i2 for the directory and not in
 * the island"). Of their operations three matter: a pilot flies on the live clock; a ship of ANOTHER owner is
 * parked inside the join distance of it (the pilot's island admits its copy: an island of the clock that paces a
 * parked ship takes the vessel itself out of the far set); and that owner comes and takes the seat of her ship
 * (U8b: the live clock; the directory opens an island for the seat, and the two islands of the live clock merge).
 */
import { describe, expect, it } from 'vitest';
import { hostRig } from './hostRig';

describe('an owner takes the seat of her parked ship while an island of the same clock holds its copy (the island fuzzer\'s seeds 1268 and 1842)', () => {
  it('the ship is a member of the island the directory says holds it, at every pass from the seat on', async () => {
    const rg = await hostRig(undefined, { padDuties: false });
    rg.parked('a', 'ann', 0);
    const first = rg.seat('ann', 'a').islandId;
    rg.run(1);
    rg.parked('d', 'dan', -683);
    // The pilot's island admits the copy at its next look.
    for (let k = 0; k < 150 && !rg.u.islands.get(first)!.copies.has('d'); k++) rg.run(0.1);
    expect([...rg.u.islands.get(first)!.copies.keys()]).toEqual(['d']);
    expect(rg.host.islands.get(first)!.island.member('d')).toBeTruthy();
    // Dan takes the seat of his ship.
    rg.u.connect('dan', 'DAN');
    const seat = rg.u.attach('dan', 'd');
    expect(seat).toMatchObject({ ok: true, clockId: 'live' });
    rg.host.settle();
    const held = (): string[] => {
      const faults: string[] = [];
      for (const rec of rg.u.islands.values()) {
        const island = rg.host.islands.get(rec.id)?.island;
        const members = new Set(island?.members.map((m) => m.vessel.id) ?? []);
        for (const id of rec.vessels) if (!members.has(id)) faults.push(`${id} is in island ${rec.id} for the directory and not in the island`);
        for (const id of rec.copies.keys()) if (!members.has(id)) faults.push(`island ${rec.id} holds a copy of ${id} for the directory and not in the island`);
        for (const id of members) if (!rec.vessels.has(id) && !rec.copies.has(id)) faults.push(`the island ${rec.id} holds ${id}, which the directory does not count in it`);
      }
      return faults;
    };
    for (let k = 0; k < 100; k++) {
      rg.run(0.1);
      expect(held(), `pass ${k}`).toEqual([]);
    }
    expect(rg.u.vessel('d')).toMatchObject({ status: 'attended' });
    rg.host.dispose();
  }, 120_000);
});
