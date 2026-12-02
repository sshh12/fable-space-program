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
  /** The canvas by the number of flights made so far (a resize in the middle of a run); wins over `displayPx`. */
  displayAt?: (flights: number) => [number, number];
  /** The canvas changed size and came back within these calls (the flight reports it; the size read afterwards is the same). */
  resizedAt?: (call: number) => boolean;
  /** Something else sets this profile on the renderer during these calls (a settings screen, another run). */
  outsideAt?: (call: number) => ResolutionProfile | null;
  /** The frame-to-frame spread: every frame's times are multiplied by 1 + noise x u, u uniform in -1..1 from a seeded generator. */
  noise?: number;
  noiseSeed?: number;
  /** The scene was not idle when the wait of these calls ended at its bound. */
  notIdleAt?: (call: number) => boolean;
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
  /** The machine's true mean GPU ms of a shot at a profile, on the canvas as it is now or on `canvas`. */
  trueMs(shotId: string, profile: ResolutionProfile, canvas?: readonly [number, number]): number;
}

export function fakeHost(k: number, o: FakeOptions = {}): FakeHost {
  const flights = (): number => host.runs.length;
  const displayNow = (n = flights()): [number, number] => (o.displayAt ? o.displayAt(n) : (o.displayPx ?? display));
  const truth = o.truth ?? declared;
  // A small seeded generator (mulberry32): the same host makes the same frames in every run of a test.
  let seed = (o.noiseSeed ?? 1) >>> 0;
  const uniform = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
  let applied: ResolutionProfile | null = null;
  const shots = scaled(k);
  let visible = !o.startHidden;
  let wake: (() => void) | null = null;
  const groupsAt = (shotId: string, profile: ResolutionProfile, canvas: readonly [number, number] = displayNow()): Record<string, number> => {
    const m = shots.find((s) => s.shotId === shotId)!;
    const px = profilePixels(profile, canvas, m.interior);
    const g = predictGroups(m, settings, profile.levels, px, truth);
    if (o.ballastMs) g['fixed'] = (g['fixed'] ?? 0) + (o.ballastMs * px) / m.pixels;
    return g;
  };
  const host: FakeHost = {
    runs: [],
    cpuCalls: 0,
    settings: () => settings,
    displayPx: () => displayNow(),
    canvasSettled: async () => displayNow(),
    appliedProfile: () => applied,
    resident: () => o.resident ?? true,
    visible: () => visible,
    whenVisible: () => (visible ? Promise.resolve() : new Promise<void>((r) => (wake = r))),
    show() {
      visible = true;
      wake?.();
    },
    trueMs: (shotId, profile, canvas) => Object.values(groupsAt(shotId, profile, canvas)).reduce((a, b) => a + b, 0),
    async runShot(shot, profile, opts): Promise<ShotRun> {
      const call = host.runs.length;
      const canvas = displayNow(call);
      applied = profile;
      const g = groupsAt(shot.id, profile, canvas);
      const ms = Object.values(g).reduce((a, b) => a + b, 0);
      host.runs.push({ shotId: shot.id, profile, governor: opts.governor, attribution: opts.attribution, measureS: opts.measureS, ms });
      opts.onStage?.('loading');
      opts.onStage?.('settling');
      opts.onStage?.('measuring');
      if (o.throwAt === call) throw new Error('the scenario did not load');
      const m = shots.find((s) => s.shotId === shot.id)!;
      const pixels = profilePixels(profile, canvas, m.interior);
      const outside = o.outsideAt?.(call) ?? null;
      if (outside) applied = outside;
      if (o.lostAt === call) return { frames: [], cpuP95Ms: Number.NaN, pixels, lost: true, hidden: false };
      const n = o.frames ? o.frames(call, shot.id) : 60;
      const frames: FrameSample[] = Array.from({ length: n }, () => {
        const f = o.noise ? 1 + o.noise * uniform() : 1;
        return o.perPass === false ? { total: ms * f, passes: {} } : { total: ms * f, passes: Object.fromEntries(Object.entries(g).map(([group, v]) => [PASS_OF[group]!, v * f])) };
      });
      return { frames, cpuP95Ms: 4, pixels, lost: false, hidden: o.hiddenAt?.(call) ?? false, resized: o.resizedAt?.(call) ?? false, idle: !(o.notIdleAt?.(call) ?? false), ...(opts.cpuWindows && o.cpuWindows ? { cpuWindowsP95Ms: o.cpuWindows.slice(0, opts.cpuWindows) } : {}) };
    },
    async cpuProbe() {
      const list = o.cpuProbes ?? [60, 44, 43.7, 45];
      return list[host.cpuCalls++ % list.length]!;
    },
  };
  return host;
}
