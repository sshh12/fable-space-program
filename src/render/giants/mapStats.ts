/** Messages between the giants feature and its map worker (mapWorker.ts). */

/** Bins of the brightest-channel histogram over linear values 0..1. */
export const HISTOGRAM_BINS = 1024;

export interface MapWorkerRequest {
  id: number;
  url: string;
  /** Measure the map for the load normalisation (equirectangular cloud-top maps). */
  measure: boolean;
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
}

export type MapWorkerReply = { id: number; bitmap: ImageBitmap; stats: MapStats | null } | { id: number; error: string };
