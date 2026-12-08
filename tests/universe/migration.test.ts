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
        // (Of the rig's kind: a shared host hands an island only to a shared one, `MigratingIsland.cut`.)
        shared: rg.shared,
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

  /** A pilot who moves the throttle in every slice, each sample stamped six ticks ahead (it waits in the island's queue); the island migrates after `migrateAfter` seconds. */
  async function levers(migrateAfter: number | null): Promise<{ hashes: string[]; seqs: number[]; fates: string[]; carried: [string, number][] | null }> {
    const rg = await hostRig(undefined, { recordOps: true, padDuties: false });
    rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
    const islandId = rg.seat('ann', 'alpha').islandId;
    let host = rg.host;
    const hashes: string[] = [];
    const seqs: number[] = [];
    const fates: string[] = [];
    let carried: [string, number][] | null = null;
    for (let k = 0; k < 80; k++) {
      if (migrateAfter !== null && k === migrateAfter * 10) {
        const first = host;
        const moving = first.emigrate(islandId)!;
        carried = moving.inputSeqs ?? null;
        const second = new UniverseHost({
          universe: portOver(rg.u),
          terrain: first.terrain,
          recordOps: true,
          padDuties: false,
          shared: rg.shared,
          materialise: (rec) => {
            const at = first.vesselOf(rec.id);
            return at ? cloneVessel(at.vessel) : null;
          },
        });
        second.immigrate(moving);
        host = second;
      }
      const h = host.islands.get(islandId)!;
      const answer = host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.2 + 0.1 * (k % 5) }), sasHold: null }, h.island.tick + 6);
      seqs.push(answer.seq);
      fates.push(answer.fate ?? 'none');
      rg.time.advance(100);
      host.run({ upMs: rg.time.upMs() });
      hashes.push(`${h.island.tick} ${host.islands.get(islandId)!.island.hash()}`);
    }
    return { hashes, seqs, fates, carried };
  }

  it('a migrated island numbers its pilot\'s inputs on from the sending host\'s (request universe-directory-25): levers stamped ahead in every slice, before and after the move, and the island has the hash of the one that never moved at every slice; no number is issued twice', async () => {
    const stayed = await levers(null);
    const moved = await levers(3);
    expect(stayed.fates.every((f) => f === 'queued')).toBe(true);
    expect(moved.fates).toEqual(stayed.fates);
    // The sending host had numbered thirty inputs of the pilot: the receiving host is handed that, and goes on at 31.
    expect(moved.carried).toEqual([['ann', 30]]);
    expect(moved.seqs).toEqual(stayed.seqs);
    expect(moved.seqs).toEqual(Array.from({ length: 80 }, (_, k) => k + 1));
    const first = moved.hashes.findIndex((h, i) => h !== stayed.hashes[i]);
    expect(first, `first slice at which the migrated island differs: ${first} (${moved.hashes[first]} / ${stayed.hashes[first]})`).toBe(-1);
  });
});
