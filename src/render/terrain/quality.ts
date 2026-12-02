/**
 * The terrain feature's quality setting (ARCHITECTURE 18.8; frontend-ux 9.4; RENDER_API section 20), live,
 * with the two parameters of the brief's row "terrain detail":
 *  - `pxPerQuad`: the on-screen size of a terrain quad that the level-of-detail selection aims at, px (the
 *    feature's `lodK`): larger quads, fewer triangles and tiles. Ultra = 8, the value before the setting.
 *  - `rockPixels`: a factor on the smallest rock that is drawn (the material set's `rockMinPixels`, in pixels
 *    of the internal resolution: rocks.ts): at 1.6 a rock is drawn from 1.6 times the on-screen size it is
 *    drawn from at Ultra, so the far edge of a rock field comes closer and its smallest stones go first; every
 *    rock still grows from nothing over the outer 30 % of its range, so nothing pops. Ultra = 1, the set's
 *    own value. (The row's "rock density": a rock is a collision body, so the level thins the field by size
 *    on screen and never removes a rock that is large in the picture.)
 * Cost model measured on the reference GPU (RTX 5090, 2560 x 1440, attribution mode, every other setting at Ultra; docs/handoff/capability-settings.md section 6), in the lift-off: the terrain follows the internal resolution almost linearly (its
 * level of detail is chosen per pixel of the render height as well).
 */
import type { FeatureQualityDecl } from '@/core/contracts/render';

export const TERRAIN_QUALITY: FeatureQualityDecl = {
  featureId: 'terrain',
  settings: [
    {
      id: 'terrain',
      label: 'Terrain detail',
      levels: [
        { name: 'low', params: { pxPerQuad: 14, rockPixels: 1.6 } },
        { name: 'medium', params: { pxPerQuad: 11, rockPixels: 1.35 } },
        { name: 'high', params: { pxPerQuad: 9, rockPixels: 1.15 } },
        { name: 'ultra', params: { pxPerQuad: 8, rockPixels: 1 } },
      ],
      apply: 'live',
      costModel: { exponent: 0.93, ratios: { low: 0.83, medium: 0.88, high: 0.98, ultra: 1 }, constantMs: 0 },
      weight: 3,
    },
  ],
};
