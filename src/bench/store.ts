/**
 * The graphics settings on this device (frontend-ux 9.6; user decision: settings stay on the device):
 * `localStorage['fsp.graphics.v1']` holds one record per ADAPTER (the gate's `adapterKeyOf`: a laptop that
 * switches GPUs keeps both), each with what was measured, the profile it gave (`base`), the player's own
 * choices on top of it (`overrides`), the profile applied (`profile` = base + overrides) and the governor's
 * record of the last sessions. Every access is wrapped: a private window that refuses storage gives "nothing
 * stored" and the game runs on the seed preset.
 *
 * THE PLAYER'S OWN CHOICE ALWAYS WINS AND IS NEVER LOST (lead decision 3, review finding 4):
 *  - the key is the adapter only; a new browser version, another window size, page zoom or another display
 *    never changes which record is read;
 *  - the game always starts on the stored `profile`;
 *  - a calibration made under another browser version, another display or another benchmark version is
 *    STALE (`staleReasons`): it is offered again, never forced, and nothing applied changes until the
 *    player runs it;
 *  - a new calibration replaces `base` and the measurements, and the overrides are applied on top again.
 * A stored record is validated before use (`validRecord`): one the renderer would refuse is dropped.
 */
import type { QualityLevelName } from '@/core/contracts/render';
import { QUALITY_LEVELS, validateProfile, type ResolutionProfile } from '@/render/core/quality';
import type { CostModel, ShotMeasurement } from './costModel';
import { PRESET_NAMES, type PresetName } from './table';

export const GRAPHICS_STORE_KEY = 'fsp.graphics.v1';
/** Adapters kept, the most recently used first. */
export const GRAPHICS_STORE_MAX = 4;
/** The floor prompt: sessions in a row, and the share of flight time at the floor in each. */
export const FLOOR_SESSIONS = 3;
export const FLOOR_SHARE = 0.3;

/** What a calibration was measured under, beside the adapter (the gate's `contextOf`). */
export interface StoredContext {
  browser: string;
  displayBucket: number;
}

/** The player's own choices: what they set by hand on the settings screen, and nothing else. */
export interface GraphicsOverrides {
  levels: Record<string, QualityLevelName>;
  pixelCap?: number;
  targetFps?: number;
}

export interface StoredGraphics {
  /** The adapter's key (`CapabilityReport.fingerprint`). */
  adapterKey: string;
  /** Where `base` came from: a full calibration, the one-second probe alone (the rest was skipped), a calibration that failed (the safe preset), or the seed preset of the class hint (nothing measured). */
  origin: 'calibration' | 'probe' | 'failed' | 'seed';
  benchVersion: number;
  context: StoredContext | null;
  /** Wall time of the measurement (ms since the epoch); null for 'failed' and 'seed'. */
  measuredAt: number | null;
  shots: ShotMeasurement[];
  cpuScore: number | null;
  /** What the measurement (or the seed) gave, before the player's choices. */
  base: { profile: ResolutionProfile; preset: PresetName | 'custom' };
  overrides: GraphicsOverrides;
  /** The profile applied: `applyOverrides(base.profile, overrides)`. */
  profile: ResolutionProfile;
  preset: PresetName | 'custom';
  /** The calibration's predicted worst-shot GPU ms for `profile`; null without one. */
  predictedGpuMs: number | null;
  /** Share of each recent session's flight time the governor spent at the floor (newest last). */
  floorShares: number[];
  /**
   * How long the run that measured `base` took, ms (the calibration's own wall time, or the probe's): what a
   * settings screen says a re-run takes on THIS machine. Null for 'failed' and 'seed' (the table's
   * `calibration.nominalSeconds` stands in), and in a record written before this member existed.
   */
  runMs: number | null;
  /**
   * The cost model the calibration ended with (the exponents refit on this machine): `GraphicsSettings`
   * predicts with it, so the settings screen shows the same milliseconds after a reload as right after the
   * run. Null where no calibration made the record: the declared model is used.
   */
  model: CostModel | null;
}

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

type Document = { records: StoredGraphics[] };

/** `base` with the player's choices on top. */
export function applyOverrides(base: ResolutionProfile, o: GraphicsOverrides): ResolutionProfile {
  return { ...base, pixelCap: o.pixelCap ?? base.pixelCap, targetFps: o.targetFps ?? base.targetFps, levels: { ...base.levels, ...o.levels } };
}

/** What `profile` changes against `base`: the player's choices when `profile` came from the settings screen. */
export function overridesOf(base: ResolutionProfile, profile: ResolutionProfile): GraphicsOverrides {
  const o: GraphicsOverrides = { levels: {} };
  for (const [id, level] of Object.entries(profile.levels)) if ((base.levels[id] ?? 'ultra') !== level) o.levels[id] = level;
  if (profile.pixelCap !== base.pixelCap) o.pixelCap = profile.pixelCap;
  if (profile.targetFps !== base.targetFps) o.targetFps = profile.targetFps;
  return o;
}

const isPreset = (v: unknown): v is PresetName | 'custom' => v === 'custom' || PRESET_NAMES.includes(v as PresetName);
const okProfile = (p: unknown): p is ResolutionProfile => {
  try {
    validateProfile(p as ResolutionProfile);
    return true;
  } catch {
    return false;
  }
};

/** A record as this module writes it and as the renderer takes it: anything else in the storage is not used. */
export function validRecord(r: unknown): r is StoredGraphics {
  if (typeof r !== 'object' || r === null) return false;
  const x = r as Partial<StoredGraphics>;
  if (typeof x.adapterKey !== 'string' || x.adapterKey.length === 0) return false;
  if (x.origin !== 'calibration' && x.origin !== 'probe' && x.origin !== 'failed' && x.origin !== 'seed') return false;
  if (typeof x.benchVersion !== 'number' || !Number.isFinite(x.benchVersion)) return false;
  if (!(x.measuredAt === null || (typeof x.measuredAt === 'number' && Number.isFinite(x.measuredAt)))) return false;
  if (!(x.cpuScore === null || (typeof x.cpuScore === 'number' && Number.isFinite(x.cpuScore) && x.cpuScore > 0))) return false;
  if (!(x.predictedGpuMs === null || (typeof x.predictedGpuMs === 'number' && Number.isFinite(x.predictedGpuMs)))) return false;
  if (!okProfile(x.profile) || !isPreset(x.preset)) return false;
  if (typeof x.base !== 'object' || x.base === null || !okProfile(x.base.profile) || !isPreset(x.base.preset)) return false;
  const o = x.overrides;
  if (typeof o !== 'object' || o === null || typeof o.levels !== 'object' || o.levels === null) return false;
  if (!Object.values(o.levels).every((l) => QUALITY_LEVELS.includes(l))) return false;
  if (o.pixelCap !== undefined && !(Number.isFinite(o.pixelCap) && o.pixelCap > 0)) return false;
  if (o.targetFps !== undefined && !(Number.isFinite(o.targetFps) && o.targetFps >= 20 && o.targetFps <= 360)) return false;
  if (!(x.context === null || (typeof x.context === 'object' && typeof x.context.browser === 'string' && typeof x.context.displayBucket === 'number'))) return false;
  if (!Array.isArray(x.shots) || !Array.isArray(x.floorShares) || !x.floorShares.every((s) => typeof s === 'number' && s >= 0 && s <= 1)) return false;
  // The two members added later: absent in an older record (read as null), validated when present.
  if (!(x.runMs === undefined || x.runMs === null || (typeof x.runMs === 'number' && Number.isFinite(x.runMs) && x.runMs >= 0))) return false;
  if (!(x.model === undefined || x.model === null || okModel(x.model))) return false;
  return true;
}

const okExponent = (e: unknown): boolean => typeof e === 'number' && Number.isFinite(e) && e >= 0 && e <= 2;
/** A cost model as `refitModel` gives it: every exponent a number in 0..2, the refit groups named. */
function okModel(m: unknown): m is CostModel {
  if (typeof m !== 'object' || m === null) return false;
  const x = m as Partial<CostModel>;
  if (typeof x.exponents !== 'object' || x.exponents === null || !Object.values(x.exponents).every(okExponent)) return false;
  return okExponent(x.fixedExponent) && Array.isArray(x.refit) && x.refit.every((g) => typeof g === 'string');
}

/** A valid record with the later members stated (an older record has neither). */
const withLaterMembers = (r: StoredGraphics): StoredGraphics => ({ ...r, runMs: r.runMs ?? null, model: r.model ?? null });

function readAll(storage: KeyValueStore | null): Document {
  if (!storage) return { records: [] };
  try {
    const raw = storage.getItem(GRAPHICS_STORE_KEY);
    if (!raw) return { records: [] };
    const doc = JSON.parse(raw) as Partial<Document>;
    return { records: Array.isArray(doc.records) ? doc.records.filter(validRecord).map(withLaterMembers) : [] };
  } catch {
    return { records: [] };
  }
}

/** The record of this adapter, or null (nothing stored, the storage refused, or what is stored is not valid). */
export function readGraphics(storage: KeyValueStore | null, adapterKey: string): StoredGraphics | null {
  return readAll(storage).records.find((r) => r.adapterKey === adapterKey) ?? null;
}

/** Why a stored record's measurement no longer describes this machine as it is now. */
export type StaleReason = 'notCalibrated' | 'benchVersion' | 'browser' | 'display';

/**
 * Why the calibration should be OFFERED again (never forced; the stored profile stays applied):
 *  - 'notCalibrated': the record holds no full calibration (the player skipped after the probe, or it failed);
 *  - 'benchVersion': the benchmark changed since;
 *  - 'browser' / 'display': it was measured under another browser version or another display.
 * A shell may offer loudly for the first three and keep 'browser' to a line on the settings screen.
 */
export function staleReasons(rec: StoredGraphics, benchVersion: number, context: StoredContext | null): StaleReason[] {
  const out: StaleReason[] = [];
  if (rec.origin !== 'calibration') out.push('notCalibrated');
  if (rec.benchVersion !== benchVersion) out.push('benchVersion');
  if (rec.origin === 'calibration' && rec.context && context) {
    if (rec.context.browser !== context.browser) out.push('browser');
    if (rec.context.displayBucket !== context.displayBucket) out.push('display');
  }
  return out;
}

/** Store a record (this adapter's replaced, moved to the front). False when the storage refused or the record is not valid. */
export function writeGraphics(storage: KeyValueStore | null, rec: StoredGraphics): boolean {
  if (!storage || !validRecord(rec)) return false;
  const doc = readAll(storage);
  const records = [rec, ...doc.records.filter((r) => r.adapterKey !== rec.adapterKey)].slice(0, GRAPHICS_STORE_MAX);
  try {
    storage.setItem(GRAPHICS_STORE_KEY, JSON.stringify({ records }));
    return true;
  } catch {
    return false;
  }
}

/** The record after a session whose governor sat AT THE FLOOR (render core `atFloor`) for `share` of the flight time. */
export function withFloorShare(rec: StoredGraphics, share: number): StoredGraphics {
  return { ...rec, floorShares: [...rec.floorShares, Math.max(0, Math.min(1, share))].slice(-FLOOR_SESSIONS) };
}

/** "Your settings may be too high · Recalibrate?": the last FLOOR_SESSIONS sessions were all at the floor for more than FLOOR_SHARE of the flight. */
export function wantsFloorPrompt(rec: StoredGraphics): boolean {
  return rec.floorShares.length >= FLOOR_SESSIONS && rec.floorShares.slice(-FLOOR_SESSIONS).every((s) => s > FLOOR_SHARE);
}

/**
 * The share of a session's flight time at the floor: feed it the governor's report once per frame
 * (`CoreRenderer.governorState().atFloor`: the quality scale and the render scale both at their minimum AND
 * the frame over its budget) with the frame's duration; `share()` goes into `withFloorShare` at the session's end.
 */
export class FloorMeter {
  private total = 0;
  private floor = 0;
  sample(dtS: number, atFloor: boolean): void {
    if (!(dtS > 0)) return;
    this.total += dtS;
    if (atFloor) this.floor += dtS;
  }
  share(): number {
    return this.total > 0 ? this.floor / this.total : 0;
  }
}
