/**
 * THE DEFINITIONS ASKED FOR AHEAD (src/app/defsAhead.ts): every listed file is in flight as soon as the listing is
 * known, each asked for once; the loader's reads are answered from those requests with their own errors; and
 * `definitionsAhead` asks at once, before anyone reads.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { definitionsAhead, prefetchedDefSource } from '@/app/defsAhead';
import type { DefSource } from '@/core/defs/loader';

afterEach(() => vi.unstubAllGlobals());

function countedSource(files: Record<string, unknown>, failing: string[] = []): { source: DefSource; lists: number; reads: string[] } {
  const state = { lists: 0, reads: [] as string[] };
  const source: DefSource = {
    list: async () => {
      state.lists++;
      return Object.keys(files);
    },
    read: async (path) => {
      state.reads.push(path);
      if (failing.includes(path)) throw new Error(`defs ${path}: HTTP 500`);
      return files[path];
    },
  };
  return Object.assign(state, { source });
}

describe('prefetchedDefSource', () => {
  it('asks for every listed file when the listing is known, once each, and answers the reads from those requests', async () => {
    const c = countedSource({ 'bodies/earth.json': { id: 'earth' }, 'sites/cape.json': { id: 'cape' }, 'rules/default.json': { v: 1 } });
    const ahead = prefetchedDefSource(c.source);
    expect(await ahead.list()).toEqual(['bodies/earth.json', 'sites/cape.json', 'rules/default.json']);
    // All three are in flight before any read of the loader.
    expect(c.reads).toEqual(['bodies/earth.json', 'sites/cape.json', 'rules/default.json']);
    expect(await ahead.read('sites/cape.json')).toEqual({ id: 'cape' });
    expect(await ahead.read('bodies/earth.json')).toEqual({ id: 'earth' });
    // A second listing is the first one; nothing is read twice.
    await ahead.list();
    expect(c.lists).toBe(1);
    expect(c.reads).toHaveLength(3);
  });

  it('a file that fails rejects the read that asks for it, with its own word; the others are answered', async () => {
    const c = countedSource({ 'a.json': 1, 'b.json': 2 }, ['a.json']);
    const ahead = prefetchedDefSource(c.source);
    await ahead.list();
    await expect(ahead.read('a.json')).rejects.toThrow('defs a.json: HTTP 500');
    expect(await ahead.read('b.json')).toBe(2);
  });

  it('with `after`: the listing is asked for at once, the files only when `after` has settled - whichever way', async () => {
    const c = countedSource({ 'a.json': 1, 'b.json': 2 });
    let release: () => void = () => undefined;
    const ahead = prefetchedDefSource(c.source, new Promise<void>((resolve) => (release = resolve)));
    const listing = ahead.list();
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(c.lists).toBe(1);
    expect(c.reads).toEqual([]);
    release();
    expect(await listing).toEqual(['a.json', 'b.json']);
    expect(c.reads).toEqual(['a.json', 'b.json']);
    // What is waited for failed: the files are asked for all the same.
    const d = countedSource({ 'a.json': 1 });
    const behind = prefetchedDefSource(d.source, Promise.reject(new Error('no endpoint document')));
    await behind.list();
    expect(d.reads).toEqual(['a.json']);
  });

  it('a path the listing does not name goes to the source as it is', async () => {
    const c = countedSource({ 'a.json': 1 });
    const ahead = prefetchedDefSource(c.source);
    await ahead.list();
    expect(await ahead.read('missing.json')).toBeUndefined();
    expect(c.reads).toEqual(['a.json', 'missing.json']);
  });
});

describe('definitionsAhead', () => {
  it('asks for the listing and every listed file at once, before anything reads', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      const body = url.endsWith('/index.json') ? { files: ['bodies/earth.json', 'vehicles/stack.json'] } : { from: url };
      return { ok: true, status: 200, json: async () => body };
    });
    const source = definitionsAhead('/defs');
    // (Nobody has called `list` or `read`: the requests are the module's own.)
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(asked).toEqual(['/defs/index.json', '/defs/bodies/earth.json', '/defs/vehicles/stack.json']);
    expect(await source.read('vehicles/stack.json')).toEqual({ from: '/defs/vehicles/stack.json' });
    expect(asked).toHaveLength(3);
  });

  it('a listing that cannot be read is the reader\'s error, not an unhandled rejection', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    const source = definitionsAhead('/defs');
    await expect(source.list()).rejects.toThrow('defs index: HTTP 404');
  });
});
