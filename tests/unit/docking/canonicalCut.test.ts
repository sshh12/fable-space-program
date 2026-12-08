/**
 * THE CANONICAL CUT (the lead's decision of 2026-12-08 on review 2's finding 5; src/sim/island/schedule.ts `landingsBetween`,
 * `followSchedule` with `{ cut: 'canonical' }`, `Island.canonicalCut`): IN A SHARED UNIVERSE AN ISLAND ON RAILS LANDS ONLY AT
 * every control tick, every tick it steps, and every tick a record of its log names (an accepted input steps; an operation;
 * an outcome due, at a control tick) - and nowhere else; a refused input is no landing as it is no step.
 *
 * THE PROPERTY: an island advanced by the canonical cut in host passes of 1, 5 and 37 ticks, and a replica that follows its
 * log by the canonical cut after every pass and after every fifth, are ONE HASH IN THE REPLICATED FORM at every control tick
 * both stand at - every one of them: the server lands at each, and so does the replica, whatever its call's length. The
 * scenes are the reviewer's (`n-schedule` T1, T1b, T1c, T3): a capsule on rails that does not turn and one that turns at
 * 0.03 rad/s with its SAS off; the turning capsule with a piece of debris 2 km off tumbling at 0.22 rad/s (the Armed tier);
 * a still capsule with that piece; a piece added and removed by the host at ticks on rails. AND across pass lengths the
 * server is ONE island: the same hash at every control tick for passes of 1, 5 and 37.
 * Red before: the reviewer's numbers (T1 spin 0.03, every fifth pass: 20 of 20 control ticks differ; T1b: the piece's
 * attitude 0.0224 against 0.1118 rad).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_UNIVERSE_RULES } from '@/core/contracts/net';
import { CONTROL_TICKS } from '@/sim/clock';
import { decodeIsland, followSchedule, joinRuns, landingsBetween, type AppliedOp, type Island, type IslandDeps, type IslandInput, type ScheduleLog, type SteppedRun } from '@/sim/island';
import { encodeVessel, hashBytes, type Vessel } from '@/sim/vessel';
import { HOST, input, loadLibrary, orbiter, PILOT, setup, TICK0, type Setup } from '../sim-island/helpers';
import { debrisOf, EARTH_MU, islandOf, LEO, shedPieces, type SharedScene } from './wreckScenes';

let s: Setup;
let pieces: Vessel[];
beforeAll(async () => {
  s = setup(await loadLibrary());
  pieces = shedPieces(s);
});

/** A host's pass to `end` by the canonical cut: steps where the island must integrate, rails advances elsewhere; it stops where the island will not land (a target off the cut). */
function hostPass(island: Island, end: number, log: { ops: AppliedOp[]; runs: SteppedRun[] }, onLanding: (i: Island) => void): void {
  while (island.tick < end) {
    const before = island.tick;
    const r = island.mustIntegrate() ? island.step() : island.advanceTo(end);
    for (const op of r.ops) log.ops.push(op);
    if (r.stepped) log.runs.push(r.stepped);
    if (island.tick === before || r.held) return;
    onLanding(island);
  }
}

/**
 * The island with every landing it makes recorded (its replicated hash at each control tick it stands at); after each
 * landing `feed` gives it what it is due (the inputs its server was given at that tick).
 */
function watched(island: Island, at: Map<number, string>, feed: () => void): Island {
  const record = (): void => {
    if (island.tick % CONTROL_TICKS === 0) at.set(island.tick, island.replicatedHash());
    feed();
  };
  return new Proxy(island, {
    get(target, key, receiver) {
      if (key === 'step' || key === 'advanceTo') {
        return (...args: unknown[]) => {
          const r = (target[key] as (...a: unknown[]) => unknown).apply(target, args);
          record();
          return r;
        };
      }
      const v = Reflect.get(target, key, receiver);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  });
}

interface Flown {
  server: Map<number, string>;
  /** The server's members alone (each member's blob in the replicated form), at every control tick. */
  members: Map<number, string>;
  replica: Map<number, string>;
  steps: number;
}

/**
 * The server flown by a host in passes of `pass` ticks under the canonical cut; the replica follows its log by the cut after
 * every `every`-th pass. `inputs`: what the host gives the server before a pass; the replica is given each AT THE TICK THE
 * SERVER WAS (a replica is given what its server queued when it reaches the tick it was queued at), so that the two queues
 * - in the island's bytes - are one at every tick both stand at.
 */
function fly(scene: SharedScene, ticks: number, pass: number, every: number, inputs: (server: Island) => IslandInput[] = () => []): Flown {
  const deps: IslandDeps = { ...s.deps, rules: scene.rules };
  const server = islandOf(deps, scene);
  server.recordOps = true;
  server.compactOutcomes = true;
  server.canonicalCut = true;
  const replicaAt = new Map<number, string>();
  const decoded = decodeIsland(deps, server.encode(), { mode: 'predict' });
  decoded.canonicalCut = true;
  const pending: { at: number; input: IslandInput }[] = [];
  const feed = (): void => {
    while (pending.length > 0 && pending[0]!.at <= decoded.tick) expect(decoded.applyInput(pending.shift()!.input).accepted).toBe(true);
  };
  const replica = watched(decoded, replicaAt, feed);
  const serverAt = new Map<number, string>();
  const members = new Map<number, string>();
  const atLanding = (i: Island): void => {
    if (i.tick % CONTROL_TICKS !== 0) return;
    serverAt.set(i.tick, i.replicatedHash());
    members.set(i.tick, i.members.map((m) => `${m.vessel.id}:${hashBytes(i.replicatedMember(m.vessel.id)!)}`).join(' '));
  };
  atLanding(server);
  replicaAt.set(replica.tick, replica.replicatedHash());
  const lg: ScheduleLog = { ops: [], runs: [] };
  const end = server.tick + ticks;
  let passes = 0;
  let steps = 0;
  let due = server.tick;
  while (server.tick < end) {
    for (const i of inputs(server)) {
      expect(server.applyInput(i).accepted).toBe(true);
      pending.push({ at: server.tick, input: i });
    }
    feed();
    due = Math.min(end, due + pass);
    const got: { ops: AppliedOp[]; runs: SteppedRun[] } = { ops: [], runs: [] };
    hostPass(server, due, got, atLanding);
    steps += got.runs.reduce((n, r) => n + r.count, 0);
    lg.ops.push(...got.ops);
    lg.runs = joinRuns([...lg.runs, ...got.runs]);
    passes++;
    if (passes % every !== 0 && due < end) continue;
    feed();
    followSchedule(replica, lg, server.tick, { cut: 'canonical' });
    expect(replica.tick).toBe(server.tick);
  }
  return { server: serverAt, members, replica: replicaAt, steps };
}

const capsule = (spin: number): SharedScene => {
  const v = orbiter(s.defs, 'alpha', 7, EARTH_MU, LEO);
  v.w = { x: spin, y: 0, z: 0 };
  return { members: [{ vessel: v, pilot: PILOT }], rules: DEFAULT_UNIVERSE_RULES, ticks: 10 * 120 };
};
const withPiece = (spin: number): SharedScene => {
  const sc = capsule(spin);
  sc.members.push({ vessel: debrisOf(pieces[0]!, 'wreck-x', { x: 2000, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0.2, y: 0.1, z: 0 }) });
  return sc;
};

/** The two maps are one at every control tick both stand at; the replica stood at every control tick the server did. */
function oneHash(f: Flown, name: string): void {
  let held = 0;
  for (const [tick, h] of f.server) {
    expect(f.replica.get(tick), `${name}: the replica at control tick ${tick}`).toBe(h);
    held++;
  }
  expect(held).toBeGreaterThan(100);
}

describe('THE CANONICAL CUT: the server and its replica are one hash at every control tick, whatever their passes', () => {
  const scenes: [string, () => SharedScene][] = [
    ['T1 a capsule on rails that does not turn', () => capsule(0)],
    ['T1 a capsule turning at 0.03 rad/s, SAS off', () => capsule(0.03)],
    ['T1b the turning capsule and a piece 2 km off tumbling at 0.22 rad/s (the Armed tier)', () => withPiece(0.03)],
    ['T1c a still capsule and the tumbling piece', () => withPiece(0)],
  ];
  for (const [name, scene] of scenes) {
    it(name, () => {
      let first: Map<number, string> | null = null;
      for (const pass of [1, 5, 37]) {
        for (const every of [1, 5]) {
          const f = fly(scene(), 8 * 120, pass, every);
          oneHash(f, `${name}, passes of ${pass}, the replica every ${every}`);
          // The server is one island whatever its passes.
          if (first === null) first = f.server;
          else for (const [tick, h] of f.server) expect(first.get(tick), `${name}: the server at ${tick} with passes of ${pass}`).toBe(h);
        }
      }
    });
  }

  it('T3 a member added and removed by the host at ticks on rails', () => {
    const born = TICK0 - 5 + 3 * 120;
    const gone = TICK0 - 5 + 5 * 120;
    for (const pass of [1, 5, 37]) {
      for (const every of [1, 5]) {
        let sentAdd = false;
        let sentRemove = false;
        const piece = debrisOf(pieces[1]!, 'wreck-n', { x: 60, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0.1, y: 0, z: 0 });
        const f = fly(capsule(0), 8 * 120, pass, every, (server) => {
          const out: IslandInput[] = [];
          if (!sentAdd) {
            sentAdd = true;
            out.push(input(born, { kind: 'add', vessel: encodeVessel(piece, { defsHash: 'test' }), bornTick: born, admittedFromHead: null }, HOST));
          }
          if (!sentRemove && server.tick >= born) {
            sentRemove = true;
            out.push(input(gone, { kind: 'remove', vesselId: piece.id, reason: 'removed' }, HOST));
          }
          return out;
        });
        oneHash(f, `T3, passes of ${pass}, the replica every ${every}`);
      }
    }
  });

  it('A REFUSED INPUT IS NO LANDING: the levers of an account not at the helm, queued for ticks on rails, change no landing and no hash', () => {
    const plain = fly(capsule(0.03), 4 * 120, 5, 1);
    const sent = new Set<number>();
    const refused = fly(capsule(0.03), 4 * 120, 5, 1, (server) => {
      const at = server.tick + 3;
      if (at % CONTROL_TICKS === 0 || sent.has(at) || sent.size >= 20) return [];
      sent.add(at);
      return [input(at, { kind: 'controls', vesselId: 'alpha', controls: { pitch: 1, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 0 }, throttle: 0 }, sasHold: null }, 'pilot-b')];
    });
    expect(sent.size).toBe(20);
    expect(refused.steps).toBe(plain.steps);
    // Every member to the bit at every control tick (the queues differ while the refused inputs wait: they are in the
    // island's bytes until the landing that refuses them); once the last is refused, the whole island is one.
    const last = Math.max(...sent);
    for (const [tick, m] of plain.members) expect(refused.members.get(tick), `control tick ${tick}`).toBe(m);
    for (const [tick, h] of plain.server) if (tick >= last + CONTROL_TICKS) expect(refused.server.get(tick), `control tick ${tick}`).toBe(h);
    // And the replica of the flight with them is its server at every control tick.
    oneHash(refused, 'refused levers');
  });

  it('landingsBetween: the control ticks, the runs\' first ticks and stamps, and the operations\' stamps in (from, to]', () => {
    const t0 = 1000;
    const runs: SteppedRun[] = [{ first: 1005, count: 2 }];
    const ops = [{ tick: 1006 } as AppliedOp, { tick: 1013 } as AppliedOp];
    expect(landingsBetween(t0, 1013, { ops, runs })).toEqual([1004, 1005, 1006, 1007, 1008, 1012, 1013]);
    expect(landingsBetween(t0, 1003, { ops: [], runs: [] })).toEqual([]);
  });
});
