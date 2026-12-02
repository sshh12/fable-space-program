/**
 * E of the package on REAL ISLANDS (docs/ARCHITECTURE.md 6.1, 6.2, 7.2, 7.3): the directory's effects carried
 * out by `UniverseHost`, the scheduler's plan and its executor, every input acknowledged with its applied
 * tick, the journal with the landing tick of every rails advance, and a replay from a checkpoint that
 * reproduces the island hash, reservation results and timer-derived inputs included.
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { replayJournal } from '@/universe/host';
import { controls } from '../unit/sim-island/helpers';
import { EPOCH, pick, rulesWith, TPS } from './fixtures';
import { FERRY, hostRig } from './hostRig';

describe('UniverseHost: the island lifecycle behind the effects (6.1)', () => {
  it('a seat opens a real island about the vessel at the tick; the vessel moves into it by value and is attended', async () => {
    const rg = await hostRig();
    const { rec, vessel } = rg.ship('alpha', 'ann');
    expect(rec.status).toBe('passive');
    expect(rg.host.islands.size).toBe(0);
    expect(rg.host.farObject('alpha')?.object.vessel).toBe(vessel);
    const seat = rg.seat('ann', 'alpha');
    expect(seat.island.tick).toBe(EPOCH);
    const m = seat.island.member('alpha')!;
    expect(m.vessel).toBe(vessel);
    expect(m.attended).toBe(true);
    expect(m.pilot).toBe('ann');
    expect(rg.host.farObject('alpha')).toBeNull();
    expect(rg.u.vessel('alpha')!.status).toBe('attended');
    expect(rg.u.vessel('alpha')!.holder).toEqual({ kind: 'island', islandId: seat.islandId });
  });

  it('an attended vessel at 1x is in an island in its rails state: the executor advances it to its clock at no step cost, and the row follows the report', async () => {
    const rg = await hostRig();
    rg.ship('alpha', 'ann');
    const { island, islandId } = rg.seat('ann', 'alpha');
    rg.run(60);
    expect(island.tick).toBe(EPOCH + 60 * TPS);
    expect(island.tick).toBe(rg.u.liveTick());
    expect(island.counters.steps).toBeLessThan(TPS);
    expect(island.counters.railsAdvances).toBeGreaterThan(0);
    const row = rg.u.vessel('alpha')!;
    expect(row.headTick).toBe(island.tick);
    const s = island.stateOf('alpha')!;
    // The row holds the centre of mass; the origin is within the vessel of it.
    expect(v3.dist({ x: row.x, y: row.y, z: row.z }, s.r)).toBeLessThan(20);
    // Every rails advance is in the journal with the tick it landed on.
    const advances = rg.journal(islandId).filter((r) => r.kind === 'advance');
    expect(advances.length).toBe(island.counters.railsAdvances);
    expect(advances[advances.length - 1]!.tick).toBe(island.tick);
  });

  it('every input is acknowledged with the tick it was applied at: at its stamp when it arrives before the island steps it, at the island tick when late, dropped beyond clock + round trip', async () => {
    const rg = await hostRig();
    rg.ship('ferry', 'ann', v3.zero(), v3.zero(), FERRY);
    const { island } = rg.seat('ann', 'ferry');
    rg.run(1);
    const now = island.tick;
    const ahead = rg.host.input('ann', { kind: 'controls', vesselId: 'ferry', controls: controls({ throttle: 1 }), sasHold: null }, now + 12);
    expect(ahead.acceptance).toEqual({ accepted: true, appliedTick: now + 12, retimed: false });
    const late = rg.host.input('ann', { kind: 'command', vesselId: 'ferry', command: { kind: 'lights' } }, now - 30);
    expect(late.acceptance).toEqual({ accepted: true, appliedTick: now, retimed: true });
    const beyond = rg.host.input('ann', { kind: 'controls', vesselId: 'ferry', controls: controls(), sasHold: null }, now + Math.round(rg.u.rules.time.roundTripAllowance * TPS) + 1);
    expect(beyond.acceptance).toEqual({ accepted: false, reason: 'beyondClock' });
    expect(rg.acks.map((a) => [a.seq, a.stampTick, a.appliedTick])).toEqual([
      [1, now + 12, now + 12],
      [2, now - 30, now],
    ]);
    // The queued input is applied AT its tick: the rails advance lands there, and the burn is integrated from there.
    rg.run(1);
    const rows = rg.journal(rg.u.vessel('ferry')!.islandId!);
    expect(rows.some((r) => r.kind === 'advance' && r.tick === now + 12)).toBe(true);
    expect(island.seatOf('ann')!.controls.throttle).toBe(1);
    expect(island.mustIntegrate()).toBe(true);
    expect(rg.u.vessel('ferry')!.integrated).toBe(true);
  });

  it('a replay of the journal on a checkpoint reproduces the island hash: controls, a command, timer-derived inputs and rails landings', async () => {
    const rg = await hostRig();
    rg.ship('ferry', 'ann', v3.zero(), v3.zero(), FERRY);
    const { island, islandId } = rg.seat('ann', 'ferry');
    rg.run(2);
    const checkpoint = rg.host.checkpoint(islandId)!;
    rg.host.input('ann', { kind: 'command', vesselId: 'ferry', command: { kind: 'sas', on: true } });
    rg.host.input('ann', { kind: 'controls', vesselId: 'ferry', controls: controls({ throttle: 0.6, pitch: 0.2 }), sasHold: null }, island.tick + 8);
    rg.run(3);
    // The socket is lost: the latch opens, and at its end the controls are zeroed, both as stamped inputs (U16).
    rg.u.socketLost('ann');
    rg.host.settle();
    rg.run(rg.u.rules.disconnect.soloLatchTime + 2);
    expect(island.seatOf('ann')!.controls.throttle).toBe(0);
    rg.u.socketBack('ann');
    rg.host.settle();
    rg.run(5);
    const rows = rg.host.journalOf(islandId, checkpoint.journalIndex);
    const timers = rows.filter((r) => r.kind === 'input' && (r.input as { kind: string }).kind === 'timer').map((r) => (r.input as { timer: string }).timer);
    expect(timers).toEqual(['socketLost', 'latchEnd', 'socketBack']);
    expect(rows.some((r) => r.kind === 'advance')).toBe(true);
    expect(rows.some((r) => r.kind === 'step')).toBe(true);
    const replayed = replayJournal(rg.host.islandDeps, checkpoint.bytes, rows);
    expect(replayed.tick).toBe(island.tick);
    expect(replayed.hash()).toBe(island.hash());
  });
});

describe('UniverseHost: the scheduler and its executor (6.2)', () => {
  it('with lagCap 0 every island is in the real-time lane and due at its clock; a held island stays at its tick', async () => {
    const rg = await hostRig();
    rg.ship('alpha', 'ann');
    const { islandId, island } = rg.seat('ann', 'alpha');
    rg.time.advance(1000);
    const [plan] = rg.u.plan({ upMs: rg.time.upMs() }, (id) => rg.host.factsOf(id));
    expect(plan).toMatchObject({ islandId, lane: 'realTime', tick: EPOCH, targetTick: EPOCH + TPS, limitTick: EPOCH + TPS, dueTick: EPOCH + TPS, lagTicks: 0, heldFor: [] });
    rg.u.islands.get(islandId)!.heldFor.add('pilots');
    const [held] = rg.u.plan({ upMs: rg.time.upMs() }, (id) => rg.host.factsOf(id));
    expect(held).toMatchObject({ limitTick: EPOCH, dueTick: EPOCH, heldFor: ['pilots'] });
    rg.host.run({ upMs: rg.time.upMs() });
    expect(island.tick).toBe(EPOCH);
    rg.u.islands.get(islandId)!.heldFor.delete('pilots');
    rg.host.run({ upMs: rg.time.upMs() });
    expect(island.tick).toBe(EPOCH + TPS);
  });

  it('with lagCap 2 s a single-owner island trails by min(lagCap, tau / 20), by nothing once tau <= 4 s or under a threshold watch', async () => {
    const rg = await hostRig(rulesWith({ time: { lagCap: 2 } }));
    rg.ship('alpha', 'ann');
    const { islandId } = rg.seat('ann', 'alpha');
    rg.time.advance(10_000);
    const facts = rg.host.factsOf(islandId)!;
    const planWith = (over: Partial<typeof facts>): ReturnType<typeof rg.u.plan>[number] => rg.u.plan({ upMs: rg.time.upMs() }, () => ({ ...facts, ...over }))[0]!;
    const target = EPOCH + 10 * TPS;
    expect(planWith({ tau: null })).toMatchObject({ lane: 'trailing', lagTicks: 2 * TPS, dueTick: target - 2 * TPS, targetTick: target });
    expect(planWith({ tau: 30 })).toMatchObject({ lane: 'trailing', lagTicks: Math.floor((30 / 20) * TPS), dueTick: target - Math.floor((30 / 20) * TPS) });
    expect(planWith({ tau: 100 })).toMatchObject({ lagTicks: 2 * TPS });
    expect(planWith({ tau: 4 })).toMatchObject({ lagTicks: 0, dueTick: target });
    expect(planWith({ tau: 30, thresholdWatch: true })).toMatchObject({ lagTicks: 0, dueTick: target });
    expect(planWith({ tau: 30, inContact: true })).toMatchObject({ lane: 'realTime', lagTicks: 0 });
  });

  it('with lagCap 2 s an island that holds a second owner\'s vessel is in the real-time lane, and one that has one near measures tau itself', async () => {
    const rg = await hostRig(rulesWith({ time: { lagCap: 2 } }));
    rg.ship('alpha', 'ann');
    rg.ship('bravo', 'bob', { x: 0, y: 300, z: 0 });
    const { islandId, island } = rg.seat('ann', 'alpha');
    // Before the first control tick nothing is admitted; bravo stands 300 m off, inside the join distance: tau is 0, so is the lag.
    expect(rg.host.factsOf(islandId)!.tau).toBe(0);
    expect(rg.u.plan({ upMs: rg.time.upMs() + 1000 }, (id) => rg.host.factsOf(id))[0]).toMatchObject({ lane: 'trailing', lagTicks: 0 });
    // Another rig: a stranger closing at 20 m/s from 6 km is some minutes from the join distance, and the lag is a twentieth of that.
    const far = await hostRig(rulesWith({ time: { lagCap: 2 } }));
    far.ship('alpha', 'ann');
    far.ship('carol', 'cat', { x: 0, y: 6000, z: 0 }, { x: 0, y: -20, z: 0 });
    const seat = far.seat('ann', 'alpha');
    const tau = far.host.factsOf(seat.islandId)!.tau!;
    expect(tau).toBeGreaterThan(4);
    expect(tau).toBeLessThan(250);
    expect(far.u.plan({ upMs: far.time.upMs() + 60_000 }, (id) => far.host.factsOf(id))[0]).toMatchObject({ lane: 'trailing', lagTicks: Math.floor(Math.min(2, tau / 20) * TPS) });
    rg.run(1);
    expect(rg.u.islands.get(islandId)!.copies.has('bravo')).toBe(true);
    expect(island.member('bravo')?.admittedFromHead).toBe(EPOCH);
    expect(rg.u.plan({ upMs: rg.time.upMs() }, (id) => rg.host.factsOf(id))[0]).toMatchObject({ lane: 'realTime', lagTicks: 0 });
  });

  it('an island that cannot hold its clock is behind (U18): it dilates onto a clock of its own and nothing else is touched; it is never refused its steps', async () => {
    const rg = await hostRig();
    rg.ship('ferry', 'ann', v3.zero(), v3.zero(), FERRY);
    rg.ship('other', 'bob', { x: 0, y: 500_000, z: 0 });
    const a = rg.seat('ann', 'ferry');
    const b = rg.seat('bob', 'other');
    rg.host.input('ann', { kind: 'controls', vesselId: 'ferry', controls: controls({ throttle: 1 }), sasHold: null });
    // The executor has six steps per tenth of a second for an island that needs twelve.
    rg.run(2, { maxSteps: 6 });
    const clock = rg.u.clocks.get(rg.u.islands.get(a.islandId)!.clockId)!;
    expect(clock.behind).toBe(true);
    expect(clock.id).not.toBe('live');
    expect(pick(rg.seen, 'notice').some((n) => n.notice === 'behind' && n.accountIds.includes('ann'))).toBe(true);
    expect(a.island.tick).toBeLessThan(rg.u.liveTick());
    // The other island is on the live clock still, and at it.
    expect(rg.u.islands.get(b.islandId)!.clockId).toBe('live');
    expect(b.island.tick).toBe(rg.u.liveTick());
  });
});
