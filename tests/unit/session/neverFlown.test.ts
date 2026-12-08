/**
 * A CRAFT THAT WAS NEVER FLOWN IS NOT A SHIP (the lead's decision of 2026-12-03, on the app builder's finding:
 * the shell listed a craft the player had only been seated in as "Kept - NO END DATE" in My Ships until the next
 * launch rolled it back). `stores.ships` of a `LocalSession` lists a spawned craft from the session's first
 * flight to it; until then it is a seat on a pad, and the pads store says that it stands there ('reserved').
 * Since request session-switch-14 a flown craft that has not left its pad (the clamps' release) goes back to the hangar
 * when its pilot leaves it, as a never-flown one does: the first case's last lines are restated.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { createLocalSession } from '@/session';
import { controls, flatTerrain, loadLibrary } from './fixtures';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

describe('stores.ships of a LocalSession', () => {
  it('a spawned craft is in no ship list while it was never flown (the pad is reserved for it); it is a ship from the first live input on (the pad is occupied), and the listeners of the store are told; one that is rolled back never was one', async () => {
    const sim = createLocalSession(defs, 'local-universe', { terrain: flatTerrain(defs, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    const sc = defs.scenarios['lunar-direct']!;
    const heavy = defs.sites[sc.site]!.pads.filter((p) => p.class === 'heavy').map((p) => p.id);
    let told = 0;
    sim.stores.ships.subscribe(() => told++);
    const spawn = async (pad: string, name: string): Promise<string> => {
      const r = await sim.universe.spawn({ vehicleId: sc.vehicle, site: sc.site, pad, slot: { kind: 'live' }, name });
      if (!r.ok) throw new Error(r.reason);
      return r.vesselId;
    };
    const padOf = (vesselId: string) => sim.stores.pads.get().find((p) => p.vesselId === vesselId);
    const first = await spawn(heavy[0]!, 'Only seated');
    expect(sim.stores.ships.get()).toEqual([]);
    expect(padOf(first)).toMatchObject({ padId: heavy[0], state: 'reserved' });
    // Frames go by with the levers at rest: still a seat on a pad.
    for (let k = 0; k < 120; k++) {
      sim.setControls(controls());
      sim.advance(1 / 60);
      sim.snapshot();
    }
    expect(sim.stores.ships.get()).toEqual([]);
    // The next launch rolls it back: it never was a ship, and the new craft is not one yet either.
    const second = await spawn(heavy[1]!, 'Flown');
    expect(sim.directory.vessels.has(first)).toBe(false);
    expect(sim.stores.ships.get()).toEqual([]);
    const before = told;
    // The first live input is the session's flying to it.
    sim.setControls(controls({ throttle: 0.5 }));
    for (let k = 0; k < 8; k++) sim.advance(1 / 60);
    expect(sim.stores.ships.get().map((s) => [s.vesselId, s.name, s.situation, s.sessionState])).toEqual([[second, 'Flown', 'prelaunch', 'flownHere']]);
    expect(padOf(second)).toMatchObject({ padId: heavy[1], state: 'occupied' });
    expect(told).toBeGreaterThan(before);
    // RESTATED BY REQUEST session-switch-14 (it asserted "it stays one when the pilot leaves it"): flown, but still in its
    // clamps, it has not left its pad - left there, it goes back to the hangar, and the list has no ship.
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect(sim.directory.vessels.has(second)).toBe(false);
    expect(sim.stores.ships.get()).toEqual([]);
    expect(padOf(second)).toBeUndefined();
    sim.dispose();
  });

  it("the scenario's own craft is a ship from the start (it is flown from the start)", async () => {
    const sim = createLocalSession(defs, 'lunar-direct', { terrain: flatTerrain(defs, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    expect(sim.stores.ships.get().map((s) => s.vesselId)).toEqual([sim.peek().activeVesselId]);
    sim.dispose();
  });
});
