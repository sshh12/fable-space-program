/**
 * A VERSION-8 ISLAND BLOB (contact-docking builder 22, request contact-docking-14: island codec 8, vessel codec 6 - THE IDENTITY
 * BLOCK), WRITTEN BY THE EXPORT OF A COMMIT OF THE STEP (its record names it; the writer is
 * out/scratch/contact-docking/b22/write-v8.test.ts, which runs only in an export), of the fixtures' frozen vehicles: alpha's
 * tower holding ITS OWN COVER WELDED BACK (a count stated) and BETA'S COVER as `apex-cover+2` (an origin and a count stated);
 * delta's tower and the piece cut off it, GAMMA'S COVER IN ITS SECOND GENERATION (`gamma~apex-cover~2`: its root's origin and
 * count and its craft's solo id stated, the craft id `delta.gamma@apex-cover@2`); QUEUED a destruct of that piece; and the ids
 * the writing commit made for every part of every tower cut off (a decoded copy each).
 * THIS BUILD decodes it to the island it was written from; written again it is the blob, byte for byte, in the record's own
 * definitions label; every division of the record makes the writer's ids; it steps on as the same island encoded anew and
 * decoded does, and arrives where the writing code took it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import { decodeIsland, islandHash, type AdvanceReport, type Island } from '@/sim/island';
import { encodeIsland } from '@/sim/island/codec';
import type { IslandImpl } from '@/sim/island/island';
import { CODEC_VERSION, stateHash } from '@/sim/vessel';
import { fixtureLibrary } from './fixtureDefs';
import { loadLibrary, relabelDefs, setup, type Setup } from './helpers';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

interface Described {
  tick: number;
  members: { id: string; mode: string; crafts: string[]; parts: string[]; stateHash: string }[];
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
  hashOfVersion8Body: string;
  at: Described;
  divisions: Division[];
  flownOnByTheWritingCommit: { ticks: number; events: string[]; after: Described };
}

let s: Setup;
let bytes: Uint8Array;
let record: FixtureRecord;
beforeAll(async () => {
  s = setup(fixtureLibrary(await loadLibrary()));
  bytes = new Uint8Array(fs.readFileSync(path.join(dir, 'island-v8.bin')));
  record = JSON.parse(fs.readFileSync(path.join(dir, 'island-v8.json'), 'utf8')) as FixtureRecord;
});

const describeIsland = (i: Island): Described => ({
  tick: i.tick,
  members: i.members.map((m) => ({
    id: m.vessel.id,
    mode: m.mode,
    crafts: m.vessel.crafts.map((c) => `${c.craftId} (parent ${c.parent}, root ${c.root}, solo ${c.solo ?? '-'})`),
    parts: m.vessel.parts.map((p) => `${p.instanceId} (origin ${p.originCraft ?? '-'}~${p.originName ?? '-'}, count ${p.rooted ?? '-'})`),
    stateHash: stateHash(m.vessel),
  })),
  queue: (i as IslandImpl).queue.map((q) => `${q.kind}@${q.tick}`).sort(),
});

const told = (i: Island, r: AdvanceReport): string => `${r.events.map((e) => e.type).join()} / ${r.ops.map((o) => `${o.body.op}:${o.vesselId}`).join()} / ${i.members.map((m) => `${m.vessel.id}:${m.mode}`).join()} / ${i.hash()}`;

describe('a version-8 island blob: the identity block - an origin, counts, a solo id and a craft id of the second form (fixtures/island-v8.bin)', () => {
  it('is the blob its record says: version 8 in its header, its length, the hash of its body; it holds what the design asks of it', () => {
    expect([record.codecVersion, record.vesselCodecVersion]).toEqual([8, 6]);
    expect([bytes[4], bytes[5]]).toEqual([8, 0]);
    expect(bytes.length).toBe(record.bytes);
    expect(islandHash(bytes)).toBe(record.hashOfVersion8Body);
    const by = new Map(record.at.members.map((m) => [m.id, m]));
    expect(by.get('alpha~les')!.parts).toEqual(['les (origin -~-, count -)', 'les-jettison-motor (origin -~-, count -)', 'apex-cover (origin -~-, count 2)', 'apex-cover+2 (origin beta~apex-cover, count 1)']);
    expect(by.get('gamma~apex-cover~2')!.crafts).toEqual(['delta.gamma@apex-cover@2 (parent delta.les, root apex-cover, solo gamma~apex-cover~2)']);
    expect(by.get('gamma~apex-cover~2')!.parts).toEqual(['apex-cover (origin gamma~apex-cover, count 2)']);
    expect(record.at.queue).toHaveLength(1);
    expect(record.at.queue[0]).toMatch(/^destruct@[0-9]+$/);
    expect(record.divisions.map((d) => `${d.of}/${d.cut}: ${d.issued.join()} ${d.crafts.join()}`)).toEqual([
      'alpha~les/les-jettison-motor: alpha~les-jettison-motor alpha.les.les-jettison-motor',
      'alpha~les/apex-cover: alpha~apex-cover~3 alpha.alpha@apex-cover@3',
      'alpha~les/apex-cover+2: beta~apex-cover~2 alpha.beta@apex-cover@2',
      'delta~les/les-jettison-motor: delta~les-jettison-motor delta.les.les-jettison-motor',
    ]);
  });

  it('this build decodes it to the island it was written from; written again it is the blob, byte for byte', () => {
    expect(CODEC_VERSION).toBe(record.vesselCodecVersion);
    const island = decodeIsland(s.deps, bytes);
    expect(island.retiredDroppedOnRead).toEqual([]);
    expect(describeIsland(island)).toEqual(record.at);
    const again = relabelDefs(encodeIsland(island as IslandImpl, true, 8), hashLibrary(s.defs), record.defsHash);
    expect(again).toEqual(bytes);
  });

  it('every division of the record makes, from the same bytes, the ids and the craft ids the writing commit made', () => {
    for (const d of record.divisions) {
      const copy = decodeIsland(s.deps, bytes);
      const m = copy.member(d.of)!;
      copy.applyOp({ op: 'split', slot: m.slot, cutJoints: [m.vessel.parts.findIndex((p) => p.instanceId === d.cut)], newVesselIds: d.issued });
      expect(d.issued.map((id) => copy.member(id)!.vessel.crafts.map((c) => c.craftId).join('+')), `${d.of}/${d.cut}`).toEqual(d.crafts);
      expect(copy.idGuard).toBe(0);
    }
  });

  it("an island so restored steps on, tick for tick, as the same island encoded anew and decoded does - the destruct applied at its tick - and arrives where the writing commit's code took it", () => {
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
    expect(describeIsland(restored)).toEqual(record.flownOnByTheWritingCommit.after);
    expect(restored.member('gamma~apex-cover~2')).toBeNull();
  });
});
