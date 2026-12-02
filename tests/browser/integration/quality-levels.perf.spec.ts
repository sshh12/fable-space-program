/**
 * The quality steps, measured and looked at (capability-settings: the table of quality steps of the
 * hand-off; "each feature's predicted cost per level within 25 % of measured on the reference GPU").
 *
 * Six scenes of the integration lab at 2560 x 1440, every package, attribution mode, the governor off, the
 * budget runs' end ballast filling the Ultra frame to about 9 ms (render-core.md 4.1; excluded from every
 * number):
 *  - every scene at the four presets: a picture each (and a 2 x 2 sheet per scene,
 *    out/screens/capability-settings/levels-<scene>.png, looked at) and the GPU per budget package;
 *  - at the lift-off and the splashdown every setting through its levels with everything else at Ultra, and
 *    at the lift-off the pixel caps at Ultra levels: the mean ms of each cost group (src/bench attribution),
 *    from which the cost models' ratios and exponents come.
 * Output: out/capability-settings/levels.json (with RUN_TAG: levels-<tag>.json, for a second run that checks
 * the predictions of the first).
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/quality-levels.perf.spec.ts --project=perf
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import type { QualityProfile } from '@/core/contracts/render';
import { declaredModel, passAssigner, parseQualityTable, predictGroups, presetProfile, type ShotMeasurement } from '@/bench';
import type { RegisteredSetting } from '@/render/core';
import { settleExposure } from '../bench/exposureSettle';
import { expect, test, withGpuLock } from '../harness';
import { FRAME_VIEWS } from './budgetTable';
import { expectClean, openIntegration, repoRoot } from './helpers';

test.use({ viewport: { width: 2560, height: 1440 } });
test.setTimeout(60 * 60_000);

const OUT = path.join(repoRoot, 'out', 'capability-settings');
const SCREENS = path.join(repoRoot, 'out', 'screens', 'capability-settings');
const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
const PRESETS = ['low', 'medium', 'high', 'ultra'] as const;
const KA_LAE = 'sunsite=earth,18.987556,-155.603239';

interface Scene {
  id: string;
  query: string;
  setup?: (page: Page) => Promise<void>;
  sweep?: string[];
  /** Measure the frame with the rock field drawn and not drawn (the whole cost of the rocks: the bound of a rock level). */
  rocks?: boolean;
}
const SCENES: Scene[] = [
  { id: 'pad', query: `scene=pad&sun=95,8&${KA_LAE}` },
  { id: 'liftoff', query: `scene=pad&stage=1&throttle=1&sun=95,8&${KA_LAE}`, sweep: ['shadows', 'ambientOcclusion', 'clouds', 'atmosphere', 'terrain', 'effects'] },
  { id: 'leo', query: 'scene=lowOrbit&orbit=120,20,60', setup: async (p) => void (await p.evaluate(() => window.__integration!.setSunInVesselFrame({ x: 0, y: 1, z: 0 }))) },
  { id: 'lunar', query: 'scene=lunarSurface&throttle=0.4&hover=12&sun=100,15&sunsite=moon,0.661471,23.435999&orbit=40,12,45' },
  { id: 'splashdown', query: 'scene=chutes&start=120', sweep: ['clouds', 'atmosphere'] },
  { id: 'cockpit', query: 'sim=real&scenario=qa-leo', setup: async (p) => void (await p.evaluate(() => window.__integration!.sitInCockpit(0, 0))) },
  // The densest rock field near the site, at eye height (the budget table's view "stony ground"): the terrain's levels where rocks count.
  { id: 'stony', query: FRAME_VIEWS[0]!.query, sweep: ['terrain'], rocks: true },
];
/** RUN_SCENES=a,b narrows the run. */
const ONLY = process.env.RUN_SCENES ? new Set(process.env.RUN_SCENES.split(',')) : null;

interface Measured {
  renderScale: number;
  /** Mean ms per cost group (ballast excluded) and their sum. */
  groups: Record<string, number>;
  meanMs: number;
  /** p99 GPU ms per budget package (features grouped as the budget table does), ballast excluded. */
  packages: Record<string, number>;
  /** Mean ms of every GPU pass of 0.005 ms or more (the rows of the brief that have no setting are read from these). */
  passes: Record<string, number>;
}

async function measure(page: Page, profile: QualityProfile, settings: { featureId: string; setting: { id: string } }[]): Promise<Measured> {
  const raw = await page.evaluate(async (p) => {
    const r = window.__lab!.renderer;
    await r.setQuality!(p);
    r.setGovernor(false);
    await window.__test!.waitFrames(60);
    r.resetPerf();
    await window.__test!.waitFrames(240);
    return { stats: r.passStats(), features: window.__perf!.features, renderScale: window.__perf!.renderScale };
  }, profile);
  const assign = passAssigner(settings as never, table.attribution);
  const groups: Record<string, number> = {};
  for (const [name, s] of Object.entries(raw.stats)) {
    const g = assign(name);
    if (g !== null) groups[g] = (groups[g] ?? 0) + s.mean;
  }
  const packages: Record<string, number> = {};
  for (const [id, f] of Object.entries(raw.features)) {
    if (id === 'lab-ballast') continue;
    const pkg = id.startsWith('terrain') ? 'terrain' : id === 'site' ? 'vehicle' : id;
    packages[pkg] = (packages[pkg] ?? 0) + f.gpuMs;
  }
  const passes = Object.fromEntries(Object.entries(raw.stats).filter(([name, s]) => s.mean >= 0.005 && assign(name) !== null).map(([name, s]) => [name, Number(s.mean.toFixed(4))]));
  return { renderScale: raw.renderScale, groups, meanMs: Object.values(groups).reduce((a, b) => a + b, 0), packages, passes };
}

type Level = (typeof PRESETS)[number];
interface Cell {
  group: string;
  predicted: number;
  measured: number;
  error: number;
}
/** Predicted against measured, per cost group, of a preset from the scene's Ultra measurement (the declared cost model: what the solver does before a refit). */
function predictedCells(ultra: Measured, at: Measured, levels: Record<string, Level>, settings: RegisteredSetting[]): Cell[] {
  const px = (m: Measured): number => Math.round(2560 * m.renderScale) * Math.round(1440 * m.renderScale);
  const shot: ShotMeasurement = { shotId: 'scene', interior: false, pixels: px(ultra), levels: Object.fromEntries(settings.map((s) => [s.setting.id, 'ultra' as const])), frames: 240, gpuP95: ultra.meanMs, gpuMean: ultra.meanMs, groups: ultra.groups, cpuP95: 0, perPass: true };
  const predicted = predictGroups(shot, settings, levels, px(at), declaredModel(settings, table.attribution));
  // A group under 0.05 ms measures the timer, not the setting.
  return settings
    .filter((s) => (at.groups[s.setting.id] ?? 0) >= 0.05 && predicted[s.setting.id] !== undefined)
    .map((s) => ({ group: s.setting.id, predicted: predicted[s.setting.id]!, measured: at.groups[s.setting.id]!, error: predicted[s.setting.id]! / at.groups[s.setting.id]! - 1 }));
}

/** A picture of the page at a settled exposure (a scene that keeps brightening, as a lift-off does, is taken at the limit and named). */
async function picture(page: Page, file: string): Promise<void> {
  const e = await settleExposure(page);
  if (!e.settled) console.log(`[levels] ${path.basename(file)}: the exposure was still moving after ${e.seconds} s (EV100 ${e.ev100}, target ${e.targetEv100})`);
  fs.writeFileSync(file, await page.screenshot());
}

/** The terrain feature's debug handle of the integration lab, in the page: the rock field on or off, and its instance count after `frames`. */
async function rockField(page: Page, on: boolean | null, frames: number): Promise<number> {
  return page.evaluate(
    async ([enable, wait]) => {
      type T = { debug?: { setRocksEnabled?: (on: boolean) => void; stats?: () => { rocks: { instances: number } } } };
      const t = Object.values(window.__integration!.handles as Record<string, T>).find((h) => h?.debug?.setRocksEnabled !== undefined);
      if (!t) throw new Error('no terrain handle with setRocksEnabled');
      if (enable !== null) t.debug!.setRocksEnabled!(enable);
      await window.__test!.waitFrames(wait);
      return t.debug!.stats!().rocks.instances;
    },
    [on, frames] as const,
  );
}

/** Four pictures as one 2 x 2 sheet at half size (box filter). */
function sheet(files: string[], out: string): void {
  const imgs = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
  const w = imgs[0]!.width >> 1;
  const h = imgs[0]!.height >> 1;
  const dst = new PNG({ width: 2 * w, height: 2 * h });
  imgs.forEach((img, k) => {
    const ox = (k % 2) * w;
    const oy = (k >> 1) * h;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let c = 0; c < 4; c++) {
          const at = (yy: number, xx: number): number => img.data[(yy * img.width + xx) * 4 + c]!;
          const v = (at(2 * y, 2 * x) + at(2 * y, 2 * x + 1) + at(2 * y + 1, 2 * x) + at(2 * y + 1, 2 * x + 1)) / 4;
          dst.data[((oy + y) * 2 * w + ox + x) * 4 + c] = c === 3 ? 255 : v;
        }
  });
  fs.writeFileSync(out, PNG.sync.write(dst));
}

test('the quality steps: pictures and GPU per preset in six scenes, every setting level at the lift-off and the splashdown', async ({ page, pageLog }) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(SCREENS, { recursive: true });
  const tag = process.env.RUN_TAG ? `-${process.env.RUN_TAG}` : '';
  const result: Record<string, unknown> = { at: new Date().toISOString(), viewport: [2560, 1440], scenes: {} };
  const write = (): void => fs.writeFileSync(path.join(OUT, `levels${tag}.json`), JSON.stringify(result, null, 2));
  await withGpuLock(async () => {
    for (const scene of SCENES) {
      if (ONLY && !ONLY.has(scene.id)) continue;
      const info = await openIntegration(page, `${scene.query}&hud=0&perf=features&ballast=1&withart=1`, { timeoutMs: 240_000 });
      expect(info.quarantined).toEqual([]);
      await scene.setup?.(page);
      await page.waitForFunction(() => window.__test!.isIdle(), undefined, { timeout: 180_000 });
      const settings = (await page.evaluate(() =>
        window.__lab!.renderer.core.quality.settings().map((s) => ({ featureId: s.featureId, setting: { id: s.setting.id, label: s.setting.label, levels: s.setting.levels, apply: s.setting.apply, costModel: s.setting.costModel, weight: s.setting.weight } })),
      )) as RegisteredSetting[];
      const ids = settings.map((s) => s.setting.id);
      const preset = (name: (typeof PRESETS)[number]): QualityProfile => presetProfile(table, name, ids);
      // The ballast fills the Ultra frame to about 9 ms.
      const base = await measure(page, preset('ultra'), settings);
      const iterations = await page.evaluate(async (fill) => {
        const lab = window.__integration!;
        const r = window.__lab!.renderer;
        let n = 64;
        for (let i = 0; i < 5; i++) {
          lab.setBallast(n);
          r.resetPerf();
          await window.__test!.waitFrames(60);
          const ms = r.passStats()['lab-ballast.overlay']?.p50 ?? 0;
          if (ms > 0) n = Math.max(1, Math.round((n * fill) / ms));
        }
        lab.setBallast(n);
        return n;
      }, Math.max(1, 9 - base.meanMs));
      const out: Record<string, unknown> = { ballastIterations: iterations, presets: {}, sweeps: {}, caps: {}, predicted: {} };
      const files: string[] = [];
      const lows: string[] = [];
      for (const name of PRESETS) {
        const m = await measure(page, preset(name), settings);
        (out['presets'] as Record<string, Measured>)[name] = m;
        const file = path.join(SCREENS, `levels-${scene.id}-${name}${tag}.png`);
        await picture(page, file);
        files.push(file);
        console.log(`[levels] ${scene.id} ${name}: ${m.meanMs.toFixed(2)} ms mean (scale ${m.renderScale.toFixed(3)}) ${JSON.stringify(Object.fromEntries(Object.entries(m.packages).map(([k, v]) => [k, Number(v.toFixed(2))])))}`);
      }
      sheet(files, path.join(SCREENS, `levels-${scene.id}${tag}.png`));
      // The acceptance line "predicted cost per level within 25 % of measured": every preset below Ultra from this scene's Ultra measurement.
      const measuredAt = out['presets'] as Record<string, Measured>;
      for (const name of PRESETS.slice(0, 3)) {
        const cells = predictedCells(measuredAt['ultra']!, measuredAt[name]!, preset(name).levels as Record<string, Level>, settings);
        (out['predicted'] as Record<string, Cell[]>)[name] = cells;
        console.log(`[levels] predicted ${scene.id} ${name}: ${cells.map((c) => `${c.group} ${c.predicted.toFixed(3)} / ${c.measured.toFixed(3)} (${c.error >= 0 ? '+' : ''}${(100 * c.error).toFixed(0)} %)${Math.abs(c.error) > 0.25 ? ' MISS' : ''}`).join('; ')}`);
      }
      console.log(`[levels] ${scene.id} passes at Ultra: ${Object.entries(measuredAt['ultra']!.passes).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v.toFixed(3)}`).join(', ')}`);
      for (const id of scene.sweep ?? []) {
        const per: Record<string, Measured> = {};
        for (const level of PRESETS) {
          per[level] = await measure(page, { ...preset('ultra'), levels: { ...preset('ultra').levels, [id]: level } }, settings);
          // One setting alone at Low (the terrain where rocks count: at every level): a picture each, looked at on a sheet.
          if (level === 'low' || scene.rocks) {
            const file = path.join(SCREENS, `setting-${scene.id}-${id}-${level}${tag}.png`);
            await picture(page, file);
            if (level === 'low') lows.push(file);
          }
        }
        if (scene.rocks) sheet(PRESETS.map((l) => path.join(SCREENS, `setting-${scene.id}-${id}-${l}${tag}.png`)), path.join(SCREENS, `setting-${scene.id}-${id}${tag}.png`));
        (out['sweeps'] as Record<string, unknown>)[id] = Object.fromEntries(PRESETS.map((l) => [l, { group: per[l]!.groups[id] ?? 0, meanMs: per[l]!.meanMs, passes: per[l]!.passes }]));
        console.log(`[levels] ${scene.id} ${id}: ${PRESETS.map((l) => `${l} ${(per[l]!.groups[id] ?? 0).toFixed(3)}`).join(', ')}`);
      }
      // Sheets of Ultra beside one setting at Low, three settings a sheet.
      for (let i = 0; i < lows.length; i += 3) {
        const group = lows.slice(i, i + 3);
        while (group.length < 3) group.push(files[3]!);
        sheet([files[3]!, ...group], path.join(SCREENS, `setting-${scene.id}-low-${1 + i / 3}${tag}.png`));
      }
      if (scene.rocks) {
        // The rock field drawn and not drawn at Ultra: its whole cost, which bounds what any rock level can save; then the count at each level.
        await rockField(page, false, 30);
        const off = await measure(page, preset('ultra'), settings);
        await picture(page, path.join(SCREENS, `setting-${scene.id}-rocks-off${tag}.png`));
        const instances = await rockField(page, true, 30);
        const on = await measure(page, preset('ultra'), settings);
        out['rocks'] = { on, off, wholeMs: on.meanMs - off.meanMs, instances };
        console.log(`[levels] ${scene.id} rocks: ${instances} instances, ${(on.meanMs - off.meanMs).toFixed(3)} ms of ${on.meanMs.toFixed(2)} (terrain group ${(on.groups['terrain'] ?? 0).toFixed(3)} against ${(off.groups['terrain'] ?? 0).toFixed(3)}, shadows ${(on.groups['shadows'] ?? 0).toFixed(3)} against ${(off.groups['shadows'] ?? 0).toFixed(3)})`);
      }
      if (scene.id === 'liftoff') {
        for (const cap of table.solver.pixelCaps) {
          const m = await measure(page, { ...preset('ultra'), pixelCap: cap }, settings);
          (out['caps'] as Record<string, unknown>)[String(cap)] = { renderScale: m.renderScale, groups: m.groups, meanMs: m.meanMs };
          console.log(`[levels] liftoff cap ${cap}: scale ${m.renderScale.toFixed(3)}, mean ${m.meanMs.toFixed(2)} ms, fixed ${(m.groups['fixed'] ?? 0).toFixed(2)}`);
        }
      }
      (result['scenes'] as Record<string, unknown>)[scene.id] = out;
      write();
      await page.evaluate(() => window.__lab!.renderer.setQuality!({ pixelCap: 3.7, renderScaleMin: 0.6, targetFps: 60, levels: {} }));
      await expectClean(page, pageLog, info);
    }
  });
});
