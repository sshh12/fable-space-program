/**
 * The render data of a body without a surface (planet-render round 1). A body gets a DECK because its definition
 * says `surface: 'none'` and `render/<id>.deck.json` names a cloud-top map; it gets RINGS because that file has a
 * `rings` section (with `BodyDef.rings` for the radii). Nothing here names a body. Every problem is an error with
 * the file it is in: a missing or malformed map is said, never drawn as a grey ball.
 */
import type { BodyDef } from '@/core/contracts/defs';
import type { DeckPhotometry } from './photometry';

export interface ZonalWindTable {
  /** Latitude convention of the table ('planetographic' is converted on the body's ellipsoid). */
  latitude: 'planetographic' | 'planetocentric';
  latitudeDeg: number[];
  /** Eastward wind relative to the rotation model, m/s. */
  eastwardMps: number[];
}

export interface DeckData {
  /** Descriptor file under render/ and the map's key in it. */
  maps: string;
  map: string;
  zonalWind: ZonalWindTable;
  /** Period of the two-phase flow, hours of universe time. */
  flowPeriodHours: number;
  /** The brightness rule's data (photometry.ts): the published disc-centre I/F and the albedo's ceiling. */
  photometry: DeckPhotometry;
}

export interface RingPhase {
  /** Henyey-Greenstein asymmetry of the backward lobe (negative) and of the forward lobe (positive). */
  backwardG: number;
  forwardG: number;
  /** Share of the forward lobe (0..1). */
  forwardShare: number;
}

export interface RingData {
  maps: string;
  map: string;
  phase: RingPhase;
}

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

/** The deck file of a body (`render/<id>.deck.json`, parsed JSON). Throws an Error that names the file. */
export function parseGiantData(json: unknown, file: string): GiantData {
  const fail = (what: string): never => {
    throw new Error(`${file}: ${what}`);
  };
  if (!isObject(json)) fail('not an object');
  const j = json as Record<string, unknown>;
  const deck = j['deck'];
  if (!isObject(deck)) fail('no "deck" section');
  const d = deck as Record<string, unknown>;
  if (typeof d['maps'] !== 'string' || typeof d['map'] !== 'string') fail('deck.maps and deck.map must name a descriptor and a map in it');
  const wind = d['zonalWind'];
  if (!isObject(wind)) fail('no deck.zonalWind table');
  const w = wind as Record<string, unknown>;
  const lat = w['latitudeDeg'];
  const u = w['eastwardMps'];
  if (w['latitude'] !== 'planetographic' && w['latitude'] !== 'planetocentric') fail('deck.zonalWind.latitude must be "planetographic" or "planetocentric"');
  if (!Array.isArray(lat) || !Array.isArray(u) || lat.length < 2 || lat.length !== u.length || !lat.every(finite) || !u.every(finite)) fail('deck.zonalWind: latitudeDeg and eastwardMps must be equally long lists of numbers');
  const latitudes = lat as number[];
  if (latitudes[0] !== -90 || latitudes[latitudes.length - 1] !== 90) fail('deck.zonalWind.latitudeDeg must run from -90 to 90');
  for (let i = 1; i < latitudes.length; i++) if (!(latitudes[i]! > latitudes[i - 1]!)) fail('deck.zonalWind.latitudeDeg must increase');
  const winds = u as number[];
  if (winds[0] !== 0 || winds[winds.length - 1] !== 0) fail('deck.zonalWind: the wind must be 0 at the poles');
  const period = d['flowPeriodHours'];
  if (!finite(period) || period <= 0) fail('deck.flowPeriodHours must be a positive number');
  const ph = d['photometry'];
  if (!isObject(ph)) fail('no deck.photometry section');
  const pm = ph as Record<string, unknown>;
  const centreIF = pm['discCentreIF'];
  if (!Array.isArray(centreIF) || centreIF.length !== 3 || !centreIF.every((v) => finite(v) && v > 0 && v < 1)) fail('deck.photometry.discCentreIF must be three I/F values in (0, 1) (650, 550, 444 nm)');
  const knee = pm['albedoKnee'];
  const ceiling = pm['albedoCeiling'];
  if (!finite(knee) || !finite(ceiling) || !(knee > 0 && knee < ceiling && ceiling < 1)) fail('deck.photometry needs 0 < albedoKnee < albedoCeiling < 1');
  const photometry: DeckPhotometry = { discCentreIF: [...(centreIF as number[])] as [number, number, number], albedoKnee: knee as number, albedoCeiling: ceiling as number };
  let rings: RingData | null = null;
  const r = j['rings'];
  if (r !== undefined) {
    if (!isObject(r)) fail('"rings" must be an object');
    const rr = r as Record<string, unknown>;
    if (typeof rr['maps'] !== 'string' || typeof rr['map'] !== 'string') fail('rings.maps and rings.map must name a descriptor and a map in it');
    const p = rr['phase'];
    if (!isObject(p)) fail('no rings.phase');
    const ph = p as Record<string, unknown>;
    const bg = ph['backwardG'];
    const fg = ph['forwardG'];
    const fs = ph['forwardShare'];
    if (!finite(bg) || bg <= -1 || bg > 0) fail('rings.phase.backwardG must lie in (-1, 0]');
    if (!finite(fg) || fg < 0 || fg >= 1) fail('rings.phase.forwardG must lie in [0, 1)');
    if (!finite(fs) || fs < 0 || fs > 1) fail('rings.phase.forwardShare must lie in [0, 1]');
    rings = { maps: rr['maps'] as string, map: rr['map'] as string, phase: { backwardG: bg as number, forwardG: fg as number, forwardShare: fs as number } };
  }
  return {
    deck: { maps: d['maps'] as string, map: d['map'] as string, zonalWind: { latitude: w['latitude'] as ZonalWindTable['latitude'], latitudeDeg: latitudes, eastwardMps: winds }, flowPeriodHours: period as number, photometry },
    rings,
  };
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
