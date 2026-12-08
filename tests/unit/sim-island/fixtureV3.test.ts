/**
 * A VERSION-3 ISLAND BLOB, WRITTEN BY THE CODEC OF BEFORE THE STEP TO VERSION 4 (request contact-docking-5: the
 * island tells a copy the directory COMMITTED from one that was admitted and never reserved; an island is restored
 * from stored bytes after a rollout, as fixtures/island-v1.bin and island-v2.bin are for the steps before).
 *
 * `fixtures/island-v3.bin` was written on the working tree of commit e3c6f58b, whose src/sim is the last with
 * `ISLAND_CODEC_VERSION` 3, by that code: no build after the step can write one. `fixtures/island-v3.json` says what
 * is in it (a station and a crew ferry five ticks after HER UNDOCK, the station protected by the host; the mission's
 * stack 2 km off five ticks after ITS STAGE; THREE ADMITTED COPIES - one the directory committed, which version 3 is
 * told as 'none', one 'granted', one admitted and never reserved, 'none' too; the seats; four inputs queued, a
 * protect and a reservation among them), its tick, the hash of its version-3 body, which members the weld rule of
 * the writing code may take (`weldable`), and how the writing code flew the island on for 600 ticks. The writer is
 * kept as out/scratch/contact-docking/b11/write-v3-fixture.test.ts (scratch).
 *
 * THIS BUILD (version 4) decodes it: every reservation as written - THE TWO COPIES THAT ARE 'none' STAY 'none', the one
 * the directory had committed (version 3 was told a commit as 'none') and the one never reserved alike, for nothing in
 * the bytes tells them apart - so NEITHER IS WELDABLE now (the writing code's weld rule took both); every other member's
 * weldability is as written. The layout is version 3's: re-encoded in version 4 it is the same body, so the same hash.
 * It steps on, tick for tick, as the same island encoded anew and decoded does; and it arrives where the writing code
 * took it (no weld was made in those 600 ticks under either rule), to the bit of every vessel, the copies' weldability
 * as version 4 reads it.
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
import { input, loadLibrary, PILOT, setup, type Setup } from './helpers';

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
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion3Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(await loadLibrary());
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v3.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v3.json'), 'utf8')) as FixtureRecord;
});

/** The island as the fixture's record describes one (the vessels by the hash of their codec bytes under the record's definitions hash). */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), admittedFromHead: m.admittedFromHead, reservation: m.reservation, protected: m.protected, weldable: i.weldable(m.vessel.id), vesselHash: hashBytes(encodeVessel(m.vessel, { defsHash: record.defsHash, labels: false })) })),
  seats: [PILOT, 'pilot-b', 'pilot-c'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b} ${p.origin}`),
  retired: i.retiredIds().slice(),
  captures: i.captures.length,
});

/** The record as version 4 reads it: an admitted copy that is 'none' is not weldable (request contact-docking-5); nothing else differs. */
const asVersion4 = (d: Described): Described => ({ ...d, members: d.members.map((m) => (m.admittedFromHead !== null && m.reservation === 'none' ? { ...m, weldable: false } : m)) });

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.pilot ?? '-'}`).join()} / ${i.hash()}`;

describe('a version-3 island blob written by the codec of before the step to version 4 (fixtures/island-v3.bin)', () => {
  it('is the blob its record says: version 3 in its header, its length, the hash of its body', () => {
    expect(record.codecVersion).toBe(3);
    expect([bytes[4], bytes[5]]).toEqual([3, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion3Body);
  });

  it("this build decodes it to the island it was written from, every reservation as written; THE TWO COPIES THAT ARE 'none' (one committed under version 3, one never reserved) ARE NOT WELDABLE NOW; re-encoded in version 4 it is the same body", () => {
    expect(ISLAND_CODEC_VERSION).toBe(4);
    const island = decodeIsland(s.deps, bytes);
    const copies = record.at.members.filter((m) => m.admittedFromHead !== null);
    expect(copies.map((m) => [m.id, m.reservation, m.weldable])).toEqual([
      ['old-a~apex-cover', 'none', true],
      ['old-b~fairing#panel0', 'granted', false],
      ['old-c~apex-cover', 'none', true],
    ]);
    expect(describeIsland(island)).toEqual(asVersion4(record.at));
    expect(['old-a~apex-cover', 'old-c~apex-cover'].map((id) => island.weldable(id))).toEqual([false, false]);
    const anew = island.encode();
    expect([anew[4], anew[5]]).toEqual([4, 0]);
    // (The body is the same, so its hash - WHILE THE DEFINITIONS ARE THE ONES IT WAS WRITTEN UNDER: every member's vessel
    // bytes in the body state the definitions hash they were written under, and a commit that moves it (ff48ccd6, the
    // fleet's pads) moves the body's hash with it. Otherwise it is said, and the body read back is the body written.)
    if (hashLibrary(s.defs) === record.defsHash) {
      expect(islandHash(anew)).toBe(record.hashOfVersion3Body);
      expect(island.hash()).toBe(record.hashOfVersion3Body);
    } else {
      console.log(`fixtures/island-v3: THE DEFINITIONS CHANGED since the blob was written (${record.defsHash} then, ${hashLibrary(s.defs)} now): its body's hash is not held to the record's`);
      expect(decodeIsland(s.deps, anew).hash()).toBe(islandHash(anew));
      expect(island.hash()).toBe(islandHash(anew));
    }
  });

  it("an island of version 3 is not written with a committed copy: refused (the state came with version 4)", () => {
    const island = decodeIsland(s.deps, bytes);
    expect(island.applyInput(input(island.tick, { kind: 'reservation', vesselId: 'old-a~apex-cover', state: 'committed' }, 'directory')).accepted).toBe(true);
    expect(island.weldable('old-a~apex-cover')).toBe(true);
    expect(() => encodeIsland(island as IslandImpl, true, 3)).toThrow(/not written in version 3/);
    expect(decodeIsland(s.deps, island.encode()).member('old-a~apex-cover')!.reservation).toBe('committed');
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
    if (hashLibrary(s.defs) !== record.defsHash) {
      console.log(`fixtures/island-v3: THE DEFINITIONS CHANGED since the blob was written (${record.defsHash} then, ${hashLibrary(s.defs)} now): the continuation is not held against the writing commit's`);
      return;
    }
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(asVersion4(record.flownOnByTheWritingCommit.after));
  });
});
