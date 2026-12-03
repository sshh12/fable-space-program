/**
 * THE ENDPOINT DOCUMENT (brief `netcode-client`, acceptance: "with the gateway list changed from [A] to [B, A]
 * while a session is up, a socket cut makes the client read the document again, get standby from B and fall
 * back to A; once B accepts and A has stopped, it resumes on B inside 30 s without a reload (in-process hosts
 * behind the session layer); a 429 from the first pub candidate moves the poller to the second").
 *
 * The reader and the candidate logic are `Endpoints` of src/client/endpoints. The stage move is flown with a
 * `NetSession` in a burning craft, two gateways (the REAL server half of the session layer each) in front of
 * one in-process universe, and a document a test edits as a redeploy of `shell` would.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ControlInputs } from '@/core/contracts/controls';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import { EndpointError, Endpoints, parseEndpointDocument, type EndpointDocument, type HttpFetch, type HttpResponse } from '@/client/endpoints';
import { stateBodyOf } from '../../net/client/harness/reversalRuns';
import { library, profileOf, World, type Bot } from '../../net/client/harness/world';

const response = (status: number, body: unknown, headers: Record<string, string> = {}): HttpResponse => ({
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: () => Promise.resolve(body),
  arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
});

const documentOf = (over: Partial<EndpointDocument> = {}): EndpointDocument => ({ v: 1, build: 'build-test', gate: ['gate://a'], api: ['api://a'], pub: ['pub://a', 'pub://b'], bootPack: { url: 'pack://boot', hash: 'h', bytes: 10 }, ...over });

describe('the endpoint document: the reader', () => {
  it('reads { v, build, gate[], api[], pub[], bootPack } and says what is wrong with anything else', () => {
    expect(parseEndpointDocument(documentOf())).toEqual(documentOf());
    expect(() => parseEndpointDocument(null)).toThrow(EndpointError);
    expect(() => parseEndpointDocument({ ...documentOf(), gate: 'gate://a' })).toThrow(/"gate" is not a list/);
    expect(() => parseEndpointDocument({ ...documentOf(), pub: ['pub://a', ''] })).toThrow(/"pub" is not a list/);
    expect(() => parseEndpointDocument({ ...documentOf(), bootPack: { url: 'x' } })).toThrow(/bootPack/);
  });

  it('a read that fails keeps the last document; without one it throws', async () => {
    let fail = true;
    const fetch: HttpFetch = () => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(response(200, documentOf())));
    const e = new Endpoints('shell://endpoints.json', fetch);
    await expect(e.read()).rejects.toThrow('offline');
    fail = false;
    expect((await e.read()).gate).toEqual(['gate://a']);
    fail = true;
    expect((await e.read()).gate).toEqual(['gate://a']);
    expect(e.reads).toBe(3);
    expect(e.failedReads).toBe(2);
  });

  it('A 429 FROM THE FIRST PUB CANDIDATE MOVES THE REQUEST TO THE SECOND, the document being read again in between; the second is asked first from then on', async () => {
    const asked: string[] = [];
    let busy = true;
    const fetch: HttpFetch = (url) => {
      asked.push(url);
      if (url === 'shell://endpoints.json') return Promise.resolve(response(200, documentOf()));
      if (url.startsWith('pub://a')) return Promise.resolve(busy ? response(429, null, { 'retry-after': '7' }) : response(200, { from: 'a' }));
      return Promise.resolve(response(200, { from: 'b' }));
    };
    const e = new Endpoints('shell://endpoints.json', fetch);
    const first = await e.request('pub', '/live.json');
    expect(first.ok && (await first.response.json())).toEqual({ from: 'b' });
    expect(asked).toEqual(['shell://endpoints.json', 'pub://a/live.json', 'shell://endpoints.json', 'pub://b/live.json']);
    busy = false;
    asked.length = 0;
    const second = await e.request('pub', '/live.json');
    expect(second.ok && second.base).toBe('pub://b');
    expect(asked).toEqual(['pub://b/live.json']);
  });

  it('a 5xx and a network failure move on too; when every candidate fails the caller is told the last status and its Retry-After', async () => {
    const asked: string[] = [];
    const fetch: HttpFetch = (url) => {
      asked.push(url);
      if (url === 'shell://endpoints.json') return Promise.resolve(response(200, documentOf()));
      if (url.startsWith('pub://a')) return Promise.reject(new Error('connection refused'));
      return Promise.resolve(response(503, null, { 'retry-after': '12' }));
    };
    const e = new Endpoints('shell://endpoints.json', fetch);
    const out = await e.request('pub', '/census/home');
    expect(out).toMatchObject({ ok: false, status: 503, retryAfterS: 12, tried: ['pub://a', 'pub://b'] });
    // (The last answer itself is handed on: its body says why.)
    expect(out.ok === false && out.last !== null && out.last.status).toBe(503);
    // (Read at boot, and again after each failure.)
    expect(asked.filter((u) => u === 'shell://endpoints.json').length).toBe(3);
  });

  it('a publisher that the document lists NEW is found without a reload: the failure reads the document, and the new list is the one tried', async () => {
    let doc = documentOf({ pub: ['pub://old'] });
    const fetch: HttpFetch = (url) => {
      if (url === 'shell://endpoints.json') return Promise.resolve(response(200, doc));
      if (url.startsWith('pub://old')) return Promise.reject(new Error('gone'));
      return Promise.resolve(response(200, { from: url }));
    };
    const e = new Endpoints('shell://endpoints.json', fetch);
    await e.read();
    doc = documentOf({ pub: ['pub://old', 'pub://new'] });
    const out = await e.request('pub', '/live.json');
    expect(out.ok && out.base).toBe('pub://new');
  });
});

// ------------------------------------------------------------------------------------- the stage move

const levers = (throttle: number): ControlInputs => ({ pitch: 0, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 0 }, throttle });

function landerOnOrbit(defs: DefLibrary): DefLibrary {
  const base = defs.scenarios['qa-powered-descent']!;
  const bodyId = stateBodyOf(defs.scenarios['qa-entry']!);
  const body = defs.bodies[bodyId]!;
  const r = body.radius + 400_000;
  const speed = Math.sqrt(body.mu / r);
  const s: ScenarioDef = { ...base, id: 'move-a', milestones: [], start: { kind: 'state', bodyId, r: [r, 0, 0], v: [0, speed, 0], attitude: 'prograde' } };
  return { ...defs, scenarios: { ...defs.scenarios, 'move-a': s } };
}

describe('a stage move under a session in flight: the gateway list goes from [A] to [B, A]', () => {
  let bot: Bot;
  let endpoints: Endpoints;
  const tried: { url: string; atMs: number }[] = [];
  let doc = documentOf({ gate: ['gate://a'] });
  let cutAtMs = 0;
  let backOnAAtMs: number | null = null;
  let triedAfterCut: string[] = [];
  let readsBeforeCut = 0;
  let readsAfterCut = 0;
  let stoppedAtMs = 0;
  let onBAtMs: number | null = null;
  let triedAfterStop: string[] = [];
  let throttleOnServer = 0;
  let entersBefore = 0;
  let summary = '';

  beforeAll(async () => {
    const world = await World.create({ scenario: 'move-a', defs: landerOnOrbit(await library()) });
    const craft = await world.server.addScenarioCraft('move-a', 'ann', { seated: false });
    const fetch: HttpFetch = () => Promise.resolve(response(200, doc));
    endpoints = new Endpoints('shell://endpoints.json', fetch);
    bot = world.addBot('ann', profileOf('rtt50', 3), 5, false, (open) =>
      endpoints.connector((url) => {
        tried.push({ url, atMs: world.scheduler.now() });
        return open(url === 'gate://b' ? 'b' : 'a');
      }, world.scheduler),
    );
    await world.seat(bot, craft.vesselId);
    bot.pilot = () => levers(1);
    await world.run(3);
    const online = (): boolean => bot.session.stores.link.get().state === 'online';
    entersBefore = bot.stats.enters;

    // The redeploy of `shell`: the new gateway first, the old one second; the new one is in standby.
    doc = documentOf({ gate: ['gate://b', 'gate://a'] });
    world.server.gateway('b').standby = true;
    readsBeforeCut = endpoints.reads;
    const n0 = tried.length;
    cutAtMs = world.scheduler.now();
    bot.socket.disconnect();
    await world.run(0.2);
    await world.run(20, () => {
      if (online() && backOnAAtMs === null) backOnAAtMs = world.scheduler.now();
      return backOnAAtMs !== null;
    });
    await world.run(2);
    triedAfterCut = tried.slice(n0).map((t) => t.url);
    readsAfterCut = endpoints.reads;

    // The freeze ends: B accepts, A stops.
    world.server.gateway('b').standby = false;
    const n1 = tried.length;
    stoppedAtMs = world.scheduler.now();
    world.server.stopGateway('a');
    await world.run(0.2);
    await world.run(40, () => {
      if (online() && onBAtMs === null) onBAtMs = world.scheduler.now();
      return onBAtMs !== null;
    });
    await world.run(3);
    triedAfterStop = tried.slice(n1).map((t) => t.url);
    const hosted = world.server.host.islandOfMember(craft.vesselId);
    throttleOnServer = hosted?.island.member(craft.vesselId)?.vessel.appliedControls.throttle ?? -1;
    world.finish();
    summary = `after the cut: tried ${triedAfterCut.join(', ')}, online again ${backOnAAtMs === null ? 'NEVER' : ((backOnAAtMs - cutAtMs) / 1000).toFixed(2) + ' s'} after it, the document read ${readsAfterCut - readsBeforeCut} times; after A stopped: tried ${triedAfterStop.join(', ')}, online on ${endpoints.gate} ${onBAtMs === null ? 'NEVER' : ((onBAtMs - stoppedAtMs) / 1000).toFixed(2) + ' s'} after it; islands entered ${bot.stats.enters - entersBefore}; the own craft drawn within ${bot.drawn.ownThrusting.toFixed(4)} m under thrust; throttle on the server ${throttleOnServer}`;
    console.log(summary);
    bot.session.dispose();
  }, 180_000);

  it('a socket cut makes the client read the document again, get standby from B and fall back to A at once', () => {
    expect(triedAfterCut, summary).toEqual(['gate://b', 'gate://a']);
    expect(readsAfterCut - readsBeforeCut, summary).toBe(2);
    expect(backOnAAtMs, summary).not.toBeNull();
    // (One backoff of the session layer, half a second with its jitter; the fall-back itself waits for nothing.)
    expect(backOnAAtMs! - cutAtMs, summary).toBeLessThan(2000);
  });

  it('once B accepts and A has stopped, it resumes on B inside 30 s without a reload', () => {
    expect(triedAfterStop[0], summary).toBe('gate://b');
    expect(endpoints.gate, summary).toBe('gate://b');
    expect(onBAtMs, summary).not.toBeNull();
    expect(onBAtMs! - stoppedAtMs, summary).toBeLessThan(30_000);
  });

  it('it is the same flight throughout: the island sent again at each resume, the burn under the pilot, nothing resynced, nothing reversed', () => {
    expect(bot.stats.enters - entersBefore, summary).toBe(2);
    expect(throttleOnServer, summary).toBe(1);
    expect(bot.events.filter((e) => e.event.type === 'resynced').length, summary).toBe(0);
    expect(bot.stats.reversals, summary).toBe(0);
    expect(bot.stats.inputsLost, summary).toBe(0);
  });
});
