/**
 * The quality table (data/defs/render/quality.json; ARCHITECTURE 24, frontend-ux 9.3-9.6): presets as an
 * internal pixel cap plus every declared setting at the preset's own level, the resolution minima, the preset
 * of each adapter class hint, the solver's numbers, the one-second probe, the calibration's shots and guards
 * and how GPU passes are attributed to settings. Read with `parseQualityTable` (it refuses a malformed file
 * with the field it stumbled on). The files the shots need are not in it (resident.ts: src/bench/needs.json,
 * loaded only when the calibration's data is streamed).
 */
import type { CapabilityReport } from '@/core/contracts/net';
import type { QualityLevelName } from '@/core/contracts/render';
import { NATIVE_PIXEL_CAP, type GovernorRule, type ResolutionProfile } from '@/render/core/quality';
import type { CpuReference } from './cpuScore';

export type PresetName = QualityLevelName;
export const PRESET_NAMES: readonly PresetName[] = ['low', 'medium', 'high', 'ultra'];
export type AdapterClass = CapabilityReport['adapterClass'];

/** One calibration shot (frontend-ux 9.3): a scenario of data/defs/scenarios flown by the scripted pilot. */
export interface ShotDef {
  id: string;
  label: string;
  /** Scenario id (data/defs/scenarios/bench-*.json). */
  scenario: string;
  /** 'chase': the chase camera at `chaseDistanceM`; 'cockpit': the commander's seat (an interior view). */
  camera: 'chase' | 'cockpit';
  chaseDistanceM: number;
  settleS: number;
  measureS: number;
  /** The pilot ignites and releases the clamps at the start of the measurement. */
  ignite: boolean;
  /**
   * 'resident': the tiles the shot draws must be in before the calibration starts (the launch site at the
   * camera). 'coarse': the shot is flown on whatever levels of the globe are resident and its finer tiles
   * are not a need of the calibration (a view from orbit: the coarse levels are right for a benchmark, and
   * the terrain is a few hundredths of a millisecond there).
   */
  tiles: 'resident' | 'coarse';
}

export interface QualityTable {
  benchVersion: number;
  targetFps: number;
  /** A preset's internal pixel cap, megapixels; `NATIVE_PIXEL_CAP` (the file says "native") is the display's own pixels. */
  presets: Record<PresetName, { pixelCap: number }>;
  resolution: {
    /** The governor's resolution floor as a fraction of the cap's scale (`QualityProfile.renderScaleMin`). */
    floorOfCap: number;
    /** The governor never goes under this many internal megapixels; a cap at or under it has no dynamic range. */
    floorPixels: number;
    /** In an interior view neither the cap nor the floor is under this many megapixels (the instruments stay legible). */
    interiorPixels: number;
  };
  classHint: Record<AdapterClass, PresetName>;
  safePreset: PresetName;
  /**
   * The governor's rule beside the solver's share (render core, post/governor.ts): it trims above `pressure`
   * of its budget and restores while the frame predicted after the step is at or under `solver.budgetShare`.
   * The two exponents are the cost model of the frame as a whole on the reference GPU: against the internal
   * pixel count (a calibration replaces it with this machine's, `frameExponent`) and against the quality scale.
   */
  governor: { pressure: number; pixelExponent: number; qualityExponent: number };
  solver: {
    /** The solver keeps every shot's predicted p95 under this share of the governor's budget. */
    budgetShare: number;
    /**
     * A confirmation HOLDS at or under (budgetShare + holdTolerance) x the budget with its mean at or under
     * the share: what the governor will hold (it restores only where the frame is predicted at or under the
     * share). Above it the calibration re-solves or steps down (review 2, finding 2).
     */
    holdTolerance: number;
    /** The internal pixel caps it chooses between under the display's own pixels, megapixels, ascending; native is always the top. */
    pixelCaps: number[];
    /** Perceptual weight of one step of the pixel cap (the settings' weights are in their declarations). */
    resolutionWeight: number;
    /** Step-downs after a confirmation run over the budget, at most. */
    confirmStepsMax: number;
    /** Below this, at this preset, in the confirmation shot, the GPU is below the minimum (a warning). */
    minimum: { preset: PresetName; frameMs: number };
  };
  /**
   * A result is solved for a canvas (review 2, finding 1). `regrow`: a record applied to a canvas with more
   * than this many times the pixels it was solved for is re-solved from its stored shots. `extrapolate`: the
   * re-solve carries a shot to at most this many times the pixels it was measured at; beyond it the answer
   * stops at that bound and the calibration is offered again. `settleS` / `settleMaxS`: the canvas has its
   * final size when it has not changed for settleS seconds; after settleMaxS of changes a run is aborted.
   * `restarts`: how often a run is flown again after a resize under it.
   */
  canvas: { regrow: number; extrapolate: number; settleS: number; settleMaxS: number; restarts: number };
  /**
   * The one-second probe (lead decision 6): the shot it flies at the seed preset before anything else, and
   * the headroom: the shots are then flown at the highest preset the probe predicts under `headroom` x the
   * governor's budget, so a slow GPU never flies them at a few frames a second. `disagree`: a probe flown
   * later on a stored record that reads more than this factor away from the record's own probe, at the same
   * profile and canvas, marks the record stale as another adapter's (review 2, finding 5).
   */
  probe: { shot: string; settleS: number; measureS: number; headroom: number; disagree: number };
  calibration: {
    /** A shot with fewer measured frames than this per second of its measure time is not a measurement. */
    minFps: number;
    /** How long a shot waits for the renderer to be idle (its tiles, models and maps in) before it settles, at most, s: a safety bound, not what ends the wait on the reference machine (a shot measured at the bound says so: `ShotRun.idle`). */
    idleWaitS: number;
    /** How often a shot is flown again after the tab was hidden under it, before the calibration gives up. */
    hiddenRetries: number;
    /** Simulation probes of the CPU score: the first warms the code up and is not counted, the best of the rest is. */
    cpuProbes: number;
    /** The CPU score's frame time: this many consecutive windows of `cpuMeasureS` seconds in all; the least p95 of them counts. */
    cpuWindows: number;
    cpuMeasureS: number;
    /** What a full calibration takes on the reference machine, seconds (measured: the hand-off's calibration table): what a screen says before this machine has run one (`StoredGraphics.runMs` after). */
    nominalSeconds: number;
  };
  shots: ShotDef[];
  confirm: { shot: string; measureS: number };
  /** The CPU score's reference machine (cpuScore.ts). */
  cpuReference: CpuReference;
  attribution: {
    /** Setting id -> regular expression over pass names (attribution mode: `<featureId>.<pass>`). */
    rules: Record<string, string>;
    /** Passes never counted (the lab ballast). */
    ignore: string;
    /** How the fixed cost follows the internal pixel count: (pixels / measured pixels) ^ fixedExponent. */
    fixedExponent: number;
  };
}

class TableError extends Error {
  constructor(field: string, what: string) {
    super(`quality.json: ${field} ${what}`);
  }
}

const num = (v: unknown, field: string, min = -Infinity, max = Infinity): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new TableError(field, `must be a number in [${min}, ${max}]`);
  return v;
};
const str = (v: unknown, field: string): string => {
  if (typeof v !== 'string' || v.length === 0) throw new TableError(field, 'must be a non-empty string');
  return v;
};
const obj = (v: unknown, field: string): Record<string, unknown> => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new TableError(field, 'must be an object');
  return v as Record<string, unknown>;
};
const preset = (v: unknown, field: string): PresetName => {
  if (!PRESET_NAMES.includes(v as PresetName)) throw new TableError(field, `must be one of ${PRESET_NAMES.join(', ')}`);
  return v as PresetName;
};
const regex = (v: unknown, field: string): string => {
  const s = str(v, field);
  try {
    new RegExp(s);
  } catch {
    throw new TableError(field, 'is not a regular expression');
  }
  return s;
};
/** A pixel cap of the file: megapixels, or "native". */
const cap = (v: unknown, field: string): number => (v === 'native' ? NATIVE_PIXEL_CAP : num(v, field, 0.1, 40));

export function parseQualityTable(json: unknown): QualityTable {
  const t = obj(json, 'the file');
  const presets = obj(t['presets'], 'presets');
  const resolution = obj(t['resolution'], 'resolution');
  const solver = obj(t['solver'], 'solver');
  const governor = obj(t['governor'], 'governor');
  const minimum = obj(solver['minimum'], 'solver.minimum');
  const hint = obj(t['classHint'], 'classHint');
  const attribution = obj(t['attribution'], 'attribution');
  const rules = obj(attribution['rules'], 'attribution.rules');
  const confirm = obj(t['confirm'], 'confirm');
  const probe = obj(t['probe'], 'probe');
  const canvas = obj(t['canvas'], 'canvas');
  const calibration = obj(t['calibration'], 'calibration');
  const cpu = obj(t['cpuReference'], 'cpuReference');
  if (!Array.isArray(t['shots']) || t['shots'].length === 0) throw new TableError('shots', 'must be a non-empty list');
  const shots = (t['shots'] as unknown[]).map((s, i): ShotDef => {
    const o = obj(s, `shots[${i}]`);
    const camera = o['camera'];
    if (camera !== 'chase' && camera !== 'cockpit') throw new TableError(`shots[${i}].camera`, "must be 'chase' or 'cockpit'");
    if (typeof o['ignite'] !== 'boolean') throw new TableError(`shots[${i}].ignite`, 'must be true or false');
    const tiles = o['tiles'];
    if (tiles !== 'resident' && tiles !== 'coarse') throw new TableError(`shots[${i}].tiles`, "must be 'resident' or 'coarse'");
    return {
      id: str(o['id'], `shots[${i}].id`),
      label: str(o['label'], `shots[${i}].label`),
      scenario: str(o['scenario'], `shots[${i}].scenario`),
      camera,
      chaseDistanceM: num(o['chaseDistanceM'], `shots[${i}].chaseDistanceM`, 0),
      settleS: num(o['settleS'], `shots[${i}].settleS`, 0, 30),
      measureS: num(o['measureS'], `shots[${i}].measureS`, 0.5, 30),
      ignite: o['ignite'],
      tiles,
    };
  });
  const pixelCaps = solver['pixelCaps'];
  if (!Array.isArray(pixelCaps) || pixelCaps.length === 0) throw new TableError('solver.pixelCaps', 'must be a non-empty list');
  const caps = pixelCaps.map((c, i) => num(c, `solver.pixelCaps[${i}]`, 0.1, 40));
  for (let i = 1; i < caps.length; i++) if (caps[i]! <= caps[i - 1]!) throw new TableError('solver.pixelCaps', 'must ascend');
  const table: QualityTable = {
    benchVersion: num(t['benchVersion'], 'benchVersion', 1),
    targetFps: num(t['targetFps'], 'targetFps', 20, 360),
    presets: Object.fromEntries(PRESET_NAMES.map((n) => [n, { pixelCap: cap(obj(presets[n], `presets.${n}`)['pixelCap'], `presets.${n}.pixelCap`) }])) as QualityTable['presets'],
    resolution: {
      floorOfCap: num(resolution['floorOfCap'], 'resolution.floorOfCap', 0.1, 1),
      floorPixels: num(resolution['floorPixels'], 'resolution.floorPixels', 0, 40),
      interiorPixels: num(resolution['interiorPixels'], 'resolution.interiorPixels', 0, 40),
    },
    classHint: { discrete: preset(hint['discrete'], 'classHint.discrete'), unknown: preset(hint['unknown'], 'classHint.unknown'), integrated: preset(hint['integrated'], 'classHint.integrated') },
    safePreset: preset(t['safePreset'], 'safePreset'),
    governor: {
      pressure: num(governor['pressure'], 'governor.pressure', 0.1, 1),
      pixelExponent: num(governor['pixelExponent'], 'governor.pixelExponent', 0, 2),
      qualityExponent: num(governor['qualityExponent'], 'governor.qualityExponent', 0, 2),
    },
    solver: {
      budgetShare: num(solver['budgetShare'], 'solver.budgetShare', 0.1, 1),
      holdTolerance: num(solver['holdTolerance'], 'solver.holdTolerance', 0, 0.2),
      pixelCaps: caps,
      resolutionWeight: num(solver['resolutionWeight'], 'solver.resolutionWeight', 0),
      confirmStepsMax: num(solver['confirmStepsMax'], 'solver.confirmStepsMax', 0, 8),
      minimum: { preset: preset(minimum['preset'], 'solver.minimum.preset'), frameMs: num(minimum['frameMs'], 'solver.minimum.frameMs', 1) },
    },
    canvas: {
      regrow: num(canvas['regrow'], 'canvas.regrow', 1, 4),
      extrapolate: num(canvas['extrapolate'], 'canvas.extrapolate', 1, 64),
      settleS: num(canvas['settleS'], 'canvas.settleS', 0, 10),
      settleMaxS: num(canvas['settleMaxS'], 'canvas.settleMaxS', 0, 60),
      restarts: num(canvas['restarts'], 'canvas.restarts', 0, 8),
    },
    probe: { shot: str(probe['shot'], 'probe.shot'), settleS: num(probe['settleS'], 'probe.settleS', 0, 10), measureS: num(probe['measureS'], 'probe.measureS', 0.5, 10), headroom: num(probe['headroom'], 'probe.headroom', 1, 10), disagree: num(probe['disagree'], 'probe.disagree', 1.05, 20) },
    calibration: {
      minFps: num(calibration['minFps'], 'calibration.minFps', 0.5, 60),
      idleWaitS: num(calibration['idleWaitS'], 'calibration.idleWaitS', 0, 120),
      hiddenRetries: num(calibration['hiddenRetries'], 'calibration.hiddenRetries', 0, 10),
      cpuProbes: num(calibration['cpuProbes'], 'calibration.cpuProbes', 2, 12),
      cpuWindows: num(calibration['cpuWindows'], 'calibration.cpuWindows', 1, 12),
      cpuMeasureS: num(calibration['cpuMeasureS'], 'calibration.cpuMeasureS', 0.5, 10),
      nominalSeconds: num(calibration['nominalSeconds'], 'calibration.nominalSeconds', 1, 600),
    },
    shots,
    confirm: { shot: str(confirm['shot'], 'confirm.shot'), measureS: num(confirm['measureS'], 'confirm.measureS', 0.5, 30) },
    cpuReference: { frameP95Ms: num(cpu['frameP95Ms'], 'cpuReference.frameP95Ms', 0.01), simMs: num(cpu['simMs'], 'cpuReference.simMs', 0.01), simSteps: num(cpu['simSteps'], 'cpuReference.simSteps', 1) },
    attribution: {
      rules: Object.fromEntries(Object.entries(rules).map(([k, v]) => [k, regex(v, `attribution.rules.${k}`)])),
      ignore: regex(attribution['ignore'], 'attribution.ignore'),
      fixedExponent: num(attribution['fixedExponent'], 'attribution.fixedExponent', 0, 2),
    },
  };
  for (const [field, id] of [
    ['confirm.shot', table.confirm.shot],
    ['probe.shot', table.probe.shot],
  ] as const)
    if (!table.shots.some((s) => s.id === id)) throw new TableError(field, `names no shot of the list (${table.shots.map((s) => s.id).join(', ')})`);
  if (new Set(table.shots.map((s) => s.id)).size !== table.shots.length) throw new TableError('shots', 'have duplicate ids');
  if (table.solver.budgetShare >= table.governor.pressure) throw new TableError('solver.budgetShare', 'must be under governor.pressure: a profile solved to the share has to sit under the line the governor trims at');
  if (table.solver.budgetShare + table.solver.holdTolerance >= table.governor.pressure) throw new TableError('solver.holdTolerance', 'must leave budgetShare + holdTolerance under governor.pressure: a confirmation that holds must sit under the line the governor trims at');
  if (table.canvas.regrow > table.governor.pressure / table.solver.budgetShare) throw new TableError('canvas.regrow', 'must be at most governor.pressure / solver.budgetShare: a profile solved to the share must stay under the pressure line on a canvas that is not re-solved');
  if (table.canvas.settleMaxS < table.canvas.settleS) throw new TableError('canvas.settleMaxS', 'must be at least canvas.settleS');
  if (table.presets.ultra.pixelCap !== NATIVE_PIXEL_CAP) throw new TableError('presets.ultra.pixelCap', 'must be "native": the top of the scale is the display\'s own pixels');
  return table;
}

/** The governor's rule as a profile of the table carries it: the pressure line, the solver's share, the two exponents. */
export function governorRule(table: QualityTable, pixelExponent = table.governor.pixelExponent): GovernorRule {
  return { pressure: table.governor.pressure, share: table.solver.budgetShare, pixelExponent, qualityExponent: table.governor.qualityExponent };
}

/** A profile of the table: this pixel cap, these levels, the table's resolution minima, frame rate and governor rule. */
export function profileOf(table: QualityTable, pixelCap: number, levels: Record<string, QualityLevelName>, targetFps = table.targetFps): ResolutionProfile {
  return { pixelCap, renderScaleMin: table.resolution.floorOfCap, pixelFloor: table.resolution.floorPixels, interiorPixelMin: table.resolution.interiorPixels, targetFps, levels: { ...levels }, governor: governorRule(table) };
}

/** A preset as a profile: its pixel cap, every listed setting at the preset's own level. */
export function presetProfile(table: QualityTable, name: PresetName, settingIds: readonly string[]): ResolutionProfile {
  return profileOf(table, table.presets[name].pixelCap, Object.fromEntries(settingIds.map((id) => [id, name])));
}

/** The preset before anything was measured: `?safe=1` gives the safe preset, otherwise the adapter class hint's. */
export function seedPreset(table: QualityTable, adapterClass: AdapterClass, safe: boolean): PresetName {
  return safe ? table.safePreset : table.classHint[adapterClass];
}
