/**
 * The ground's tone of a launch site's region (src/render/vehicle/site/groundTone.ts; the lead's item of
 * 2026-12-08: Madrakah's pads stood on a dark grey hardstand of Ka Lae's basalt on the region's pale desert). The
 * tone is read from the terrain's data - the region tables of the Earth's material set - not written into a site.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { padLocationOf, padsOf } from '@/core/defs/sites';
import type { MaterialSetRegions } from '@/render/vehicle/site/groundTone';
import { GRAVEL_ALBEDO_MEAN, STONE_MATERIALS, materialDef } from '@/render/vehicle/materials';
import { inGroundTone, regionGravelAlbedo } from '@/render/vehicle/site/groundTone';

const ROOT = path.resolve(__dirname, '..', '..', '..');
let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

const setOf = (bodyId: string): MaterialSetRegions => {
  const id = defs.bodies[bodyId]!.render.surface!.materialSet;
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'assets', 'terrain', id, 'set.json'), 'utf8')) as MaterialSetRegions;
};

describe('the ground\'s tone of a site\'s region', () => {
  it('the gravel texture\'s mean linear albedo is the one materials.ts states', () => {
    const png = PNG.sync.read(fs.readFileSync(path.join(ROOT, 'public', 'assets', 'vehicle', 'gravel_albedo.png')));
    const lin = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const sum = [0, 0, 0];
    const n = png.width * png.height;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) sum[c]! += lin(png.data[i * 4 + c]!);
    for (let c = 0; c < 3; c++) expect(sum[c]! / n).toBeCloseTo(GRAVEL_ALBEDO_MEAN[c]!, 4);
    // Every stone material draws that texture.
    for (const id of STONE_MATERIALS) expect(materialDef(id).textures?.baseColor).toBe('vehicle/gravel_albedo.png');
  });

  it('every pad of Madrakah takes the region table\'s gravel albedo; Ka Lae, on the body\'s own ground, none', () => {
    for (const site of Object.values(defs.sites)) {
      const surface = defs.bodies[site.bodyId]?.render.surface;
      if (!surface) continue;
      const set = setOf(site.bodyId);
      for (const pad of padsOf(site)) {
        const at = padLocationOf(site, pad.id);
        const tone = regionGravelAlbedo(set, at.latDeg, at.lonDeg);
        if (site.id === 'madrakah') {
          const table = set.regions!.find((t) => t.id === 'arabian-desert-coast')!;
          expect(tone, `${site.id} ${pad.id}`).toEqual(table.gravelAlbedo);
        } else if (site.id === 'ka-lae') expect(tone, `${site.id} ${pad.id}`).toBeNull();
      }
    }
  });

  it('in a tone, a stone material averages the region\'s gravel albedo; concrete, asphalt and steel, and every material without a tone, are the same objects', () => {
    const tone: [number, number, number] = [0.3, 0.27, 0.22];
    for (const id of STONE_MATERIALS) {
      const toned = inGroundTone(materialDef(id), tone);
      for (let c = 0; c < 3; c++) expect(toned.baseColor[c]! * GRAVEL_ALBEDO_MEAN[c]!).toBeCloseTo(tone[c]!, 12);
      expect({ ...toned, baseColor: materialDef(id).baseColor }).toEqual(materialDef(id));
      expect(inGroundTone(materialDef(id), null)).toBe(materialDef(id));
    }
    for (const id of ['concrete', 'asphalt', 'steel-dark', 'refractory'] as const) expect(inGroundTone(materialDef(id), tone)).toBe(materialDef(id));
  });
});
