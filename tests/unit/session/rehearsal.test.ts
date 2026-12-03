/**
 * THE REHEARSAL AS SLICES OF THE SESSION (`rehearse` of src/session; src/session/rehearsal.ts has the rule): a
 * second session of the scenario whose stages are pressed with the levers open, flown in frames and thrown away,
 * offered in slices counted in work.
 *
 *  - THE SLICES ARE COUNTS OF WORK: the first makes the scratch session, each later one flies a stated number of
 *    frames; the same calls give the same slices, the same frames and the same events on every run.
 *  - WHAT IT WARMS is what it has seen happen: the clamps' release with one press, the later stagings with more.
 *  - IT NEVER TOUCHES THE FLIGHT: the flight flown after a rehearsal on the same terrain authority, and the flight
 *    whose frames are taken turn and turn about with a rehearsal's slices, are the flight without one to the hash.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { LocalSession } from '@/core/contracts/session';
import { awaitSessionTerrain } from '@/pilot';
import { createSession, rehearse, type Rehearsal } from '@/session';
import { controls, flatTerrain, loadLibrary } from './fixtures';

const SCENARIO = 'lunar-direct';
let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

/** Take slices until the rehearsal is over. */
async function run(r: Rehearsal, frames?: number): Promise<void> {
  for (let i = 0; i < 100_000; i++) if (await r.slice(frames)) return;
  throw new Error('the rehearsal does not end');
}

/** The scenario's flight for `seconds` of frames from the pad: the levers open, the first stage pressed; `between` runs after every frame. Returns the state hash. */
async function flight(sim: LocalSession, seconds: number, between?: () => Promise<unknown>): Promise<string> {
  await sim.ready;
  sim.setControls(controls({ throttle: 1 }));
  expect(sim.commands.stage().ok).toBe(true);
  for (let f = 0; f < seconds * 60; f++) {
    expect(await awaitSessionTerrain(sim)).toBeNull();
    sim.advance(1 / 60);
    sim.snapshot();
    if (between) await between();
  }
  return sim.stateHash();
}

describe('the rehearsal of a launch, in slices counted in work', () => {
  it('one press: the first slice makes the scratch session, the rest fly it a frame each to the clamps\' release and two seconds more; the same slices, frames and events on every run', async () => {
    const first = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs) });
    expect(first.done).toBe(false);
    // The first slice makes the session and flies nothing.
    expect(await first.slice()).toBe(false);
    expect([first.slices, first.frames]).toEqual([1, 0]);
    await run(first);
    expect(first.done).toBe(true);
    expect(first.presses).toEqual([{ frame: 0, ok: true, reason: null }]);
    expect(first.warmed).toContain('clampsReleased');
    // A frame a slice from the second on; the script ends two seconds of frames after the clamps let go.
    expect(first.slices).toBe(first.frames + 1);
    expect(first.frames).toBeGreaterThan(120);
    expect(await first.slice()).toBe(true);
    expect(first.slices).toBe(first.frames + 1);
    const again = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs) });
    await run(again);
    expect([again.slices, again.frames, again.warmed]).toEqual([first.slices, first.frames, first.warmed]);
    console.log(`the rehearsal of ${SCENARIO}, one press: ${first.slices} slices, ${first.frames} frames; it has seen: ${first.warmed.join(', ')}`);
  });

  it('slices of eight frames fly the same script in an eighth of the slices; three presses see the later stagings too', async () => {
    const one = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs) });
    await run(one);
    const eight = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs) });
    await run(eight, 8);
    expect([eight.frames, eight.warmed]).toEqual([one.frames, one.warmed]);
    expect(eight.slices).toBe(1 + Math.ceil(one.frames / 8));
    const three = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs), presses: 3 });
    await run(three, 8);
    expect(three.presses).toHaveLength(3);
    expect(three.presses.every((p) => p.ok)).toBe(true);
    expect(three.frames).toBe(one.frames + 2 * 120);
    expect(three.warmed.length).toBeGreaterThan(one.warmed.length);
    for (const kind of one.warmed) expect(three.warmed).toContain(kind);
    console.log(`the rehearsal of ${SCENARIO}, three presses: ${three.frames} frames; it has seen: ${three.warmed.join(', ')}`);
  });

  it('given up half way it is over, and its session is gone', async () => {
    const r = rehearse(defs, SCENARIO, { terrain: flatTerrain(defs) });
    for (let i = 0; i < 20; i++) await r.slice();
    expect(r.done).toBe(false);
    r.dispose();
    expect(r.done).toBe(true);
    expect(await r.slice()).toBe(true);
    expect(r.frames).toBe(19);
  });

  it('IT NEVER TOUCHES THE FLIGHT: the flight after a rehearsal on the same terrain authority, and the flight whose frames alternate with a rehearsal\'s slices, are the flight without one to the hash', async () => {
    const SECONDS = 20;
    const plain = await flight(createSession(defs, SCENARIO, { terrain: flatTerrain(defs) }), SECONDS);
    // After a rehearsal of three presses, on the authority the rehearsal used.
    const shared = flatTerrain(defs);
    const before = rehearse(defs, SCENARIO, { terrain: shared, presses: 3 });
    await run(before, 4);
    expect(await flight(createSession(defs, SCENARIO, { terrain: shared }), SECONDS)).toBe(plain);
    // Turn and turn about: a slice of a rehearsal after every frame of the flight, on one authority.
    const both = flatTerrain(defs);
    const beside = rehearse(defs, SCENARIO, { terrain: both, presses: 2 });
    expect(await flight(createSession(defs, SCENARIO, { terrain: both }), SECONDS, () => beside.slice())).toBe(plain);
    expect(beside.done).toBe(true);
  });
});
