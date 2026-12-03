/**
 * Where a body's cloud coverage map is read from: the ONE place that decides between "this body has no cloud
 * map" and "the map could not be read".
 *
 * No clouds for the body (null) is said by DATA only:
 *   - the listing of the baked tile sets (`<tilesUrl>/index.json`) answers and does not name the body's set;
 *   - the set's manifest answers and names no global of that name.
 * Everything else is an ERROR WORD, thrown to the caller, who reports it: a manifest that does not answer OK (a
 * 404 included: the production page of 2026-12-03 served no `/tiles` at all, the old loader took the manifest's
 * 404 for "no clouds for this body", and the planet was drawn bare without a word), a manifest that is not JSON.
 */
import type { GlobalMapManifest, TileManifest } from '@/core/contracts/terrain';

export interface CoverageMapAddress {
  /** The address of the image. */
  url: string;
  /** The manifest's entry (its channels say how coverage and cloud top are stored). */
  global: GlobalMapManifest;
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** The baked tile sets the server lists, or null when it has no listing (the manifest then decides alone). */
export async function listBakedTileSets(fetchFn: FetchFn, tilesUrl: string): Promise<string[] | null> {
  const r = await fetchFn(`${tilesUrl}/index.json`, { cache: 'no-cache' });
  return r.ok ? ((await r.json()) as { tilesets: string[] }).tilesets : null;
}

/**
 * The address of the coverage map `mapName` of `tileset`; null when the data says the body has none (the module
 * comment); throws when the manifest cannot be read.
 */
export async function resolveCoverageMap(fetchFn: FetchFn, tilesUrl: string, tileset: string, mapName: string, baked: readonly string[] | null): Promise<CoverageMapAddress | null> {
  if (baked && !baked.includes(tileset)) return null;
  const base = `${tilesUrl}/${tileset}`;
  const res = await fetchFn(`${base}/manifest.json`);
  if (!res.ok) throw new Error(`${base}/manifest.json: HTTP ${res.status}${baked ? ' for a tile set the listing names' : ''}`);
  const manifest = (await res.json()) as TileManifest;
  const global = manifest.globals?.[mapName];
  if (!global) return null;
  return { url: `${base}/${global.path}`, global };
}
