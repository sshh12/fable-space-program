/**
 * What the golden hash is made of, part by part, at the end of the mission flight: for the proof of a
 * re-baseline (docs/handoff/island-core.md section 9), beside `vesselRecord.ts`. Two trees that print the
 * same lines have the same golden hash; a line that differs names what moved.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/hashParts.ts
 */
import type { LocalUniverseSession } from '../../src/session';
import { StateHasher } from '../../src/session/stateHash';
import { vesselStateHash, type Vessel } from '../../src/sim/vessel';
import { fly } from '../../tests/mission/harness';

const of = (x: unknown): string => {
  const h = new StateHasher();
  h.any(x);
  return h.hex();
};

function vesselLine(w: LocalUniverseSession, v: Vessel): string {
  const e = w.view.entry(v);
  const temps: number[] = [];
  const amounts: number[] = [];
  for (const p of v.parts) {
    for (const t of p.temps) temps.push(t);
    for (const r of p.resources) amounts.push(r);
  }
  return [
    v.id,
    `state ${vesselStateHash(v)}`,
    `entry ${e ? `${e.bodyId}/${e.mode}/${e.tier}` : 'none'}`,
    `pose ${of([v.r.x, v.r.y, v.r.z, v.v.x, v.v.y, v.v.z, v.q.x, v.q.y, v.q.z, v.q.w])}`,
    `rate ${of([v.w.x, v.w.y, v.w.z])}`,
    `sun ${of([v.sun.dir.x, v.sun.dir.y, v.sun.dir.z, v.sun.visibility])}`,
    `age ${v.age}`,
    `temps ${of(temps)}`,
    `resources ${of(amounts)}`,
  ].join(' | ');
}

const flight = await fly({ scenario: 'lunar-direct' });
if (flight.run.failure) throw new Error(`the flight failed: ${flight.run.failure}`);
const w = flight.sim as unknown as LocalUniverseSession;
console.log(`golden ${w.stateHash()}`);
console.log(`clock ${w.ut} revision ${w.revision} active ${w.active?.id ?? ''}`);
console.log(`session ${of([w.ladder.index, w.plan.navballMode, w.plan.targetBodyId ?? '', w.cheatCounter, w.mission?.failed ?? false, w.mission?.crewAlive ?? true, w.incompleteQueries])}`);
for (const v of w.roster) console.log(vesselLine(w, v));
console.log(`plan ${of(w.plan.hashState())}`);
console.log(`milestones ${of(w.mission?.milestones.stateForHash() ?? [])}`);
console.log(`fates ${of(w.debris.fates.map((f) => [f.vesselId, f.ut, f.reason]))}`);
