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
import { TPS, type ClockRec, type TimeAnswer } from './records';
import { ruleOff } from './ruleSwitch';
import { timeRequest } from './timeRules';

/** A length of time as a pilot reads it in a sentence: tenths of a second below ten seconds, whole seconds below two minutes, whole minutes above. */
export function secondsText(seconds: number): string {
  const s = Math.max(0, seconds);
  if (s < 10) return `${(Math.round(s * 10) / 10).toFixed(1)} s`;
  if (s < 120) return `${Math.round(s)} s`;
  return `${Math.round(s / 60)} min`;
}

/**
 * The island runs at `rate` of real time (0 <= rate < 1; 0 = held). Its vessels leave onto a clock of
 * their own; islands and pilots of the clock they leave are not touched. Returns that clock.
 */
export function fallBehind(u: UniverseCore, islandId: string, rate: number, why: 'overload' | 'reservation' | 'terrain' | 'pilots' | 'merge' | 'host' = 'overload'): ClockRec | null {
  const island = u.islandRec(islandId);
  const from = island ? u.clockOf(island.clockId) : null;
  if (!island || !from || !(rate >= 0 && rate < 1) || ruleOff('U18.behind')) return null;
  // (`host`, 15.4: the isolate that flew the island is gone. THE HELD TEXT OF THE CLOCK IS ALL ITS PILOTS ARE TOLD
  // while it is held: what happened, and by how much they are behind, is told when the island is released,
  // `hostGone.restoredIsland`.)
  const text =
    why === 'overload'
      ? 'Behind: this island cannot hold real time'
      : why === 'host'
        ? 'Held: the server that flies this flight failed, and the flight is being restored from its last save'
        : `Behind: held for ${why === 'pilots' ? 'its pilots' : why === 'merge' ? 'a merge' : why === 'terrain' ? 'terrain' : 'a reservation answer'}`;
  // (THE ISLAND'S OWN SITUATION: no vessel and no account outside it causes it, so the limit names none - `TimeLimit`:
  // "empty when it is the pilot's own situation". It named every vessel of the island, and the wire carries at most 64:
  // an island of more that fell behind threw the shard's pass, request universe-directory-42. Its pilots' notice names
  // the island's vessels; the notice's message carries none.)
  const held = limit('held', text);
  const alone = [...u.islands.values()].every((i) => i === island || i.clockId !== from.id);
  if (from.kind === 'private' && alone) {
    // The clock is this island's alone: it is the clock that runs below 1x.
    from.behind = true;
    from.behindRate = rate;
    if (why === 'host') from.behindWhy = 'host';
    planClock(u, from, island.tick, false);
    from.limitedBy = held;
    return from;
  }
  if (from.behind) {
    from.behindRate = rate;
    if (why === 'host') from.behindWhy = 'host';
    planClock(u, from, island.tick, false);
    from.limitedBy = held;
    return from;
  }
  const pilots = islandPilots(u, island);
  const own = newPrivateClock(u, pilots[0] ?? null, island.tick, rate);
  own.behind = true;
  own.behindOf = from.id;
  own.behindRate = rate;
  if (why === 'host') own.behindWhy = 'host';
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
  // (U18's own pace, here and in every plan of this file made at the island's tick: measured where the island stands and
  // applied as it happens - no rate change's lead, request universe-directory-49 B.)
  planClock(u, own, island.tick, false);
  own.limitedBy = held;
  if (from.kind !== 'live' && from.kind !== 'cohort') planClock(u, from);
  else u.effect({ kind: 'clock', clockId: from.id });
  if (pilots.length > 0 && why !== 'host') u.effect({ kind: 'notice', accountIds: pilots, notice: 'behind', text, vesselIds: [...island.vessels].sort(), untilUpMs: null });
  return own;
}

/** The island holds real time again: its clock runs at what its pilots ask (it stays where it is: behind, until they rejoin). */
export function holdsAgain(u: UniverseCore, islandId: string): void {
  const island = u.islandRec(islandId);
  const clock = island ? u.clockOf(island.clockId) : null;
  if (!island || !clock || !clock.behind) return;
  if (clock.behindOf === null) {
    clock.behind = false;
    delete clock.behindWhy;
  }
  clock.behindRate = null;
  if (clock.requestedRate < 1) clock.requestedRate = 1;
  planClock(u, clock, island.tick, false);
}

/** The one key of U18: rejoin the clock that was left, offered when every vessel of the pilot's clock is quiescent. */
export function rejoinOffer(u: UniverseCore, accountId: string): TimeOffer | null {
  // (A READ: the records are taken from the tables themselves. Through the accessors of a caller that may change
  // them, `UniverseCore.pilot` and `clockOf`, every clock message a gateway made marked the session and its clock
  // for the next batch: request universe-directory-31, item 2.)
  const pilot = u.pilots.get(accountId);
  const clock = pilot?.clockId ? u.clocks.get(pilot.clockId) : null;
  const left = clock?.behindOf ? u.clocks.get(clock.behindOf) : null;
  const rec = pilot?.vesselId ? u.vessel(pilot.vesselId) : null;
  if (!clock || !left || !rec || !clock.behind || ruleOff('U18.rejoin')) return null;
  if ((rec.integrated || rec.inContact || rec.softCapture) && !ruleOff('U18.quiescent')) return null;
  if (!mayLeave(u, rec, u.tickOf(clock)).ok) return null;
  // (`toClockId`, protocol 7, request universe-directory-16: the offer names the clock it rejoins, as a `jump` offer names its clock; the request it stands for is `jumpToClock { clockId: toClockId }`.)
  // THE KEY OF A FLIGHT THAT WAS RESTORED SAYS SO, AND BY HOW MUCH SHE IS BEHIND (15.4; the lead's rule of a host
  // that is gone, sentence (a): the rejoin is the pilot's choice, and its prompt says in words what happened).
  const toTick = u.tickOf(left);
  const label = clock.behindWhy === 'host' ? `REJOIN (flight restored: ${secondsText((toTick - u.tickOf(clock)) / TPS)} behind)` : 'REJOIN';
  return { kind: 'rejoin', toTick, toClockId: left.id, label };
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
