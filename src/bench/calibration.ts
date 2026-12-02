/**
 * The calibration (ARCHITECTURE 24; frontend-ux 5.2, 9.3), over a host page (the app, or labs/bench) that
 * knows the session, the pilot, the cameras and the renderer; this module knows none of them.
 *
 *  1. THE PROBE (`runProbe`, lead decision 6; not skippable): one second of the probe shot at the seed preset
 *     of the adapter class. It says where the machine stands: the preset a player who skips the rest is left
 *     on (the highest one the probe predicts inside the solver's limit, so no class hint leaves anyone on Low
 *     for good), the preset the shots are flown at (the highest one predicted under `probe.headroom` x the
 *     budget, so a slow GPU never flies four shots at a few frames a second), and "below the minimum" at once
 *     when even the minimum preset is.
 *  2. THE SHOTS at that start preset, governor off, per-pass GPU timings; the solver (solver.ts).
 *  3. THE CONFIRMATION measures the PROFILE, not the governor (lead decision 5): the confirmation shot at the
 *     chosen profile with the governor OFF and per-pass timings. The cost model's pixel exponents are then
 *     refit from this machine's two measurements of that shot and the solver runs once more:
 *       - the confirmation over the budget (the model was optimistic): the re-solved, lower profile is
 *         confirmed, then at most `confirmStepsMax` single steps down, each confirmed;
 *       - the confirmation inside the budget and the re-solved profile higher (the model was pessimistic):
 *         ONE step up to it, confirmed; if it does not hold, the first profile stands (it was measured to hold).
 *     At most 2 + confirmStepsMax confirmation runs: the loop cannot run on. When the solved profile IS the
 *     profile the shots were flown at, the lift-off shot is that measurement already (governor off, per-pass)
 *     and no second flight is made (`confirm.reused`).
 *  4. Below the minimum (a warning, never a block), and the CPU score (`measureCpu`): the main thread's frame
 *     time in one second of the lift-off at a FIXED profile (the minimum preset's pixel cap and live levels,
 *     the same work on every machine whatever profile was chosen) and the best of several warm simulation probes.
 *
 * A CALIBRATION NEVER RETURNS WHAT IT DID NOT MEASURE (lead decision 2):
 *  - it refuses to start while `host.resident()` is false (`CalibrationNotReady`);
 *  - while the document is not visible it WAITS and says so (progress phase 'waiting'); a shot the tab was
 *    hidden under is flown again, `hiddenRetries` times, then the calibration is ABORTED;
 *  - a shot with too few frames (fewer than `minFps` per second of its measure time) is flown again once and
 *    then ABORTS the calibration;
 *  - `CalibrationAborted` carries no profile: nothing is stored, nothing is sent, the calibration stays due;
 *  - a lost device or a host error ends at the safe preset with a note (`outcome: 'failed'`, no CPU score),
 *    never in a loop and never as a rejection the page has to guess about.
 */
import { governorBudgetMs, type RegisteredSetting, type ResolutionProfile } from '@/render/core/quality';
import { declaredModel, frameExponent, measureShot, predictShot, profilePixels, refitModel, validMeasurement, type CostModel, type FrameSample, type ShotMeasurement } from './costModel';
import { bestProbe, cpuScoreOf, type CpuReference } from './cpuScore';
import { presetOf, scoreOf, solve, stepDown, type SolveInput } from './solver';
import { governorRule, PRESET_NAMES, presetProfile, type PresetName, type QualityTable, type ShotDef } from './table';

/** One shot as the host flew it. */
export interface ShotRun {
  /** Every measured frame (after the settle time), ballast excluded by the attribution's ignore rule. */
  frames: FrameSample[];
  /** p95 of the main thread's frame time over the same frames, ms: the 'frame' zone of the renderer's perf (`PerfSnapshot.cpu.p95` after a reset at the start of the measure time), on every path. */
  cpuP95Ms: number;
  /** Internal pixels rendered. */
  pixels: number;
  /** The GPU device was lost during the shot. */
  lost: boolean;
  /** The document was not visible at some moment of the shot: its frames are not a measurement. */
  hidden: boolean;
  /**
   * When the shot was asked for `cpuWindows`: the p95 of the main thread's frame time in each of that many
   * consecutive, equal parts of the measure time, ms (the same zone as `cpuP95Ms`). The CPU score takes the
   * least of them: another program's burst spoils one part, not the number.
   */
  cpuWindowsP95Ms?: number[];
}

/** What a shot is doing, for the progress line: streaming and building what it draws, then settling, then measuring. */
export type ShotStage = 'loading' | 'settling' | 'measuring';

export interface CalibrationHost {
  /** The quality settings the renderer's features declare (`coreOf(ctx).quality.settings()`). */
  settings(): readonly RegisteredSetting[];
  /** The display (canvas) size in device pixels. */
  displayPx(): [number, number];
  /** Every shot's tiles and assets are resident (the calibration does not start otherwise). */
  resident(): boolean;
  /** The document is visible now (`document.visibilityState === 'visible'`). */
  visible(): boolean;
  /** Resolves when the document is visible (at once when it is). */
  whenVisible(): Promise<void>;
  /**
   * Fly a shot at a profile: apply it (`Renderer.setQuality`), start the shot's scenario, wait (at most
   * `idleWaitS`) until the renderer is idle AND its exposure has settled (`CoreRenderer.exposureInfo()`: the
   * exposure within a tenth of a stop of its target; the meter stops down at 0.5 EV a second at most, so a
   * scene that was just placed is still adapting), ignite where the shot ignites, settle for `settleS`,
   * then record `measureS` seconds of frames.
   * `governor` false pins the quality scale at 1 and the resolution at the profile's cap; `attribution` asks
   * for per-pass GPU timings. `cpuWindows` (the CPU score's shot) asks for `ShotRun.cpuWindowsP95Ms`.
   * `onStage` is told when the shot starts loading, settling and measuring (the progress line says which).
   */
  runShot(shot: ShotDef, profile: ResolutionProfile, opts: { governor: boolean; attribution: boolean; settleS: number; measureS: number; idleWaitS: number; cpuWindows?: number; onStage?: (stage: ShotStage) => void }): Promise<ShotRun>;
  /** Wall time of the fixed headless simulation workload of the CPU score (cpuScore.ts), ms. */
  cpuProbe(): Promise<number>;
}

export interface CalibrationProgress {
  phase: 'waiting' | 'probe' | 'shot' | 'confirm' | 'cpu' | 'done';
  /** 1-based step of the run's steps (the probe is the first, the confirmation and the processor the last). */
  index: number;
  of: number;
  label: string;
  elapsedS: number;
}

/** The progress line of the pre-flight check (frontend-ux 5.2): "shot 2 of 6 · lift-off · 14 s". */
export const progressLine = (p: CalibrationProgress): string =>
  p.phase === 'done'
    ? 'calibration complete'
    : p.phase === 'waiting'
      ? `paused · ${p.label} · ${Math.round(p.elapsedS)} s`
      : `${p.phase === 'confirm' ? 'confirmation' : p.phase === 'cpu' ? 'processor' : p.phase === 'probe' ? 'first look' : `shot ${p.index} of ${p.of}`} · ${p.label} · ${Math.round(p.elapsedS)} s`;

/** What the one-second probe found. */
export interface ProbeResult {
  /** The preset it was flown at. */
  seed: PresetName;
  measurement: ShotMeasurement;
  /** The preset a player who skips the calibration is left on, as a profile, and its predicted p95 in the probe shot, ms. */
  preset: PresetName;
  profile: ResolutionProfile;
  predictedMs: number;
  /** The preset the calibration's shots are flown at. */
  start: PresetName;
  /** Set when the minimum preset cannot hold the minimum frame time (the calibration then ends here). */
  belowMinimum: { preset: PresetName; frameMs: number; limitMs: number } | null;
  wallMs: number;
}

export interface CalibrationResult {
  /** 'calibrated': shots, solver and confirmation ran; 'belowMinimum': the probe ended it; 'failed': a lost device or a host error (the safe preset). */
  outcome: 'calibrated' | 'belowMinimum' | 'failed';
  profile: ResolutionProfile;
  preset: PresetName | 'custom';
  /** The solver's prediction for the profile: per shot and the worst, p95 GPU ms; the limit it was held under. */
  predicted: Record<string, number>;
  predictedWorstMs: number;
  limitMs: number;
  probe: { seed: PresetName; preset: PresetName; start: PresetName; gpuP95: number; frames: number } | null;
  shots: ShotMeasurement[];
  /** The last confirmation: its p95 (governor off), the budget, how many confirmation flights, whether the lift-off shot itself was the confirmation (the solved profile is the one the shots flew at), how many steps down, and what the re-solve did. */
  confirm: { measuredP95: number; budgetMs: number; runs: number; reused: boolean; steps: number; held: boolean; resolved: 'none' | 'up' | 'upRejected' | 'down' };
  /** The cost model the result was solved with (the exponents refit on this machine are named in `refit`). */
  model: CostModel;
  /** Set when the minimum preset cannot hold the minimum frame time in the confirmation shot (a warning, never a block). */
  belowMinimum: { preset: PresetName; frameMs: number; limitMs: number } | null;
  /** Null unless both of its numbers were measured. */
  cpuScore: number | null;
  cpu: { frameP95Ms: number; simMs: number; probesMs: number[] } | null;
  /** Plain notes for the player and the log (a lost device, no timestamp queries, ...). */
  notes: string[];
  wallMs: number;
}

export class CalibrationNotReady extends Error {
  constructor() {
    super('calibration: the shots data is not resident yet');
    this.name = 'CalibrationNotReady';
  }
}

/** The calibration measured nothing it could stand on: nothing is stored or sent, and it stays due. */
export class CalibrationAborted extends Error {
  constructor(
    readonly reason: 'hidden' | 'tooFewFrames',
    detail: string,
  ) {
    super(`calibration aborted: ${detail}`);
    this.name = 'CalibrationAborted';
  }
}

/** A lost device or a host error inside a shot (caught by `runCalibration`: the safe preset). */
class ShotFailed extends Error {}

export interface CalibrationOptions {
  onProgress?: (p: CalibrationProgress) => void;
  /** Wall clock, ms. */
  now: () => number;
  targetFps?: number;
  cpuReference: CpuReference;
  /** The preset the probe is flown at (`seedPreset(table, adapterClass, false)`). */
  seed: PresetName;
  /** A probe already flown for this calibration (the app flies it first and offers the rest). */
  probe?: ProbeResult;
}

/** What every run shares: the host's numbers, the flight of one shot with its guards. */
function session(host: CalibrationHost, table: QualityTable, opts: CalibrationOptions, steps: number) {
  const t0 = opts.now();
  const settings = host.settings();
  const ids = settings.map((s) => s.setting.id);
  const displayPx = host.displayPx();
  const targetFps = opts.targetFps ?? table.targetFps;
  const budgetMs = governorBudgetMs(targetFps);
  const limitMs = table.solver.budgetShare * budgetMs;
  const elapsed = (): number => (opts.now() - t0) / 1000;
  const report = (phase: CalibrationProgress['phase'], index: number, label: string): void => opts.onProgress?.({ phase, index, of: steps, label, elapsedS: elapsed() });
  const minFrames = (measureS: number): number => Math.max(3, Math.ceil(table.calibration.minFps * measureS));
  const preset = (name: PresetName): ResolutionProfile => ({ ...presetProfile(table, name, ids), targetFps });
  /**
   * Fly one shot and reduce it. Waits while the document is hidden; flies again a shot the tab was hidden
   * under (`hiddenRetries` times) or that has too few frames (once); then aborts. `fewOk` returns the
   * measurement with too few frames instead (the probe reads "below the minimum" from it).
   */
  const fly = async (phase: CalibrationProgress['phase'], index: number, shot: ShotDef, profile: ResolutionProfile, o: { attribution: boolean; settleS: number; measureS: number; fewOk?: boolean; cpuWindows?: number }): Promise<ShotMeasurement> => {
    let hiddenLeft = table.calibration.hiddenRetries;
    let fewLeft = 1;
    for (;;) {
      if (!host.visible()) {
        report('waiting', index, 'bring this tab to the front to go on');
        await host.whenVisible();
      }
      report(phase, index, shot.label);
      let run: ShotRun;
      try {
        // The player is told what the seconds are: a shot that is still streaming and building its scene says so.
        const onStage = (stage: ShotStage): void => report(phase, index, stage === 'loading' ? `${shot.label} · loading the scene` : shot.label);
        run = await host.runShot(shot, profile, { governor: false, attribution: o.attribution, settleS: o.settleS, measureS: o.measureS, idleWaitS: table.calibration.idleWaitS, onStage, ...(o.cpuWindows ? { cpuWindows: o.cpuWindows } : {}) });
      } catch (e) {
        throw new ShotFailed(`the ${shot.label} shot failed (${e instanceof Error ? e.message : String(e)})`);
      }
      if (run.lost) throw new ShotFailed(`the graphics device was lost in the ${shot.label} shot`);
      if (run.hidden) {
        if (hiddenLeft-- > 0) continue;
        throw new CalibrationAborted('hidden', `the tab was not visible during the ${shot.label} shot`);
      }
      // The CPU score's shot: the best of the windows' p95 (a host that gives no windows: the whole measure time's).
      const windows = o.cpuWindows ? (run.cpuWindowsP95Ms ?? []).filter((x) => Number.isFinite(x) && x > 0) : [];
      const m = measureShot({ id: shot.id, interior: shot.camera === 'cockpit' }, run.frames, windows.length > 0 ? Math.min(...windows) : run.cpuP95Ms, run.pixels, profile.levels, settings, table.attribution);
      if (validMeasurement(m, minFrames(o.measureS))) return m;
      if (o.fewOk && m.frames >= 1 && Number.isFinite(m.gpuP95)) return m;
      if (fewLeft-- > 0) continue;
      throw new CalibrationAborted('tooFewFrames', `the ${shot.label} shot drew ${m.frames} frames in ${o.measureS} s (at least ${minFrames(o.measureS)} make a measurement)`);
    }
  };
  return { t0, settings, ids, displayPx, targetFps, budgetMs, limitMs, elapsed, report, minFrames, preset, fly };
}

const shotOf = (table: QualityTable, id: string): ShotDef => table.shots.find((s) => s.id === id)!;

/** The one-second probe. Throws `CalibrationNotReady` / `CalibrationAborted`; a lost device or a host error is the caller's (`runCalibration` turns it into 'failed'). */
export async function runProbe(host: CalibrationHost, table: QualityTable, opts: CalibrationOptions): Promise<ProbeResult> {
  if (!host.resident()) throw new CalibrationNotReady();
  const s = session(host, table, opts, 1);
  return probeIn(s, host, table, opts);
}

async function probeIn(s: ReturnType<typeof session>, _host: CalibrationHost, table: QualityTable, opts: CalibrationOptions): Promise<ProbeResult> {
  const shot = shotOf(table, table.probe.shot);
  const model = declaredModel(s.settings, table.attribution);
  const m = await s.fly('probe', 1, shot, s.preset(opts.seed), { attribution: true, settleS: table.probe.settleS, measureS: table.probe.measureS, fewOk: true });
  const min = table.solver.minimum;
  if (m.frames < s.minFrames(table.probe.measureS)) {
    // Visible, and still fewer frames than a measurement needs: each took longer than 1 / minFps. That is
    // below the minimum whatever the settings; the frame time is the measure time over the frames drawn.
    const frameMs = Math.max(m.gpuP95, (1000 * table.probe.measureS) / m.frames);
    return { seed: opts.seed, measurement: m, preset: min.preset, profile: s.preset(min.preset), predictedMs: frameMs, start: min.preset, belowMinimum: { preset: min.preset, frameMs, limitMs: min.frameMs }, wallMs: opts.now() - s.t0 };
  }
  const predict = (name: PresetName): number => predictShot(m, s.settings, s.preset(name), s.displayPx, model);
  const highestUnder = (ms: number): PresetName => [...PRESET_NAMES].reverse().find((n) => predict(n) <= ms) ?? PRESET_NAMES[0]!;
  const preset = highestUnder(s.limitMs);
  const atMinimum = predict(min.preset);
  return {
    seed: opts.seed,
    measurement: m,
    preset,
    profile: s.preset(preset),
    predictedMs: predict(preset),
    start: highestUnder(table.probe.headroom * s.budgetMs),
    belowMinimum: atMinimum > min.frameMs ? { preset: min.preset, frameMs: atMinimum, limitMs: min.frameMs } : null,
    wallMs: opts.now() - s.t0,
  };
}

/**
 * The profile the CPU score's frame time is measured at: the minimum preset's pixel cap and its level of
 * every LIVE setting (the same main-thread work on every machine), every 'rebuild' setting left as it is in
 * `applied` (no fade for a one-second measurement; a rebuild setting sizes GPU resources, not CPU work).
 */
export function cpuFrameProfile(table: QualityTable, settings: readonly RegisteredSetting[], applied: ResolutionProfile, targetFps = table.targetFps): ResolutionProfile {
  const min = table.solver.minimum.preset;
  const base = presetProfile(table, min, []);
  const levels = Object.fromEntries(settings.map(({ setting }) => [setting.id, setting.apply === 'rebuild' ? (applied.levels[setting.id] ?? 'ultra') : min]));
  return { ...base, targetFps, levels };
}

async function cpuIn(s: ReturnType<typeof session>, host: CalibrationHost, table: QualityTable, opts: CalibrationOptions, applied: ResolutionProfile, step: number): Promise<{ score: number | null; cpu: CalibrationResult['cpu'] }> {
  // The frame time: the confirmation shot as the game draws it (no attribution), at the fixed profile, as the
  // BEST of several warm windows' p95 (decision 9: what another program does to one window is not this machine).
  const frame = await s.fly('cpu', step, shotOf(table, table.confirm.shot), cpuFrameProfile(table, s.settings, applied, s.targetFps), { attribution: false, settleS: table.probe.settleS, measureS: table.calibration.cpuMeasureS, fewOk: true, cpuWindows: table.calibration.cpuWindows });
  const probesMs: number[] = [];
  for (let i = 0; i < table.calibration.cpuProbes; i++) probesMs.push(await host.cpuProbe());
  const simMs = bestProbe(probesMs);
  const frameP95Ms = frame.cpuP95;
  if (!(Number.isFinite(simMs) && simMs > 0 && Number.isFinite(frameP95Ms) && frameP95Ms > 0)) return { score: null, cpu: null };
  return { score: cpuScoreOf({ frameP95Ms, simMs }, opts.cpuReference), cpu: { frameP95Ms, simMs, probesMs } };
}

/**
 * The CPU score alone, as a calibration ends with it (the frame time at the fixed profile, the simulation
 * probes): for a page that measures it apart (tests/browser/bench/cpu.perf.spec.ts). `applied` is the
 * profile in force; the host is left on the fixed profile (apply yours again).
 */
export async function measureCpu(host: CalibrationHost, table: QualityTable, opts: CalibrationOptions, applied: ResolutionProfile): Promise<{ score: number | null; cpu: CalibrationResult['cpu'] }> {
  if (!host.resident()) throw new CalibrationNotReady();
  return cpuIn(session(host, table, opts, 1), host, table, opts, applied, 1);
}

export async function runCalibration(host: CalibrationHost, table: QualityTable, opts: CalibrationOptions): Promise<CalibrationResult> {
  if (!host.resident()) throw new CalibrationNotReady();
  // The steps of the progress line: the probe, the shots, the confirmation, the processor.
  const steps = table.shots.length + 3;
  const s = session(host, table, opts, steps);
  const { settings, displayPx, budgetMs, limitMs, targetFps } = s;
  const notes: string[] = [];
  const shots: ShotMeasurement[] = [];
  let model = declaredModel(settings, table.attribution);
  let probe: ProbeResult | null = opts.probe ?? null;
  const probeSummary = (): CalibrationResult['probe'] => (probe ? { seed: probe.seed, preset: probe.preset, start: probe.start, gpuP95: probe.measurement.gpuP95, frames: probe.measurement.frames } : null);
  const noConfirm = { measuredP95: Number.NaN, budgetMs, runs: 0, reused: false, steps: 0, held: false, resolved: 'none' as const };
  const failed = (why: string): CalibrationResult => {
    notes.push(`${why[0]!.toUpperCase()}${why.slice(1)}: the ${table.safePreset} preset is used.`);
    return { outcome: 'failed', profile: s.preset(table.safePreset), preset: table.safePreset, predicted: {}, predictedWorstMs: Number.NaN, limitMs, probe: probeSummary(), shots, confirm: noConfirm, model, belowMinimum: null, cpuScore: null, cpu: null, notes, wallMs: opts.now() - s.t0 };
  };
  const cpu = (applied: ResolutionProfile): Promise<{ score: number | null; cpu: CalibrationResult['cpu'] }> => cpuIn(s, host, table, opts, applied, steps);

  try {
    probe ??= await probeIn(s, host, table, opts);
    const min = table.solver.minimum;
    if (probe.belowMinimum) {
      notes.push(`At the ${min.preset} preset the lift-off takes about ${probe.belowMinimum.frameMs.toFixed(0)} ms of GPU time per frame; the minimum is ${min.frameMs} ms.`);
      const c = await cpu(probe.profile);
      s.report('done', steps, 'done');
      return { outcome: 'belowMinimum', profile: probe.profile, preset: probe.preset, predicted: { [probe.measurement.shotId]: probe.predictedMs }, predictedWorstMs: probe.predictedMs, limitMs, probe: probeSummary(), shots: [probe.measurement], confirm: noConfirm, model, belowMinimum: probe.belowMinimum, cpuScore: c.score, cpu: c.cpu, notes, wallMs: opts.now() - s.t0 };
    }

    // The shots, at the preset the probe says this machine can fly them at.
    const start = s.preset(probe.start);
    for (const [i, shot] of table.shots.entries()) shots.push(await s.fly('shot', i + 2, shot, start, { attribution: true, settleS: shot.settleS, measureS: shot.measureS }));
    const confirmDef = shotOf(table, table.confirm.shot);
    const confirmAt = (p: ResolutionProfile): Promise<ShotMeasurement> => s.fly('confirm', steps - 1, confirmDef, p, { attribution: true, settleS: confirmDef.settleS, measureS: table.confirm.measureS });
    const input = (): SolveInput => ({ table, settings, shots, displayPx, targetFps, model });
    let profile: ResolutionProfile;
    let last: ShotMeasurement;
    let runs = 0;
    let reused = false;
    let down = 0;
    /** The profile the shots flew at IS this one on this display: the lift-off shot is its measurement. */
    const flownAt = (p: ResolutionProfile): boolean => profilePixels(p, displayPx) === profilePixels(start, displayPx) && settings.every(({ setting }) => (p.levels[setting.id] ?? 'ultra') === (start.levels[setting.id] ?? 'ultra'));
    const measuredFirst = (): ShotMeasurement => shots.find((m) => m.shotId === confirmDef.id)!;
    let resolved: CalibrationResult['confirm']['resolved'] = 'none';

    if (!shots.every((m) => m.perPass)) {
      // No timestamp queries: whole presets, each measured at most once, from the probe's start preset: up
      // while they hold the solver's limit, down while they do not hold the budget.
      notes.push('This browser gives no per-pass GPU timings: the presets were measured whole.');
      const order = PRESET_NAMES;
      let i = order.indexOf(probe.start);
      profile = s.preset(order[i]!);
      // The shots flew at this preset: the lift-off shot is its measurement.
      last = measuredFirst();
      reused = true;
      if (last.gpuP95 <= limitMs) {
        while (i + 1 < order.length) {
          const higher = s.preset(order[i + 1]!);
          const m = await confirmAt(higher);
          runs++;
          if (m.gpuP95 > limitMs) break;
          i++;
          profile = higher;
          last = m;
          reused = false;
          resolved = 'up';
        }
      } else {
        while (last.gpuP95 > budgetMs && i > 0) {
          i--;
          down++;
          profile = s.preset(order[i]!);
          last = await confirmAt(profile);
          reused = false;
          runs++;
        }
      }
    } else {
      const first = solve(input());
      if (first.overBudget) notes.push('The first solution was over the frame budget at the lowest settings (as predicted from the shots).');
      const exemptNote = (ids: readonly string[], predicted: Record<string, number>): void => {
        for (const id of ids) notes.push(`The ${shotOf(table, id).label} view is over the budget at its minimum resolution (${predicted[id]!.toFixed(1)} ms predicted): it did not hold the other views down.`);
      };
      profile = first.profile;
      const firstShot = measuredFirst();
      if (flownAt(profile)) {
        last = firstShot;
        reused = true;
      } else {
        last = await confirmAt(profile);
        runs++;
      }
      // This machine's own exponents, from the confirmation shot at two resolutions (nothing to refit when
      // it was flown once); the confirmation is from now on the measurement of that shot (the nearest to the answer).
      model = refitModel(model, firstShot, last, settings);
      const replace = (m: ShotMeasurement): void => void shots.splice(shots.findIndex((x) => x.shotId === confirmDef.id), 1, m);
      replace(last);
      const again = solve(input());
      exemptNote(again.overBudget ? [] : again.exempt, again.predicted);
      if (last.gpuP95 > budgetMs) {
        // The model was optimistic: the re-solved profile if it is lower, else one step down; then single steps.
        let next: ResolutionProfile | null = scoreOf(input(), again.profile) < scoreOf(input(), profile) ? again.profile : stepDown(input(), profile, last);
        while (next && last.gpuP95 > budgetMs && down <= table.solver.confirmStepsMax) {
          profile = next;
          down++;
          resolved = 'down';
          last = await confirmAt(profile);
          reused = false;
          runs++;
          replace(last);
          next = stepDown(input(), profile, last);
        }
      } else if (!again.overBudget && scoreOf(input(), again.profile) > scoreOf(input(), profile)) {
        // The model was pessimistic: once upward, confirmed; the first profile stands if the higher one does not hold.
        const m = await confirmAt(again.profile);
        runs++;
        if (m.gpuP95 <= budgetMs) {
          profile = again.profile;
          last = m;
          reused = false;
          replace(m);
          resolved = 'up';
        } else {
          resolved = 'upRejected';
        }
      }
    }

    const final = input();
    const predicted: Record<string, number> = {};
    let predictedWorstMs = 0;
    for (const m of shots) {
      const ms = predictShot(m, settings, profile, displayPx, model);
      predicted[m.shotId] = ms;
      predictedWorstMs = Math.max(predictedWorstMs, ms);
    }
    // Below the minimum: the minimum preset over the minimum frame time in the confirmation shot.
    const isMin = presetOf(final, profile) === min.preset;
    const atMinimum = isMin || !last.perPass ? last.gpuP95 : predictShot(last, settings, s.preset(min.preset), displayPx, model);
    const belowMinimum = (isMin || last.perPass) && atMinimum > min.frameMs ? { preset: min.preset, frameMs: atMinimum, limitMs: min.frameMs } : null;
    if (belowMinimum) notes.push(`At the ${min.preset} preset the lift-off takes ${atMinimum.toFixed(1)} ms of GPU time per frame; the minimum is ${min.frameMs} ms.`);
    if (model.refit.length > 0) notes.push(`Cost model refit on this GPU for: ${model.refit.join(', ')}.`);
    const c = await cpu(profile);
    s.report('done', steps, 'done');
    const pixels = profilePixels(profile, displayPx);
    if (pixels < displayPx[0] * displayPx[1]) notes.push(`Internal resolution ${(pixels / 1e6).toFixed(2)} MP.`);
    // The governor restores by the model this calibration ended with: the frame's pixel exponent of the
    // confirmation shot at the chosen profile (the exterior view that binds), on this machine.
    profile = { ...profile, governor: governorRule(table, Math.round(frameExponent(last, settings, profile, displayPx, model) * 1000) / 1000) };
    return {
      outcome: 'calibrated',
      profile,
      preset: presetOf(final, profile) ?? 'custom',
      predicted,
      predictedWorstMs,
      limitMs,
      probe: probeSummary(),
      shots,
      confirm: { measuredP95: last.gpuP95, budgetMs, runs, reused, steps: down, held: last.gpuP95 <= budgetMs, resolved },
      model,
      belowMinimum,
      cpuScore: c.score,
      cpu: c.cpu,
      notes,
      wallMs: opts.now() - s.t0,
    };
  } catch (e) {
    if (e instanceof ShotFailed) return failed(e.message);
    throw e;
  }
}

/**
 * A result that may be stored as a calibration and whose CPU score may be sent: it says 'calibrated', every
 * shot and the confirmation are measurements (frames, finite positive times), and its profile is one the
 * renderer takes. The store asks this before it writes (boot.ts), whatever the host handed it.
 */
export function measuredResult(result: CalibrationResult, table: QualityTable): boolean {
  if (result.outcome !== 'calibrated') return false;
  if (result.shots.length !== table.shots.length) return false;
  for (const [i, m] of result.shots.entries()) {
    const def = table.shots[i]!;
    if (m.shotId !== def.id) return false;
    const measureS = def.id === table.confirm.shot ? Math.min(def.measureS, table.confirm.measureS) : def.measureS;
    if (!validMeasurement(m, Math.max(3, Math.ceil(table.calibration.minFps * measureS)))) return false;
  }
  return Number.isFinite(result.confirm.measuredP95) && result.confirm.measuredP95 > 0 && (result.confirm.runs >= 1 || result.confirm.reused);
}
