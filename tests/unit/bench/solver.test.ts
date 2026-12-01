/**
 * The solver, the resolution scale and the settings model (frontend-ux 14; review findings 7 and 8): on the
 * shots recorded on the reference GPU (an RTX 5090, 2560 x 1440: fixtures/shots-5090.json) it gives Ultra,
 * which is the display's own pixels; on the same timings x3 a valid profile under the budget; a display
 * larger than the reference gets its own pixels when the cost holds there; the dynamic-resolution floor is
 * relative to the cap with an absolute minimum; the cockpit has a resolution minimum whose cost the solver
 * counts; the step-down loop terminates.
 */
import { describe, expect, it } from 'vitest';
import { atFloor, NATIVE_PIXEL_CAP, QUALITY_LEVELS, resolutionLimits, type ResolutionProfile } from '@/render/core/quality';
import { capsFor, cpuScoreOf, bestProbe, GraphicsSettings, measureShot, predictShot, presetOf, presetProfile, profilePixels, refitModel, solve, stepDown, type FrameSample } from '@/bench';
import { declared, display, ids, recorded, scaled, settings, table } from './fixtures/fakeHost';

const UHD: [number, number] = [3840, 2160];
const FHD: [number, number] = [1920, 1080];
const px = (p: ResolutionProfile, d: readonly [number, number], interior = false): [number, number] => {
  const s = resolutionLimits(p, d[0], d[1], interior);
  return [Math.round(d[0] * s.scaleMax), Math.round(d[1] * s.scaleMax)];
};

describe('the solver on the reference GPU', () => {
  it('gives Ultra at 2560 x 1440 on the recorded timings: the display own pixels', () => {
    const r = solve({ table, settings, shots: recorded, displayPx: display });
    expect(r.preset).toBe('ultra');
    expect(r.overBudget).toBe(false);
    expect(r.worstMs).toBeLessThanOrEqual(r.limitMs);
    expect(r.profile.pixelCap).toBe(NATIVE_PIXEL_CAP);
    expect(profilePixels(r.profile, display)).toBe(2560 * 1440);
  });
  it('gives a valid profile under the budget on the same timings x3, and lower than Ultra', () => {
    const shots = scaled(3);
    const r = solve({ table, settings, shots, displayPx: display });
    expect(r.overBudget).toBe(false);
    expect(r.worstMs).toBeLessThanOrEqual(r.limitMs);
    expect(r.preset).not.toBe('ultra');
    expect(capsFor(table, display)).toContain(r.profile.pixelCap);
    for (const id of ids) expect(QUALITY_LEVELS).toContain(r.profile.levels[id]);
    for (const s of shots) if (!r.exempt.includes(s.shotId)) expect(predictShot(s, settings, r.profile, display, declared)).toBeLessThanOrEqual(r.limitMs + 1e-9);
  });
  it('on timings x20 says it is over budget and offers the lowest profile', () => {
    const r = solve({ table, settings, shots: scaled(20), displayPx: display });
    expect(r.overBudget).toBe(true);
    expect(r.profile.pixelCap).toBe(table.solver.pixelCaps[0]);
  });
  it('the step-down loop terminates: each step lowers something, and at the bottom there is nothing left', () => {
    const confirm = recorded.find((s) => s.shotId === table.confirm.shot)!;
    let p: ResolutionProfile | null = { ...presetProfile(table, 'ultra', ids) };
    let steps = 0;
    const seen = new Set<string>();
    while (p && steps < 100) {
      const key = JSON.stringify(p);
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      p = stepDown({ table, settings, shots: recorded, displayPx: display }, p, confirm);
      steps++;
    }
    expect(p).toBeNull();
    expect(steps).toBeLessThanOrEqual(ids.length * 3 + capsFor(table, display).length);
  });
});

describe('the top of the resolution scale is native (finding 7, decision 7)', () => {
  it('the caps a display chooses between end in its own pixels', () => {
    expect(capsFor(table, display)).toEqual([0.9, 1.2, 1.6, 2, 2.4, 3, NATIVE_PIXEL_CAP]);
    expect(capsFor(table, UHD)).toEqual([0.9, 1.2, 1.6, 2, 2.4, 3, 3.7, 5, 6.2, NATIVE_PIXEL_CAP]);
    expect(capsFor(table, FHD)).toEqual([0.9, 1.2, 1.6, 2, NATIVE_PIXEL_CAP]);
  });
  it('Ultra is 3840 x 2160 on a 4K display and 3440 x 1440 on an ultrawide, not 3.7 MP', () => {
    const ultra = presetProfile(table, 'ultra', ids);
    expect(px(ultra, UHD)).toEqual([3840, 2160]);
    expect(px(ultra, [3440, 1440])).toEqual([3440, 1440]);
    expect(px(ultra, [5120, 2880])).toEqual([5120, 2880]);
    expect(px(ultra, display)).toEqual([2560, 1440]);
  });
  it('the solver chooses native 4K on a GPU whose measured cost holds the budget there, and a lower cap on one that does not', () => {
    // The reference shots are at 1440p; a GPU three times as fast holds the lift-off at 8.3 MP.
    const fast = solve({ table, settings, shots: scaled(1 / 3), displayPx: UHD });
    expect(fast.preset).toBe('ultra');
    expect(profilePixels(fast.profile, UHD)).toBe(3840 * 2160);
    expect(fast.worstMs).toBeLessThanOrEqual(fast.limitMs);
    const ref = solve({ table, settings, shots: recorded, displayPx: UHD });
    expect(profilePixels(ref.profile, UHD)).toBeLessThan(3840 * 2160);
    expect(ref.worstMs).toBeLessThanOrEqual(ref.limitMs);
  });
  it('the settings screen offers native and takes it', () => {
    const g = new GraphicsSettings(table, settings, UHD, presetProfile(table, 'high', ids));
    expect(g.model().resolution.caps.at(-1)).toBe(NATIVE_PIXEL_CAP);
    g.setPixelCap(NATIVE_PIXEL_CAP);
    expect(g.model().resolution).toMatchObject({ native: true, internalPx: [3840, 2160] });
    g.setPixelCap(6.2);
    expect(g.model().resolution.native).toBe(false);
    expect(() => g.setPixelCap(7)).toThrow(/not one of/);
  });
});

describe('the dynamic-resolution floor: a fraction of the cap, with an absolute minimum (finding 7)', () => {
  const lim = (name: 'low' | 'medium' | 'high' | 'ultra', d: readonly [number, number]) => {
    const s = resolutionLimits(presetProfile(table, name, ids), d[0], d[1], false);
    return { cap: s.scaleMax, floor: s.scaleMin, floorMp: (d[0] * d[1] * s.scaleMin * s.scaleMin) / 1e6, range: s.scaleMin < s.scaleMax - 1e-9 };
  };
  it('states the numbers: 0.6 of the cap, never under 0.9 MP', () => {
    expect(table.resolution).toMatchObject({ floorOfCap: 0.6, floorPixels: 0.9 });
  });
  it('Ultra: 0.6 of the display on every display (what the governor had before profiles)', () => {
    for (const d of [FHD, display, UHD, [5120, 2880]] as [number, number][]) {
      const u = lim('ultra', d);
      expect(u.cap).toBe(1);
      // On 1080p 0.6 of native would be 0.75 MP: the absolute minimum holds it at 0.9 MP.
      expect(u.floor).toBeCloseTo(d === FHD ? Math.sqrt(0.9 / 2.0736) : 0.6, 6);
      expect(u.range).toBe(true);
    }
  });
  it('High and Medium have a dynamic range on every display; the floor is the absolute minimum where 0.6 of the cap is under it', () => {
    for (const d of [display, [3440, 1440], UHD, [5120, 1440], [5120, 2880]] as [number, number][]) {
      for (const name of ['medium', 'high'] as const) {
        const l = lim(name, d);
        expect(l.range, `${name} on ${d.join('x')}`).toBe(true);
        expect(l.floorMp).toBeCloseTo(0.9, 2);
      }
    }
  });
  it('Low sits on the absolute minimum: no dynamic range, by design', () => {
    for (const d of [display, UHD] as [number, number][]) {
      const l = lim('low', d);
      expect(l.range).toBe(false);
      expect(l.floorMp).toBeCloseTo(0.9, 2);
    }
  });
  it('"at the floor" is the scales at their minimum AND the frame over its budget: not 100 % for a profile without range', () => {
    const g = { qualityScale: 0.5, qualityMin: 0.5, renderScale: 0.494, renderScaleMin: 0.494, budgetMs: 11 };
    expect(atFloor({ ...g, gpuMs: 8 })).toBe(false);
    expect(atFloor({ ...g, gpuMs: 12 })).toBe(true);
    expect(atFloor({ ...g, qualityScale: 0.8, gpuMs: 12 })).toBe(false);
    expect(atFloor({ ...g, renderScale: 0.6, gpuMs: 12 })).toBe(false);
  });
  it('the settings model says where the floor is and whether there is a range', () => {
    const low = new GraphicsSettings(table, settings, display, presetProfile(table, 'low', ids)).model().resolution;
    expect([low.dynamic, low.internalPx, low.floorPx]).toEqual([false, [1265, 712], [1265, 712]]);
    const ultra = new GraphicsSettings(table, settings, display, presetProfile(table, 'ultra', ids)).model().resolution;
    expect([ultra.dynamic, ultra.internalPx, ultra.floorPx]).toEqual([true, [2560, 1440], [1536, 864]]);
  });
});

describe('the cockpit has a resolution minimum, and the solver counts its cost (finding 8, decision 8)', () => {
  const low = presetProfile(table, 'low', ids);
  it('in an interior view a low cap is raised to the interior minimum; an exterior view is not', () => {
    expect(profilePixels(low, display, false) / 1e6).toBeCloseTo(0.9, 1);
    expect(profilePixels(low, display, true) / 1e6).toBeCloseTo(table.resolution.interiorPixels, 1);
    const s = resolutionLimits(low, display[0], display[1], true);
    expect(s.scaleMin).toBe(s.scaleMax);
    // A cap above the minimum is not touched, and a display smaller than the minimum draws its own pixels.
    const ultra = presetProfile(table, 'ultra', ids);
    expect(profilePixels(ultra, display, true)).toBe(profilePixels(ultra, display, false));
    expect(px(low, [1280, 720], true)).toEqual([1280, 720]);
  });
  it('the cockpit shot is predicted at the interior pixels, so Low costs more there than its cap alone would', () => {
    const cockpit = recorded.find((s) => s.shotId === 'cockpit')!;
    expect(cockpit.interior).toBe(true);
    const asExterior = predictShot({ ...cockpit, interior: false }, settings, low, display, declared);
    const asInterior = predictShot(cockpit, settings, low, display, declared);
    expect(asInterior).toBeGreaterThan(asExterior * 1.2);
    expect(new GraphicsSettings(table, settings, display, low).model().resolution.interiorPx[0]).toBeGreaterThan(1265);
  });
  it('a cockpit that is over the limit at its minimum is named and does not put the exterior views on Low', () => {
    // A machine whose cockpit alone is heavy: the cockpit shot x 12, the others as recorded.
    const shots = recorded.map((s) => (s.interior ? scaled(12).find((x) => x.shotId === s.shotId)! : s));
    const r = solve({ table, settings, shots, displayPx: display });
    expect(r.exempt).toEqual(['cockpit']);
    expect(r.overBudget).toBe(false);
    expect(r.preset).toBe('ultra');
    expect(r.predicted['cockpit']!).toBeGreaterThan(r.limitMs);
  });
});

describe('the cost model', () => {
  it('measureShot attributes passes by the table rules', () => {
    const frames: FrameSample[] = [{ total: 3, passes: { 'atmosphere.cloudMarch': 1, 'atmosphere.march': 0.5, 'core.ao': 0.25, 'terrain-rocks.gbuffer': 0.5, 'vehicle.shadow': 0.25, 'core.lighting': 0.5, 'lab-ballast.overlay': 7 } }];
    const m = measureShot({ id: 'x', interior: false }, frames, 4, 100, {}, settings, table.attribution);
    expect(m.groups).toEqual({ clouds: 1, atmosphere: 0.5, ambientOcclusion: 0.25, terrain: 0.5, shadows: 0.25, fixed: 0.5 });
    expect(m.gpuP95).toBe(3);
  });
  it('refitModel takes each exponent from two measurements of one shot, and nothing from two at the same resolution', () => {
    const at = recorded[1]!;
    const half = { ...at, pixels: at.pixels / 2, groups: Object.fromEntries(Object.entries(at.groups).map(([g, v]) => [g, v * 0.5 ** (g === 'fixed' ? 1 : 0.3)])) };
    const m = refitModel(declared, at, half, settings);
    expect(m.fixedExponent).toBeCloseTo(1, 6);
    expect(m.exponents['terrain']).toBeCloseTo(0.3, 6);
    expect(m.refit).toContain('fixed');
    expect(refitModel(declared, at, { ...at, groups: { ...at.groups, fixed: 99 } }, settings)).toBe(declared);
  });
  it('the CPU score is 100 on the reference and halves with a client half as fast in both; the probe number is the best warm run', () => {
    const ref = { frameP95Ms: 4, simMs: 100, simSteps: 1200 };
    expect(cpuScoreOf({ frameP95Ms: 4, simMs: 100 }, ref)).toBe(100);
    expect(cpuScoreOf({ frameP95Ms: 8, simMs: 200 }, ref)).toBe(50);
    expect(bestProbe([53.5, 46.5, 46.2])).toBe(46.2);
    expect(bestProbe([40, 46.5, 46.2])).toBe(46.2);
    expect(bestProbe([53.5])).toBeNaN();
  });
});

describe('the graphics settings model', () => {
  it('rows from the declarations with predictions, a manual change makes Custom, a preset is a preset again', () => {
    const g = new GraphicsSettings(table, settings, display, presetProfile(table, 'ultra', ids), recorded, 1);
    const m = g.model();
    expect(m.preset).toBe('ultra');
    expect(m.rows.map((r) => r.settingId)).toEqual(ids);
    expect(m.rows.every((r) => r.predictedMs !== null && r.levels.length === 4)).toBe(true);
    expect(m.estimate.gpuMs).toBeGreaterThan(0);
    expect(m.estimate.budgetMs).toBeCloseTo(11, 6);
    g.setLevel('clouds', 'low');
    expect(g.model().preset).toBe('custom');
    expect(g.model().estimate.gpuMs!).toBeLessThan(m.estimate.gpuMs!);
    g.setPreset('medium');
    expect(g.contract().preset).toBe('medium');
    expect(g.model().resolution.internalPx[0]).toBeLessThan(display[0]);
  });
  it('on a 1080p display High and Ultra are both the display own pixels: the profile is named by the higher preset its levels match', () => {
    const input = { table, settings, displayPx: FHD };
    expect(presetOf(input, presetProfile(table, 'high', ids))).toBe('high');
    expect(presetOf(input, { ...presetProfile(table, 'ultra', ids), pixelCap: 2.4 })).toBe('ultra');
  });
});
