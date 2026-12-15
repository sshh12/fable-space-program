/**
 * THE DUST A LANDER'S JET RAISES, BY THE APOLLO DESCENT FILMS (vfx round 3 of 2026-12-15): the laws of director.ts
 * `dustWork` and dust.ts `dustSheetDepthAt` / `dustSheetReach` with the data in force (data/defs/visuals/plumes.json).
 * The films: from about 30 m a thin sheet of dust begins to streak radially outward; by 10 m the surface is seen through
 * a streaming veil; in the last metres it is hidden; the sheet ends the instant the engine does.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { loadVfxData, type VfxData } from '@/render/vfx';
import { dustWork } from '@/render/vfx/director';
import { dustSheetDepthAt, dustSheetReach } from '@/render/vfx/dust';

let defs: DefLibrary;
let data: VfxData;

beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  data = loadVfxData(defs);
});

/** As the director takes it: the jet straight down, its pressure on the ground at the height h (no narrower than its own nozzle). */
const sheetAt = (thrust: number, h: number, re: number): { work: number; depth: number; r0: number } => {
  const P = data.particles.dust;
  const hEff = Math.max(h, 2 * re);
  const work = dustWork(thrust / (2 * Math.PI * hEff * hEff), P.onsetPressure);
  return { work, depth: Math.min(P.sheetMaxDepth, P.sheetDepthPerWork * work), r0: 0.35 * h + 1.5 * re };
};

describe('the dust a lander raises', () => {
  it('nothing under the onset pressure, nothing without thrust (the sheet ends with the jet)', () => {
    const P = data.particles.dust;
    expect(dustWork(0, P.onsetPressure)).toBe(0);
    expect(dustWork(0.99 * P.onsetPressure, P.onsetPressure)).toBe(0);
    expect(sheetAt(0, 3, 0.85).work).toBe(0);
  });

  it("Apollo's lunar module (13 kN at the end of its descent): a trace at 30 m, a veil at 10 m, the ground hidden at 3 m", () => {
    const re = 0.76; // the descent engine's exit radius
    const at30 = sheetAt(13_000, 30, re);
    const at10 = sheetAt(13_000, 10, re);
    const at3 = sheetAt(13_000, 3, re);
    // (A chase camera sees the ground about the feet 10 to 20 degrees down: the slant depth is the vertical over sin.)
    const slant = (d: number): number => d / Math.sin((15 * Math.PI) / 180);
    expect(at30.work).toBeGreaterThan(0);
    expect(slant(at30.depth)).toBeLessThan(0.6);
    expect(slant(at10.depth)).toBeGreaterThan(0.6);
    expect(slant(at10.depth)).toBeLessThan(4);
    // Within a few metres of the feet, the ground under a bright veil: under 10 % of it seen through.
    expect(Math.exp(-slant(dustSheetDepthAt(at3.depth, at3.r0, data.particles.dust.sheetFall, 4)))).toBeLessThan(0.1);
  });

  it('the work rises as the jet comes down, and with the thrust', () => {
    let last = -1;
    for (const h of [60, 40, 30, 20, 10, 5, 3, 2]) {
      const w = sheetAt(30_000, h, 0.85).work;
      expect(w).toBeGreaterThanOrEqual(last);
      last = w;
    }
    expect(sheetAt(60_000, 10, 0.85).work).toBeGreaterThan(sheetAt(30_000, 10, 0.85).work);
  });

  it("the sheet's reach grows as the jet comes down", () => {
    const P = data.particles.dust;
    const reach = (h: number): number => {
      const s = sheetAt(30_000, h, 0.85);
      return dustSheetReach(s.depth, s.r0, P.sheetFall, P.sheetMinDepth, P.sheetMaxReach);
    };
    expect(reach(10)).toBeGreaterThan(reach(30));
    expect(reach(3)).toBeGreaterThan(reach(10));
    expect(reach(3)).toBeLessThanOrEqual(P.sheetMaxReach);
    // At its reach the sheet is at the depth it is drawn to.
    const s = sheetAt(30_000, 10, 0.85);
    const r = dustSheetReach(s.depth, s.r0, P.sheetFall, P.sheetMinDepth, P.sheetMaxReach);
    if (r < P.sheetMaxReach) expect(dustSheetDepthAt(s.depth, s.r0, P.sheetFall, r)).toBeCloseTo(P.sheetMinDepth, 5);
  });

  it('the depth thins outwards and is the edge\'s inside the scoured spot', () => {
    const d = (r: number): number => dustSheetDepthAt(2, 3, 120, r);
    expect(d(0)).toBe(2);
    expect(d(3)).toBe(2);
    expect(d(10)).toBeLessThan(d(5));
    expect(d(100)).toBeLessThan(d(10));
  });
});
