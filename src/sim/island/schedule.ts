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

/** What a replica has been sent of its server's log: the operations in the order they were reported, and the runs (`joinRuns`). Both are consumed as the replica passes them. */
export interface ScheduleLog {
  ops: AppliedOp[];
  runs: SteppedRun[];
}

/** The first control tick after `tick`. */
export function nextControlTick(tick: number): number {
  return (Math.floor(tick / CONTROL_TICKS) + 1) * CONTROL_TICKS;
}

/**
 * THE LANDINGS BETWEEN TWO TICKS BY THE CANONICAL CUT (this file's top): every tick in (`from`, `to`] that is a control
 * tick, the first tick of a run of the log or the tick after its last (its stamp: where the island stands when the run
 * is complete), or the stamp of an operation of the log - in order, each once. With an empty log: the control ticks,
 * which is where a host lands an island that coasts. (An island's own events - a conic's, an Armed member's - are found
 * by every holder of its states alike and land it there too: they need no record.)
 */
export function landingsBetween(from: number, to: number, log: { readonly ops: readonly { tick: number }[]; readonly runs: readonly SteppedRun[] }): number[] {
  const out = new Set<number>();
  for (let t = nextControlTick(from); t <= to; t += CONTROL_TICKS) out.add(t);
  const take = (t: number): void => {
    if (t > from && t <= to) out.add(t);
  };
  for (const r of log.runs) {
    take(r.first);
    take(r.first + r.count);
  }
  for (const o of log.ops) take(o.tick);
  return [...out].sort((a, b) => a - b);
}

/** The first landing by the canonical cut after `from`, no later than `to` (`to` when there is none before it). */
function nextLanding(from: number, to: number, log: ScheduleLog): number {
  let t = Math.min(to, nextControlTick(from));
  for (const r of log.runs) {
    if (r.first > from && r.first < t) t = r.first;
    const end = r.first + r.count;
    if (end > from && end < t) t = end;
  }
  for (const o of log.ops) if (o.tick > from && o.tick < t) t = o.tick;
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
 * `{ cut: 'canonical' }`: BY THE CANONICAL CUT - every rails advance ends at the next landing (`landingsBetween`: a control
 * tick, a run's first tick or stamp, an operation's stamp), so the replica lands at every control tick however long the
 * call, as its server (under `Island.canonicalCut`) did.
 */
export function followSchedule(island: Island, log: ScheduleLog, target: number, options: FollowOptions = {}): AdvanceReport[] {
  const canonical = options.cut === 'canonical';
  const reports: AdvanceReport[] = [];
  for (;;) {
    while (log.ops.length > 0 && log.ops[0]!.tick <= island.tick) island.applyReported(log.ops.shift()!);
    while (log.runs.length > 0 && log.runs[0]!.first + log.runs[0]!.count <= island.tick) log.runs.shift();
    const now = island.tick;
    if (now >= target) return reports;
    let report: AdvanceReport;
    if (steppedAt(log.runs, now)) report = island.step();
    else {
      let to = target;
      if (canonical) to = nextLanding(now, target, log);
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
