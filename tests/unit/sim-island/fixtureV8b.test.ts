/**
 * A VERSION-8 ISLAND BLOB WITH A SEAT'S LATCH OPEN (contact-docking builder 25, request contact-docking-20 item 0: WHAT VERSION 8
 * HOLDS THAT THE STEP TO 9 DROPS), WRITTEN BY THE EXPORT OF A COMMIT THAT WRITES VERSION 8 (its record names it; the writer is
 * out/scratch/contact-docking/b25/write-v8b.test.ts, which runs only in an export), of the fixtures' frozen vehicles: two
 * Meridian stacks in low Earth orbit, "alpha" flown by pilot-a in a burn and "bravo" by pilot-b; PILOT-A'S SOCKET LOST - her
 * seat's `latchOpenTick` the tick it opened -, pilot-b's lost and back (none); QUEUED her latchEnd, her socketBack, his
 * socketLost and his deadManThrottle.
 * THIS BUILD (island codec 8) decodes it to the island it was written from, the latch included; written again it is the blob,
 * byte for byte, in the record's own definitions label; it steps on as the same island encoded anew and decoded does, and
 * arrives where the writing commit's code took it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, islandHash, type Island } from '@/sim/island';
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

describe("a version-8 island blob with a seat's latch open (fixtures/island-v8b.bin)", () => {
  it('is the blob its record says: version 8 in its header, its length, the hash of its body; pilot-a\'s latch open, pilot-b\'s closed, four timers queued', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([8, 6]);
    expect([bytes[4], bytes[5]]).toEqual([8, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion8Body);
    expect(record.at.seats.map((x) => x['latchOpenTick'])).toEqual([record.latchOpenTick, null]);
    expect(record.at.queue.map((q) => q.split('@')[0])).toEqual(['timer:deadManThrottle:pilot-b', 'timer:latchEnd:pilot-a', 'timer:socketBack:pilot-a', 'timer:socketLost:pilot-b']);
  });

  it('this build decodes it to the island it was written from, the latch included; written again it is the blob, byte for byte', () => {
    expect(CODEC_VERSION).toBe(record.vesselCodecVersion);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(record.at);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 8), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - the timers applied at their ticks - and arrives where the writing commit's code took it", () => {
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
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
  });
});
