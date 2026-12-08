/**
 * A VERSION-4 ISLAND BLOB, WRITTEN BY THE CODEC OF BEFORE THE STEP TO VERSION 5 (review 2's findings 2 and 3: every seat
 * states her control point; an island is restored from stored bytes after a rollout, as island-v1.bin to island-v3.bin
 * are for the steps before).
 *
 * `fixtures/island-v4.bin` was written BY THE EXPORT OF COMMIT b4b5bd3a (`git archive` through tools/dev/at-head.mjs: no
 * uncommitted file of any builder in it), the last commit whose `ISLAND_CODEC_VERSION` is 4, by that code and that
 * commit's definitions: no build after the step can write one. `fixtures/island-v4.json` says what is in it - the scene of
 * island-v3.bin (a station and a crew ferry five ticks after HER UNDOCK, the station protected by the host; the mission's
 * stack 2 km off five ticks after ITS STAGE; three admitted copies, one of them COMMITTED - told 'committed', which version
 * 4 can say - one 'granted', one never reserved; the seats; four inputs queued), the commit, its tick, the hash of its
 * version-4 body, which members the weld rule of the writing code may take, and how the writing code flew the island on
 * for 600 ticks. The writer is out/scratch/contact-docking/b13/write-fixture.test.ts (scratch: it runs only in an export).
 *
 * THIS BUILD decodes it: every reservation and every member's weldability as written (the rule did not change); every
 * seat states no control point (her craft's command part: what version 4 had). Written again in version 4 it is the blob,
 * byte for byte, in the record's own definitions label. It steps on, tick for tick, as the same island encoded anew and
 * decoded does, and arrives where the writing code took it, to the bit of every vessel in the record's label - whatever
 * the day's product definitions are: it is read and flown under the parts and vehicles it was written under, which it
 * carries beside it (fixtures/island-defs.json, `fixtureLibrary`), never data/defs'.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, ISLAND_CODEC_VERSION, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { encodeVessel, hashBytes } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { loadLibrary, PILOT, relabelDefs, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface DescribedMember {
  id: string;
  pilot: string | null;
  attended: boolean;
  parts: number;
  crafts: string[];
  admittedFromHead: number | null;
  reservation: string;
  protected: boolean;
  weldable: boolean;
  vesselHash: string;
}
interface Described {
  tick: number;
  members: DescribedMember[];
  seats: { accountId: string; vesselId: string | null; craftId: string | null }[];
  nascentPairs: string[];
  retired: string[];
  captures: number;
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion4Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v4.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v4.json'), 'utf8')) as FixtureRecord;
});

/** The island as the fixture's record describes one (the vessels by the hash of their codec bytes under the record's definitions hash). */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), admittedFromHead: m.admittedFromHead, reservation: m.reservation, protected: m.protected, weldable: i.weldable(m.vessel.id), vesselHash: hashBytes(encodeVessel(m.vessel, { defsHash: record.defsHash, labels: false, version: 4 /* the record's vessel codec */ })) })),
  seats: [PILOT, 'pilot-b', 'pilot-c'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b} ${p.origin}`),
  retired: i.retiredIds().slice(),
  captures: i.captures.length,
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.pilot ?? '-'}`).join()} / ${i.hash()}`;

describe('a version-4 island blob written by the export of the last commit of version 4 (fixtures/island-v4.bin)', () => {
  it('is the blob its record says: version 4 in its header, its length, the hash of its body, the commit that wrote it', () => {
    expect(record.codecVersion).toBe(4);
    expect(record.commit.startsWith('b4b5bd3a')).toBe(true);
    expect([bytes[4], bytes[5]]).toEqual([4, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion4Body);
  });

  it('this build decodes it to the island it was written from, every reservation and weldability as written; written again in version 4 it is the blob, byte for byte', () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThanOrEqual(4);
    const island = decodeIsland(s.deps, bytes);
    expect(record.at.members.filter((m) => m.admittedFromHead !== null).map((m) => [m.id, m.reservation, m.weldable])).toEqual([
      ['old-a~apex-cover', 'committed', true],
      ['old-b~fairing#panel0', 'granted', false],
      ['old-c~apex-cover', 'none', false],
    ]);
    expect(describeIsland(island)).toEqual(record.at);
    for (const a of [PILOT, 'pilot-c']) expect(island.seatOf(a)!.controlPart ?? null).toBeNull();
    const anew = island.encode();
    expect([anew[4], anew[5]]).toEqual([ISLAND_CODEC_VERSION, 0]);
    expect(decodeIsland(s.deps, anew).hash()).toBe(island.hash());
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 4), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
    expect(islandHash(again)).toBe(record.hashOfVersion4Body);
  });

  it('an island of version 4 is not written with a seat that states her control point: refused (it came with version 5)', () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThanOrEqual(5);
    const island = decodeIsland(s.deps, bytes);
    const seat = island.seatOf('pilot-c')!;
    const v = island.member(seat.vesselId)!.vessel;
    const port = v.parts.findIndex((p) => p.instanceId.includes('port') && v.crafts[p.craft]!.craftId === seat.craftId);
    const capsule = v.parts.findIndex((p) => p.command !== null && v.crafts[p.craft]!.craftId === seat.craftId);
    const key = `${seat.craftId}/${v.parts[port >= 0 ? port : capsule]!.instanceId}`;
    const r = island.applyInput({ kind: 'command', vesselId: seat.vesselId, command: { kind: 'controlPoint', partKey: key }, tick: island.tick, accountId: 'pilot-c', seq: 1 });
    expect(r.outcome).toMatchObject({ ok: true });
    expect(island.seatOf('pilot-c')!.controlPart).toBe(key);
    expect(() => encodeIsland(island as IslandImpl, true, 4)).toThrow(/not written in version 4/);
    expect(decodeIsland(s.deps, island.encode()).seatOf('pilot-c')!.controlPart).toBe(key);
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - and arrives where the writing commit's code took it", () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    restored.recordOps = true;
    anew.recordOps = true;
    const events: string[] = [];
    const n = record.flownOnByTheWritingCommit.ticks;
    for (let i = 0; i < n; i++) {
      const r = restored.step();
      for (const e of r.events) if (e.type !== 'engineIgnition' && e.type !== 'engineShutdown') events.push(`${e.type}@+${i}`);
      const want = told(anew, anew.step());
      expect(told(restored, r), `tick +${i}`).toBe(want);
    }
    expect(restored.encode()).toEqual(anew.encode());
    // Held whatever the day's product definitions are (c9b6ff59): flown under its own frozen definitions, every vessel in the record's own label.
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
  });
});
