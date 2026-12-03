/**
 * TWO HOSTS ON ONE DIRECTORY: AN EFFECT IS TAKEN BY ITS ADDRESSEE (request universe-directory-25, item 1, commit 5;
 * `DirectoryEndpoint.routed`; docs/handoff/universe-directory.md, 0.00000000000000000.T, D2 and D5; switch
 * `effects.routed`).
 *
 * With one host everything the directory decides passes through the host that drains it. With two, whoever
 * drained first took everything: a stamped input, a hand-over and a decision for a session of an island the
 * OTHER host holds were handed to a host that does not hold it, which drops them; and what the directory
 * decided for a session was told by the stream of whoever drained, in a sequence its island's events are not
 * numbered in.
 *
 * THE RIG: one `Universe`, two hosts, each over a mirror of its own with no directory beside it (two workers'
 * shape: ./portRig.ts), an `IslandStream` beside each host, ONE `DirectoryDocuments` and ONE `TakeJoin` where the
 * directory stands. THE PLACEMENT is the server's of today: every island of a clock about a body on one host.
 * Ann flies on the live clock, on the first host (which also holds what is outside the islands); Bob flies on a
 * clock of his own, and his island is migrated to the second host before his session is handed anything.
 *
 * THE LINE: the same script flown in one isolate (one host that holds the `Universe`, `HostMessages`) and on the
 * two hosts hands every session THE SAME MESSAGES, ENTRY FOR ENTRY, bytes included: every take and every key.
 */
import { describe, expect } from 'vitest';
import { WARP_LEVELS } from '@/core/contracts/defs';
import type { ServerMessage } from '@/core/contracts/net';
import { UniverseHost, type SeatInput } from '@/universe/host';
import { IslandStream, type DirectoryDocuments, type HostMessages, type TakeJoin } from '@/universe/messages';
import { FERRY, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';
import { messagesOver, mirrorEnds, mirrorPort } from './portRig';
import { wireExact } from './replica';

const PILOTS = ['ann', 'bob'] as const;
const SLICES = 200;

const text = (m: unknown): string => JSON.stringify(m, (_k, v: unknown) => (v instanceof Uint8Array ? `bytes:${Buffer.from(v).toString('base64')}` : v));

interface Flown {
  /** What every session was handed, a line an entry: the slice, the account, a take's message or a key. */
  lines: string[];
  /** Effects each host carried out and told its listeners, by host. */
  effects: number[];
  /** The islands each host holds at the end, and what its endpoint says it holds. */
  holds: string[][];
  held: string[][];
  islands: { ann: string; bob: string };
  rates: number[];
}

async function flown(hosts: 1 | 2): Promise<Flown> {
  const rg: HostRig = await hostRig(undefined, { recordOps: true, padDuties: false, port: hosts === 1 ? 'direct' : 'mirror-split' });
  const feed: HostMessages = messagesOver(rg.host, rg.u);
  const documents: DirectoryDocuments = feed.documents;
  const join: TakeJoin = feed.joined;
  // Two craft half a thousand kilometres apart: they cannot meet in this flight.
  rg.ship('alpha', 'ann', { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, FERRY);
  rg.ship('beta', 'bob', { x: 0, y: 500_000, z: 0 }, { x: 0, y: 0, z: 0 }, FERRY);
  const ann = rg.seat('ann', 'alpha').islandId;
  rg.seat('bob', 'beta');
  const rate = (factor: number): void => {
    const clock = rg.u.clocks.get(rg.u.pilots.get('bob')!.clockId!)!;
    expect(rg.u.timeRequest('bob', Math.floor(rg.u.tickOf(clock)), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(factor as (typeof WARP_LEVELS)[number]) })).toMatchObject({ ok: true });
  };
  // Bob's clock is his own from here (a rate of his own forks him off the live clock, into an island of that clock).
  rate(2);
  rg.host.settle();
  const bob = rg.u.vessels.get('beta')!.islandId!;
  expect(rg.u.islands.get(bob)!.clockId).not.toBe(rg.u.islands.get(ann)!.clockId);
  const all: UniverseHost[] = [rg.host];
  const streams = new Map<string, IslandStream>();
  if (hosts === 2) {
    // THE SECOND HOST, over a mirror and an endpoint of its own on the one directory; Bob's island goes to it by value.
    const second = new UniverseHost({ universe: mirrorPort(rg.u, { alone: true }), terrain: rg.host.terrain, recordOps: true, padDuties: false });
    const ends = mirrorEnds(second.u)!;
    ends.endpoint.listen((effect, at) => documents.effect(effect, at));
    const stream = new IslandStream(second, { told: (effect, at) => ends.port.told(effect, at) });
    const moving = rg.host.emigrate(bob);
    expect(moving).not.toBeNull();
    second.immigrate(moving!);
    // (Her island changed hosts: what was decided for the sessions so far is before everything the new holder's stream says. Nothing was lost.)
    documents.restarted();
    join.restarted(Number.MAX_SAFE_INTEGER);
    all.push(second);
    streams.set('bob', stream);
  }
  const effects = all.map(() => 0);
  all.forEach((host, i) => host.taps.push({ effect: () => void effects[i]!++ }));
  const hostOf = (accountId: string): UniverseHost => {
    const islandId = rg.u.vessel(rg.u.pilots.get(accountId)!.vesselId!)!.islandId!;
    return all.find((h) => h.islands.has(islandId))!;
  };
  const input = (accountId: string, what: SeatInput): void => {
    expect(hostOf(accountId).input(accountId, what).acceptance.accepted, `${accountId}: ${what.kind}`).toBe(true);
  };
  const lever = (accountId: string, vesselId: string, throttle: number): void => input(accountId, { kind: 'controls', vesselId, controls: wireExact({ throttle }), sasHold: null });
  const out: Flown = { lines: [], effects, holds: [], held: [], islands: { ann, bob }, rates: [] };
  for (let k = 0; k < SLICES; k++) {
    if (k === 5) lever('ann', 'alpha', 1);
    if (k === 10) lever('bob', 'beta', 1);
    if (k === 40) rate(1);
    if (k === 60) input('ann', { kind: 'command', vesselId: 'alpha', command: { kind: 'stage' } });
    if (k === 80) rg.u.effect({ kind: 'notice', accountIds: ['ann', 'bob'], notice: 'info', text: 'A word to both', vesselIds: [], untilUpMs: null });
    if (k === 100) rate(2);
    if (k === 120) input('bob', { kind: 'command', vesselId: 'beta', command: { kind: 'stage' } });
    if (k === 150) lever('ann', 'alpha', 0.5);
    if (k === 151) lever('bob', 'beta', 0.5);
    rg.time.advance(k % 3 === 2 ? 34 : 33);
    for (const host of all) await host.runAwaited({ upMs: rg.time.upMs() });
    for (const accountId of PILOTS) {
      // (A gateway: the stream of the host that holds the session's island, the documents where the directory stands, joined by their places.)
      const stream = streams.get(accountId) ?? feed.stream;
      const taken = stream.take(accountId);
      const messages: ServerMessage[] = join.join(accountId, taken, documents.take(accountId, taken));
      for (const m of messages) out.lines.push(`${k} ${accountId} take ${text(m)}`);
      out.lines.push(`${k} ${accountId} key ${text(stream.key(accountId)?.message ?? null)}`);
    }
    if (k === 110) out.rates.push(all.find((h) => h.islands.has(bob))!.islands.get(bob)!.island.rate);
  }
  out.holds = all.map((h) => [...h.islands.keys()].sort());
  out.held = all.map((h) => mirrorEnds(h.u)?.endpoint.held ?? [...h.islands.keys()].sort());
  for (const host of all) host.dispose();
  return out;
}

describe('two hosts on one directory: an effect is taken by its addressee (request universe-directory-25, item 1, commit 5)', () => {
  rule('effects.routed', 'the same script in one isolate and on two hosts, each over a mirror of its own, the islands of the second clock on the second host: every session is handed the same messages, entry for entry; what was decided for an island reached the host that holds it, and what was decided for a session was told by the stream of the host that holds its island', async () => {
    const one = await flown(1);
    const two = await flown(2);
    // THE PLACEMENT: each island on its host, and the directory's side knows which (`DirectoryEndpoint.held`).
    expect(two.holds).toEqual([[two.islands.ann], [two.islands.bob]]);
    expect(two.held).toEqual([[two.islands.ann], [two.islands.bob]]);
    // BOTH HOSTS CARRIED OUT WHAT WAS THEIRS (the second: the rates of Bob's clock, his stage's seat, the word to both).
    expect(two.effects[1]!).toBeGreaterThan(3);
    expect(two.rates, 'the rate Bob asked for at slice 100 reached his island on the second host').toEqual(one.rates);
    expect(one.rates).toEqual([2]);
    // THE LINE.
    expect(one.lines.length).toBeGreaterThan(SLICES * 2);
    const at = one.lines.findIndex((l, i) => l !== two.lines[i]);
    expect(at < 0 ? '' : `entry ${at}:\n  two hosts: ${(two.lines[at] ?? '(none)').slice(0, 1500)}\n one isolate: ${one.lines[at]!.slice(0, 1500)}`).toBe('');
    expect(two.lines.length).toBe(one.lines.length);
    // (The flight did what the line is for: both sessions were handed operations, acknowledgements, a decision of the directory and their clocks.)
    for (const accountId of PILOTS) {
      const mine = one.lines.filter((l) => l.includes(` ${accountId} take `));
      for (const type of ['islandEnter', 'inputAck', 'notice', 'clock', 'event']) expect(mine.some((l) => l.includes(`"type":"${type}"`)), `${accountId} was handed a ${type}`).toBe(true);
    }
    console.log(`two hosts on one directory: ${one.lines.length} entries compared entry for entry over ${SLICES} control ticks, 0 differ; the second host carried out ${two.effects[1]} effects, the first ${two.effects[0]}`);
  }, 300_000);
});
