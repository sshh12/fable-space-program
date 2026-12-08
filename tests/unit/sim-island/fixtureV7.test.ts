/**
 * A VERSION-7 ISLAND BLOB, WRITTEN BY THE EXPORT OF THE COMMIT THAT CHANGED THE BYTES (builder 19; request contact-docking-9:
 * a clock's jump is one landing, told as an island input - the `jump` input, `Island.jumpTo`).
 *
 * `fixtures/island-v7.bin` was written by the export of the commit its record names (`git archive` through
 * tools/dev/at-head.mjs; the writer is out/scratch/contact-docking/b19/write-v7.test.ts, which runs only in an export), the
 * scene built of the fixtures' frozen vehicles (`fixtureLibrary`): an island on rails at rate 1,000 with A JUMP IN FORCE (the
 * body's new field) and A JUMP QUEUED (the input's new kind) that replaces it, and a rate change queued after both.
 *
 * THIS BUILD decodes it to the island it was written from; written again it is the blob, byte for byte, in the record's own
 * definitions label; flown on by the canonical cut it lands where the same island encoded anew and decoded does, landing for
 * landing - at the queued jump's stamp, then at its tick in ONE advance - and arrives where the writing code took it.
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
  jumpTo: number | null;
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
  hashOfVersion7Body: string;
  at: Described;
  flownOnByTheWritingCommit: { to: number; landings: number[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v7.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v7.json'), 'utf8')) as FixtureRecord;
});

/**
 * The island as the record states it (the hash: of its version-7 body UNDER THE RECORD'S DEFINITIONS LABEL - a member's
 * vessel blob inside the body carries the library's hash in its header, and the library's hash moves with any file of it,
 * a part's visual file too: f823d98b moved it and this row with it, nothing of the simulation having moved).
 */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  rate: i.rate,
  mergeTick: i.mergeTick,
  jumpTo: i.jumpTo,
  railsWarp: (i as IslandImpl).railsWarp,
  members: i.members.map((m) => ({ id: m.vessel.id, mode: m.mode, pilot: m.pilot, attended: m.attended, protected: m.protected, parts: m.vessel.parts.length, stateHash: stateHash(m.vessel) })),
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
  hash: islandHash(relabelDefs(encodeIsland(i as IslandImpl, true, 7), hashLibrary(s.defs), record.defsHash)),
});

/** A host's pass by the canonical cut to `end`: a step where the island must integrate, else a rails advance; the ticks it landed at (bounded: 100 landings). */
function pass(island: Island, end: number): number[] {
  const at: number[] = [];
  for (let n = 0; island.tick < end; n++) {
    if (n > 100) throw new Error('the pass did not end within 100 landings');
    const before = island.tick;
    const r = island.mustIntegrate() ? island.step() : island.advanceTo(end);
    if (island.tick === before || r.held) throw new Error(`the island did not move from ${before} toward ${end}`);
    at.push(island.tick);
  }
  return at;
}

describe('a version-7 island blob written by the export of the commit that changed the bytes (fixtures/island-v7.bin)', () => {
  it('is the blob its record says: version 7 in its header, its length, the hash of its body; a jump in force, a jump queued, a rate change queued, at rate 1,000 on rails', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([7, 5]);
    expect([bytes[4], bytes[5]]).toEqual([7, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion7Body);
    expect([record.at.rate, record.at.railsWarp, record.at.jumpTo !== null && record.at.jumpTo > record.at.tick]).toEqual([1000, true, true]);
    expect(record.at.queue.map((q) => q.split('@')[0])).toEqual(['jump', 'rate']);
  });

  it('this build decodes it to the island it was written from; written again it is the blob, byte for byte', () => {
    // (Its vessels are of vessel codec 5 and state nothing of their identity: a state hash of this build's vessel codec, 6,
    // is version 5's for them - src/sim/vessel/ident.ts.)
    expect([record.vesselCodecVersion, CODEC_VERSION]).toEqual([5, 6]);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(record.at);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 7), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
  });

  it("flown on by the canonical cut it lands where the same island encoded anew and decoded does, landing for landing - at the queued jump's stamp, then at its tick in one advance - and arrives where the writing commit's code took it", () => {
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
    // The queued jump's stamp, then (it replaced the jump in force) its own tick, past the first jump's, which is no landing.
    const stamp = Number(record.at.queue.find((q) => q.startsWith('jump@'))!.split('@')[1]);
    expect(landings[0]).toBe(stamp);
    expect(landings[1]).toBeGreaterThan(record.at.jumpTo!);
    expect(landings).not.toContain(record.at.jumpTo);
    const after = describeIsland(restored);
    expect(after).toEqual(record.flownOnByTheWritingCommit.after);
    expect([after.rate, after.jumpTo, after.queue]).toEqual([1, null, []]);
  });
});
