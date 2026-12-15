/**
 * A SHEET OF PICTURES ALREADY SAVED, for the lead's eyes (round picture-stability 9): rows of labelled cells drawn on a
 * canvas in a blank page (labels in the page's font), saved as one PNG. No app page is opened; nothing is measured.
 * SHEET_SPEC names a JSON file: { "file": "<out png>", "title": "...", "cellWidth": 480,
 * "rows": [{ "label": "...", "cells": [{ "label": "...", "file": "<png>" }] }] }.
 *
 *   SHEET_SPEC=out/scratch/picture-stability-9/sheet-giants.json node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/sheetOf.spec.ts --project=functional --workers=1
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { test } from '../harness';

interface SheetSpec {
  file: string;
  title: string;
  cellWidth?: number;
  rows: { label: string; cells: { label: string; file: string }[] }[];
}

/** A picture scaled to `width` pixels (box filter over whole source pixels), as a PNG data URL, with its height. */
function scaled(file: string, width: number): { data: string; height: number } {
  const src = PNG.sync.read(fs.readFileSync(file));
  const factor = Math.max(1, src.width / width);
  const w = Math.round(src.width / factor);
  const h = Math.round(src.height / factor);
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * factor);
      const y0 = Math.floor(y * factor);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * factor));
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * factor));
      const acc = [0, 0, 0];
      let n = 0;
      for (let yy = y0; yy < y1 && yy < src.height; yy++) {
        for (let xx = x0; xx < x1 && xx < src.width; xx++) {
          for (let c = 0; c < 3; c++) acc[c]! += src.data[4 * (yy * src.width + xx) + c]!;
          n++;
        }
      }
      const o = 4 * (y * w + x);
      for (let c = 0; c < 3; c++) out.data[o + c] = Math.round(acc[c]! / Math.max(1, n));
      out.data[o + 3] = 255;
    }
  }
  return { data: `data:image/png;base64,${PNG.sync.write(out).toString('base64')}`, height: h };
}

test('a sheet of saved pictures (SHEET_SPEC)', async ({ page }) => {
  const specFile = process.env['SHEET_SPEC'];
  test.skip(!specFile, 'no SHEET_SPEC');
  const spec = JSON.parse(fs.readFileSync(specFile!, 'utf8')) as SheetSpec;
  const cw = spec.cellWidth ?? 480;
  const rows = spec.rows.map((r) => ({ label: r.label, cells: r.cells.map((c) => ({ label: c.label, ...scaled(c.file, cw) })) }));
  await page.setContent('<html><body style="margin:0;background:#16181c"></body></html>');
  // (Every image decoded before it is drawn: drawImage of an image not yet decoded draws nothing.)
  const png = await page.evaluate(
    async ({ title, rows, cw }) => {
      const imgs = await Promise.all(rows.map((r) => Promise.all(r.cells.map(async (c) => {
        const img = new Image();
        img.src = c.data;
        await img.decode();
        return img;
      }))));
      const cols = Math.max(...rows.map((r) => r.cells.length));
      const heights = rows.map((r) => Math.max(...r.cells.map((c) => c.height)));
      const canvas = document.createElement('canvas');
      canvas.width = cols * cw + (cols + 1) * 6;
      canvas.height = 44 + heights.reduce((a, h) => a + h + 46, 0) + 6;
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#16181c';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#e8e8e8';
      g.font = 'bold 18px sans-serif';
      g.fillText(title, 8, 28);
      let y = 44;
      rows.forEach((r, i) => {
        g.font = 'bold 14px sans-serif';
        g.fillStyle = '#9fd0ff';
        g.fillText(r.label, 8, y + 17);
        y += 26;
        let x = 6;
        r.cells.forEach((c, k) => {
          g.drawImage(imgs[i]![k]!, x, y);
          g.font = '12px sans-serif';
          g.fillStyle = '#e8e8e8';
          g.fillText(c.label, x + 2, y + heights[i]! + 15);
          x += cw + 6;
        });
        y += heights[i]! + 20;
      });
      return canvas.toDataURL('image/png');
    },
    { title: spec.title, rows, cw },
  );
  fs.mkdirSync(path.dirname(spec.file), { recursive: true });
  fs.writeFileSync(spec.file, Buffer.from(png.split(',')[1]!, 'base64'));
  console.log(`[sheet] ${spec.file}`);
});
