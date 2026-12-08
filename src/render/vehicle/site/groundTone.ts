/**
 * The ground's tone of a launch site's region (fleet-pads, the lead's item of 2026-12-08: Madrakah's pads stood
 * on Ka Lae's basalt). A site's earthworks are its STONE - the stone field round the mount and its pads, the roads'
 * shoulders, the berms, the vehicles' tracks, the crawlerway, the tank farms' stone pads: the materials of
 * `STONE_MATERIALS`, the gravel texture under a tint - and the stone is what the ground of the place is made of.
 * The terrain states it: a region of a body whose ground has a material table of its own (the terrain's set.json
 * `regions`, src/render/terrain/materials.ts `MaterialRegionTable`) gives the albedo of a launch site's compacted
 * gravel there (`gravelAlbedo`, linear rgb). A site inside such a region draws its stone at that albedo on
 * average; a site on the body's own ground (no table: Ka Lae) keeps the materials as they are. Concrete,
 * asphalt and steel are not the ground's and stay as they are everywhere.
 */
import type { PbrMaterialDef } from '@/core/contracts/render';
import type { Vec3Tuple } from '@/core/math';
import { GRAVEL_ALBEDO_MEAN, STONE_MATERIALS } from '../materials';

/**
 * What a site reads of a terrain material set's set.json: its region tables' points and gravel albedos (the
 * terrain's `MaterialSetManifest.regions`, `MaterialRegionTable`; this package may not import the terrain's code).
 */
export interface MaterialSetRegions {
  regions?: { id: string; latDeg: number; lonDeg: number; gravelAlbedo: [number, number, number] }[];
}

/**
 * How far from a region table's point (its region's centre: the imagery's regional rectangles are the bake's
 * discs of 100 km about it, data/defs/regions) a site takes that table, km.
 */
export const REGION_TABLE_REACH_KM = 150;

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance between two points of a body, km at the Earth's mean radius (a nearness test only). */
function distanceKm(lat0: number, lon0: number, lat1: number, lon1: number): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat1 - lat0) * r) / 2) ** 2 + Math.cos(lat0 * r) * Math.cos(lat1 * r) * Math.sin(((lon1 - lon0) * r) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The albedo of a launch site's compacted gravel at (latDeg, lonDeg) by the set's region tables, or null (the body's own ground). */
export function regionGravelAlbedo(manifest: MaterialSetRegions, latDeg: number, lonDeg: number): Vec3Tuple | null {
  let best: { d: number; albedo: Vec3Tuple } | null = null;
  for (const t of manifest.regions ?? []) {
    const d = distanceKm(latDeg, lonDeg, t.latDeg, t.lonDeg);
    if (d <= REGION_TABLE_REACH_KM && (!best || d < best.d)) best = { d, albedo: [t.gravelAlbedo[0], t.gravelAlbedo[1], t.gravelAlbedo[2]] };
  }
  return best?.albedo ?? null;
}

/**
 * A material of a site's model in the ground's tone: a stone material's tint so that its gravel texture averages
 * the region's gravel albedo (the texture's mean, `GRAVEL_ALBEDO_MEAN`, times the tint); every other material, and
 * every material where there is no tone, the same object.
 */
export function inGroundTone(def: PbrMaterialDef, tone: Vec3Tuple | null): PbrMaterialDef {
  if (!tone || !(STONE_MATERIALS as readonly string[]).includes(def.name)) return def;
  return { ...def, baseColor: [tone[0] / GRAVEL_ALBEDO_MEAN[0], tone[1] / GRAVEL_ALBEDO_MEAN[1], tone[2] / GRAVEL_ALBEDO_MEAN[2]] };
}
