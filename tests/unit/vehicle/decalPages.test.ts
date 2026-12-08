/**
 * The decal sheet's pages (src/render/vehicle/decals.ts, the note on pages). 4444148d drew the Solstice's and
 * the Azimuth's marks into the free corner of the one atlas, and fifteen reference images moved by 1 to 8
 * levels on the lunar stack's markings and LC-1's signs: the render core makes a texture's mip chain from the
 * whole texture, so the coarse levels of the old markings took in the new ones (down to the 1 x 1 level, the
 * mean of the sheet, which a marking seen from tens of kilometres samples - no gutter is wide enough for it),
 * and Chrome redrew every old marking a little differently besides. The cure: a page is a texture of its own,
 * the new families' marks are on page 1, and page 0 is the image the references were drawn with, to the texel.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { decalPageCount, decalPageFile, decalPageSize, decalSheetOf, decalsOnPage, layoutDecals, type DecalRect, type DecalSheetDef } from '@/render/vehicle/decals';
import { decalMatKind, materialDef, type DecalMatKind } from '@/render/vehicle/materials';

const ASSETS = path.resolve(__dirname, '..', '..', '..', 'public', 'assets', 'vehicle');

/** The two families of 4444148d, in its order (the twin below puts them back where it drew them). */
const FAMILIES = ['roundel-solstice', 'roundel-azimuth', 'wordmark-solstice', 'wordmark-azimuth'];

/**
 * SHA-256 (16 hex) of every page file's decoded RGBA texels, with its size. PAGE 0 IS THE IMAGE OF 4444148d^
 * (the atlas of 6a7feb62, which the reference images of e2935d37 were drawn with), restored byte for byte;
 * its cut-out is what tools/vehicle/decal-coverage.ts makes of it, byte for byte. A pin of page 0 moves only
 * with the lead's re-record of every view that shows a marking of it; a page's pin moves with a bake of that
 * page (`bake-decals.ts --pages=<p>`), committed with the files.
 */
const PAGE_PIXELS: Record<string, [string, number, number]> = {
  'decals.png': ['1cf40fa1085a7175', 2048, 2048],
  'decals_cut.png': ['ef8619552aa2c27c', 2048, 2048],
  'decals_orm.png': ['5654340f5c58562a', 2048, 2048],
  'coarse/decals.png': ['80133401c3eed121', 512, 512],
  'coarse/decals_cut.png': ['2c1ec80447c6d404', 512, 512],
  'coarse/decals_orm.png': ['86a430c3c2286c22', 512, 512],
  // Page 1: the Solstice's and the Azimuth's marks (bake-decals.ts --pages=1 of 2026-12-08).
  'decals1.png': ['2963ad0807a27d73', 1024, 256],
  'decals1_cut.png': ['5dbebac0a77d06fe', 1024, 256],
  'decals1_orm.png': ['ca0699021580ddf5', 1024, 256],
  'coarse/decals1.png': ['b5fc0008090361dc', 256, 64],
  'coarse/decals1_cut.png': ['0e41437b836f279d', 256, 64],
  'coarse/decals1_orm.png': ['6c64ad4a83c51760', 256, 64],
};

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

/** The sheet without some decals (and without the pages that are left empty at its end). */
function without(def: DecalSheetDef, names: string[]): DecalSheetDef {
  const decals = def.decals.filter((d) => !names.includes(d.name));
  const pages = Math.max(0, ...decals.map((d) => d.page ?? 0));
  return { ...def, decals, pages: (def.pages ?? []).slice(0, pages) };
}

/** 4444148d's one-page sheet: the families on page 0 after every old decal, in its order. */
function onePage(def: DecalSheetDef): DecalSheetDef {
  const old = def.decals.filter((d) => !FAMILIES.includes(d.name));
  const fam = FAMILIES.map((n) => def.decals.find((d) => d.name === n)!);
  const { pages: _pages, ...rest } = def;
  return { ...rest, decals: [...old, ...fam].map(({ page: _page, ...d }) => d) };
}

interface Level {
  w: number;
  h: number;
  d: Uint8Array;
}

/**
 * A stand-in for the bake, page by page as it draws: the page grey, then every decal of the page in list order
 * - its background bled 6 texels past its rectangle, its rectangle filled with texels that are a function of
 * the decal alone (its name and the texel's place in it).
 */
function paintPages(def: DecalSheetDef): Level[] {
  const layout = layoutDecals(def);
  const pages: Level[] = [];
  for (let p = 0; p < decalPageCount(def); p++) {
    const [w, h] = decalPageSize(def, p);
    const d = new Uint8Array(w * h * 4).fill(128);
    for (const s of decalsOnPage(def, p)) {
      const r = layout[s.name]!;
      const bg = [parseInt(s.bg.slice(1, 3), 16), parseInt(s.bg.slice(3, 5), 16), parseInt(s.bg.slice(5, 7), 16), 255];
      for (let y = Math.max(0, r.y - 6); y < Math.min(h, r.y + r.h + 6); y++) for (let x = Math.max(0, r.x - 6); x < Math.min(w, r.x + r.w + 6); x++) d.set(bg, (y * w + x) * 4);
      const seed = createHash('sha256').update(s.name).digest();
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const u = x - r.x;
          const v = y - r.y;
          for (let k = 0; k < 3; k++) d[(y * w + x) * 4 + k] = (seed[k]! + u * (7 + k) + v * (13 + 2 * k) + ((u * v) >> 3)) & 255;
        }
      }
    }
    pages.push({ w, h, d });
  }
  return pages;
}

/** The mip chain of a page as the core makes it: every texel of a level the mean of 2 x 2 of the level above, 8 bits. */
function mipChain(top: Level): Level[] {
  const out = [top];
  let a = top;
  while (a.w > 1 || a.h > 1) {
    const w = Math.max(1, a.w >> 1);
    const h = Math.max(1, a.h >> 1);
    const d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let k = 0; k < 4; k++) {
          let s = 0;
          for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) s += a.d[(Math.min(a.h - 1, 2 * y + dy) * a.w + Math.min(a.w - 1, 2 * x + dx)) * 4 + k]!;
          d[(y * w + x) * 4 + k] = Math.round(s / 4);
        }
      }
    }
    a = { w, h, d };
    out.push(a);
  }
  return out;
}

/**
 * The levels at which the texels a rectangle is sampled from differ between two chains of its page: at level L
 * the texels its rectangle covers and the ring of one texel round them (the bilinear filter's reach).
 */
function differingLevels(a: Level[], b: Level[], r: DecalRect): number[] {
  const out: number[] = [];
  for (let L = 0; L < a.length; L++) {
    const la = a[L]!;
    const lb = b[L]!;
    const s = 2 ** L;
    const x0 = Math.max(0, Math.floor(r.x / s) - 1);
    const x1 = Math.min(la.w, Math.ceil((r.x + r.w) / s) + 1);
    const y0 = Math.max(0, Math.floor(r.y / s) - 1);
    const y1 = Math.min(la.h, Math.ceil((r.y + r.h) / s) + 1);
    let same = true;
    for (let y = y0; y < y1 && same; y++) for (let i = (y * la.w + x0) * 4; i < (y * la.w + x1) * 4; i++) if (la.d[i] !== lb.d[i]) { same = false; break; }
    if (!same) out.push(L);
  }
  return out;
}

const pixels = (file: string): PNG => PNG.sync.read(fs.readFileSync(path.join(ASSETS, file)));

describe('the decal sheet\'s pages: a marking\'s texels at every level are its page\'s, and page 0 is the references\'', () => {
  it('the new families are page 1 and nothing else is', () => {
    const def = decalSheetOf(defs).def;
    expect(decalPageCount(def)).toBe(2);
    expect(decalsOnPage(def, 1).map((d) => d.name).sort()).toEqual([...FAMILIES].sort());
  });

  it('page 0 is the image the reference images were drawn with, texel for texel; every page file is pinned', () => {
    const def = decalSheetOf(defs).def;
    const seen: Record<string, [string, number, number]> = {};
    for (let p = 0; p < decalPageCount(def); p++) {
      const base = decalPageFile(p);
      for (const f of [`${base}.png`, `${base}_cut.png`, `${base}_orm.png`, `coarse/${base}.png`, `coarse/${base}_cut.png`, `coarse/${base}_orm.png`]) {
        const png = pixels(f);
        seen[f] = [createHash('sha256').update(png.data).digest('hex').slice(0, 16), png.width, png.height];
      }
      const [w, h] = decalPageSize(def, p);
      expect([seen[`${base}.png`]![1], seen[`${base}.png`]![2]], `${base}.png is its page's size`).toEqual([w, h]);
    }
    expect(seen).toEqual(PAGE_PIXELS);
  });

  it('the layout of page 0 is the same with and without the new families (no rectangle moved)', () => {
    const def = decalSheetOf(defs).def;
    const all = layoutDecals(def);
    const old = layoutDecals(without(def, FAMILIES));
    expect(Object.keys(old).length).toBe(def.decals.length - FAMILIES.length);
    for (const [name, r] of Object.entries(old)) expect(all[name], name).toEqual(r);
  });

  it('built with and without the new families, page 0 is byte-identical inside every old rectangle AT EVERY MIP LEVEL', () => {
    const def = decalSheetOf(defs).def;
    const layout = layoutDecals(def);
    const withChain = mipChain(paintPages(def)[0]!);
    const withoutChain = mipChain(paintPages(without(def, FAMILIES))[0]!);
    expect(withChain.length).toBe(12);
    const moved: string[] = [];
    for (const d of decalsOnPage(def, 0)) {
      const levels = differingLevels(withChain, withoutChain, layout[d.name]!);
      if (levels.length) moved.push(`${d.name}: levels ${levels.join(', ')}`);
    }
    expect(moved).toEqual([]);
  });

  it('TWIN (the fault of 4444148d): with the families in page 0\'s free corner, the old rectangles hold their texels at level 0 and lose them at the coarse levels', () => {
    const def = decalSheetOf(defs).def;
    const one = onePage(def);
    const layout = layoutDecals(one);
    const withChain = mipChain(paintPages(one)[0]!);
    const withoutChain = mipChain(paintPages(without(def, FAMILIES))[0]!);
    let atZero = 0;
    let atCoarsest = 0;
    const old = def.decals.filter((d) => !FAMILIES.includes(d.name));
    for (const d of old) {
      const levels = differingLevels(withChain, withoutChain, layout[d.name]!);
      if (levels.includes(0)) atZero++;
      if (levels.includes(withChain.length - 1)) atCoarsest++;
    }
    expect(atZero).toBe(0);
    // The 1 x 1 level is the mean of the page: every old marking seen from far enough takes in the new ones.
    expect(atCoarsest).toBe(old.length);
  });

  it('a marking\'s material samples its own page: every kind, every decal', () => {
    const sheet = decalSheetOf(defs);
    const suffix: Record<DecalMatKind, [keyof NonNullable<ReturnType<typeof materialDef>['textures']>, string]> = {
      decal: ['baseColor', ''],
      'decal-foil': ['orm', '_orm'],
      'decal-cut': ['baseColor', '_cut'],
      'decal-ground': ['baseColor', ''],
    };
    for (const d of sheet.def.decals) {
      const page = d.page ?? 0;
      for (const kind of Object.keys(suffix) as DecalMatKind[]) {
        const id = sheet.mat(d.name, kind);
        expect(decalMatKind(id)).toEqual({ kind, page });
        const [role, end] = suffix[kind];
        expect(materialDef(id).textures?.[role], `${d.name} ${kind}`).toBe(`vehicle/${decalPageFile(page)}${end}.png`);
      }
    }
    // Page 0's ids are the materials the models had before there were pages.
    expect(sheet.mat('wordmark', 'decal')).toBe('decal');
    expect(sheet.mat('wordmark', 'decal-cut')).toBe('decal-cut');
  });
});
