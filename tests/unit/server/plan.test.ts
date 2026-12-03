/**
 * THE PLANNING ENDPOINT'S CACHE (server/api/plan.ts), with stand-ins for the five pure functions (their home is
 * src/sim/nav once request netcode-client-4 is in): an answer is kept per scope, vessel revision, target
 * revision and the call's arguments; one that no longer answers is computed again; what is not a request is
 * refused with its sentence and computes nothing; the least recently used goes first.
 */
import { describe, expect, it } from 'vitest';
import { PlanCache, type PlanFunctions } from '../../../server/api/plan';

interface Req {
  kind: 'approaches';
  vessel: { id: string; revision: number };
  targetRevision: number;
  ut: number;
  count: number;
}
interface Res {
  first: number;
  n: number;
}

function rig(capacity = 4096): { cache: PlanCache<{ bodies: string[] }, Req, Res>; computed: Req[]; clock: { t: number } } {
  const computed: Req[] = [];
  const clock = { t: 0 };
  const fn: PlanFunctions<{ bodies: string[] }, Req, Res> = {
    revive: (parsed) => parsed as Req,
    problem: (_system, q) => (typeof (q as Req).ut === 'number' ? null : 'ut must be a number'),
    key: (q) => `${q.kind}|${q.vessel.id}@${q.vessel.revision}|t@${q.targetRevision}|${q.count}`,
    compute: (_system, q) => {
      computed.push(q);
      clock.t += 7;
      // (The next approach after the request's time, on a grid of 100 s.)
      return { first: Math.ceil(q.ut / 100) * 100, n: computed.length };
    },
    stillAnswers: (r, q) => r.first >= q.ut,
    encode: (v) => JSON.stringify(v),
  };
  return { cache: new PlanCache(fn, { bodies: ['earth'] }, () => clock.t, capacity), computed, clock };
}

const ask = (over: Partial<Req> = {}): string => JSON.stringify({ kind: 'approaches', vessel: { id: 'v1', revision: 3 }, targetRevision: 5, ut: 10, count: 2, ...over });

describe('the planning endpoint: the pure functions behind a cache per vessel and target revision', () => {
  it('the same request of the same scope is computed once; another revision, another scope and another argument are computed', () => {
    const { cache, computed } = rig();
    const first = cache.handle(ask(), 'acc-1');
    expect(first.status).toBe(200);
    expect(JSON.parse(first.body)).toEqual({ ok: true, result: { first: 100, n: 1 }, computeMs: 7, cached: false });
    expect(JSON.parse(cache.handle(ask({ ut: 40 }), 'acc-1').body)).toEqual({ ok: true, result: { first: 100, n: 1 }, computeMs: 0, cached: true });
    expect(computed).toHaveLength(1);
    // The vessel moved (a burn): its revision is another key.
    expect(JSON.parse(cache.handle(ask({ vessel: { id: 'v1', revision: 4 } }), 'acc-1').body)).toMatchObject({ cached: false });
    // The target moved.
    expect(JSON.parse(cache.handle(ask({ targetRevision: 6 }), 'acc-1').body)).toMatchObject({ cached: false });
    // The call's own argument.
    expect(JSON.parse(cache.handle(ask({ count: 3 }), 'acc-1').body)).toMatchObject({ cached: false });
    // ANOTHER ACCOUNT's request of the same revisions is never handed the first one's answer (the states are the request's).
    expect(JSON.parse(cache.handle(ask(), 'acc-2').body)).toMatchObject({ cached: false, result: { n: 5 } });
    expect(computed).toHaveLength(5);
    expect(cache.stats()).toMatchObject({ requests: 6, hits: 1, refused: 0, entries: 5, computeMs: 35, computeMaxMs: 7 });
  });

  it('an answer whose first approach has passed is computed again, and takes the place of the old one', () => {
    const { cache, computed } = rig();
    cache.handle(ask({ ut: 10 }), 'a');
    expect(JSON.parse(cache.handle(ask({ ut: 150 }), 'a').body)).toEqual({ ok: true, result: { first: 200, n: 2 }, computeMs: 7, cached: false });
    expect(JSON.parse(cache.handle(ask({ ut: 160 }), 'a').body)).toMatchObject({ cached: true, result: { first: 200 } });
    expect(computed).toHaveLength(2);
    expect(cache.stats().entries).toBe(1);
  });

  it('what is not a request is refused with its sentence, and what is not JSON with the parser\'s; neither computes', () => {
    const { cache, computed } = rig();
    const bad = cache.handle(JSON.stringify({ kind: 'approaches' }), 'a');
    expect(bad.status).toBe(400);
    expect(JSON.parse(bad.body)).toEqual({ ok: false, error: { name: 'PlanningRequestError', message: 'planning: ut must be a number' } });
    const worse = cache.handle('{', 'a');
    expect(worse.status).toBe(400);
    expect(JSON.parse(worse.body)).toMatchObject({ ok: false, error: { name: 'SyntaxError' } });
    expect(computed).toHaveLength(0);
    expect(cache.stats()).toMatchObject({ requests: 2, refused: 2, entries: 0 });
  });

  it('the least recently used answer goes first when the cache is full', () => {
    const { cache, computed } = rig(2);
    cache.handle(ask({ count: 1 }), 'a');
    cache.handle(ask({ count: 2 }), 'a');
    // (Used again: the first is now the newer of the two.)
    cache.handle(ask({ count: 1 }), 'a');
    cache.handle(ask({ count: 3 }), 'a');
    expect(cache.stats().entries).toBe(2);
    expect(JSON.parse(cache.handle(ask({ count: 1 }), 'a').body)).toMatchObject({ cached: true });
    expect(JSON.parse(cache.handle(ask({ count: 2 }), 'a').body)).toMatchObject({ cached: false });
    expect(computed).toHaveLength(4);
  });
});
