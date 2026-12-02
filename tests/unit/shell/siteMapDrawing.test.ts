/**
 * What makes the wall map of a site a map (src/shell/siteMap.ts): the graticule that frames its coast, the names
 * of its crossings, and the scale bar's round lengths.
 */
import { describe, expect, it } from 'vitest';
import { degreeLabel, graticuleOf, MAP_DAY_WEIGHT, mapLook, mapPath, scaleBar, type SiteMap } from '@/shell/siteMap';

const island: SiteMap = {
  spanKm: 150,
  coast: [
    [
      [18.91, -155.68],
      [19.5, -156.05],
      [20.27, -155.85],
      [19.73, -154.81],
      [18.91, -155.68],
    ],
  ],
};

describe('the graticule of a wall map', () => {
  it('frames the coast with the whole degrees around it, and names every crossing', () => {
    const g = graticuleOf(island);
    // Parallels 18..21 and meridians -157..-154: four of each, and their sixteen crossings.
    expect(g.lines).toHaveLength(8);
    expect(g.crossings).toHaveLength(16);
    const parallels = g.lines.filter((l) => l.every((p) => p[0] === l[0]![0]));
    expect(parallels.map((l) => l[0]![0])).toEqual([18, 19, 20, 21]);
    // Every line runs the whole frame, sampled finely enough for a projection to bend it.
    for (const l of parallels) {
      expect(l[0]![1]).toBe(-157);
      expect(l[l.length - 1]![1]).toBe(-154);
      for (let i = 1; i < l.length; i++) expect(l[i]![1] - l[i - 1]![1]).toBeCloseTo(0.25, 9);
    }
    expect(g.crossings.map((c) => c.label)).toContain('19° N 156° W');
    // The coast is inside the frame.
    for (const [lat, lon] of island.coast[0]!) {
      expect(lat).toBeGreaterThanOrEqual(18);
      expect(lat).toBeLessThanOrEqual(21);
      expect(lon).toBeGreaterThanOrEqual(-157);
      expect(lon).toBeLessThanOrEqual(-154);
    }
  });

  it('draws through the same projection as the coast: a point out of view breaks the line', () => {
    const g = graticuleOf(island);
    const d = mapPath({ spanKm: island.spanKm, coast: g.lines }, (lat, lon) => (lon < -156.5 ? null : { x: (lon + 157) * 100, y: (21 - lat) * 100 }), { x: 0, y: 0 });
    // Eight lines; the western meridian (-157) is out of view altogether, and each parallel starts where it comes into view.
    expect(d.match(/M/g)).toHaveLength(7);
    expect(d.startsWith('M50 300')).toBe(true);
  });

  it('a map without a coast has no graticule, and a finer step gives a finer frame', () => {
    expect(graticuleOf({ spanKm: 10, coast: [] })).toEqual({ lines: [], crossings: [] });
    const fine = graticuleOf(island, 0.5, 0.25);
    expect(fine.crossings.length).toBeGreaterThan(16);
    expect(fine.crossings.map((c) => c.label)).toContain('19.5° N 155.5° W');
  });

  it('names a place as a map does', () => {
    expect(degreeLabel(19, -156)).toBe('19° N 156° W');
    expect(degreeLabel(-33, 151)).toBe('33° S 151° E');
    expect(degreeLabel(0, 0)).toBe('0° 0°');
    expect(degreeLabel(19.5, 57.25)).toBe('19.5° N 57.25° E');
  });
});

describe('the scale bar', () => {
  const plain = (s: string): string => s.replace(/ /g, ' ');

  it('is the longest round length that fits, in kilometres or in metres', () => {
    // The site from above at 1080p: about 3 px a kilometre, a bar of at most 220 px.
    const site = scaleBar(3.1, 220)!;
    expect(plain(site.label)).toBe('50 km');
    expect(site.px).toBeCloseTo(155, 6);
    // From orbit, and close to the pad.
    expect(plain(scaleBar(0.12, 220)!.label)).toBe('1000 km');
    expect(plain(scaleBar(0.12, 220, (x) => x.toLocaleString('en-US'))!.label)).toBe('1,000 km');
    expect(plain(scaleBar(600, 220)!.label)).toBe('200 m');
    expect(plain(scaleBar(1200, 220)!.label)).toBe('100 m');
  });

  it('every length is 1, 2 or 5 times a power of ten and never longer than the room it has', () => {
    for (let pxPerKm = 0.05; pxPerKm < 2000; pxPerKm *= 1.37) {
      const bar = scaleBar(pxPerKm, 200);
      if (!bar) continue;
      expect(bar.px).toBeLessThanOrEqual(200);
      expect(bar.px).toBeGreaterThan(200 / 2.6);
      expect(String(bar.km / 10 ** Math.floor(Math.log10(bar.km) + 1e-9)).slice(0, 1)).toMatch(/[125]/);
    }
  });

  it('has nothing to say without a scale or without room', () => {
    expect(scaleBar(0, 200)).toBeNull();
    expect(scaleBar(Number.NaN, 200)).toBeNull();
    expect(scaleBar(5000, 200)).toBeNull();
    expect(scaleBar(3, 0)).toBeNull();
  });
});

describe('how a site map lies on the globe by the sun (review 2: by day the site must read without its labels)', () => {
  it('by day the coast alone at the day weight; by night the whole wall map; in the twilight the coast until the wall map outweighs it', () => {
    for (const elevation of [71, 20, 0, -1]) expect(mapLook(elevation)).toEqual({ weight: MAP_DAY_WEIGHT, coastOnly: true });
    expect(mapLook(-8)).toEqual({ weight: 1, coastOnly: false });
    expect(mapLook(-40)).toEqual({ weight: 1, coastOnly: false });
    // The hand-over: never less than the day weight, never both at once.
    let last = MAP_DAY_WEIGHT;
    for (let e = -1; e >= -8; e -= 0.25) {
      const look = mapLook(e);
      expect(look.weight).toBeGreaterThanOrEqual(last);
      expect(look.coastOnly).toBe(look.weight === MAP_DAY_WEIGHT);
      last = look.weight;
    }
    // The day weight is a step of the opacity the shell writes (fiftieths): the picture has exactly this value.
    expect(Math.round(MAP_DAY_WEIGHT * 50) / 50).toBe(MAP_DAY_WEIGHT);
  });
});
