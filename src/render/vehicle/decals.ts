/**
 * The decal sheet: markings of the vehicles and launch sites of a definition library, packed into one atlas
 * (public/assets/vehicle/decals.png, baked by tools/vehicle/bake-decals.ts).
 *
 * The list of markings is CONTENT and lives in the definition library (section `DECAL_SECTION`): names,
 * texts, colours and sizes of every word mark, flag, stencil and sign. Part visual files and site structure
 * files refer to a marking by its name; nothing in this package names one. Adding or changing a marking is
 * an edit of that section followed by a re-bake of the atlas.
 *
 * Two ways of putting a marking on a surface:
 *  - 'decal' / 'decal-foil' / 'decal-ground': the cells of the surface that carry the marking are assigned to
 *    the decal material and mapped to its atlas rectangle, background and all (a plate, a sign, a marking on
 *    a surface of one flat colour);
 *  - 'decal-cut': a patch a hair above the surface drawn from the cut-out copy of the atlas
 *    (decals_cut.png, tools/vehicle/decal-coverage.ts), in which a marking whose background is one of the
 *    sheet's `skinColors` keeps only its ink. The skin under it shows between the letters, with its own
 *    weathering, soot and frost: lettering on a weathered skin is paint, not a sticker.
 *
 * PAGES. The sheet is drawn on one or more textures, its pages: page 0 is decals.png (with decals_cut.png and
 * decals_orm.png), page p > 0 is decals<p>.png (decals<p>_cut.png, decals<p>_orm.png). The render core makes
 * each texture's mip chain from the whole texture, so a texel of a coarse level mixes every marking of its page
 * (down to the 1 x 1 level, the mean of the page, which a marking seen from tens of kilometres samples): what
 * a marking looks like from afar is a function of its PAGE, and of nothing on another page. A page that is
 * drawn and seen in the reference images is therefore never drawn again or added to: a new family's markings
 * go on a page of their own (`DecalSpec.page`), and every page's pixels are pinned
 * (tests/unit/vehicle/decalPages.test.ts). A decal's material is its page's (`DecalSheet.mat`).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { getSection } from '@/core/defs/loader';
import { decalMat, type DecalMatKind, type MatId } from './materials';

/** Section of the definition library that holds the decal sheet (a `DecalSheetDef`). */
export const DECAL_SECTION = 'visuals/parts/livery';

export type DecalStyle = 'word' | 'stencil' | 'label' | 'flag' | 'roundel' | 'hazard' | 'sign' | 'arrow' | 'solid';

export interface DecalSpec {
  name: string;
  /** Size in atlas texels. */
  w: number;
  h: number;
  style: DecalStyle;
  text?: string;
  /** CSS colours of the marking and of the background paint (the paint of the surface it goes on). */
  fg: string;
  bg: string;
  /** Further colours of a 'flag' or 'roundel' (field, band, ground, emblem, outline), in the style's own order. */
  colors?: string[];
  /**
   * The emblem of a 'word' or 'roundel' marking: absent = a globe with its meridian (a word mark) or an orbit, a
   * meridian and a star (a roundel); 'sun' = a sun at the top of its arc over a horizon; 'compass' = a compass
   * needle in a ring.
   */
  motif?: 'sun' | 'compass';
  /**
   * The marking is painted on bare metal film (a capsule's taped back shell), not on paint: `bg` is the film's
   * colour, and the bake writes the film as metal and the ink as paint into the atlas's ORM map
   * (decals_orm.png, material 'decal-foil').
   */
  foil?: boolean;
  /** The page the decal is drawn on (absent = 0, decals.png; see the module's note on pages). */
  page?: number;
}

/** A page of the sheet after the first: its texture's size in texels. */
export interface DecalPageDef {
  width: number;
  height: number;
}

export interface DecalSheetDef {
  /** Edge length in texels of page 0 (a square). */
  size: number;
  /** The pages after the first, in order: `pages[0]` is page 1. */
  pages?: DecalPageDef[];
  /** Texels between two decals (bleed for the mip chain). */
  padding: number;
  /**
   * Background colours ('#rrggbb') that stand for the surface a marking is painted on: in the cut-out atlas
   * such a background is keyed out. Any other background is a plate's own colour and is kept.
   */
  skinColors?: string[];
  decals: DecalSpec[];
}

export interface DecalRect {
  /** The page the rectangle is on. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DecalSheet {
  readonly def: DecalSheetDef;
  /** Atlas rectangle of every decal, in texels of its page. */
  readonly layout: Readonly<Record<string, DecalRect>>;
  has(name: string): boolean;
  /** Atlas rectangle of a decal as [uLeft, vTop, uRight, vBottom] of its page, inset by half a texel. */
  uv(name: string): [number, number, number, number];
  /** Width / height of a decal. */
  aspect(name: string): number;
  /** Is the decal painted on metal film (drawn with the 'decal-foil' material)? */
  foil(name: string): boolean;
  /** The material of the given kind that samples the decal's page. */
  mat(name: string, kind: DecalMatKind): MatId;
}

/** The number of pages of a sheet. */
export function decalPageCount(def: DecalSheetDef): number {
  return 1 + (def.pages?.length ?? 0);
}

/** The size in texels [width, height] of a page of the sheet. */
export function decalPageSize(def: DecalSheetDef, page: number): [number, number] {
  if (page === 0) return [def.size, def.size];
  const p = def.pages?.[page - 1];
  if (!p) throw new Error(`decal sheet: no page ${page} (it has ${decalPageCount(def)})`);
  return [p.width, p.height];
}

/** The base name of a page's files in public/assets/vehicle: `decals` for page 0, `decals<p>` after it (+ `_cut`, `_orm`). */
export function decalPageFile(page: number): string {
  return page === 0 ? 'decals' : `decals${page}`;
}

/** The decals of one page, in list order. */
export function decalsOnPage(def: DecalSheetDef, page: number): DecalSpec[] {
  return def.decals.filter((d) => (d.page ?? 0) === page);
}

/** Shelf packing of each page in list order (deterministic: the bake tool and the meshes share it). */
export function layoutDecals(def: DecalSheetDef): Record<string, DecalRect> {
  const out: Record<string, DecalRect> = {};
  const pad = def.padding;
  const pages = decalPageCount(def);
  for (const d of def.decals) {
    if (d.name in out) throw new Error(`decal sheet: duplicate decal "${d.name}"`);
    if (!(d.w > 0 && d.h > 0)) throw new Error(`decal sheet: decal "${d.name}" has no size`);
    const page = d.page ?? 0;
    if (!(Number.isInteger(page) && page >= 0 && page < pages)) throw new Error(`decal sheet: decal "${d.name}" is on page ${page}, the sheet has ${pages}`);
    out[d.name] = { page, x: 0, y: 0, w: d.w, h: d.h };
  }
  for (let page = 0; page < pages; page++) {
    const [width, height] = decalPageSize(def, page);
    let x = pad;
    let y = pad;
    let shelf = 0;
    for (const d of decalsOnPage(def, page)) {
      if (x + d.w + pad > width) {
        x = pad;
        y += shelf + pad;
        shelf = 0;
      }
      if (x + d.w + pad > width || y + d.h + pad > height) throw new Error(`decal sheet: page ${page} overflows at "${d.name}"`);
      out[d.name] = { page, x, y, w: d.w, h: d.h };
      x += d.w + pad;
      shelf = Math.max(shelf, d.h);
    }
  }
  return out;
}

export function createDecalSheet(def: DecalSheetDef): DecalSheet {
  if (!(def.size > 0) || !Array.isArray(def.decals)) throw new Error('decal sheet: "size" and "decals" are required');
  const layout = layoutDecals(def);
  // Every page has its materials (a page the library cannot sample is an error at once, not a black marking).
  for (let page = 0; page < decalPageCount(def); page++) decalMat('decal', page);
  const rect = (name: string): DecalRect => {
    const r = layout[name];
    if (!r) throw new Error(`unknown decal "${name}" (not in the decal sheet ${DECAL_SECTION})`);
    return r;
  };
  return {
    def,
    layout,
    has: (name) => name in layout,
    uv(name) {
      const r = rect(name);
      const [sw, sh] = decalPageSize(def, r.page);
      return [(r.x + 0.5) / sw, (r.y + 0.5) / sh, (r.x + r.w - 0.5) / sw, (r.y + r.h - 0.5) / sh];
    },
    aspect(name) {
      const r = rect(name);
      return r.w / r.h;
    },
    foil: (name) => def.decals.find((d) => d.name === name)?.foil === true,
    mat: (name, kind) => decalMat(kind, rect(name).page),
  };
}

const sheets = new WeakMap<DefLibrary, DecalSheet>();

/** The decal sheet of a definition library (built once per library). */
export function decalSheetOf(defs: DefLibrary): DecalSheet {
  let sheet = sheets.get(defs);
  if (!sheet) {
    sheet = createDecalSheet(getSection<DecalSheetDef>(defs, DECAL_SECTION));
    sheets.set(defs, sheet);
  }
  return sheet;
}
