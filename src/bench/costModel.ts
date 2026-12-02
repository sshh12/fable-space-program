/**
 * The calibration's cost model (frontend-ux 9.3; the contract's `FeatureQualityDecl.costModel`):
 *
 *   ms_s(level, px) = constantMs + (measured_s - constantMs) x ratio_s(level) / ratio_s(measured level) x (px / px_measured) ^ exponent_s
 *   ms_fixed(px)    = measured_fixed x (px / px_measured) ^ fixedExponent
 *
 * per declared setting s, from the GPU passes of a shot attributed to it (quality.json `attribution`: a
 * rule's passes, or the passes of the feature that declares the setting), and for everything no setting
 * claims. A measurement may be taken at ANY profile (the shots are flown where the one-second probe says the
 * machine can fly them): the model moves it to another by the ratio of the levels and of the pixels. The
 * prediction of a shot's p95 is its measured p95 times the ratio of the predicted mean frame to the measured
 * mean frame: the measured spread of the frames is kept, the model only moves its level.
 *
 * The exponents are the declarations' (measured on the reference GPU) until the confirmation run of a
 * calibration has measured the confirmation shot at a second resolution: `refitModel` then takes each
 * group's exponent from the two measurements of THIS machine (lead decision 5), which is what corrects a
 * model that is pessimistic or optimistic for a GPU whose cost follows the pixels differently.
 */
import type { QualityLevelName } from '@/core/contracts/render';
import { resolutionLimits, type RegisteredSetting, type ResolutionProfile } from '@/render/core/quality';
import type { QualityTable } from './table';

/** One frame of a shot: its GPU total (ballast excluded) and its passes (attribution mode), ms. */
export interface FrameSample {
  total: number;
  passes: Readonly<Record<string, number>>;
}

/** What a shot measured, reduced to what the solver and the settings screen need. */
export interface ShotMeasurement {
  shotId: string;
  /** The shot's view is an interior one (the cockpit): its resolution has the interior minimum. */
  interior: boolean;
  /** Internal pixels it was rendered at and the levels in force. */
  pixels: number;
  levels: Record<string, QualityLevelName>;
  frames: number;
  /** p95 and mean of the frame's GPU total, ms. */
  gpuP95: number;
  gpuMean: number;
  /** Mean ms per cost group: the setting ids and 'fixed'. Absent groups cost nothing in this shot. */
  groups: Record<string, number>;
  /** p95 of the main thread's frame time over the measured frames, ms. */
  cpuP95: number;
  /** False when the browser had no timestamp queries: only `gpuP95` / `gpuMean` hold (from the queue's completion latency). */
  perPass: boolean;
}

export const FIXED_GROUP = 'fixed';

/** How each cost group follows the internal pixel count: the exponent per setting id and of the fixed cost. */
export interface CostModel {
  exponents: Record<string, number>;
  fixedExponent: number;
  /** Groups whose exponent was taken from this machine's two measurements (`refitModel`); empty for the declared model. */
  refit: string[];
}

/** The model as declared: every setting's exponent from its declaration, the fixed cost's from the table. */
export function declaredModel(settings: readonly RegisteredSetting[], attribution: QualityTable['attribution']): CostModel {
  return { exponents: Object.fromEntries(settings.map((s) => [s.setting.id, s.setting.costModel.exponent])), fixedExponent: attribution.fixedExponent, refit: [] };
}

/** Assigns pass names to cost groups. */
export function passAssigner(settings: readonly RegisteredSetting[], attribution: QualityTable['attribution']): (pass: string) => string | null {
  const ignore = new RegExp(attribution.ignore);
  const declared = new Set(settings.map((s) => s.setting.id));
  const rules = Object.entries(attribution.rules)
    .filter(([id]) => declared.has(id))
    .map(([id, re]) => [id, new RegExp(re)] as const);
  const ruled = new Set(rules.map(([id]) => id));
  // A feature's passes go to the first of its settings that no rule describes.
  const byFeature = new Map<string, string>();
  for (const s of settings) if (!ruled.has(s.setting.id) && !byFeature.has(s.featureId)) byFeature.set(s.featureId, s.setting.id);
  const cache = new Map<string, string | null>();
  return (pass) => {
    const hit = cache.get(pass);
    if (hit !== undefined) return hit;
    let group: string | null;
    if (ignore.test(pass)) group = null;
    else {
      const rule = rules.find(([, re]) => re.test(pass));
      group = rule ? rule[0] : (byFeature.get(pass.split('.')[0]!) ?? FIXED_GROUP);
    }
    cache.set(pass, group);
    return group;
  };
}

const percentile = (xs: readonly number[], p: number): number => {
  if (xs.length === 0) return Number.NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]!;
};

/**
 * Reduce a shot's frames to its measurement. A shot WITHOUT FRAMES has no measurement: its p95 and mean are
 * NaN (never 0, which would read as "costs nothing"), and `validMeasurement` refuses it.
 */
export function measureShot(
  shot: { id: string; interior: boolean },
  frames: readonly FrameSample[],
  cpuP95Ms: number,
  pixels: number,
  levels: Record<string, QualityLevelName>,
  settings: readonly RegisteredSetting[],
  attribution: QualityTable['attribution'],
): ShotMeasurement {
  const assign = passAssigner(settings, attribution);
  const groups: Record<string, number> = {};
  const totals: number[] = [];
  let perPass = false;
  for (const f of frames) {
    let total = 0;
    const names = Object.keys(f.passes);
    if (names.length > 0) perPass = true;
    for (const name of names) {
      const g = assign(name);
      if (g === null) continue;
      const ms = f.passes[name]!;
      groups[g] = (groups[g] ?? 0) + ms;
      total += ms;
    }
    totals.push(names.length > 0 ? total : f.total);
  }
  const n = frames.length;
  for (const g of Object.keys(groups)) groups[g]! /= Math.max(1, n);
  const mean = n > 0 ? totals.reduce((a, b) => a + b, 0) / n : Number.NaN;
  return { shotId: shot.id, interior: shot.interior, pixels, levels: { ...levels }, frames: n, gpuP95: percentile(totals, 0.95), gpuMean: mean, groups: perPass ? groups : {}, cpuP95: cpuP95Ms, perPass };
}

/** A measurement that measured something: at least `minFrames` frames, finite positive GPU times and pixels. */
export function validMeasurement(m: ShotMeasurement, minFrames: number): boolean {
  return m.frames >= minFrames && Number.isFinite(m.gpuP95) && m.gpuP95 > 0 && Number.isFinite(m.gpuMean) && m.gpuMean > 0 && Number.isFinite(m.pixels) && m.pixels > 0;
}

/** Internal pixels a profile renders at on a display in an exterior or an interior view (never more than the display). */
export function profilePixels(profile: ResolutionProfile, displayPx: readonly [number, number], interior = false): number {
  const s = resolutionLimits(profile, displayPx[0], displayPx[1], interior).scaleMax;
  return Math.round(displayPx[0] * s) * Math.round(displayPx[1] * s);
}

const ratioOf = (setting: RegisteredSetting['setting'], level: QualityLevelName): number => setting.costModel.ratios[level] ?? 1;

/** Predicted mean ms of each group of a shot at `levels` and `pixels`. */
export function predictGroups(m: ShotMeasurement, settings: readonly RegisteredSetting[], levels: Record<string, QualityLevelName>, pixels: number, model: CostModel): Record<string, number> {
  const k = pixels / Math.max(1, m.pixels);
  const out: Record<string, number> = {};
  for (const { setting } of settings) {
    const measured = m.groups[setting.id];
    if (measured === undefined) continue;
    const c = Math.min(setting.costModel.constantMs, measured);
    const from = ratioOf(setting, m.levels[setting.id] ?? 'ultra');
    const to = ratioOf(setting, levels[setting.id] ?? 'ultra');
    out[setting.id] = c + ((measured - c) * to) / from * k ** (model.exponents[setting.id] ?? setting.costModel.exponent);
  }
  const fixed = m.groups[FIXED_GROUP];
  if (fixed !== undefined) out[FIXED_GROUP] = fixed * k ** model.fixedExponent;
  return out;
}

/** Predicted p95 GPU ms of a shot at a profile on a display. */
export function predictShot(m: ShotMeasurement, settings: readonly RegisteredSetting[], profile: ResolutionProfile, displayPx: readonly [number, number], model: CostModel): number {
  const px = profilePixels(profile, displayPx, m.interior);
  if (!m.perPass) {
    // No per-pass split: only the resolution is modelled.
    return m.gpuP95 * (px / Math.max(1, m.pixels)) ** model.fixedExponent;
  }
  const g = predictGroups(m, settings, profile.levels, px, model);
  const mean = Object.values(g).reduce((a, b) => a + b, 0);
  return m.gpuMean > 0 ? (m.gpuP95 * mean) / m.gpuMean : mean;
}

/**
 * How the WHOLE frame of a shot follows the internal pixel count at a profile, as one exponent (the
 * governor's `pixelExponent`): the mean of the groups' exponents weighted by their predicted cost there,
 * which is the slope of the model's frame time against the pixels on logarithms. Without a per-pass split
 * the model has the fixed exponent only.
 */
export function frameExponent(m: ShotMeasurement, settings: readonly RegisteredSetting[], profile: ResolutionProfile, displayPx: readonly [number, number], model: CostModel): number {
  if (!m.perPass) return model.fixedExponent;
  const g = predictGroups(m, settings, profile.levels, profilePixels(profile, displayPx, m.interior), model);
  const byId = new Map(settings.map((s) => [s.setting.id, s.setting.costModel.exponent]));
  let sum = 0;
  let weighted = 0;
  for (const [id, ms] of Object.entries(g)) {
    sum += ms;
    weighted += ms * (id === FIXED_GROUP ? model.fixedExponent : (model.exponents[id] ?? byId.get(id) ?? model.fixedExponent));
  }
  return sum > 0 ? weighted / sum : model.fixedExponent;
}

/** Exponents a refit may give, and the least change of the pixel count and the least cost it is taken from. */
const REFIT_EXPONENT: readonly [number, number] = [0, 1.5];
const REFIT_MIN_PIXEL_RATIO = 1.1;
const REFIT_MIN_MS = 0.05;

/**
 * The model with each group's pixel exponent taken from two measurements of the same shot on THIS machine
 * (`from` at one resolution, `to` at another): the exponent that carries `from`'s group to `to`'s, the
 * levels' ratio taken out, limited to 0..1.5. A group that one of the two does not have, or that costs
 * under 0.05 ms, keeps its exponent; two measurements at (nearly) the same pixel count refit nothing.
 */
export function refitModel(model: CostModel, from: ShotMeasurement, to: ShotMeasurement, settings: readonly RegisteredSetting[]): CostModel {
  const k = to.pixels / Math.max(1, from.pixels);
  if (!from.perPass || !to.perPass || Math.max(k, 1 / k) < REFIT_MIN_PIXEL_RATIO) return model;
  const lnK = Math.log(k);
  const fit = (a: number | undefined, b: number | undefined, levelRatio: number): number | null => {
    if (a === undefined || b === undefined || a < REFIT_MIN_MS || b < REFIT_MIN_MS) return null;
    const e = Math.log(b / (a * levelRatio)) / lnK;
    return Number.isFinite(e) ? Math.min(REFIT_EXPONENT[1], Math.max(REFIT_EXPONENT[0], e)) : null;
  };
  const out: CostModel = { exponents: { ...model.exponents }, fixedExponent: model.fixedExponent, refit: [...model.refit] };
  const mark = (id: string): void => void (out.refit.includes(id) || out.refit.push(id));
  for (const { setting } of settings) {
    const e = fit(from.groups[setting.id], to.groups[setting.id], ratioOf(setting, to.levels[setting.id] ?? 'ultra') / ratioOf(setting, from.levels[setting.id] ?? 'ultra'));
    if (e === null) continue;
    out.exponents[setting.id] = e;
    mark(setting.id);
  }
  const fixed = fit(from.groups[FIXED_GROUP], to.groups[FIXED_GROUP], 1);
  if (fixed !== null) {
    out.fixedExponent = fixed;
    mark(FIXED_GROUP);
  }
  return out;
}
