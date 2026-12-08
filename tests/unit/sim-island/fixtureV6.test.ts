/**
 * A VERSION-6 ISLAND BLOB, WRITTEN BY THE EXPORT OF THE LAST COMMIT OF THE LEAD'S STEP THAT CHANGED THE BYTES (builder 16,
 * item 3 of the lead's order of 2026-12-08: island codec version 6 - `settle` and `clearing` as inputs; the ended ids kept by
 * the vessels that can derive them, vessel codec version 5).
 *
 * `fixtures/island-v6.bin` was written by the export of the commit its record names (`git archive` through
 * tools/dev/at-head.mjs; the writer is out/scratch/contact-docking/b16/write-v6.test.ts, which runs only in an export), the
 * scene built of the fixtures' frozen vehicles (`fixtureLibrary`): A QUEUED `settle`, A QUEUED `clearing` made and one taken
 * away, and A VESSEL THAT KEEPS AN ENDED ID - a tower that welded its own wreck's cover in another island and was moved into
 * this one by value - besides a stack flown by its pilot, another in a clearing pair with it, and an id the host handed in.
 *
 * THIS BUILD decodes it to the island it was written from; written again it is the blob, byte for byte, in the record's own
 * definitions label; it steps on as the same island encoded anew and decoded does, and arrives where the writing code took
 * it, every member to its state hash and its ended ids - whatever the day's product definitions are.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { CODEC_VERSION } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { endedOf, loadLibrary, relabelDefs, retiredOfCounts, setup, stateHashIn, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Described {
  tick: number;
  members: { id: string; mode: string; pilot: string | null; attended: boolean; parts: number; crafts: string[]; protected: boolean; stateHash: string; endedIds: string[] }[];
  seats: { accountId: string; vesselId: string | null; craftId: string | null; controlPart: string | null }[];
  nascentPairs: string[];
  clearingPairs: string[];
  retired: string[];
  mergeTick: number | null;
  rate: number;
  captures: number;
  queue: string[];
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  vesselCodecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion6Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v6.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v6.json'), 'utf8')) as FixtureRecord;
});

const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  // (Island codec 8, vessel codec 6: a member by its state hash IN THE RECORD'S VESSEL CODEC (5), its ended ids as the ENDED
  // records its parts' counts say, and the retired list as way 2 derived it from them - src/sim/vessel/ident.ts.)
  members: i.members.map((m) => ({ id: m.vessel.id, mode: m.mode, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), protected: m.protected, stateHash: stateHashIn(m.vessel, 5), endedIds: endedOf(m.vessel) })),
  seats: ['pilot-c'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null, controlPart: i.seatOf(a)?.controlPart ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b} ${p.origin}`),
  clearingPairs: i.clearingPairs.map((p) => `${p.a} ${p.b} ${p.sinceTick}`),
  retired: retiredOfCounts(i),
  mergeTick: i.mergeTick,
  rate: i.rate,
  captures: i.captures.length,
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.mode}`).join()} / ${i.hash()}`;

describe('a version-6 island blob written by the export of the last commit of the step that changed the bytes (fixtures/island-v6.bin)', () => {
  it('is the blob its record says: version 6 in its header, its length, the hash of its body; it holds a queued settle, a queued clearing and a vessel that keeps an ended id', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([6, 5]);
    expect([bytes[4], bytes[5]]).toEqual([6, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion6Body);
    expect(record.at.queue.filter((q) => q.startsWith('settle@'))).toHaveLength(1);
    expect(record.at.queue.filter((q) => q.startsWith('clearing@'))).toHaveLength(2);
    expect(record.at.members.filter((m) => m.endedIds.length > 0).map((m) => m.id).sort()).toEqual(['alpha', record.at.members.find((m) => m.id.startsWith('wreck-w~'))!.id].sort());
  });

  it('this build decodes it to the island it was written from, THE ENDED IDS AS THE COUNTS OF THE PARTS THEY NAME (island codec 8: both records name a part aboard, none dropped); written again it is the blob, byte for byte', () => {
    expect([record.vesselCodecVersion, CODEC_VERSION]).toEqual([5, 6]);
    const island = decodeIsland(s.deps, bytes);
    expect(island.retiredDroppedOnRead).toEqual([]);
    expect(island.retiredIds()).toEqual([]);
    expect(describeIsland(island)).toEqual(record.at);
    // The two records are the counts of parts aboard (1 each: each part rooted one piece a weld took back).
    for (const m of island.members) expect(m.vessel.parts.filter((p) => p.rooted !== undefined).map((p) => p.rooted), m.vessel.id).toEqual(record.at.members.find((x) => x.id === m.vessel.id)!.endedIds.length > 0 ? [1] : []);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 6), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - and arrives where the writing commit's code took it: the settle and the clearings applied at their ticks", () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    restored.recordOps = true;
    anew.recordOps = true;
    const events: string[] = [];
    for (let i = 0; i < record.flownOnByTheWritingCommit.ticks; i++) {
      const r = restored.step();
      for (const e of r.events) if (e.type !== 'engineIgnition' && e.type !== 'engineShutdown') events.push(`${e.type}@+${i}`);
      const want = told(anew, anew.step());
      expect(told(restored, r), `tick +${i}`).toBe(want);
    }
    expect(restored.encode()).toEqual(anew.encode());
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    const after = describeIsland(restored);
    expect(after).toEqual(record.flownOnByTheWritingCommit.after);
    expect(after.queue).toEqual([]);
    expect(after.clearingPairs.map((p) => p.split(' ').slice(0, 2).join(' '))).toEqual([`alpha ${record.at.members.find((m) => m.id.startsWith('wreck-w~'))!.id}`]);
  });
});
