/**
 * THE DIRECTORY SEAM, STAGES 1 AND 2 (src/universe/port.ts): `UniverseHost` reaches its directory through
 * `DirectoryPort` and through nothing else, and writes into no record it read. THE SURFACE CANNOT GROW UNSEEN:
 *
 *   by its source   src/universe/host.ts names no `Universe`, `HeldUniverse` or `UniverseCore`; every member it
 *                   reaches on `u` is a member of the port, every member of the port is reached by it, and the
 *                   port is handed to no function but the three that take its rules and its bodies;
 *   by its types    the port's tables hold the records read-only to any depth (`Seen`): a statement of the host
 *                   that writes one does not compile (the compiler is the test; what a host has to say of a
 *                   record is a call: `islandBody`, `nextInputSeq`, `rowSettled`, `clockHeldText`);
 *   as it runs      a host over a proxy that throws at any other member (`strictPort`) flies two pilots under
 *                   thrust beside parked ships with the range's duties on, is killed and restored, and ends in
 *                   the state of the host that was handed the `Universe` itself;
 *   by its size     69 members: the 65 a host reaches (five of them a holder's `docked`, `undocked`, `welded`,
 *                   `restored` and `commit`: requests universe-directory-28, -26 and -25 item 3, the first report of a
 *                   host that restored the islands of one that was gone, and the first touch of a reserved copy,
 *                   group B (i)), and the four the island's stream asks of the one writer and
 *                   of its time where the host stands (`DIRECTORY_PORT_STREAM`: request universe-directory-25).
 *                   A member more or less changes the number in this file.
 *
 * (The compiler says the same of the types: `UniverseHost.u` is a `DirectoryPort`. This says it of a cast, of a
 * helper that is handed the port, and of what runs. A whole suite or a fuzz lane runs behind the proxy with
 * `HOST_RIG_PORT=strict`: ./portRig.ts.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { DIRECTORY_PORT_CALLS, DIRECTORY_PORT_FIELDS, DIRECTORY_PORT_HOLDER_CALLS, DIRECTORY_PORT_MEMBERS, DIRECTORY_PORT_STREAM, directoryOf } from '@/universe/port';
import { controls } from '../unit/sim-island/helpers';
import { FERRY, hostRig, type HostRig } from './hostRig';
import type { PortKind } from './portRig';

const HOST_SOURCE = path.resolve(__dirname, '../../src/universe/host.ts');

/** The source without its comments (a comment may name what the code may not). */
function code(file: string): string {
  return fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** The functions the host hands its port to, each with the members of the port it reaches (its parameter's type says so: `Pick<UniverseCore, ...>`). */
const HANDED_TO: Record<string, readonly string[]> = {
  bandOf: ['system'],
  clearOfPad: ['rules'],
  threatensPad: ['rules', 'system'],
};

describe('the directory port: what a host reaches of its directory (the seam, stages 1 and 2)', () => {
  // (31 calls from universe F24: `padWarm`, a host's word that a pad's ground is warm - request universe-directory-45, way (a).)
  it('has 70 members: 31 calls, 20 tables and fields (four of them the stream\'s), 19 calls of a holder', () => {
    expect(DIRECTORY_PORT_CALLS.length).toBe(31);
    expect(DIRECTORY_PORT_FIELDS.length).toBe(20);
    expect(DIRECTORY_PORT_HOLDER_CALLS.length).toBe(19);
    expect(DIRECTORY_PORT_MEMBERS.length).toBe(70);
    expect(new Set(DIRECTORY_PORT_MEMBERS).size).toBe(70);
    expect([...DIRECTORY_PORT_STREAM]).toEqual(['durableSeq', 'up', 'wall', 'writeSeq']);
    for (const member of DIRECTORY_PORT_STREAM) expect(DIRECTORY_PORT_FIELDS).toContain(member);
  });

  it('a host sets nothing on its port but that it writes the journals and what it hands over at a flush, and no member of the port reaches into the directory by reference', () => {
    const source = code(HOST_SOURCE);
    expect([...new Set([...source.matchAll(/(?<![\w.$])(?:this\.)?u\.(\w+)\s*=(?!=)/g)].map((m) => m[1]))].sort()).toEqual(['hostJournals', 'hostWrites']);
    // (What reached into the directory by reference at stage 1: the forecast chains, the pads' records, the mark of a change.)
    for (const gone of ['chains', 'chainOf', 'pads', 'touch', 'setState']) expect(DIRECTORY_PORT_MEMBERS).not.toContain(gone);
  });

  it('host.ts names no Universe: its one handle on the directory is the port', () => {
    const source = code(HOST_SOURCE);
    expect(source.match(/\b(Universe|HeldUniverse|UniverseCore)\b/g) ?? []).toEqual([]);
    // (What it imports of the directory's modules by name: the port's type, and types of what a call takes.)
    expect(source).toMatch(/import type \{ DirectoryPort, PortVessel \} from '\.\/port';/);
    expect(source.match(/from '\.\/(universe|core)'/g) ?? []).toEqual(["from './core'"]);
    expect(source).toMatch(/import type \{ NewVessel \} from '\.\/core';/);
    // (No way round the type.)
    expect(source.match(/\bu as\b|\buniverse as\b|as any\b/g) ?? []).toEqual([]);
  });

  it('every member host.ts reaches is on the port, and every member of the port is reached by host.ts', () => {
    const source = code(HOST_SOURCE);
    const reached = new Set<string>();
    for (const m of source.matchAll(/(?<![\w.$])(?:this\.)?u\.holder\.(\w+)/g)) reached.add(`holder.${m[1]}`);
    for (const m of source.matchAll(/(?<![\w.$])(?:this\.)?u\.(\w+)/g)) reached.add(m[1]!);
    // The port is handed on to these functions only, and each reaches the stated part of it.
    const handed = new Set<string>();
    for (const m of source.matchAll(/\b(\w+)\((?:this\.)?u\s*[,)]/g)) handed.add(m[1]!);
    expect([...handed].sort()).toEqual(Object.keys(HANDED_TO).sort());
    for (const name of handed) for (const member of HANDED_TO[name]!) reached.add(member);
    // (Nothing else holds the port: it is assigned once, aliased only as `const u = this.u`, and handed to those three.)
    const bare = (source.match(/\bthis\.u\b(?![.\w])/g) ?? []).length;
    const known = [/const u = this\.u;/g, /this\.u = options\.universe;/g, /\b(?:bandOf|clearOfPad|threatensPad)\(this\.u[,)]/g].reduce((n, re) => n + (source.match(re) ?? []).length, 0);
    expect(bare).toBe(known);
    expect((source.match(/this\.u = options\.universe;/g) ?? []).length).toBe(1);
    const port = new Set(DIRECTORY_PORT_MEMBERS);
    expect([...reached].filter((m) => !port.has(m)).sort()).toEqual([]);
    // (What the host does not reach is what the island's stream asks where the host stands, and nothing else.)
    expect([...port].filter((m) => !reached.has(m)).sort()).toEqual([...DIRECTORY_PORT_STREAM].sort());
  });

  it('host.ts walks none of the port\'s tables of islands, rows and clocks, and the sessions only where the order decides nothing', () => {
    // (A mirror keeps those four tables by id: a record that the directory deleted and entered again within one call
    // stands at its old place there. What a host walks IN ORDER, the sets and maps inside a record and the passive
    // index, the mirror keeps in the directory's order: src/universe/mirror.ts, `patchSet`, `patchMap`.)
    const source = code(HOST_SOURCE);
    expect(source.match(/(?<![\w.$])(?:this\.)?u\.(?:islands|vessels|clocks)\.(?:values|keys|entries|forEach)\b|\bof (?:this\.)?u\.(?:islands|vessels|clocks)\b/g) ?? []).toEqual([]);
    // The sessions: who is aboard (collected, then sorted by account), whether any pilot looks at a vessel, and
    // whether any pilot is aboard an island (`crewed`: an island with nobody aboard catches up by itself).
    const walks = source.match(/for \(const p of (?:this\.)?u\.pilots\.values\(\)\)[^\n]*/g) ?? [];
    expect(walks.length).toBe(4);
    for (const walk of walks) expect(/accountIds\.push\(p\.accountId\)|return true;/.test(walk), walk).toBe(true);
    expect((source.match(/accountIds\.sort\(\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  /** Two pilots under thrust in one island, four parked ships beside them, the range's duties on; killed and restored half way. */
  async function flight(port: PortKind): Promise<{ rg: HostRig; state: string }> {
    const rg = await hostRig(undefined, { port });
    rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
    rg.ship('beta', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
    for (let i = 0; i < 4; i++) rg.ship(`parked-${i}`, null, { x: 400 + 300 * i, y: 200 * (i % 3), z: 0 }, v3.zero(), FERRY);
    rg.seat('ann', 'alpha');
    rg.seat('bob', 'beta');
    await rg.fly(2);
    rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
    rg.host.input('bob', { kind: 'controls', vesselId: 'beta', controls: controls({ throttle: 0.05 }), sasHold: null });
    await rg.fly(4);
    await rg.restore();
    rg.u.restarted(false);
    rg.u.socketBack('ann');
    rg.u.socketBack('bob');
    rg.host.settle();
    await rg.fly(4);
    rg.u.flush();
    const islands = [...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}:${h.island.hash()}`).sort();
    const rows = [...rg.u.vessels.values()].map((r) => `${r.id}:${r.status}:${r.islandId}:${r.headTick}:${r.x}:${r.y}:${r.z}`).sort();
    return { rg, state: [...islands, ...rows, `batch ${rg.u.writeSeq}`].join('\n') };
  }

  it('a host behind a proxy that throws at any other member flies, is restored and ends as the host that holds the Universe itself', async () => {
    const direct = await flight('direct');
    const strict = await flight('strict');
    expect(strict.state).toBe(direct.state);
    expect(strict.state).toMatch(/@\d+:/);
    // In process the port IS the directory; behind the proxy it is the proxy of the same one.
    expect(direct.rg.host.u === direct.rg.u).toBe(true);
    expect(directoryOf(direct.rg.host) === direct.rg.u).toBe(true);
    expect(strict.rg.host.u === strict.rg.u).toBe(false);
    direct.rg.host.dispose();
    strict.rg.host.dispose();
  }, 120_000);

  it('the proxy throws where a host would reach beyond the port', async () => {
    const rg = await hostRig(undefined, { port: 'strict' });
    // (Every call of `HolderCalls` is on the port since the host says the first touch, `holder.commit`: the call beyond it is one no holder has.)
    const beyond = rg.host.u as unknown as { connect(accountId: string): unknown; holder: { weld(...args: unknown[]): unknown }; rules: unknown };
    expect(() => beyond.connect('ann')).toThrow(/reached "connect", which is not a member of DirectoryPort/);
    expect(() => beyond.holder.weld('i', 0, 'v')).toThrow(/reached "holder\.weld"/);
    expect(() => void (beyond.rules = {})).toThrow(/set "rules"/);
    rg.host.dispose();
  });
});
