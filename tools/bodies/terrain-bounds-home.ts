/**
 * THE BOUND OF THE STABLE SURFACE ON THE HOME BODIES (the Earth and the Moon), for the lead's decision of
 * 2026-12-01: tools/bodies/terrain-bounds.ts proves tile sets of global levels held whole in memory; the home
 * bodies have 131,070 and 32,766 global tiles and sparse regional levels above them (the launch sites, the lunar
 * sites). This tool makes the same proof by STREAMING: one exhaustive pass over EVERY baked height tile of EVERY
 * level above the resident one, a tile at a time, each against the stable surface over its own footprint.
 *
 *   node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds-home.ts [--bodies earth,moon] [--max-level 5]
 *
 * What is proven (src/terrain/surfaceBounds.ts, facts 1 to 3): the stable surface of a home body is the surface of
 * its resident level R (3) alone; the ground at any band is a convex combination of the surfaces of the levels
 * from R up, global and sparse alike (the coverage weights of sparse levels are between 0 and 1), plus the
 * amplification. So the largest value, over every tile of every level above R, of (the tile's Bezier net - the net
 * of its level-R ancestor on the same cells) bounds (data ground - stable surface) everywhere. A tile nine levels
 * finer than R covers half a cell of its ancestor: the net of that half cell.
 *
 * NOT IN THE MEMORY OF A STORE, so the seams are not reconciled as at run time: a shared sample of two tiles of
 * different quanta may differ from its run-time value by half the coarser quantum (0.25 m). SEAM_ALLOWANCE (1 m)
 * covers it on both nets (0.25 m x the largest absolute weight sum of a control value, 1.78, twice).
 *
 * THE SEA. On a body with an ocean a craft meets the water where the ground is under sea level, and the altitude
 * above the stable surface is taken above the sea there. Per cell the proven bound is therefore
 * min(largest (ground - stable), largest ground - sea level) (the first where the stable surface is above the sea,
 * the second where it is under it; both are bounds of min(G - S, G - sea), which is what a craft can meet above
 * what the trigger measures from), and nothing where the cell lies under the sea. `raw` is the bound without the
 * sea (the seabed included), for the record.
 *
 * It writes tools/bodies/sources/terrain-bounds-home.json: per body the bound and its parts, the ten worst places
 * (the worst tile of each, at least a degree apart) with latitude, longitude, level and the height of the ground
 * there, the bound over each of the regions the original mission flies (REGIONS: from tests/mission's record of
 * the flight), and a table per level-6 tile (6 x 64 x 64, metres, rounded up) for a bound by region. It changes
 * nothing the provider answers: `stableSurfaceBound` stays null for the two bodies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TileRect } from '../../src/core/contracts/terrain';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import type { FaceId } from '../../src/core/geo/cubeSphere';
import { decodeTileFile } from '../../src/core/geo/tileCodec';
import { BodyTerrain, faceStDir } from '../../src/terrain/body';
import { createFsTileSource } from '../../src/terrain/fsTileSource';
import { amplificationBound, bezierNet, collisionQuadReach, NET_SIZE, slopeBound } from '../../src/terrain/surfaceBounds';
import { TileStore } from '../../src/terrain/tileStore';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RECORD = path.join(repoRoot, 'tools', 'bodies', 'sources', 'terrain-bounds-home.json');
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const DEG = Math.PI / 180;
/** What the unreconciled seams can add to a difference of two nets, m (the module comment). */
const SEAM_ALLOWANCE = 1;
/** The level of the table by region. */
const TABLE_LEVEL = 6;

interface Region {
  body: string;
  name: string;
  /** A disc (centre, radius km) or a box of latitude and longitude (degrees). */
  latDeg: number;
  lonDeg: number;
  radiusKm: number;
  box?: { lat0: number; lat1: number; lon0: number; lon1: number };
}
/**
 * Where the original mission flies below a few kilometres (tests/mission: the record of the flight; the scenario
 * lunar-direct): the pad at Ka Lae and the ascent to 6 km of altitude (4 km downrange at 15 km of altitude), the
 * landing site in Mare Tranquillitatis and the band its approach from a low-inclination orbit lies in, the
 * splashdown at 15.07 N 140.80 W.
 */
const REGIONS: Region[] = [
  { body: 'earth', name: 'launch: Ka Lae, 10 km about the pad (the ascent to 6 km of altitude)', latDeg: 18.987556, lonDeg: -155.603239, radiusKm: 10 },
  { body: 'earth', name: 'launch: Ka Lae, 30 km about the pad', latDeg: 18.987556, lonDeg: -155.603239, radiusKm: 30 },
  { body: 'earth', name: 'the island of Hawaii, 150 km about the pad', latDeg: 18.987556, lonDeg: -155.603239, radiusKm: 150 },
  { body: 'earth', name: 'splashdown: 30 km about 15.07 N 140.80 W', latDeg: 15.072, lonDeg: -140.803, radiusKm: 30 },
  { body: 'earth', name: 'splashdown: 300 km about 15.07 N 140.80 W', latDeg: 15.072, lonDeg: -140.803, radiusKm: 300 },
  { body: 'moon', name: 'landing: Mare Tranquillitatis, 10 km about the site', latDeg: 0.661471, lonDeg: 23.435999, radiusKm: 10 },
  { body: 'moon', name: 'landing: 100 km about the site', latDeg: 0.661471, lonDeg: 23.435999, radiusKm: 100 },
  { body: 'moon', name: 'approach: latitude -3 to 4.5, 20 degrees of longitude either side of the site', latDeg: 0.661471, lonDeg: 23.435999, radiusKm: 700, box: { lat0: -3, lat1: 4.5, lon0: 3.4, lon1: 43.5 } },
];

interface Place {
  bound: number;
  raw: number;
  level: number;
  face: number;
  x: number;
  y: number;
  latDeg: number;
  lonDeg: number;
  /** The highest ground of the cell the bound stands in, m above the reference radius. */
  ground: number;
}

async function main(): Promise<void> {
  const defs = await loadDefs(fsDefSource(path.join(repoRoot, 'data', 'defs')));
  const tiles = createFsTileSource(path.join(repoRoot, 'data', 'tiles'));
  const wanted = (arg('bodies') ?? 'earth,moon').split(',');
  const maxLevelArg = arg('max-level') === undefined ? Infinity : Number(arg('max-level'));
  const record: { description: string; bodies: Record<string, unknown> } = fs.existsSync(RECORD)
    ? (JSON.parse(fs.readFileSync(RECORD, 'utf8')) as { description: string; bodies: Record<string, unknown> })
    : { description: '', bodies: {} };
  record.description =
    'The proven bound of (ground - stable surface) on the home bodies (tools/bodies/terrain-bounds-home.ts: one streaming pass over every baked height tile of every level above the resident one, each against the stable surface over its own footprint). Metres. Nothing reads this at run time: stableSurfaceBound answers null for the two bodies until the lead decides.';
  const fine = new Float64Array(NET_SIZE * NET_SIZE);
  const coarse = new Float64Array(NET_SIZE * NET_SIZE);
  const diff = new Float64Array(NET_SIZE * NET_SIZE);

  for (const id of wanted) {
    const def = defs.bodies[id]!;
    const terrainDef = def.terrain!;
    const manifest = await tiles.manifest(terrainDef.tileset);
    const hl = manifest.layers['height']!;
    const g = hl.globalMaxLevel;
    const R = Math.min(g, manifest.residentHeightLevel, terrainDef.residentLevel ?? Infinity);
    const sparse = Object.keys(hl.coverage).map(Number);
    const top = Math.min(Math.max(g, ...sparse), maxLevelArg);
    const sea = def.ocean ? def.ocean.seaLevel : null;
    const radius = def.radius;
    const regions = REGIONS.filter((r) => r.body === id);
    const regionDir = regions.map((r) => ({ x: Math.cos(r.latDeg * DEG) * Math.cos(r.lonDeg * DEG), y: Math.cos(r.latDeg * DEG) * Math.sin(r.lonDeg * DEG), z: Math.sin(r.latDeg * DEG) }));
    const regionBest: (Place | null)[] = regions.map(() => null);
    const started = process.hrtime.bigint();

    const read = async (level: number, face: number, x: number, y: number): Promise<Float32Array> => {
      const file = await tiles.tile(terrainDef.tileset, 'height', { face: face as FaceId, level, x, y });
      if (!file) throw new Error(`${id}: height tile ${level}/${face}/${x}/${y} is missing`);
      const t = await decodeTileFile(file);
      if (t.kind !== 'height') throw new Error(`${id}: ${level}/${face}/${x}/${y} is no height tile`);
      return t.heights;
    };
    // the stable surface: every tile of the resident level, and the largest step of its nets (the slope across a collision quad)
    const stable = new Map<number, Float32Array>();
    const nR = 2 ** R;
    let step = 0;
    for (let face = 0; face < 6; face++) {
      for (let x = 0; x < nR; x++) {
        for (let y = 0; y < nR; y++) {
          const h = await read(R, face, x, y);
          stable.set((face * nR + x) * nR + y, h);
          bezierNet(h, 1, 0, 0, 0, 1, fine);
          for (let my = 0; my < NET_SIZE; my++) {
            const row = my * NET_SIZE;
            for (let mx = 0; mx < NET_SIZE; mx++) {
              const v = fine[row + mx]!;
              if (mx > 0 && Math.abs(v - fine[row + mx - 1]!) > step) step = Math.abs(v - fine[row + mx - 1]!);
              if (my > 0 && Math.abs(v - fine[row - NET_SIZE + mx]!) > step) step = Math.abs(v - fine[row - NET_SIZE + mx]!);
            }
          }
        }
      }
    }

    const nT = 2 ** TABLE_LEVEL;
    const table = new Float64Array(6 * nT * nT);
    const places: Place[] = [];
    let count = 0;
    let rawMax = -Infinity;
    const perLevel: { level: number; tiles: number; bound: number; raw: number }[] = [];
    for (let L = R + 1; L <= top; L++) {
      const n = 2 ** L;
      const rects: TileRect[] = L <= g ? [0, 1, 2, 3, 4, 5].map((face) => ({ face: face as FaceId, x0: 0, y0: 0, x1: n - 1, y1: n - 1 })) : (hl.coverage[String(L)] ?? []);
      const d = L - R;
      const per = 2 ** d;
      const cellAngle = (1.5 * (Math.PI / 2)) / (256 * n);
      const tileAngle = 256 * cellAngle;
      let levelBound = 0;
      let levelRaw = -Infinity;
      let levelTiles = 0;
      for (const rect of rects) {
        const face = rect.face;
        for (let x = rect.x0; x <= rect.x1; x++) {
          for (let y = rect.y0; y <= rect.y1; y++) {
            const h = await read(L, face, x, y);
            count++;
            levelTiles++;
            bezierNet(h, 1, 0, 0, 0, 1, fine);
            const ax = x >> d;
            const ay = y >> d;
            bezierNet(stable.get((face * nR + ax) * nR + ay)!, 1, 0, ((x - ax * per) * 256) / per, ((y - ay * per) * 256) / per, per, coarse);
            let maxDiff = -Infinity;
            let maxG = -Infinity;
            for (let k = 0; k < fine.length; k++) {
              const f = fine[k]!;
              const v = f - coarse[k]!;
              diff[k] = v;
              if (v > maxDiff) maxDiff = v;
              if (f > maxG) maxG = f;
            }
            if (maxDiff > rawMax) rawMax = maxDiff;
            if (maxDiff > levelRaw) levelRaw = maxDiff;
            const centre = faceStDir(face, -1 + (2 * (x + 0.5)) / n, -1 + (2 * (y + 0.5)) / n);
            const near: number[] = [];
            for (let r = 0; r < regions.length; r++) {
              const c = regionDir[r]!;
              const angle = Math.acos(Math.max(-1, Math.min(1, centre.x * c.x + centre.y * c.y + centre.z * c.z)));
              if (angle <= (regions[r]!.radiusKm * 1000) / radius + tileAngle) near.push(r);
            }
            const underSea = sea !== null && maxG <= sea;
            const cells = !underSea && (sea !== null || L < TABLE_LEVEL || near.length > 0);
            let bound = underSea ? 0 : Math.max(0, maxDiff);
            let at = { cx: 128, cy: 128, ground: maxG };
            if (cells) {
              bound = 0;
              for (let cy = 0; cy < 256; cy++) {
                for (let cx = 0; cx < 256; cx++) {
                  let dMax = -Infinity;
                  let gMax = -Infinity;
                  for (let j = 0; j < 4; j++) {
                    const row = (3 * cy + j) * NET_SIZE + 3 * cx;
                    for (let i = 0; i < 4; i++) {
                      const dv = diff[row + i]!;
                      if (dv > dMax) dMax = dv;
                      const gv = fine[row + i]!;
                      if (gv > gMax) gMax = gv;
                    }
                  }
                  const v = sea === null ? dMax : Math.min(dMax, gMax - sea);
                  if (!(v > 0)) continue;
                  if (v > bound) {
                    bound = v;
                    at = { cx, cy, ground: gMax };
                  }
                  if (L < TABLE_LEVEL) {
                    const tx = Math.floor((x + (cx + 0.5) / 256) * 2 ** (TABLE_LEVEL - L));
                    const ty = Math.floor((y + (cy + 0.5) / 256) * 2 ** (TABLE_LEVEL - L));
                    const ti = (face * nT + tx) * nT + ty;
                    if (v > table[ti]!) table[ti] = v;
                  }
                  if (near.length > 0) {
                    const p = faceStDir(face, -1 + (2 * (x + (cx + 0.5) / 256)) / n, -1 + (2 * (y + (cy + 0.5) / 256)) / n);
                    const lat = Math.asin(p.z) / DEG;
                    const lon = Math.atan2(p.y, p.x) / DEG;
                    for (const r of near) {
                      const reg = regions[r]!;
                      const c = regionDir[r]!;
                      const angle = Math.acos(Math.max(-1, Math.min(1, p.x * c.x + p.y * c.y + p.z * c.z)));
                      // a cell counts when any of it can lie in the region: its centre within the radius and a cell
                      const inside = reg.box
                        ? lat >= reg.box.lat0 - cellAngle / DEG && lat <= reg.box.lat1 + cellAngle / DEG && lon >= reg.box.lon0 - cellAngle / DEG && lon <= reg.box.lon1 + cellAngle / DEG
                        : angle <= (reg.radiusKm * 1000) / radius + cellAngle;
                      if (inside && (regionBest[r] === null || v > regionBest[r]!.bound)) regionBest[r] = { bound: v, raw: dMax, level: L, face, x, y, latDeg: lat, lonDeg: lon, ground: gMax };
                    }
                  }
                }
              }
            }
            if (L >= TABLE_LEVEL) {
              const ti = (face * nT + (x >> (L - TABLE_LEVEL))) * nT + (y >> (L - TABLE_LEVEL));
              if (bound > table[ti]!) table[ti] = bound;
            }
            if (bound > levelBound) levelBound = bound;
            const p = faceStDir(face, -1 + (2 * (x + (at.cx + 0.5) / 256)) / n, -1 + (2 * (y + (at.cy + 0.5) / 256)) / n);
            places.push({ bound, raw: maxDiff, level: L, face, x, y, latDeg: Math.asin(p.z) / DEG, lonDeg: Math.atan2(p.y, p.x) / DEG, ground: at.ground });
          }
        }
      }
      perLevel.push({ level: L, tiles: levelTiles, bound: Math.ceil(levelBound), raw: Math.ceil(levelRaw) });
      console.log(`${id} level ${L}: ${levelTiles} tiles, bound ${levelBound.toFixed(0)} m (raw ${levelRaw.toFixed(0)} m), ${(Number(process.hrtime.bigint() - started) / 1e9).toFixed(0)} s`);
    }

    // the amplification, the slope of the stable surface across a collision quad, the allowance for the seams
    const store = new TileStore(tiles, 1024 ** 3, null);
    const model = new BodyTerrain(def, manifest, store, Object.values(defs.sites), R).model;
    const amp = amplificationBound(def, g, model);
    const ampRegional = amplificationBound(def, Math.max(g, ...sparse), model);
    const quad = slopeBound(step, radius, R) * collisionQuadReach(radius, terrainDef.maxRenderLevel);
    places.sort((a, b) => b.bound - a.bound);
    const dataBound = places.length ? places[0]!.bound : 0;
    const total = (data: number, rise: number): number => Math.ceil(data + SEAM_ALLOWANCE + rise + quad);
    const worst: Place[] = [];
    for (const p of places) {
      if (worst.length >= 10) break;
      const dir = { x: Math.cos(p.latDeg * DEG) * Math.cos(p.lonDeg * DEG), y: Math.cos(p.latDeg * DEG) * Math.sin(p.lonDeg * DEG), z: Math.sin(p.latDeg * DEG) };
      const apart = worst.every((w) => {
        const wd = { x: Math.cos(w.latDeg * DEG) * Math.cos(w.lonDeg * DEG), y: Math.cos(w.latDeg * DEG) * Math.sin(w.lonDeg * DEG), z: Math.sin(w.latDeg * DEG) };
        return Math.acos(Math.max(-1, Math.min(1, dir.x * wd.x + dir.y * wd.y + dir.z * wd.z))) > DEG;
      });
      if (apart) worst.push(p);
    }
    const round = (p: Place): Place => ({ ...p, bound: Math.ceil(p.bound), raw: Math.ceil(p.raw), latDeg: Math.round(p.latDeg * 1000) / 1000, lonDeg: Math.round(p.lonDeg * 1000) / 1000, ground: Math.round(p.ground) });
    const tableOver = (limit: number): number => table.reduce((c, v) => c + (total(v, amp.rise) > limit ? 1 : 0), 0);
    record.bodies[id] = {
      tileset: terrainDef.tileset,
      contentHash: manifest.contentHash,
      residentLevel: R,
      levels: `${R + 1}..${top}${top < Math.max(g, ...sparse) ? ' (CUT SHORT by --max-level: not a proof)' : ''}`,
      tiles: count,
      perLevel,
      seaLevel: sea,
      dataBound: Math.ceil(dataBound),
      rawDataBound: Math.ceil(rawMax),
      seamAllowance: SEAM_ALLOWANCE,
      amplification: { rise: Math.ceil(amp.rise), basis: amp.basis, riseInsideTheFinestRegionalLevel: Math.ceil(ampRegional.rise) },
      quadTerm: Math.ceil(quad * 100) / 100,
      bound: total(dataBound, amp.rise),
      worst: worst.map(round),
      regions: regions.map((r, i) => ({
        name: r.name,
        dataBound: regionBest[i] ? Math.ceil(regionBest[i]!.bound) : 0,
        bound: total(regionBest[i] ? regionBest[i]!.bound : 0, amp.rise),
        boundWithRegionalAmplification: total(regionBest[i] ? regionBest[i]!.bound : 0, ampRegional.rise),
        at: regionBest[i] ? round(regionBest[i]!) : null,
      })),
      table: { level: TABLE_LEVEL, note: 'data bound per tile of this level, m, rounded up: index (face * 64 + x) * 64 + y; add the seam allowance, the amplification and the quad term', tilesOver1200m: tableOver(1200), tilesOver2000m: tableOver(2000), of: table.length, data: Array.from(table, (v) => Math.ceil(v)) },
    };
    const b = record.bodies[id] as { bound: number; dataBound: number; rawDataBound: number };
    console.log(`${id}: ${count} tiles, levels ${R + 1}..${top}; data ${b.dataBound} m (raw ${b.rawDataBound} m) + seams ${SEAM_ALLOWANCE} + amplification ${Math.ceil(amp.rise)} (${Math.ceil(ampRegional.rise)} inside the finest regional level) + quad ${quad.toFixed(2)} = BOUND ${b.bound} m`);
    for (const p of worst) console.log(`  worst: ${Math.ceil(p.bound)} m at lat ${p.latDeg.toFixed(3)} lon ${p.lonDeg.toFixed(3)}, level ${p.level} tile ${p.face}/${p.x}/${p.y}, ground ${p.ground.toFixed(0)} m`);
    regions.forEach((r, i) => {
      const best = regionBest[i];
      console.log(`  region "${r.name}": data ${best ? Math.ceil(best.bound) : 0} m -> bound ${total(best ? best.bound : 0, amp.rise)} m (${total(best ? best.bound : 0, ampRegional.rise)} m with the regional amplification)${best ? `, at lat ${best.latDeg.toFixed(3)} lon ${best.lonDeg.toFixed(3)} level ${best.level}, ground ${best.ground.toFixed(0)} m` : ''}`);
    });
    console.log(`  table of level ${TABLE_LEVEL}: ${tableOver(1200)} of ${table.length} tiles over 1,200 m, ${tableOver(2000)} over 2,000 m`);
    fs.writeFileSync(RECORD, `${JSON.stringify(record)}\n`);
  }
  console.log(`wrote ${path.relative(repoRoot, RECORD)}`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
