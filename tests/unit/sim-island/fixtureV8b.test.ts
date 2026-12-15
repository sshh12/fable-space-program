/**
 * A VERSION-8 ISLAND BLOB WITH A SEAT'S LATCH OPEN (contact-docking builder 25, request contact-docking-20 item 0: WHAT VERSION 8
 * HOLDS THAT THE STEP TO 9 DROPS), WRITTEN BY THE EXPORT OF A COMMIT THAT WRITES VERSION 8 (its record names it; the writer is
 * out/scratch/contact-docking/b25/write-v8b.test.ts, which runs only in an export), of the fixtures' frozen vehicles: two
 * Meridian stacks in low Earth orbit, "alpha" flown by pilot-a in a burn and "bravo" by pilot-b; PILOT-A'S SOCKET LOST - her
 * seat's `latchOpenTick` the tick it opened -, pilot-b's lost and back (none); QUEUED her latchEnd, her socketBack, his
 * socketLost and his deadManThrottle.
 * THIS BUILD (island codec 9: a seat states no tick of an outage) decodes it to the island it was written from WITHOUT THE
 * LATCH - every member, every seat's vessel, craft, levers, hold and reference, the queue, as the record; written again in 8
 * it is the blob with pilot-a's latch written as none (8 bytes fewer), which decodes to the same island; its version-9 body
 * is the version-8 body without the two seats' ticks; it steps on as the same island encoded anew and decoded does, the
 * timers applied at their ticks (her levers neutral at the latch's end: real state), and arrives where the writing commit's
 * code took it - every member to its state hash, every seat but for the tick.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, ISLAND_CODEC_VERSION, islandHash, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { CODEC_VERSION, stateHash } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { loadLibrary, relabelDefs, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Described {
  tick: number;
  members: { id: string; mode: string; pilot: string | null; attended: boolean; stateHash: string }[];
  seats: Record<string, unknown>[];
  queue: string[];
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  vesselCodecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion8Body: string;
  latchOpenTick: number;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v8b.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v8b.json'), 'utf8')) as FixtureRecord;
});

const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, mode: m.mode, pilot: m.pilot, attended: m.attended, stateHash: stateHash(m.vessel) })),
  seats: ['pilot-a', 'pilot-b'].map((a) => ({ accountId: a, ...(i.seatOf(a) as object) })),
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}:${q.kind === 'timer' ? q.timer : ''}:${q.accountId}@${q.tick}`).sort(),
});

/** The record's island as this build states it: every seat without the tick of an outage (island codec 9). */
const withoutLatch = (d: Described): Described => ({
  ...d,
  seats: d.seats.map((x) => {
    const { latchOpenTick: _dropped, ...rest } = x;
    return rest;
  }),
});

describe("a version-8 island blob with a seat's latch open (fixtures/island-v8b.bin)", () => {
  it('is the blob its record says: version 8 in its header, its length, the hash of its body; pilot-a\'s latch open, pilot-b\'s closed, four timers queued', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([8, 6]);
    expect([bytes[4], bytes[5]]).toEqual([8, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion8Body);
    expect(record.at.seats.map((x) => x['latchOpenTick'])).toEqual([record.latchOpenTick, null]);
    expect(record.at.queue.map((q) => q.split('@')[0])).toEqual(['timer:deadManThrottle:pilot-b', 'timer:latchEnd:pilot-a', 'timer:socketBack:pilot-a', 'timer:socketLost:pilot-b']);
  });

  it('this build (island codec 9) decodes it to the island it was written from WITHOUT THE LATCH; written again in 8 it is the blob with the latch written as none, and its version-9 body is the version-8 body without the two seats\' ticks', () => {
    expect(ISLAND_CODEC_VERSION).toBe(9);
    expect(CODEC_VERSION).toBe(record.vesselCodecVersion);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(withoutLatch(record.at));
    for (const a of ['pilot-a', 'pilot-b']) expect(Object.keys(island.seatOf(a)!)).not.toContain('latchOpenTick');
    // Written again in 8: pilot-a's open latch (a flag and a tick) is written as none (the flag alone) - 8 bytes fewer - and
    // nothing else moves: those bytes are read to the same island.
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 8), hashLibrary(s.defs), record.defsHash);
    expect([again[4], again[5]]).toEqual([8, 0]);
    expect(again.length).toBe(bytes.length - 8);
    expect(islandHash(again)).not.toBe(record.hashOfVersion8Body);
    const reread = decodeIsland(s.deps, again);
    expect(reread.encode()).toEqual(island.encode());
    // This build's body: each seat's flag gone too (two seats: 10 bytes fewer than the blob's).
    const anew = relabelDefs(island.encode(), hashLibrary(s.defs), record.defsHash);
    expect([anew[4], anew[5]]).toEqual([9, 0]);
    expect(anew.length).toBe(bytes.length - 10);
    expect(islandHash(anew)).not.toBe(record.hashOfVersion8Body);
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - the timers applied at their ticks - and arrives where the writing commit's code took it, every member to its state hash and every seat but for the tick", () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    const events: string[] = [];
    for (let i = 0; i < record.flownOnByTheWritingCommit.ticks; i++) {
      const r = restored.step();
      for (const e of r.events) events.push(`${e.type}@+${i}`);
      anew.step();
      expect(restored.hash(), `tick +${i}`).toBe(anew.hash());
    }
    expect(restored.encode()).toEqual(anew.encode());
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(withoutLatch(record.flownOnByTheWritingCommit.after));
    // (The latch's end zeroed her levers: real state, kept; his deadManThrottle too.)
    expect(restored.seatOf('pilot-a')!.controls.throttle).toBe(0);
  });
});
