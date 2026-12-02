/**
 * The solver of frontend-ux 9.3: the internal pixel cap and the level of every declared setting that
 * maximise the perceptual weight (the pixel cap's steps x resolutionWeight + each setting's weight x its
 * level) while every shot's predicted p95 stays under budgetShare x the governor's budget; then a snap to a
 * named preset when every setting is within one level of it, the preset itself fits AND ITS SCORE IS NOT
 * LOWER (review 2, finding 8: the snap to High, 2.4 MP with every setting High, score 74, used to replace a
 * solution of score 75 and more, which blocked the one step up of the pixel cap that holds); then the
 * step-down after a confirmation run that does not hold.
 *
 * The pixel caps it chooses between are the table's caps that are below the display's own pixel count, and
 * NATIVE on top (`capsFor`): a display larger than the reference gets its own pixels when the measured cost
 * holds the budget there (lead decision 7).
 *
 * The search, per pixel cap: every setting starts at Low; while the budget allows, the one step up with the
 * most weight per predicted millisecond is taken (a step that costs nothing is taken first). A cap at which
 * even every setting at Low does not fit is not a candidate. Deterministic, a few thousand predictions.
 *
 * An INTERIOR shot that is over the limit even at the lowest profile does not hold the others down: it is
 * EXEMPT (named in the result) and the search is bound by the other shots. This is the cockpit on a GPU that
 * is slow on pixels: its view has a resolution minimum of its own (legibility: lead decision 8), so no
 * profile makes it cheaper than that minimum, and the exterior views must not be put on Low for it. An
 * exterior shot that cannot fit at the lowest profile makes the result "over budget" at that profile, as
 * before (the confirmation then says whether the model was only pessimistic: calibration.ts).
 */
import type { QualityLevelName } from '@/core/contracts/render';
import { governorBudgetMs, NATIVE_PIXEL_CAP, QUALITY_LEVELS, type RegisteredSetting, type ResolutionProfile } from '@/render/core/quality';
import { declaredModel, predictGroups, predictShot, profilePixels, type CostModel, type ShotMeasurement } from './costModel';
import { PRESET_NAMES, presetProfile, profileOf, type PresetName, type QualityTable } from './table';

export interface SolveInput {
  table: QualityTable;
  settings: readonly RegisteredSetting[];
  shots: readonly ShotMeasurement[];
  displayPx: readonly [number, number];
  /** Frame rate the governor holds (default: the table's). */
  targetFps?: number;
  /** The cost model (default: the declared one). */
  model?: CostModel;
  /**
   * The model's reach (a re-solve from stored shots for another canvas, boot.ts): pixel caps that would
   * render more exterior pixels than this on the display are not candidates (the lowest cap always is).
   */
  maxPixels?: number;
}

export interface SolveResult {
  profile: ResolutionProfile;
  /** The named preset the profile is, or 'custom'. */
  preset: PresetName | 'custom';
  /** Predicted p95 GPU ms per shot at the profile, and the worst of them. */
  predicted: Record<string, number>;
  worstMs: number;
  /** The limit the prediction was held under: budgetShare x the governor's budget, ms. */
  limitMs: number;
  /** True when not even the lowest pixel cap with every setting at Low fits an exterior shot (the result is then that profile). */
  overBudget: boolean;
  /** Interior shots that are over the limit at the lowest profile and therefore did not bind the search (their prediction is in `predicted`). */
  exempt: string[];
  /** The answer sits on the highest pixel cap `maxPixels` allowed while the display has higher ones: the shots could not say whether more would hold. */
  capped: boolean;
}

const levelIndex = (l: QualityLevelName): number => QUALITY_LEVELS.indexOf(l);
const modelOf = (input: Pick<SolveInput, 'model' | 'settings' | 'table'>): CostModel => input.model ?? declaredModel(input.settings, input.table.attribution);

/** A cap this close under the display's own pixel count is the display's own (2560 x 1440 is 3.69 MP, not "3.7 MP capped"). */
const NATIVE_MARGIN = 0.97;

/** The pixel caps a display can choose between: the table's caps under its own pixel count, ascending, then NATIVE. */
export function capsFor(table: QualityTable, displayPx: readonly [number, number]): number[] {
  const displayMp = (displayPx[0] * displayPx[1]) / 1e6;
  return [...table.solver.pixelCaps.filter((c) => c < NATIVE_MARGIN * displayMp), NATIVE_PIXEL_CAP];
}

/** The step of `capsFor` a pixel cap is on for a display (a cap at or above the display's pixels is the top step). */
export function capStep(table: QualityTable, displayPx: readonly [number, number], pixelCap: number): number {
  const caps = capsFor(table, displayPx);
  let step = 0;
  for (let i = 0; i < caps.length; i++) if (pixelCap >= caps[i]! - 1e-9) step = i;
  return step;
}

/** Predicted p95 per shot at a profile, and the worst of the shots that are not in `exempt`. */
export function worstPrediction(input: SolveInput, profile: ResolutionProfile, exempt: readonly string[] = []): { predicted: Record<string, number>; worst: number } {
  const model = modelOf(input);
  const predicted: Record<string, number> = {};
  let worst = 0;
  for (const m of input.shots) {
    const ms = predictShot(m, input.settings, profile, input.displayPx, model);
    predicted[m.shotId] = ms;
    if (!exempt.includes(m.shotId)) worst = Math.max(worst, ms);
  }
  return { predicted, worst };
}

/** The perceptual score of a profile (what the solver maximises). */
export function scoreOf(input: Pick<SolveInput, 'table' | 'settings' | 'displayPx'>, profile: ResolutionProfile): number {
  let s = capStep(input.table, input.displayPx, profile.pixelCap) * input.table.solver.resolutionWeight;
  for (const { setting } of input.settings) s += setting.weight * levelIndex(profile.levels[setting.id] ?? 'ultra');
  return s;
}

/**
 * The preset a profile is on a display (the same internal pixels as the preset's cap gives there, and every
 * listed setting at the preset's level), or null. On a small display two presets can give the same pixels:
 * the higher one is named.
 */
export function presetOf(input: Pick<SolveInput, 'table' | 'settings' | 'displayPx'>, profile: ResolutionProfile): PresetName | null {
  for (const name of [...PRESET_NAMES].reverse()) {
    const p = presetProfile(input.table, name, []);
    if (profilePixels(p, input.displayPx) !== profilePixels(profile, input.displayPx)) continue;
    if (input.settings.every(({ setting }) => (profile.levels[setting.id] ?? 'ultra') === name)) return name;
  }
  return null;
}

export function solve(input: SolveInput): SolveResult {
  const { table, settings } = input;
  const targetFps = input.targetFps ?? table.targetFps;
  const limitMs = table.solver.budgetShare * governorBudgetMs(targetFps);
  const ids = settings.map((s) => s.setting.id);
  const every = capsFor(table, input.displayPx);
  const maxPixels = input.maxPixels ?? Number.POSITIVE_INFINITY;
  const caps = every.filter((c, i) => i === 0 || profilePixels(profileOf(table, c, {}, targetFps), input.displayPx) <= maxPixels);
  const lowest = profileOf(table, caps[0]!, Object.fromEntries(ids.map((id) => [id, 'low' as QualityLevelName])), targetFps);
  const atLowest = worstPrediction(input, lowest);
  const over = input.shots.filter((m) => atLowest.predicted[m.shotId]! > limitMs);
  const exempt = over.filter((m) => m.interior).map((m) => m.shotId);
  if (over.some((m) => !m.interior) || exempt.length === input.shots.length) return { profile: lowest, preset: presetOf(input, lowest) ?? 'custom', predicted: atLowest.predicted, worstMs: atLowest.worst, limitMs, overBudget: true, exempt: [], capped: false };
  let best: { profile: ResolutionProfile; score: number; worst: number } | null = null;
  for (const cap of caps) {
    const levels: Record<string, QualityLevelName> = Object.fromEntries(ids.map((id) => [id, 'low' as QualityLevelName]));
    const profile = (): ResolutionProfile => profileOf(table, cap, levels, targetFps);
    let current = worstPrediction(input, profile(), exempt).worst;
    if (current > limitMs) continue;
    for (;;) {
      let pick: { id: string; value: number; ms: number } | null = null;
      for (const { setting } of settings) {
        const i = levelIndex(levels[setting.id]!);
        if (i >= QUALITY_LEVELS.length - 1) continue;
        const was = levels[setting.id]!;
        levels[setting.id] = QUALITY_LEVELS[i + 1]!;
        const ms = worstPrediction(input, profile(), exempt).worst;
        levels[setting.id] = was;
        if (ms > limitMs) continue;
        const value = setting.weight / Math.max(1e-4, ms - current);
        if (!pick || value > pick.value) pick = { id: setting.id, value, ms };
      }
      if (!pick) break;
      levels[pick.id] = QUALITY_LEVELS[levelIndex(levels[pick.id]!) + 1]!;
      current = pick.ms;
    }
    const p = profile();
    const score = scoreOf(input, p);
    if (!best || score > best.score || (score === best.score && current < best.worst)) best = { profile: p, score, worst: current };
  }
  // (The lowest cap with every setting at Low fits the bound shots, so there is always a candidate.)
  if (!best) return { profile: lowest, preset: presetOf(input, lowest) ?? 'custom', predicted: atLowest.predicted, worstMs: atLowest.worst, limitMs, overBudget: true, exempt: [], capped: false };
  // Snap to the highest named preset that fits, that every setting of the solution is within one level of,
  // and whose score is not lower than the solution's (a name is never bought with detail that holds).
  let chosen = best.profile;
  for (const name of [...PRESET_NAMES].reverse()) {
    const p = { ...presetProfile(table, name, ids), targetFps };
    const near = settings.every(({ setting }) => Math.abs(levelIndex(best.profile.levels[setting.id]!) - levelIndex(name)) <= 1);
    if (!near || Math.abs(capStep(table, input.displayPx, p.pixelCap) - capStep(table, input.displayPx, best.profile.pixelCap)) > 1) continue;
    if (caps.includes(p.pixelCap) && worstPrediction(input, p, exempt).worst <= limitMs && scoreOf(input, p) >= best.score) {
      chosen = p;
      break;
    }
  }
  const w = worstPrediction(input, chosen, exempt);
  const capped = caps.length < every.length && capStep(table, input.displayPx, chosen.pixelCap) >= caps.length - 1;
  return { profile: chosen, preset: presetOf(input, chosen) ?? 'custom', predicted: w.predicted, worstMs: w.worst, limitMs, overBudget: false, exempt, capped };
}

/**
 * One step down after a confirmation run over the budget: the setting whose one-level step saves the most
 * predicted milliseconds in the confirmation shot, or the pixel cap's step when that saves more. Null when
 * nothing can be lowered any more. Every step lowers exactly one thing, so a chain of steps ends.
 */
export function stepDown(input: SolveInput, profile: ResolutionProfile, confirmShot: ShotMeasurement): ResolutionProfile | null {
  const model = modelOf(input);
  const cost = (p: ResolutionProfile): number => Object.values(predictGroups(confirmShot, input.settings, p.levels, profilePixels(p, input.displayPx, confirmShot.interior), model)).reduce((a, b) => a + b, 0);
  const now = cost(profile);
  let best: { profile: ResolutionProfile; saved: number } | null = null;
  for (const { setting } of input.settings) {
    const i = levelIndex(profile.levels[setting.id] ?? 'ultra');
    if (i === 0) continue;
    const p = { ...profile, levels: { ...profile.levels, [setting.id]: QUALITY_LEVELS[i - 1]! } };
    const saved = now - cost(p);
    if (!best || saved > best.saved) best = { profile: p, saved };
  }
  const caps = capsFor(input.table, input.displayPx);
  const step = capStep(input.table, input.displayPx, profile.pixelCap);
  if (step > 0) {
    const p = { ...profile, pixelCap: caps[step - 1]! };
    const saved = now - cost(p);
    if (!best || saved > best.saved) best = { profile: p, saved };
  }
  return best ? best.profile : null;
}
