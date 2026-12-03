/**
 * MIGRATION BY VALUE (brief, scope E; ARCHITECTURE 7.3: "islands migrate between workers and shards of one
 * build by value at a tick boundary (island codec bytes)"). An island is encoded, let go by one `UniverseHost`
 * and restored in ANOTHER instance, which goes on with it: at every control tick after the move it has the
 * hash of the island that never moved. The executor that decides WHEN to migrate, and the migration between
 * processes, are server-persistence's; what is proven here is that the bytes and `MigratingIsland` are the
 * whole island as a host holds it.
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { cloneVessel } from '@/sim/vessel';
import { UniverseHost } from '@/universe/host';
import { controls } from '../unit/sim-island/helpers';
import { TPS } from './fixtures';
import { FERRY, hostRig } from './hostRig';
import { portOver } from './portRig';

async function flight(migrateAfter: number | null): Promise<{ hashes: string[]; hosts: number; released: boolean; members: string[]; journalRows: number; station: string }> {
  const rg = await hostRig(undefined, { recordOps: true, padDuties: false });
  // A ferry under thrust, a parked station of another owner beside it (admitted to its island as a copy), debris far off.
  rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
  rg.ship('station', 'sam', { x: 0, y: -600, z: 0 });
  rg.ship('junk', null, { x: 0, y: -40_000, z: 0 });
  const islandId = rg.seat('ann', 'alpha').islandId;
  let host = rg.host;
  expect(host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 1 }), sasHold: null }).receipt?.accepted).toBe(true);
  const hashes: string[] = [];
  let hosts = 1;
  let released = false;
  const slices = 140;
  for (let k = 0; k < slices; k++) {
    if (migrateAfter !== null && k === migrateAfter * 10) {
      // At a tick boundary: the island leaves the first host as bytes and is restored in a second one, over the same directory.
      const first = host;
      const moving = first.emigrate(islandId)!;
      expect(moving).not.toBeNull();
      expect(moving.tick % 4).toBe(0);
      expect(first.islands.has(islandId)).toBe(false);
      released = first.emigrate(islandId) === null;
      // (Its port is of the rig's kind, ./portRig.ts: in process the `Universe` itself; over the mirror a SECOND mirror
      // with an endpoint of its own on the one directory, which is two workers' shape.)
      const second = new UniverseHost({
        universe: portOver(rg.u),
        terrain: first.terrain,
        recordOps: true,
        padDuties: false,
        // The vessels the directory holds outside islands are with the store: here, what the first host held of them.
        materialise: (rec) => {
          const at = first.vesselOf(rec.id);
          return at ? cloneVessel(at.vessel) : null;
        },
      });
      const h = second.immigrate(moving);
      expect(h.island.tick).toBe(moving.tick);
      expect(h.island.hash()).toBe(hashes[hashes.length - 1]!.split(' ')[1]);
      host = second;
      hosts = 2;
    }
    // The pilot lets go of the throttle half way, on whichever host holds the island.
    if (k === 60) expect(host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0 }), sasHold: null }).receipt?.accepted).toBe(true);
    rg.time.advance(100);
    host.run({ upMs: rg.time.upMs() });
    const h = host.islands.get(islandId)!;
    expect(h.island.tick % 4).toBe(0);
    hashes.push(`${h.island.tick} ${h.island.hash()}`);
  }
  const h = host.islands.get(islandId)!;
  expect(h.island.tick).toBe(rg.u.liveTick());
  return { hashes, hosts, released, members: h.island.members.map((m) => m.vessel.id), journalRows: host.journalOf(islandId).length, station: rg.u.vessel('station')!.status };
}

describe('migration by value', () => {
  it('an island encoded, let go by one host and restored in another goes on with the hash of the island that never moved, at every control tick: under thrust, with an admitted copy aboard, through a control change and the end of the burn', async () => {
    const stayed = await flight(null);
    const moved = await flight(3);
    expect(moved.hosts).toBe(2);
    expect(moved.released).toBe(true);
    expect(stayed.members).toEqual(['alpha', 'station']);
    expect(moved.members).toEqual(stayed.members);
    expect(moved.station).toBe(stayed.station);
    expect(moved.hashes.length).toBe(140);
    const first = moved.hashes.findIndex((h, i) => h !== stayed.hashes[i]);
    expect(first, `first slice at which the migrated island differs: ${first} (${moved.hashes[first]} / ${stayed.hashes[first]})`).toBe(-1);
    // It flew on: fourteen seconds of ticks, six of them under thrust, in the second host's journal from the move on.
    expect(Number(moved.hashes.at(-1)!.split(' ')[0])).toBe(Number(moved.hashes[0]!.split(' ')[0]) + 139 * 0.1 * TPS);
    expect(moved.journalRows).toBeGreaterThan(0);
    expect(moved.journalRows).toBeLessThan(stayed.journalRows);
  });
});
