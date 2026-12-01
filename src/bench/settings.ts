/**
 * The graphics part of the settings screen (ARCHITECTURE 24; frontend-ux 5.14, 9.6) as a model the menu
 * renders (`shell-menu` hosts the screen; this is what the rows ARE): the preset, the internal resolution
 * with the caps this display can choose between (native on top), one row per declared setting with its
 * levels, its apply class and the calibration's predicted cost, and the estimated-GPU bar against the
 * governor's budget. Any manual change makes the preset 'custom' unless the result is exactly a preset; the
 * predictions stay on screen. The contract's `SettingsModel.graphics` is `contract()`.
 */
import type { QualityLevelName } from '@/core/contracts/render';
import type { SettingsModel } from '@/core/contracts/ui';
import { governorBudgetMs, NATIVE_PIXEL_CAP, QUALITY_LEVELS, resolutionLimits, type RegisteredSetting, type ResolutionProfile } from '@/render/core/quality';
import { declaredModel, FIXED_GROUP, predictGroups, predictShot, profilePixels, type CostModel, type ShotMeasurement } from './costModel';
import { capsFor, presetOf } from './solver';
import { presetProfile, type PresetName, type QualityTable } from './table';

export interface GraphicsRow {
  settingId: string;
  label: string;
  featureId: string;
  level: QualityLevelName;
  /** The levels the setting offers, lowest first. */
  levels: QualityLevelName[];
  /** 'live' = applies next frame; 'rebuild' = "restarts view 1 s". */
  apply: 'live' | 'rebuild';
  /** Predicted GPU ms of this setting in the heaviest shot at the current profile; null before a calibration. */
  predictedMs: number | null;
}

export interface GraphicsModel {
  preset: PresetName | 'custom';
  profile: ResolutionProfile;
  resolution: {
    pixelCap: number;
    /** The cap is the display's own pixels. */
    native: boolean;
    internalPx: [number, number];
    /** In the cockpit (the interior minimum raises a low cap there). */
    interiorPx: [number, number];
    /** The lowest the dynamic resolution goes, and whether there is any range between it and the cap. */
    floorPx: [number, number];
    dynamic: boolean;
    displayPx: [number, number];
    /** What `setPixelCap` takes on this display, ascending; the last is `NATIVE_PIXEL_CAP`. */
    caps: number[];
  };
  rows: GraphicsRow[];
  /** The estimated-GPU bar: the predicted worst-shot p95 against the governor's budget, ms. */
  estimate: { gpuMs: number | null; budgetMs: number };
  /** Wall time of the calibration the predictions come from (null: none; the seed preset). */
  calibratedWallMs: number | null;
}

export class GraphicsSettings {
  private current: ResolutionProfile;
  private readonly model_: CostModel;

  constructor(
    private readonly table: QualityTable,
    private readonly settings: readonly RegisteredSetting[],
    private readonly displayPx: [number, number],
    profile: ResolutionProfile,
    /** The calibration's shots (empty without one), when it ran, and the cost model it ended with (default: the declared one). */
    private readonly shots: readonly ShotMeasurement[] = [],
    private readonly calibratedWallMs: number | null = null,
    model?: CostModel,
  ) {
    this.current = { ...profile, levels: { ...profile.levels } };
    this.model_ = model ?? declaredModel(settings, table.attribution);
  }

  profile(): ResolutionProfile {
    return { ...this.current, levels: { ...this.current.levels } };
  }

  setPreset(name: PresetName): ResolutionProfile {
    this.current = { ...presetProfile(this.table, name, this.settings.map((s) => s.setting.id)), targetFps: this.current.targetFps };
    return this.profile();
  }

  setLevel(settingId: string, level: QualityLevelName): ResolutionProfile {
    if (!this.settings.some((s) => s.setting.id === settingId)) throw new Error(`graphics settings: no setting "${settingId}"`);
    this.current = { ...this.current, levels: { ...this.current.levels, [settingId]: level } };
    return this.profile();
  }

  /** One of `model().resolution.caps` (megapixels; `NATIVE_PIXEL_CAP` for the display's own pixels). */
  setPixelCap(pixelCap: number): ResolutionProfile {
    const caps = capsFor(this.table, this.displayPx);
    if (!caps.includes(pixelCap)) throw new Error(`graphics settings: ${pixelCap} MP is not one of ${caps.map((c) => (c === NATIVE_PIXEL_CAP ? 'native' : c)).join(', ')}`);
    this.current = { ...this.current, pixelCap };
    return this.profile();
  }

  setTargetFps(targetFps: number): ResolutionProfile {
    this.current = { ...this.current, targetFps };
    return this.profile();
  }

  /** The preset the current profile is on this display, or null (what the store's `presetOf` wants). */
  presetOf(profile: ResolutionProfile = this.current): PresetName | null {
    return presetOf({ table: this.table, settings: this.settings, displayPx: this.displayPx }, profile);
  }

  /** The heaviest shot at the current profile (the rows' numbers come from it). */
  private worst(): { shot: ShotMeasurement; ms: number } | null {
    let w: { shot: ShotMeasurement; ms: number } | null = null;
    for (const shot of this.shots) {
      const ms = predictShot(shot, this.settings, this.current, this.displayPx, this.model_);
      if (!w || ms > w.ms) w = { shot, ms };
    }
    return w;
  }

  private sizeAt(scale: number): [number, number] {
    return [Math.round(this.displayPx[0] * scale), Math.round(this.displayPx[1] * scale)];
  }

  model(): GraphicsModel {
    const w = this.worst();
    const groups = w && w.shot.perPass ? predictGroups(w.shot, this.settings, this.current.levels, profilePixels(this.current, this.displayPx, w.shot.interior), this.model_) : null;
    const outside = resolutionLimits(this.current, this.displayPx[0], this.displayPx[1], false);
    const inside = resolutionLimits(this.current, this.displayPx[0], this.displayPx[1], true);
    return {
      preset: this.presetOf() ?? 'custom',
      profile: this.profile(),
      resolution: {
        pixelCap: this.current.pixelCap,
        native: outside.scaleMax >= 1,
        internalPx: this.sizeAt(outside.scaleMax),
        interiorPx: this.sizeAt(inside.scaleMax),
        floorPx: this.sizeAt(outside.scaleMin),
        dynamic: outside.scaleMin < outside.scaleMax - 1e-6,
        displayPx: [...this.displayPx],
        caps: capsFor(this.table, this.displayPx),
      },
      rows: this.settings.map(({ featureId, setting }) => ({
        settingId: setting.id,
        label: setting.label,
        featureId,
        level: this.current.levels[setting.id] ?? 'ultra',
        levels: QUALITY_LEVELS.filter((l) => setting.levels.some((x) => x.name === l)),
        apply: setting.apply,
        predictedMs: groups ? (groups[setting.id] ?? 0) : null,
      })),
      estimate: { gpuMs: w ? w.ms : null, budgetMs: governorBudgetMs(this.current.targetFps) },
      calibratedWallMs: this.calibratedWallMs,
    };
  }

  /** What the shell stores and hands on (`SettingsModel.graphics`). */
  contract(): SettingsModel['graphics'] {
    const m = this.model();
    return { preset: m.preset, profile: m.profile, predictedGpuMs: m.estimate.gpuMs, calibratedWallMs: this.calibratedWallMs };
  }

  /** Predicted fixed cost (everything no setting governs) in the heaviest shot, ms; null without a calibration. */
  fixedMs(): number | null {
    const w = this.worst();
    if (!w || !w.shot.perPass) return null;
    return predictGroups(w.shot, this.settings, this.current.levels, profilePixels(this.current, this.displayPx, w.shot.interior), this.model_)[FIXED_GROUP] ?? 0;
  }
}
