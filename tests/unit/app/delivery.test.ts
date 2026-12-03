/**
 * The client's side of delivery (src/app/delivery.ts): which source a page reads from by what it serves, the boot
 * pack's check, and the bridge that answers the features' plain addresses from the packs' file sets.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BRIDGED, bridgeFileSets, fetchBootPack, findPackList, readEndpointDocument, resolveDelivery } from '@/app/delivery';

const PAGE = 'http://page.test/';
const DOC = { v: 1, build: 'b1', gate: ['ws://gate.test'], api: ['http://api-a.test', 'http://api-b.test'], pub: ['http://pub.test'], bootPack: { url: '/boot/x.pack', hash: '', bytes: 0 } };
const sha256 = async (bytes: Uint8Array): Promise<string> => createHash('sha256').update(bytes).digest('hex');
const json = (value: unknown, status = 200): Response => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

/** A `fetch` over a table of addresses; every address asked for is kept. */
function server(routes: Record<string, () => Response>): { fetch: typeof fetch; asked: string[] } {
  const asked: string[] = [];
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    asked.push(url);
    const route = routes[url];
    if (!route) return new Response('not found', { status: 404 });
    return route();
  }) as typeof fetch;
  return { fetch: fetchFn, asked };
}

describe('the endpoint document', () => {
  it('is null on a page that serves none, the document where it is served, an error for any other answer', async () => {
    const s = server({ 'http://page.test/endpoints.json': () => json(DOC), 'http://busy.test/endpoints.json': () => new Response('', { status: 503 }), 'http://odd.test/endpoints.json': () => json({ v: 1 }) });
    expect(await readEndpointDocument(s.fetch, 'http://none.test/endpoints.json')).toBeNull();
    expect((await readEndpointDocument(s.fetch, 'http://page.test/endpoints.json'))?.api).toEqual(DOC.api);
    await expect(readEndpointDocument(s.fetch, 'http://busy.test/endpoints.json')).rejects.toThrow('HTTP 503');
    await expect(readEndpointDocument(s.fetch, 'http://odd.test/endpoints.json')).rejects.toThrow('not usable');
  });

  it('gives the pack list of the first API candidate that serves one, in the order of the document', async () => {
    const s = server({ 'http://api-b.test/packs.json': () => json({ v: 1 }) });
    expect(await findPackList(s.fetch, DOC, PAGE)).toEqual({ url: 'http://api-b.test/packs.json', tried: ['http://api-a.test/packs.json', 'http://api-b.test/packs.json'] });
    expect((await findPackList(server({}).fetch, DOC, PAGE)).url).toBeNull();
  });
});

describe('where a page reads from', () => {
  it('plain tile files when the page serves no endpoint document, with the reason', async () => {
    const lines: string[] = [];
    const d = await resolveDelivery({ fetch: server({}).fetch, pageUrl: PAGE, log: (l) => lines.push(l), scope: { fetch: server({}).fetch } });
    expect(d.kind).toBe('fetch');
    expect(d.spec).toEqual({ kind: 'fetch', baseUrl: '/tiles' });
    expect(d.reason).toBe('this page serves no endpoint document');
    expect(d.boot.done).toBe(true);
    expect(lines.join(' ')).toContain('plain tile files');
  });

  it('plain tile files without a request when the page says not to ask (the dev server\'s page)', async () => {
    const s = server({ 'http://page.test/endpoints.json': () => json(DOC) });
    const d = await resolveDelivery({ fetch: s.fetch, pageUrl: PAGE, askEndpoints: false, log: () => undefined, scope: { fetch: s.fetch } });
    expect([d.kind, s.asked]).toEqual(['fetch', []]);
    expect(d.reason).toContain('&endpoints=1');
  });

  it('plain tile files when no API candidate serves a pack list, naming the addresses asked', async () => {
    const d = await resolveDelivery({ fetch: server({ 'http://page.test/endpoints.json': () => json(DOC) }).fetch, pageUrl: PAGE, log: () => undefined, scope: { fetch: server({}).fetch } });
    expect(d.kind).toBe('fetch');
    expect(d.endpoints?.build).toBe('b1');
    expect(d.reason).toContain('http://api-a.test/packs.json, http://api-b.test/packs.json');
  });

  it('packs when a pack list is served: the same description for the feature, the boot pack asked for with the first read and refused when its hash is not the stated one', async () => {
    const pack = new Uint8Array([1, 2, 3, 4]);
    const doc = { ...DOC, bootPack: { url: '/boot/x.pack', hash: '0'.repeat(32), bytes: 4 } };
    const s = server({ 'http://page.test/endpoints.json': () => json(doc), 'http://api-a.test/packs.json': () => json({ v: 1 }), 'http://page.test/boot/x.pack': () => new Response(pack) });
    const scope = { fetch: s.fetch };
    const seen: [number, number, boolean][] = [];
    const d = await resolveDelivery({ fetch: s.fetch, pageUrl: PAGE, sha256, log: () => undefined, scope, onBootPack: (r, t, done) => seen.push([r, t, done]) });
    expect(d.kind).toBe('pack');
    expect(d.spec).toEqual({ kind: 'pack', packListUrl: 'http://api-a.test/packs.json', cache: null });
    expect(d.boot).toEqual({ received: 0, total: 4, done: false });
    expect(s.asked).not.toContain('http://page.test/boot/x.pack');
    await expect(d.source.manifest('earth')).rejects.toThrow('does not have the hash');
    expect(s.asked).toContain('http://page.test/boot/x.pack');
    expect(seen[0]).toEqual([0, 4, false]);
    expect(d.report().bootPack).toBeNull();
    // The bridge stands on the scope while the page reads packs, and goes with `dispose`.
    expect(scope.fetch).not.toBe(s.fetch);
    d.dispose();
    expect(scope.fetch).toBe(s.fetch);
  });
});

describe('the boot pack', () => {
  it('is its bytes when the length and the hash are the stated ones, and an error that says which is not', async () => {
    const bytes = new Uint8Array(1000).map((_, i) => i % 251);
    const hash = (await sha256(bytes)).slice(0, 32);
    const s = server({ 'http://page.test/boot/a.pack': () => new Response(bytes) });
    const progress: number[] = [];
    const got = await fetchBootPack(s.fetch, { url: '/boot/a.pack', hash, bytes: 1000 }, PAGE, sha256, (n) => progress.push(n));
    expect([...got]).toEqual([...bytes]);
    expect(progress[progress.length - 1]).toBe(1000);
    await expect(fetchBootPack(s.fetch, { url: '/boot/a.pack', hash, bytes: 999 }, PAGE, sha256)).rejects.toThrow('is 1000 bytes; the endpoint document states 999');
    await expect(fetchBootPack(s.fetch, { url: '/boot/b.pack', hash, bytes: 1000 }, PAGE, sha256)).rejects.toThrow('HTTP 404');
  });
});

describe('the file-set bridge', () => {
  const files: Record<string, Uint8Array> = { 'sky/manifest.json': new TextEncoder().encode('{"stars":1}'), 'earth/globals/cloudCoverage.png': new Uint8Array(5), 'earth/manifest.json': new TextEncoder().encode('{}') };
  const packs = {
    asked: [] as string[],
    file(set: string, rel: string): Promise<Uint8Array> {
      this.asked.push(`${set}/${rel}`);
      const f = files[`${set}/${rel}`];
      return f ? Promise.resolve(f) : Promise.reject(new Error(`pack source: ${set}/${rel} is not a file of the set`));
    },
    sets: () => Promise.resolve(['earth', 'moon', 'sky']),
  };

  it('answers the addresses of its two prefixes from the sets, on the page\'s own origin and for GET only', async () => {
    expect(BRIDGED.map((b) => b.prefix)).toEqual(['/sky/', '/tiles/']);
    // (What is not the bridge's reaches the platform's `fetch` as it was asked, the address unchanged.)
    const s = server({ '/assets/a.png': () => new Response('asset'), 'http://other.test/sky/manifest.json': () => new Response('theirs') });
    const scope = { fetch: s.fetch };
    const bridge = bridgeFileSets(scope, packs, PAGE, () => 0);

    expect(await (await scope.fetch('/sky/manifest.json')).json()).toEqual({ stars: 1 });
    const cloud = await scope.fetch('/tiles/earth/globals/cloudCoverage.png?v=abc');
    expect([cloud.status, cloud.headers.get('Content-Type'), (await cloud.arrayBuffer()).byteLength]).toEqual([200, 'image/png', 5]);
    expect(await (await scope.fetch(new URL('/tiles/index.json', PAGE))).json()).toEqual({ tilesets: ['earth', 'moon', 'sky'] });
    expect((await scope.fetch('/tiles/mars/manifest.json')).status).toBe(404);
    expect(packs.asked).toEqual(['sky/manifest.json', 'earth/globals/cloudCoverage.png', 'mars/manifest.json']);

    // Not the bridge's: another path, another origin, another method.
    expect(await (await scope.fetch('/assets/a.png')).text()).toBe('asset');
    expect(await (await scope.fetch('http://other.test/sky/manifest.json')).text()).toBe('theirs');
    expect((await scope.fetch('/sky/manifest.json', { method: 'POST' })).status).toBe(404);
    expect(s.asked).toEqual(['/assets/a.png', 'http://other.test/sky/manifest.json', '/sky/manifest.json']);

    expect(bridge.counts).toEqual([
      { prefix: '/sky/', requests: 1, bytes: 11, notFound: 0 },
      { prefix: '/tiles/', requests: 3, bytes: 5 + JSON.stringify({ tilesets: ['earth', 'moon', 'sky'] }).length, notFound: 1 },
    ]);
    expect(bridge.files.map((f) => f.url)).toEqual(['/sky/manifest.json', '/tiles/earth/globals/cloudCoverage.png', '/tiles/index.json']);
    bridge.remove();
    expect(scope.fetch).toBe(s.fetch);
  });
});
