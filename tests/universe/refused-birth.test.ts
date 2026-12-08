/**
 * A PASS NEVER THROWS AT A BIRTH THE DIRECTORY REFUSES (review 3 of contact-docking, finding 1's second half; builder
 * F20). An island can offer a piece under an id the directory issued before - two craft of one vehicle, a weld across
 * their wrecks and a break of it, the lineage's own piece of that name destroyed: the island's fault, its cure contact's.
 * Until F20 `Universe.born` threw "vessel id ... was issued before" out of `addVessel`, through the host's `absorb`, the
 * step, the executor and the pass: every island after it in the pass was not run (the reviewer's `p-dir` and `p-ids4`,
 * out/scratch/contact-docking-review-3/). Here, at the universe's level:
 *
 *   the directory  `Universe.born` under the id of a vessel that is gone, and under the id of one whose row stands
 *                  elsewhere: null, said (a `log` effect), no throw, nothing of either row changed (`p-dir`)
 *   the host       ten ferries of one vehicle crashed about one point beside a pilot (`p-ids4`'s seed 7919, a vessel
 *                  budget of 24; threw in its first pass): no call of the executor throws; every piece born under an id
 *                  issued before - to a vessel that is gone (the directory refuses it) or to one whose row stands (the
 *                  host passes over only a row that IS the member: this island's, the same craft; contact-docking-14's
 *                  design, section 5) - is counted, said and taken out: under every such id the islands hold only what
 *                  its row says (one truth); the host restored from its store after the refusals holds every island as
 *                  the live host does (the `remove` row replays)
 *
 * Switch `host.refusedBirth` (off: the piece stays in its island with no row, or sharing another craft's - two truths).
 */
import { describe, expect, it } from 'vitest';
import { Prng } from '@/core/math/hash';
import type { Effect } from '@/universe/records';
import { wreckRules } from '../unit/docking/wreckScenes';
import { FERRY, hostRig } from './hostRig';
import { rule } from './mutation';

describe('a birth under an id the directory issued before (review 3 of contact-docking, finding 1)', () => {
  it('THE DIRECTORY REFUSES IT WITHOUT A THROW: under the id of a destroyed vessel and under the id of one whose row stands elsewhere, `Universe.born` is null and says why; the rows are as they were', async () => {
    const rg = await hostRig(undefined, { recordOps: true, padDuties: false, shared: true });
    rg.parked('alpha', 'ann', 0);
    const gone = rg.ship('cover-1', null, { x: 0, y: 5000, z: 0 });
    const far = rg.ship('cover-2', null, { x: 0, y: 9000, z: 0 });
    const a = rg.seat('ann', 'alpha');
    const body = (id: string, from: typeof gone) => ({ id, kind: 'debris' as const, crafts: from.rec.crafts.map((c) => ({ ...c })), bodyId: from.rec.bodyId, landed: false, r: { x: from.rec.x, y: from.rec.y, z: from.rec.z }, v: { x: from.rec.vx, y: from.rec.vy, z: from.rec.vz }, radius: from.rec.radius, massKg: from.rec.massKg });
    const bornGone = body('cover-1', gone);
    const bornFar = body('cover-2', far);
    expect(rg.u.remove('cover-1', 'destroyed', true)).not.toBe('none');
    expect(rg.u.vessels.has('cover-1')).toBe(false);
    const farBefore = JSON.stringify({ status: far.rec.status, island: far.rec.islandId, x: far.rec.x, tick: far.rec.headTick });
    rg.host.settle();
    const seen0 = rg.seen.length;
    expect(rg.u.born(a.islandId, bornGone as never)).toBeNull();
    expect(rg.u.born(a.islandId, bornFar as never)).toBeNull();
    rg.host.settle();
    const said = rg.seen.slice(seen0).filter((e): e is Extract<Effect, { kind: 'log' }> => e.kind === 'log' && e.what === 'born').map((e) => e.detail);
    expect(said).toHaveLength(2);
    expect(said[0]).toContain('"cover-1"');
    expect(said[0]).toContain('a vessel that is gone');
    expect(said[1]).toContain('"cover-2"');
    expect(rg.u.vessels.has('cover-1')).toBe(false);
    expect(JSON.stringify({ status: far.rec.status, island: far.rec.islandId, x: far.rec.x, tick: far.rec.headTick })).toBe(farBefore);
    expect(rg.u.islands.get(a.islandId)!.vessels.has('cover-1')).toBe(false);
    expect(rg.u.islands.get(a.islandId)!.vessels.has('cover-2')).toBe(false);
    rg.host.dispose();
  });

  // `p-ids4`'s crash: ferries of one vehicle about one point, seeded as the reviewer seeded them, a pilot's capsule 150 m
  // off, the executor in passes of 100 ms. Seed 7919, ten ferries, a vessel budget of 24 threw in pass 0 on 302569c9.
  async function crash(shared: boolean): Promise<void> {
    const seed = 7919;
    const rng = new Prng(seed);
    const rg = await hostRig(wreckRules({}, { islandVesselBudget: 24 }), { recordOps: true, padDuties: false, shared });
    rg.ship('ann-cap', 'ann', { x: 0, y: 0, z: 150 });
    for (let k = 0; k < 10; k++) {
      const dir = { x: rng.next() - 0.5, y: rng.next() - 0.5, z: rng.next() - 0.5 };
      const l = Math.hypot(dir.x, dir.y, dir.z) || 1;
      const d = 25 + 35 * rng.next();
      const v = 15 + 105 * rng.next();
      rg.ship(`f${String.fromCharCode(97 + k)}`, null, { x: (dir.x / l) * d, y: (dir.y / l) * d, z: (dir.z / l) * d }, { x: (-dir.x / l) * v, y: (-dir.y / l) * v, z: (-dir.z / l) * v }, FERRY);
    }
    rg.seat('ann', 'ann-cap');
    // (What the directory refused, in its words: the ids. What the host did with each, in its own: the count.)
    const refused: string[] = [];
    const taken: string[] = [];
    rg.host.taps.push({
      effect: (e) => {
        if (e.kind === 'log' && e.what === 'born' && e.detail.includes('is not entered: the directory issued that id before')) refused.push(e.detail);
        if (e.kind === 'log' && e.what === 'born' && e.detail.includes('is not born')) taken.push(e.detail);
      },
    });
    // (No call of the executor throws: a throw fails the case where it is made.)
    for (let pass = 0; pass < 30; pass++) {
      rg.time.advance(100);
      await rg.host.runAwaited({ upMs: rg.time.upMs() });
    }
    expect(refused.length, 'the flight met the island\'s fault (p-ids4: it threw in pass 0)').toBeGreaterThan(0);
    expect(rg.host.refusedBirths).toBe(taken.length);
    // ONE TRUTH: under every id the directory refused, or the host found the row of another craft, the island and the
    // directory say the same - no island holds a member under it but the one the row names, of the row's craft.
    const ids = [...new Set([...refused, ...taken].map((d) => /under the id "([^"]+)"/.exec(d)![1]!))].sort();
    for (const id of ids) {
      const row = rg.u.vessels.get(id);
      const stands = row !== undefined && row.status !== 'tombstone' ? row : null;
      const holders = [...rg.host.islands.values()].filter((h) => h.island.member(id) != null);
      expect(holders.map((h) => h.id), `"${id}": held where its row says (${stands ? stands.islandId : 'no row that stands'})`).toEqual(stands && stands.islandId !== null ? [stands.islandId] : []);
      for (const h of holders) expect(h.island.member(id)!.vessel.crafts.map((c) => c.craftId).sort(), `"${id}": the row's craft`).toEqual(stands!.crafts.map((c) => c.craftId).sort());
    }
    expect(taken.length, `every refusal of the directory is a piece the host took out: ${refused.join(' / ')}`).toBeGreaterThanOrEqual(refused.length);
    // THE STORE HOLDS IT SO: the host restored from the batch after the refusals holds every island as the live one does.
    rg.u.flush();
    const live = [...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}=${h.island.hash()}`).sort();
    await rg.restore(rg.storage.read()!);
    expect([...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}=${h.island.hash()}`).sort()).toEqual(live);
    for (let pass = 0; pass < 5; pass++) {
      rg.time.advance(100);
      await rg.host.runAwaited({ upMs: rg.time.upMs() });
    }
    rg.host.dispose();
  }

  rule('host.refusedBirth', 'THE HOST: ten ferries of one vehicle crashed about one point beside a pilot (p-ids4, seed 7919, a vessel budget of 24), a host NOT SHARED - no call of the executor throws; every refused piece counted, said, in no island and with no row; restored after the refusals, every island as the live host holds it', () => crash(false), 600_000);
  rule('host.refusedBirth', 'THE HOST: the same crash on a host of a shared universe (the canonical cut, the work bound)', () => crash(true), 600_000);
});
