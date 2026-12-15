/**
 * THE CABIN BY DAY, BEFORE | AFTER (round picture-stability 5, item 1; the meter's rule 9: the cabin's brightest tenth
 * at or under 0.6 pre-exposed, post/exposure.ts INTERIOR_TENTH_*). The three cabin checkpoints of the image gate
 * (sweep-cockpit-leo, sweep-app-cockpit, lunar-surface-cockpit) opened as the gate opens them (their page with
 * `coredebug=1` added for the core's measurement handle, which changes no pixel; then their setup steps) and captured
 * frame-exactly twice on one load: AFTER, the game's meter (the stage `meterCabinTenth` on; under the first-capture rule:
 * a lead-in, then two captures identical to the bit) and BEFORE, the rule off (`__core.setStages({ meterCabinTenth:
 * false })`). Each capture restarts every temporal sequence and meters the exposure from nothing, so the two frames
 * differ by the rule alone.
 *
 * Per checkpoint it writes out/screens/picture-stability-5/cabin/<name>-before.png and -after.png (full size, the
 * manifest's viewport), <name>-meter-before.json / -after.json (the meter's read-outs and input: the replay of its
 * rules), and prints the EVs, the pixels that changed between the two and against the reference image on disk. The
 * crops (the ADI, the sunlit panel face) are cut from the PNGs outside the browser (out/scratch/picture-stability-5/
 * crops.mjs). A measure, not a gate: it asserts that both captures ran and that the rule never opens the camera.
 *
 *   STABILITY_ROUND / CABIN_TAG: the output directory under out/screens (default picture-stability-5 / cabin).
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/render-core/cabinTenth.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { assertDiscreteGpu, captureDeterministic, captureReference, expect, openPage, readBaselineManifest, runBaselineSteps, test } from '../harness';
import { repoRoot } from '../integration/helpers';

const manifest = readBaselineManifest();
const [width, height] = manifest.viewport;
const OUT = path.join(repoRoot, 'out', 'screens', process.env['STABILITY_ROUND'] ?? 'picture-stability-5', process.env['CABIN_TAG'] ?? 'cabin');
const CABINS = ['sweep-cockpit-leo', 'sweep-app-cockpit', 'lunar-surface-cockpit'];

test.use({ viewport: { width, height }, deviceScaleFactor: 1 });
test.describe.configure({ timeout: 6 * 60_000 });

/** Pixels that differ between two PNGs and by how many levels at most (the largest channel). */
function diff(a: Buffer, b: Buffer): { changed: number; maxLevels: number } {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  if (A.width !== B.width || A.height !== B.height) throw new Error('size mismatch');
  let changed = 0;
  let maxLevels = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i]! - B.data[i]!), Math.abs(A.data[i + 1]! - B.data[i + 1]!), Math.abs(A.data[i + 2]! - B.data[i + 2]!));
    if (d === 0) continue;
    changed++;
    if (d > maxLevels) maxLevels = d;
  }
  return { changed, maxLevels };
}

/**
 * Boxes of each cabin (x, y, w, h at the manifest's viewport; found on round 4's look-4 pictures) whose PRE-EXPOSED
 * luminance is read from the resolved HDR image of each capture (`readHdrPixels('resolved')`): what the displays' faces
 * and the lit paint stand at, against the knee (0.7) - the measure for the displays' request (a display's white never
 * over the panel's white card in the cabin's light).
 */
const HDR_BOXES: Record<string, Record<string, [number, number, number, number]>> = {
  'sweep-cockpit-leo': { adi: [60, 270, 170, 170], 'mfd2-orbit': [490, 245, 300, 220], 'mfd3-systems': [990, 245, 290, 220], 'sunlit-face-right': [1040, 0, 240, 110], 'sunlit-face-left': [0, 0, 200, 110], 'panel-centre': [360, 170, 100, 330], frame: [0, 0, 1280, 720] },
  'sweep-app-cockpit': { adi: [130, 450, 160, 160], 'lit-face-left': [0, 100, 300, 250], 'lit-face-right': [960, 220, 320, 160], frame: [0, 0, 1280, 720] },
  'lunar-surface-cockpit': { 'window-ground': [450, 270, 460, 130], 'lit-well': [900, 60, 140, 380], frame: [0, 0, 1280, 720] },
};
async function hdrBoxes(page: Page, boxes: Record<string, [number, number, number, number]>): Promise<Record<string, Record<string, number>>> {
  return page.evaluate(async (bx) => {
    const core = (globalThis as unknown as { __core: { renderer: { readHdrPixels(t: 'hdr' | 'resolved'): Promise<{ width: number; height: number; data: Float32Array }> } } }).__core;
    const px = await core.renderer.readHdrPixels('resolved');
    const sx = px.width / 1280;
    const sy = px.height / 720;
    const out: Record<string, Record<string, number>> = {};
    for (const [name, [x0, y0, w, h]] of Object.entries(bx)) {
      const ls: number[] = [];
      for (let y = Math.floor(y0 * sy); y < Math.min(px.height, Math.floor((y0 + h) * sy)); y++) {
        for (let x = Math.floor(x0 * sx); x < Math.min(px.width, Math.floor((x0 + w) * sx)); x++) {
          const i = (y * px.width + x) * 4;
          const l = 0.2126 * px.data[i]! + 0.7152 * px.data[i + 1]! + 0.0722 * px.data[i + 2]!;
          if (l >= 0) ls.push(l);
        }
      }
      ls.sort((a, b) => a - b);
      const at = (q: number): number => +ls[Math.min(ls.length - 1, Math.floor(q * ls.length))]!.toPrecision(4);
      out[name] = { p50: at(0.5), p90: at(0.9), p99: at(0.99), max: at(1), over07: +(ls.filter((l) => l > 0.7).length / ls.length).toFixed(4) };
    }
    return out;
  }, boxes);
}

test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

for (const name of CABINS) {
  test(`cabin ${name}: the rule off | on, one load`, async ({ page }) => {
    const entry = manifest.checkpoints[name]!;
    const u = entry.page!;
    await openPage(page, `${u}${u.includes('?') ? '&' : '?'}coredebug=1`, { timeoutMs: 180_000 });
    await assertDiscreteGpu(page);
    await runBaselineSteps(page, entry.setup ?? [], 180_000);
    const setRule = (on: boolean): Promise<void> => page.evaluate((v) => void (globalThis as unknown as { __core: { setStages(s: Record<string, boolean>): unknown } }).__core.setStages({ meterCabinTenth: v }), on);
    const read = (): Promise<{ info: Record<string, number>; input: unknown }> =>
      page.evaluate(() => {
        const r = (globalThis as unknown as { __core: { renderer: { meterInput(): unknown; exposureInfo(): Record<string, number> } } }).__core.renderer;
        return { info: r.exposureInfo(), input: r.meterInput() };
      });
    const images: Record<string, Buffer> = {};
    const evs: Record<string, number> = {};
    for (const [arm, on] of [['after', true], ['before', false]] as const) {
      await setRule(on);
      const image = arm === 'after' ? (await captureReference(page, entry.frames, `checkpoint "${name}" with rule 9`)).image : await captureDeterministic(page, entry.frames);
      const m = await read();
      const hdr = await hdrBoxes(page, HDR_BOXES[name]!);
      images[arm] = image;
      evs[arm] = m.info['ev100']!;
      fs.writeFileSync(path.join(OUT, `${name}-${arm}.png`), image);
      fs.writeFileSync(path.join(OUT, `${name}-meter-${arm}.json`), JSON.stringify({ ...m, hdrBoxes: hdr }));
      console.log(`[cabin] ${name} ${arm}: EV ${evs[arm]!.toFixed(4)}; pre-exposed luminance by box (resolved HDR) ${JSON.stringify(hdr)}`);
    }
    await setRule(true);
    const own = diff(images['before']!, images['after']!);
    const refFile = path.join(repoRoot, manifest.dir, entry.file!);
    const ref = fs.existsSync(refFile) ? fs.readFileSync(refFile) : null;
    const against = ref ? { before: diff(ref, images['before']!), after: diff(ref, images['after']!) } : null;
    console.log(
      `[cabin] ${name}: EV before ${evs['before']!.toFixed(4)} -> after ${evs['after']!.toFixed(4)} (${(evs['after']! - evs['before']!).toFixed(3)} EV); ` +
        `the rule's own change ${own.changed} px, up to ${own.maxLevels} levels; against the reference on disk (recorded ${entry.recorded?.at ?? '?'} on ${entry.recorded?.commit ?? '?'}) ${JSON.stringify(against)} -> ${path.relative(repoRoot, OUT)}`,
    );
    // The rule is a floor: it never opens the camera.
    expect(evs['after']!).toBeGreaterThanOrEqual(evs['before']! - 1e-6);
  });
}
