/**
 * WHAT A HOST OF REAL ISLANDS WRITES AND WHAT ITS RESTORE COSTS, measured for server-persistence and the
 * capacity report (review 1, finding 3; hand-off "F3: the host", THE STORAGE CONTRACT). Bytes are those of a
 * write as text (`JSON.stringify`) plus its binary members as they are (a checkpoint's, a vessel's): what a
 * store is handed, before whatever it does to it. Times are of this machine while other jobs ran: the numbers
 * printed are the measurement, the assertions are bounds an order of magnitude away.
 */
import { describe, expect, it } from 'vitest';
import type { DirectoryWrite } from '@/core/contracts/universe';
import { v3 } from '@/core/math/vec3';
import { replayJournal } from '@/universe/host';
import { controls } from '../unit/sim-island/helpers';
import { circular, debris, rulesWith, TPS } from './fixtures';
import { report as say } from './hostRestore';
import { FERRY, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';

const RULES = rulesWith({ expiry: { sweepInterval: 3600 } });

/** The bytes of one write as a store is handed it. */
function bytesOf(w: DirectoryWrite): number {
  let binary = 0;
  const text = JSON.stringify(w, (_k, x: unknown) => {
    if (x instanceof Uint8Array) {
      binary += x.length;
      return '';
    }
    return x;
  });
  return text.length + binary;
}

const kindOf = (w: DirectoryWrite): string => (w.kind === 'row' ? `row ${w.table}${w.table === 'host' ? `/${w.key.split('/')[0]}` : ''}` : w.kind === 'journal' ? `journal ${w.row.kind}` : w.kind);

/** What the rig's store was handed from batch `from` on: batches, writes and bytes, by kind. */
function volume(rg: HostRig, from: number): { batches: number; writes: number; bytes: number; byKind: Map<string, { writes: number; bytes: number }> } {
  const out = { batches: 0, writes: 0, bytes: 0, byKind: new Map<string, { writes: number; bytes: number }>() };
  for (const b of rg.storage.batches.slice(from)) {
    out.batches++;
    for (const w of b.writes) {
      const n = bytesOf(w);
      out.writes++;
      out.bytes += n;
      const k = out.byKind.get(kindOf(w)) ?? { writes: 0, bytes: 0 };
      k.writes++;
      k.bytes += n;
      out.byKind.set(kindOf(w), k);
    }
  }
  return out;
}

/** The same batches as a store keeps them that puts every 250 ms of batches into one transaction and keeps the newest document of a key in it (journal rows and events are kept all). */
function compacted(rg: HostRig, from: number, windowMs = 250): { transactions: number; writes: number; bytes: number } {
  const out = { transactions: 0, writes: 0, bytes: 0 };
  let windowEnd = -Infinity;
  let newest = new Map<string, DirectoryWrite>();
  let kept: DirectoryWrite[] = [];
  const close = (): void => {
    const all = [...kept, ...newest.values()];
    if (all.length === 0) return;
    out.transactions++;
    out.writes += all.length;
    for (const w of all) out.bytes += bytesOf(w);
    newest = new Map();
    kept = [];
  };
  for (const b of rg.storage.batches.slice(from)) {
    if (b.upMs >= windowEnd) {
      close();
      windowEnd = b.upMs + windowMs;
    }
    for (const w of b.writes) {
      if (w.kind === 'row') newest.set(`${w.table}|${w.key}`, w);
      else if (w.kind === 'vessel') newest.set(`vessel|${w.row.vesselId}`, w);
      else if (w.kind === 'dyn') newest.set(`dyn|${w.vesselId}`, w);
      else if (w.kind === 'checkpoint') newest.set(`checkpoint|${w.checkpoint.islandId}`, w);
      else kept.push(w);
    }
  }
  close();
  return out;
}

const perSecond = (n: number, seconds: number): string => (n / seconds).toFixed(n / seconds < 10 ? 2 : 0);

function report(what: string, rg: HostRig, from: number, seconds: number): string {
  const v = volume(rg, from);
  const c = compacted(rg, from);
  const kinds = [...v.byKind].sort((a, b) => b[1].bytes - a[1].bytes).map(([k, n]) => `${k} ${perSecond(n.writes, seconds)}/s ${perSecond(n.bytes, seconds)} B/s`);
  return `${what}: raw ${perSecond(v.batches, seconds)} batches/s, ${perSecond(v.writes, seconds)} rows/s, ${(v.bytes / seconds / 1000).toFixed(2)} kB/s; one transaction per 250 ms keeping the newest of a key: ${perSecond(c.transactions, seconds)} tx/s, ${perSecond(c.writes, seconds)} rows/s, ${(c.bytes / seconds / 1000).toFixed(2)} kB/s. By kind (raw): ${kinds.join('; ')}`;
}

describe('what a host of real islands writes, and what restoring it costs (measured)', () => {
  it('one island coasting, burning and manoeuvring at docking range: rows and bytes per second; the journal tail of a minute and its replay', async () => {
    const lines: string[] = [];
    // COASTING: a capsule alone, nothing near it: the island goes on rails between the looks of formation.
    {
      const rg = await hostRig(RULES, { padDuties: false, recordOps: true });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      const { islandId } = rg.seat('ann', 'alpha');
      rg.run(5);
      rg.u.flush();
      const from = rg.storage.batches.length;
      rg.run(120);
      rg.u.flush();
      lines.push(report('COASTING, one pilot, 120 s', rg, from, 120));
      const stored = rg.storage.read()!;
      const tail = stored.islands.get(islandId)!;
      lines.push(`  its journal tail after the last checkpoint: ${tail.journal.length} rows`);
    }
    // BURNING: the engine runs: the island is stepped every tick, reported every control tick.
    {
      const rg = await hostRig(RULES, { padDuties: false, recordOps: true });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      const { islandId } = rg.seat('ann', 'alpha');
      rg.run(1);
      rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.2 }), sasHold: null });
      rg.run(1);
      rg.u.flush();
      const from = rg.storage.batches.length;
      rg.run(59);
      rg.u.flush();
      lines.push(report('BURNING, one pilot, 59 s', rg, from, 59));
      // The tail a restart replays when it comes just before the next checkpoint: a minute of burn.
      const stored = rg.storage.read()!;
      const s = stored.islands.get(islandId)!;
      const tailBytes = s.journal.reduce((n, r) => n + bytesOf({ kind: 'journal', row: r }), 0);
      const live = rg.host.islands.get(islandId)!.island;
      const t0 = performance.now();
      const replayed = replayJournal(rg.host.islandDeps, s.checkpoint!.bytes!, s.journal);
      const ms = performance.now() - t0;
      expect(replayed.hash()).toBe(live.hash());
      lines.push(`  its checkpoint ${s.checkpoint!.bytes!.length} B at tick +${s.checkpoint!.tick - rg.u.live.tick0}; the tail ${s.journal.length} rows, ${tailBytes} B, ${(live.tick - s.checkpoint!.tick) / TPS} s of flight; replayed to the live hash in ${ms.toFixed(1)} ms (${((ms * 1000) / (live.tick - s.checkpoint!.tick)).toFixed(1)} us a tick)`);
    }
    // DOCKING RANGE: two pilots in one island beside a station, thruster inputs from both at 2 Hz each.
    {
      const rg = await hostRig(RULES, { padDuties: false, recordOps: true });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      rg.ship('bravo', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
      rg.ship('station', 'sam', { x: 120, y: 60, z: 0 });
      const { islandId } = rg.seat('ann', 'alpha');
      rg.seat('bob', 'bravo');
      rg.run(2);
      for (const [who, id] of [['ann', 'alpha'], ['bob', 'bravo']] as const) rg.host.input(who, { kind: 'command', vesselId: id, command: { kind: 'rcs', on: true } });
      rg.run(1);
      rg.u.flush();
      const from = rg.storage.batches.length;
      const seconds = 60;
      for (let k = 0; k < seconds * 4; k++) {
        const who = k % 2 === 0 ? 'ann' : 'bob';
        const id = who === 'ann' ? 'alpha' : 'bravo';
        const push = (k >> 1) % 4;
        rg.host.input(who, { kind: 'controls', vesselId: id, controls: controls({ translate: { x: push === 0 ? 1 : push === 2 ? -1 : 0, y: 0, z: 0 } }), sasHold: null });
        rg.run(0.25);
      }
      rg.u.flush();
      lines.push(report(`DOCKING RANGE, two pilots and a station in one island (${rg.host.islands.get(islandId)?.island.members.length} members), 4 inputs a second, 60 s`, rg, from, seconds));
    }
    say(`host measure:\n${lines.join('\n')}`);
    expect(lines.length).toBe(5);
  }, 600_000);

  rule(
    'report.coasting',
    'AN ISLAND THAT COASTS WRITES AT ITS LOOKS, NOT AT TICKS: a pilot alone, coasting for a minute, is ONE rails advance and one document per look of formation (claim.neighbourRefresh), nothing between them, no checkpoint; the island stands where its last landing left it and a pilot\'s input brings it to its clock',
    async () => {
      const rg = await hostRig(RULES, { padDuties: false, recordOps: true });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      const { islandId, island } = rg.seat('ann', 'alpha');
      rg.run(12);
      rg.u.flush();
      const from = rg.storage.batches.length;
      const landings0 = island.counters.railsAdvances;
      rg.run(60);
      rg.u.flush();
      const v = volume(rg, from);
      const looks = Math.round(60 / rg.u.rules.claim.neighbourRefresh);
      // What is written in the minute: per look the journal's row of the one call that was made, and where the
      // directory holds the island (`look`). No live part of a row, nothing of what the host keeps beside the
      // island, no neighbour list, no checkpoint.
      expect([...v.byKind.keys()].sort()).toEqual(['journal advance', 'row look']);
      expect(v.byKind.get('journal advance')!.writes).toBe(looks);
      expect(v.byKind.get('row look')!.writes).toBe(looks);
      expect(v.batches).toBe(looks);
      expect(island.counters.railsAdvances - landings0).toBe(looks);
      expect(island.counters.steps).toBe(0);
      // It rests: it stands at its last landing, behind its clock by less than a look, and is not behind (U18).
      const lag = rg.u.liveTick() - island.tick;
      expect(lag).toBeGreaterThanOrEqual(0);
      expect(lag).toBeLessThanOrEqual(rg.u.rules.claim.neighbourRefresh * TPS);
      expect(rg.host.islands.get(islandId)!.behind).toBe(false);
      expect(rg.u.pilots.get('ann')!.clockId).toBe('live');
      // A restart replays those calls: the island of the store is the island.
      const stored = rg.storage.read()!.islands.get(islandId)!;
      expect(stored.journal.filter((r) => r.kind === 'advance').length).toBeGreaterThanOrEqual(looks);
      expect(replayJournal(rg.host.islandDeps, stored.checkpoint!.bytes!, stored.journal).hash()).toBe(island.hash());
      // AN INPUT brings it to its clock's tick first: it is applied at the tick it is given at, and the island is stepped from there.
      rg.run(3.3);
      const now = rg.u.liveTick();
      expect(island.tick).toBeLessThan(now);
      const a = rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.2 }), sasHold: null });
      expect(a.acceptance.accepted).toBe(true);
      expect(a.receipt!.appliedTick).toBe(now);
      expect(island.tick).toBe(now);
      rg.run(1);
      expect(island.tick).toBe(rg.u.liveTick());
      expect(island.counters.steps).toBe(TPS);
      rg.host.dispose();
    },
    120_000,
  );

  it('A LOBBY OF 40 PILOTS, each an island of its own, idle (all coasting) and busy (all burning): rows and bytes a second IN TOTAL; the idle lobby is under 10 rows and 2 kB a second', async () => {
    const lines: string[] = [];
    for (const busy of [false, true]) {
      const rg = await hostRig(RULES, { padDuties: false, recordOps: true });
      for (let k = 0; k < 40; k++) {
        rg.ship(`p${k}`, `pilot${k}`, { x: 0, y: 30_000 * (k - 20), z: 0 }, v3.zero(), FERRY);
        rg.seat(`pilot${k}`, `p${k}`);
      }
      rg.run(2);
      if (busy) for (let k = 0; k < 40; k++) rg.host.input(`pilot${k}`, { kind: 'controls', vesselId: `p${k}`, controls: controls({ throttle: 0.2 }), sasHold: null });
      rg.run(busy ? 1 : 12);
      rg.u.flush();
      const from = rg.storage.batches.length;
      const seconds = busy ? 20 : 120;
      rg.run(seconds);
      rg.u.flush();
      expect(rg.host.islands.size).toBe(40);
      lines.push(report(`A LOBBY OF 40, ${busy ? 'BUSY (all burning)' : 'IDLE (all coasting)'}, ${seconds} s`, rg, from, seconds));
      const v = volume(rg, from);
      if (!busy) {
        expect(v.writes / seconds).toBeLessThan(10);
        expect(v.bytes / seconds).toBeLessThan(2000);
      }
      rg.host.dispose();
    }
    say(`host measure, a lobby of 40:\n${lines.join('\n')}`);
  }, 900_000);

  it('the checkpoint of an island of 1, 8 and 64 members: bytes, the time to write and to read one', async () => {
    const lines: string[] = [];
    for (const members of [1, 8, 64]) {
      const rg = await hostRig(RULES, { padDuties: false });
      rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
      // The others are parked ships of the same owner inside the join distance: copies of her island, each a member.
      for (let k = 1; k < members; k++) rg.ship(`ship-${k}`, 'ann', { x: 60 * ((k % 8) - 4), y: 60 * (Math.floor(k / 8) - 4) + 30, z: 25 * (k % 3) });
      const { islandId } = rg.seat('ann', 'alpha');
      rg.run(3);
      const island = rg.host.islands.get(islandId)!.island;
      expect(island.members.length).toBe(members);
      const t0 = performance.now();
      let bytes = island.encode();
      for (let k = 0; k < 9; k++) bytes = island.encode();
      const encodeMs = (performance.now() - t0) / 10;
      const t1 = performance.now();
      for (let k = 0; k < 10; k++) replayJournal(rg.host.islandDeps, bytes, []);
      const decodeMs = (performance.now() - t1) / 10;
      lines.push(`${members} members: ${bytes.length} B (${Math.round(bytes.length / members)} B a member); written in ${encodeMs.toFixed(2)} ms, read in ${decodeMs.toFixed(2)} ms`);
      rg.host.dispose();
    }
    say(`host measure, the checkpoint of an island:\n${lines.join('\n')}`);
    expect(lines.length).toBe(3);
  }, 600_000);

  it('restore: 1,000 islands over a directory of 50,000 passive rows; and what a vessel the host holds by value costs', async () => {
    // (Rules that let 50,000 rows nobody owns stand: the default keeps 5,000 about one body.)
    const rg = await hostRig(rulesWith({ expiry: { sweepInterval: 3600, unownedPerSoi: 100_000, lobbyObjectCap: 200_000 } }), { padDuties: false });
    const u = rg.u;
    // 50,000 passive rows the directory holds alone (parked ships and debris whose vessels are with the store: the host holds none of them).
    for (let k = 0; k < 50_000; k++) debris(rg, `d${k}`, circular(rg.mu, 7_000_000 + (k % 500) * 2000, 0.3 + (k % 7) * 0.05, (k % 360) * 0.017, k * 0.001), u.liveTick(), null, null);
    u.flush();
    // 1,000 islands: a pilot each in a capsule, 30 km apart along the orbit.
    const t0 = performance.now();
    for (let k = 0; k < 1000; k++) {
      rg.ship(`p${k}`, `pilot${k}`, { x: 0, y: 30_000 * (k - 500), z: 0 });
      rg.seat(`pilot${k}`, `p${k}`);
    }
    const madeMs = performance.now() - t0;
    rg.run(0.5);
    u.flush();
    const stored = rg.storage.read()!;
    const sizes = { islands: stored.islands.size, journal: [...stored.islands.values()].reduce((n, s) => n + s.journal.length, 0), checkpoints: [...stored.islands.values()].reduce((n, s) => n + (s.checkpoint?.bytes?.length ?? 0), 0), dyn: stored.dyn.size, rows: stored.vessels.size };
    const hashes = new Map([...rg.host.islands].map(([id, h]) => [id, h.island.hash()]));
    const t1 = performance.now();
    await rg.restore(stored);
    const restoreMs = performance.now() - t1;
    expect(rg.host.islands.size).toBe(1000);
    for (const [id, h] of rg.host.islands) expect(h.island.hash(), id).toBe(hashes.get(id));
    say(`host measure, restore: ${sizes.rows} vessel rows, ${sizes.islands} islands (${sizes.checkpoints} B of checkpoints, ${sizes.journal} journal rows in their tails), ${sizes.dyn} vessels held by value outside islands: the directory and the host restored in ${restoreMs.toFixed(0)} ms (the 1,000 islands had been made in ${madeMs.toFixed(0)} ms)`);
    // A vessel the host holds by value outside an island: what its `dyn` and its `far` document weigh, and the time to make 500 of them again.
    const rg2 = await hostRig(RULES, { padDuties: false });
    for (let k = 0; k < 500; k++) rg2.ship(`s${k}`, null, { x: 0, y: 5000 * (k + 1), z: 0 });
    rg2.u.flush();
    const held = rg2.storage.read()!;
    const dynBytes = [...held.dyn.values()].reduce((n, b) => n + b.length, 0);
    const farBytes = [...held.rows.get('far')!.values()].reduce((n: number, d) => n + JSON.stringify(d).length, 0);
    const t2 = performance.now();
    await rg2.restore(held);
    const farMs = performance.now() - t2;
    expect(rg2.host.far('live').objects.length).toBe(500);
    say(`host measure, a vessel held by value outside an island (a capsule): dyn ${Math.round(dynBytes / 500)} B, far document ${Math.round(farBytes / 500)} B; 500 of them (and their rows) restored in ${farMs.toFixed(0)} ms (${(farMs / 500).toFixed(2)} ms each)`);
    expect(restoreMs).toBeLessThan(120_000);
  }, 900_000);
});
