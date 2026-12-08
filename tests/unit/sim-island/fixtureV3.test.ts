/**
 * A VERSION-3 ISLAND BLOB, WRITTEN BY THE CODEC OF BEFORE THE STEP TO VERSION 4 (request contact-docking-5: the
 * island tells a copy the directory COMMITTED from one that was admitted and never reserved; an island is restored
 * from stored bytes after a rollout, as fixtures/island-v1.bin and island-v2.bin are for the steps before).
 *
 * `fixtures/island-v3.bin` was written BY THE EXPORT OF COMMIT e3c6f58b (`git archive` through tools/dev/at-head.mjs; review
 * 2: the blob before was written on a working tree shared with other builders, and no commit could be named whose library
 * it was written under), whose src/sim is the last with `ISLAND_CODEC_VERSION` 3, by that code and that commit's
 * definitions: no build after the step can write one. `fixtures/island-v3.json` says what is in it (a station and a crew
 * ferry five ticks after HER UNDOCK, the station protected by the host; the mission's stack 2 km off five ticks after ITS
 * STAGE; THREE ADMITTED COPIES - one the directory committed, which version 3 is told as 'none', one 'granted', one
 * admitted and never reserved, 'none' too; the seats; four inputs queued, a protect and a reservation among them), the
 * commit, its tick, the hash of its version-3 body, which members the weld rule of the writing code may take
 * (`weldable`), and how the writing code flew the island on for 600 ticks. The writer is
 * out/scratch/contact-docking/b13/write-fixture.test.ts (scratch: it runs only in an export).
 *
 * THIS BUILD decodes it: every reservation as written - THE TWO COPIES THAT ARE 'none' STAY 'none', the one the directory
 * had committed (version 3 was told a commit as 'none') and the one never reserved alike, for nothing in the bytes tells
 * them apart - so NEITHER IS WELDABLE now (the writing code's weld rule took both); every other member's weldability is as
 * written. Written again in version 3 it is the blob, byte for byte, IN THE RECORD'S OWN DEFINITIONS LABEL (every member's
 * vessel bytes and the header state the definitions hash they were written under: this build's label is put back to the
 * record's). It steps on, tick for tick, as the same island encoded anew and decoded does; and it arrives where the
 * writing code took it (no weld was made in those 600 ticks under either rule), to the bit of every vessel in the
 * record's label, the copies' weldability as this build reads it - WHATEVER THE DAY'S PRODUCT DEFINITIONS ARE: it is read
 * and flown under the parts and vehicles it was written under, which it carries beside it (fixtures/island-defs.json,
 * `fixtureLibrary`: builder 15, after c9b6ff59 moved a product vehicle it names), never data/defs'.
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
import { input, loadLibrary, PILOT, relabelDefs, setup, type Setup } from './helpers';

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
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v3.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v3.json'), 'utf8')) as FixtureRecord;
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

  it("this build decodes it to the island it was written from, every reservation as written; THE TWO COPIES THAT ARE 'none' (one committed under version 3, one never reserved) ARE NOT WELDABLE NOW; written again in version 3 it is the blob, byte for byte", () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThan(3);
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
    expect([anew[4], anew[5]]).toEqual([ISLAND_CODEC_VERSION, 0]);
    expect(decodeIsland(s.deps, anew).hash()).toBe(island.hash());
    // WRITTEN AGAIN IN VERSION 3, IN THE RECORD'S LABEL: the blob, byte for byte, so its body's hash.
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 3), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
    expect(islandHash(again)).toBe(record.hashOfVersion3Body);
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
    // Held WHATEVER THE DAY'S PRODUCT DEFINITIONS ARE (review 2; c9b6ff59): flown under its own frozen definitions, every vessel in the record's own label (`describeIsland`).
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(asVersion4(record.flownOnByTheWritingCommit.after));
  });
});
