/**
 * A CARRIED INPUT IS PLACED BY THE ROUTE ITS OPERATION STATES (protocol 11, `ahead`; request lead-25 and the lead's answer of
 * 2026-12-08: "what a replica needs to place a carried input is STATED, not inferred"). An island applies an input it took IN
 * THE CALL otherwise than one it QUEUED; protocol 10 carried both as the same operation and the receiver read the route from
 * the first whole frame of the island after it (builder 16's rule: held until such a frame came, counted `unframed`, the
 * island asked for if none came within the ring's span). Protocol 11's operation states it: `ahead`, the stamp less the tick
 * the server's island stood at when it took the input. THE RECEIVER'S HALF, held here: the replica gives a queued input to its
 * island's queue WHERE THE SERVER'S ISLAND STOOD (`tick - ahead`; standing past that tick, it replays from it), so that its
 * ring holds the input where the server's bytes do, and it holds nothing for a frame - none of the frames around the
 * operation is read for its route.
 *
 * THE SCENE (builder 16's): a capsule on its orbit under the canonical cut (the server here is the island itself, as in
 * jump.test and cutRing.test, its stream handed to the replica a way late in the stream's order). At a pass the server is
 * given TWO RATES OF ONE STAMP, QUEUED (13 ticks ahead) and GIVEN AGAINST THE CANONICAL ORDER (bob's 3 first, then amy's 2:
 * builder 15's case of carrier.test) - the island applies them in the order (tick, account, sequence), amy's then bob's, and
 * runs on at 3; applied in the call in the order given it would run on at 2. The take that carried them is handed as:
 *   'framed'        the two inputs, then the take's whole frame;
 *   'control first' the two inputs, then a control frame alone stamped past their tick, then the replica's frame of the app
 *                   (its prediction past the stamp), then the take's whole frame - a two-pilot island's take order;
 *   'take unframed' the two inputs and NO FRAME AFTER THE TAKE (neither whole nor a control frame alone: the replica stands
 *                   past their stamp before the next pass's frame comes) - protocol 10's hold had nothing to classify them by;
 *   'route wrong'   THE TWIN: as 'framed', the two inputs stating the route of the call (`ahead` 0) - a replica that places
 *                   them so runs at 2, and the case says so (it can fail).
 * HELD in the first three: the replica is the server's island (its replicated hash) at EVERY settled control tick - the ticks
 * at which the two rates wait in the server island's queue among them (protocol 10's case left those out) - with nothing
 * held, nothing asked, the inputs queued (placed back: the replica stood past the take's tick when they came), the island
 * never at 2. Every flight is a counted number of real ticks.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_UNIVERSE_RULES, type IslandOpMessage } from '@/core/contracts/net';
import { PredictingReplica } from '@/client/net/replica';
import { CONTROL_TICKS } from '@/sim/clock';
import { cutStride, decodeIsland, encodeIslandInput, type AdvanceReport, type IslandDeps, type IslandInput } from '@/sim/island';
import { input, loadLibrary, orbiter, PILOT, setup, type Setup } from '../sim-island/helpers';
import { EARTH_MU, islandOf, LEO, type SharedScene } from '../docking/wreckScenes';

let s: Setup;
beforeAll(async () => {
  s = setup(await loadLibrary());
});

/** Real ticks a second; a pass of the server every `PASS`; the stream's way, ticks of real time; the app's frame period. */
const REAL = 120;
const PASS = 4;
const WAY = 9;
const FRAME_PERIOD = 2;
/** The pass the two rates are given at (1 s in), and how far ahead of the island they are stamped (off the grid). */
const GIVE_AT = REAL;
const AHEAD = 13;
/** How far ahead of the server's tick the replica draws (a session's lead at 150 ms), ticks; and where a control frame alone stands past the inputs' stamp. */
const LEAD = 18;
const CONTROL_PAST = 4;
/** The ring's tail, real seconds (the session's). */
const TAIL_S = 6;

type Variant = 'framed' | 'control first' | 'take unframed' | 'route wrong';

interface Flown {
  T: number;
  givenAt: number;
  compared: number;
  /** Of those, the settled control ticks at which the two rates waited in the server island's queue. */
  inQueue: number;
  differ: string[];
  asked: string[];
  /** The rates the replica's island ran at, as it stood at each frame of the app after T (the server's: 3). */
  rates: Set<number>;
  replica: PredictingReplica;
}

const capsule = (): SharedScene => {
  const v = orbiter(s.defs, 'alpha', 7, EARTH_MU, LEO);
  v.w = { x: 0.03, y: 0, z: 0 };
  return { members: [{ vessel: v, pilot: PILOT }], rules: DEFAULT_UNIVERSE_RULES, ticks: 0 };
};

function fly(variant: Variant): Flown {
  const deps: IslandDeps = { ...s.deps, rules: DEFAULT_UNIVERSE_RULES };
  const server = islandOf(deps, capsule());
  server.recordOps = true;
  server.compactOutcomes = true;
  server.canonicalCut = true;
  const replica = new PredictingReplica(deps, PILOT, { ringTicks: REAL, tailTicks: TAIL_S * REAL, followSchedule: true, canonicalCut: true });
  replica.enter({ island: 1, islandId: server.id, epoch: 1, tick: server.tick }, server.encode());
  let seq = 0;
  const queue: { at: number; fn: () => void }[] = [];
  const send = (k: number, m: Omit<IslandOpMessage, 'type' | 'island' | 'epoch' | 'seq'>): void => {
    const message: IslandOpMessage = { type: 'islandOp', island: 1, epoch: 1, seq: ++seq, ...m };
    queue.push({ at: k + WAY, fn: () => replica.op(message) });
  };
  const report = (k: number, r: AdvanceReport): void => {
    for (const op of r.ops) send(k, { tick: op.tick, vesselId: op.vesselId, body: op.body as IslandOpMessage['body'], checksum: op.checksum });
    if (r.stepped) send(k, { tick: r.stepped.first + r.stepped.count, vesselId: '', body: { op: 'stepped', first: r.stepped.first, count: r.stepped.count }, checksum: null });
  };
  const out: Flown = { T: NaN, givenAt: NaN, compared: 0, inQueue: 0, differ: [], asked: [], rates: new Set(), replica };
  const serverAt = new Map<number, string>();
  serverAt.set(server.tick, server.replicatedHash());
  /** The server's tick at the newest pass whose frames reached the replica (a whole frame or a control frame alone). */
  let heard = -Infinity;
  const compared = new Set<number>();
  const realTicks = 4 * REAL;
  let due = server.tick;
  for (let k = 1; k <= realTicks; k++) {
    if (k % PASS === 0) {
      due += PASS * server.rate;
      // (A counted bound: one advance a landing of the pass, at most a pass's ticks of them.)
      for (let n = 0; server.tick < due; n++) {
        if (n > PASS * 4) throw new Error(`the server made ${n} advances in one pass and stands at ${server.tick}, short of ${due}`);
        const before = server.tick;
        const r = server.mustIntegrate() ? server.step() : server.advanceTo(due);
        report(k, r);
        if (server.tick === before || r.held) break;
        serverAt.set(server.tick, server.replicatedHash());
      }
      let control: number | null = null;
      if (k === GIVE_AT) {
        // TWO RATES OF ONE STAMP, QUEUED, GIVEN AGAINST THE CANONICAL ORDER; carried when queued, stamped at their tick, with
        // their route: queued AHEAD ticks ahead of the island (the twin: stated as taken in the call).
        const T = server.tick + AHEAD;
        out.T = T;
        out.givenAt = server.tick;
        for (const [rate, account] of [[3, 'bob'], [2, 'amy']] as const) {
          const x: IslandInput = input(T, { kind: 'rate', rate }, account);
          expect(server.applyInput(x).accepted, `${account}'s rate`).toBe(true);
          send(k, { tick: T, vesselId: '', body: { op: 'input', input: encodeIslandInput(x), ahead: variant === 'route wrong' ? 0 : T - server.tick }, checksum: null });
        }
        if (variant === 'control first') control = T + CONTROL_PAST;
      }
      const tick = server.tick;
      // ('take unframed': the take's pass hands its inputs and no frame at all.)
      if (!(variant === 'take unframed' && k === GIVE_AT)) {
        queue.push({ at: k + WAY, fn: () => {
          if (control !== null) {
            // A CONTROL FRAME ALONE (another pilot's lever, stamped ahead by its margin), and the app's frame before the take's own.
            replica.frame(control);
            replica.advance(Math.max(replica.tick + 1, control + 1), (k * 1000) / REAL);
          }
          replica.frame(tick);
          heard = Math.max(heard, tick);
        } });
      }
    }
    for (let n = 0; n < queue.length; ) {
      if (queue[n]!.at <= k) queue.splice(n, 1)[0]!.fn();
      else n++;
    }
    if (k % FRAME_PERIOD !== 0) continue;
    let target = due + LEAD * server.rate;
    if (target % cutStride(replica.island!.rate) === 0) target++;
    if (target <= replica.tick) target = replica.tick + 1;
    replica.advance(target, (k * 1000) / REAL);
    if (replica.needsResync) {
      out.asked.push(replica.needsResync);
      replica.needsResync = null;
    }
    if (Number.isFinite(out.T) && replica.tick > out.T) out.rates.add(replica.island!.rate);
    // THE SETTLED TICKS: every control tick of the server through the newest pass heard, once, from the replica's ring - THOSE
    // AT WHICH THE TWO RATES WAIT IN THE SERVER ISLAND'S QUEUE INCLUDED (`inQueue`).
    for (const [t, theirs] of serverAt) {
      if (t > heard - LEAD || compared.has(t) || t % CONTROL_TICKS !== 0) continue;
      const bytes = replica.bytesAt(t);
      if (bytes === null) continue;
      compared.add(t);
      const mine = decodeIsland(deps, bytes, { mode: 'predict' });
      const ours = mine.replicatedHash();
      mine.dispose();
      out.compared++;
      if (t > out.givenAt && t < out.T) out.inQueue++;
      if (ours !== theirs) out.differ.push(String(t));
    }
  }
  return out;
}

const lineOf = (v: Variant, f: Flown): string =>
  `${v}: taken at ${f.givenAt}, T ${f.T}; ${f.compared} settled control ticks compared (${f.inQueue} with the rates in the server's queue), differing ${f.differ.length} (first ${f.differ.slice(0, 3).join(', ') || '-'}); the replica's rates after T ${JSON.stringify([...f.rates])}; asked ${f.asked.length} ${JSON.stringify(f.asked.slice(0, 1))}; inputs ${JSON.stringify({ ...f.replica.stats.inputs, refusals: f.replica.stats.inputs.refusals.length })}; held ticks ${f.replica.stats.ticksHeld}; replays ${f.replica.stats.rollbacks} ${JSON.stringify(f.replica.stats.rollbackCauses)}`;

describe('a carried input placed by the route its operation states (protocol 11, `ahead`): nothing read from the frames around it', () => {
  for (const variant of ['framed', 'control first', 'take unframed'] as const) {
    it(`${variant}: queued where the server's island stood - the server's island at every settled control tick, the queued span among them; nothing held, nothing asked, the island never at 2`, () => {
      const f = fly(variant);
      const line = lineOf(variant, f);
      console.log(line);
      expect(f.compared, line).toBeGreaterThan(80);
      expect(f.inQueue, line).toBeGreaterThan(0);
      expect(f.differ, line).toEqual([]);
      expect(f.asked, line).toEqual([]);
      expect(f.replica.stats.inputs.queued, line).toBe(2);
      expect(f.replica.stats.inputs.placedBack, line).toBe(2);
      expect(f.replica.stats.ticksHeld, line).toBe(0);
      expect(f.rates.has(2), line).toBe(false);
      expect(f.replica.island!.rate, line).toBe(3);
    });
  }

  it('route wrong (the twin): the same inputs stating the route of the call - the replica applies them in the order given and runs at 2, which the case finds', () => {
    const f = fly('route wrong');
    const line = lineOf('route wrong', f);
    console.log(line);
    expect(f.replica.stats.inputs.queued, line).toBe(0);
    expect(f.rates.has(2), line).toBe(true);
    expect(f.differ.length, line).toBeGreaterThan(0);
  });
});
