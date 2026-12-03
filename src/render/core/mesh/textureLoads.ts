/**
 * The order in which material textures cross the network, are decoded and reach the GPU. No GPU and no DOM
 * here: what touches them is handed in (`TextureIo`), so the order is tested headless.
 *
 *  - A MAP is one texture a material refers to. It may have a REDUCED COPY (a smaller file made from the same
 *    bake). Then the reduced copy is fetched, decoded and shown first, and the full map replaces it in place.
 *  - COARSE FIRST ON THE LINK: no full map is asked for while a reduced one is still on its way, whichever map
 *    it belongs to. A scene's reduced maps therefore arrive together, ahead of the megabytes of the full ones.
 *  - DECODED FULL MAPS ARE NOT PILED UP: a full map waits as it came (compressed) until one of `decodeAhead`
 *    places is free; a place is held from the start of the decode to the last row written. Reduced copies are
 *    decoded as they arrive (a sixteenth of the texels each).
 *  - AN UPLOAD IS SPREAD: `upload()` is called once per frame and writes PIECES (whole rows, at most
 *    `pieceTexels` texels): always one, and more only while the frame's upload time, judged by the running cost
 *    of a texel and of an image's mip chain, stays inside the budget. Reduced maps go before full ones.
 *    THE MESH STORE WRITES BANDS (textures.ts: the default piece, 64 rows of a 2048-wide map). They were taken
 *    out once (84f984da: the settled picture of the pads' wires had moved and the bands were the suspect) and
 *    are back since the proof cleared them: a band written with an origin is, to the byte, the whole copy's
 *    rows, and every library texture at rest is the old way's at every mip level
 *    (labs/vehicle/textureProof.ts; tests/browser/cold-start/textureProof.spec.ts holds it in the suite).
 *  - A map counts as pending until its full map is shown (or has failed, which is reported): a reduced map on
 *    screen is a stage, not the end.
 */
export interface TextureIo<Enc, Img, Tex> {
  /** The file as it came (compressed). Rejects with the word for the error list (`HTTP 404`). */
  fetch(url: string): Promise<Enc>;
  /** Decode, off the thread that renders. */
  decode(encoded: Enc): Promise<{ image: Img; width: number; height: number }>;
  /** A texture of that size with its mip chain; level 0 is written by `write`. */
  create(url: string, width: number, height: number, srgb: boolean): Tex;
  /** Rows `row .. row + rows - 1` of the image into level 0. */
  write(texture: Tex, image: Img, width: number, row: number, rows: number): void;
  /** Every row is written: the mip chain is made and the image released. */
  complete(texture: Tex, image: Img): void;
  destroy(texture: Tex): void;
  /** Milliseconds, for the upload budget. */
  now(): number;
}

export interface TextureLoadOptions {
  /** Most texels written in one piece (default DEFAULT_PIECE_TEXELS). */
  pieceTexels?: number;
  /** Full maps decoded or being decoded and not yet written whole (default 2). */
  decodeAhead?: number;
  /** Upload time per frame, ms (default DEFAULT_UPLOAD_BUDGET_MS): pieces after the first are written only inside it. */
  budgetMs?: number;
}

export interface TextureUploadStats {
  /** Pieces and whole images written so far. */
  pieces: number;
  images: number;
  /** Upload time of the last frame that wrote a piece, and the longest such frame, ms. */
  lastMs: number;
  maxMs: number;
  /** Most pieces written in one frame. */
  maxPieces: number;
  /** The dearest single piece, and the dearest end of an image (its mip chain, the swap), ms. */
  maxPieceMs: number;
  maxFinishMs: number;
}

type Stage = 'coarse' | 'full';

interface MapState<Tex> {
  show: (texture: Tex, stage: Stage) => void;
  /** Nothing of the map is on screen yet. */
  unseen: boolean;
  /** The full map is shown or has failed: the map is no longer pending. */
  done: boolean;
  coarse: Tex | null;
}

interface Job<Enc, Img, Tex> {
  map: MapState<Tex>;
  stage: Stage;
  url: string;
  srgb: boolean;
  encoded: Enc | null;
  image: Img | null;
  width: number;
  height: number;
  texture: Tex | null;
  row: number;
}

/** 64 rows of a 2048-wide map: a 2048^2 map goes up in 32 pieces, a 512^2 one in two. */
export const DEFAULT_PIECE_TEXELS = 2048 * 64;
/** The terrain's figure for its own uploads (ARCHITECTURE 29: uploads <= 2 ms a frame). */
export const DEFAULT_UPLOAD_BUDGET_MS = 2;

export class TextureLoads<Enc, Img, Tex> {
  private readonly pieceTexels: number;
  private readonly decodeAhead: number;
  private budgetMs: number;
  private pendingMaps = 0;
  private startedMaps = 0;
  private unseenMaps = 0;
  /** Reduced maps on the link. */
  private coarseOnLink = 0;
  /** Full maps that wait for the link to be free of reduced ones. */
  private readonly heldFull: Job<Enc, Img, Tex>[] = [];
  /** Files that have arrived and wait for a place to be decoded in. */
  private readonly arrived: Job<Enc, Img, Tex>[] = [];
  /** Places taken by full maps: decoding, or decoded and not yet written whole. */
  private places = 0;
  /** Decoded images, each written from its `row` on. */
  private readonly decoded: Job<Enc, Img, Tex>[] = [];
  /** Running cost of a texel, ms, leaning towards the expensive pieces; and of an image's end (its mip chain). */
  private msPerTexel = 0;
  private finishMs = 0;
  readonly stats: TextureUploadStats = { pieces: 0, images: 0, lastMs: 0, maxMs: 0, maxPieces: 0, maxPieceMs: 0, maxFinishMs: 0 };

  constructor(
    private readonly io: TextureIo<Enc, Img, Tex>,
    private readonly reportError: (message: string) => void,
    options: TextureLoadOptions = {},
  ) {
    this.pieceTexels = Math.max(1, Math.floor(options.pieceTexels ?? DEFAULT_PIECE_TEXELS));
    this.decodeAhead = Math.max(1, Math.floor(options.decodeAhead ?? 2));
    this.budgetMs = options.budgetMs ?? DEFAULT_UPLOAD_BUDGET_MS;
  }

  /** Maps asked for whose full map is not yet shown. */
  pending(): number {
    return this.pendingMaps;
  }

  /** Maps asked for so far. */
  started(): number {
    return this.startedMaps;
  }

  /** Maps of which nothing is on screen yet: neither the reduced copy nor the full map. */
  unseen(): number {
    return this.unseenMaps;
  }

  setBudget(ms: number): void {
    this.budgetMs = Math.max(0, ms);
  }

  /**
   * Ask for a map. `show` is called with the reduced copy's texture when there is one and it is written (stage
   * 'coarse'), and with the full map's (stage 'full'); the reduced texture is destroyed after the second call.
   */
  request(url: string, coarseUrl: string | null, srgb: boolean, show: (texture: Tex, stage: Stage) => void): void {
    const map: MapState<Tex> = { show, unseen: true, done: false, coarse: null };
    this.pendingMaps++;
    this.startedMaps++;
    this.unseenMaps++;
    const job = (stage: Stage, u: string): Job<Enc, Img, Tex> => ({ map, stage, url: u, srgb, encoded: null, image: null, width: 0, height: 0, texture: null, row: 0 });
    const full = job('full', url);
    if (coarseUrl !== null) this.fetch(job('coarse', coarseUrl));
    if (this.coarseOnLink > 0) this.heldFull.push(full);
    else this.fetch(full);
  }

  /** Once per frame: write decoded images into their textures, in pieces, within the budget. */
  upload(): void {
    if (this.decoded.length === 0) return;
    const t0 = this.io.now();
    let pieces = 0;
    while (this.decoded.length > 0) {
      const job = this.decoded.find((j) => j.stage === 'coarse') ?? this.decoded[0]!;
      const rows = Math.min(job.height - job.row, Math.max(1, Math.floor(this.pieceTexels / job.width)));
      const texels = rows * job.width;
      const last = job.row + rows >= job.height;
      const before = this.io.now();
      // A frame's first piece is always written; another only when it and, with an image's last rows, the
      // mip chain fit what is left of the budget, by their running costs with a margin of a quarter.
      if (pieces > 0 && before - t0 + 1.25 * (this.msPerTexel * texels + (last ? this.finishMs : 0)) >= this.budgetMs) break;
      job.texture ??= this.io.create(job.url, job.width, job.height, job.srgb);
      this.io.write(job.texture, job.image!, job.width, job.row, rows);
      job.row += rows;
      pieces++;
      const written = this.io.now();
      const pieceMs = written - before;
      const perTexel = pieceMs / texels;
      this.msPerTexel += (perTexel - this.msPerTexel) * (perTexel > this.msPerTexel ? 0.5 : 0.05);
      if (pieceMs > this.stats.maxPieceMs) this.stats.maxPieceMs = pieceMs;
      if (last) {
        this.io.complete(job.texture, job.image!);
        job.image = null;
        this.decoded.splice(this.decoded.indexOf(job), 1);
        if (job.stage === 'full') this.places--;
        this.stats.images++;
        this.shown(job);
        this.decodeNext();
        const finishMs = this.io.now() - written;
        this.finishMs += (finishMs - this.finishMs) * (finishMs > this.finishMs ? 0.5 : 0.05);
        if (finishMs > this.stats.maxFinishMs) this.stats.maxFinishMs = finishMs;
      }
    }
    const ms = this.io.now() - t0;
    this.stats.pieces += pieces;
    this.stats.lastMs = ms;
    if (ms > this.stats.maxMs) this.stats.maxMs = ms;
    if (pieces > this.stats.maxPieces) this.stats.maxPieces = pieces;
  }

  private fetch(job: Job<Enc, Img, Tex>): void {
    if (job.stage === 'coarse') this.coarseOnLink++;
    this.io.fetch(job.url).then(
      (encoded) => {
        job.encoded = encoded;
        this.arrived.push(job);
        this.offLink(job);
        this.decodeNext();
      },
      (e: unknown) => {
        this.failed(job, e);
        this.offLink(job);
      },
    );
  }

  /** A reduced map has left the link: with the last of them, the full maps that were held are asked for. */
  private offLink(job: Job<Enc, Img, Tex>): void {
    if (job.stage !== 'coarse') return;
    this.coarseOnLink--;
    if (this.coarseOnLink > 0) return;
    for (const full of this.heldFull.splice(0)) this.fetch(full);
  }

  /** Decode what has arrived: every reduced copy at once (they are small), a full map when a place is free. */
  private decodeNext(): void {
    for (let i = 0; i < this.arrived.length; ) {
      const job = this.arrived[i]!;
      const full = job.stage === 'full';
      if (full && this.places >= this.decodeAhead) {
        i++;
        continue;
      }
      this.arrived.splice(i, 1);
      const encoded = job.encoded!;
      job.encoded = null;
      // A reduced copy whose full map is already shown has nothing left to stand in for.
      if (!full && job.map.done) continue;
      if (full) this.places++;
      this.io.decode(encoded).then(
        (d) => {
          job.image = d.image;
          job.width = d.width;
          job.height = d.height;
          this.decoded.push(job);
        },
        (e: unknown) => {
          if (full) this.places--;
          this.failed(job, e);
          this.decodeNext();
        },
      );
    }
  }

  private shown(job: Job<Enc, Img, Tex>): void {
    const map = job.map;
    const texture = job.texture!;
    if (job.stage === 'coarse') {
      if (map.done) {
        this.io.destroy(texture);
        return;
      }
      map.coarse = texture;
      map.show(texture, 'coarse');
      this.seen(map);
      return;
    }
    map.show(texture, 'full');
    this.seen(map);
    this.finish(map);
  }

  private seen(map: MapState<Tex>): void {
    if (!map.unseen) return;
    map.unseen = false;
    this.unseenMaps--;
  }

  /** The map is no longer pending; its reduced texture, if one is on screen, is given back. */
  private finish(map: MapState<Tex>): void {
    if (map.done) return;
    map.done = true;
    this.pendingMaps--;
    if (map.coarse) {
      this.io.destroy(map.coarse);
      map.coarse = null;
    }
  }

  private failed(job: Job<Enc, Img, Tex>, e: unknown): void {
    this.reportError(`texture ${job.url}: ${e instanceof Error ? e.message : String(e)}`);
    // A reduced copy that fails leaves the map waiting for its full one; a full map that fails ends the wait
    // (the error is on the page's list), with whatever stands in for it left on screen.
    if (job.stage !== 'full') return;
    const map = job.map;
    if (map.done) return;
    map.done = true;
    this.pendingMaps--;
    this.seen(map);
  }
}
