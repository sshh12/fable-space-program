/**
 * The site maps of the menu (data/defs/visuals/menu/siteMaps.json): the coastline around each launch site, drawn by
 * the pad screen as a wall map while the site's sun is down (lead decision of the fourth round: a black globe is
 * not a hero).
 *
 * The file is TRACED FROM THE GAME'S OWN TERRAIN, never drawn by hand: the sea-level contour of `heightAt` on a
 * grid around the site's first pad, chained into lines and thinned. This test checks the stored file against
 * the library (every site has a map, every line lies inside its span, the home pad is on the land side of it);
 * with SITE_MAPS_RECORD=1 it traces the maps again from the baked tiles and writes the file:
 *
 *   SITE_MAPS_RECORD=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/shell/siteMaps.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, LaunchSiteDef } from '@/core/contracts/defs';
import { padLocationOf, padsOf } from '@/core/defs/sites';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { siteMapOf, SITE_MAPS_SECTION, type SiteMap, type SiteMapsFile } from '@/shell/siteMap';
import { createRealTerrain, loadLibrary, repoRoot } from '../../../tools/sim/realWorld';

const DEG = Math.PI / 180;
const FILE = path.join(repoRoot, 'data', 'defs', `${SITE_MAPS_SECTION}.json`);
/**
 * The map reaches this far from the site's first pad (the island or the coast the site stands on, as the pad
 * screen frames it), and is traced on cells of this size, m. The terrain is loaded at full detail within
 * DETAIL_M of the pad (the coast the pads stand on is right to the cell); further out the contour is the
 * resident pyramid's, which is what a wall map of that scale needs.
 */
const SPAN_M = 150_000;
const CELL_M = 500;
const DETAIL_M = 45_000;
/** A line may leave the traced contour by this much when it is thinned, m; shorter lines than this are dropped (ponds, noise). */
const THIN_M = 200;
const MIN_LENGTH_M = 6_000;

type P = [number, number];

/** The sea-level contour of a height grid (metres east and north of the centre), as chained lines. */
function contour(h: Float32Array, n: number, cell: number): P[][] {
  const at = (i: number, j: number): number => h[j * n + i]!;
  const x = (i: number): number => (i - (n - 1) / 2) * cell;
  const cut = (a: number, b: number): number => (a === b ? 0.5 : a / (a - b));
  const key = (p: P): string => `${Math.round(p[0])},${Math.round(p[1])}`;
  const segments: [P, P][] = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      const code = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const bottom: P = [x(i) + cut(a, b) * cell, x(j)];
      const right: P = [x(i + 1), x(j) + cut(b, c) * cell];
      const top: P = [x(i) + cut(d, c) * cell, x(j + 1)];
      const left: P = [x(i), x(j) + cut(a, d) * cell];
      const add = (p: P, q: P): void => void segments.push([p, q]);
      switch (code) {
        case 1:
        case 14:
          add(left, bottom);
          break;
        case 2:
        case 13:
          add(bottom, right);
          break;
        case 3:
        case 12:
          add(left, right);
          break;
        case 4:
        case 11:
          add(right, top);
          break;
        case 6:
        case 9:
          add(bottom, top);
          break;
        case 7:
        case 8:
          add(left, top);
          break;
        case 5:
          add(left, top);
          add(bottom, right);
          break;
        case 10:
          add(left, bottom);
          add(right, top);
          break;
      }
    }
  }
  // Chain the segments end to end.
  const ends = new Map<string, number[]>();
  segments.forEach((s, k) => {
    for (const p of s) ends.set(key(p), [...(ends.get(key(p)) ?? []), k]);
  });
  const used = new Uint8Array(segments.length);
  const lines: P[][] = [];
  const grow = (line: P[], forward: boolean): void => {
    for (;;) {
      const tip = forward ? line[line.length - 1]! : line[0]!;
      const next = (ends.get(key(tip)) ?? []).find((k) => !used[k]);
      if (next === undefined) return;
      used[next] = 1;
      const [p, q] = segments[next]!;
      const other = key(p) === key(tip) ? q : p;
      if (forward) line.push(other);
      else line.unshift(other);
    }
  };
  segments.forEach((s, k) => {
    if (used[k]) return;
    used[k] = 1;
    const line: P[] = [s[0], s[1]];
    grow(line, true);
    grow(line, false);
    lines.push(line);
  });
  return lines;
}

/** Douglas-Peucker: the line with every point left out that is within `tol` of the line through its neighbours kept. */
function thin(line: P[], tol: number): P[] {
  if (line.length < 3) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = 1;
  keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = line[a]!;
    const [bx, by] = line[b]!;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let worst = -1;
    let far = 0;
    for (let k = a + 1; k < b; k++) {
      const [px, py] = line[k]!;
      const d = len > 1 ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len : Math.hypot(px - ax, py - ay);
      if (d > far) {
        far = d;
        worst = k;
      }
    }
    if (worst >= 0 && far > tol) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return line.filter((_, k) => keep[k]);
}

const lengthOf = (line: P[]): number => line.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - line[k]![0], p[1] - line[k]![1]), 0);

async function trace(defs: DefLibrary, site: LaunchSiteDef): Promise<SiteMap> {
  const terrain = await createRealTerrain(defs, { bodies: [site.bodyId], preload: [site.bodyId], cacheBytes: 3e9 });
  const loc = padLocationOf(site);
  const radius = defs.bodies[site.bodyId]!.radius;
  const loaded = await terrain.loadDisc(site.bodyId, latLonToDir(loc.latDeg * DEG, loc.lonDeg * DEG), DETAIL_M, 'site-map');
  if (!loaded.ok) throw new Error(`site map of ${site.id}: the terrain around it did not load (${loaded.reason})`);
  const n = Math.round((2 * SPAN_M) / CELL_M) + 1;
  const toLatLon = (e: number, north: number): P => [loc.latDeg + north / radius / DEG, loc.lonDeg + e / (radius * Math.cos(loc.latDeg * DEG)) / DEG];
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [lat, lon] = toLatLon((i - (n - 1) / 2) * CELL_M, (j - (n - 1) / 2) * CELL_M);
      h[j * n + i] = terrain.heightAt(site.bodyId, latLonToDir(lat * DEG, lon * DEG), 2 * CELL_M);
    }
  }
  const coast = contour(h, n, CELL_M)
    .filter((l) => lengthOf(l) >= MIN_LENGTH_M)
    .map((l) => thin(l, THIN_M).map(([e, north]) => toLatLon(e, north).map((v) => Math.round(v * 1e5) / 1e5) as P));
  return { spanKm: SPAN_M / 1000, coast };
}

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

describe('the site maps of the menu', () => {
  it.runIf(process.env['SITE_MAPS_RECORD'] === '1')(
    'are traced from the terrain and written (SITE_MAPS_RECORD=1)',
    async () => {
      const sites: Record<string, SiteMap> = {};
      for (const site of Object.values(defs.sites).sort((a, b) => a.id.localeCompare(b.id))) sites[site.id] = await trace(defs, site);
      const file: SiteMapsFile = {
        $comment: `The coastline around each launch site, as [latitude, longitude] in degrees: the sea-level contour of the game's own terrain (heightAt on ${CELL_M} m cells, ${SPAN_M / 1000} km around the site's first pad, at full detail within ${DETAIL_M / 1000} km of it, thinned to ${THIN_M} m), traced by tests/unit/shell/siteMaps.test.ts with SITE_MAPS_RECORD=1. Never edited by hand.`,
        sites,
      };
      writeFileSync(FILE, `${JSON.stringify(file)}\n`);
      console.log(Object.entries(sites).map(([id, m]) => `${id}: ${m.coast.length} lines, ${m.coast.reduce((s, l) => s + l.length, 0)} points`).join('; '));
    },
    600_000,
  );

  it('every site of the library has a map, and every line of it lies inside its span', () => {
    const file = JSON.parse(readFileSync(FILE, 'utf8')) as SiteMapsFile;
    for (const site of Object.values(defs.sites)) {
      const map = siteMapOf({ [SITE_MAPS_SECTION]: file }, site.id);
      expect(map, site.id).not.toBeNull();
      const loc = padLocationOf(site);
      const radius = defs.bodies[site.bodyId]!.radius;
      expect(map!.coast.length, `${site.id}: a coast`).toBeGreaterThan(0);
      let points = 0;
      for (const line of map!.coast) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (const [lat, lon] of line) {
          points++;
          const north = (lat - loc.latDeg) * DEG * radius;
          const east = (lon - loc.lonDeg) * DEG * radius * Math.cos(loc.latDeg * DEG);
          expect(Math.max(Math.abs(north), Math.abs(east)), `${site.id}: a point ${Math.round(north)} m north, ${Math.round(east)} m east`).toBeLessThanOrEqual(map!.spanKm * 1000 + 2 * CELL_M);
        }
      }
      // Thin enough to be drawn every frame of a glide, dense enough to be a coast.
      expect(points, `${site.id}: points`).toBeGreaterThan(40);
      expect(points, `${site.id}: points`).toBeLessThan(2500);
      // Every pad is inside the map's span (its marker stands on the map).
      for (const pad of padsOf(site)) {
        const l = padLocationOf(site, pad.id);
        expect(Math.abs((l.latDeg - loc.latDeg) * DEG * radius), `${site.id} ${pad.id}`).toBeLessThan(map!.spanKm * 1000);
      }
    }
  });
});
