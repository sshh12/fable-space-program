/** Messages between the giants feature and its map worker (mapWorker.ts). */

/** Bins of each channel's histogram over linear values 0..1. */
export const HISTOGRAM_BINS = 1024;

export interface MapWorkerRequest {
  id: number;
  url: string;
  /** Measure the map for the load normalisation (equirectangular cloud-top maps). */
  measure: boolean;
  /** Hand back the 8-bit RGBA texels of the image's first row instead of the image (the ring strip). */
  row: boolean;
  /** Half width (deg of latitude) of the equatorial band whose histograms stand for the disc's centre. */
  centreBandDeg: number;
}

export interface MapStats {
  width: number;
  height: number;
  /** Mean linear albedo per channel with the full-phase disc weights (cos^3 of the latitude). */
  discMean: [number, number, number];
  /** Area mean per channel (cos of the latitude). */
  areaMean: [number, number, number];
  /** Area share of the map per bin of each channel's linear value (r, g, b; HISTOGRAM_BINS bins over 0..1 each). */
  channelHistograms: [number[], number[], number[]];
  /** The same over the equatorial band |latitude| <= centreBandDeg (shares of the band's area). */
  centreHistograms: [number[], number[], number[]];
}

export type MapWorkerReply =
  | { id: number; bitmap: ImageBitmap; stats: MapStats | null }
  | { id: number; row: Uint8Array<ArrayBuffer>; width: number }
  | { id: number; error: string };
