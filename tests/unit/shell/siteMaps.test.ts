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
/**
 * NEAR THE PADS (review 2, N12): the coast inside a square that holds every pad of the site with this margin is
 * traced again on cells of NEAR_CELL_M and thinned to NEAR_THIN_M (a line shorter than NEAR_MIN_LENGTH_M is a
 * pond or noise). The menu draws these lines once the camera is close (siteMap.ts `coastFor`).
 */
const NEAR_MARGIN_M = 8_000;
const NEAR_CELL_M = 40;
const NEAR_THIN_M = 12;
const NEAR_MIN_LENGTH_M = 800;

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
  const stored = (l: P[]): P[] => l.map(([e, north]) => toLatLon(e, north).map((v) => Math.round(v * 1e5) / 1e5) as P);
  const lines = contour(h, n, CELL_M)
    .filter((l) => lengthOf(l) >= MIN_LENGTH_M)
    .map((l) => thin(l, THIN_M));
  // NEAR THE PADS the coast is traced again on fine cells: a square about the first pad that holds every pad of
  // the site with NEAR_MARGIN_M to spare (from close, on the dive, the lines of the 500 m grid are straight segments).
  const half = Math.ceil((Math.max(...padsOf(site).map((p) => {
    const l = padLocationOf(site, p.id);
    return Math.max(Math.abs((l.latDeg - loc.latDeg) * DEG * radius), Math.abs((l.lonDeg - loc.lonDeg) * DEG * radius * Math.cos(loc.latDeg * DEG)));
  })) + NEAR_MARGIN_M) / 1000) * 1000;
  const nf = Math.round((2 * half) / NEAR_CELL_M) + 1;
  const hf = new Float32Array(nf * nf);
  for (let j = 0; j < nf; j++) {
    for (let i = 0; i < nf; i++) {
      const [lat, lon] = toLatLon((i - (nf - 1) / 2) * NEAR_CELL_M, (j - (nf - 1) / 2) * NEAR_CELL_M);
      hf[j * nf + i] = terrain.heightAt(site.bodyId, latLonToDir(lat * DEG, lon * DEG), 2 * NEAR_CELL_M);
    }
  }
  const fine = contour(hf, nf, NEAR_CELL_M)
    .filter((l) => lengthOf(l) >= NEAR_MIN_LENGTH_M)
    .map((l) => thin(l, NEAR_THIN_M));
  return { spanKm: SPAN_M / 1000, coast: lines.map(stored), near: { halfKm: half / 1000, coast: fine.map(stored), rest: lines.flatMap((l) => outside(l, half)).map(stored) } };
}

/**
 * The parts of a line that lie outside the square of half-side `half` about the centre, each ending ON the
 * square's edge where the line crosses it (the fine lines inside begin there).
 */
function outside(line: P[], half: number): P[][] {
  const inside = (p: P): boolean => Math.abs(p[0]) <= half && Math.abs(p[1]) <= half;
  /** Where the segment from `a` (outside) to `b` (inside) meets the square. */
  const edge = (a: P, b: P): P => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (inside([a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid])) hi = mid;
      else lo = mid;
    }
    return [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi];
  };
  const out: P[][] = [];
  let run: P[] = [];
  for (let k = 0; k < line.length; k++) {
    const p = line[k]!;
    if (!inside(p)) {
      if (run.length === 0 && k > 0) run.push(edge(p, line[k - 1]!));
      run.push(p);
    } else if (run.length > 0) {
      run.push(edge(line[k - 1]!, p));
      out.push(run);
      run = [];
    }
  }
  if (run.length > 1) out.push(run);
  return out.filter((r) => r.length > 1);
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
        $comment: `The coastline around each launch site, as [latitude, longitude] in degrees: the sea-level contour of the game's own terrain (heightAt on ${CELL_M} m cells, ${SPAN_M / 1000} km around the site's first pad, at full detail within ${DETAIL_M / 1000} km of it, thinned to ${THIN_M} m), and under "near" the same contour on ${NEAR_CELL_M} m cells thinned to ${NEAR_THIN_M} m inside a square that holds every pad of the site with ${NEAR_MARGIN_M / 1000} km to spare ("coast": the fine lines inside it; "rest": the map's own lines outside it), traced by tests/unit/shell/siteMaps.test.ts with SITE_MAPS_RECORD=1. Never edited by hand.`,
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
      // Near the pads: the fine coast, inside its square; outside it the map's own lines, none of them inside.
      // Per kilometre of coast the fine lines hold at least five times the points of the map's own (they bend
      // where the coast bends: from close they are a coast, not eight straight segments).
      const near = map!.near;
      expect(near, `${site.id}: the coast near the pads`).toBeDefined();
      const east = (lon: number): number => (lon - loc.lonDeg) * DEG * radius * Math.cos(loc.latDeg * DEG);
      const north = (lat: number): number => (lat - loc.latDeg) * DEG * radius;
      const half = near!.halfKm * 1000;
      const lengthKm = (ls: [number, number][][]): number => ls.reduce((s, l) => s + l.slice(1).reduce((t, p, k) => t + Math.hypot(east(p[1]) - east(l[k]![1]), north(p[0]) - north(l[k]![0])), 0), 0) / 1000;
      const count = (ls: [number, number][][]): number => ls.reduce((s, l) => s + l.length, 0);
      expect(near!.coast.length, `${site.id}: fine lines`).toBeGreaterThan(0);
      for (const line of near!.coast) for (const [lat, lon] of line) expect(Math.max(Math.abs(north(lat)), Math.abs(east(lon))), `${site.id}: a fine point outside its square`).toBeLessThanOrEqual(half + 2);
      for (const line of near!.rest) for (const [lat, lon] of line) expect(Math.max(Math.abs(north(lat)), Math.abs(east(lon))), `${site.id}: a far point inside the square`).toBeGreaterThanOrEqual(half - 2);
      const inSquare = map!.coast.map((l) => l.filter(([lat, lon]) => Math.max(Math.abs(north(lat)), Math.abs(east(lon))) <= half)).filter((l) => l.length > 1);
      expect(count(near!.coast) / lengthKm(near!.coast), `${site.id}: points a kilometre near the pads`).toBeGreaterThan(5 * (count(inSquare) / Math.max(1, lengthKm(inSquare))));
      expect(count(near!.coast) + count(near!.rest), `${site.id}: points drawn from close`).toBeLessThan(8000);
      // Every pad is inside the fine square.
      for (const pad of padsOf(site)) {
        const l = padLocationOf(site, pad.id);
        expect(Math.max(Math.abs(north(l.latDeg)), Math.abs(east(l.lonDeg))), `${site.id} ${pad.id}`).toBeLessThan(half);
      }
      // Every pad is inside the map's span (its marker stands on the map).
      for (const pad of padsOf(site)) {
        const l = padLocationOf(site, pad.id);
        expect(Math.abs((l.latDeg - loc.latDeg) * DEG * radius), `${site.id} ${pad.id}`).toBeLessThan(map!.spanKm * 1000);
      }
    }
  });
});
