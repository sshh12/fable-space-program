/**
 * THE EXPOSURE OF EVERY REFERENCE CHECKPOINT (round picture-stability 2, items 1, 2 and 5): each checkpoint of
 * tests/browser/baselines.manifest.json opened as the image gate opens it (its page, with `coredebug=1` added for
 * the core's measurement handle, which changes no pixel; then its setup steps) and captured frame-exactly once, as
 * the gate captures it; then what the meter metered for that frame (`__core.renderer.meterInput()`: the three
 * histograms, the sun, the emitters) and the exposure it was drawn with. The inputs replay through the meter's
 * rules outside the page (the EV a change of the rules gives each checkpoint, before the gate is flown); the EVs
 * are the table of the image gate's report. A measure, not a gate: it compares nothing.
 *
 * Environment: CHECKPOINT_METER_TAG (out/screens/<CHECKPOINT_METER_ROUND>/checkpoint-meter/<tag>.json, default 'head'),
 * CHECKPOINT_METER_ROUND (default 'picture-stability-3'), BASELINE_ONLY=a,b (the named checkpoints only),
 * CHECKPOINT_METER_SUN_AS_BEFORE=1 (round 2's pair of captures: the meter's sun as before round 2 first; without it
 * round 3 takes the one capture as the game has it). Round 3's record holds the meter's sunlit share with its input
 * (`input.sunLitFraction`: the share of the frame the lighting says the sun's beam lights).
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/render-core/checkpointMeter.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertDiscreteGpu, captureDeterministic, openPage, readBaselineManifest, runBaselineSteps, test } from '../harness';
import { repoRoot } from '../integration/helpers';

const manifest = readBaselineManifest();
const [width, height] = manifest.viewport;
const only = (process.env['BASELINE_ONLY'] ?? '').split(',').map((s) => s.trim()).filter((s) => s !== '');
const TAG = process.env['CHECKPOINT_METER_TAG'] ?? 'head';
const OUT = path.join(repoRoot, 'out', 'screens', process.env['CHECKPOINT_METER_ROUND'] ?? 'picture-stability-3', 'checkpoint-meter');
const SUN_AS_BEFORE = process.env['CHECKPOINT_METER_SUN_AS_BEFORE'] === '1';

test.use({ viewport: { width, height }, deviceScaleFactor: 1 });

test('the meter of every reference checkpoint', async ({ page }) => {
  const names = Object.keys(manifest.checkpoints).filter((n) => manifest.checkpoints[n]!.page && (only.length === 0 || only.includes(n)));
  test.setTimeout(names.length * 3 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${TAG}.json`);
  const out: Record<string, unknown> = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
  for (const name of names) {
    const entry = manifest.checkpoints[name]!;
    const u = entry.page!;
    await openPage(page, `${u}${u.includes('?') ? '&' : '?'}coredebug=1`, { timeoutMs: 180_000 });
    await assertDiscreteGpu(page);
    await runBaselineSteps(page, entry.setup ?? [], 180_000);
    // Twice on the load: the meter's sun as before round picture-stability 2 (the larger of the picture's share and
    // the spheres'; the core's switch `meterSunFromPicture` off), then as the game has it. The first input replays
    // through HEAD's rules for the EV before; the second capture's exposure is the EV after.
    const take = async (fromPicture: boolean): Promise<{ ev100: number; targetEv100: number; litFraction: number; input: unknown } | null> => {
      await page.evaluate((v) => void (globalThis as unknown as { __core?: { setStages(s: Record<string, boolean>): unknown } }).__core?.setStages({ meterSunFromPicture: v }), fromPicture);
      await captureDeterministic(page, entry.frames);
      return page.evaluate(() => {
        const core = (globalThis as unknown as { __core?: { renderer: { meterInput(): unknown; exposureInfo(): { ev100: number; targetEv100: number; litFraction: number } } } }).__core;
        if (!core) return null;
        const e = core.renderer.exposureInfo();
        return { ev100: e.ev100, targetEv100: e.targetEv100, litFraction: e.litFraction, input: core.renderer.meterInput() };
      });
    };
    const before = SUN_AS_BEFORE ? await take(false) : null;
    const r = await take(true);
    out[name] = r ? (SUN_AS_BEFORE ? { ...r, inputSunAsBefore: before?.input ?? null, ev100SunAsBefore: before?.ev100 ?? null } : r) : null;
    const sunLit = (r?.input as { sunLitFraction?: number } | undefined)?.sunLitFraction;
    console.log(`[checkpoint-meter] ${name}: ${r ? `EV ${r.ev100.toFixed(4)} (target ${r.targetEv100.toFixed(4)}${before ? `; with the sun's share as before ${before.ev100.toFixed(4)}` : ''}), lit ${(100 * r.litFraction).toFixed(3)} %, sunlit ${sunLit === undefined ? '-' : (100 * sunLit).toFixed(4)} %` : 'no __core on this page'}`);
    fs.writeFileSync(file, JSON.stringify(out));
  }
  console.log(`[checkpoint-meter] -> ${path.relative(repoRoot, file)}`);
});
