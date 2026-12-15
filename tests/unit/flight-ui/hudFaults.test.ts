/**
 * THE HUD's FAULTS of mission-pictures review 1 (the lead's item 4 of 2026-12-15, app builder 8 holding flight-ui):
 *  (a) the recovery panel changed ocean in mid-entry (B18): a readout whose prediction is an atmosphere entry, or
 *      none, while the craft comes down through the air is not news - the last good target is held, its ranges
 *      recomputed from where the craft is now, the last good prediction shown with its age (LandingTargetHold);
 *  (c) the radar altitude is the lowest point's height over what is under it - 0 on the pad's mount, landed, afloat -
 *      and rises from 0 through the release (shownRadarAltitude);
 *  (d) the warp's limit is a notice that answers a change or a request and goes (WarpNote).
 * (b), the altitude heading that wrapped, is CSS: tests/browser/app/chaseLaw.spec.ts measures the heading's box.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { WARP_LEVELS, type DefLibrary } from '@/core/contracts/defs';
import type { LandingTargetReadout, SimSnapshot, SurfaceTarget } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { padsOf } from '@/core/defs/sites';
import { createFakeSim } from '@/core/fakes/fakeSim';
import { describeLandingTarget, describeWarp, LandingTargetHold, landingTargetRows, shownRadarAltitude, WARP_NOTE_SECONDS, WarpNote } from '@/ui/model';

let defs: DefLibrary;
let entry: SimSnapshot;
let pad: SimSnapshot;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
  entry = createFakeSim(defs, { scene: 'reentry' }).snapshot();
  pad = createFakeSim(defs, { scene: 'pad' }).snapshot();
});

const DEG = Math.PI / 180;
const PACIFIC: SurfaceTarget = { id: 'zone-pacific', name: 'Central Pacific', bodyId: 'earth', kind: 'recovery', latitude: 0, longitude: -150 * DEG, radius: 2_000_000 };
const ATLANTIC: SurfaceTarget = { id: 'zone-atlantic', name: 'Central Atlantic', bodyId: 'earth', kind: 'recovery', latitude: 0, longitude: -30 * DEG, radius: 2_000_000 };

/**
 * The entry scene inside the air, coming down with the RCS holding the lift vector (its thrust in the read-out: the
 * browser's first entry showed the hold idle because a version of the rule asked for no thrust), with the given
 * landing-target readout.
 */
function entering(lt: LandingTargetReadout, ut: number, altitudeAsl = 60_000): SimSnapshot {
  return {
    ...entry,
    ut,
    surfaceTargets: [PACIFIC, ATLANTIC],
    readouts: { ...entry.readouts, altitudeAsl, verticalSpeed: -250, thrust: 880, throttle: 0, heatFlux: 2.5e6, landingTarget: lt },
  };
}
const impactAt = (target: SurfaceTarget, miss: number, ut: number): LandingTargetReadout => ({
  targetId: target.id,
  distance: 2_700_000,
  bearingDeg: 163,
  downRange: 2_690_000,
  crossRange: 270_000,
  predicted: { kind: 'impact', ut: ut + 600, latitude: 0, longitude: 0, missDistance: miss, missBearingDeg: 351 },
});
const skipEntry: LandingTargetReadout = {
  targetId: ATLANTIC.id,
  distance: 13_920_000,
  bearingDeg: 77,
  downRange: 18_270_000,
  crossRange: -5_922_000,
  predicted: { kind: 'entry', ut: 0, latitude: 0, longitude: 0, missDistance: 10_020_000, missBearingDeg: 49 },
};

describe('(a) the recovery panel holds its target through an entry (B18)', () => {
  it('an atmosphere-entry prediction inside the air is held as the last good one, with its age; never another ocean', () => {
    const hold = new LandingTargetHold();
    const shown: string[] = [];
    const t0 = 1_000_000;
    const seq: [LandingTargetReadout, number][] = [
      [impactAt(PACIFIC, 1_180_000, t0), t0],
      [skipEntry, t0 + 20],
      [skipEntry, t0 + 40],
      [impactAt(PACIFIC, 1_160_000, t0 + 60), t0 + 60],
    ];
    for (const [lt, ut] of seq) {
      const raw = entering(lt, ut);
      const s = hold.apply(raw, defs);
      const view = describeLandingTarget(s, hold.age)!;
      shown.push(`${view.name}|${view.predictedAge ?? ''}`);
      // A reader of the same frame without a hold of its own (the cockpit's pages) reads the same.
      expect(describeLandingTarget(raw)).toEqual(view);
      if (lt === skipEntry) {
        expect(view.name).toBe('Central Pacific');
        expect(view.predicted?.label).toBe('Impact');
        expect(landingTargetRows(view).some(([l, v]) => l === 'Predicted' && v.endsWith('s ago'))).toBe(true);
        // The held target's distance is recomputed from where the craft is now (a real great circle, not the old row).
        expect(s.readouts.landingTarget!.distance).toBeGreaterThan(0);
        expect(s.readouts.landingTarget!.distance).toBeLessThan(Math.PI * defs.bodies['earth']!.radius);
      }
    }
    expect(shown).toEqual(['Central Pacific|', 'Central Pacific|20 s ago', 'Central Pacific|40 s ago', 'Central Pacific|']);
  });

  it('outside the air an entry prediction is the moment\'s own (the entry interface ahead), and shown as it is', () => {
    const hold = new LandingTargetHold();
    const s = hold.apply(entering(skipEntry, 5, 300_000), defs);
    expect(hold.age).toBeNull();
    expect(describeLandingTarget(s, hold.age)!.name).toBe('Central Atlantic');
  });
});

describe('(c) the radar altitude: the lowest point over what is under it', () => {
  it('0 standing on the pad\'s mount; from 0 through the release; the mount faded out as the craft leaves the pad', () => {
    const v = pad.vessels.find((x) => x.id === pad.activeVesselId)!;
    const id = `${v.id}-radar-case`;
    const at = (situation: 'prelaunch' | 'flying', radar: number, dLat = 0): SimSnapshot => ({
      ...pad,
      activeVesselId: id,
      vessels: pad.vessels.map((x) => (x.id === v.id ? { ...x, id, situation } : x)),
      readouts: { ...pad.readouts, altitudeRadar: radar, latitude: pad.readouts.latitude + dLat },
    });
    expect(shownRadarAltitude(at('prelaunch', 19.1), defs)).toBe(0);
    expect(shownRadarAltitude(at('flying', 19.1), defs)).toBeCloseTo(0, 9);
    expect(shownRadarAltitude(at('flying', 25), defs)).toBeCloseTo(5.9, 9);
    // A reader without the definitions (the cockpit's pages) reads what the HUD's memory says.
    expect(shownRadarAltitude(at('flying', 25))).toBeCloseTo(5.9, 9);
    // Far from where it stood (beyond the pad's flat radius) the ground is under it again.
    const site = Object.values(defs.sites).find((x) => x.bodyId === v.bodyId)!;
    const flat = Math.max(...padsOf(site).map((p) => p.flatRadius));
    const dLat = (2 * flat) / defs.bodies[v.bodyId]!.radius;
    expect(shownRadarAltitude(at('flying', 2500, dLat), defs)).toBe(2500);
  });

  it('landed and afloat: 0 (never below)', () => {
    const v = pad.vessels.find((x) => x.id === pad.activeVesselId)!;
    const afloat: SimSnapshot = { ...pad, activeVesselId: `${v.id}-afloat`, vessels: pad.vessels.map((x) => (x.id === v.id ? { ...x, id: `${v.id}-afloat`, situation: 'splashed' } : x)), readouts: { ...pad.readouts, altitudeRadar: -0.6 } };
    expect(shownRadarAltitude(afloat, defs)).toBe(0);
  });
});

describe('(d) the warp\'s limit is a notice, not a panel', () => {
  const capped = (index: number, maxIndex: number, limitedBy: string | null): SimSnapshot => ({ ...pad, warp: { ...pad.warp, index, maxIndex, limitedBy, factor: WARP_LEVELS[index] ?? 1 } });
  it('shown when the warp comes to the cap, gone after it was read; again when a request is refused or the reason changes; gone with its reason', () => {
    const note = new WarpNote();
    const run = (s: SimSnapshot, seconds: number): (string | null)[] => {
      const out: (string | null)[] = [];
      for (let t = 0; t < seconds; t += 0.1) out.push(note.step(describeWarp(s, WARP_LEVELS), s, 0.1));
      return out;
    };
    const below = capped(0, 3, 'Cannot warp on rails while under acceleration');
    expect(run(below, 1).every((x) => x === null), 'below the cap: no note').toBe(true);
    const at = capped(3, 3, 'Cannot warp on rails while under acceleration');
    const first = run(at, WARP_NOTE_SECONDS + 2);
    expect(first[0]).toMatch(/^Limited to/);
    expect(first[first.length - 1], 'read: gone').toBeNull();
    note.refused();
    expect(run(at, 0.5)[0], 'a refused request is answered').toMatch(/^Limited to/);
    run(at, WARP_NOTE_SECONDS + 1);
    expect(run(capped(3, 3, 'Cannot warp on rails near terrain'), 0.5)[0], 'a new reason is news').toMatch(/^Limited to/);
    expect(run(capped(3, 6, null), 0.5)[0], 'the reason ended: gone at once').toBeNull();
  });
});
