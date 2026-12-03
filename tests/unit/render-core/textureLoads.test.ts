/**
 * The order of material texture loads (src/render/core/mesh/textureLoads.ts; request vehicle-pad-14): reduced
 * copies first on the link, the full map replacing the reduced one in place, full maps decoded a few at a
 * time, uploads written in pieces inside a per-frame budget. Counted on a network, a decoder, a GPU and a
 * clock that are the test's own: no time is measured.
 */
import { describe, expect, it } from 'vitest';
import { TextureLoads, type TextureIo } from '@/render/core/mesh/textureLoads';

/** The rig's piece: 256 rows of a 2048-wide map (eight pieces a 2048^2 map), and a budget of 1 ms. */
const PIECE_TEXELS = 2048 * 256;

interface Tex {
  url: string;
  width: number;
  height: number;
  rows: number;
  complete: boolean;
  destroyed: boolean;
}

interface Rig {
  loads: TextureLoads<string, string, Tex>;
  /** URLs in the order they were asked of the network. */
  fetched: string[];
  /** URLs in the order they were handed to the decoder. */
  decoded: string[];
  /** One entry per piece written: the texture's URL and the rows. */
  pieces: { url: string; row: number; rows: number }[];
  textures: Tex[];
  errors: string[];
  /** The file `url` arrives (or fails with `error`). */
  arrive(url: string, error?: string): Promise<void>;
  /** Files whose decode does not end until `release`. */
  held: Set<string>;
  release(url: string): Promise<void>;
  /** Milliseconds a piece takes on the rig's clock. */
  pieceMs: number;
  settle(): Promise<void>;
}

/** A file's size by its name: `.../2048/name.png` is 2048 x 2048. */
const sizeOf = (url: string): number => Number(/\/(\d+)\//.exec(url)![1]);

function rig(options: { budgetMs?: number; decodeAhead?: number } = {}): Rig {
  let clock = 0;
  const waiting = new Map<string, { resolve: (v: string) => void; reject: (e: Error) => void }>();
  const r: Rig = {
    fetched: [],
    decoded: [],
    pieces: [],
    textures: [],
    errors: [],
    pieceMs: 0.25,
    settle: () => new Promise((resolve) => setImmediate(resolve)),
    async arrive(url, error) {
      const w = waiting.get(url);
      if (!w) throw new Error(`the rig's network was not asked for ${url}`);
      waiting.delete(url);
      if (error) w.reject(new Error(error));
      else w.resolve(url);
      await r.settle();
    },
    held: new Set(),
    async release(url) {
      const go = releases.get(url);
      if (!go) throw new Error(`the rig's decoder does not hold ${url}`);
      releases.delete(url);
      go();
      await r.settle();
    },
    loads: undefined as never,
  };
  const releases = new Map<string, () => void>();
  const io: TextureIo<string, string, Tex> = {
    fetch: (url) =>
      new Promise((resolve, reject) => {
        r.fetched.push(url);
        waiting.set(url, { resolve, reject });
      }),
    decode: async (url) => {
      r.decoded.push(url);
      if (url.includes('corrupt')) throw new Error('the image could not be decoded');
      if (r.held.has(url)) await new Promise<void>((resolve) => releases.set(url, resolve));
      return { image: url, width: sizeOf(url), height: sizeOf(url) };
    },
    create: (url, width, height) => {
      const t: Tex = { url, width, height, rows: 0, complete: false, destroyed: false };
      r.textures.push(t);
      return t;
    },
    write: (texture, _image, _width, row, rows) => {
      expect(row).toBe(texture.rows);
      texture.rows += rows;
      r.pieces.push({ url: texture.url, row, rows });
      clock += r.pieceMs;
    },
    complete: (texture) => {
      expect(texture.rows).toBe(texture.height);
      texture.complete = true;
    },
    destroy: (texture) => {
      texture.destroyed = true;
    },
    now: () => clock,
  };
  r.loads = new TextureLoads(io, (m) => r.errors.push(m), { pieceTexels: PIECE_TEXELS, budgetMs: 1, ...options });
  return r;
}

/** Frames of the renderer until nothing is left to write; returns how many wrote a piece. */
function frames(r: Rig, most = 1000): number {
  let n = 0;
  for (let i = 0; i < most; i++) {
    const before = r.pieces.length;
    r.loads.upload();
    if (r.pieces.length === before) return n;
    n++;
  }
  throw new Error('the uploads did not end');
}

/** Frames of the renderer, the decoder given its turn between them, until no map is pending. */
async function run(r: Rig, most = 1000): Promise<void> {
  for (let i = 0; i < most && r.loads.pending() > 0; i++) {
    r.loads.upload();
    await r.settle();
  }
  expect(r.loads.pending()).toBe(0);
}

describe('texture loads: the order on the link', () => {
  it('a map without a reduced copy is asked for at once and is pending until it is shown', async () => {
    const r = rig();
    const shown: string[] = [];
    r.loads.request('/a/512/paint_n.png', null, false, (t, stage) => shown.push(`${stage}:${t.url}`));
    expect(r.fetched).toEqual(['/a/512/paint_n.png']);
    expect([r.loads.pending(), r.loads.started(), r.loads.unseen()]).toEqual([1, 1, 1]);
    await r.arrive('/a/512/paint_n.png');
    // Decoded, not yet written: nothing reaches the GPU between frames.
    expect(shown).toEqual([]);
    expect(r.loads.pending()).toBe(1);
    r.loads.upload();
    expect(shown).toEqual(['full:/a/512/paint_n.png']);
    expect([r.loads.pending(), r.loads.started(), r.loads.unseen()]).toEqual([0, 1, 0]);
    expect(r.textures[0]!.complete).toBe(true);
  });

  it('no full map is asked for while a reduced one is on its way: three maps cost three small requests first', async () => {
    const r = rig();
    const names = ['foam_n', 'foam_albedo', 'foam_orm'];
    for (const n of names) r.loads.request(`/a/2048/${n}.png`, `/a/coarse/512/${n}.png`, false, () => {});
    // A map that has no reduced copy waits its turn behind the reduced ones as well.
    r.loads.request('/a/512/paint_n.png', null, false, () => {});
    expect(r.fetched).toEqual(names.map((n) => `/a/coarse/512/${n}.png`));
    await r.arrive('/a/coarse/512/foam_n.png');
    await r.arrive('/a/coarse/512/foam_albedo.png');
    expect(r.fetched).toHaveLength(3);
    await r.arrive('/a/coarse/512/foam_orm.png');
    expect(r.fetched.slice(3)).toEqual([...names.map((n) => `/a/2048/${n}.png`), '/a/512/paint_n.png']);
    // Seven requests for four maps, none twice.
    expect(new Set(r.fetched).size).toBe(7);
  });

  it('the reduced copy is shown first and the full map replaces it in place; the reduced texture is given back', async () => {
    const r = rig();
    const shown: { stage: string; tex: Tex }[] = [];
    r.loads.request('/a/2048/shield_n.png', '/a/coarse/512/shield_n.png', false, (tex, stage) => shown.push({ stage, tex }));
    await r.arrive('/a/coarse/512/shield_n.png');
    r.loads.upload();
    expect(shown.map((s) => s.stage)).toEqual(['coarse']);
    expect([shown[0]!.tex.width, shown[0]!.tex.complete]).toEqual([512, true]);
    // On screen from its reduced copy, and still pending: a capture that waits for idle waits for the full map.
    expect([r.loads.pending(), r.loads.unseen()]).toEqual([1, 0]);
    await r.arrive('/a/2048/shield_n.png');
    frames(r);
    expect(shown.map((s) => s.stage)).toEqual(['coarse', 'full']);
    expect([shown[1]!.tex.width, shown[1]!.tex.complete, shown[1]!.tex.destroyed]).toEqual([2048, true, false]);
    expect(shown[0]!.tex.destroyed).toBe(true);
    expect([r.loads.pending(), r.loads.unseen()]).toEqual([0, 0]);
  });

  it('with both decoded the reduced copy is written first: one frame for it, eight for the full map', async () => {
    const r = rig();
    const shown: string[] = [];
    r.loads.request('/a/2048/deck_n.png', '/a/coarse/512/deck_n.png', false, (_t, stage) => shown.push(stage));
    await r.arrive('/a/coarse/512/deck_n.png');
    await r.arrive('/a/2048/deck_n.png');
    // A piece as dear as five budgets: one piece a frame.
    r.pieceMs = 5;
    const wrote = frames(r);
    expect(shown).toEqual(['coarse', 'full']);
    expect(wrote).toBe(1 + 8);
    expect(r.textures.filter((t) => t.destroyed).map((t) => t.width)).toEqual([512]);
  });

  it('a reduced copy whose decode ends after its full map is shown is never shown', async () => {
    const r = rig();
    const shown: string[] = [];
    r.held.add('/a/coarse/512/tile_n.png');
    r.loads.request('/a/2048/tile_n.png', '/a/coarse/512/tile_n.png', false, (_t, stage) => shown.push(stage));
    await r.arrive('/a/coarse/512/tile_n.png');
    await r.arrive('/a/2048/tile_n.png');
    frames(r);
    expect(shown).toEqual(['full']);
    await r.release('/a/coarse/512/tile_n.png');
    frames(r);
    expect(shown).toEqual(['full']);
    expect(r.textures.map((t) => [t.width, t.destroyed])).toEqual([[2048, false], [512, true]]);
    expect(r.loads.pending()).toBe(0);
  });
});

describe('texture loads: decoding and the upload budget', () => {
  it('a full map is written in pieces of whole rows, one a frame when a piece is as dear as the budget', async () => {
    const r = rig({ budgetMs: 1 });
    r.pieceMs = 1;
    let shown = 0;
    r.loads.request('/a/2048/foam_n.png', null, false, () => shown++);
    await r.arrive('/a/2048/foam_n.png');
    const rows = PIECE_TEXELS / 2048;
    for (let f = 0; f < 7; f++) {
      r.loads.upload();
      expect(r.pieces).toHaveLength(f + 1);
      expect(shown).toBe(0);
      expect(r.textures[0]!.complete).toBe(false);
    }
    r.loads.upload();
    expect(r.pieces.map((p) => p.rows)).toEqual(new Array(8).fill(rows));
    expect(r.pieces.map((p) => p.row)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * rows));
    expect([shown, r.textures[0]!.complete]).toEqual([1, true]);
    expect(r.loads.stats).toMatchObject({ pieces: 8, images: 1, maxPieces: 1, maxMs: 1 });
  });

  it('cheap pieces share a frame up to the budget, and never more', async () => {
    // (Twelve places, so that twelve decoded images wait to be written.)
    const r = rig({ budgetMs: 1, decodeAhead: 12 });
    r.pieceMs = 0.2;
    for (let i = 0; i < 12; i++) r.loads.request(`/a/512/m${i}.png`, null, false, () => {});
    for (let i = 0; i < 12; i++) await r.arrive(`/a/512/m${i}.png`);
    expect(r.decoded).toHaveLength(12);
    await run(r);
    expect(r.loads.stats.images).toBe(12);
    // The first frame knows no cost yet and writes one piece; from then on a frame holds what the budget
    // holds with the margin of a quarter: 0.2 ms pieces, 1 ms -> four, not five.
    expect(r.loads.stats.maxPieces).toBe(4);
    expect(r.loads.stats.maxMs).toBeLessThanOrEqual(1);
  });

  it('at most two full maps are decoded and unwritten; reduced copies are decoded as they arrive and written first', async () => {
    const r = rig({ budgetMs: 1 });
    r.pieceMs = 1;
    const names = ['a', 'b', 'c', 'd', 'e'];
    for (const n of names) r.loads.request(`/a/2048/${n}.png`, null, false, () => {});
    for (const n of names) await r.arrive(`/a/2048/${n}.png`);
    expect(r.decoded).toEqual(['/a/2048/a.png', '/a/2048/b.png']);
    r.loads.upload();
    r.loads.upload();
    // A craft enters the scene meanwhile: its reduced copy is decoded at once and written before the next
    // piece of the full map that is half written.
    r.loads.request('/a/2048/new.png', '/a/coarse/512/new.png', false, () => {});
    await r.arrive('/a/coarse/512/new.png');
    expect(r.decoded).toEqual(['/a/2048/a.png', '/a/2048/b.png', '/a/coarse/512/new.png']);
    r.loads.upload();
    expect(r.pieces.map((p) => p.url)).toEqual(['/a/2048/a.png', '/a/2048/a.png', '/a/coarse/512/new.png']);
    // The third full map is decoded when the first is written whole.
    for (let f = 0; f < 6; f++) r.loads.upload();
    await r.settle();
    expect(r.decoded).toEqual(['/a/2048/a.png', '/a/2048/b.png', '/a/coarse/512/new.png', '/a/2048/c.png']);
    await r.arrive('/a/2048/new.png');
    await run(r);
    expect(r.loads.stats.images).toBe(7);
    expect(r.loads.stats.maxPieces).toBe(1);
  });
});

describe('texture loads: errors', () => {
  it('a reduced copy that does not answer is reported and the full map still comes', async () => {
    const r = rig();
    const shown: string[] = [];
    r.loads.request('/a/2048/skin_n.png', '/a/coarse/512/skin_n.png', false, (_t, stage) => shown.push(stage));
    await r.arrive('/a/coarse/512/skin_n.png', 'HTTP 404');
    expect(r.errors).toEqual(['texture /a/coarse/512/skin_n.png: HTTP 404']);
    expect(r.loads.pending()).toBe(1);
    expect(r.fetched).toEqual(['/a/coarse/512/skin_n.png', '/a/2048/skin_n.png']);
    await r.arrive('/a/2048/skin_n.png');
    frames(r);
    expect(shown).toEqual(['full']);
    expect(r.loads.pending()).toBe(0);
  });

  it('a full map that does not answer is reported, ends the wait and leaves the reduced copy on screen', async () => {
    const r = rig();
    const shown: string[] = [];
    r.loads.request('/a/2048/skin_n.png', '/a/coarse/512/skin_n.png', false, (_t, stage) => shown.push(stage));
    await r.arrive('/a/coarse/512/skin_n.png');
    frames(r);
    await r.arrive('/a/2048/skin_n.png', 'HTTP 503');
    expect(r.errors).toEqual(['texture /a/2048/skin_n.png: HTTP 503']);
    expect(shown).toEqual(['coarse']);
    expect([r.loads.pending(), r.loads.unseen()]).toEqual([0, 0]);
    expect(r.textures.map((t) => t.destroyed)).toEqual([false]);
  });

  it('a file that cannot be decoded is reported with its address and frees its place', async () => {
    const r = rig();
    r.loads.request('/a/2048/corrupt.png', null, false, () => {});
    r.loads.request('/a/2048/b.png', null, false, () => {});
    r.loads.request('/a/2048/c.png', null, false, () => {});
    for (const n of ['corrupt', 'b', 'c']) await r.arrive(`/a/2048/${n}.png`);
    expect(r.errors).toEqual(['texture /a/2048/corrupt.png: the image could not be decoded']);
    expect(r.decoded).toEqual(['/a/2048/corrupt.png', '/a/2048/b.png', '/a/2048/c.png']);
    frames(r);
    expect(r.loads.pending()).toBe(0);
    expect(r.loads.stats.images).toBe(2);
  });
});
