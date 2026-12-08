/**
 * A VERSION-1 ISLAND BLOB, WRITTEN BY THE CODEC OF BEFORE THE VERSION STEP (the lead's order of 2026-12-03, for the
 * server: an island is restored from stored bytes after a rollout, and a pilot keeps her flight across a deploy).
 *
 * `fixtures/island-v1.bin` was written by commit d8b9b23d, the parent of 3a66d9f1 (where `ISLAND_CODEC_VERSION`
 * became 2), in an export of that commit: no build after it can write one with that code. `fixtures/island-v1.json`
 * says what is in it (a station nobody flies and a piloted ferry twelve ticks into a soft capture, her levers
 * latched, two inputs queued), its tick, the hash of its version-1 body, and how THE WRITING COMMIT'S CODE flew
 * the island on for 720 ticks (through the queued inputs and the hard dock). The writer is kept as
 * out/scratch/contact-docking/b7-write-v1-fixture.test.ts (scratch: it runs only in such an export).
 *
 * THIS BUILD decodes it; the island then hashes as its version-2 body; it steps on, tick for tick, as the same
 * island encoded anew and decoded does; and it arrives where the writing commit's code took it, to the bit of
 * every vessel - UNDER THE PARTS AND VEHICLES IT WAS WRITTEN UNDER, WHICH IT CARRIES BESIDE IT (fixtures/island-defs.json,
 * `fixtureLibrary`: builder 15, after c9b6ff59 moved a product vehicle it names), never data/defs' of the day.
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
  seats: { accountId: string; vesselId: string | null }[];
  captures: number;
}
interface FixtureRecord {
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion1Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v1.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v1.json'), 'utf8')) as FixtureRecord;
});

/** The island as the fixture's record describes one (the vessels by the hash of their codec bytes under the record's definitions hash). */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), vesselHash: hashBytes(encodeVessel(m.vessel, { defsHash: record.defsHash, labels: false, version: 4 /* the record's vessel codec */ })) })),
  seats: [PILOT, 'pilot-b'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null })),
  captures: i.captures.length,
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.pilot ?? '-'}`).join()} / ${i.hash()}`;

describe('a version-1 island blob written by the codec of before the version step (fixtures/island-v1.bin)', () => {
  it('is the blob its record says: version 1 in its header, its length, the hash of its body', () => {
    expect(record.codecVersion).toBe(1);
    expect([bytes[4], bytes[5]]).toEqual([1, 0]);
    expect(bytes.length).toBe(record.bytes);
    // (The hash of a blob is the hash of ITS body, in whatever version it was written: what a store kept beside the bytes.)
    expect(islandHash(bytes)).toBe(record.hashOfVersion1Body);
  });

  it('this build decodes it to the island it was written from; nothing is retired, the pilot\'s seat is in her ferry\'s craft; and it hashes as its body of this build\'s version from then on', () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThan(1);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(record.at);
    expect(island.seatOf(PILOT)).toMatchObject({ vesselId: 'visitor', craftId: 'visitor', controls: { roll: 0.125 } });
    expect(island.retiredIds()).toEqual([]);
    // (Version 3: nothing protected.)
    expect(island.members.map((m) => m.protected)).toEqual([false, false]);
    const anew = island.encode();
    expect([anew[4], anew[5]]).toEqual([ISLAND_CODEC_VERSION, 0]);
    expect(island.hash()).toBe(islandHash(anew));
    expect(island.hash()).not.toBe(record.hashOfVersion1Body);
    expect(decodeIsland(s.deps, anew).hash()).toBe(island.hash());
  });

  it('an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - and arrives where the writing commit\'s code took it', () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    restored.recordOps = true;
    anew.recordOps = true;
    const events: string[] = [];
    const n = record.flownOnByTheWritingCommit.ticks;
    for (let i = 0; i < n; i++) {
      const r = restored.step();
      for (const e of r.events) if (e.type === 'docked' || e.type === 'dockCapture') events.push(`${e.type}@+${i}`);
      const want = told(anew, anew.step());
      expect(told(restored, r), `tick +${i}`).toBe(want);
    }
    expect(restored.encode()).toEqual(anew.encode());
    // THE FLIGHT OF THE WRITING COMMIT: the same events at the same ticks, every vessel to the bit, the same seats -
    // WHATEVER THE DAY'S PRODUCT DEFINITIONS ARE (review 2: a guard that skipped this when the library had moved held
    // nothing; c9b6ff59: a product vehicle's change moved it). The island is decoded and flown under the parts and vehicles
    // it was written under, frozen beside it (`fixtureLibrary`); every vessel is held to the record in the record's own
    // label (`describeIsland`: a vessel's bytes state the definitions hash they are written under).
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
    // The ferry's pilot is aboard the assembly in HER craft (the station's seat took its helm before the dock): she leaves an undock in her ferry.
    expect(restored.seatOf(PILOT)?.craftId).toBe('visitor');
    expect(restored.seatOf('pilot-b')?.craftId).toBe('station');
  });
});
