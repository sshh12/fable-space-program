/**
 * U18, overload and holds (docs/ARCHITECTURE.md 5.3): an island that cannot hold 120 Hz, or that is held
 * (waiting for a reservation answer, for terrain, or for its pilots after a recovery), LEAVES ONTO ITS OWN
 * CLOCK running below 1x and is shown as `behind`. It rejoins by a jump (U8), offered as one key, when it is
 * next quiescent. No other island is affected.
 *
 * Who calls. The executor of the island measures what it achieves and says so (`fallBehind` with the rate
 * it holds, 0 while the island is held); the directory moves the island's vessels and pilots onto a clock
 * of their own at the island's tick, at that rate. The budget of 64 vessels (`docking.islandVesselBudget`)
 * is a performance budget and never a refusal: an island above it dilates through exactly this path.
 */
import type { TimeOffer } from '@/core/contracts/net';
import { limit } from './clock';
import { mayLeave, newPrivateClock, planClock, rebind } from './clockPlan';
import type { UniverseCore } from './core';
import { islandPilots, reclockIsland } from './islands';
import type { ClockRec, TimeAnswer } from './records';
import { ruleOff } from './ruleSwitch';
import { timeRequest } from './timeRules';

/**
 * The island runs at `rate` of real time (0 <= rate < 1; 0 = held). Its vessels leave onto a clock of
 * their own; islands and pilots of the clock they leave are not touched. Returns that clock.
 */
export function fallBehind(u: UniverseCore, islandId: string, rate: number, why: 'overload' | 'reservation' | 'terrain' | 'pilots' | 'merge' = 'overload'): ClockRec | null {
  const island = u.islandRec(islandId);
  const from = island ? u.clockOf(island.clockId) : null;
  if (!island || !from || !(rate >= 0 && rate < 1) || ruleOff('U18.behind')) return null;
  const text = why === 'overload' ? 'Behind: this island cannot hold real time' : `Behind: held for ${why === 'pilots' ? 'its pilots' : why === 'merge' ? 'a merge' : why === 'terrain' ? 'terrain' : 'a reservation answer'}`;
  const held = limit('held', text, [...island.vessels].sort());
  const alone = [...u.islands.values()].every((i) => i === island || i.clockId !== from.id);
  if (from.kind === 'private' && alone) {
    // The clock is this island's alone: it is the clock that runs below 1x.
    from.behind = true;
    from.behindRate = rate;
    planClock(u, from, island.tick);
    from.limitedBy = held;
    return from;
  }
  if (from.behind) {
    from.behindRate = rate;
    planClock(u, from, island.tick);
    from.limitedBy = held;
    return from;
  }
  const pilots = islandPilots(u, island);
  const own = newPrivateClock(u, pilots[0] ?? null, island.tick, rate);
  own.behind = true;
  own.behindOf = from.id;
  own.behindRate = rate;
  own.requestedRate = 1;
  reclockIsland(u, island, own.id);
  for (const id of [...island.vessels].sort()) {
    const rec = u.vessels.get(id);
    if (!rec) continue;
    from.vessels.delete(id);
    own.vessels.add(id);
    rec.clockId = own.id;
    for (const p of u.pilotsAboard(id)) {
      const member = from.members.get(p.accountId);
      from.members.delete(p.accountId);
      own.members.set(p.accountId, { accountId: p.accountId, vesselId: id, bound: false, requestedRate: 1, accepted: member?.accepted ?? true });
      p.clockId = own.id;
      u.effect({ kind: 'seat', accountId: p.accountId, vesselId: id, clockId: own.id });
    }
    u.writeRow(rec);
  }
  rebind(u, own);
  rebind(u, from);
  planClock(u, own, island.tick);
  own.limitedBy = held;
  if (from.kind !== 'live' && from.kind !== 'cohort') planClock(u, from);
  else u.effect({ kind: 'clock', clockId: from.id });
  if (pilots.length > 0) u.effect({ kind: 'notice', accountIds: pilots, notice: 'behind', text, vesselIds: [...island.vessels].sort(), untilUpMs: null });
  return own;
}

/** The island holds real time again: its clock runs at what its pilots ask (it stays where it is: behind, until they rejoin). */
export function holdsAgain(u: UniverseCore, islandId: string): void {
  const island = u.islandRec(islandId);
  const clock = island ? u.clockOf(island.clockId) : null;
  if (!island || !clock || !clock.behind) return;
  if (clock.behindOf === null) clock.behind = false;
  clock.behindRate = null;
  if (clock.requestedRate < 1) clock.requestedRate = 1;
  planClock(u, clock, island.tick);
}

/** The one key of U18: rejoin the clock that was left, offered when every vessel of the pilot's clock is quiescent. */
export function rejoinOffer(u: UniverseCore, accountId: string): TimeOffer | null {
  const pilot = u.pilot(accountId);
  const clock = pilot?.clockId ? u.clockOf(pilot.clockId) : null;
  const left = clock?.behindOf ? u.clockOf(clock.behindOf) : null;
  const rec = pilot?.vesselId ? u.vessel(pilot.vesselId) : null;
  if (!clock || !left || !rec || !clock.behind || ruleOff('U18.rejoin')) return null;
  if ((rec.integrated || rec.inContact || rec.softCapture) && !ruleOff('U18.quiescent')) return null;
  if (!mayLeave(u, rec, u.tickOf(clock)).ok) return null;
  // (`toClockId`, protocol 7, request universe-directory-16: the offer names the clock it rejoins, as a `jump` offer names its clock; the request it stands for is `jumpToClock { clockId: toClockId }`.)
  return { kind: 'rejoin', toTick: u.tickOf(left), toClockId: left.id, label: 'REJOIN' };
}

/** Rejoin the clock that was left: a jump onto it (U8) that the join cooldown does not delay (it is a return). */
export function rejoin(u: UniverseCore, accountId: string): TimeAnswer {
  const pilot = u.pilot(accountId);
  const clock = pilot?.clockId ? u.clockOf(pilot.clockId) : null;
  if (!pilot || !clock || !clock.behind || clock.behindOf === null) return { ok: false, reason: 'Not behind' };
  const account = u.account(accountId);
  const general = account.cooldowns.get('join');
  account.cooldowns.delete('join');
  const answer = timeRequest(u, accountId, u.tickOf(clock), { kind: 'jumpToClock', clockId: clock.behindOf });
  if (general !== undefined) account.cooldowns.set('join', general);
  else account.cooldowns.delete('join');
  return answer;
}
