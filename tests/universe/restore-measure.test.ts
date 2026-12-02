/**
 * WHAT THE DIRECTORY WRITES AND WHAT A RESTART COSTS, MEASURED (review 1, finding 3; for server-persistence:
 * hand-off, "the storage contract"). Rows and bytes per kind of decision, the batch rate of a busy lobby, the
 * time of a sweep's batch, the time to read a store and to restore 50,000 passive rows with 1,000 islands.
 *
 * Bytes are the JSON of a write (what a store that keeps documents holds); times are of this machine, under
 * whatever else runs on it: the assertions are loose bounds, the numbers are printed (and appended to the
 * file `MEASURE_OUT` names).
 */
import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DirectoryWrite } from '@/core/contracts/universe';
import { ManualTime, MemoryStorage } from '@/universe/memory';
import type { Batch } from '@/universe/stored';
import { restoreUniverse } from '@/universe/universe';
import { TPS, at, circular, coast, craft, fly, heavyCrowd, heavyRequest, rig, rulesWith, ship, type Rig } from './fixtures';
import { stateDiff } from './restore-audit';

const say = (line: string): void => {
  console.log(line);
  if (process.env.MEASURE_OUT) appendFileSync(process.env.MEASURE_OUT, `${line}\n`);
};

const kindOf = (w: DirectoryWrite): string => (w.kind === 'row' ? `row ${w.table}` : w.kind);

interface Tally {
  batches: number;
  writes: number;
  bytes: number;
  byKind: Map<string, { n: number; bytes: number }>;
}

function tally(batches: readonly Batch[]): Tally {
  const out: Tally = { batches: batches.length, writes: 0, bytes: 0, byKind: new Map() };
  for (const b of batches) {
    for (const w of b.writes) {
      const bytes = JSON.stringify(w).length;
      out.writes++;
      out.bytes += bytes;
      const k = out.byKind.get(kindOf(w)) ?? { n: 0, bytes: 0 };
      k.n++;
      k.bytes += bytes;
      out.byKind.set(kindOf(w), k);
    }
  }
  return out;
}

const show = (t: Tally): string => `${t.batches} batch(es), ${t.writes} writes, ${t.bytes} B: ` + [...t.byKind].sort((a, b) => b[1].bytes - a[1].bytes).map(([k, v]) => `${k} ${v.n} (${v.bytes} B)`).join(', ');

/** What one decision writes: the batches from a flushed state to the state after it was decided and told. */
function decision(rg: Rig, decide: () => void): Tally {
  rg.u.drainEffects();
  rg.u.flush();
  const from = rg.storage.batches.length;
  decide();
  rg.u.drainEffects();
  rg.u.flush();
  return tally(rg.storage.batches.slice(from));
}

/** Report an island of the model at the tick of its clock, its vessels where their coasts put them (what a host says at every control tick). */
function report(rg: Rig, islandId: string): void {
  const island = rg.u.islands.get(islandId)!;
  const tick = rg.u.tickOf(rg.u.clocks.get(island.clockId)!);
  const reports = [...island.vessels].map((id) => {
    const rec = rg.u.vessels.get(id)!;
    return at(id, rec.bodyId, coast(rg, { r: { x: rec.x, y: rec.y, z: rec.z }, v: { x: rec.vx, y: rec.vy, z: rec.vz } }, rec.headTick, tick));
  });
  rg.u.report(island.id, island.epoch, tick, reports);
}

describe('what the directory writes, and what a restart costs (review 1, finding 3)', () => {
  it('rows and bytes per kind of decision: a spawn, a queued request, an input, a rate request, a report of an island', async () => {
    const rg = await rig();
    for (const who of ['ann', 'bob']) {
      rg.u.connect(who);
      ship(rg, `${who}-ship`, who, circular(rg.mu, who === 'ann' ? 7_000_000 : 9_000_000, 0.4));
    }
    const flown = fly(rg, 'ann', 'ann-ship');
    fly(rg, 'bob', 'bob-ship');
    const crowd = heavyCrowd(rg, 'cat');
    say(`a spawn that is seated: ${show(decision(rg, () => { rg.u.connect('dan'); const light = { vehicleId: 'x', name: 'L', site: crowd.siteId, pad: crowd.pads[0]!, slot: { kind: 'live' as const } }; rg.u.spawn('dan', 1, light, { vehicleId: 'light-test', massKg: 40_000, diameter: 2, radius: 12, command: true }); }))}`);
    say(`a launch request that waits: ${show(decision(rg, () => void heavyRequest(rg, 'eve', crowd, 2)))}`);
    rg.wait(0.5);
    say(`a control input (the directory's part; the island's journal row is its host's): ${show(decision(rg, () => rg.u.noteInput('ann', rg.u.liveTick())))}`);
    rg.wait(1 / 30);
    say(`a report of an island of one vessel (every control tick): ${show(decision(rg, () => report(rg, flown.islandId!)))}`);
    say(`a rate request (100x: a private clock, a screening): ${show(decision(rg, () => void rg.u.timeRequest('bob', rg.u.liveTick(), { kind: 'setRate', warpIndex: 5 })))}`);
    say(`a session connects: ${show(decision(rg, () => void rg.u.connect('fay')))}`);
    say(`a socket is lost: ${show(decision(rg, () => rg.u.socketLost('fay')))}`);
    expect(rg.storage.batches.length).toBeGreaterThan(5);
  });

  it('a minute of a busy lobby (40 pilots, each in an island that reports 30 times a second and gives 2 inputs a second; a rate request each every 30 s; a launch every 10 s): the batch rate, rows and bytes', async () => {
    const rg = await rig(rulesWith({ pads: { meanCycle: 60, safingTime: 5 } }));
    const pilots = Array.from({ length: 40 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    pilots.forEach((who, i) => {
      rg.u.connect(who);
      ship(rg, `s-${who}`, who, circular(rg.mu, 6_900_000 + i * 60_000, 0.3 + i * 0.01, i * 0.1));
      fly(rg, who, `s-${who}`);
    });
    const crowd = heavyCrowd(rg, 'launcher');
    rg.u.drainEffects();
    rg.u.flush();
    const from = rg.storage.batches.length;
    let flushMs = 0;
    const started = performance.now();
    const seconds = 60;
    for (let step = 0; step < seconds * 30; step++) {
      rg.time.advance(step % 3 === 0 ? 34 : 33);
      rg.u.run();
      for (const [i, who] of pilots.entries()) {
        if ((step + i) % 15 === 0) rg.u.noteInput(who, rg.u.liveTick());
        if ((step + i * 22) % 900 === 450) rg.u.timeRequest(who, rg.u.liveTick(), { kind: 'setRate', warpIndex: step % 1800 < 900 ? 1 : 0 });
        // (One batch per island and control tick, as `UniverseHost` writes them. A rate request puts the vessel on a clock, and in an island, of its own.)
        const island = rg.u.islandOf(`s-${who}`);
        if (island) report(rg, island.id);
        rg.u.drainEffects();
        const t = performance.now();
        rg.u.flush();
        flushMs += performance.now() - t;
      }
      if (step % 300 === 150) heavyRequest(rg, `q${step}`, crowd, step);
      if (step % 30 === 0) rg.u.sweepIfDue();
    }
    const took = performance.now() - started;
    const t = tally(rg.storage.batches.slice(from));
    say(`a minute of a busy lobby of 40 pilots: ${show(t)}`);
    say(`  per second: ${(t.batches / seconds).toFixed(0)} batches, ${(t.writes / seconds).toFixed(0)} writes, ${(t.bytes / seconds / 1000).toFixed(1)} kB; per pilot and second ${(t.bytes / seconds / 40).toFixed(0)} B; AN HOUR: ${(t.bytes * 60 / 1e6).toFixed(0)} MB, ${(t.writes * 60 / 1000).toFixed(0)} thousand writes in ${(t.batches * 60 / 1000).toFixed(0)} thousand batches. Making the batches took ${flushMs.toFixed(0)} ms of the minute's ${took.toFixed(0)} ms of directory work (${(flushMs / t.batches * 1000).toFixed(1)} us a batch)`);
    // (A store that keeps the newest document of a key per transaction of 250 ms writes at most 4 `look` and 4 `mirror` documents per island and second.)
    const perReport = (t.byKind.get('row look')?.bytes ?? 0) + (t.byKind.get('row mirror')?.bytes ?? 0);
    say(`  of which what an island reports (look and mirror, 30 a second each): ${(perReport / seconds / 1000).toFixed(1)} kB/s; at 4 a second each (the newest of a key per 250 ms transaction): ${(perReport / seconds / 1000 * 4 / 30).toFixed(1)} kB/s`);
    expect(t.batches).toBeGreaterThan(seconds * 30 * 30);
  }, 300_000);

  it('a sweep over 50,000 rows, and a restart with 50,000 passive rows and 1,000 islands: what is written, how long the store is read and the directory restored', async () => {
    const rg = await rig(rulesWith({ expiry: { sweepInterval: 60 } }));
    const rows = 50_000;
    const flying = 1_000;
    const built = performance.now();
    let seed = 12345;
    const next = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    for (let i = 0; i < rows; i++) {
      const s = circular(rg.mu, 7_000_000 + next() * 3_000_000, next() * Math.PI, next() * 6.28, next() * 6.28);
      // (Parked ships of 2,000 owners who were here a moment ago: nothing of them is due for 14 days.)
      rg.u.addPassive({ id: `d${i}`, kind: 'ship', crafts: [craft(`d${i}`, `owner${i % 2000}`, { command: true })], tick: rg.u.liveTick(), bodyId: rg.earth, landed: false, r: s.r, v: s.v, radius: 2, massKg: 400 }, null);
      if (i % 1000 === 999) {
        rg.u.drainEffects();
        rg.u.flush();
      }
    }
    for (let i = 0; i < flying; i++) {
      const who = `pilot${i}`;
      rg.u.connect(who);
      ship(rg, `f${i}`, who, circular(rg.mu, 12_000_000 + i * 20_000, 0.2, i * 0.006));
      fly(rg, who, `f${i}`);
      if (i % 100 === 99) {
        rg.u.drainEffects();
        rg.u.flush();
      }
    }
    rg.u.drainEffects();
    rg.u.flush();
    say(`built ${rows} passive rows and ${flying} islands in ${(performance.now() - built).toFixed(0)} ms; the store took ${show(tally(rg.storage.batches))}`);
    expect(rg.u.islands.size).toBe(flying);

    // The sweep: the first one after the rows were made gives every row its date; the next one finds nothing to do.
    rg.wait(61);
    let t0 = performance.now();
    const first = decision(rg, () => void rg.u.sweep());
    say(`the first sweep over ${rows + flying} rows (every row gets its removal date): ${(performance.now() - t0).toFixed(0)} ms with its batch; ${show(first)}`);
    rg.wait(61);
    t0 = performance.now();
    const second = decision(rg, () => void rg.u.sweep());
    say(`the next sweep (nothing is due; ${flying} accounts are in session): ${(performance.now() - t0).toFixed(0)} ms with its batch; ${show(second)}`);

    // The restart.
    t0 = performance.now();
    const stored = rg.storage.read()!;
    const readMs = performance.now() - t0;
    t0 = performance.now();
    const time = new ManualTime(rg.time.upMs(), rg.time.wallMs());
    const back = restoreUniverse({ defs: rg.defs, system: rg.system, rules: rg.u.rules, time, storage: new MemoryStorage(Infinity, stored), epochTick: 0 }, stored);
    const restoreMs = performance.now() - t0;
    let documents = 0;
    let documentBytes = 0;
    for (const table of stored.rows.values()) for (const doc of table.values()) {
      documents++;
      documentBytes += JSON.stringify(doc).length;
    }
    let rowBytes = 0;
    for (const row of stored.vessels.values()) rowBytes += JSON.stringify(row).length;
    say(`THE RESTART with ${stored.vessels.size} vessel rows (${(rowBytes / 1e6).toFixed(1)} MB as JSON, ${(rowBytes / stored.vessels.size).toFixed(0)} B a row), ${back.islands.size} islands, ${back.accounts.size} accounts, ${back.pilots.size} sessions, ${documents} documents (${(documentBytes / 1e6).toFixed(2)} MB): the in-process store is copied in ${readMs.toFixed(0)} ms, THE DIRECTORY IS RESTORED IN ${restoreMs.toFixed(0)} ms (${(restoreMs / stored.vessels.size * 1000).toFixed(1)} us a row)`);
    t0 = performance.now();
    expect(stateDiff(rg.u, back)).toEqual([]);
    say(`  and it is the directory that was killed, member by member (compared in ${(performance.now() - t0).toFixed(0)} ms)`);
    expect(back.passiveCount).toBe(rg.u.passiveCount);
    expect(restoreMs).toBeLessThan(20_000);
    // It goes on: a sweep of the restored directory decides what the other decides.
    time.advance(61_000);
    rg.wait(61);
    expect(back.sweep()).toEqual(rg.u.sweep());
  }, 600_000);
});
