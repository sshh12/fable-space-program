/**
 * WHICH FRAME TAKES A SLICE OF THE LAUNCH'S REHEARSAL (src/app/launchRehearsal.ts), with a scripted rehearsal and
 * a clock stepped by hand: one slice a frame at most and none before the last one's promise jobs have run; the
 * heavy phases only with the menu's view at rest and only in a frame with room for 10 ms; the phase 'flying'
 * also in a transit; nothing elsewhere; the end, the flight that begins first, a slice that rejects.
 */
import { describe, expect, it } from 'vitest';
import { createLaunchRehearsal, HEAVY_SLICE_ROOM_MS, LIGHT_SLICE_ROOM_MS, type RehearsalPlace } from '@/app/launchRehearsal';
import type { Rehearsal } from '@/session';

type Phase = Rehearsal['phase'];

/** A rehearsal whose slices are a script: each entry is the phase the slice is asked in, the ms it takes, and whether it does work (false: "not yet"). */
function scripted(script: { phase: Phase; ms: number; work?: boolean; reject?: string }[], clock: { now: number }) {
  let i = 0;
  let disposed = false;
  const counts = { slices: 0, launchSlices: 0, frames: 0, waits: 0 };
  const calls: Phase[] = [];
  const r: Rehearsal = {
    slice() {
      const s = script[i];
      if (!s) return Promise.resolve(true);
      calls.push(s.phase);
      clock.now += s.ms;
      if (s.reject !== undefined) return Promise.reject(new Error(s.reject));
      if (s.work === false) {
        counts.waits++;
        return Promise.resolve(false);
      }
      i++;
      counts.slices++;
      if (s.phase === 'launching') counts.launchSlices++;
      if (s.phase === 'flying') counts.frames++;
      return Promise.resolve(i >= script.length);
    },
    get phase(): Phase {
      return disposed || i >= script.length ? 'done' : script[i]!.phase;
    },
    get done() {
      return disposed || i >= script.length;
    },
    get slices() {
      return counts.slices;
    },
    get launchSlices() {
      return counts.launchSlices;
    },
    get frames() {
      return counts.frames;
    },
    get waits() {
      return counts.waits;
    },
    presses: [],
    warmed: ['ignition'],
    dispose() {
      disposed = true;
    },
  };
  return { r, calls, isDisposed: () => disposed };
}

function rig(script: Parameters<typeof scripted>[0], ready = true) {
  const clock = { now: 0 };
  const s = scripted(script, clock);
  const jobs: (() => void)[] = [];
  const errors: string[] = [];
  let begins = 0;
  let isReady = ready;
  const driver = createLaunchRehearsal({
    begin: () => {
      begins++;
      return isReady ? s.r : null;
    },
    now: () => clock.now,
    afterJobs: (then) => void jobs.push(then),
    onError: (m) => void errors.push(m),
  });
  /** A frame at `place` whose own work took `frameMs`; then the promise jobs run (unless `hold`). */
  const frame = async (place: RehearsalPlace, frameMs: number, hold = false): Promise<void> => {
    driver.frame(place, frameMs);
    if (hold) return;
    for (let k = 0; k < 4; k++) await Promise.resolve();
    for (const j of jobs.splice(0)) j();
  };
  return { driver, frame, calls: s.calls, errors, jobs, isDisposed: s.isDisposed, begins: () => begins, setReady: (v: boolean) => void (isReady = v), clock };
}

const LAUNCH: { phase: Phase; ms: number }[] = [
  { phase: 'making', ms: 10.6 },
  { phase: 'opening', ms: 5 },
  { phase: 'launching', ms: 2.1 },
  { phase: 'launching', ms: 9.7 },
  { phase: 'launching', ms: 10.1 },
  { phase: 'flying', ms: 0.4 },
  { phase: 'flying', ms: 7.4 },
  { phase: 'flying', ms: 0.4 },
];

describe('the launch rehearsal: which frame takes a slice', () => {
  it('takes one slice a frame with the menu at rest, through every phase to the end', async () => {
    const t = rig(LAUNCH);
    for (let f = 0; f < LAUNCH.length; f++) await t.frame('menu', 2);
    const r = t.driver.report();
    expect(t.calls).toEqual(LAUNCH.map((s) => s.phase));
    expect(r.state).toBe('done');
    expect(r.slices).toBe(8);
    expect(r.launchSlices).toBe(3);
    expect(r.frames).toBe(3);
    expect(r.phases.launching).toEqual({ slices: 3, ms: expect.closeTo(21.9, 9), longestMs: expect.closeTo(10.1, 9) });
    expect(r.phases.flying!.longestMs).toBeCloseTo(7.4, 9);
    // The frame function and the slice after it, together: the longest was 2 + 10.6 ms.
    expect(r.longestFrameWithSliceMs).toBeCloseTo(12.6, 9);
    expect(r.listed.map((l) => `${l.phase} ${l.sliceMs.toFixed(1)}`)).toEqual(['making 10.6', 'launching 10.1', 'launching 9.7', 'flying 7.4', 'opening 5.0']);
    // After the end a frame asks for nothing.
    await t.frame('menu', 1);
    expect(t.calls).toHaveLength(8);
  });

  it('hands the slice taken behind a frame to whoever asks next, once', async () => {
    const t = rig(LAUNCH);
    expect(t.driver.takeLast()).toBeNull();
    await t.frame('menu', 2);
    expect(t.driver.takeLast()).toEqual({ phase: 'making', sliceMs: expect.closeTo(10.6, 9) });
    expect(t.driver.takeLast()).toBeNull();
    // A frame that takes none leaves none.
    await t.frame('menu', 9);
    expect(t.driver.takeLast()).toBeNull();
    // While a slice's promise jobs are still due it is not handed over yet.
    await t.frame('menu', 2, true);
    expect(t.driver.takeLast()).toBeNull();
    for (const j of t.jobs.splice(0)) j();
    expect(t.driver.takeLast()).toEqual({ phase: 'opening', sliceMs: expect.closeTo(5, 9) });
  });

  it('begins only with the menu at rest, and asks again in a later frame while what it needs is not there', async () => {
    const t = rig(LAUNCH, false);
    await t.frame('transit', 1);
    await t.frame('elsewhere', 1);
    expect(t.begins()).toBe(0);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    expect(t.begins()).toBe(2);
    expect(t.driver.report().state).toBe('waiting');
    t.setReady(true);
    await t.frame('menu', 1);
    expect(t.begins()).toBe(3);
    expect(t.calls).toEqual(['making']);
    expect(t.driver.report().state).toBe('running');
  });

  it('takes a heavy slice only in a frame with room for it, a light one in a frame with room for that', async () => {
    const t = rig(LAUNCH);
    await t.frame('menu', HEAVY_SLICE_ROOM_MS + 0.1);
    expect(t.calls).toEqual([]);
    await t.frame('menu', HEAVY_SLICE_ROOM_MS);
    expect(t.calls).toEqual(['making']);
    for (let f = 0; f < 4; f++) await t.frame('menu', 1);
    // 'flying' now: a frame of 6 ms has room for a light slice, none for a heavy one.
    expect(t.driver.report().phase).toBe('flying');
    await t.frame('menu', LIGHT_SLICE_ROOM_MS);
    expect(t.calls[t.calls.length - 1]).toBe('flying');
    await t.frame('menu', LIGHT_SLICE_ROOM_MS + 0.1);
    expect(t.calls.filter((p) => p === 'flying')).toHaveLength(1);
    expect(t.driver.report().noRoom).toBe(2);
  });

  it('never takes a heavy slice during a transit; flies on in one; takes nothing in a flight', async () => {
    const t = rig(LAUNCH);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    // The launch key: the transit's camera flight. 'launching' waits for the menu.
    for (let f = 0; f < 5; f++) await t.frame('transit', 1);
    expect(t.calls).toEqual(['making', 'opening']);
    expect(t.driver.report().notHere).toBe(5);
    for (let f = 0; f < 3; f++) await t.frame('menu', 1);
    expect(t.driver.report().phase).toBe('flying');
    await t.frame('transit', 1);
    expect(t.calls[t.calls.length - 1]).toBe('flying');
    await t.frame('elsewhere', 0.5);
    expect(t.calls.filter((p) => p === 'flying')).toHaveLength(1);
  });

  it('asks for no slice before the promise jobs of the one before it have run', async () => {
    const t = rig(LAUNCH);
    await t.frame('menu', 1, true);
    // The jobs of the first slice are still due: the next frame takes none.
    await t.frame('menu', 1, true);
    expect(t.calls).toEqual(['making']);
    for (const j of t.jobs.splice(0)) j();
    await t.frame('menu', 1);
    expect(t.calls).toEqual(['making', 'opening']);
  });

  it('a slice that answers "not yet" is asked again; its wait is the session\'s count', async () => {
    const t = rig([{ phase: 'making', ms: 10 }, { phase: 'opening', ms: 0.01, work: false }]);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    const r = t.driver.report();
    expect(r.waits).toBe(2);
    expect(r.slices).toBe(1);
    expect(r.state).toBe('running');
    expect(r.phases.opening!.slices).toBe(2);
  });

  it('the flight begins first: the rehearsal is given up and its scratch session let go; later frames ask for nothing', async () => {
    const t = rig(LAUNCH);
    await t.frame('menu', 1);
    t.driver.end();
    expect(t.driver.report().state).toBe('ended');
    expect(t.isDisposed()).toBe(true);
    await t.frame('menu', 1);
    expect(t.calls).toEqual(['making']);
    // A rehearsal that ran to its end stays 'done' at the flight's beginning.
    const whole = rig(LAUNCH);
    for (let f = 0; f < LAUNCH.length; f++) await whole.frame('menu', 1);
    whole.driver.end();
    expect(whole.driver.report().state).toBe('done');
    // And one that never began ends without a session to let go.
    const never = rig(LAUNCH, false);
    never.driver.end();
    expect(never.driver.report()).toMatchObject({ state: 'ended', phase: null, slices: 0 });
  });

  it('a slice that rejects is said once, the scratch session is let go and nothing is asked again', async () => {
    const t = rig([{ phase: 'making', ms: 10 }, { phase: 'opening', ms: 1, reject: 'the pad\'s ground was refused' } as { phase: Phase; ms: number }]);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    await t.frame('menu', 1);
    expect(t.errors).toEqual(["rehearsal: the pad's ground was refused"]);
    expect(t.driver.report()).toMatchObject({ state: 'failed', error: "the pad's ground was refused" });
    expect(t.isDisposed()).toBe(true);
    expect(t.calls).toEqual(['making', 'opening']);
  });
});
