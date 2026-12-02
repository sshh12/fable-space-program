/**
 * The interior resolution minimum, measured (review finding 8, lead decision 8): what internal resolution
 * the cockpit needs for the instrument displays' text to stay legible, and what it costs.
 *
 * The cockpit of the integration lab (the real session in low orbit, paused, the commander's seat) at
 * 2560 x 1440: frame-exact captures at every pixel cap of the table with the interior minimum switched OFF
 * and every setting at Ultra, against the capture at the display's own pixels:
 *  - the TEXT blocks of the picture are found in the native capture: the 32 x 32 blocks with the most fine
 *    detail (the sum of the absolute Laplacian of the luminance), the top 3 % of the frame, which in the
 *    cabin are the glyphs of the displays and the panel legends;
 *  - LEGIBILITY at a cap is the mean, over those blocks, of the normalised cross-correlation of the cap's
 *    luminance with the native one: 1 is the same glyphs, and a smear that no longer shows the strokes
 *    falls towards 0;
 *  - the minimum is the lowest cap at which EVERY text block correlates with the native one by at least
 *    `THRESHOLD` (the worst block, not the mean: at 0.9 MP the mean is 0.88 while the values are smears);
 *    the crops of the densest text region at every cap are saved, and side by side
 *    (out/screens/capability-settings/interior-<cap>.png, interior-sheet.png), and LOOKED AT: the threshold
 *    is where the eye agrees (2026-12-01: at 1.6 MP the small rows are still doubled strokes, at 2 MP every
 *    value and label reads).
 * The cost: the GPU time of the cockpit frame at each cap with every setting at Low (what the Low preset
 * costs in the cabin with that minimum).
 * Output: out/capability-settings/interior.json.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench/interior.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import type { QualityProfile } from '@/core/contracts/render';
import { parseQualityTable } from '@/bench';
import { captureDeterministic, expect, test, withGpuLock } from '../harness';
import { expectClean, openIntegration, repoRoot } from '../integration/helpers';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(30 * 60_000);

const OUT = path.join(repoRoot, 'out', 'capability-settings');
const SCREENS = path.join(repoRoot, 'out', 'screens', 'capability-settings');
const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
const BLOCK = 32;
const TEXT_SHARE = 0.03;
const THRESHOLD = 0.95;
const CROP: [number, number] = [640, 400];
const NATIVE = 1000;

const luma = (png: PNG): Float32Array => {
  const out = new Float32Array(png.width * png.height);
  for (let i = 0; i < out.length; i++) out[i] = 0.2126 * png.data[4 * i]! + 0.7152 * png.data[4 * i + 1]! + 0.0722 * png.data[4 * i + 2]!;
  return out;
};

/** Fine detail per block: the sum of |Laplacian| of the luminance. */
function detail(l: Float32Array, w: number, h: number): { bx: number; by: number; energy: number }[] {
  const blocks: { bx: number; by: number; energy: number }[] = [];
  for (let by = 0; by + BLOCK <= h; by += BLOCK) {
    for (let bx = 0; bx + BLOCK <= w; bx += BLOCK) {
      let e = 0;
      for (let y = Math.max(1, by); y < Math.min(h - 1, by + BLOCK); y++) for (let x = Math.max(1, bx); x < Math.min(w - 1, bx + BLOCK); x++) e += Math.abs(4 * l[y * w + x]! - l[y * w + x - 1]! - l[y * w + x + 1]! - l[(y - 1) * w + x]! - l[(y + 1) * w + x]!);
      blocks.push({ bx, by, energy: e });
    }
  }
  return blocks;
}

/** Normalised cross-correlation of two luminance blocks. */
function ncc(a: Float32Array, b: Float32Array, w: number, bx: number, by: number): number {
  const n = BLOCK * BLOCK;
  let sa = 0;
  let sb = 0;
  for (let y = by; y < by + BLOCK; y++) {
    for (let x = bx; x < bx + BLOCK; x++) {
      sa += a[y * w + x]!;
      sb += b[y * w + x]!;
    }
  }
  const ma = sa / n;
  const mb = sb / n;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let y = by; y < by + BLOCK; y++) {
    for (let x = bx; x < bx + BLOCK; x++) {
      const da = a[y * w + x]! - ma;
      const db = b[y * w + x]! - mb;
      ab += da * db;
      aa += da * da;
      bb += db * db;
    }
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

function crop(png: PNG, x0: number, y0: number, w: number, h: number): PNG {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(png, out, x0, y0, w, h, 0, 0);
  return out;
}

test('the interior resolution minimum: the legibility of the instrument text per pixel cap against native, the crops, and the cost', async ({ page, pageLog }) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(SCREENS, { recursive: true });
  await withGpuLock(async () => {
    // The captures: the frozen start (deterministic, paused), as the reference checkpoints of the cabin are taken.
    const QUERY = 'sim=real&scenario=qa-leo&hud=0&withart=1&governor=off&paused=1';
    await openIntegration(page, `${QUERY}&deterministic=1`, { timeoutMs: 240_000 });
    await page.evaluate(() => window.__integration!.sitInCockpit(0, 0));
    await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 180_000 });
    const ids = await page.evaluate(() => window.__lab!.renderer.core.quality.settings().map((s) => s.setting.id));
    const at = (pixelCap: number, level: 'low' | 'ultra'): QualityProfile & { pixelFloor: number; interiorPixelMin: number } => ({ pixelCap, renderScaleMin: 1, pixelFloor: 0, interiorPixelMin: 0, targetFps: 60, levels: Object.fromEntries(ids.map((id) => [id, level])) });
    const caps = [...table.solver.pixelCaps.filter((c) => c < 0.97 * 3.6864), NATIVE];
    const captures = new Map<number, PNG>();
    for (const cap of [...caps].reverse()) {
      await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), at(cap, 'ultra'));
      captures.set(cap, PNG.sync.read(await captureDeterministic(page)));
    }
    const native = captures.get(NATIVE)!;
    const { width: w, height: h } = native;
    const ln = luma(native);
    const text = detail(ln, w, h)
      .sort((a, b) => b.energy - a.energy)
      .slice(0, Math.max(8, Math.round((TEXT_SHARE * w * h) / (BLOCK * BLOCK))));
    // The densest text region: the crop window that holds the most of the text blocks' energy.
    let best = { x: 0, y: 0, e: -1 };
    for (let y = 0; y + CROP[1] <= h; y += BLOCK) {
      for (let x = 0; x + CROP[0] <= w; x += BLOCK) {
        let e = 0;
        for (const b of text) if (b.bx >= x && b.bx + BLOCK <= x + CROP[0] && b.by >= y && b.by + BLOCK <= y + CROP[1]) e += b.energy;
        if (e > best.e) best = { x, y, e };
      }
    }
    // The costs: the same view on a page that runs (a held deterministic page draws no frames to time).
    const info = await openIntegration(page, QUERY, { timeoutMs: 240_000 });
    await page.evaluate(() => window.__integration!.sitInCockpit(0, 0));
    await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 180_000 });
    const rows: { cap: number; renderSize: [number, number]; legibility: number; worstBlock: number; gpuLowMs: number }[] = [];
    for (const cap of caps) {
      const img = captures.get(cap)!;
      const l = luma(img);
      const scores = text.map((b) => ncc(ln, l, w, b.bx, b.by));
      // The cost of the cabin at this resolution with every setting at Low (the Low preset with this minimum).
      await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), at(cap, 'low'));
      const gpu = await page.evaluate(async () => {
        const r = window.__lab!.renderer;
        await window.__test!.waitFrames(30);
        r.resetPerf();
        await window.__test!.waitFrames(120);
        return { ms: r.perfSnapshot().gpu.p50, size: r.frameContext!.renderSize };
      });
      rows.push({ cap, renderSize: [gpu.size[0], gpu.size[1]], legibility: scores.reduce((a, b) => a + b, 0) / scores.length, worstBlock: Math.min(...scores), gpuLowMs: gpu.ms });
      fs.writeFileSync(path.join(SCREENS, `interior-${cap === NATIVE ? 'native' : cap}.png`), PNG.sync.write(crop(img, best.x, best.y, CROP[0], CROP[1])));
    }
    // The crops side by side, lowest cap first (two rows).
    const perRow = Math.ceil(caps.length / 2);
    const sheet = new PNG({ width: perRow * CROP[0], height: 2 * CROP[1] });
    caps.forEach((cap, i) => PNG.bitblt(crop(captures.get(cap)!, best.x, best.y, CROP[0], CROP[1]), sheet, 0, 0, CROP[0], CROP[1], (i % perRow) * CROP[0], Math.floor(i / perRow) * CROP[1]));
    fs.writeFileSync(path.join(SCREENS, 'interior-sheet.png'), PNG.sync.write(sheet));
    const minimum = rows.find((r) => r.worstBlock >= THRESHOLD);
    fs.writeFileSync(path.join(OUT, 'interior.json'), JSON.stringify({ at: new Date().toISOString(), viewport: [w, h], textBlocks: text.length, crop: [best.x, best.y, ...CROP], threshold: THRESHOLD, rows, minimumCap: minimum ? minimum.cap : null, inTable: table.resolution.interiorPixels }, null, 2));
    for (const r of rows) console.log(`[interior] cap ${r.cap === NATIVE ? 'native' : `${r.cap} MP`} (${r.renderSize.join(' x ')}): legibility ${r.legibility.toFixed(3)} (worst block ${r.worstBlock.toFixed(2)}), the cabin at Low levels ${r.gpuLowMs.toFixed(2)} ms`);
    console.log(`[interior] ${text.length} text blocks; crop at ${best.x},${best.y}; the lowest cap whose worst text block is >= ${THRESHOLD}: ${minimum ? minimum.cap : 'none'}; the table has ${table.resolution.interiorPixels} MP`);
    // Legibility rises with the resolution, and a cap of the table passes.
    expect(rows.at(-1)!.legibility).toBeGreaterThan(0.999);
    expect(rows[0]!.legibility).toBeLessThan(rows.at(-1)!.legibility);
    expect(minimum).toBeDefined();
    // The table's interior minimum is that cap.
    expect(table.resolution.interiorPixels).toBe(minimum!.cap);
    await page.evaluate((p) => window.__lab!.renderer.setQuality!(p), at(NATIVE, 'ultra'));
    await expectClean(page, pageLog, info);
  });
});
