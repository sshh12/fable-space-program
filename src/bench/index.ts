/**
 * Calibration and graphics settings (ARCHITECTURE 24; docs/handoff/capability-settings.md is the manual):
 * the quality table, the cost model and the solver, the one-second probe and the calibration over a host
 * page, the CPU score, the settings on this device and the graphics model the settings screen renders.
 */
export { CalibrationAborted, CalibrationNotReady, cpuFrameProfile, measureCpu, measuredResult, progressLine, runCalibration, runProbe, type CalibrationHost, type CalibrationOptions, type CalibrationProgress, type CalibrationResult, type ProbeResult, type ShotRun, type ShotStage } from './calibration';
export { declaredModel, FIXED_GROUP, frameExponent, measureShot, passAssigner, predictGroups, predictShot, profilePixels, refitModel, validMeasurement, type CostModel, type FrameSample, type ShotMeasurement } from './costModel';
export { bestProbe, cpuScoreOf, type CpuReference } from './cpuScore';
export { GraphicsSettings, type GraphicsChange, type GraphicsModel, type GraphicsRow } from './settings';
export { capsFor, capStep, presetOf, scoreOf, solve, stepDown, worstPrediction, type SolveInput, type SolveResult } from './solver';
export {
  applyOverrides,
  FLOOR_SESSIONS,
  FLOOR_SHARE,
  FloorMeter,
  GRAPHICS_STORE_KEY,
  GRAPHICS_STORE_MAX,
  overridesOf,
  readGraphics,
  staleReasons,
  validRecord,
  wantsFloorPrompt,
  withFloorShare,
  writeGraphics,
  type GraphicsOverrides,
  type KeyValueStore,
  type StaleReason,
  type StoredContext,
  type StoredGraphics,
} from './store';
export { governorRule, parseQualityTable, PRESET_NAMES, presetProfile, profileOf, seedPreset, type AdapterClass, type PresetName, type QualityTable, type ShotDef } from './table';
export { loadNeeds, missingFor, prefetchNeeds, residentFor, type BenchNeeds, type ShotNeeds } from './resident';
export { startGraphics, storeCalibration, storeManual, storeProbe, type GraphicsBoot, type GraphicsBootInput } from './boot';
