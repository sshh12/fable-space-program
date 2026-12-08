/**
 * A VERSION-2 ISLAND BLOB, WRITTEN BY THE CODEC OF BEFORE THE STEP TO VERSION 3 (the lead's order of 2026-12-07:
 * `Island.protect` becomes an input whose result is in the bytes, and a nascent pair states how it was born; an
 * island is restored from stored bytes after a rollout, as fixtures/island-v1.bin is for the step to version 2).
 *
 * `fixtures/island-v2.bin` was written on the working tree of commit a05a8cfc, whose src/sim is the last with
 * `ISLAND_CODEC_VERSION` 2, by that code: no build after the step can write one. `fixtures/island-v2.json` says
 * what is in it (a station and a crew ferry five ticks after HER UNDOCK, a nascent pair born of an undock; the
 * mission's stack 2 km off five ticks after ITS STAGE, nascent pairs born of a separation; the ports' cooldown;
 * three seats with the craft each sits in; two inputs queued), its tick, the hash of its version-2 body, and how
 * the writing code flew the island on for 600 ticks. The writer is kept as
 * out/scratch/contact-docking/b10/write-v2-fixture.test.ts (scratch).
 *
 * THIS BUILD (version 3) decodes it: nothing protected, every nascent pair born of a separation (what version 2
 * treated every one as: the undock's pair too); it then hashes as its version-3 body; it steps on, tick for tick, as
 * the same island encoded anew and decoded does; and it arrives where the writing code took it, to the bit of every
 * vessel - under the parts and vehicles it was written under, which it carries beside it (fixtures/island-defs.json,
 * `fixtureLibrary`), never data/defs' of the day.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { decodeIsland, ISLAND_CODEC_VERSION, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeVessel, hashBytes } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { loadLibrary, PILOT, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Described {
  tick: number;
  members: { id: string; pilot: string | null; attended: boolean; parts: number; crafts: string[]; vesselHash: string }[];
  seats: { accountId: string; vesselId: string | null; craftId: string | null }[];
  nascentPairs: string[];
  retired: string[];
  captures: number;
}
interface FixtureRecord {
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion2Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v2.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v2.json'), 'utf8')) as FixtureRecord;
});

/** The island as the fixture's record describes one (the vessels by the hash of their codec bytes under the record's definitions hash). */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), vesselHash: hashBytes(encodeVessel(m.vessel, { defsHash: record.defsHash, labels: false, version: 4 /* the record's vessel codec */ })) })),
  seats: [PILOT, 'pilot-b', 'pilot-c'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b}`),
  retired: i.retiredIds().slice(),
  captures: i.captures.length,
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.pilot ?? '-'}`).join()} / ${i.hash()}`;

describe('a version-2 island blob written by the codec of before the step to version 3 (fixtures/island-v2.bin)', () => {
  it('is the blob its record says: version 2 in its header, its length, the hash of its body', () => {
    expect(record.codecVersion).toBe(2);
    expect([bytes[4], bytes[5]]).toEqual([2, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion2Body);
  });

  it('this build decodes it to the island it was written from: the members, the seats in their craft, the nascent pairs of the undock and of the stage, the cooldown, nothing retired; NOTHING PROTECTED AND EVERY NASCENT PAIR BORN OF A SEPARATION (what version 2 treated them all as); and it hashes as its body of this build\'s version from then on', () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThan(2);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(record.at);
    expect(island.members.some((m) => m.protected)).toBe(false);
    expect(island.nascentPairs.map((p) => p.origin)).toEqual(record.at.nascentPairs.map(() => 'separation'));
    const anew = island.encode();
    expect([anew[4], anew[5]]).toEqual([ISLAND_CODEC_VERSION, 0]);
    expect(island.hash()).toBe(islandHash(anew));
    expect(island.hash()).not.toBe(record.hashOfVersion2Body);
    expect(decodeIsland(s.deps, anew).hash()).toBe(island.hash());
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
    // Held WHATEVER THE DAY'S PRODUCT DEFINITIONS ARE (review 2; c9b6ff59): flown under its own frozen definitions, every vessel in the record's own label (`describeIsland`), as fixtureV1.
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
  });
});
