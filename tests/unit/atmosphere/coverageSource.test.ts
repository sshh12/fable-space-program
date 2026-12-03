/**
 * The cloud layer's loader tells "this body has no cloud map" from "the map could not be read"
 * (src/render/atmosphere/coverageSource.ts; cold-start, item 2): a manifest's 404 is an error word. The
 * production page of 2026-12-03 served no /tiles, the old loader took the manifest's 404 for "no clouds", and
 * the planet was drawn bare without a word.
 */
import { describe, expect, it } from 'vitest';
import { listBakedTileSets, resolveCoverageMap } from '@/render/atmosphere/coverageSource';

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const manifest = { globals: { cloudCoverage: { path: 'globals/cloudCoverage.png', width: 8192, height: 4096, channels: ['coverage', 'cloudTop'], format: 'png' } } };

/** A server of the given answers by address; every address asked is recorded. */
const server = (answers: Record<string, () => Response>): { fetch: (input: string) => Promise<Response>; asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    fetch: async (input) => {
      asked.push(input);
      return (answers[input] ?? (() => new Response('not found', { status: 404 })))();
    },
  };
};

describe('the cloud coverage map: where it is read from', () => {
  it('names the image of a baked set whose manifest has the map', async () => {
    const s = server({ '/tiles/index.json': () => json({ tilesets: ['earth', 'moon'] }), '/tiles/earth/manifest.json': () => json(manifest) });
    const baked = await listBakedTileSets(s.fetch, '/tiles');
    const at = await resolveCoverageMap(s.fetch, '/tiles', 'earth', 'cloudCoverage', baked);
    expect(at).toEqual({ url: '/tiles/earth/globals/cloudCoverage.png', global: manifest.globals.cloudCoverage });
  });

  it('a set the listing does not name has no clouds, and its manifest is not asked for', async () => {
    const s = server({ '/tiles/index.json': () => json({ tilesets: ['earth'] }) });
    const baked = await listBakedTileSets(s.fetch, '/tiles');
    expect(await resolveCoverageMap(s.fetch, '/tiles', 'venus', 'cloudCoverage', baked)).toBeNull();
    expect(s.asked).toEqual(['/tiles/index.json']);
  });

  it('a manifest without that map means no clouds', async () => {
    const s = server({ '/tiles/moon/manifest.json': () => json({ globals: {} }) });
    expect(await resolveCoverageMap(s.fetch, '/tiles', 'moon', 'cloudCoverage', ['moon'])).toBeNull();
    const none = server({ '/tiles/moon/manifest.json': () => json({}) });
    expect(await resolveCoverageMap(none.fetch, '/tiles', 'moon', 'cloudCoverage', null)).toBeNull();
  });

  it("A MANIFEST'S 404 IS AN ERROR WORD, not 'no clouds': on a server with no listing and no /tiles", async () => {
    const s = server({});
    const baked = await listBakedTileSets(s.fetch, '/tiles');
    expect(baked).toBeNull();
    await expect(resolveCoverageMap(s.fetch, '/tiles', 'earth', 'cloudCoverage', baked)).rejects.toThrow('/tiles/earth/manifest.json: HTTP 404');
  });

  it('a manifest that does not answer for a set the listing names is an error, with the status', async () => {
    const s = server({ '/tiles/earth/manifest.json': () => new Response('busy', { status: 503 }) });
    await expect(resolveCoverageMap(s.fetch, '/tiles', 'earth', 'cloudCoverage', ['earth'])).rejects.toThrow('/tiles/earth/manifest.json: HTTP 503 for a tile set the listing names');
  });
});
