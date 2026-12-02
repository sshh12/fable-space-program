/**
 * REVIEW 1 OF THE PACKAGE (docs/qa/v2/universe-directory.review-1.md), THE EXPIRY FINDINGS, each as the
 * reviewer's run through `Universe`, with its mutation twin.
 *
 * FINDING 2 (blocker): AN ACCOUNT WITH A SESSION IS IN SESSION. 15.5: "14 days after the owner's last session
 * ... any session of the owner renews all of the owner's craft." The code renewed at `connect` and at a seat
 * only, so the date counted from the START of a session: a parked ship was removed on day 16 while its owner
 * was online and flying, and every ship of a long session lapsed at logout. The four runs of the review: the
 * default rules (a session of 16 days; a logout on day 15) and the staging rules (a session of 20 minutes; its
 * logout).
 */
import { describe, expect } from 'vitest';
import type { UniverseRules } from '@/core/contracts/net';
import { expiryOf } from '@/universe/expiry';
import { censusEntryOf } from '@/universe/messages';
import { circular, fly, pick, rig, ship, world, type Rig } from './fixtures';
import { rule } from './mutation';

const DAY_S = 86400;

/** ann with a session, flying `flown`, and a second ship of hers, `parked`, passive on a clear orbit. */
async function annWithTwoShips(rules?: UniverseRules): Promise<Rig> {
  const rg = await rig(rules);
  ship(rg, 'flown', 'ann', circular(rg.mu, 7_200_000, 0.5, 0, 0));
  ship(rg, 'parked', 'ann', circular(rg.mu, 9_000_000, 0.2, 1, 2));
  fly(rg, 'ann', 'flown');
  rg.effects();
  return rg;
}

/** Let `seconds` of wall and up-time pass in steps, the sweep running whenever it is due (as a host with an open session runs it). */
function pass(rg: Rig, seconds: number, step: number): { removed: string[]; lapsed: string[] } {
  const removed: string[] = [];
  const lapsed: string[] = [];
  for (let t = 0; t < seconds; t += step) {
    rg.wait(Math.min(step, seconds - t));
    const report = rg.u.sweepIfDue();
    if (!report) continue;
    removed.push(...report.removed.map((r) => `${r.vesselId}:${r.reason}`));
    lapsed.push(...report.lapsed);
  }
  return { removed, lapsed };
}

const owners = (rg: Rig, id: string): (string | null)[] => rg.u.vessels.get(id)?.crafts.map((c) => c.ownerId) ?? ['<removed>'];

describe('review 1, finding 2: an account with a session is in session', () => {
  rule('expiry.inSession', 'default rules, a session of 16 days: the parked ship of a pilot who is online and flying is not removed, and its entry says "kept while its owner is online"', async () => {
    const rg = await annWithTwoShips();
    const e = rg.u.rules.expiry;
    expect(e.craftRetention + e.unownedCraftRetention).toBe(16 * DAY_S);
    const seen = pass(rg, 16 * DAY_S + 3600, 3600);
    // The reviewer's day 16: removed, reason `expired`, with ann connected and seated.
    expect(seen.removed).toEqual([]);
    expect(seen.lapsed).toEqual([]);
    expect(owners(rg, 'parked')).toEqual(['ann']);
    const parked = rg.u.vessels.get('parked')!;
    expect(expiryOf(rg.u, parked)).toMatchObject({ atWallMs: null, rule: 'craftRetention', reasonText: 'Kept while its owner is online' });
    expect(parked.expiresWallMs).toBeNull();
    expect(censusEntryOf(rg.u, parked).expiresWallMs).toBeNull();
    // The census was told when the date went (the session opened), not at every sweep.
    expect(pick(rg.effects(), 'census').filter((c) => c.vesselId === 'parked').length).toBeLessThanOrEqual(1);
    expect(rg.u.pilots.get('ann')).toMatchObject({ vesselId: 'flown', connected: true });
  });

  rule('expiry.inSession', 'default rules, a logout on day 15: both ships stay hers and count their 14 days from the END of the session', async () => {
    const rg = await annWithTwoShips();
    const e = rg.u.rules.expiry;
    pass(rg, 15 * DAY_S, 3600);
    rg.u.socketLost('ann');
    const ended = pass(rg, rg.u.rules.disconnect.reconnectGrace + e.sweepInterval + 1, 10);
    expect(rg.u.pilots.has('ann')).toBe(false);
    // The reviewer's run: the first sweep after the grace made BOTH ships unowned, the one flown two minutes before too.
    expect(ended.lapsed).toEqual([]);
    expect(owners(rg, 'flown')).toEqual(['ann']);
    expect(owners(rg, 'parked')).toEqual(['ann']);
    const sessionEnd = rg.u.accounts.get('ann')!.lastSessionWallMs;
    expect(rg.time.wallMs() - sessionEnd).toBeLessThanOrEqual((e.sweepInterval + 1) * 1000);
    for (const id of ['flown', 'parked']) {
      const view = expiryOf(rg.u, rg.u.vessels.get(id)!);
      expect(view.atWallMs).toBe(sessionEnd + (e.craftRetention + e.unownedCraftRetention) * 1000);
      expect(view.reasonText).toBe('Kept after its owner was last seen');
    }
    // Row one of 15.5 from there: owned for 14 days after the session, unowned for 48 h, then removed.
    const kept = pass(rg, e.craftRetention - 2 * 3600, 3600);
    expect(kept.lapsed).toEqual([]);
    const lapsing = pass(rg, 3 * 3600, 600);
    expect(lapsing.lapsed.sort()).toEqual(['flown', 'parked']);
    expect(lapsing.removed).toEqual([]);
    const going = pass(rg, e.unownedCraftRetention + 3600, 3600);
    expect(going.removed.sort()).toEqual(['flown:expired', 'parked:expired']);
  });

  rule('expiry.inSession', 'staging rules, a session of 20 minutes: the parked ship is not removed at minute 16 while its owner flies; at logout the ship she flew is neither lapsed nor removed', async () => {
    const staging = (await world()).defs.rules!.staging!;
    const e = staging.expiry;
    // The stage's numbers: every flight longer than its retention was deleted at logout.
    expect(e.craftRetention + e.unownedCraftRetention).toBeLessThan(20 * 60);
    const rg = await annWithTwoShips(staging);
    const session = pass(rg, 20 * 60, 5);
    expect(session.removed).toEqual([]);
    expect(session.lapsed).toEqual([]);
    expect(owners(rg, 'parked')).toEqual(['ann']);
    expect(expiryOf(rg.u, rg.u.vessels.get('parked')!).atWallMs).toBeNull();
    // She leaves her craft and the session is lost past its grace.
    rg.u.leave('ann');
    rg.u.socketLost('ann');
    const ended = pass(rg, staging.disconnect.reconnectGrace + e.sweepInterval + 1, 1);
    expect(rg.u.pilots.has('ann')).toBe(false);
    expect(ended.removed).toEqual([]);
    expect(ended.lapsed).toEqual([]);
    expect(owners(rg, 'flown')).toEqual(['ann']);
    expect(owners(rg, 'parked')).toEqual(['ann']);
    const sessionEnd = rg.u.accounts.get('ann')!.lastSessionWallMs;
    expect(expiryOf(rg.u, rg.u.vessels.get('flown')!).atWallMs).toBe(sessionEnd + (e.craftRetention + e.unownedCraftRetention) * 1000);
    // And the stage's own retention runs from there: gone a retention and an unowned retention after the session.
    const after = pass(rg, e.craftRetention + e.unownedCraftRetention + 2 * e.sweepInterval, 5);
    expect(after.removed.sort()).toEqual(['flown:expired', 'parked:expired']);
  });

  rule('expiry.inSession', 'the renewal of an open session is written ahead: the store holds a session time no older than one sweep', async () => {
    const rg = await annWithTwoShips();
    pass(rg, 2 * 3600, 600);
    rg.u.flush();
    const written = rg.storage.writes('account').filter((w) => w.accountId === 'ann');
    expect(written.length).toBeGreaterThan(1);
    expect(rg.time.wallMs() - written.at(-1)!.lastSessionWallMs).toBeLessThanOrEqual(600_000);
  });
});
