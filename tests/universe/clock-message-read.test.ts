/**
 * A READ OF A DOCUMENT DOES NOT WRITE (request universe-directory-31, item 2; `messages.clockMessageOf`).
 *
 * A gateway asks the own clock's message of every session at every pass, to send it when it differs from what the
 * session holds. Making it took the pilot, the clock and the island through the accessors of a caller that may
 * change them (`behind.rejoinOffer`, `clockPlan.maxRateOf`, `clockPlan.mayLeave`), and the island's `look`
 * document is written at every touch without a comparison: a session that did nothing made a batch a pass (the
 * server's flight log: 563 batches against 368 with every session's messages the same).
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { clockMessageOf } from '@/universe/messages';
import { FERRY, hostRig } from './hostRig';
import { wireExact } from './replica';

describe('making the own clock\'s message marks nothing (request universe-directory-31, item 2)', () => {
  for (const scene of ['coasting on the live clock', 'under thrust', 'behind, with the rejoin offered'] as const) {
    it(`a pilot ${scene}: the message is made a hundred times, nothing waits for a batch and none is written`, async () => {
      const rg = await hostRig(undefined, { recordOps: true, padDuties: false });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      rg.ship('beta', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
      const { islandId } = rg.seat('ann', 'alpha');
      rg.u.setTarget('ann', 'beta');
      if (scene === 'under thrust') rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: wireExact({ throttle: 1 }), sasHold: null });
      await rg.fly(1);
      if (scene === 'behind, with the rejoin offered') {
        expect(rg.u.fallBehind(islandId, 0.5)).not.toBeNull();
        rg.u.holdsAgain(islandId);
        rg.host.settle();
        await rg.fly(0.5);
      }
      // (The first one may compute a forecast further than it was: how far a coast is computed is state, U2, and is
      // written once. What is asked again of the same tick computes nothing.)
      expect(clockMessageOf(rg.u, 'ann', 'own')).not.toBeNull();
      rg.u.flush();
      const batches = rg.storage.batches.length;
      expect(rg.u.batchState.unwritten, 'nothing waits before the messages are made').toBe(false);
      let offers = 0;
      for (let k = 0; k < 100; k++) {
        const m = clockMessageOf(rg.u, 'ann', 'own');
        expect(m).not.toBeNull();
        offers += m!.offers.length;
        expect(clockMessageOf(rg.u, 'ann', 'live')).not.toBeNull();
      }
      if (scene === 'behind, with the rejoin offered') expect(offers, 'the rejoin was offered in every one').toBeGreaterThanOrEqual(100);
      // NOTHING WAITS FOR A BATCH, AND A FLUSH WRITES NONE.
      const marked = rg.u.changed;
      const what = `${[...marked.keys].map(([table, keys]) => `${table}: ${[...keys].join(' ')}`).join('; ')}${marked.rows.size > 0 ? `; rows ${[...marked.rows].join(' ')}` : ''}${marked.mirrors.size > 0 ? `; live ${[...marked.mirrors].join(' ')}` : ''}${rg.u.pendingWrites > 0 ? `; ${rg.u.pendingWrites} writes` : ''}${rg.u.effects.length > 0 ? `; ${rg.u.effects.length} effects` : ''}`;
      expect(rg.u.batchState.unwritten, `a read marked a record for the next batch (${what})`).toBe(false);
      rg.u.flush();
      expect(rg.storage.batches.length - batches).toBe(0);
      rg.host.dispose();
    }, 60_000);
  }
});
