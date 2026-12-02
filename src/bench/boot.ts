/**
 * The graphics side of the first minute (ARCHITECTURE 23, 24, 29.2), for the app shell: which profile the
 * renderer starts on, whether a calibration is due or offered, and what is stored after a measurement or a
 * change on the settings screen.
 *
 *  - `?safe=1`: the safe preset, nothing read and no calibration offered (the recovery after a crash).
 *  - A stored record for this adapter: ITS profile, always (the player's own choices included), whatever
 *    the browser version, the display or the benchmark version; `stale` says why the calibration should be
 *    offered again (store.ts `staleReasons`), and the floor prompt when the governor sat at the floor in the
 *    last sessions.
 *  - Nothing stored: the seed preset of the adapter class hint; the calibration is due at the first Play
 *    (or from Settings) and starts only when the shots' data is resident. Its first second is the probe,
 *    which is not skippable: a player who skips the rest is stored on the probe's preset (`storeProbe`),
 *    never on the class hint's.
 *
 * NOTHING THAT WAS NOT MEASURED IS STORED AS A MEASUREMENT: `storeCalibration` refuses a result that is not
 * `measuredResult` (calibration.ts); an aborted calibration has no result at all; a failed one is stored as
 * 'failed' with no shots and no CPU score, so it is not run again in a loop and is offered from Settings.
 */
import type { ResolutionProfile } from '@/render/core/quality';
import { measuredResult, type CalibrationResult, type ProbeResult } from './calibration';
import { applyOverrides, overridesOf, readGraphics, staleReasons, wantsFloorPrompt, writeGraphics, type GraphicsOverrides, type KeyValueStore, type StaleReason, type StoredContext, type StoredGraphics } from './store';
import { presetProfile, seedPreset, type AdapterClass, type PresetName, type QualityTable } from './table';

export interface GraphicsBootInput {
  table: QualityTable;
  /** The adapter's key, from the gate's report (`window.__fspGate.report.fingerprint`). */
  adapterKey: string;
  adapterClass: AdapterClass;
  /** The browser and the display a calibration made now is measured under (`window.__fspGate.context`); null when unknown. */
  context: StoredContext | null;
  safe: boolean;
  storage: KeyValueStore | null;
  /** The settings the renderer's features declare. */
  settingIds: readonly string[];
  /** The preset a profile is on this display (`presetOf` of solver.ts bound to the display), for a profile with the player's choices on it. */
  presetOf(profile: ResolutionProfile): PresetName | null;
}

export interface GraphicsBoot {
  profile: ResolutionProfile;
  preset: PresetName | 'custom';
  stored: StoredGraphics | null;
  /** 'firstRun': nothing is stored for this adapter, the pre-flight check runs at the first Play. 'safe': suppressed by ?safe=1. */
  calibrationDue: 'none' | 'firstRun' | 'safe';
  /** Why the calibration should be OFFERED again (never forced); empty when the stored one is current. */
  stale: StaleReason[];
  /** "Your settings may be too high · Recalibrate?" */
  floorPrompt: boolean;
}

export function startGraphics(input: GraphicsBootInput): GraphicsBoot {
  const { table } = input;
  if (input.safe) return { profile: presetProfile(table, table.safePreset, input.settingIds), preset: table.safePreset, stored: null, calibrationDue: 'safe', stale: [], floorPrompt: false };
  const stored = readGraphics(input.storage, input.adapterKey);
  // A record that holds only the player's choices over the seed preset (nothing was ever measured) leaves the first run due.
  if (stored) return { profile: stored.profile, preset: stored.preset, stored, calibrationDue: stored.origin === 'seed' ? 'firstRun' : 'none', stale: staleReasons(stored, table.benchVersion, input.context), floorPrompt: wantsFloorPrompt(stored) };
  const seed = seedPreset(table, input.adapterClass, false);
  return { profile: presetProfile(table, seed, input.settingIds), preset: seed, stored: null, calibrationDue: 'firstRun', stale: [], floorPrompt: false };
}

const NO_OVERRIDES: GraphicsOverrides = { levels: {} };

function record(input: GraphicsBootInput, previous: StoredGraphics | null, r: Pick<StoredGraphics, 'origin' | 'measuredAt' | 'shots' | 'cpuScore' | 'base' | 'predictedGpuMs' | 'runMs' | 'model'>): StoredGraphics {
  // The player's own choices survive every new measurement: they are applied on top of the new base.
  const overrides = previous ? previous.overrides : NO_OVERRIDES;
  const profile = applyOverrides(r.base.profile, overrides);
  const changed = Object.keys(overrides.levels).length > 0 || overrides.pixelCap !== undefined || overrides.targetFps !== undefined;
  const rec: StoredGraphics = {
    adapterKey: input.adapterKey,
    benchVersion: input.table.benchVersion,
    context: input.context,
    ...r,
    overrides,
    profile,
    preset: changed ? (input.presetOf(profile) ?? 'custom') : r.base.preset,
    // A prediction is of the base profile: with the player's choices on top it is the settings screen's to recompute.
    predictedGpuMs: changed ? null : r.predictedGpuMs,
    floorShares: [],
  };
  writeGraphics(input.storage, rec);
  return rec;
}

/**
 * Store a calibration's outcome for this adapter and return the record (its `profile` is what to apply: the
 * result with the player's earlier choices on top). A 'calibrated' result must be `measuredResult`, or this
 * throws and nothing is written; 'belowMinimum' stores the probe's preset; 'failed' the safe preset.
 */
export function storeCalibration(input: GraphicsBootInput, result: CalibrationResult, wallMs: number): StoredGraphics {
  const previous = readGraphics(input.storage, input.adapterKey);
  const base = { profile: result.profile, preset: result.preset };
  if (result.outcome === 'failed') return record(input, previous, { origin: 'failed', measuredAt: null, shots: [], cpuScore: null, base, predictedGpuMs: null, runMs: null, model: null });
  if (result.outcome === 'calibrated' && !measuredResult(result, input.table)) throw new Error('graphics store: the calibration result holds a shot that measured nothing; it is not stored');
  const cpuScore = result.cpuScore !== null && Number.isFinite(result.cpuScore) && result.cpuScore > 0 ? result.cpuScore : null;
  // The run's own duration and the cost model it ended with travel with the record (request shell-menu-7).
  const runMs = Number.isFinite(result.wallMs) && result.wallMs >= 0 ? result.wallMs : null;
  return record(input, previous, { origin: result.outcome === 'calibrated' ? 'calibration' : 'probe', measuredAt: wallMs, shots: result.shots, cpuScore, base, predictedGpuMs: Number.isFinite(result.predictedWorstMs) ? result.predictedWorstMs : null, runMs, model: result.outcome === 'calibrated' ? result.model : null });
}

/** The player skipped the calibration after its probe: the probe's preset is stored, and the calibration stays offered ('notCalibrated'). */
export function storeProbe(input: GraphicsBootInput, probe: ProbeResult, wallMs: number): StoredGraphics {
  const previous = readGraphics(input.storage, input.adapterKey);
  return record(input, previous, { origin: 'probe', measuredAt: wallMs, shots: [probe.measurement], cpuScore: null, base: { profile: probe.profile, preset: probe.preset }, predictedGpuMs: Number.isFinite(probe.predictedMs) ? probe.predictedMs : null, runMs: Number.isFinite(probe.wallMs) && probe.wallMs >= 0 ? probe.wallMs : null, model: null });
}

/**
 * A change on the settings screen: `profile` is what the player now wants. What it changes against the
 * record's base is kept as the player's own choices (and survives every later calibration). With nothing
 * stored yet (`base` null) the seed preset of the class hint is the base.
 */
export function storeManual(input: GraphicsBootInput, base: StoredGraphics | null, profile: ResolutionProfile, predictedGpuMs: number | null): StoredGraphics {
  const seed = seedPreset(input.table, input.adapterClass, false);
  const from: StoredGraphics = base ?? { adapterKey: input.adapterKey, origin: 'seed', benchVersion: input.table.benchVersion, context: input.context, measuredAt: null, shots: [], cpuScore: null, base: { profile: presetProfile(input.table, seed, input.settingIds), preset: seed }, overrides: NO_OVERRIDES, profile: presetProfile(input.table, seed, input.settingIds), preset: seed, predictedGpuMs: null, floorShares: [], runMs: null, model: null };
  const rec: StoredGraphics = { ...from, overrides: overridesOf(from.base.profile, profile), profile, preset: input.presetOf(profile) ?? 'custom', predictedGpuMs };
  writeGraphics(input.storage, rec);
  return rec;
}
