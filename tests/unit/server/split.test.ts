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
import { firstDifference, flyLog, recordOf } from './flightLog';
import { makeRig } from './rig';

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
    expect(a.counts.batch).toBeGreaterThan(400);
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
});
