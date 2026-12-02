/**
 * The wall map of a launch site (lead decision of the fourth round): while a site's sun is down the globe behind
 * the pad screen is dark, and the menu draws what a mission-control wall map would: the coastline around the site
 * as thin lines in the palette, under the pads' markers and names. The lines are DATA
 * (`visuals/menu/siteMaps`: the sea-level contour of the game's own terrain, traced by
 * tests/unit/shell/siteMaps.test.ts); this module reads them and turns them into an SVG path through the host's
 * projection, so the drawing lies on the live globe to the pixel and moves with the camera.
 */

/** The section of the library that holds the site maps (data/defs/visuals/menu/siteMaps.json). */
export const SITE_MAPS_SECTION = 'visuals/menu/siteMaps';

export interface SiteMap {
  /** How far the map reaches from the site's first pad, km. */
  spanKm: number;
  /** The coastline: lines of [latitude, longitude], deg. */
  coast: [number, number][][];
}

export interface SiteMapsFile {
  $comment?: string;
  sites: Record<string, SiteMap>;
}

/** The map of a site, or null when the library has none for it. */
export function siteMapOf(sections: Record<string, unknown>, siteId: string): SiteMap | null {
  const file = sections[SITE_MAPS_SECTION] as SiteMapsFile | undefined;
  const map = file?.sites?.[siteId];
  return map && Array.isArray(map.coast) ? map : null;
}

/**
 * The SVG path of the map's lines, each point through `project` (screen px, or null when the point is not in
 * view: the line breaks there), relative to `origin`. Coordinates are rounded to a tenth of a pixel.
 */
export function mapPath(map: SiteMap, project: (latDeg: number, lonDeg: number) => { x: number; y: number } | null, origin: { x: number; y: number }): string {
  const out: string[] = [];
  const n = (v: number): string => (Math.round(v * 10) / 10).toString();
  for (const line of map.coast) {
    let pen = false;
    for (const [lat, lon] of line) {
      const p = project(lat, lon);
      if (!p) {
        pen = false;
        continue;
      }
      out.push(`${pen ? 'L' : 'M'}${n(p.x - origin.x)} ${n(p.y - origin.y)}`);
      pen = true;
    }
  }
  return out.join('');
}

/**
 * How much of the wall map shows, 0..1, by the sun's elevation at the site: nothing by day (the globe shows its
 * own coast), all of it once the sun is `fullBelowDeg` under the horizon.
 */
export function mapWeight(sunElevationDeg: number, fromDeg = -1, fullBelowDeg = -8): number {
  const t = (fromDeg - sunElevationDeg) / (fromDeg - fullBelowDeg);
  return Math.min(1, Math.max(0, t));
}

/**
 * The map as a small picture of its own (a site card by night): the lines in a box of `width` x `height` px, north
 * up, `spanKm` from the centre to the nearer edge, about the site's first pad at (`latDeg`, `lonDeg`) on a body of
 * `radius` m; and where a pad of the site is in that box.
 */
export function miniMap(map: SiteMap, centre: { latDeg: number; lonDeg: number }, radius: number, width: number, height: number): { path: string; place(latDeg: number, lonDeg: number): { x: number; y: number } } {
  const DEG = Math.PI / 180;
  const scale = Math.min(width, height) / 2 / (map.spanKm * 1000);
  const place = (latDeg: number, lonDeg: number): { x: number; y: number } => ({
    x: width / 2 + (lonDeg - centre.lonDeg) * DEG * radius * Math.cos(centre.latDeg * DEG) * scale,
    y: height / 2 - (latDeg - centre.latDeg) * DEG * radius * scale,
  });
  return { path: mapPath(map, (lat, lon) => place(lat, lon), { x: 0, y: 0 }), place };
}
