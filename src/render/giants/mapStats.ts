/** Messages between the giants feature and its map worker (mapWorker.ts). */

/** Bins of the histograms of a texel's brightest BALANCED channel, over 0..HISTOGRAM_TOP. */
export const HISTOGRAM_BINS = 2048;
export const HISTOGRAM_TOP = 2;

export interface MapWorkerRequest {
  id: number;
  url: string;
  /** Measure the map for the load normalisation (equirectangular cloud-top maps). */
  measure: boolean;
  /** Hand back the 8-bit RGBA texels of the image's first row instead of the image (the ring strip). */
  row: boolean;
  /** Half width (deg of latitude) of the equatorial band that stands for the disc's centre. */
  centreBandDeg: number;
  /** The body's `render.meanColor`: the map is balanced to its chromaticity before the brightest channel is taken. */
  meanColor: [number, number, number];
  /** With a measured map: its local contrast at the source's resolution (detail.ts localContrast), or null. */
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
  /** Mean linear albedo per channel with the full-phase disc weights (cos^3 of the latitude). */
  discMean: [number, number, number];
  /** Area mean per channel (cos of the latitude). */
  areaMean: [number, number, number];
  /** The colour balance (photometry.ts colourBalance of discMean to meanColor). */
  balance: [number, number, number];
  /** The deck detail's tint from the map's own belts and zones (detail.ts detailTint). */
  tint: [number, number, number];
  /**
   * The equatorial band |latitude| <= centreBandDeg (the disc's centre), by the brightest balanced channel m of a
   * texel (bin i holds m in [i, i + 1) x HISTOGRAM_TOP / HISTOGRAM_BINS): per bin the area share, and per channel the
   * area-weighted sum of the balanced value (as shares of the band's area).
   */
  centreArea: number[];
  centreSums: [number[], number[], number[]];
  /** The whole map's area share per bin of the brightest balanced channel. */
  wholeArea: number[];
}

export type MapWorkerReply =
  | { id: number; bitmap: ImageBitmap; stats: MapStats | null; contrast: ContrastMap | null }
  | { id: number; row: Uint8Array<ArrayBuffer>; width: number }
  | { id: number; noise: Uint8Array<ArrayBuffer> }
  | { id: number; error: string };
