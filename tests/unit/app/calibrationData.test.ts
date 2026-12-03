/**
 * The calibration's data on the game's page (src/app/calibration.ts): the recorded needs of the shots
 * (src/bench/needs.json) are addresses; a tile's address is read through the page's own tile source (the pack
 * reader on a deployment, the plain tree on the dev server), anything else by its address.
 */
import { describe, expect, it } from 'vitest';
import { tileOfPath } from '@/app/calibration';
import needs from '@/bench/needs.json';

describe('a need of a shot as the page reads it', () => {
  it('a tile address is the source\'s own arguments', () => {
    expect(tileOfPath('/tiles/earth/albedo/1/10/742/704.webp')).toEqual({ tileset: 'earth', layer: 'albedo', key: { face: 1, level: 10, x: 742, y: 704 } });
    expect(tileOfPath('/tiles/earth/watermask/5/9/375/355.u8')).toEqual({ tileset: 'earth', layer: 'watermask', key: { face: 5, level: 9, x: 375, y: 355 } });
  });

  it('anything else is not a tile: a manifest, a global map, an asset, a face that is none', () => {
    for (const p of ['/tiles/earth/manifest.json', '/tiles/earth/globals/cloudCoverage.png', '/assets/vehicle/a.png', '/tiles/earth/albedo/6/1/0/0.webp', '/tiles/earth/albedo/1/10/742.webp']) expect(tileOfPath(p), p).toBeNull();
  });

  it('every recorded need is a tile of a set or an asset of the build: nothing the page could not ask for', () => {
    const paths = needs.shots.flatMap((s) => s.paths);
    expect(paths.length).toBeGreaterThan(1000);
    const other = paths.filter((p) => tileOfPath(p) === null && !p.startsWith('/assets/'));
    expect(other).toEqual([]);
  });
});
