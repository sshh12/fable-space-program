/**
 * THE SECOND REVIEW'S FINDINGS THAT HAVE NO SUITE OF THEIR OWN (docs/qa/v2/universe-directory.review-2.md, section
 * 2; builder F6). N1 is in carry-replan.test.ts, N2 in rules-u1-u5.test.ts and clearing.test.ts.
 */
import { describe, expect } from 'vitest';
import { circular, rig, ship } from './fixtures';
import { rule } from './mutation';

describe('review 2, finding N3: a pilot\'s last input time and last stamped tick are written with the decision that sets them', () => {
  rule('persist.seatInput', 'the batch of a seat holds the row: after `attach` and its batch the store has what the pilot has, and a later read of the pilot writes nothing', async () => {
    const rg = await rig();
    ship(rg, 'a', 'ann', circular(rg.mu, 7_000_000));
    rg.u.connect('ann', 'ANN');
    rg.u.flush();
    rg.wait(50);
    // THE DECISION: Ann takes her seat, 50 s after she connected (nothing else reads her session in this batch).
    expect(rg.u.attach('ann', 'a').ok).toBe(true);
    rg.u.flush();
    const pilot = rg.u.pilots.get('ann')!;
    expect(pilot.lastInputUpMs).toBe(rg.time.upMs());
    expect(pilot.lastStampedTick).toBeGreaterThan(0);
    const stored = (): unknown => rg.storage.read()!.rows.get('input')?.get('ann');
    expect(stored()).toEqual([pilot.lastInputUpMs, pilot.lastStampedTick]);
    // A mere read of the pilot, and a batch: nothing is left to write.
    const batches = rg.storage.batches.length;
    expect(rg.u.pilot('ann')).toBe(pilot);
    rg.u.flush();
    expect(rg.storage.batches.length).toBe(batches);
    expect(stored()).toEqual([pilot.lastInputUpMs, pilot.lastStampedTick]);
  });
});
