/**
 * THE SECOND VERSION-7 ISLAND BLOB (contact-docking builder 22, item 0 of request contact-docking-14: what island codec 7 /
 * vessel codec 5 can hold that the step to island codec 8 / vessel codec 6 reads anew and no fixture held, written FROM AN
 * EXPORT of a commit that writes version 7 BEFORE ANY BYTE CHANGED).
 *
 * `fixtures/island-v7b.bin` was written by the export of the commit its record names (`git archive` through
 * tools/dev/at-head.mjs; the writer is out/scratch/contact-docking/b22/write-v7b.test.ts, which runs only in an export), of
 * the fixtures' frozen vehicles (`fixtureLibrary`): seven pieces of debris of wrecks "w", "t", "u", "z" whose welds were made
 * by islands under a vessel budget of one and whose cuts by the island's own break, moved in by value -
 *  - a piece ALIVE UNDER A COUNTED GENERATION ("w~apex-cover~2") and the tower it left, both keeping the lineage's ENDED
 *    RECORD (w, apex-cover, through 1), the part no longer in the tower;
 *  - a tower that welded its own cover, lost it and WELDED IT AGAIN (the record through 2, the part aboard);
 *  - a SIBLING of that lineage (a fairing panel of wreck t) keeping the record WITHOUT THE PART;
 *  - a tower holding the cover of ANOTHER WRECK under its own name ("apex-cover") and a third wreck's RENAMED "apex-cover+2";
 *  - THE PIECE REVIEW 3's FINDING 1 NAMES: another wreck's cover alive as "z~apex-cover", the tower that lost it holding a
 *    fourth wreck's cover under the name "apex-cover" again, and wreck z's OWN cover QUEUED AS AN `add` (refused at its
 *    tick: Already a member) - two parts the bytes give one lineage and one name;
 * and THE IDS THE WRITING COMMIT ISSUED for every division its record lists (each part of each tower cut off its parent, on
 * a decoded copy each): what a later build must issue from the same bytes (contact-docking-14.design.md 3.3).
 *
 * THIS BUILD decodes it to the island it was written from; written again it is the blob, byte for byte, in the record's own
 * definitions label; every division of the record issues the writing commit's ids; it steps on as the same island encoded
 * anew and decoded does, and arrives where the writing code took it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { CODEC_VERSION, encodeVessel, hashBytes, originOf, type Vessel } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { endedOf, loadLibrary, relabelDefs, retiredOfCounts, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Member {
  id: string;
  mode: string;
  crafts: string[];
  parts: string[];
  vesselHash: string;
  endedIds: string[];
}
interface Described {
  tick: number;
  members: Member[];
  retired: string[];
  queue: string[];
}
interface Division {
  of: string;
  cut: string;
  issued: string[];
  crafts: string[];
}
interface FixtureRecord {
  commit: string;
  codecVersion: number;
  vesselCodecVersion: number;
  defsHash: string;
  bytes: number;
  hashOfVersion7Body: string;
  at: Described;
  divisions: Division[];
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v7b.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v7b.json'), 'utf8')) as FixtureRecord;
});

/** A member's vessel by the hash of its blob in the record's vessel codec (5), under the record's definitions label, without labels. */
const vesselHash = (v: Vessel): string => hashBytes(encodeVessel(v, { defsHash: record.defsHash, labels: false, version: 5 }));

/**
 * The island as the record describes it, AS THIS BUILD STATES IT (island codec 8, vessel codec 6): a member's ended ids are the
 * ENDED records its parts' counts say (what it writes in vessel codec 5), the retired list what the members' counts say (way
 * 2's derived list).
 */
const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({
    id: m.vessel.id,
    mode: m.mode,
    crafts: m.vessel.crafts.map((c) => `${c.craftId} (parent ${c.parent}, root ${c.root})`),
    parts: m.vessel.parts.map((p) => p.instanceId),
    vesselHash: vesselHash(m.vessel),
    endedIds: endedOf(m.vessel),
  })),
  retired: retiredOfCounts(i),
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
});

/**
 * THE TWO ENDED RECORDS THIS BUILD'S READER DROPS (src/sim/vessel/ident.ts R4): a record raises the count of the parts of
 * its origin IN ITS VESSEL, and these two name none - the tower that lost its cover (the part is in the piece `w~apex-cover~2`,
 * with its count) and the sibling panel (the cover is in `t~les`, with its count). They guard nothing: a part brings its own
 * count wherever it goes. Their members are written again without them (their vessel hash in version 5 is another).
 */
const DROPPED: Record<string, string> = { 't~fairing#panel0': 't~apex-cover through 2', 'w~les': 'w~apex-cover through 1' };
/** A description with the two members whose records were dropped as this build has them: no ENDED record, the hash not held here. */
const asRead = (d: Described): Described => ({ ...d, members: d.members.map((m) => (m.id in DROPPED ? { ...m, endedIds: [], vesselHash: '-' } : m)) });

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.mode}`).join()} / ${i.hash()}`;

/** The division of the record on a decoded copy: the part `cut` of member `of` cut off its parent, stating the ids the writer's island issued (the island issues its own and holds them against these: `IslandOpError` 'ids' when they differ). */
function divide(d: Division): Island {
  const copy = decodeIsland(s.deps, bytes);
  const m = copy.member(d.of)!;
  copy.applyOp({ op: 'split', slot: m.slot, cutJoints: [m.vessel.parts.findIndex((p) => p.instanceId === d.cut)], newVesselIds: d.issued });
  return copy;
}

describe('the second version-7 island blob: counted generations, ended records with and without their parts, other wrecks\' covers under a tower\'s names, and the piece of review 3\'s finding 1 with its twin queued (fixtures/island-v7b.bin)', () => {
  it('is the blob its record says: version 7 in its header, its length, the hash of its body; it holds what the design asks of it', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([7, 5]);
    expect([bytes[4], bytes[5]]).toEqual([7, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion7Body);
    const by = new Map(record.at.members.map((m) => [m.id, m]));
    // A counted generation alive, with its lineage's record; the tower it left keeps the record without the part.
    expect(by.get('w~apex-cover~2')!.endedIds).toEqual(['w~apex-cover through 1']);
    expect(by.get('w~les')!.endedIds).toEqual(['w~apex-cover through 1']);
    expect(by.get('w~les')!.parts).not.toContain('apex-cover');
    // A record through 2 with the part aboard; a sibling of the lineage with the record and without the part.
    expect(by.get('t~les')!.endedIds).toEqual(['t~apex-cover through 2']);
    expect(by.get('t~les')!.parts).toContain('apex-cover');
    expect(by.get('t~fairing#panel0')!.endedIds).toEqual(['t~apex-cover through 2']);
    // Two other wrecks' covers under the tower's names; the fault's piece alive and the tower holding a cover of that name.
    expect(by.get('u~les')!.parts).toEqual(['les', 'les-jettison-motor', 'apex-cover', 'apex-cover+2']);
    expect(by.get('z~apex-cover')!.crafts).toEqual(['z.les.apex-cover (parent z.les, root apex-cover)']);
    expect(by.get('z~les')!.parts).toContain('apex-cover');
    expect(record.at.queue).toHaveLength(1);
    expect(record.at.queue[0]).toMatch(/^add@[0-9]+$/);
    // The writer's divisions: every part of every tower; the one where the island's membership answered.
    expect(record.divisions.map((d) => `${d.of}/${d.cut}`).sort()).toEqual(['t~les/apex-cover', 't~les/les-jettison-motor', 'u~les/apex-cover', 'u~les/apex-cover+2', 'u~les/les-jettison-motor', 'w~les/les-jettison-motor', 'z~les/apex-cover', 'z~les/les-jettison-motor']);
    expect(record.divisions.find((d) => d.of === 'z~les' && d.cut === 'apex-cover')!.issued).toEqual(['z~apex-cover~2']);
  });

  it('this build (island codec 8, vessel codec 6) decodes it to the island it was written from, EACH ENDED RECORD READ INTO THE COUNT OF THE PART IT NAMES IN ITS VESSEL - the two that name none dropped and named; written again in 7 it reads back to the same island, and is the blob but for those two', () => {
    expect([record.vesselCodecVersion, CODEC_VERSION]).toEqual([5, 6]);
    const island = decodeIsland(s.deps, bytes);
    expect(island.retiredDroppedOnRead).toEqual(Object.entries(DROPPED).map(([id, e]) => `${e} (${id})`));
    expect(island.retiredIds()).toEqual([]);
    expect(asRead(describeIsland(island))).toEqual(asRead(record.at));
    // The counts: the counted generation's root 2, the tower's cover 2 (welded twice), nothing else.
    const counts = island.members.flatMap((m) => m.vessel.parts.filter((p) => p.rooted !== undefined).map((p) => `${m.vessel.id}/${p.instanceId}:${p.rooted}`));
    expect(counts).toEqual(['t~les/apex-cover:2', 'w~apex-cover~2/apex-cover:2']);
    // NO PART OF ANOTHER WRECK IS READ AS ITS OWN WRECK'S: bytes of before do not say where a part came from (R1) - the twins
    // of z (wreck q's cover alive as z~apex-cover, wreck r's in z's tower) are two parts of one origin, as the old scheme named them.
    const z = ['z~apex-cover', 'z~les'].map((id) => island.member(id)!.vessel).map((v) => originOf(v, v.parts.find((p) => p.instanceId === 'apex-cover')!));
    expect(z).toEqual([{ craft: 'z', name: 'apex-cover' }, { craft: 'z', name: 'apex-cover' }]);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 7), hashLibrary(s.defs), record.defsHash);
    expect(again.length).toBeLessThan(bytes.length);
    const reread = decodeIsland(s.deps, again);
    expect(reread.retiredDroppedOnRead).toEqual([]);
    expect(describeIsland(reread)).toEqual(describeIsland(island));
    expect(relabelDefs(encodeIsland(reread as IslandImpl, true, 7), hashLibrary(s.defs), record.defsHash)).toEqual(again);
  });

  it('every division of the record makes, from the same bytes, the ids the writing commit issued (contact-docking-14.design.md 3.3) - THE GUARD answering where the old island\'s membership did, counted; the craft ids by S4', () => {
    /** The craft ids this build makes where they are not the old rule's: a cover's third piece (S4), and the guard's piece (its craft id follows its solo id). */
    const crafts: Record<string, string> = { 't~les/apex-cover': 't.t@apex-cover@3', 'z~les/apex-cover': 'z.z@apex-cover@2' };
    for (const d of record.divisions) {
      const copy = divide(d);
      const key = `${d.of}/${d.cut}`;
      expect(d.issued.map((id) => copy.member(id)!.vessel.crafts.map((c) => c.craftId).join('+')), key).toEqual(key in crafts ? [crafts[key]] : d.crafts);
      expect(copy.idGuard, key).toBe(key === 'z~les/apex-cover' ? 1 : 0);
      // No two members bear one vessel id or one craft id.
      const craftIds = copy.members.flatMap((m) => m.vessel.crafts.map((c) => c.craftId));
      expect(new Set(craftIds).size, key).toBe(craftIds.length);
    }
  });

  it('an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - the queued add of the twin refused at its tick - and arrives where the writing commit\'s code took it', () => {
    const restored = decodeIsland(s.deps, bytes);
    const anew = decodeIsland(s.deps, restored.encode());
    restored.recordOps = true;
    anew.recordOps = true;
    const events: string[] = [];
    for (let i = 0; i < record.flownOnByTheWritingCommit.ticks; i++) {
      const r = restored.step();
      for (const e of r.events) if (e.type !== 'engineIgnition' && e.type !== 'engineShutdown') events.push(`${e.type}@+${i}`);
      expect(told(restored, r), `tick +${i}`).toBe(told(anew, anew.step()));
    }
    expect(restored.encode()).toEqual(anew.encode());
    expect(events).toEqual(record.flownOnByTheWritingCommit.events);
    const after = describeIsland(restored);
    expect(asRead(after)).toEqual(asRead(record.flownOnByTheWritingCommit.after));
    expect(after.queue).toEqual([]);
    expect(after.members.map((m) => m.id)).toEqual(record.at.members.map((m) => m.id));
  });
});
