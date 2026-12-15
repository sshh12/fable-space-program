/**
 * The render data of a body without a surface (planet-render; request lead-19, approved 2026-12-08). A body gets a
 * DECK because its definition says `surface: 'none'` and has `render.deck` (a $ref to render/<id>.deck.json, checked
 * by the definitions' loader); it gets RINGS because it has `BodyDef.rings` (the radii) and `render.rings`. Nothing
 * here names a body. Every problem is an error that names the file: a missing or malformed map is said, never drawn
 * as a grey ball.
 */
import type { BodyDef, DeckRenderDef, RingRenderDef } from '@/core/contracts/defs';
import type { RingPhotometry } from './rings';

/**
 * The deck's detail below its map (planet-render round 3, item 1; detail.ts): the deck data's `detail` section. Not
 * yet a field of the contract's DeckRenderDef (request lead-27 asks for it); the loader keeps the section as it keeps
 * every key that does not begin with '$', and `giantDataOf` checks it here.
 */
export interface DeckDetail {
  /** The finest scale (km) at which the map holds the planet's own structure (its source's resolution). */
  resolvedKm: number;
  /** The detail's amplitude over the map's local contrast at that scale. */
  gain: number;
  /** How far the coarsest octaves displace the map's own lookup, as a share of their scale (0: not at all). */
  warp: number;
  /** The noise volume's seed. */
  seed: number;
}

export type DeckData = DeckRenderDef & { detail: DeckDetail };
/** The rings' data with their photometry (round 3, item 3; rings.ts ringColours; request lead-27 asks for it in the contract). */
export type RingData = RingRenderDef & { photometry: RingPhotometry };
export type ZonalWindTable = DeckRenderDef['zonalWind'];
export type RingPhase = RingRenderDef['phase'];

export interface GiantData {
  deck: DeckData;
  rings: RingData | null;
}

/** One map of a `<id>.maps.json` descriptor (the planet bake's; docs/handoff/planet-bake.md section 1). */
export interface MapDescriptor {
  path: string;
  width: number;
  height: number;
  format: string;
  kind: 'equirect' | 'radial';
  /** equirect: 'north'; column 0 at this longitude (deg), planetocentric latitude, east-positive longitude. */
  rowZero?: string;
  columnZeroLonDeg?: number;
  latitude?: string;
  /** radial: the strip's inner and outer radius (km), column 0 at the inner one; alpha = 1 - exp(-tau). */
  innerKm?: number;
  outerKm?: number;
  columnZero?: string;
  alpha?: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The deck and rings of a body from its definition. Throws an Error that names the body's file. */
export function giantDataOf(def: BodyDef): GiantData {
  const deck = def.render.deck;
  if (!deck) throw new Error(`bodies/${def.id}.json: the body has surface 'none' and no render.deck: it has no deck`);
  const detail = (deck as { detail?: unknown }).detail;
  const file = `render/${def.id}.deck.json`;
  if (!isObject(detail)) throw new Error(`${file}: "detail" (the deck's detail below its map) is required`);
  const d = detail as unknown as DeckDetail;
  if (!finite(d.resolvedKm) || d.resolvedKm <= 0) throw new Error(`${file}: detail.resolvedKm must be a positive number (km)`);
  if (!finite(d.gain) || d.gain < 0) throw new Error(`${file}: detail.gain must be a number >= 0`);
  if (!finite(d.warp) || d.warp < 0 || d.warp > 2) throw new Error(`${file}: detail.warp must lie in [0, 2]`);
  if (!Number.isInteger(d.seed) || d.seed < 0) throw new Error(`${file}: detail.seed must be an integer >= 0`);
  const rings = def.render.rings;
  if (!rings) return { deck: { ...deck, detail: d }, rings: null };
  return { deck: { ...deck, detail: d }, rings: { ...rings, photometry: ringPhotometryOf(rings, `render/${def.id}.rings.json`) } };
}

/** The rings' `photometry` section (rings.ts RingPhotometry), checked. */
function ringPhotometryOf(rings: RingRenderDef, file: string): RingPhotometry {
  const p = (rings as { photometry?: unknown }).photometry;
  const fail = (what: string): never => {
    throw new Error(`${file}: photometry: ${what}`);
  };
  if (!isObject(p)) fail('the section is required (the rings\' I/F by region)');
  const ph = p as unknown as RingPhotometry;
  if (!finite(ph.phaseDeg) || !Array.isArray(ph.elevationsDeg) || ph.elevationsDeg.length === 0 || !ph.elevationsDeg.every((e) => finite(e) && e > 0 && e <= 90)) fail('phaseDeg and elevationsDeg (0..90) are required');
  if (!finite(ph.tauExponent) || ph.tauExponent < 0 || ph.tauExponent > 1) fail('tauExponent must lie in [0, 1]');
  if (!Array.isArray(ph.regions) || ph.regions.length === 0) fail('regions are required');
  for (const g of ph.regions) {
    if (typeof g.name !== 'string' || !finite(g.fromKm) || !finite(g.toKm) || !(g.toKm > g.fromKm)) fail('a region needs a name and fromKm < toKm');
    if (g.iF) {
      if (!Array.isArray(g.iF) || g.iF.length !== ph.elevationsDeg.length || !g.iF.every((v) => Array.isArray(v) && v.length === 3 && v.every((x) => finite(x) && x > 0 && x < 1))) fail(`region ${g.name}: iF must hold one I/F triple per elevation`);
    } else if (!g.scaleOf || typeof g.scaleOf.region !== 'string' || !finite(g.scaleOf.factor) || g.scaleOf.factor <= 0) fail(`region ${g.name}: iF or scaleOf is required`);
  }
  return ph;
}

/** One map of a descriptor file (`render/<id>.maps.json`, parsed JSON), checked for what the renderer relies on. */
export function mapOf(json: unknown, file: string, key: string, kind: MapDescriptor['kind']): MapDescriptor {
  const fail = (what: string): never => {
    throw new Error(`${file}: map "${key}": ${what}`);
  };
  if (!isObject(json) || !isObject(json['maps'])) fail('the descriptor has no "maps" section');
  const m = (json as { maps: Record<string, unknown> }).maps[key];
  if (!isObject(m)) fail('not in the descriptor');
  const d = m as unknown as MapDescriptor;
  if (typeof d.path !== 'string' || !finite(d.width) || !finite(d.height)) fail('path, width and height are required');
  if (d.kind !== kind) fail(`is a ${String(d.kind)} map, the renderer needs a ${kind} one`);
  if (kind === 'equirect') {
    if (d.rowZero !== 'north' || d.columnZeroLonDeg !== -180 || d.latitude !== 'planetocentric') fail('the renderer reads equirectangular maps with row 0 at the north pole, column 0 at -180 deg and planetocentric latitude');
  } else {
    if (!finite(d.innerKm) || !finite(d.outerKm) || !(d.outerKm > d.innerKm)) fail('a radial strip needs innerKm < outerKm');
    if (d.columnZero !== 'innerKm' || d.alpha !== 'normal opacity 1 - exp(-tau)') fail('the renderer reads a radial strip with column 0 at innerKm and alpha = normal opacity 1 - exp(-tau)');
  }
  return d;
}

/** The ring of a body that the strip describes: BodyDef.rings' entry, which must agree with the strip's radii (1 km). */
export function ringOf(def: BodyDef, strip: MapDescriptor, file: string): { innerRadius: number; outerRadius: number; opticalDepthScale: number } {
  const ring = def.rings?.[0];
  if (!ring) throw new Error(`${file}: rings are described for ${def.id}, whose definition has no rings`);
  if (Math.abs(ring.innerRadius - strip.innerKm! * 1000) > 1000 || Math.abs(ring.outerRadius - strip.outerKm! * 1000) > 1000) {
    throw new Error(`${file}: the strip spans ${strip.innerKm}..${strip.outerKm} km, the definition's ring ${ring.innerRadius / 1000}..${ring.outerRadius / 1000} km`);
  }
  return { innerRadius: ring.innerRadius, outerRadius: ring.outerRadius, opticalDepthScale: ring.opticalDepthScale };
}
