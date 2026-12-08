/**
 * THE SCHEDULE OF AN AUTHORITATIVE ISLAND, AND HOW A REPLICA FOLLOWS IT (request contact-docking-6; the lead's decision
 * of 2026-12-07, docs/requests/contact-docking-6.decision.md).
 *
 * THE LAW: WHERE AN AUTHORITATIVE ISLAND INTEGRATES IS PART OF WHAT ITS REPLICAS ARE TOLD. An island advances a tick
 * either by a step (every member integrated: its forces, its thermal state, its step count) or on rails; the two do not
 * give the same bits, so the schedule of steps is state a replica needs.
 *
 * THE RULE, IN THIS ONE PLACE FOR BOTH SIDES:
 *  - A RECORDING ISLAND (`Island.recordOps`) NAMES EVERY TICK IT INTEGRATED: `AdvanceReport.stepped` of each `step()`
 *    that was made. Every one, not only those a replica could not foresee: no rule a replica could apply by itself sees
 *    every reason its server steps (a contact the server follows, which a replica does not solve; an input of another
 *    account, refused or not, which a replica is not given; a lever of another pilot). A stream carries the records as
 *    runs (`joinRuns`); a run is stamped by the operations' rule at `first + count`, the tick the island stood at when it
 *    was complete, so it reaches a replica after the ticks it names: a replica that replays what it was sent reads it
 *    ahead (as it reads the operations' stamps ahead to know where to land).
 *  - A REPLICA THAT HAS BEEN SENT EVERYTHING UP TO A TICK ADVANCES TO IT BY THE SCHEDULE (`followSchedule`): it steps
 *    from exactly the ticks the runs name, and advances on rails everywhere else, its rails advances landing at every
 *    stamp of an operation and every start of a run (it applies the operations stamped k when it stands at k, as
 *    always). Integrating without solving a contact is what a replica does for every member. If the replica cannot
 *    advance on rails where its server did (its own `mustIntegrate()` is true there: a member of its own differs, or
 *    it holds an input its server did not take), the schedule is not followed and `ScheduleError` says where: nothing
 *    is stepped in its place.
 *  - WHAT IT HOLDS: every member no contact follows (no outcome pending) to the bit at every tick both stand at
 *    (tests/unit/docking/schedule.test.ts).
 * A REFUSED INPUT FORCES NO STEP (`IslandImpl.dueInputMayStep`): the levers and the navball's reference of an account
 * that is not at the helm are refused by a rails advance as by a step, and the island coasts on.
 * The island's state does not change by any of this: the schedule is in the log, not in the island's bytes.
 *
 * THE CANONICAL CUT (the lead's decision of 2026-12-08 on review 2's finding 5: the law above was not met by what the log
 * tells - a rails advance gives other bits when it is cut elsewhere: a turning member's attitude is carried per advance,
 * the upkeep and with it the Armed tier run at every landing, and a queued input, refused or not, was a landing):
 * IN A SHARED UNIVERSE AN ISLAND ON RAILS LANDS ONLY AT (i) every control tick, (ii) every tick it steps, (iii) every tick a
 * record of its log names (an operation; an accepted input, which steps; an outcome due, at a control tick) - AND NOWHERE
 * ELSE; a refused input is no landing as it is no step. `landingsBetween` is THE ONE RULE the authoritative host and every
 * replica read; the island keeps to it under `Island.canonicalCut` (the host's setting: it then does not land off the cut);
 * a replica follows it with `followSchedule(island, log, target, { cut: 'canonical' })`, landing at every control tick
 * however long its call. What holds: an island advanced by the cut in passes of any length, and a replica that follows its
 * log by the cut at any interval, are one hash in the replicated form at every control tick
 * (tests/unit/docking/canonicalCut.test.ts). Without the cut (a LocalSession; a server and a client that have not switched
 * together: requests universe-directory and netcode-client of 2026-12-08) everything lands as before.
 *
 * THE CUT'S GRID SCALES WITH THE ISLAND'S CLOCK RATE (the lead's correction of 2026-12-08: a grid of every control tick is
 * 30 landings a second of SIMULATED time - at a rate of 1,000 that is 30,000 a second of real time, at the rails warp's
 * 10,000,000 three hundred million, and a host that lands so never finishes a pass): ON RAILS AN ISLAND LANDS AT THE
 * MULTIPLES OF `cutStride(rate)` - the control interval times its rate (whole, never under one control interval) - at every
 * tick it steps, at every tick a record of its log names, and at every tick its rate changes (a `rate` input: it is applied
 * at its tick, and a due input of that kind makes the island step there, so it is a run of the log and a landing). The
 * landings in a second of REAL time are so bounded at any warp (30 at a whole rate, under 60 at any rate of 1 or more), and
 * both sides compute them: THE RATE IS THE ISLAND'S OWN STATE (`Island.rate`, in its bytes; changed only by the `rate`
 * input, which a replica is given as its server was).
 */
import { CONTROL_TICKS } from '../clock';
import type { AdvanceReport, AppliedOp, Island, SteppedRun } from './api';

/** The replica could not follow its server's schedule at `tick` (it would integrate where the server advanced on rails). */
export class ScheduleError extends Error {
  readonly tick: number;
  constructor(tick: number, detail: string) {
    super(`island schedule: ${detail}`);
    this.name = 'ScheduleError';
    this.tick = tick;
  }
}

/** The records joined into runs: adjacent and overlapping runs are one; in the order of their first tick. */
export function joinRuns(records: readonly SteppedRun[]): SteppedRun[] {
  const sorted = records.filter((r) => r.count > 0).sort((a, b) => a.first - b.first);
  const out: SteppedRun[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.first <= last.first + last.count) last.count = Math.max(last.count, r.first + r.count - last.first);
    else out.push({ first: r.first, count: r.count });
  }
  return out;
}

/** The runs name `tick`: the server stepped from it. */
export function steppedAt(runs: readonly SteppedRun[], tick: number): boolean {
  for (const r of runs) if (tick >= r.first && tick < r.first + r.count) return true;
  return false;
}

/** The island's clock rate from `tick` on: a `rate` input applied at that tick (a record of the log: `ScheduleLog.rates`). */
export interface RateRecord {
  tick: number;
  rate: number;
}

/**
 * What a replica has been sent of its server's log: the operations in the order they were reported, and the runs
 * (`joinRuns`). Both are consumed as the replica passes them. `rates`: the island's rate changes, in tick order (a replica
 * that is given its server's `rate` inputs holds them in its own island and need not list them; the one rule reads both).
 */
export interface ScheduleLog {
  ops: AppliedOp[];
  runs: SteppedRun[];
  rates?: RateRecord[];
}

/** The first control tick after `tick`. */
export function nextControlTick(tick: number): number {
  return (Math.floor(tick / CONTROL_TICKS) + 1) * CONTROL_TICKS;
}

/**
 * THE STRIDE OF THE CUT'S GRID AT A CLOCK RATE, ticks: the control interval times the rate, whole (its integer part), and
 * never under one control interval (a rate under 1, or 0, lands at every control tick: as at 1, no more often in real time).
 */
export function cutStride(rate: number): number {
  return rate > 1 ? CONTROL_TICKS * Math.floor(rate) : CONTROL_TICKS;
}

/** The first tick of the cut's grid at `rate` after `tick` (a multiple of `cutStride(rate)`). */
export function nextGridTick(tick: number, rate: number): number {
  const stride = cutStride(rate);
  return (Math.floor(tick / stride) + 1) * stride;
}

/**
 * THE LANDINGS BETWEEN TWO TICKS BY THE CANONICAL CUT (this file's top): every tick in (`from`, `to`] that is a tick of the
 * grid of the rate in force there (`rate` at `from`, then each of the log's `rates` from its tick: a multiple of
 * `cutStride`), the first tick of a run of the log or the tick after its last (its stamp: where the island stands when the
 * run is complete), the stamp of an operation of the log, or the tick of a rate change - in order, each once. With an
 * empty log at rate 1: the control ticks, which is where a host lands an island that coasts. (An island's own events - a
 * conic's, an Armed member's - are found by every holder of its states alike and land it there too: they need no record.)
 */
export function landingsBetween(from: number, to: number, log: { readonly ops: readonly { tick: number }[]; readonly runs: readonly SteppedRun[]; readonly rates?: readonly RateRecord[] }, rate = 1): number[] {
  const out = new Set<number>();
  const take = (t: number): void => {
    if (t > from && t <= to) out.add(t);
  };
  // The stretches of one rate: from `from` at `rate`, and from each rate change in (from, to] at its rate.
  let start = from;
  let r = rate;
  for (const c of [...(log.rates ?? []).filter((x) => x.tick > from && x.tick <= to), { tick: Infinity, rate: 0 }]) {
    const end = Math.min(to, c.tick);
    for (let t = nextGridTick(start, r); t <= end; t += cutStride(r)) out.add(t);
    if (c.tick === Infinity) break;
    take(c.tick);
    start = c.tick;
    r = c.rate;
  }
  for (const run of log.runs) {
    take(run.first);
    take(run.first + run.count);
  }
  for (const o of log.ops) take(o.tick);
  return [...out].sort((a, b) => a - b);
}

/**
 * The first landing by the canonical cut after `from`, no later than `to` (`to` when there is none before it): the grid of
 * `rate` (the island's, in force from `from` until a rate change, which is a landing of its own), a run's first tick or
 * stamp, an operation's stamp, a rate change of the log.
 */
function nextLanding(from: number, to: number, log: ScheduleLog, rate: number): number {
  let t = Math.min(to, nextGridTick(from, rate));
  for (const r of log.runs) {
    if (r.first > from && r.first < t) t = r.first;
    const end = r.first + r.count;
    if (end > from && end < t) t = end;
  }
  for (const o of log.ops) if (o.tick > from && o.tick < t) t = o.tick;
  for (const c of log.rates ?? []) if (c.tick > from && c.tick < t) t = c.tick;
  return t;
}

/** How a replica follows (`followSchedule`): 'stamps' (the default, as before) or 'canonical' (THE CANONICAL CUT). */
export interface FollowOptions {
  cut?: 'stamps' | 'canonical';
}

/**
 * A REPLICA'S ADVANCE BY ITS SERVER'S SCHEDULE, to `target` (the rule at this file's top): at every tick it stands at,
 * the operations stamped with it; then a step where the runs name the tick, else a rails advance to the next stamp,
 * the next run's start or `target`, whichever comes first (the island itself may land earlier, at an event of its
 * own, and goes on from there). Returns the reports of its advances; stops early on a held advance (the island waits
 * for its ground) and throws `ScheduleError` where it cannot advance on rails where the server did.
 * `{ cut: 'canonical' }`: BY THE CANONICAL CUT - every rails advance ends at the next landing (`landingsBetween`: a tick of
 * the grid of the island's rate - its own state, `Island.rate` - a run's first tick or stamp, an operation's stamp, a rate
 * change), so the replica lands at every tick of the grid however long the call, as its server (under
 * `Island.canonicalCut`) did.
 */
export function followSchedule(island: Island, log: ScheduleLog, target: number, options: FollowOptions = {}): AdvanceReport[] {
  const canonical = options.cut === 'canonical';
  const reports: AdvanceReport[] = [];
  for (;;) {
    while (log.ops.length > 0 && log.ops[0]!.tick <= island.tick) island.applyReported(log.ops.shift()!);
    while (log.runs.length > 0 && log.runs[0]!.first + log.runs[0]!.count <= island.tick) log.runs.shift();
    while (log.rates !== undefined && log.rates.length > 0 && log.rates[0]!.tick <= island.tick) log.rates.shift();
    const now = island.tick;
    if (now >= target) return reports;
    let report: AdvanceReport;
    if (steppedAt(log.runs, now)) report = island.step();
    else {
      let to = target;
      // (A rails advance applies no input that changes the rate: one due here makes the island step, and its run says so.)
      if (canonical) to = nextLanding(now, target, log, island.rate);
      if (log.ops.length > 0) to = Math.min(to, log.ops[0]!.tick);
      for (const r of log.runs) if (r.first > now) to = Math.min(to, r.first);
      if (island.mustIntegrate()) throw new ScheduleError(now, `the replica must integrate at tick ${now}, where its server advanced on rails`);
      report = island.advanceTo(to);
    }
    if (report.held) return reports;
    if (island.tick === now) throw new ScheduleError(now, `the replica did not advance from tick ${now}`);
    reports.push(report);
  }
}
