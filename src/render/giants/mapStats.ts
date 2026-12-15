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
  /** With an un-printed map: its local contrast at the source's resolution (detail.ts localContrast), or null. */
  contrast: { texelKm: number; resolvedKm: number } | null;
  /** Not a map: make the detail's noise volume of this seed (detail.ts noiseVolume); `url` is then not fetched. */
  noiseSeed: number | null;
}

/** The map's local contrast at half its resolution, 8 bits (detail.ts localContrast). */
export interface ContrastMap {
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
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
  /** The deck detail's tint from the deck's own belts and zones (detail.ts detailTint). */
  tint: Rgb;
  /** Milliseconds the worker took to measure, fit and write the map. */
  fitMs: number;
}

export type MapWorkerReply =
  | { id: number; bitmap: ImageBitmap; stats: MapStats | null; contrast: ContrastMap | null }
  | { id: number; row: Uint8Array<ArrayBuffer>; width: number }
  | { id: number; noise: Uint8Array<ArrayBuffer> }
  | { id: number; error: string };
