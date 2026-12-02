/**
 * REVIEW 1, FINDING 3's list of DECISIONS BY INSERTION ORDER (for the restore, builder F2): wherever the
 * directory chose "the first of equals" by the order its maps were filled in, a directory restored from its
 * store (filled in the store's order) would decide otherwise than the one that never stopped. Each such
 * choice is a total order on ids; the test of each: TWO DIRECTORIES FILLED IN DIFFERENT ORDERS DECIDE ALIKE.
 *
 * Here: `solid.carryLimit` (the vessels and owners it names) and the expiry sweep (what lapses and goes, and in
 * which order its report and its effects say so). `clockPlan.situation` is in `review1-time.test.ts` (F1).
 * `timeRules.jumpToClock` (which attended vessel a refusal names) and `sessions.forkLostMembers` (the order of
 * the forks) walk by id since builder F1b and have NO two-directories test yet (hand-off 0.0000.C).
 */
import { describe, expect, it } from 'vitest';
import { carryLimit } from '@/universe/solid';
import { circular, fly, pick, rig, ship, type Rig } from './fixtures';

const DAY_S = 86400;

describe('review 1, decisions by insertion order: two directories filled in different orders decide alike', () => {
  it('solid.carryLimit: the vessels and the owners that hold a clock\'s limit are named by id, whatever order they came onto the clock', async () => {
    const build = async (order: readonly string[]): Promise<Rig> => {
      const rg = await rig();
      for (const who of order) {
        ship(rg, `${who}-ship`, who, circular(rg.mu, 7_000_000 + who.charCodeAt(0) * 1000));
        fly(rg, who, `${who}-ship`);
      }
      return rg;
    };
    const one = await build(['bob', 'cat', 'dan']);
    const two = await build(['dan', 'cat', 'bob']);
    // Nobody has accepted anything: every owner's policy counts, all three are equal (30 days from the live tick).
    const a = carryLimit(one.u, one.u.live, new Set())!;
    const b = carryLimit(two.u, two.u.live, new Set())!;
    expect(a.vesselIds).toEqual(['bob-ship', 'cat-ship', 'dan-ship']);
    expect(a.accountIds).toEqual(['bob', 'cat', 'dan']);
    expect(b.vesselIds).toEqual(a.vesselIds);
    expect(b.accountIds).toEqual(a.accountIds);
    expect(b.tick - two.u.liveTick()).toBe(a.tick - one.u.liveTick());
  });

  it('the expiry sweep: the same rows lapse and go, and its report and its effects name them in the same order, whatever order the rows and the accounts were made in', async () => {
    const owners = ['ann', 'bob', 'cat', 'dan', 'eve'];
    const build = async (order: readonly number[]): Promise<{ lapsed: string[]; removed: string[]; effects: string[]; deleted: string[] }> => {
      const rg = await rig();
      // Five owners with two ships each and three pieces of unowned debris, made in the given order; all last seen now.
      for (const i of order) {
        const who = owners[i]!;
        rg.u.account(who);
        ship(rg, `${who}-1`, who, circular(rg.mu, 7_000_000 + i * 5000));
        ship(rg, `${who}-2`, who, circular(rg.mu, 7_100_000 + i * 5000));
      }
      rg.effects();
      const lapsed: string[] = [];
      const removed: string[] = [];
      const deleted: string[] = [];
      const effects: string[] = [];
      // A sweep a day for 120 days: every ownership lapses, every unowned craft goes, every account is deleted.
      for (let day = 0; day < 120; day++) {
        rg.wait(DAY_S);
        const report = rg.u.sweep();
        lapsed.push(...report.lapsed);
        removed.push(...report.removed.map((r) => `${r.vesselId}:${r.reason}`));
        deleted.push(...report.accountsDeleted);
        effects.push(...pick(rg.effects(), 'removed').map((e) => e.vesselId));
      }
      return { lapsed, removed, effects, deleted };
    };
    const one = await build([0, 1, 2, 3, 4]);
    const two = await build([3, 0, 4, 2, 1]);
    expect(one.lapsed).toHaveLength(10);
    expect(one.removed).toHaveLength(10);
    expect(one.deleted).toEqual(owners);
    // By id within a sweep: all ten lapse in one sweep and go in one sweep.
    expect(one.lapsed).toEqual([...one.lapsed].sort());
    expect(one.effects).toEqual([...one.effects].sort());
    expect(two).toEqual(one);
  });
});
