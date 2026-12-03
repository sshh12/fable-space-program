/**
 * A MEASUREMENT FOR THE HAND-OFF'S SECTION "THE DIRECTORY SEAM" (run with `SEAM_REPORT=1`; skipped otherwise):
 * what a `UniverseHost` asks of its `Universe` per control tick, by name: every method it calls and every record
 * table it reads, counted through a proxy of the directory the host is given. (Calls the directory makes on
 * itself are not counted: they are inside it whichever side of a seam it stands on.)
 */
import { describe, expect, it } from 'vitest';
import { v3, type Vec3 } from '@/core/math/vec3';
import { UniverseHost } from '@/universe/host';
import { MemoryStorage } from '@/universe/memory';
import type { Universe } from '@/universe/universe';
import { flatTerrain } from '../unit/session/fixtures';
import { controls, orbiter } from '../unit/sim-island/helpers';
import { rig } from './fixtures';
import { FERRY } from './hostRig';
import { mirrorEnds, mirrorPort } from './portRig';

async function counted() {
  const base = await rig(undefined, undefined, new MemoryStorage(Infinity, null, true));
  const calls = new Map<string, number>();
  const reads = new Map<string, number>();
  const spent = { ms: 0, depth: 0 };
  let on = false;
  const count = (into: Map<string, number>, name: string): void => void (on && into.set(name, (into.get(name) ?? 0) + 1));
  const wrap = <T extends object>(target: T, prefix: string): T =>
    new Proxy(target, {
      get(t, prop) {
        const value = Reflect.get(t, prop, t) as unknown;
        if (typeof prop !== 'string') return value;
        if (typeof value === 'function') {
          return (...args: unknown[]) => {
            count(calls, prefix + prop);
            const from = spent.depth++ === 0 ? performance.now() : 0;
            try {
              return (value as (...a: unknown[]) => unknown).apply(t, args);
            } finally {
              if (--spent.depth === 0 && on) spent.ms += performance.now() - from;
            }
          };
        }
        if (prop === 'holder') return wrap(value as object, 'holder.');
        if (value instanceof Map || value instanceof Set) count(reads, prop);
        return value;
      },
      set: (t, prop, value) => Reflect.set(t, prop, value, t),
    });
  const host = new UniverseHost({ universe: wrap(base.u, '') as Universe, terrain: flatTerrain(base.defs), padDuties: false });
  const leo = base.system.body(base.earth).radius + 400_000;
  const ship = (id: string, owner: string | null, offset: Vec3): void => {
    const vessel = orbiter(base.defs, id, FERRY, base.mu, leo, offset, v3.zero());
    for (const c of vessel.crafts) c.ownerId = owner;
    if (owner !== null) base.u.account(owner);
    host.enter(vessel, base.earth, base.u.liveTick());
  };
  const seat = (accountId: string, vesselId: string): void => {
    base.u.connect(accountId, accountId.toUpperCase());
    expect(base.u.attach(accountId, vesselId).ok).toBe(true);
    host.settle();
  };
  /** `seconds` of flight in control-tick slices; returns what was counted per control tick and the directory's share of the time. */
  const fly = async (seconds: number, measure: boolean): Promise<string> => {
    calls.clear();
    reads.clear();
    spent.ms = 0;
    on = measure;
    const slices = Math.round(seconds * 30);
    const t0 = performance.now();
    for (let k = 0; k < slices; k++) {
      base.time.advance(k % 3 === 2 ? 34 : 33);
      await host.runAwaited({ upMs: base.time.upMs() });
    }
    const total = performance.now() - t0;
    on = false;
    const per = (m: Map<string, number>): string => [...m].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${(n / slices).toFixed(2)}`).join(', ');
    const sum = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);
    return `${(sum(calls) / slices).toFixed(1)} calls and ${(sum(reads) / slices).toFixed(1)} table reads per control tick; ${((spent.ms / total) * 100).toFixed(0)} % of ${(total / slices).toFixed(2)} ms a control tick inside the directory (the proxy's own cost is in both)\n    calls: ${per(calls)}\n    reads: ${per(reads)}`;
  };
  return { base, host, ship, seat, fly };
}

/**
 * THE SAME SCENES OVER THE MIRROR (the seam's stages 3 and 4, src/universe/mirror.ts): a host that reaches the
 * directory through exchanges alone. Counted: the exchanges per control tick by the call each held, the members
 * of the port the mirror answered itself, the time of a control tick, and of it the directory's side
 * (`handle`) and the transport's two `structuredClone` of every exchange.
 */
async function mirrored(polls: 'known' | 'asked' | 'direct') {
  const base = await rig(undefined, undefined, new MemoryStorage(Infinity, null, true));
  const meter = { handleMs: 0, cloneMs: 0 };
  const port = polls === 'direct' ? base.u : mirrorPort(base.u, { polls, meter });
  const host = new UniverseHost({ universe: port, terrain: flatTerrain(base.defs), padDuties: false });
  const leo = base.system.body(base.earth).radius + 400_000;
  const ship = (id: string, owner: string | null, offset: Vec3): void => {
    const vessel = orbiter(base.defs, id, FERRY, base.mu, leo, offset, v3.zero());
    for (const c of vessel.crafts) c.ownerId = owner;
    if (owner !== null) base.u.account(owner);
    host.enter(vessel, base.earth, base.u.liveTick());
  };
  const seat = (accountId: string, vesselId: string): void => {
    base.u.connect(accountId, accountId.toUpperCase());
    expect(base.u.attach(accountId, vesselId).ok).toBe(true);
    host.settle();
  };
  const fly = async (seconds: number): Promise<string> => {
    const ends = mirrorEnds(port);
    const before = ends ? { exchanges: ends.endpoint.count.exchanges, calls: new Map(ends.endpoint.count.calls), local: new Map(ends.port.count.local) } : null;
    meter.handleMs = 0;
    meter.cloneMs = 0;
    const slices = Math.round(seconds * 30);
    const t0 = performance.now();
    for (let k = 0; k < slices; k++) {
      base.time.advance(k % 3 === 2 ? 34 : 33);
      await host.runAwaited({ upMs: base.time.upMs() });
    }
    const total = performance.now() - t0;
    if (!ends || !before) return `${(total / slices).toFixed(3)} ms a control tick in process`;
    const since = (now: Map<string, number>, was: Map<string, number>): string =>
      [...now]
        .map(([name, n]): [string, number] => [name, n - (was.get(name) ?? 0)])
        .filter(([, n]) => n > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([name, n]) => `${name} ${(n / slices).toFixed(2)}`)
        .join(', ');
    return `${((ends.endpoint.count.exchanges - before.exchanges) / slices).toFixed(2)} exchanges per control tick; ${(total / slices).toFixed(3)} ms a control tick, of it ${(meter.handleMs / slices).toFixed(3)} ms on the directory's side and ${(meter.cloneMs / slices).toFixed(3)} ms in the transport's copies\n    exchanges: ${since(ends.endpoint.count.calls, before.calls)}\n    answered by the mirror: ${since(ends.port.count.local, before.local)}`;
  };
  return { base, host, ship, seat, fly };
}

describe.skipIf(!process.env.SEAM_REPORT)('the directory seam: the exchanges of a host over the mirror per control tick (a measurement, SEAM_REPORT=1)', () => {
  it('two pilots coasting, under thrust, and one beside eight parked ships: in process, every poll asked, answered from the status', async () => {
    const out: string[] = [];
    for (const polls of ['direct', 'asked', 'known'] as const) {
      const name = polls === 'direct' ? 'IN PROCESS' : polls === 'asked' ? 'THE MIRROR, EVERY POLL ASKED (stage 3)' : 'THE MIRROR, THE POLLS ANSWERED FROM THE STATUS (stage 4)';
      {
        const { host, ship, seat, fly } = await mirrored(polls);
        ship('alpha', 'ann', v3.zero());
        ship('beta', 'bob', { x: 0, y: 150, z: 0 });
        seat('ann', 'alpha');
        seat('bob', 'beta');
        await fly(3);
        out.push(`${name}: two pilots coasting in one island, 10 s: ${await fly(10)}`);
        host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
        host.input('bob', { kind: 'controls', vesselId: 'beta', controls: controls({ throttle: 0.05 }), sasHold: null });
        await fly(1);
        out.push(`${name}: two pilots under thrust in one island, 10 s: ${await fly(10)}`);
        host.dispose();
      }
      {
        const { host, ship, seat, fly } = await mirrored(polls);
        ship('alpha', 'ann', v3.zero());
        for (let i = 0; i < 8; i++) ship(`parked-${i}`, null, { x: 400 + 300 * i, y: 200 * (i % 3), z: 0 });
        seat('ann', 'alpha');
        await fly(3);
        host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
        await fly(1);
        out.push(`${name}: one pilot under thrust beside eight parked ships, 10 s: ${await fly(10)}`);
        host.dispose();
      }
    }
    process.stderr.write(`\nTHE DIRECTORY SEAM OVER THE MIRROR, measured:\n  ${out.join('\n  ')}\n`);
  }, 600_000);
});

describe.skipIf(!process.env.SEAM_REPORT)('the directory seam: what a host asks of the directory per control tick (a measurement, SEAM_REPORT=1)', () => {
  it('two pilots under thrust in one island; the same island coasting; eight parked ships beside a pilot who burns', async () => {
    const out: string[] = [];
    {
      const { host, ship, seat, fly } = await counted();
      ship('alpha', 'ann', v3.zero());
      ship('beta', 'bob', { x: 0, y: 150, z: 0 });
      seat('ann', 'alpha');
      seat('bob', 'beta');
      await fly(3, false);
      out.push(`two pilots coasting in one island, 10 s: ${await fly(10, true)}`);
      host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
      host.input('bob', { kind: 'controls', vesselId: 'beta', controls: controls({ throttle: 0.05 }), sasHold: null });
      await fly(1, false);
      out.push(`two pilots under thrust in one island, 10 s: ${await fly(10, true)}`);
      host.dispose();
    }
    {
      const { host, ship, seat, fly } = await counted();
      ship('alpha', 'ann', v3.zero());
      for (let i = 0; i < 8; i++) ship(`parked-${i}`, null, { x: 400 + 300 * i, y: 200 * (i % 3), z: 0 });
      seat('ann', 'alpha');
      await fly(3, false);
      host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
      await fly(1, false);
      out.push(`one pilot under thrust beside eight parked ships, 10 s: ${await fly(10, true)}`);
      host.dispose();
    }
    process.stderr.write(`\nTHE DIRECTORY SEAM, measured:\n  ${out.join('\n  ')}\n`);
  }, 600_000);
});
