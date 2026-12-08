/**
 * A SECOND VERSION-6 ISLAND BLOB: AN ISLAND ON RAILS UNDER WARP, written by the export of a commit that writes version 6
 * (builder 19, before island codec version 7 - request contact-docking-9: nothing of version 6 left unrecorded before a byte
 * changes). island-v6.bin holds what version 6 brought (a queued settle and clearing, the ended ids in the vessels), every
 * member integrated at rate 1; no version-6 blob held THE HEAD VERSION 7 CHANGES: a rate of 1,000, the rails warp, members on
 * rails with their conics and next events, a merge tick, and a rate change queued.
 *
 * `fixtures/island-v6b.bin` was written by the export of the commit its record names (`git archive` through
 * tools/dev/at-head.mjs; the writer is out/scratch/contact-docking/b19/write-v6b.test.ts, which runs only in an export), the
 * scene built of the fixtures' frozen vehicles (`fixtureLibrary`).
 *
 * THIS BUILD decodes it to the island it was written from; written again in version 6 it is the blob, byte for byte, in the
 * record's own definitions label; flown on by the canonical cut it lands where the same island encoded anew and decoded does,
 * landing for landing, and arrives where the writing code took it - the queued protection and the rate change applied.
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
  rate: number;
  mergeTick: number | null;
  railsWarp: boolean;
  members: { id: string; mode: string; pilot: string | null; attended: boolean; protected: boolean; parts: number; stateHash: string }[];
  queue: string[];
  hash: string;
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  vesselCodecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion6Body: string;
  at: Described;
  flownOnByTheWritingCommit: { to: number; landings: number[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v6b.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v6b.json'), 'utf8')) as FixtureRecord;
});

/** The island as the record states it (the hash: of its bytes as this build writes them). */
const describeIsland = (i: Island, hash: string): Described => ({
  tick: i.tick,
  rate: i.rate,
  mergeTick: i.mergeTick,
  railsWarp: (i as IslandImpl).railsWarp,
  members: i.members.map((m) => ({ id: m.vessel.id, mode: m.mode, pilot: m.pilot, attended: m.attended, protected: m.protected, parts: m.vessel.parts.length, stateHash: stateHash(m.vessel) })),
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
  hash,
});
/**
 * Its version-6 body's hash (what the record's `hash` is: the writing commit wrote version 6), UNDER THE RECORD'S DEFINITIONS
 * LABEL: a member's vessel blob inside the body carries the library's hash in its header, and the library's hash moves with
 * any file of it, a part's visual file too (f823d98b moved it and this row with it, nothing of the simulation having moved).
 */
const hash6 = (i: Island): string => islandHash(relabelDefs(encodeIsland(i as IslandImpl, true, 6), hashLibrary(s.defs), record.defsHash));

/** A host's pass by the canonical cut to `end`: a step where the island must integrate, else a rails advance; the ticks it landed at (bounded: 1,000 landings). */
function pass(island: Island, end: number): number[] {
  const at: number[] = [];
  for (let n = 0; island.tick < end; n++) {
    if (n > 1000) throw new Error('the pass did not end within 1,000 landings');
    const before = island.tick;
    const r = island.mustIntegrate() ? island.step() : island.advanceTo(end);
    if (island.tick === before || r.held) throw new Error(`the island did not move from ${before} toward ${end}`);
    at.push(island.tick);
  }
  return at;
}

describe('a version-6 island blob of an island on rails under warp (fixtures/island-v6b.bin)', () => {
  it('is the blob its record says: version 6 in its header, its length, the hash of its body; rate 1,000, the rails warp, a member on rails and one in the Armed tier, a merge tick, a rate change queued', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([6, 5]);
    expect([bytes[4], bytes[5]]).toEqual([6, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion6Body);
    expect([record.at.rate, record.at.railsWarp, record.at.mergeTick !== null]).toEqual([1000, true, true]);
    expect(record.at.members.map((m) => m.mode)).toEqual(['rails', 'armed']);
    expect(record.at.queue.filter((q) => q.startsWith('rate@'))).toHaveLength(1);
  });

  it('this build decodes it to the island it was written from; written again in version 6 it is the blob, byte for byte', () => {
    // (Its vessels are of vessel codec 5 and state nothing of their identity: a state hash of this build's vessel codec, 6,
    // is version 5's for them - src/sim/vessel/ident.ts.)
    expect([record.vesselCodecVersion, CODEC_VERSION]).toEqual([5, 6]);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island, hash6(island))).toEqual(record.at);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 6), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
  });

  it("flown on by the canonical cut it lands where the same island encoded anew and decoded does, landing for landing, and arrives where the writing commit's code took it", () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    for (const i of [restored, anew]) {
      i.recordOps = true;
      i.canonicalCut = true;
    }
    const landings = pass(restored, record.flownOnByTheWritingCommit.to);
    expect(pass(anew, record.flownOnByTheWritingCommit.to)).toEqual(landings);
    expect(restored.encode()).toEqual(anew.encode());
    expect(landings).toEqual(record.flownOnByTheWritingCommit.landings);
    const after = describeIsland(restored, hash6(restored));
    expect(after).toEqual(record.flownOnByTheWritingCommit.after);
    expect([after.rate, after.queue]).toEqual([1, []]);
  });
});
