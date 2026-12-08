/**
 * THE WIRE'S RULE FOR A CARRIED INPUT, AT THE RECEIVER (builder 16; the lead's item 4; the rule is written in the wire's own
 * file, src/net/codec/messages.ts above `islandOpFault`, and asked of the contract by request lead-23). An island applies an
 * input it took IN THE CALL otherwise than one it QUEUED, the stream carries both as the same `input` operation, and no field
 * says which way it went: the receiver reads it from the first WHOLE FRAME of the island after it (a key, or a delta that is
 * not a control frame alone) - stamped after that frame's tick, queued. THE RECEIVER'S HALF OF THE RULE, held here: until such
 * a frame comes the input is applied by NEITHER route - not where a control frame alone (another pilot's lever, stamped ahead
 * of the island by its margin) has brought the stream past its stamp - and the tick is held, counted (`inputs.unframed`), and
 * replayed when the frame comes; a hold that outlives the ring's span of real time asks for the island, never guesses.
 *
 * THE SCENE: a capsule on its orbit under the canonical cut (the server here is the island itself, as in jump.test and
 * cutRing.test, its stream handed to the replica a way late in the stream's order). At a pass the server is given TWO RATES OF
 * ONE STAMP, QUEUED (13 ticks ahead) and GIVEN AGAINST THE CANONICAL ORDER (bob's 3 first, then amy's 2: builder 15's case of
 * carrier.test) - the island applies them in the order (tick, account, sequence), amy's then bob's, and runs on at 3; applied
 * in the call in the order given it would run on at 2. The take that carried them is handed to the replica as:
 *   'framed'        the two inputs, then the take's whole frame (the rule kept);
 *   'control first' the two inputs, then a control frame alone stamped past their tick, then the replica's frame of the app
 *                   (its prediction past the stamp), then the take's whole frame - the order a two-pilot island hands a take
 *                   in (the universe's control frames before the gateway's own delta);
 *   'never framed'  the two inputs, then control frames alone past their tick at every pass and no whole frame for longer than
 *                   the ring's span of real time.
 * HELD: in the first two the replica is the server's island (its replicated hash) at every settled control tick, the inputs
 * taken for queued, nothing asked; in the second the hold is counted. In the third nothing is applied by a guess (the replica's
 * island never runs at 2) and the island is asked for, with the reason. Every flight is a counted number of real ticks.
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

/** Real ticks a second; the flight's real ticks; a pass of the server every `PASS`; the stream's way, ticks of real time; the app's frame period. */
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

type Variant = 'framed' | 'control first' | 'never framed';

interface Flown {
  T: number;
  compared: number;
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
  const out: Flown = { T: NaN, compared: 0, differ: [], asked: [], rates: new Set(), replica };
  const serverAt = new Map<number, string>();
  serverAt.set(server.tick, server.replicatedHash());
  let heard = -Infinity;
  const compared = new Set<number>();
  // (Long enough for 'never framed' to outlive the ring's span of real time by a second and a half.)
  const realTicks = (variant === 'never framed' ? TAIL_S + 3.5 : 4) * REAL;
  let due = server.tick;
  /** The server's tick when the two rates were given (from there to T they wait in its island's queue). */
  let givenAt = Infinity;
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
        // TWO RATES OF ONE STAMP, QUEUED, GIVEN AGAINST THE CANONICAL ORDER; carried when queued, stamped at their tick.
        const T = server.tick + AHEAD;
        out.T = T;
        givenAt = server.tick;
        for (const [rate, account] of [[3, 'bob'], [2, 'amy']] as const) {
          const x: IslandInput = input(T, { kind: 'rate', rate }, account);
          expect(server.applyInput(x).accepted, `${account}'s rate`).toBe(true);
          send(k, { tick: T, vesselId: '', body: { op: 'input', input: encodeIslandInput(x) }, checksum: null });
        }
        if (variant !== 'framed') control = T + CONTROL_PAST;
      } else if (variant === 'never framed' && k > GIVE_AT) control = server.tick + LEAD;
      const tick = server.tick;
      const whole = !(variant === 'never framed' && k >= GIVE_AT);
      queue.push({ at: k + WAY, fn: () => {
        if (control !== null) {
          // A CONTROL FRAME ALONE (another pilot's lever, stamped ahead by its margin), and the app's frame before the take's own.
          replica.frame(control, false);
          replica.advance(Math.max(replica.tick + 1, control + 1), (k * 1000) / REAL);
        }
        if (whole) {
          replica.frame(tick);
          heard = Math.max(heard, tick);
        }
      } });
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
    // THE SETTLED TICKS: every control tick of the server through the newest whole frame heard, once, from the replica's ring -
    // but those at which the two rates wait in the server island's queue (its bytes hold them there, a replica's ring holds its
    // own copy at other ticks: the harness's rule, `Bot.compare`'s `queued`).
    for (const [t, theirs] of serverAt) {
      if (t > heard - LEAD || compared.has(t) || t % CONTROL_TICKS !== 0 || (t >= givenAt && t < out.T)) continue;
      const bytes = replica.bytesAt(t);
      if (bytes === null) continue;
      compared.add(t);
      const mine = decodeIsland(deps, bytes, { mode: 'predict' });
      const ours = mine.replicatedHash();
      mine.dispose();
      out.compared++;
      if (ours !== theirs) out.differ.push(String(t));
    }
  }
  return out;
}

const lineOf = (v: Variant, f: Flown): string =>
  `${v}: T ${f.T}; ${f.compared} settled control ticks compared, differing ${f.differ.length} (first ${f.differ.slice(0, 3).join(', ') || '-'}); the replica's rates after T ${JSON.stringify([...f.rates])}; asked ${f.asked.length} ${JSON.stringify(f.asked.slice(0, 1))}; inputs ${JSON.stringify({ ...f.replica.stats.inputs, refusals: f.replica.stats.inputs.refusals.length })}; held ticks ${f.replica.stats.ticksHeld}`;

describe('a carried input and the whole frame that classifies it (the wire rule, the receiver)', () => {
  it('framed: the take\'s whole frame follows its inputs - taken for queued, applied in the canonical order: the server\'s island at every settled control tick, nothing held, nothing asked', () => {
    const f = fly('framed');
    console.log(lineOf('framed', f));
    expect(f.compared, lineOf('framed', f)).toBeGreaterThan(80);
    expect(f.differ, lineOf('framed', f)).toEqual([]);
    expect(f.asked, lineOf('framed', f)).toEqual([]);
    expect(f.replica.stats.inputs.queued, lineOf('framed', f)).toBe(2);
    expect(f.replica.stats.inputs.unframed, lineOf('framed', f)).toBe(0);
    expect(f.rates.has(2), lineOf('framed', f)).toBe(false);
    expect(f.replica.island!.rate, lineOf('framed', f)).toBe(3);
  });

  it('control first: a control frame alone brings the stream past the inputs\' stamp before the take\'s whole frame - the tick is held (counted), not applied by a guess, and replayed by the frame: the server\'s island at every settled control tick, nothing asked', () => {
    const f = fly('control first');
    console.log(lineOf('control first', f));
    expect(f.compared, lineOf('control first', f)).toBeGreaterThan(80);
    expect(f.differ, lineOf('control first', f)).toEqual([]);
    expect(f.asked, lineOf('control first', f)).toEqual([]);
    expect(f.replica.stats.inputs.queued, lineOf('control first', f)).toBe(2);
    expect(f.replica.stats.inputs.unframed, lineOf('control first', f)).toBe(2);
    expect(f.rates.has(2), lineOf('control first', f)).toBe(false);
    expect(f.replica.island!.rate, lineOf('control first', f)).toBe(3);
  });

  it('never framed: no whole frame comes for longer than the ring\'s span - the inputs are never applied by a guess, and the island is asked for, with the reason', () => {
    const f = fly('never framed');
    console.log(lineOf('never framed', f));
    expect(f.replica.stats.inputs.unframed, lineOf('never framed', f)).toBe(2);
    expect(f.replica.stats.inputs.applied, lineOf('never framed', f)).toBe(0);
    expect(f.rates.has(2) || f.rates.has(3), lineOf('never framed', f)).toBe(false);
    expect(f.asked.length, lineOf('never framed', f)).toBeGreaterThan(0);
    expect(f.asked[0], lineOf('never framed', f)).toMatch(/no whole frame of the island said where the server stood/);
  });
});
