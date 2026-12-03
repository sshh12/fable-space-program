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
import { censusEntryOf, clockMessageOf } from '@/universe/messages';
import { switchRulesOff } from '@/universe/ruleSwitch';
import { FERRY, hostRig } from './hostRig';
import { rule } from './mutation';
import { wireExact } from './replica';

const PASSES = 100;

/**
 * A FLYING SESSION'S PASSES, AS A GATEWAY MAKES THEM: the island advances and reports, the directory's batch is
 * written, and then every session's own clock message and the census entry of its craft are made. `kept`: with
 * the documents asking the kept chain, as they did (the rule switched off for this flight).
 */
async function passes(kept: boolean): Promise<{ lines: string[]; chainRows: number; marked: number; batches: number; reports: number }> {
  const restore = kept ? switchRulesOff(['chain.read']) : null;
  try {
    const rg = await hostRig(undefined, { recordOps: true, padDuties: false });
    rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
    rg.ship('beta', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
    rg.seat('ann', 'alpha');
    rg.seat('bob', 'beta');
    // (Each the other's target: the offers of a target's relation read the TARGET's coast too.)
    rg.u.setTarget('ann', 'beta');
    rg.u.setTarget('bob', 'alpha');
    for (const [accountId, vesselId] of [['ann', 'alpha'], ['bob', 'beta']] as const) rg.host.input(accountId, { kind: 'controls', vesselId, controls: wireExact({ throttle: 1 }), sasHold: null });
    await rg.fly(1);
    rg.u.flush();
    const out = { lines: [] as string[], chainRows: 0, marked: 0, batches: 0, reports: 0 };
    const from = rg.storage.writes('row').length;
    let head = rg.u.vessels.get('alpha')!.headTick;
    for (let k = 0; k < PASSES; k++) {
      rg.time.advance(k % 3 === 2 ? 34 : 33);
      await rg.host.runAwaited({ upMs: rg.time.upMs() });
      rg.u.flush();
      if (rg.u.vessels.get('alpha')!.headTick > head) out.reports++;
      head = rg.u.vessels.get('alpha')!.headTick;
      const before = rg.storage.batches.length;
      for (const [accountId, vesselId] of [['ann', 'alpha'], ['bob', 'beta']] as const) {
        out.lines.push(`${k} ${accountId} ${JSON.stringify(clockMessageOf(rg.u, accountId, 'own'))}`);
        out.lines.push(`${k} ${accountId} ${JSON.stringify(censusEntryOf(rg.u, rg.u.vessels.get(vesselId)!, accountId))}`);
        // (What a gateway does between two sessions of a pass: the stream's take flushes.)
        if (rg.u.batchState.unwritten) out.marked++;
        rg.u.flush();
      }
      out.batches += rg.storage.batches.length - before;
    }
    out.chainRows = rg.storage.writes('row').slice(from).filter((w) => w.table === 'chain').length;
    rg.host.dispose();
    return out;
  } finally {
    restore?.();
  }
}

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

describe('a flying session\'s pass keeps no coast: the documents a gateway makes at every pass write nothing (request universe-directory-31, item 2, as the server measured it on 98017598)', () => {
  rule('chain.read', 'two pilots under thrust, each the other\'s target, a hundred passes with a report each: making every session\'s clock message and census entry leaves nothing for a batch and writes none, no row of `chain` is written in the hundred passes, and every document is the one the kept chain gave', async () => {
    const now = await passes(false);
    const was = await passes(true);
    console.log(`a flying session's pass: ${PASSES} passes of two sessions, ${now.reports} reports; batches behind the documents ${now.batches} (with the kept chain asked: ${was.batches}), rows of chain ${now.chainRows} (${was.chainRows}), documents that left a mark ${now.marked} (${was.marked}); ${now.lines.length} documents compared, the same`);
    expect(now.reports, 'the island reported in (nearly) every pass: the head moved').toBeGreaterThan(PASSES / 2);
    // WHAT IT WAS: a row of `chain` and a batch behind (nearly) every session's documents of every pass.
    expect(was.chainRows).toBeGreaterThan(PASSES);
    expect(was.batches).toBeGreaterThan(PASSES);
    // WHAT IT IS.
    expect(now.marked, 'documents that left something for a batch').toBe(0);
    expect(now.batches, 'batches written behind the documents').toBe(0);
    expect(now.chainRows, 'rows of `chain` written in the hundred passes').toBe(0);
    // EVERY DOCUMENT IS THE SAME.
    const at = now.lines.findIndex((l, i) => l !== was.lines[i]);
    expect(at < 0 ? '' : `document ${at}:\n  now: ${now.lines[at]!.slice(0, 1200)}\n  was: ${(was.lines[at] ?? '(none)').slice(0, 1200)}`).toBe('');
    expect(now.lines.length).toBe(was.lines.length);
  }, 120_000);
});
