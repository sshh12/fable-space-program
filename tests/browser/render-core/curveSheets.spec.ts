/**
 * THE HUE-TRUE SHOULDER ON EVERY REFERENCE CHECKPOINT (round picture-stability 4, item 1): each checkpoint of
 * tests/browser/baselines.manifest.json opened as the image gate opens it (its page with `coredebug=1` added for the
 * core's measurement handle, which changes no pixel; then its setup steps) and captured under the first-capture rule
 * (a lead-in, then two captures identical to the bit) twice on one load: under the game's curve (look 3: held against
 * the reference image, it must be the reference) and under the proposal (look 4, `__core.setLook`); the checkpoints of
 * CURVE_ALT also under the shorter and the longer shoulder (looks 5 and 6). The meter's rules do not follow the look, so
 * the frames differ by the display curve alone.
 *
 * Per checkpoint it writes out/screens/picture-stability-4/curve/<name>-look<l>.png and <name>.json: against the
 * reference image, the pixels that changed and by how many levels at most, and THE MEASURE OF "NOTHING UNDER THE KNEE
 * MOVES": the pixels whose reference level (the largest channel) is under the knee's level less the dither (215: the
 * knee is 217 for a grey, and the pass's triangular dither moves a level by one at most) and whose new level differs
 * (it must be zero), with the counts under 216 and 217 beside it. A measure, not a gate: it asserts that the look-3
 * capture is the reference where the checkpoint is exact, and that the measure is zero.
 *
 * Environment: CURVE_ONLY=a,b (the named checkpoints only), CURVE_ALT=a,b (default: six of them, below).
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/curveSheets.spec.ts --project=functional
 * The sheets are made outside the browser from the PNGs (out/scratch/picture-stability-4/sheets.py).
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { assertDiscreteGpu, captureDeterministic, captureReference, expect, openPage, readBaselineManifest, runBaselineSteps, test } from '../harness';
import { repoRoot } from '../integration/helpers';

const manifest = readBaselineManifest();
const [width, height] = manifest.viewport;
const list = (v: string | undefined): string[] => (v ?? '').split(',').map((s) => s.trim()).filter((s) => s !== '');
const only = list(process.env['CURVE_ONLY']);
// (The alternatives, looks 5 and 6, were shown on six checkpoints and not taken (2026-12-15): they are deleted, and
// the sheets are look 3 - the BEFORE, on the measurement handle - against look 4, the game's.)
const ALT: string[] = [];
const OUT = path.join(repoRoot, 'out', 'screens', 'picture-stability-4', 'curve');
/** The knee's level for a grey (tonemap.ts HUE_SHOULDERS: 0.7 pre-exposed, 217.0) and the thresholds of the measure. */
const UNDER = [215, 216, 217];

test.use({ viewport: { width, height }, deviceScaleFactor: 1 });
test.describe.configure({ timeout: 5 * 60_000 });

interface Stats {
  changed: number;
  maxLevels: number;
  /** Pixels whose reference level is under each threshold of UNDER and whose new level differs. */
  underKneeChanged: Record<string, number>;
  /** Of the frame: pixels whose reference level is at or over the knee (217). */
  overKnee: number;
}

function compare(reference: Buffer, actual: Buffer): Stats {
  const A = PNG.sync.read(reference);
  const B = PNG.sync.read(actual);
  if (A.width !== B.width || A.height !== B.height) throw new Error('size mismatch');
  let changed = 0;
  let maxLevels = 0;
  let overKnee = 0;
  const under = UNDER.map(() => 0);
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i]! - B.data[i]!), Math.abs(A.data[i + 1]! - B.data[i + 1]!), Math.abs(A.data[i + 2]! - B.data[i + 2]!));
    const level = Math.max(A.data[i]!, A.data[i + 1]!, A.data[i + 2]!);
    if (level >= 217) overKnee++;
    if (d === 0) continue;
    changed++;
    if (d > maxLevels) maxLevels = d;
    UNDER.forEach((u, k) => {
      if (level < u) under[k]!++;
    });
  }
  return { changed, maxLevels, underKneeChanged: Object.fromEntries(UNDER.map((u, k) => [`under${u}`, under[k]!])), overKnee };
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
    const looks = ALT.includes(name) ? [3, 4] : [3, 4];
    const out: Record<string, unknown> = { name, exact: entry.exact === true };
    for (const look of looks) {
      await setLook(look);
      // (The first-capture rule for the load's first look; each later capture restarts every temporal sequence and the
      // exposure from their origin as the first did, so one frame-exact capture each is that frame.)
      const taken = look === 3 ? await captureReference(page, entry.frames, `checkpoint "${name}" under look ${look}`) : { image: await captureDeterministic(page, entry.frames), leadIn: null };
      const image = taken.image;
      fs.writeFileSync(path.join(OUT, `${name}-look${look}.png`), image);
      const s = compare(reference, image);
      out[`look${look}`] = { ...s, leadInDiffering: taken.leadIn ? (taken.leadIn.identical ? 0 : taken.leadIn.differingPixels) : null };
      console.log(`[curve] ${name} look ${look}: against the reference ${s.changed} px changed, by up to ${s.maxLevels} levels; under the knee changed ${JSON.stringify(s.underKneeChanged)}; reference pixels at 217+ ${s.overKnee}`);
    }
    await setLook(3);
    // The curve's own change, look 3 against look 4 on this load (where the look-3 capture is not the reference).
    const own = compare(fs.readFileSync(path.join(OUT, `${name}-look3.png`)), fs.readFileSync(path.join(OUT, `${name}-look4.png`)));
    out['look4AgainstLook3'] = own;
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(out, null, 1));
    const three = out['look3'] as Stats;
    if (entry.exact === true) expect(three.changed, `${name}: the game's curve on this load is the reference`).toBe(0);
    expect(own.underKneeChanged['under215'], `${name}: nothing under the knee moves`).toBe(0);
  });
}
