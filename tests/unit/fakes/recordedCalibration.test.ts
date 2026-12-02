/**
 * The recorded calibration the shell lab's Settings screen starts from (src/core/fakes/recordedCalibration.ts) is
 * a result capability-settings' OWN store takes, on the quality table as it stands: a tightening of that store
 * (a new member a measured result must state) shows here, in node, and not as a browser run in which every menu
 * test fails on the lab's start (run 12 of the fifth round did: the result did not say which canvas it was
 * solved for).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GraphicsSettings, measuredResult, parseQualityTable, readGraphics, storeCalibration, type CalibrationResult, type GraphicsBootInput, type KeyValueStore } from '@/bench';
import { RECORDED_CALIBRATION, RECORDED_CALIBRATION_WALL_MS } from '@/core/fakes/recordedCalibration';
import { settings } from '../bench/fixtures/fakeHost';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const table = parseQualityTable(JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'defs', 'render', 'quality.json'), 'utf8')));
const result = RECORDED_CALIBRATION as CalibrationResult;

const memory = (): KeyValueStore => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe('the recorded calibration of the reference machine', () => {
  it('is a measured result on the quality table as it stands: every shot of the table, in order, and the canvas it was solved for', () => {
    expect(result.outcome).toBe('calibrated');
    expect(result.shots.map((s) => s.shotId)).toEqual(table.shots.map((s) => s.id));
    // The recording was made at 2560 x 1440 (the file's own words): the result says so.
    expect(result.displayPx).toEqual([2560, 1440]);
    expect(measuredResult(result, table)).toBe(true);
  });

  it('is stored as a calibration, read back, and gives the settings model its measured costs', () => {
    const storage = memory();
    const input: GraphicsBootInput = {
      table,
      adapterKey: 'test:reference',
      adapterClass: 'discrete',
      context: { browser: 'chrome 157', displayBucket: 43 },
      safe: false,
      storage,
      settingIds: settings.map((s) => s.setting.id),
      presetOf: () => null,
    };
    const record = storeCalibration(input, result, RECORDED_CALIBRATION_WALL_MS);
    expect(record.origin).toBe('calibration');
    expect(record.measuredAt).toBe(RECORDED_CALIBRATION_WALL_MS);
    expect(record.runMs).toBe(result.wallMs);
    expect(record.model).not.toBeNull();
    expect(readGraphics(storage, input.adapterKey)?.origin).toBe('calibration');
    const model = GraphicsSettings.fromRecord(table, settings, [1920, 1080], record).model();
    expect(model.calibratedWallMs).toBe(RECORDED_CALIBRATION_WALL_MS);
    expect(model.estimate.gpuMs).not.toBeNull();
    expect(model.rows.some((r) => r.predictedMs !== null)).toBe(true);
  });
});
