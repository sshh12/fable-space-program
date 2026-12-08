/**
 * Worker of the giants feature: fetches and decodes a map off the main thread and hands the decoded image back
 * (transferred, not copied). For an equirectangular cloud-top map it also measures what the load normalisation
 * needs (photometry.ts): the mean LINEAR albedo per channel with the full-phase disc weights (cos^3 of the
 * planetocentric latitude), the area mean, and area-weighted histograms of each channel over the whole map and over
 * the equatorial band that stands for the disc's centre.
 */
import { HISTOGRAM_BINS, type MapWorkerReply, type MapWorkerRequest } from './mapStats';

const scope = self as unknown as { onmessage: ((e: MessageEvent<MapWorkerRequest>) => void) | null; postMessage(m: MapWorkerReply, transfer?: Transferable[]): void };

const LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

scope.onmessage = (e) => {
  const { id, url, measure, row, centreBandDeg } = e.data;
  void (async (): Promise<void> => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      const bitmap = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      if (row) {
        // The first row's texels (a 2D canvas keeps premultiplied colour: where the alpha is tiny the colour is
        // coarse, and it counts for as little as its alpha in the premultiplied strip that is built from it).
        const canvas = new OffscreenCanvas(bitmap.width, 1);
        const g = canvas.getContext('2d', { willReadFrequently: true });
        if (!g) throw new Error(`${url}: no 2D context in the worker`);
        g.drawImage(bitmap, 0, 0);
        const texels = new Uint8Array(g.getImageData(0, 0, bitmap.width, 1).data);
        const width = bitmap.width;
        bitmap.close();
        scope.postMessage({ id, row: texels, width }, [texels.buffer]);
        return;
      }
      if (!measure) {
        scope.postMessage({ id, bitmap, stats: null }, [bitmap]);
        return;
      }
      const w = bitmap.width;
      const h = bitmap.height;
      const canvas = new OffscreenCanvas(w, h);
      const g = canvas.getContext('2d', { willReadFrequently: true });
      if (!g) throw new Error(`${url}: no 2D context in the worker`);
      g.drawImage(bitmap, 0, 0);
      const px = g.getImageData(0, 0, w, h).data;
      const disc = [0, 0, 0];
      const area = [0, 0, 0];
      let wDisc = 0;
      let wArea = 0;
      const hist = [new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS)];
      const centre = [new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS)];
      let wCentre = 0;
      const bandRad = (centreBandDeg * Math.PI) / 180;
      const bin = (v: number): number => Math.min(HISTOGRAM_BINS - 1, Math.floor(v * HISTOGRAM_BINS));
      for (let j = 0; j < h; j++) {
        const lat = (0.5 - (j + 0.5) / h) * Math.PI;
        const ca = Math.cos(lat);
        const c3 = ca * ca * ca;
        const inBand = Math.abs(lat) <= bandRad;
        const row = j * w * 4;
        for (let i = 0; i < w; i++) {
          const o = row + i * 4;
          const r = LINEAR[px[o]!]!;
          const gg = LINEAR[px[o + 1]!]!;
          const b = LINEAR[px[o + 2]!]!;
          disc[0]! += r * c3;
          disc[1]! += gg * c3;
          disc[2]! += b * c3;
          area[0]! += r * ca;
          area[1]! += gg * ca;
          area[2]! += b * ca;
          hist[0]![bin(r)]! += ca;
          hist[1]![bin(gg)]! += ca;
          hist[2]![bin(b)]! += ca;
          if (inBand) {
            centre[0]![bin(r)]! += ca;
            centre[1]![bin(gg)]! += ca;
            centre[2]![bin(b)]! += ca;
          }
        }
        wDisc += c3 * w;
        wArea += ca * w;
        if (inBand) wCentre += ca * w;
      }
      if (!(wCentre > 0)) throw new Error(`${url}: no row of the map lies within ${centreBandDeg} deg of the equator`);
      scope.postMessage(
        {
          id,
          bitmap,
          stats: {
            width: w,
            height: h,
            discMean: [disc[0]! / wDisc, disc[1]! / wDisc, disc[2]! / wDisc],
            areaMean: [area[0]! / wArea, area[1]! / wArea, area[2]! / wArea],
            channelHistograms: [Array.from(hist[0]!, (v) => v / wArea), Array.from(hist[1]!, (v) => v / wArea), Array.from(hist[2]!, (v) => v / wArea)],
            centreHistograms: [Array.from(centre[0]!, (v) => v / wCentre), Array.from(centre[1]!, (v) => v / wCentre), Array.from(centre[2]!, (v) => v / wCentre)],
          },
        },
        [bitmap],
      );
    } catch (err) {
      scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
    }
  })();
};
