/**
 * A calibration host for the unit tests: a machine whose GPU costs `k` times the shots recorded on the
 * reference GPU (fixtures/shots-5090.json), moved to the profile a shot is flown at by a TRUE cost model
 * that the test chooses (by default the declared one; a test of the refit gives the machine other
 * exponents and a pixel-bound ballast). Every `runShot` is logged with the profile it was flown at.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ATMOSPHERE_QUALITY } from '@/render/atmosphere/quality';
import { CORE_QUALITY, type RegisteredSetting, type ResolutionProfile } from '@/render/core/quality';
import { TERRAIN_QUALITY } from '@/render/terrain/quality';
import { VFX_QUALITY } from '@/render/vfx/quality';
import { declaredModel, parseQualityTable, predictGroups, profilePixels, type CalibrationHost, type CostModel, type FrameSample, type ShotMeasurement, type ShotRun } from '@/bench';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..');
export const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
export const settings: RegisteredSetting[] = [CORE_QUALITY, ATMOSPHERE_QUALITY, TERRAIN_QUALITY, VFX_QUALITY].flatMap((d) => d.settings.map((setting) => ({ featureId: d.featureId, setting })));
export const ids = settings.map((s) => s.setting.id);
export const declared = declaredModel(settings, table.attribution);

const raw = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'shots-5090.json'), 'utf8')) as { displayPx: [number, number]; shots: Omit<ShotMeasurement, 'interior'>[] };
/** The reference GPU's display and its four shots at Ultra (a group that is no setting of today's declarations folded into the fixed cost). */
export const display = raw.displayPx;
export const recorded: ShotMeasurement[] = raw.shots.map((s) => {
  const groups: Record<string, number> = {};
  for (const [g, v] of Object.entries(s.groups)) {
    const k = g === 'fixed' || ids.includes(g) ? g : 'fixed';
    groups[k] = (groups[k] ?? 0) + v;
  }
  return { ...s, groups, interior: table.shots.find((d) => d.id === s.shotId)?.camera === 'cockpit' };
});
export const scaled = (k: number): ShotMeasurement[] => recorded.map((s) => ({ ...s, gpuP95: s.gpuP95 * k, gpuMean: s.gpuMean * k, groups: Object.fromEntries(Object.entries(s.groups).map(([g, v]) => [g, v * k])) }));

/** A pass name of each cost group (the table's attribution rules map it back). */
export const PASS_OF: Record<string, string> = { shadows: 'vehicle.shadow', ambientOcclusion: 'core.ao', clouds: 'atmosphere.cloudMarch', atmosphere: 'atmosphere.march', terrain: 'terrain.gbuffer', effects: 'vfx.transparent', fixed: 'core.lighting' };

export interface FakeOptions {
  /** The display (default: the reference's 2560 x 1440). */
  displayPx?: [number, number];
  resident?: boolean;
  /** The machine's true cost model (default: the declared one). */
  truth?: CostModel;
  /** A pixel-bound load on top, ms at the reference's pixel count, following the pixels by an exponent of 1 (the slow-GPU ballast). */
  ballastMs?: number;
  /** Per-pass timings (default true; false = a device without timestamp queries). */
  perPass?: boolean;
  /** Frames a run returns, by its 0-based call index (default 60). */
  frames?: (call: number, shotId: string) => number;
  /** The tab is reported hidden under these calls. */
  hiddenAt?: (call: number) => boolean;
  /** The device is lost in this call; the host throws in this call. */
  lostAt?: number;
  throwAt?: number;
  /** The document is not visible until `show()` is called. */
  startHidden?: boolean;
  /** The simulation probe's times, ms, in order (default 60, 44, 43.7, 45: the first is the warm-up). */
  cpuProbes?: number[];
  /** The p95 of the main thread's frame time in each window of a shot that asks for windows, ms (default: none given; the whole time's p95 is 4). */
  cpuWindows?: number[];
}

export interface FakeHost extends CalibrationHost {
  /** Every runShot: the shot, the profile it was flown at, the options. */
  runs: { shotId: string; profile: ResolutionProfile; governor: boolean; attribution: boolean; measureS: number; ms: number }[];
  cpuCalls: number;
  show(): void;
  /** The machine's true mean GPU ms of a shot at a profile. */
  trueMs(shotId: string, profile: ResolutionProfile): number;
}

export function fakeHost(k: number, o: FakeOptions = {}): FakeHost {
  const displayPx = o.displayPx ?? display;
  const truth = o.truth ?? declared;
  const shots = scaled(k);
  let visible = !o.startHidden;
  let wake: (() => void) | null = null;
  const groupsAt = (shotId: string, profile: ResolutionProfile): Record<string, number> => {
    const m = shots.find((s) => s.shotId === shotId)!;
    const px = profilePixels(profile, displayPx, m.interior);
    const g = predictGroups(m, settings, profile.levels, px, truth);
    if (o.ballastMs) g['fixed'] = (g['fixed'] ?? 0) + (o.ballastMs * px) / m.pixels;
    return g;
  };
  const host: FakeHost = {
    runs: [],
    cpuCalls: 0,
    settings: () => settings,
    displayPx: () => displayPx,
    resident: () => o.resident ?? true,
    visible: () => visible,
    whenVisible: () => (visible ? Promise.resolve() : new Promise<void>((r) => (wake = r))),
    show() {
      visible = true;
      wake?.();
    },
    trueMs: (shotId, profile) => Object.values(groupsAt(shotId, profile)).reduce((a, b) => a + b, 0),
    async runShot(shot, profile, opts): Promise<ShotRun> {
      const call = host.runs.length;
      const g = groupsAt(shot.id, profile);
      const ms = Object.values(g).reduce((a, b) => a + b, 0);
      host.runs.push({ shotId: shot.id, profile, governor: opts.governor, attribution: opts.attribution, measureS: opts.measureS, ms });
      opts.onStage?.('loading');
      opts.onStage?.('settling');
      opts.onStage?.('measuring');
      if (o.throwAt === call) throw new Error('the scenario did not load');
      const m = shots.find((s) => s.shotId === shot.id)!;
      const pixels = profilePixels(profile, displayPx, m.interior);
      if (o.lostAt === call) return { frames: [], cpuP95Ms: Number.NaN, pixels, lost: true, hidden: false };
      const n = o.frames ? o.frames(call, shot.id) : 60;
      const frames: FrameSample[] = Array.from({ length: n }, () => (o.perPass === false ? { total: ms, passes: {} } : { total: ms, passes: Object.fromEntries(Object.entries(g).map(([group, v]) => [PASS_OF[group]!, v])) }));
      return { frames, cpuP95Ms: 4, pixels, lost: false, hidden: o.hiddenAt?.(call) ?? false, ...(opts.cpuWindows && o.cpuWindows ? { cpuWindowsP95Ms: o.cpuWindows.slice(0, opts.cpuWindows) } : {}) };
    },
    async cpuProbe() {
      const list = o.cpuProbes ?? [60, 44, 43.7, 45];
      return list[host.cpuCalls++ % list.length]!;
    },
  };
  return host;
}
