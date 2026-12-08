/**
 * A VERSION-5 ISLAND BLOB, WRITTEN BY THE EXPORT OF THE COMMIT THAT CLOSED REVIEW 2'S FIX ROUND (the lead's word of
 * 2026-12-08: version 5 is one version for the whole round, and its fixture is written from an export when the round's last
 * change of the bytes is in - the seat's control point, f27cac62; the round's later commits change no byte's layout).
 *
 * `fixtures/island-v5.bin` was written by the export of the commit its record names (`git archive` through
 * tools/dev/at-head.mjs), by that code and that commit's definitions - the scene of island-v3.bin and island-v4.bin (a
 * station and a crew ferry five ticks after HER UNDOCK; the mission's stack 2 km off five ticks after ITS STAGE; three
 * admitted copies, one COMMITTED; the seats; four inputs queued) and, what version 5 adds, THE STACK'S PILOT'S SEAT STATING
 * HER CONTROL POINT. The writer is out/scratch/contact-docking/b13/write-fixture.test.ts (scratch: it runs only in an export).
 *
 * THIS BUILD decodes it to the island it was written from (the control point with it); written again it is the blob, byte
 * for byte, in the record's own definitions label; it steps on as the same island encoded anew and decoded does, and
 * arrives where the writing code took it, to the bit of every vessel in the record's label - whatever the day's product
 * definitions: it is read and flown under the parts and vehicles of the library it was written under (its record's
 * commit's), which it carries beside it (fixtures/island-defs.json, `fixtureLibrary`), never data/defs'.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, ISLAND_CODEC_VERSION, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { encodeVessel, endedOfId, hashBytes, lineagesOf, stateHash } from '@/sim/vessel';
import { fixtureDefs, fixtureLibrary } from './fixtureDefs';
import { loadLibrary, PILOT, relabelDefs, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Described {
  tick: number;
  members: { id: string; pilot: string | null; attended: boolean; parts: number; crafts: string[]; admittedFromHead: number | null; reservation: string; protected: boolean; weldable: boolean; vesselHash: string }[];
  seats: { accountId: string; vesselId: string | null; craftId: string | null; controlPart: string | null }[];
  nascentPairs: string[];
  retired: string[];
  captures: number;
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion5Body: string;
  at: Described;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v5.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v5.json'), 'utf8')) as FixtureRecord;
});

const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({ id: m.vessel.id, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), admittedFromHead: m.admittedFromHead, reservation: m.reservation, protected: m.protected, weldable: i.weldable(m.vessel.id), vesselHash: hashBytes(encodeVessel(m.vessel, { defsHash: record.defsHash, labels: false, version: 4 /* the record's vessel codec */ })) })),
  seats: [PILOT, 'pilot-b', 'pilot-c'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null, controlPart: i.seatOf(a)?.controlPart ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b} ${p.origin}`),
  retired: i.retiredIds().slice(),
  captures: i.captures.length,
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.pilot ?? '-'}`).join()} / ${i.hash()}`;

describe('a version-5 island blob written by the export of the commit that closed review 2\'s fix round (fixtures/island-v5.bin)', () => {
  it('is the blob its record says: version 5 in its header, its length, the hash of its body', () => {
    expect(record.codecVersion).toBe(5);
    expect([bytes[4], bytes[5]]).toEqual([5, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion5Body);
    // THE FIXTURES' DEFINITIONS ARE THOSE OF THE LIBRARY THIS BLOB WAS WRITTEN UNDER: the same commit, the same library hash.
    expect([fixtureDefs().commit, fixtureDefs().library]).toEqual([record.commit, record.defsHash]);
  });

  it('this build decodes it to the island it was written from, the stack pilot\'s control point with it; written again it is the blob, byte for byte', () => {
    expect(ISLAND_CODEC_VERSION).toBeGreaterThan(5);
    const island = decodeIsland(s.deps, bytes);
    expect(describeIsland(island)).toEqual(record.at);
    expect(record.at.seats.find((x) => x.accountId === 'pilot-c')!.controlPart).not.toBeNull();
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 5), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
    expect(islandHash(again)).toBe(record.hashOfVersion5Body);
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - and arrives where the writing commit's code took it", () => {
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
    // Held whatever the day's product definitions are (c9b6ff59): flown under its own frozen definitions, every vessel in the record's own label.
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
  });
});

/**
 * THE SECOND VERSION-5 BLOB (builder 16, item 0 of the lead's order of 2026-12-08: what version 5 can hold that no fixture
 * held, written FROM AN EXPORT of a commit that writes version 5 before any byte changes). `fixtures/island-v5b.bin`, by the
 * export of the commit its record names (out/scratch/contact-docking/b16/write-v5b.test.ts), the scene built of the fixtures'
 * frozen vehicles: A HELM PASSED BY RULE (the stack's pilot left her seat; the pilot aboard took it), EIGHT PIECES OF DEBRIS
 * PROTECTED - THE CAP - and a protection beyond it queued, THE RETIRED IDS OF EVERY KIND A READER MUST SORT (of a lineage a
 * member holds, with a second generation and a renamed root; of one no member holds; a launched craft's), A U5 CLEARING PAIR,
 * A MERGE TICK, and QUEUED INPUTS OF EVERY KIND NO FIXTURE HELD QUEUED (a command, the levers, a helm hand-over, a timer, the
 * reference, a rate, a protect, a remove, an add, a destruct, a merge withdrawn). A member is held by its state hash.
 */
interface DescribedB {
  tick: number;
  members: { id: string; mode: string; pilot: string | null; attended: boolean; parts: number; crafts: string[]; protected: boolean; weldable: boolean; stateHash: string }[];
  seats: { accountId: string; vesselId: string | null; craftId: string | null; controlPart: string | null }[];
  nascentPairs: string[];
  clearingPairs: string[];
  retired: string[];
  mergeTick: number | null;
  rate: number;
  captures: number;
  queue: string[];
}
interface FixtureRecordB {
  commit: string;
  codecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion5Body: string;
  at: DescribedB;
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: DescribedB };
}

const describeB = (i: Island): DescribedB => ({
  tick: i.tick,
  // (A member by the state hash of its vessel as version 5 knew it: without the ended ids this build's reader gives it, held on their own.)
  members: i.members.map((m) => ({ id: m.vessel.id, mode: m.mode, pilot: m.pilot, attended: m.attended, parts: m.vessel.parts.length, crafts: m.vessel.crafts.map((c) => c.craftId), protected: m.protected, weldable: i.weldable(m.vessel.id), stateHash: stateHash(m.vessel.endedIds.length > 0 ? { ...m.vessel, endedIds: [] } : m.vessel) })),
  seats: ['pilot-c', 'pilot-d'].map((a) => ({ accountId: a, vesselId: i.seatOf(a)?.vesselId ?? null, craftId: i.seatOf(a)?.craftId ?? null, controlPart: i.seatOf(a)?.controlPart ?? null })),
  nascentPairs: i.nascentPairs.map((p) => `${p.a} ${p.b} ${p.origin}`),
  clearingPairs: i.clearingPairs.map((p) => `${p.a} ${p.b} ${p.sinceTick}`),
  retired: i.retiredIds().slice(),
  mergeTick: i.mergeTick,
  rate: i.rate,
  captures: i.captures.length,
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
});

describe('the second version-5 island blob: the helm by rule, the protection cap, retired ids, a clearing pair, a merge tick, every kind of input queued (fixtures/island-v5b.bin)', () => {
  let bytesB: Uint8Array;
  let recordB: FixtureRecordB;
  beforeAll(() => {
    bytesB = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v5b.bin')));
    recordB = JSON.parse(fs.readFileSync(path.join(dir, 'island-v5b.json'), 'utf8')) as FixtureRecordB;
  });

  it('is the blob its record says, and holds what no other fixture holds', () => {
    expect(recordB.codecVersion).toBe(5);
    expect([bytesB[4], bytesB[5]]).toEqual([5, 0]);
    expect(bytesB.length).toBe(recordB.bytes);
    expect(islandHash(bytesB)).toBe(recordB.hashOfVersion5Body);
    const at = recordB.at;
    expect(at.seats.find((x) => x.accountId === 'pilot-c')!.vesselId).toBeNull();
    expect(at.members.find((m) => m.id === 'alpha')!.pilot).toBe('pilot-d');
    expect(at.members.filter((m) => m.protected)).toHaveLength(8);
    expect(at.retired).toHaveLength(8);
    expect(at.clearingPairs).toHaveLength(1);
    expect(at.mergeTick).not.toBeNull();
    expect(new Set(at.queue.map((q) => q.split('@')[0]))).toEqual(new Set(['command', 'controls', 'helm', 'timer', 'reference', 'rate', 'protect', 'remove', 'add', 'destruct', 'mergeAt']));
  });

  /** The ids of the blob's retired list no member can derive (a launched craft's own, one of a lineage no member holds): dropped by this build's reader. */
  const DROPPED = ['gone-2', 'gone~apex-cover'];

  it("this build decodes it to the island it was written from, ITS RETIRED LIST DISTRIBUTED (way 2): each id to every member that holds a craft of its lineage, the two no member can derive dropped and named - and none of them can come back; written again in version 5 it is the blob but for those two", () => {
    const island = decodeIsland(s.deps, bytesB);
    expect(island.retiredDroppedOnRead).toEqual(DROPPED);
    expect(describeB(island)).toEqual({ ...recordB.at, retired: recordB.at.retired.filter((x) => !DROPPED.includes(x)) });
    // WHERE EACH WENT: alpha keeps its lineage's (a part it holds, its second generation, a renamed root, and a part it holds no
    // more - its lineage can derive it again); each wreck's piece keeps its own wreck's.
    const kept = (id: string): unknown => island.member(id)!.vessel.endedIds;
    expect(kept('alpha')).toEqual([
      { lineage: 'alpha', root: 'fairing#panel0', through: 1 },
      { lineage: 'alpha', root: 'les', through: 2 },
      { lineage: 'alpha', root: 'les+2', through: 1 },
    ]);
    expect(kept('wreck-3~apex-cover')).toEqual([{ lineage: 'wreck-3', root: 'fairing#panel0', through: 1 }]);
    expect(kept('wreck-8~les')).toEqual([{ lineage: 'wreck-8', root: 'les-jettison-motor', through: 1 }]);
    for (const m of island.members) if (!['alpha', 'wreck-3~apex-cover', 'wreck-8~les'].includes(m.vessel.id)) expect(m.vessel.endedIds, m.vessel.id).toEqual([]);
    // NONE IS LOST THAT COULD RETURN: a launched craft's own id is derived by that craft alone, which ended; and no member holds
    // a craft of the lineage "gone" - a craft of a lineage comes into being only by a division of one (src/sim/vessel/ended.ts).
    expect(endedOfId('gone-2')).toBeNull();
    for (const m of island.members) expect(lineagesOf(m.vessel).has('gone'), m.vessel.id).toBe(false);
    // Written again in version 5: the blob but for the two ids no member keeps (each its length and its bytes).
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 5), hashLibrary(s.defs), recordB.defsHash);
    expect(again.length).toBe(bytesB.length - DROPPED.reduce((t, x) => t + 1 + x.length, 0));
    const reread = decodeIsland(s.deps, again);
    expect(reread.retiredDroppedOnRead).toEqual([]);
    expect(describeB(reread)).toEqual(describeB(island));
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - and arrives where the writing commit's code took it (every queued input applied: the cap refuses the ninth protection); the destructed wreck's ended id goes away with it", () => {
    const restored = decodeIsland(s.deps, bytesB);
    const anew = decodeIsland(s.deps, restored.encode());
    restored.recordOps = true;
    anew.recordOps = true;
    const events: string[] = [];
    for (let i = 0; i < recordB.flownOnByTheWritingCommit.ticks; i++) {
      const r = restored.step();
      for (const e of r.events) if (e.type !== 'engineIgnition' && e.type !== 'engineShutdown') events.push(`${e.type}@+${i}`);
      const want = told(anew, anew.step());
      expect(told(restored, r), `tick +${i}`).toBe(want);
    }
    expect(restored.encode()).toEqual(anew.encode());
    expect(events).toEqual(recordB.flownOnByTheWritingCommit.events);
    // (The writing commit's island kept every id for its life; here the destructed wreck-8's piece took its own away.)
    const after = recordB.flownOnByTheWritingCommit.after;
    expect(restored.member('wreck-8~les')).toBeNull();
    expect(describeB(restored)).toEqual({ ...after, retired: after.retired.filter((x) => !DROPPED.includes(x) && !x.startsWith('wreck-8~')) });
    expect(restored.member('wreck-9~fairing#panel0')).toBeNull();
  });
});
