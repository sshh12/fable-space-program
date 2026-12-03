/**
 * THE DECODE SWEEP AT START (docs/ARCHITECTURE.md 7.2, 15.4; server/shard/decodeSweep.ts; the brief's row), on a
 * real `ShardCore` restarted from what its store held: a store with a vessel WRITTEN BY THE PREVIOUS CODEC
 * VERSION (a blob of the released corpus, tests/unit/sim-vessel/corpus) and read UNDER A CHANGED PART DEFINITION
 * (a deploy that gave a capsule a second light, with its entry in the migration registry) OPENS AFTER MIGRATION,
 * the sweep saying what it brought forward; the same store without the registry's entry, and a store with A
 * PLANTED UNDECODABLE ROW (a vessel's bytes cut short; an island checkpoint's bytes damaged), KEEP THE LOBBY
 * CLOSED AND THE ROWS ARE NAMED: no universe is made, nothing is written, a question is answered with the list.
 *
 * AND WHAT THE SWEEP FOUND ON ITS FIRST DAY (the last case; request contact-docking-1): a docked assembly
 * parked by value did not decode from the store. It does since contact-docking's 505f6c08, and the case holds
 * the opening (request server-persistence-7).
 *
 * In the unit rig (the store is the storage contract's reference rules); the same sweep runs in the isolate of
 * the game process on what Postgres held.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DefLibrary, PartDef } from '@/core/contracts/defs';
import { CODEC_VERSION, insertModule, MigrationRegistry, partFingerprint, readHeader } from '@/sim/vessel';
import { DEFAULT_UNIVERSE_RULES } from '@/core/contracts/net';
import { hashLibrary } from '@/core/defs/hash';
import { createBodySystem } from '@/sim/bodies/bodySystem';
import type { Seed } from '../../../server/link/messages';
import { decodeSweep } from '../../../server/shard/decodeSweep';
import { flatTerrain, loadLibrary } from '../session/fixtures';
import { makeRig, type Rig } from './rig';

const corpus = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'sim-vessel', 'corpus');
const orbit = (nu: number): Extract<Seed, { form: 'vehicles' }>['orbit'] => ({ bodyId: 'earth', periapsisAltitude: 400_000, apoapsisAltitude: 400_000, inclinationDeg: 20, lanDeg: 0, argPeDeg: 0, trueAnomalyDeg: nu });
const FERRY = { vehicleId: 'solstice-kestrel', stagesAlreadyFired: 4, ownerId: null };

/** A universe with three ferries parked by value and (unless `fly` is false) a craft in flight, drained: what a deploy finds in the store. */
async function parked(more: Seed[] = [], fly = true): Promise<{ a: Rig; ferries: [string, string, string]; others: string[]; island: string }> {
  const a = await makeRig(null, { rules: 'default' });
  const made = await a.seed({ form: 'vehicles', orbit: orbit(0), crafts: [{ ...FERRY, name: 'One' }] }, { form: 'vehicles', orbit: orbit(60), crafts: [{ ...FERRY, name: 'Two' }] }, { form: 'vehicles', orbit: orbit(120), crafts: [{ ...FERRY, name: 'Three' }] }, ...more);
  const ids = made.made.map((m) => {
    if (!m.ok) throw new Error(m.error);
    return m.vesselId;
  });
  if (fly) {
    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
    a.client(1, { type: 'spawn', reqId: 1, request: { vehicleId: 'meridian-lunar', site: 'ka-lae', pad: 'lc-1', slot: { kind: 'live' }, name: 'Flown' } });
    await a.run(0.5);
    const t0 = await a.liveTick();
    a.client(1, { type: 'input', samples: [{ seq: 1, applyTick: t0 + 12, sasHold: null, throttle: 255, pitch: 0, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 }] }, { type: 'command', cmdId: 7, tick: t0 + 12, command: { kind: 'stage' } });
    await a.run(4);
  } else await a.run(1.5);
  a.tell({ t: 'freeze', reason: 'drain' });
  await a.run(0.2);
  const island = a.last('frozen')!.islands[0]?.islandId ?? '';
  return { a, ferries: [ids[0]!, ids[1]!, ids[2]!], others: ids.slice(3), island };
}

describe('the decode sweep at start (ARCHITECTURE 7.2, 15.4)', () => {
  it('a store written by the previous codec version and read under a changed part definition OPENS AFTER MIGRATION; without the registry\'s entry the lobby stays closed and the vessels are named', async () => {
    // (No flight in this store: an island checkpoint is decoded through the RELEASED registry alone, `decodeIsland`
    // takes no other, and the flown vehicle carries the capsule this case changes; the next case has the checkpoint.)
    const { a, ferries } = await parked([], false);
    // What the store holds of them: each parked vessel by value.
    for (const id of ferries) expect(readHeader(a.stored.dyn.get(id)!).version, `the store holds ${id} by value`).toBe(CODEC_VERSION);

    // THE PREVIOUS CODEC VERSION: the second ferry's bytes are a blob the build before wrote (the released corpus).
    const old = new Uint8Array(fs.readFileSync(path.join(corpus, `coasting.v${CODEC_VERSION - 1}.bin`)));
    expect(readHeader(old).version).toBe(CODEC_VERSION - 1);
    a.stored.dyn.set(ferries[1], old);
    // THE SAME LIBRARY: the store opens, the sweep having decoded every vessel and the checkpoint.
    const same = await a.restart(5);
    expect(same.last('ready')).toMatchObject({ restored: true, sweep: { ok: true, vessels: 3, checkpoints: 0, refused: [], migrated: [] } });
    expect(same.last('ready')!.sweep!.versions).toEqual({ [String(CODEC_VERSION)]: 2, [String(CODEC_VERSION - 1)]: 1 });

    // A DEPLOY THAT CHANGED A PART DEFINITION: the ferry's capsule has a second light.
    const defs = await loadLibrary();
    const was = defs.parts['kestrel-capsule']!;
    const now: PartDef = { ...was, modules: [...was.modules, was.modules.find((m) => m.type === 'light')!] };
    expect(partFingerprint(now)).not.toBe(partFingerprint(was));
    const changed: DefLibrary = { ...defs, parts: { ...defs.parts, [now.id]: now } };
    const migrations = new MigrationRegistry([{ defId: now.id, from: partFingerprint(was), to: partFingerprint(now), describe: 'a second light added', migrate: (saved, def) => insertModule(saved, def, def.modules.length - 1) }]);
    // THE SWEEP'S VERDICT ON THAT STORE, with the entry in the registry: it opens, and what was brought forward is
    // said: every ferry, each capsule by its step. (The sweep itself is called here: a
    // restore decodes through the RELEASED registry alone, `UniverseHost` takes no other, so a universe under a
    // registry of a test's cannot be made; in a build the registry is one, the sweep's and the restore's.)
    const verdict = decodeSweep(changed, hashLibrary(changed), a.stored, { defs: changed, system: createBodySystem(changed), terrain: flatTerrain(changed), rules: DEFAULT_UNIVERSE_RULES }, () => 0, migrations);
    expect(verdict).toMatchObject({ ok: true, vessels: 3, checkpoints: 0, refused: [], refusedCount: 0, otherLibrary: 3 });
    // (All three: THE BLOB OF THE PREVIOUS CODEC VERSION carries that capsule too, and is read and brought forward in one decode.)
    expect(verdict.migrated.map((m) => m.key).sort()).toEqual([...ferries].sort());
    for (const m of verdict.migrated) expect(m.parts.map((p) => [p.defId, p.steps])).toEqual([['kestrel-capsule', ['a second light added']]]);

    // THE SAME DEPLOY WITHOUT THE ENTRY: the lobby stays closed, and the three vessels are named with their part.
    const c = await a.restart(5, { defs: changed });
    expect(c.last('ready')).toBeUndefined();
    const closed = c.last('closed')!;
    expect(closed.sweep).toMatchObject({ ok: false, refusedCount: 3, vessels: 0, checkpoints: 0 });
    expect(closed.sweep.refused.map((r) => [r.table, r.key]).sort()).toEqual(ferries.map((id) => ['vessel_dyn', id]).sort());
    for (const r of closed.sweep.refused) expect(r.error).toMatch(/definition "kestrel-capsule" was [0-9a-f]{16} when this was written and is [0-9a-f]{16} now/);

    // THE LOBBY OF THE SAME LIBRARY IS OPEN: a session is taken and a document answered.
    same.tell({ t: 'open', session: 1, accountId: 'acc-9', callsign: 'NEW', token: 'tok-9', resume: false });
    await same.run(0.3);
    expect(same.last('opened')).toMatchObject({ ok: true });
    expect((await same.ask<{ lobby: { passive: number } }>('status')).lobby.passive).toBe(3);
  });

  it('A PLANTED UNDECODABLE ROW KEEPS THE LOBBY CLOSED AND IS NAMED: a vessel\'s bytes cut short and an island checkpoint damaged; no universe is made, nothing is written, a question is answered with the list; the rows put right, the same store opens', async () => {
    const { a, ferries, island } = await parked();
    const vessel = a.stored.dyn.get(ferries[0])!;
    const checkpoint = a.stored.islands.get(island)!.checkpoint!;
    const whole = checkpoint.bytes!;
    a.stored.dyn.set(ferries[0], vessel.slice(0, Math.floor(vessel.length / 2)));
    const damaged = whole.slice();
    for (let i = 8; i < 40; i++) damaged[i] = damaged[i]! ^ 0xff;
    checkpoint.bytes = damaged;
    const seqBefore = a.stored.seq;

    const b = await a.restart(5);
    expect(b.last('ready')).toBeUndefined();
    const closed = b.last('closed')!;
    expect(closed.sweep.ok).toBe(false);
    expect(closed.sweep.refused.map((r) => [r.table, r.key])).toEqual([['vessel_dyn', ferries[0]], ['island_ckpt', island]]);
    for (const r of closed.sweep.refused) expect(r.error.length).toBeGreaterThan(10);
    expect(b.logged.map((l) => l.event)).toEqual(['decode-sweep-refused']);
    // NO UNIVERSE: a socket's session is not opened, a question is answered with the list, nothing is written.
    b.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: true });
    await b.run(0.3);
    expect(b.last('opened')).toBeUndefined();
    expect(await b.ask<{ closed: boolean; sweep: { refused: unknown[] } }>('state')).toMatchObject({ closed: true, sweep: { refused: closed.sweep.refused } });
    expect(b.said.filter((m) => m.t === 'batch')).toEqual([]);
    expect(a.stored.seq).toBe(seqBefore);

    // THE ROWS PUT RIGHT: the same store opens, the flight where the drain left it.
    a.stored.dyn.set(ferries[0], vessel);
    checkpoint.bytes = whole;
    const c = await a.restart(5);
    expect(c.last('ready')).toMatchObject({ restored: true, sweep: { ok: true, vessels: 3, checkpoints: 1 } });
    expect(c.last('ready')!.islands.map((i) => i.islandId)).toContain(island);
  });

  it('A DOCKED ASSEMBLY PARKED BY VALUE OPENS AFTER THE SWEEP (what the sweep found on its first day, request contact-docking-1, mended by contact-docking\'s 505f6c08; request server-persistence-7): the assembly is among the vessels the sweep decoded, nothing is refused, and its three craft are there', async () => {
    // (Until 505f6c08 the vessel codec refused a docked port's `peer`, and this case held the refusal: a lobby with
    // a parked assembly stayed closed. A docked port decodes now; the rollout row's parked assembly can be restarted.)
    const { a, others } = await parked([{ form: 'vehicles', orbit: orbit(200), crafts: [{ vehicleId: 'solstice-atoll', stagesAlreadyFired: 4, ownerId: null }, { ...FERRY }, { vehicleId: 'solstice-pelican', stagesAlreadyFired: 4, ownerId: null }] }]);
    const assembly = others[0]!;
    expect(a.stored.dyn.has(assembly)).toBe(true);
    const b = await a.restart(5);
    expect(b.last('closed'), 'the store with a docked assembly opens').toBeUndefined();
    // Four vessels by value (the three ferries and the assembly of three craft) and the flight's checkpoint:
    // nothing refused, nothing brought forward, the restore exact.
    const ready = b.last('ready')!;
    expect(ready.sweep).toMatchObject({ ok: true, refused: [], vessels: 4, checkpoints: 1 });
    expect(ready.restoredInexact).toEqual([]);
    const row = (await b.state()).rows.find((r) => r.id === assembly)!;
    expect(row.crafts).toHaveLength(3);
    // The vessel as the store holds it after the restart is the one that was parked, to the byte.
    expect(Buffer.from(b.stored.dyn.get(assembly)!).equals(Buffer.from(a.stored.dyn.get(assembly)!))).toBe(true);
  });
});
