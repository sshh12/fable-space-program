import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFrameTimings, FRAME_STAGES } from './timing';

/** A clock the test steps by hand (the timings read `performance.now()`). */
let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

/** One frame: `render` ms in the render stage, of which the hooks given; `sim` ms in the simulation stage. */
function frame(t: ReturnType<typeof createFrameTimings>, n: number, render: number, hooks: [string, string, number][] = [], sim = 0): void {
  t.begin();
  now += sim;
  t.mark('sim');
  for (const [feature, hook, ms] of hooks) t.hook(feature, `${feature}.${hook}`, ms);
  now += render;
  t.mark('render');
  t.end(n, () => `frame ${n}`);
}

describe('frame timings', () => {
  it('books stage time between marks and the rest of the render stage to the core', () => {
    const t = createFrameTimings();
    frame(t, 0, 5, [['terrain', 'prepare', 2], ['terrain', 'drawShadow', 0.5], ['vfx', 'prepare', 1]], 1);
    const s = t.stats();
    expect(s.frame.max).toBeCloseTo(6, 9);
    expect(s.stages.sim.max).toBeCloseTo(1, 9);
    expect(s.stages.render.max).toBeCloseTo(5, 9);
    expect(s.features['terrain']!.max).toBeCloseTo(2.5, 9);
    expect(s.features['vfx']!.max).toBeCloseTo(1, 9);
    expect(s.features['core']!.max).toBeCloseTo(1.5, 9);
    expect(Object.keys(s.stages).sort()).toEqual([...FRAME_STAGES].sort());
  });

  it("books the scripted pilot's time to the pilot, out of the simulation's span it ran inside; the frame's total is what it was", () => {
    const t = createFrameTimings();
    // A frame whose advance took 3 ms, of which the pilot's two control ticks and its look after the frame 1.2 ms.
    t.begin();
    now += 3;
    t.mark('sim');
    t.shift('sim', 'pilot', 1.2);
    now += 2;
    t.mark('render');
    t.end(0, () => 'piloted');
    // A player's frame: nothing to move.
    t.begin();
    now += 1.8;
    t.mark('sim');
    t.shift('sim', 'pilot', 0);
    t.end(1, () => 'by hand');
    const slow = t.slowest();
    expect(slow[0]!.stages.sim).toBeCloseTo(1.8, 9);
    expect(slow[0]!.stages.pilot).toBeCloseTo(1.2, 9);
    expect(slow[0]!.total).toBeCloseTo(5, 9);
    expect(slow[1]!.stages.sim).toBeCloseTo(1.8, 9);
    expect(slow[1]!.stages.pilot).toBe(0);
    expect(t.stats().stages.pilot.max).toBeCloseTo(1.2, 9);
    // Never more than the stage holds, and never a negative time.
    t.begin();
    now += 0.5;
    t.mark('sim');
    t.shift('sim', 'pilot', 2);
    t.shift('sim', 'pilot', -1);
    t.end(2, () => 'over-stated');
    const last = t.slowest().find((f) => f.frame === 2)!;
    expect(last.stages.sim).toBe(0);
    expect(last.stages.pilot).toBeCloseTo(0.5, 9);
  });

  it('counts a feature that did not run in a frame as zero for that frame', () => {
    const t = createFrameTimings();
    frame(t, 0, 3, [['cockpit', 'compute', 2]]);
    frame(t, 1, 1);
    frame(t, 2, 1);
    const c = t.stats().features['cockpit']!;
    expect(c.count).toBe(3);
    expect(c.p50).toBe(0);
    expect(c.max).toBeCloseTo(2, 9);
  });

  it('keeps the slowest frames with their breakdown and note, slowest first, and drops them on reset', () => {
    const t = createFrameTimings();
    for (let n = 0; n < 30; n++) frame(t, n, n === 17 ? 20 : n === 4 ? 9 : 1, n === 17 ? [['cockpit', 'compute', 16]] : []);
    const slow = t.slowest();
    expect(slow).toHaveLength(12);
    expect(slow[0]!.frame).toBe(17);
    expect(slow[0]!.note).toBe('frame 17');
    expect(slow[0]!.features['cockpit']).toBeCloseTo(16, 9);
    expect(slow[0]!.hooks['cockpit.compute']).toBeCloseTo(16, 9);
    expect(slow[0]!.features['core']).toBeCloseTo(4, 9);
    expect(slow[1]!.frame).toBe(4);
    t.reset();
    expect(t.slowest()).toEqual([]);
    expect(t.stats().frame.count).toBe(0);
  });

  it('traces consecutive frames with a column per feature, padded where a feature came late', () => {
    const t = createFrameTimings();
    frame(t, 9, 1);
    t.startTrace(3);
    frame(t, 10, 2);
    frame(t, 11, 4, [['vfx', 'prepare', 3]], 0.5);
    frame(t, 12, 2);
    frame(t, 13, 2);
    const tr = t.takeTrace()!;
    expect(tr.firstFrame).toBe(10);
    expect(tr.total).toHaveLength(3);
    expect(tr.render).toEqual([2, 4, 2]);
    expect(tr.sim[1]).toBeCloseTo(0.5, 9);
    expect(tr.features['vfx']).toEqual([0, 3, 0]);
    expect(tr.features['core']).toEqual([2, 1, 2]);
    expect(tr.notes).toEqual(['frame 10', 'frame 11', 'frame 12']);
    expect(t.takeTrace()).toBeNull();
  });
});

describe('frame intervals', () => {
  it('keeps the intervals since the last reset in order, the last 8192 at most', () => {
    const t = createFrameTimings();
    expect(t.intervals()).toEqual([]);
    for (const x of [16.7, 16.6, 33.4]) t.interval(x);
    expect(t.intervals()).toEqual([16.7, 16.6, 33.4]);
    t.reset();
    expect(t.intervals()).toEqual([]);
    // The first interval after a reset is kept like any other: a late frame on a window's boundary is a late frame.
    t.interval(33.3);
    expect(t.intervals()).toEqual([33.3]);
    t.reset();
    for (let i = 0; i < 8192 + 5; i++) t.interval(i);
    const kept = t.intervals();
    expect(kept).toHaveLength(8192);
    expect(kept[0]).toBe(5);
    expect(kept[kept.length - 1]).toBe(8192 + 4);
    t.reset();
    t.interval(1);
    expect(t.intervals()).toEqual([1]);
  });
});
