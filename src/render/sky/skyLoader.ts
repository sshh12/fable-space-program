/**
 * THE SKY'S DATA IN STAGES, FROM A FILE SET (cold-start, items 2 and 3): what the sky feature reads, in which
 * order, and where from.
 *
 * WHERE FROM (`SkyFiles`). A deployment serves the sky as the file set `sky` of the packs, not as plain files:
 *   packSkyFiles(source)  reads `file('sky', path)` and `fileRange('sky', path, from, length)` of the page's pack
 *                         reader (the boot pack answers the manifest, the catalogue and every face's coarse
 *                         stage from memory: deploy/boot-manifest.json);
 *   urlSkyFiles(base)     reads the dev server's plain files under `base` (`RenderContext.skyUrl`), a range with a
 *                         Range header (a server that answers 200 with the whole file is cut to the range).
 *
 * IN WHICH ORDER (`milkyWayStages`). A face file is the full mip chain of one cube face, finest level first
 * (skyData.ts `faceMipLayout`), 22.37 MB at 2048^2; the loader read all six whole before the sky reported idle:
 * 134.2 MB that nothing of the title's picture shows. In stages, per face:
 *   coarse  the levels of at most COARSE_FACE_SIZE texels (256^2 and below: 349,524 bytes, one range at the file's
 *           end, in the boot pack). The cube is complete with these: a blurred Milky Way, right in place and
 *           brightness.
 *   colour  the levels between the coarse ones and the largest the feature keeps in colour (1024^2 and 512^2 at the
 *           default limit: 5.24 MB a face), one range. Written into the same texture, refined in place.
 *   detail  the level just finer than the colour chain, kept as luminance (2048^2: 16.78 MB a face), one range.
 * Every stage is one byte range of the face file and names the mips it carries with their offsets INSIDE the range.
 * The stages of a face are disjoint and together are exactly the bytes the whole-file loader used.
 *
 * NOT WIRED YET: the sky feature (feature.ts `loadSky`) still reads whole files by address. Request
 * sky-lighting-12 has the change (that file holds another builder's uncommitted work and was not touched).
 */
import { faceMipLayout } from './skyData';

/** The sky's files: a whole file, or a byte range of one. Paths are relative to the set (the sky manifest's names). */
export interface SkyFiles {
  file(path: string): Promise<Uint8Array>;
  range(path: string, from: number, length: number): Promise<Uint8Array>;
}

/** The pack reader's part used here (`PackTileSource` of src/terrain has both). */
export interface FileSetReader {
  file(set: string, relPath: string): Promise<Uint8Array>;
  fileRange(set: string, relPath: string, from: number, length: number): Promise<Uint8Array>;
}

/** The name of the sky's file set in the pack list (deploy/pack-sets.json). */
export const SKY_FILE_SET = 'sky';

export function packSkyFiles(source: FileSetReader, set: string = SKY_FILE_SET): SkyFiles {
  return { file: (path) => source.file(set, path), range: (path, from, length) => source.fileRange(set, path, from, length) };
}

export function urlSkyFiles(base: string, fetchFn: (input: string, init?: RequestInit) => Promise<Response> = (input, init) => fetch(input, init)): SkyFiles {
  const root = base.replace(/\/+$/, '');
  return {
    async file(path) {
      const r = await fetchFn(`${root}/${path}`);
      if (!r.ok) throw new Error(`${root}/${path}: HTTP ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    },
    async range(path, from, length) {
      const r = await fetchFn(`${root}/${path}`, { headers: { Range: `bytes=${from}-${from + length - 1}` } });
      if (!r.ok) throw new Error(`${root}/${path}: HTTP ${r.status}`);
      const body = new Uint8Array(await r.arrayBuffer());
      if (r.status === 206 && body.length === length) return body;
      // A server without ranges answers 200 with the whole file.
      if (r.status === 200 && body.length >= from + length) return body.subarray(from, from + length);
      throw new Error(`${root}/${path}: answered ${r.status} with ${body.length} bytes for the range [${from}, ${from + length})`);
    },
  };
}

/** The largest face size of the coarse stage, texels: what the boot pack holds of every face. */
export const COARSE_FACE_SIZE = 256;

export interface MilkyWayStage {
  name: 'coarse' | 'colour' | 'detail';
  /** The stage's byte range of a face file. */
  from: number;
  length: number;
  /** The mips of the colour texture the range carries: the texture's mip level, the face size, the offset inside the range. */
  mips: { mipLevel: number; size: number; offset: number }[];
  /** The level kept as luminance (the `detail` stage only): its size and offset inside the range. */
  luminance: { size: number; offset: number } | null;
}

export interface MilkyWayPlan {
  /** Baked levels finer than the colour texture (skipped: `faceSize >> skip` is the texture's face size). */
  skip: number;
  faceSize: number;
  mipLevelCount: number;
  /** Face size of the luminance detail texture, 0 without one. */
  detailSize: number;
  /** The first mip level of the colour texture that the coarse stage fills (the view's base level until `colour` is in). */
  coarseMipLevel: number;
  /** In loading order. Stages without bytes are left out (a face no larger than the coarse size has only `coarse`). */
  stages: MilkyWayStage[];
}

/**
 * The stages of one Milky Way face of `faceSize`^2 with `mipLevels` baked levels, for a feature that keeps at most
 * `limit`^2 in colour and, when `wantDetail`, the next finer level as luminance (the sky feature's own rule).
 */
export function milkyWayStages(faceSize: number, mipLevels: number, limit: number, wantDetail: boolean, coarseSize: number = COARSE_FACE_SIZE): MilkyWayPlan {
  const layout = faceMipLayout(faceSize, mipLevels);
  const end = layout[mipLevels - 1]!.offset + layout[mipLevels - 1]!.size ** 2 * 4;
  let skip = 0;
  while (faceSize >> skip > limit && skip < mipLevels - 1) skip++;
  // The first baked level of the coarse stage: at most `coarseSize`, never finer than the colour chain's top.
  let coarse = skip;
  while (layout[coarse]!.size > coarseSize && coarse < mipLevels - 1) coarse++;
  const stage = (name: MilkyWayStage['name'], first: number, last: number, luminance: boolean): MilkyWayStage => {
    const from = layout[first]!.offset;
    const to = last + 1 < mipLevels ? layout[last + 1]!.offset : end;
    return {
      name,
      from,
      length: to - from,
      mips: luminance ? [] : Array.from({ length: last - first + 1 }, (_, i) => ({ mipLevel: first + i - skip, size: layout[first + i]!.size, offset: layout[first + i]!.offset - from })),
      luminance: luminance ? { size: layout[first]!.size, offset: 0 } : null,
    };
  };
  const stages: MilkyWayStage[] = [stage('coarse', coarse, mipLevels - 1, false)];
  if (coarse > skip) stages.push(stage('colour', skip, coarse - 1, false));
  const detail = skip > 0 && wantDetail;
  if (detail) stages.push(stage('detail', skip - 1, skip - 1, true));
  return { skip, faceSize: faceSize >> skip, mipLevelCount: mipLevels - skip, detailSize: detail ? (faceSize >> skip) * 2 : 0, coarseMipLevel: coarse - skip, stages };
}
