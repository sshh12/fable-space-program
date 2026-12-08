/**
 * Worker of the giants feature: fetches and decodes a map off the main thread and hands the decoded image back
 * (transferred, not copied). For an equirectangular cloud-top map it also measures what the load normalisation
 * needs (photometry.ts): the mean LINEAR albedo per channel with the full-phase disc weights (cos^3 of the
 * planetocentric latitude), the area mean, the colour balance to the body's meanColor, and the area histograms of a
 * texel's brightest balanced channel over the whole map and over the equatorial band that stands for the disc's
 * centre (with the band's per-channel sums in each bin: the deck's ceiling compresses a texel by its brightest
 * channel, keeping its hue).
 */
import { HISTOGRAM_BINS, HISTOGRAM_TOP, type MapWorkerReply, type MapWorkerRequest } from './mapStats';
import { colourBalance, type Rgb } from './photometry';

const scope = self as unknown as { onmessage: ((e: MessageEvent<MapWorkerRequest>) => void) | null; postMessage(m: MapWorkerReply, transfer?: Transferable[]): void };

const LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

scope.onmessage = (e) => {
  const { id, url, measure, row, centreBandDeg, meanColor } = e.data;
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
      const latOf = (j: number): number => (0.5 - (j + 0.5) / h) * Math.PI;
      // Pass 1: the means.
      const disc = [0, 0, 0];
      const area = [0, 0, 0];
      let wDisc = 0;
      let wArea = 0;
      for (let j = 0; j < h; j++) {
        const ca = Math.cos(latOf(j));
        const c3 = ca * ca * ca;
        const r0 = j * w * 4;
        for (let i = 0; i < w; i++) {
          const o = r0 + i * 4;
          for (let c = 0; c < 3; c++) {
            const v = LINEAR[px[o + c]!]!;
            disc[c]! += v * c3;
            area[c]! += v * ca;
          }
        }
        wDisc += c3 * w;
        wArea += ca * w;
      }
      const discMean: Rgb = [disc[0]! / wDisc, disc[1]! / wDisc, disc[2]! / wDisc];
      const balance = colourBalance(discMean, meanColor);
      // Pass 2: the histograms of the brightest balanced channel.
      const bandRad = (centreBandDeg * Math.PI) / 180;
      const centreArea = new Float64Array(HISTOGRAM_BINS);
      const centreSums = [new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS), new Float64Array(HISTOGRAM_BINS)];
      const wholeArea = new Float64Array(HISTOGRAM_BINS);
      let wCentre = 0;
      for (let j = 0; j < h; j++) {
        const lat = latOf(j);
        const ca = Math.cos(lat);
        const inBand = Math.abs(lat) <= bandRad;
        const r0 = j * w * 4;
        for (let i = 0; i < w; i++) {
          const o = r0 + i * 4;
          const r = LINEAR[px[o]!]! * balance[0];
          const gg = LINEAR[px[o + 1]!]! * balance[1];
          const b = LINEAR[px[o + 2]!]! * balance[2];
          const bin = Math.min(HISTOGRAM_BINS - 1, Math.floor((Math.max(r, gg, b) / HISTOGRAM_TOP) * HISTOGRAM_BINS));
          wholeArea[bin]! += ca;
          if (inBand) {
            centreArea[bin]! += ca;
            centreSums[0]![bin]! += r * ca;
            centreSums[1]![bin]! += gg * ca;
            centreSums[2]![bin]! += b * ca;
          }
        }
        if (inBand) wCentre += ca * w;
      }
      if (!(wCentre > 0)) throw new Error(`${url}: no row of the map lies within ${centreBandDeg} deg of the equator`);
      const share = (a: Float64Array, wt: number): number[] => Array.from(a, (v) => v / wt);
      scope.postMessage(
        {
          id,
          bitmap,
          stats: {
            width: w,
            height: h,
            discMean,
            areaMean: [area[0]! / wArea, area[1]! / wArea, area[2]! / wArea],
            balance,
            centreArea: share(centreArea, wCentre),
            centreSums: [share(centreSums[0]!, wCentre), share(centreSums[1]!, wCentre), share(centreSums[2]!, wCentre)],
            wholeArea: share(wholeArea, wArea),
          },
        },
        [bitmap],
      );
    } catch (err) {
      scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
    }
  })();
};
