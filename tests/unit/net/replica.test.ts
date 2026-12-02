/**
 * Request island-core-7, end to end: a predicting replica that is given NOTHING but what the wire carries
 * (the `islandEnter` and every `islandOp`, encoded to frames and decoded again) is the server at every
 * control tick of a real break-up. It finds the member of an operation by the message's `vesselId`, never by
 * a slot of the body, and applies each operation when it stands at the message's `tick` (THE STAMP,
 * docs/handoff/island-core.md 1.4): after its own step from tick - 1, before the step of this tick.
 *
 * The flights are the island's own (tests/unit/sim-island/replica.test.ts, finding N2 of its second review):
 * the capsule and the stack of 42 parts thrown at the air, where a destroy removes a whole member in the same
 * step as another member's split, so the slots of the two islands differ.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { IslandEnterMessage, IslandOpMessage } from '@/core/contracts/net';
import { decodeFrame, encodeFrame } from '@/net/codec/framing';
import { decodeIsland, opOfWire, sameOperation, type AppliedOp } from '@/sim/island';
import { loadLibrary, setup, type Setup } from '../sim-island/helpers';
import { flyBreakup } from './helpers/breakup';

/** Through the wire: the messages a client holds after decoding the frame a server encoded. */
function overTheWire<T extends IslandEnterMessage | IslandOpMessage>(messages: readonly T[]): T[] {
  const res = decodeFrame(encodeFrame(messages), { source: 'server', maxBytes: 64 * 1024 * 1024 });
  if (!res.ok) throw new Error(JSON.stringify(res.error));
  return res.messages as T[];
}

describe('a replica fed from the wire alone (request island-core-7)', () => {
  let s: Setup;
  beforeAll(async () => {
    s = setup(await loadLibrary());
  });

  it("holds the server's hash at every control tick of a break-up: operations by vessel id, at their stamp", () => {
    const lines: string[] = [];
    let otherSlot = 0;
    for (const [name, stages, seeds] of [
      ['the 42-part stack', 4, [16, 3, 5, 9]],
      ['the capsule', 7, [3, 9]],
    ] as const) {
      for (const seed of seeds) {
        const flight = flyBreakup(s, stages, seed, 8, 1, true);
        const enter = overTheWire([flight.enter])[0]!;
        const replica = decodeIsland(s.deps, enter.state.bytes, { mode: 'predict' });
        expect(replica.tick).toBe(enter.tick);
        expect(replica.members.map((m) => m.vessel.id)).toEqual(enter.members);
        let applied = 0;
        let compared = 0;
        let shifted = 0;
        for (const step of flight.steps) {
          const ops = step.ops.length > 0 ? overTheWire(step.ops) : [];
          const hashes = new Map(step.hashes.map((h) => [h.tick, h.hash]));
          while (replica.tick < step.tick) {
            // The pilot's own inputs of this tick (a predicting client applies them itself), then its own step.
            for (const given of flight.inputs) if (given.atTick === replica.tick) replica.applyInput(given.input);
            const own = replica.step();
            for (const m of ops) {
              if (m.tick !== replica.tick) continue;
              const body = opOfWire(m.body, m.tick);
              expect(body).not.toBeNull();
              const reported: AppliedOp = { tick: m.tick, vesselId: m.vesselId, body: body!, checksum: m.checksum };
              // The replica's own step made this separation too, and counted its members differently: the two bodies
              // state different slots for one vessel. By the id of the message it is known for one operation.
              const mine = own.ops.find((x) => sameOperation(x, reported));
              if (mine && 'slot' in mine.body && 'slot' in reported.body && mine.body.slot !== reported.body.slot) shifted++;
              replica.applyReported(reported);
              applied++;
            }
            const expected = hashes.get(replica.tick);
            if (expected !== undefined) {
              if (replica.hash() !== expected) throw new Error(`${name}, seed ${seed}, tick +${replica.tick - enter.tick}: the replica is not the server`);
              compared++;
            }
          }
        }
        const offered = flight.steps.reduce((n, st) => n + st.ops.length, 0);
        expect(applied).toBe(offered);
        expect(compared).toBeGreaterThan(100);
        otherSlot += shifted;
        lines.push(`${name}, seed ${seed}: ${applied} operations applied from the wire, ${shifted} of them the replica's own separation reported at another slot; the server's hash at ${compared} control ticks`);
      }
    }
    console.log(lines.join('\n'));
    // The flights hold the case the vessel id is for.
    expect(otherSlot).toBeGreaterThan(0);
  }, 300_000);

  it('an operation whose stamp is not the tick the replica stands at is refused by the island with that tick (a predicting client rolls back to it)', () => {
    const flight = flyBreakup(s, 4, 3, 16, 1);
    const enter = overTheWire([flight.enter])[0]!;
    const replica = decodeIsland(s.deps, enter.state.bytes, { mode: 'predict' });
    const first = overTheWire(flight.steps.flatMap((st) => st.ops))[0]!;
    // The replica is ahead of the stamp, as a predicting client always is.
    while (replica.tick <= first.tick) replica.step();
    const before = replica.hash();
    let refusal: { problem?: string; tick?: number } = {};
    try {
      replica.applyReported({ tick: first.tick, vesselId: first.vesselId, body: opOfWire(first.body, first.tick)!, checksum: first.checksum });
    } catch (e) {
      refusal = (e as { info: { problem: string; tick: number } }).info;
    }
    expect(refusal).toMatchObject({ problem: 'tick', tick: first.tick });
    expect(replica.hash()).toBe(before);
  }, 120_000);
});
