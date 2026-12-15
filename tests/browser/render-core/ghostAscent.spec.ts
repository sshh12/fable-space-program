/**
 * THE ATMOSPHERE SUITE's ONE RED, READ (round picture-stability 9, item 5): clouds.spec '2 km/s ascent through a cumulus
 * layer: no ghost trails' - 3.09 to 3.12 % of the pixels off by more than 30 % against its 3 % line (round 8, j9). Its
 * measure, as the suite takes it (the same lab, view, sun, steps and rule), with the failing pixels drawn: the converged
 * frame with every pixel the line counts marked red, beside the moving frame. And THE A/B THAT SAYS WHOSE IT IS: the same
 * climb with the core's resolve without its history (the stage `temporal` off: every frame resolves from itself). The
 * suite reads the HDR target ('hdr': the frame BEFORE the core's temporal resolve) in both frames, so the resolve's
 * history cannot be in its number; the A/B shows it on the page. Pictures out/screens/picture-stability-<GHOST_ROUND>/ghost/.
 *
 *   GHOST_ROUND=picture-stability-9 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/render-core/ghostAscent.spec.ts --project=functional --workers=1
 */
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { expectNoErrors, test, waitIdle } from '../harness';
import { openLab, PAD, setScene } from '../atmosphere/lab';

test.use({ viewport: { width: 1280, height: 720 } });

const EV = 14.6;
const OUT = path.join(process.cwd(), 'out', 'screens', process.env['GHOST_ROUND'] ?? 'picture-stability-9', 'ghost');

type Core = { setStages(s: Record<string, boolean>): unknown };

/** The frame's luminance (cd/m^2) over the suite's rectangle, from the HDR target or the resolved image, with its size. */
async function grab(page: Page, target: 'hdr' | 'resolved'): Promise<{ w: number; h: number; lum: number[]; rgb: number[] }> {
  return page.evaluate(async (t) => {
    const lab = window.__atmo!;
    const [W, H] = lab.app.renderer.frameContext!.renderSize;
    const r = { x: Math.floor(0.05 * W), y: Math.floor(0.05 * H), width: Math.floor(0.9 * W), height: Math.floor(0.9 * H) };
    const px = await lab.readLuminance(r, t);
    const lum: number[] = [];
    const rgb: number[] = [];
    for (let i = 0; i < px.data.length; i += 4) {
      lum.push(0.2126 * px.data[i]! + 0.7152 * px.data[i + 1]! + 0.0722 * px.data[i + 2]!);
      rgb.push(px.data[i]!, px.data[i + 1]!, px.data[i + 2]!);
    }
    return { w: r.width, h: r.height, lum, rgb };
  }, target);
}

/** The climb of the suite: 31 frames at 33.3 m a frame ending at `stop`, one frame each. */
async function climb(page: Page, stop: number): Promise<void> {
  const view = { ...PAD, headingDeg: 35, pitchDeg: 5, fovDeg: 70 };
  await page.evaluate(
    ({ v, end }) => {
      const lab = window.__atmo!;
      lab.app.setLoop(false);
      for (let alt = end - 30 * 33.3; alt <= end + 0.01; alt += 33.3) {
        lab.view({ ...v, alt });
        lab.app.renderFrame(1 / 60);
      }
    },
    { v: view, end: stop },
  );
}

/** A picture of luminance: x exposure (EV) through a plain filmic curve to sRGB; `mark` pixels red. */
function picture(w: number, h: number, rgb: number[], mark: boolean[] | null): Buffer {
  const png = new PNG({ width: w, height: h });
  const k = 1 / (1.2 * 2 ** EV);
  const curve = (v: number): number => Math.round(255 * Math.min(1, (v * k) / (1 + v * k)) ** (1 / 2.2));
  for (let i = 0; i < w * h; i++) {
    const o = 4 * i;
    if (mark && mark[i]) {
      png.data[o] = 255;
      png.data[o + 1] = 0;
      png.data[o + 2] = 0;
    } else {
      png.data[o] = curve(rgb[3 * i]!);
      png.data[o + 1] = curve(rgb[3 * i + 1]!);
      png.data[o + 2] = curve(rgb[3 * i + 2]!);
    }
    png.data[o + 3] = 255;
  }
  return PNG.sync.write(png);
}

test('the ascent at 2 km/s through a cumulus layer: the failing pixels, and the core\'s resolve with and without its history', async ({ page, pageLog }) => {
  test.setTimeout(600_000);
  fs.mkdirSync(OUT, { recursive: true });
  await openLab(page, `cover=0.4,3&relief=0&sky=0&ev=${EV}&coredebug=1`);
  const view = { ...PAD, headingDeg: 35, pitchDeg: 5, fovDeg: 70 };
  await setScene(page, { ...view, alt: 400 }, { azDeg: 160, elDeg: 55 });
  await page.evaluate(() => {
    window.__test!.setDeterministic(false);
    window.__test!.setPaused(true);
  });
  await waitIdle(page, 60);
  const report: Record<string, unknown> = {};
  for (const history of [true, false]) {
    await page.evaluate((on) => void (globalThis as unknown as { __core: Core }).__core.setStages({ temporal: on }), history);
    for (const stop of [1800, 3400]) {
      await climb(page, stop);
      const moving = await grab(page, 'hdr');
      const movingResolved = await grab(page, 'resolved');
      await page.evaluate(() => window.__atmo!.app.setLoop(true));
      await waitIdle(page, 60);
      const still = await grab(page, 'hdr');
      const stillResolved = await grab(page, 'resolved');
      const rule = (a: number[], b: number[]): { off: number; mean: number; mark: boolean[] } => {
        const m = b.reduce((s, v) => s + v, 0) / b.length;
        let off = 0;
        let sum = 0;
        const mark: boolean[] = [];
        for (let i = 0; i < b.length; i++) {
          const d = Math.abs(a[i]! - b[i]!);
          sum += d;
          const o = d > 0.3 * Math.max(b[i]!, 0.2 * m);
          mark.push(o);
          if (o) off++;
        }
        return { off: off / b.length, mean: sum / b.length / m, mark };
      };
      const hdr = rule(moving.lum, still.lum);
      const res = rule(movingResolved.lum, stillResolved.lum);
      // Where the failing pixels lie: their share in each fifth of the frame's height (rows from the top).
      const bands = [0, 1, 2, 3, 4].map((b) => {
        let n = 0;
        for (let y = Math.floor((b * still.h) / 5); y < Math.floor(((b + 1) * still.h) / 5); y++) for (let x = 0; x < still.w; x++) if (hdr.mark[y * still.w + x]) n++;
        return +((n / hdr.mark.length) * 100).toFixed(3);
      });
      const tag = `${history ? 'history' : 'nohistory'}-${stop}m`;
      fs.writeFileSync(path.join(OUT, `${tag}-moving.png`), picture(moving.w, moving.h, moving.rgb, null));
      fs.writeFileSync(path.join(OUT, `${tag}-converged-marked.png`), picture(still.w, still.h, still.rgb, hdr.mark));
      report[tag] = { hdr: { offPct: +(hdr.off * 100).toFixed(3), meanPct: +(hdr.mean * 100).toFixed(3) }, resolved: { offPct: +(res.off * 100).toFixed(3), meanPct: +(res.mean * 100).toFixed(3) }, offByFifthOfHeightPct: bands };
      console.log(`[ghost] ${tag}: the suite's measure (HDR target, before the resolve) ${(hdr.off * 100).toFixed(3)} % off (mean ${(hdr.mean * 100).toFixed(2)} %); the resolved image ${(res.off * 100).toFixed(3)} % off (mean ${(res.mean * 100).toFixed(2)} %); off by fifths of the height ${bands.join(' / ')} %`);
    }
  }
  fs.writeFileSync(path.join(OUT, 'ghost.json'), JSON.stringify(report, null, 1));
  await page.evaluate(() => void (globalThis as unknown as { __core: Core }).__core.setStages({ temporal: true }));
  await expectNoErrors(page, pageLog);
});

/**
 * The core's other state that a fast climb can leave behind: the sun-shadow cascades, staggered (the coarser ones are
 * captured every few frames, early after a move of 15 % of their radius). The same climb with no cascade shadow at all
 * (`shadowdebug=1`, the shadow chunk's switch 8): if the failing share falls, part of it is the cascades' lag.
 */
test('the same ascent without the sun-shadow cascades (what of the failing pixels is their lag)', async ({ page, pageLog }) => {
  test.setTimeout(600_000);
  fs.mkdirSync(OUT, { recursive: true });
  await openLab(page, `cover=0.4,3&relief=0&sky=0&ev=${EV}&coredebug=1&shadowdebug=1`);
  const view = { ...PAD, headingDeg: 35, pitchDeg: 5, fovDeg: 70 };
  await setScene(page, { ...view, alt: 400 }, { azDeg: 160, elDeg: 55 });
  await page.evaluate(() => {
    window.__test!.setDeterministic(false);
    window.__test!.setPaused(true);
  });
  await waitIdle(page, 60);
  const report: Record<string, unknown> = {};
  for (const flags of [0, 8]) {
    await page.evaluate((f) => window.__atmo!.app.renderer.setShadowDebug(f), flags);
    for (const stop of [1800]) {
      await climb(page, stop);
      const moving = await grab(page, 'hdr');
      await page.evaluate(() => window.__atmo!.app.setLoop(true));
      await waitIdle(page, 60);
      const still = await grab(page, 'hdr');
      const m = still.lum.reduce((s, v) => s + v, 0) / still.lum.length;
      let off = 0;
      const mark: boolean[] = [];
      for (let i = 0; i < still.lum.length; i++) {
        const o = Math.abs(moving.lum[i]! - still.lum[i]!) > 0.3 * Math.max(still.lum[i]!, 0.2 * m);
        mark.push(o);
        if (o) off++;
      }
      const tag = `shadows-${flags === 0 ? 'on' : 'off'}-${stop}m`;
      fs.writeFileSync(path.join(OUT, `${tag}-converged-marked.png`), picture(still.w, still.h, still.rgb, mark));
      report[tag] = { offPct: +((off / still.lum.length) * 100).toFixed(3) };
      console.log(`[ghost] ${tag}: the suite's measure ${((off / still.lum.length) * 100).toFixed(3)} % off`);
    }
  }
  fs.writeFileSync(path.join(OUT, 'ghost-shadows.json'), JSON.stringify(report, null, 1));
  await page.evaluate(() => window.__atmo!.app.renderer.setShadowDebug(0));
  await expectNoErrors(page, pageLog);
});
