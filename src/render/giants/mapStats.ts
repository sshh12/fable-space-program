/** Messages between the giants feature and its map worker (mapWorker.ts). */
import type { CentreTerms, Rgb, Unprint, UnprintSpec } from './photometry';

export interface MapWorkerRequest {
  id: number;
  url: string;
  /**
   * An equirectangular cloud-top map to un-print (photometry.ts): the deck data's photometry and the shell at the disc's
   * centre; the worker fits the transform and hands back the deck's ALBEDO as the image. null: hand the image back as it is.
   */
  unprint: { spec: UnprintSpec; terms: CentreTerms } | null;
  /** Hand back the 8-bit RGBA texels of the image's first row instead of the image (the ring strip). */
  row: boolean;
  /** Not a map: make the weather's potential volume of this seed (weather.ts potentialVolume); `url` is then not fetched. */
  noiseSeed: number | null;
}

export interface MapStats {
  width: number;
  height: number;
  /** The transform the deck's albedo was made with, and what it gives (photometry.ts unprintFit). */
  fit: Unprint;
  /** The deck's mean albedo per channel with the full-phase disc weights (cos^3 of the latitude): drawn while the map uploads. */
  discMean: Rgb;
  /** The deck's area mean albedo per channel (cos of the latitude). */
  areaMean: Rgb;
  /** The deck's zonal mean albedo per row (row 0 north; r, g, b): the vortices' cores are drawn from its rows (weather.ts vortexSet). */
  rows: Float32Array<ArrayBuffer>;
  /** The map's local light-dark axis (photometry.ts axisOfBlocks): rgba per block, width x height blocks, row 0 north. */
  axis: { width: number; height: number; texels: Float32Array<ArrayBuffer> };
  /** Milliseconds the worker took to measure, fit and write the map. */
  fitMs: number;
}

export type MapWorkerReply =
  | { id: number; bitmap: ImageBitmap; stats: MapStats | null }
  | { id: number; row: Uint8Array<ArrayBuffer>; width: number }
  | { id: number; noise: Uint8Array<ArrayBuffer> }
  | { id: number; error: string };
