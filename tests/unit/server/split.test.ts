/**
 * THE SHARD ON TWO THREADS AGAINST THE SHARD IN ONE ISOLATE (server/shard/split.ts; the directory seam's stage 5
 * with the sessions on it): the ONE `Universe` on this thread with the directory's half of the shard, the join
 * of every session's stream and the frames; the shard's core with its host, its islands and the sessions'
 * `IslandStream` in a worker thread, behind a mirror and the door.
 *
 *   ONE INPUT LOG BOTH WAYS   the flight log of `./flightLog.ts` (two pilots under thrust with moving levers, a
 *                             seat left and a socket lost, a resync, the documents, seeds, a migration, a freeze
 *                             and a thaw, a drain, a restart from the store, the flight going on) flown on the
 *                             core in one isolate and on the two threads: EVERY WORD THE SHARD SAYS IS THE SAME,
 *                             IN ORDER AND TO THE BYTE: the batches for the store, every frame of every session,
 *                             every acknowledgement, the islands' ticks and hashes three times a second, the
 *                             drained and the restored island. The first word that differs is named.
 *   WHAT THE SEAM CARRIES     how many exchanges of the mirror and calls of the door a pass makes, and what a
 *                             pass takes both ways (printed; no line of time is asserted).
 *
 * The worker runs the sources under tsx; the ground is the flat stand-in. The numbers are written to
 * out/scratch/server-persistence/split.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FromShard, IslandLine, Seed } from '../../../server/link/messages';
import { firstDifference, flyLog, recordOf } from './flightLog';
import { makeRig, type Rig } from './rig';

const report: Record<string, unknown> = { where: 'the unit rig: one process, the directory on the test thread, the shard\'s core in a worker thread under tsx; the flat stand-in for ground; the rig\'s clock' };
function keep(): void {
  const dir = process.env.SP_SCRATCH_DIR ?? path.join(process.cwd(), 'out', 'scratch', 'server-persistence');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'split.json'), `${JSON.stringify(report, null, 1)}\n`);
}

describe('the shard on two threads: the universe and the join on this thread, the core with its islands in a worker', () => {
  it('ONE INPUT LOG BOTH WAYS: every word the shard says, the batches, every session\'s frames, the islands\' ticks and hashes, the same to the byte as one isolate', async () => {
    const tOne = performance.now();
    const one = await flyLog(await makeRig(null, { rules: 'default', shape: 'one' }));
    const oneMs = performance.now() - tOne;
    const tSplit = performance.now();
    const first = await makeRig(null, { rules: 'default', shape: 'split' });
    expect(first.shape).toBe('split');
    const split = await flyLog(first);
    const splitMs = performance.now() - tSplit;

    const a = recordOf(one.rigs);
    const b = recordOf(split.rigs);
    // The flight is a flight: both islands under thrust, a drain, a restore, and frames to five sessions.
    expect(a.counts.server).toBeGreaterThan(400);
    // (A batch for every pass in which something flew or was decided: how many more a session's own pass leaves is the universe's, request universe-directory-31 item 2.)
    expect(a.counts.batch).toBeGreaterThan(300);
    expect(a.counts.ack).toBeGreaterThan(250);
    expect(Object.keys(a.sessions).sort()).toEqual(['0/1', '0/2', '0/3', '1/11', '1/12']);
    expect(one.frozen.islands.length).toBeGreaterThan(0);
    expect(one.ready.islands.map((i) => [i.islandId, i.tick, i.hash])).toEqual(one.frozen.islands.map((i) => [i.islandId, i.tick, i.hash]));

    // TO THE BYTE: no word differs (the first one that does is said whole, both ways), and so not one session's message.
    const differs = firstDifference(a, b);
    const seam = split.rigs.map((r) => r.seam!);
    const passes = seam.reduce((n, s) => n + s.passes, 0);
    report.comparison = {
      words: a.lines.length,
      counts: a.counts,
      digest: { oneIsolate: a.digest, twoThreads: b.digest },
      firstWordThatDiffers: differs,
      sessions: Object.fromEntries(Object.entries(a.sessions).map(([k, v]) => [k, v.length])),
      drained: one.frozen.islands.map((i) => [i.islandId, i.tick, i.hash]),
      // (`told`: the exchanges by which the worker's stream handed on an effect the directory decided for a session: one an effect, not one a tick.)
      seam: { passes, exchanges: seam.reduce((n, s) => n + s.exchanges, 0), told: seam.reduce((n, s) => n + s.told, 0), doorCalls: seam.reduce((n, s) => n + s.doorCalls, 0), exchangesPerPass: seam.reduce((n, s) => n + s.exchanges, 0) / passes, doorCallsPerPass: seam.reduce((n, s) => n + s.doorCalls, 0) / passes },
      wallMs: { oneIsolate: oneMs, twoThreads: splitMs, note: 'the whole flight with its rigs\' starts (two worker threads under tsx in the second)' },
    };
    keep();
    // (Two flights that differ are kept whole, word for word, for whoever looks for the cause.)
    if (differs) {
      const dir = process.env.SP_SCRATCH_DIR ?? path.join(process.cwd(), 'out', 'scratch', 'server-persistence');
      fs.writeFileSync(path.join(dir, 'split-words-one.txt'), `${a.lines.join('\n')}\n`);
      fs.writeFileSync(path.join(dir, 'split-words-two.txt'), `${b.lines.join('\n')}\n`);
    }
    console.log(`the shard on two threads, one input log both ways: ${JSON.stringify(report.comparison)}`);
    expect(differs, 'the first word the two shards say differently').toBeNull();
    expect(b.lines.length).toBe(a.lines.length);
    expect(b.digest).toBe(a.digest);
    for (const [session, list] of Object.entries(a.sessions)) expect(b.sessions[session], `the messages of session ${session}`).toEqual(list);
    // The same island was drained and the same restored, tick and hash.
    expect(split.frozen.islands).toEqual(one.frozen.islands);
    expect(split.ready.islands).toEqual(one.ready.islands);
    // And the two stores hold the same universe when the flights end (the reference rules of the storage contract over the same batches).
    expect(split.rigs[1]!.stored.seq).toBe(one.rigs[1]!.stored.seq);
    expect([...split.rigs[1]!.stored.vessels.keys()].sort()).toEqual([...one.rigs[1]!.stored.vessels.keys()].sort());
    // (And the two logs: what a shard writes of its own work, line for line.)
    expect(split.rigs.map((r) => r.logged)).toEqual(one.rigs.map((r) => r.logged));
  }, 600_000);

  /**
   * A WORKER KILLED UNDER ITS DIRECTORY (15.4: "a worker dies, the directory survives"), to the universe's rule for
   * a host that is gone AS FAR AS THE SERVER CAN SAY IT TODAY (server/shard/gone.ts says what stands in for the
   * rule's two calls): the directory, its clocks and its sessions stand; the dead isolate's islands are named;
   * another isolate restores them from the store and the sessions are its to tell.
   */
  const SEAT = { vehicleId: 'meridian-lunar', site: 'ka-lae', pad: 'lc-1' };
  const LEAD = 18;
  interface Killed {
    /** The island's hash at every tick a pass left it at. */
    hashes: Map<number, string>;
    acked: number[];
    dropped: number[];
    sent: number;
    enters: number;
    tookOver: Extract<FromShard, { t: 'tookOver' }> | null;
    before: IslandLine | null;
    gone: Awaited<ReturnType<Rig['kill']>> | null;
    killWallMs: number;
    said: Record<string, number>;
    logged: Record<string, unknown>[];
  }
  /**
   * A pilot lifts off and flies `passes` passes with a lever sample each (the island's line is asked BEFORE each
   * sample: every line is an island as a pass left it). Before pass `at` the island's line is taken (`before`);
   * then the worker is ended, between two passes or with the pass of that sample under way, and another takes
   * over; or never (the flight the others are held against, with the same passes).
   */
  async function flight(how: 'never' | 'between' | 'midPass', at = 120, passes = 240): Promise<Killed> {
    const a = await makeRig(null, { rules: 'default', shape: 'split' });
    const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
    const pass = async (): Promise<void> => {
      await a.run(1 / 30 - 0.001);
      await settled();
    };
    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
    for (let n = 0; n < 6; n++) await pass();
    a.client(1, { type: 'spawn', reqId: 1, request: { ...SEAT, slot: { kind: 'live' }, name: 'Killed' } });
    for (let n = 0; n < 30; n++) await pass();
    const t0 = await a.liveTick();
    const out: Killed = { hashes: new Map(), acked: [], dropped: [], sent: 0, enters: 0, tookOver: null, before: null, gone: null, killWallMs: 0, said: {}, logged: a.logged };
    let asked = 1000;
    a.client(1, { type: 'command', cmdId: 7, tick: t0 + LEAD, command: { kind: 'sas', on: true } }, { type: 'command', cmdId: 8, tick: t0 + LEAD, command: { kind: 'stage' } });
    const sample = (k: number): void => {
      a.tell({ t: 'ask', id: ++asked, what: 'islands' });
      a.client(1, { type: 'input', samples: [{ seq: ++out.sent, applyTick: t0 + LEAD + 4 * k, sasHold: null, throttle: 255, pitch: -(k % 4), yaw: k % 7 === 0 ? 2 : 0, roll: 0, tx: 0, ty: 0, tz: 0 }] });
    };
    for (let k = 0; k < passes; k++) {
      if (k === at) {
        // (Asked twice: the pass that answers the first question brings the island to the clock, the second finds it standing there.)
        await a.islands();
        out.before = (await a.islands())[0] ?? null;
        await settled();
        if (how !== 'never') {
          // (With a pass under way: the pass that carries this sample is the one the thread ends in.)
          if (how === 'midPass') sample(k);
          const t = performance.now();
          out.gone = await a.kill({ midPass: how === 'midPass' });
          out.killWallMs = performance.now() - t;
          out.tookOver = a.last('tookOver') ?? null;
          await settled();
          if (how === 'midPass') {
            // (The pass that ended with its thread was this sample's: the clock goes on by its control tick.)
            await a.jump(1 / 30);
            await settled();
            continue;
          }
        }
      }
      sample(k);
      await pass();
    }
    // (The last samples' acknowledgements wait for their batch: a few passes more.)
    for (let n = 0; n < 8; n++) await pass();
    for (const m of a.said) {
      out.said[m.t] = (out.said[m.t] ?? 0) + 1;
      if (m.t === 'ack') out.acked.push(m.seq);
      if (m.t === 'drop') out.dropped.push(m.seq);
      // (The FIRST line seen at a tick: the island as the pass that brought it there left it. A line asked again at
      // the same tick, after a sample was queued for a later one, is the same island with another queue.)
      if (m.t === 'answer' && Array.isArray(m.data)) for (const line of m.data as IslandLine[]) if (!out.hashes.has(line.tick)) out.hashes.set(line.tick, line.hash);
    }
    out.enters = (a.messages.get(1) ?? []).filter((m) => m.type === 'islandEnter').length;
    return out;
  }

  it('A WORKER KILLED BETWEEN TWO PASSES: another isolate takes the island from the store at the tick and hash it stood at; the session keeps its socket and is sent the island whole; no acknowledged input is lost; AND THE FLIGHT GOES ON AS THE FLIGHT THAT WAS NEVER KILLED, hash for hash', async () => {
    const never = await flight('never');
    const killed = await flight('between');
    // The flight that was never killed is a flight under thrust, every sample acknowledged.
    expect(never.hashes.size).toBeGreaterThan(200);
    expect(never.acked.length).toBe(never.sent);
    expect(never.enters).toBe(1);
    // THE DIRECTORY STOOD: the island was named, the session kept (no socket lost, nothing opened again).
    expect(killed.gone).toEqual({ islands: ['i1'], sessions: [{ session: 1, accountId: 'acc-1', token: 'tok-1' }], frozen: null });
    expect(killed.said.opened).toBe(1);
    expect(killed.said.tookOver).toBe(1);
    // THE ISLAND IS BACK AT THE TICK AND HASH IT STOOD AT WHEN THE WORKER WAS ENDED (every pass's rows were with the
    // directory, and the store has what the directory made), which is the hash that tick has in the flight never killed.
    const restored = killed.tookOver!.islands;
    expect(restored).toHaveLength(1);
    expect({ tick: restored[0]!.tick, hash: restored[0]!.hash }).toEqual({ tick: killed.before!.tick, hash: killed.before!.hash });
    expect(never.hashes.get(restored[0]!.tick)).toBe(restored[0]!.hash);
    expect(killed.tookOver!.restoredInexact).toEqual([]);
    // THE SESSION IS SENT ITS ISLAND WHOLE, ONCE MORE (the stream that knew what its replica held is gone with the host).
    expect(killed.enters).toBe(2);
    // NO ACKNOWLEDGED INPUT IS LOST, and none is dropped: every sample is acknowledged in both flights.
    expect(killed.dropped).toEqual([]);
    expect(killed.acked.length).toBe(killed.sent);
    // AND THE FLIGHT GOES ON AS THE ONE THAT WAS NEVER KILLED: every tick both flights saw has one hash (the rig's
    // clock did not move over the kill: an outage is another case).
    let compared = 0;
    const differ: number[] = [];
    for (const [tick, hash] of killed.hashes) {
      const other = never.hashes.get(tick);
      if (other === undefined) continue;
      compared++;
      if (other !== hash) differ.push(tick);
    }
    report.killBetweenPasses = { restored: restored.map((i) => [i.islandId, i.tick, i.hash]), ticksCompared: compared, ticksThatDiffer: differ.length, firstThatDiffers: differ[0] ?? null, inputs: { sent: killed.sent, acknowledged: killed.acked.length, dropped: killed.dropped.length }, islandEnters: killed.enters, killToTheNewWorkersFirstPassWallMs: killed.killWallMs, note: 'the wall time holds the second worker thread\'s start under tsx (the transpiler, the library)' };
    keep();
    console.log(`the shard on two threads, a worker killed between two passes: ${JSON.stringify(report.killBetweenPasses)}`);
    expect(compared).toBeGreaterThan(200);
    expect(differ).toEqual([]);
    expect(killed.logged).toEqual(never.logged);
  }, 600_000);

  it('A WORKER KILLED WITH A PASS UNDER WAY: the directory is not left waiting, another isolate takes the island from what was written, the session is sent it whole and the flight goes on under its pilot (what is flown again and what the directory makes of an island it knew ahead is said, not asserted: the rule that follows an island back is the universe\'s and is not built)', async () => {
    const never = await flight('never');
    const killed = await flight('midPass');
    expect(killed.gone).toEqual({ islands: ['i1'], sessions: [{ session: 1, accountId: 'acc-1', token: 'tok-1' }], frozen: null });
    expect(killed.said.tookOver).toBe(1);
    const restored = killed.tookOver!.islands;
    expect(restored).toHaveLength(1);
    // Restored at the tick the island stood at before the pass it ended in, with the hash of that tick: what the
    // store held is the island as the last whole pass left it.
    expect({ tick: restored[0]!.tick, hash: restored[0]!.hash }).toEqual({ tick: killed.before!.tick, hash: killed.before!.hash });
    expect(never.hashes.get(restored[0]!.tick)).toBe(restored[0]!.hash);
    expect(killed.enters).toBe(2);
    // THE FLIGHT GOES ON: the island is stepped far past the tick it was restored at.
    const last = Math.max(...killed.hashes.keys());
    expect(last - restored[0]!.tick).toBeGreaterThan(100 * 4);
    let compared = 0;
    const differ: number[] = [];
    for (const [tick, hash] of killed.hashes) {
      const other = never.hashes.get(tick);
      if (other === undefined) continue;
      compared++;
      if (other !== hash) differ.push(tick);
    }
    report.killInAPass = { restored: restored.map((i) => [i.islandId, i.tick, i.hash]), lastTick: last, ticksCompared: compared, ticksThatDiffer: differ.length, firstThatDiffers: differ.length > 0 ? Math.min(...differ) : null, inputs: { sent: killed.sent, acknowledged: killed.acked.length, dropped: killed.dropped.length }, logged: killed.logged.map((l) => l.event) };
    keep();
    console.log(`the shard on two threads, a worker killed with a pass under way: ${JSON.stringify(report.killInAPass)}`);
  }, 600_000);

  /**
   * TEN AND A HUNDRED ISLANDS (the row: "its 100 islands restored by another isolate within 10 s"): as many ships
   * parked by value on one orbit, each attended by its own pilot who holds its attitude (an island each, stepped
   * at the control rate for three seconds), and the worker ended between two passes. EVERY ISLAND IS BACK AT THE
   * TICK AND HASH IT STOOD AT and every session is sent its island; what the takeover took is printed, with the
   * part of it that is the second thread's start (the same kill with one island): a time of this rig, no line.
   */
  it('A WORKER KILLED WITH TEN AND WITH A HUNDRED ISLANDS: every island is restored at the tick and hash it stood at and every session is sent its island; what the takeover took, printed', async () => {
    const many = async (n: number): Promise<{ islands: number; restored: number; same: number; wallMs: number; passMsBefore: number; journalRows: number; checkpointBytes: number }> => {
      const a = await makeRig(null, { rules: 'default', shape: 'split' });
      const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
      const pass = async (): Promise<void> => {
        await a.run(1 / 30 - 0.001);
        await settled();
      };
      for (let i = 0; i < n; i++) a.tell({ t: 'open', session: i + 1, accountId: `acc-${i}`, callsign: `P${i}`, token: `tok-${i}`, resume: false });
      for (let k = 0; k < 6; k++) await pass();
      const made = await a.seed(...Array.from({ length: n }, (_, i): Seed => ({ form: 'vehicles', orbit: { bodyId: 'earth', periapsisAltitude: 400_000, apoapsisAltitude: 400_000, inclinationDeg: 20, lanDeg: 0, argPeDeg: 0, trueAnomalyDeg: (i * 360) / n }, crafts: [{ vehicleId: 'solstice-kestrel', stagesAlreadyFired: 4, ownerId: `acc-${i}`, name: `Ship ${i}` }] })));
      const ships = made.made.map((m) => {
        if (!m.ok) throw new Error(`a ship was not seeded: ${m.error}`);
        return m.vesselId;
      });
      for (let i = 0; i < n; i++) a.client(i + 1, { type: 'attach', reqId: 1, vesselId: ships[i]!, clockId: null });
      for (let k = 0; k < 10; k++) await pass();
      const t0 = await a.liveTick();
      // Three seconds attended: every pilot holds its attitude with a lever sample each pass (SAS on first).
      for (let i = 0; i < n; i++) a.client(i + 1, { type: 'command', cmdId: 2, tick: t0 + LEAD, command: { kind: 'sas', on: true } });
      const w0 = performance.now();
      for (let k = 0; k < 90; k++) {
        for (let i = 0; i < n; i++) a.client(i + 1, { type: 'input', samples: [{ seq: k + 1, applyTick: t0 + LEAD + 4 * k, sasHold: null, throttle: 0, pitch: (k + i) % 3, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 }] });
        await pass();
      }
      const passMsBefore = (performance.now() - w0) / 90;
      await a.islands();
      const before = await a.islands();
      await settled();
      const t = performance.now();
      const gone = await a.kill();
      const wallMs = performance.now() - t;
      const took = a.last('tookOver')!;
      const byId = new Map(before.map((l) => [l.islandId, l]));
      const same = took.islands.filter((l) => byId.get(l.islandId)?.tick === l.tick && byId.get(l.islandId)?.hash === l.hash).length;
      expect(gone.sessions).toHaveLength(n);
      expect(took.restoredInexact).toEqual([]);
      for (let k = 0; k < 4; k++) await pass();
      // (Every session whose pilot is aboard an island is sent it again.)
      const entered = [...a.messages.entries()].filter(([, list]) => list.filter((m) => m.type === 'islandEnter').length >= 2).length;
      expect(entered).toBe(before.length);
      let journalRows = 0;
      let checkpointBytes = 0;
      for (const island of a.stored.islands.values()) {
        journalRows += island.journal.length;
        checkpointBytes += island.checkpoint?.bytes?.length ?? 0;
      }
      return { islands: before.length, restored: took.islands.length, same, wallMs, passMsBefore, journalRows, checkpointBytes };
    };
    const one = await many(1);
    const ten = await many(10);
    const hundred = await many(100);
    report.manyIslands = { one, ten, hundred, note: 'wallMs: from the worker\'s end to the end of the new worker\'s first pass, on the test\'s thread: the second thread\'s start under tsx (the transpiler, the library) is in every one of them, and is what the row with one island is made of; ships parked by value on one orbit, each attended and holding its attitude for three seconds' };
    keep();
    console.log(`the shard on two threads, a worker killed with one, ten and a hundred islands: ${JSON.stringify(report.manyIslands)}`);
    for (const m of [one, ten, hundred]) {
      expect(m.restored).toBe(m.islands);
      expect(m.same).toBe(m.islands);
    }
    expect(ten.islands).toBe(10);
    expect(hundred.islands).toBe(100);
  }, 900_000);
});
