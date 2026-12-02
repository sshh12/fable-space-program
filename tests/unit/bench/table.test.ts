/**
 * data/defs/render/quality.json and the calibration's scenarios: the table parses, every shot names a
 * scenario that loads, the presets are what ARCHITECTURE 24 states with native on top, the table carries no
 * list of paths (review finding 17), the recorded needs are apart in src/bench/needs.json with the page's
 * boot set split from what the shots draw (finding 9), and a malformed table is refused with the field it
 * stumbled on.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { NATIVE_PIXEL_CAP } from '@/render/core/quality';
import { loadNeeds, residentFor } from '@/bench/resident';
import { parseQualityTable, presetProfile, seedPreset, type QualityTable } from '@/bench/table';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');
const raw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'defs', 'render', 'quality.json'), 'utf8')) as Record<string, unknown>;
let defs: DefLibrary;
let table: QualityTable;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource(path.join(repoRoot, 'data', 'defs')));
  table = parseQualityTable(raw);
}, 60_000);

describe('the quality table', () => {
  it('has the presets of ARCHITECTURE 24 (0.9, 1.6, 2.4 MP) with the display own pixels on top, and a seed per adapter class', () => {
    expect([table.presets.low.pixelCap, table.presets.medium.pixelCap, table.presets.high.pixelCap, table.presets.ultra.pixelCap]).toEqual([0.9, 1.6, 2.4, NATIVE_PIXEL_CAP]);
    expect(seedPreset(table, 'integrated', false)).toBe('low');
    expect(seedPreset(table, 'unknown', false)).toBe('medium');
    expect(seedPreset(table, 'discrete', true)).toBe(table.safePreset);
    expect(presetProfile(table, 'medium', ['clouds', 'shadows'])).toEqual({ pixelCap: 1.6, renderScaleMin: table.resolution.floorOfCap, pixelFloor: table.resolution.floorPixels, interiorPixelMin: table.resolution.interiorPixels, targetFps: 60, levels: { clouds: 'medium', shadows: 'medium' }, governor: { pressure: table.governor.pressure, share: table.solver.budgetShare, pixelExponent: table.governor.pixelExponent, qualityExponent: table.governor.qualityExponent } });
    expect(() => parseQualityTable({ ...raw, presets: { ...(raw['presets'] as object), ultra: { pixelCap: 3.7 } } })).toThrow(/presets.ultra.pixelCap must be "native"/);
  });
  it('ships no list of paths: the table is a few kB, and the probe and the guards are data', () => {
    expect(JSON.stringify(raw).length).toBeLessThan(8 * 1024);
    expect(raw['needs']).toBeUndefined();
    expect(table.probe).toMatchObject({ shot: table.confirm.shot, measureS: 1 });
    expect(table.calibration.minFps).toBeGreaterThan(0);
    expect(table.calibration.cpuProbes).toBeGreaterThanOrEqual(3);
  });
  it('the recorded needs: the page boot set apart from what each shot draws, one entry per shot', async () => {
    const needs = await loadNeeds();
    expect(needs.shots.map((n) => n.shotId)).toEqual(table.shots.map((s) => s.id));
    const all = needs.shots.flatMap((n) => n.paths);
    expect(new Set(all).size).toBe(all.length);
    // The sky, the global maps and the coarse levels of the bodies are the page's own start-up, not a shot's.
    const BOOT = /^\/(sky\/|tiles\/[^/]+\/globals\/|tiles\/[^/]+\/[^/]+\/\d+\/[0-3]\/)/;
    expect(all.filter((p) => BOOT.test(p))).toEqual([]);
    expect(needs.boot.paths.some((p) => p.startsWith('/sky/'))).toBe(true);
    for (const p of needs.boot.paths) expect(all.includes(p), p).toBe(false);
    const mb = needs.shots.reduce((a, n) => a + n.bytes, 0) / 1e6;
    console.log(`[needs] recorded ${needs.recorded}: boot ${needs.boot.paths.length} files ${(needs.boot.bytes / 1e6).toFixed(1)} MB; shots ${needs.shots.map((n) => `${n.shotId} ${n.paths.length} files ${(n.bytes / 1e6).toFixed(1)} MB`).join(', ')}; the calibration needs ${mb.toFixed(1)} MB resident`);
    expect(residentFor(needs.shots, () => true)).toBe(true);
    expect(residentFor(needs.shots, (p) => p !== all[0])).toBe(false);
    expect(residentFor([], () => true)).toBe(false);
  });
  it('names, for every shot, a calibration scenario that loads, on the vehicle with visuals', () => {
    for (const shot of table.shots) {
      const s = defs.scenarios[shot.scenario];
      expect(s, shot.scenario).toBeDefined();
      expect(s!.milestones).toEqual([]);
      expect(defs.vehicles[s!.vehicle]).toBeDefined();
    }
    expect(table.shots.map((s) => s.id)).toEqual(['pad-dawn', 'liftoff', 'leo-terminator', 'cockpit']);
  });
  it('the recorded needs of the shots are under the 150 MB line, in the unit the line is stated in: megabytes of 10^6 bytes TRANSFERRED (review 2, finding 10)', async () => {
    // The recording holds response body sizes (what a player downloads). On disk the same files are larger
    // by the compression of the transfer (the reviewer: 150.9 MB on disk, 145.6 MB over the wire in one run).
    const needs = await loadNeeds();
    expect(needs.recorded).toMatch(/response body sizes/);
    const mb = needs.shots.reduce((a, n) => a + n.bytes, 0) / 1e6;
    expect(mb).toBeLessThan(150);
    // The margin is thin and is not this package's to widen: two thirds of it are the vehicle's PNG textures.
    expect(mb).toBeGreaterThan(100);
    const vehicle = needs.shots.flatMap((n) => n.paths).filter((p) => p.startsWith('/assets/') && p.endsWith('.png')).length;
    expect(vehicle).toBeGreaterThan(50);
  });
  it('the new numbers of review 2 are data: the hold tolerance beside the share and the pressure line, the canvas rule, the probe factor, the wait bound', () => {
    expect(table.solver.holdTolerance).toBe(0.02);
    expect(table.solver.budgetShare + table.solver.holdTolerance).toBeLessThan(table.governor.pressure);
    expect(table.canvas).toEqual({ regrow: 1.08, extrapolate: 4, settleS: 0.5, settleMaxS: 5, restarts: 2 });
    expect(table.probe.disagree).toBe(1.5);
    // The wait for a shot's scene is a safety bound, well above what the reference machine needs for its first, cold one (5 to 9 s).
    expect(table.calibration.idleWaitS).toBeGreaterThanOrEqual(20);
    expect(table.benchVersion).toBe(3);
    const broken = (patch: Record<string, unknown>): unknown => ({ ...raw, ...patch });
    expect(() => parseQualityTable(broken({ solver: { ...(raw['solver'] as object), holdTolerance: 0.08 } }))).toThrow(/solver.holdTolerance must leave budgetShare \+ holdTolerance under governor.pressure/);
    expect(() => parseQualityTable(broken({ canvas: { ...(raw['canvas'] as object), regrow: 1.2 } }))).toThrow(/canvas.regrow must be at most governor.pressure \/ solver.budgetShare/);
    expect(() => parseQualityTable(broken({ canvas: undefined }))).toThrow(/canvas must be an object/);
  });
  it('refuses a malformed table with the field', () => {
    const broken = (patch: Record<string, unknown>): unknown => ({ ...raw, ...patch });
    expect(() => parseQualityTable(broken({ classHint: { discrete: 'epic', unknown: 'low', integrated: 'low' } }))).toThrow(/classHint.discrete/);
    expect(() => parseQualityTable(broken({ confirm: { shot: 'nowhere', measureS: 3 } }))).toThrow(/confirm.shot/);
    expect(() => parseQualityTable(broken({ probe: { ...(raw['probe'] as object), shot: 'nowhere' } }))).toThrow(/probe.shot/);
    expect(() => parseQualityTable(broken({ resolution: { floorOfCap: 2, floorPixels: 0.9, interiorPixels: 2 } }))).toThrow(/resolution.floorOfCap/);
    expect(() => parseQualityTable(broken({ solver: { ...(raw['solver'] as object), pixelCaps: [2, 1] } }))).toThrow(/must ascend/);
    expect(() => parseQualityTable(broken({ attribution: { rules: { x: '(' }, ignore: 'a', fixedExponent: 1 } }))).toThrow(/attribution.rules.x/);
  });
});
