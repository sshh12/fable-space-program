/**
 * A DISPLAY CURVE ON EVERY REFERENCE CHECKPOINT (round picture-stability 4, item 1; round 6, item 1: the shoulder's second
 * form). Each checkpoint of tests/browser/baselines.manifest.json opened as the image gate opens it (its page with
 * `coredebug=1` added for the core's measurement handle, which changes no pixel; then its setup steps) and captured on
 * one load under three curves (`__core.setLook`): THE GAME'S (look 4 since e19f04d5, under the first-capture rule: a
 * lead-in, then two captures identical to the bit; held against the reference image), THE PROPOSAL (look 7, the second
 * form) and THE ONE BEFORE (look 3, for the sheets). The meter's rules do not follow the look, so on one load the frames
 * differ by the display curve alone. A measure, not a gate, and it records nothing: the reference images are the lead's.
 *
 * Per checkpoint it writes out/screens/<CURVE_ROUND>/curve/<name>-look<l>.png and <name>.json: each capture against the
 * reference image (the pixels that changed and by how many levels at most), THE CURVE ALONE (the proposal against the
 * game's look on this load: what would move with the curve if nothing else moved), and THE MEASURE OF "NOTHING UNDER THE
 * KNEE MOVES": of the curve alone, the pixels whose level under the game's look (the largest channel) is under the knee's
 * level less the dither (215: the knee is 217 for a grey, and the pass's triangular dither moves a level by one at most)
 * and that differ - it must be zero (asserted), with the counts under 216 and 217 beside it.
 *
 * Environment: CURVE_ONLY=a,b (the named checkpoints only), CURVE_ROUND (default picture-stability-6), CURVE_GAME (4),
 * CURVE_NEW (7), CURVE_BEFORE (3; 'none' for no third capture).
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/curveSheets.spec.ts --project=functional
 * The sheets are made outside the browser from the PNGs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { assertDiscreteGpu, captureDeterministic, captureReference, expect, expectNoErrors, openPage, readBaselineManifest, runBaselineSteps, test } from '../harness';
import { repoRoot } from '../integration/helpers';

const manifest = readBaselineManifest();
const [width, height] = manifest.viewport;
const list = (v: string | undefined): string[] => (v ?? '').split(',').map((s) => s.trim()).filter((s) => s !== '');
const only = list(process.env['CURVE_ONLY']);
// (Round 7's flip: the game's look is 11, the family's member 10b; the default proposal is the curve before it, look 4.)
const GAME = Number(process.env['CURVE_GAME'] ?? 11);
const NEW = Number(process.env['CURVE_NEW'] ?? 4);
const BEFORE = process.env['CURVE_BEFORE'] === 'none' ? null : Number(process.env['CURVE_BEFORE'] ?? 3);
/** CURVE_ALSO=a,b: further looks captured on the same load for the sheets (round 6: 9, look 8 at hueKeep 0.5). */
const ALSO = list(process.env['CURVE_ALSO']).map(Number).filter((l) => l > 0);
const OUT = path.join(repoRoot, 'out', 'screens', process.env['CURVE_ROUND'] ?? 'picture-stability-6', 'curve');
/** The knee's level for a grey (tonemap.ts: 0.7 pre-exposed, 217.0) and the thresholds of the measure. */
const UNDER = [215, 216, 217];

test.use({ viewport: { width, height }, deviceScaleFactor: 1 });
test.describe.configure({ timeout: 5 * 60_000 });

interface Stats {
  changed: number;
  maxLevels: number;
  /** Pixels whose level in the first image is under each threshold of UNDER and whose level in the second differs. */
  underKneeChanged: Record<string, number>;
  /** Of the frame: pixels whose level in the first image is at or over the knee (217). */
  overKnee: number;
  /** The changed pixels' box: x0, y0, x1, y1 (null: none changed). */
  box: [number, number, number, number] | null;
}

function compare(first: Buffer, second: Buffer): Stats {
  const A = PNG.sync.read(first);
  const B = PNG.sync.read(second);
  if (A.width !== B.width || A.height !== B.height) throw new Error('size mismatch');
  let changed = 0;
  let maxLevels = 0;
  let overKnee = 0;
  let box: [number, number, number, number] | null = null;
  const under = UNDER.map(() => 0);
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i]! - B.data[i]!), Math.abs(A.data[i + 1]! - B.data[i + 1]!), Math.abs(A.data[i + 2]! - B.data[i + 2]!));
    const level = Math.max(A.data[i]!, A.data[i + 1]!, A.data[i + 2]!);
    if (level >= 217) overKnee++;
    if (d === 0) continue;
    changed++;
    if (d > maxLevels) maxLevels = d;
    const x = (i / 4) % A.width;
    const y = Math.floor(i / 4 / A.width);
    box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
    UNDER.forEach((u, k) => {
      if (level < u) under[k]!++;
    });
  }
  return { changed, maxLevels, underKneeChanged: Object.fromEntries(UNDER.map((u, k) => [`under${u}`, under[k]!])), overKnee, box };
}

const names = Object.keys(manifest.checkpoints).filter((n) => manifest.checkpoints[n]!.page && manifest.checkpoints[n]!.status === 'recorded' && (only.length === 0 || only.includes(n)));

test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

for (const name of names) {
  test(`curve ${name}`, async ({ page }) => {
    const entry = manifest.checkpoints[name]!;
    const u = entry.page!;
    await openPage(page, `${u}${u.includes('?') ? '&' : '?'}coredebug=1`, { timeoutMs: 180_000 });
    await assertDiscreteGpu(page);
    await runBaselineSteps(page, entry.setup ?? [], 180_000);
    const reference = fs.readFileSync(path.join(repoRoot, manifest.dir, entry.file!));
    const setLook = (look: number): Promise<void> => page.evaluate((l) => (globalThis as unknown as { __core: { setLook(l: number): void } }).__core.setLook(l), look);
    const looks = [GAME, NEW, ...(BEFORE === null ? [] : [BEFORE]), ...ALSO];
    const out: Record<string, unknown> = { name, exact: entry.exact === true, looks };
    for (const look of looks) {
      await setLook(look);
      // (The first-capture rule for the load's first look - the game's; each later capture restarts every temporal
      // sequence and the exposure from their origin as the first did, so one frame-exact capture each is that frame.)
      const taken = look === GAME ? await captureReference(page, entry.frames, `checkpoint "${name}" under look ${look}`) : { image: await captureDeterministic(page, entry.frames), leadIn: null };
      fs.writeFileSync(path.join(OUT, `${name}-look${look}.png`), taken.image);
      const s = compare(reference, taken.image);
      out[`look${look}`] = { ...s, leadInDiffering: taken.leadIn ? (taken.leadIn.identical ? 0 : taken.leadIn.differingPixels) : null };
      console.log(`[curve] ${name} look ${look}: against the reference ${s.changed} px changed, by up to ${s.maxLevels} levels, box ${JSON.stringify(s.box)}`);
    }
    await setLook(GAME);
    // The curve alone: the proposal against the game's look on this load (round 7: and each further look of CURVE_ALSO).
    const proposals = [NEW, ...ALSO.filter((l) => l !== GAME && l !== NEW)];
    for (const look of proposals) {
      const own = compare(fs.readFileSync(path.join(OUT, `${name}-look${GAME}.png`)), fs.readFileSync(path.join(OUT, `${name}-look${look}.png`)));
      out[`look${look}AgainstLook${GAME}`] = own;
      console.log(`[curve] ${name} THE CURVE ALONE (look ${look} against look ${GAME}, one load): ${own.changed} px changed, by up to ${own.maxLevels} levels, box ${JSON.stringify(own.box)}; under the knee changed ${JSON.stringify(own.underKneeChanged)}; pixels at 217+ under look ${GAME}: ${own.overKnee}`);
    }
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(out, null, 1));
    for (const look of proposals) expect((out[`look${look}AgainstLook${GAME}`] as Stats).underKneeChanged['under215'], `${name}: nothing under the knee moves (look ${look})`).toBe(0);
    // (Round 7: a look's shader that does not compile reports an error on the page - window.__test.errors; the console's
    // warnings are other lanes' and not asked about here.)
    await expectNoErrors(page);
  });
}
