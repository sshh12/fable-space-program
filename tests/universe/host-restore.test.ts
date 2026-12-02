/**
 * A UNIVERSE WITH REAL ISLANDS, KILLED AND RESTORED (review 1, finding 3; ARCHITECTURE 15.4, 28.2). The harness
 * is ./hostRestore.ts: a script flown once and never stopped, and universes made again from its store at batch
 * boundaries (a new directory, a new host, nothing else), each held to the one that never stopped.
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { controls } from '../unit/sim-island/helpers';
import { rulesWith } from './fixtures';
import { expectSame, fly, newFlight, restoredAt, storedAt, storesDiffer, type Operation, type Script } from './hostRestore';
import { FERRY } from './hostRig';

const RULES = rulesWith({ expiry: { craftRetention: 7200, unownedCraftRetention: 1800, unownedAssemblyRetention: 1800, debrisRetention: 600, sweepInterval: 1 } });

const throttle = (accountId: string, vesselId: string, value: number): Operation => (f, say) => {
  const a = f.rg.host.input(accountId, { kind: 'controls', vesselId, controls: controls({ throttle: value }), sasHold: null });
  say(`throttle ${accountId} ${vesselId} ${value} -> ${a.acceptance.accepted ? `applied ${a.receipt?.appliedTick}` : a.acceptance.reason} seq ${a.seq}`);
};

describe('a host of real islands restored from its store', () => {
  it('a burn beside a parked station: restored at EVERY batch of ten seconds, the universe goes on as the one that never stopped (batches, transcript, hashes)', async () => {
    const script: Script = (k) => {
      if (k === 0) {
        return [
          (f) => void f.rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY),
          (f) => void f.rg.ship('station', 'sam', { x: 0, y: -600, z: 0 }),
          (f) => void f.rg.ship('junk', null, { x: 0, y: -40_000, z: 0 }),
          (f, say) => say(`seat ${f.rg.seat('ann', 'alpha').islandId}`),
        ];
      }
      if (k === 5) return [throttle('ann', 'alpha', 1)];
      if (k === 65) return [throttle('ann', 'alpha', 0)];
      return [];
    };
    const a = await newFlight(RULES, { padDuties: false }, ['ann']);
    await fly(a, script, 100);
    expect(a.batches.length).toBeGreaterThan(250);
    const cache = { stored: storedAt(a, 0), next: 1 };
    let points = 0;
    const compared = { hashes: 0, batches: 0 };
    for (let index = 0; index < a.batches.length - 1; index++) {
      if (!a.marks[index]!.whole) continue;
      const b = await restoredAt(a, index, storedAt(a, index, cache));
      await fly(b, script, Math.min(100, b.start.slice + 12), b.start);
      expectSame(a, b, index, 'the burn');
      if (index % 40 === 0) expect(storesDiffer(a, b), `the stores after batch ${index + 1}`).toEqual([]);
      compared.hashes += b.hashes.size;
      compared.batches += b.batches.length - index - 1;
      b.rg.host.dispose();
      points++;
    }
    expect(points).toBeGreaterThan(250);
    // (What was held equal: a control tick of an island and a batch are compared once per restore point that reaches them.)
    expect(compared.hashes).toBeGreaterThan(20 * points);
    expect(compared.batches).toBeGreaterThan(20 * points);
  }, 600_000);
});
