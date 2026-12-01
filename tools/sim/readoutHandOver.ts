/**
 * The altitude read-out at its hand-over (docs/handoff/island-core.md 1.5, invariant 12): above the radar
 * altitude of the terrain regime the read-out measures to the stable surface, under it to the step's, blended
 * over the upper quarter. This flies `lunar-direct` once and looks at the lunar descent, pilot tick by
 * pilot tick: what the read-out changes by beyond the craft's own vertical motion, in the blend band and in
 * the bands above and below it (where the same number is the ground passing under the craft).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/readoutHandOver.ts
 */
import { DEFAULT_UNIVERSE_RULES } from '../../src/core/contracts/net';
import type { SimSnapshot } from '../../src/core/contracts/sim';
import { HAND_OVER_FROM, HAND_OVER_TO } from '../../src/sim/island/environment';
import { fly } from '../../tests/mission/harness';

const regime = DEFAULT_UNIVERSE_RULES.terrain.requestRadarAltitude;
const top = regime * HAND_OVER_FROM;
const low = regime * HAND_OVER_TO;
interface Row {
  ut: number;
  radar: number;
  vertical: number;
}
const rows: Row[] = [];
let landed = false;
const flight = await fly({
  scenario: 'lunar-direct',
  onPilotTick: (s: SimSnapshot) => {
    if (landed || s.milestones.some((m) => m.id === 'LUNAR_TOUCHDOWN')) {
      landed = true;
      return;
    }
    const a = s.vessels.find((v) => v.id === s.activeVesselId);
    if (!a || a.bodyId !== 'moon' || !s.milestones.some((m) => m.id === 'LUNAR_ORBIT')) return;
    if (s.readouts.altitudeRadar < 4 * top && s.readouts.verticalSpeed < 0) rows.push({ ut: s.simUt, radar: s.readouts.altitudeRadar, vertical: s.readouts.verticalSpeed });
  },
});
if (flight.run.failure) throw new Error(`the flight failed: ${flight.run.failure}`);

/** Largest and mean change of the read-out between two pilot ticks beyond the craft's own vertical motion, m, with the radar altitude in [from, to). */
function band(from: number, to: number): { n: number; worst: number; mean: number; rate: number } {
  let n = 0;
  let worst = 0;
  let sum = 0;
  let rate = 0;
  for (let k = 1; k < rows.length; k++) {
    const a = rows[k - 1]!;
    const b = rows[k]!;
    const dt = b.ut - a.ut;
    if (!(dt > 0 && dt < 0.2) || !(b.radar >= from && b.radar < to)) continue;
    const beyond = Math.abs(b.radar - a.radar - 0.5 * (a.vertical + b.vertical) * dt);
    n++;
    sum += beyond;
    if (beyond > worst) {
      worst = beyond;
      rate = beyond / dt;
    }
  }
  return { n, worst, mean: n > 0 ? sum / n : 0, rate };
}
console.log(`golden ${flight.hash}, ${flight.run.stats.steps} steps; the hand-over at ${top} m of radar altitude above the stable surface, the blend down to ${low} m; ${rows.length} pilot ticks of the lunar descent under ${4 * top} m`);
console.log('| radar altitude, m | pilot ticks | largest change of the read-out beyond the vertical motion, m per tick | as a rate, m/s | mean, m per tick |');
console.log('|---|---|---|---|---|');
for (const [from, to, name] of [[top, 4 * top, 'above the hand-over (stable surface)'], [low, top, 'THE BLEND'], [0.25 * top, low, 'under it (the step\'s surface)']] as const) {
  const b = band(from, to);
  console.log(`| ${from}-${to}: ${name} | ${b.n} | ${b.worst.toFixed(3)} | ${b.rate.toFixed(2)} | ${b.mean.toFixed(4)} |`);
}
const at = rows.findIndex((r) => r.radar < top);
if (at > 0) console.log(`at the hand-over: read-out ${rows[at - 1]!.radar.toFixed(2)} m then ${rows[at]!.radar.toFixed(2)} m, ${(rows[at]!.ut - rows[at - 1]!.ut).toFixed(4)} s apart at ${rows[at]!.vertical.toFixed(2)} m/s vertical`);
for (const id of ['LUNAR_ORBIT', 'LUNAR_TOUCHDOWN', 'SPLASHDOWN']) {
  const m = flight.milestones.find((x) => x.id === id);
  if (m) console.log(`${id}: ut ${m.ut}, radarAltitude ${String(m.data['radarAltitude'])}, altitude ${String(m.data['altitude'])}, latitudeDeg ${String(m.data['latitudeDeg'])}, longitudeDeg ${String(m.data['longitudeDeg'])}, verticalSpeed ${String(m.data['verticalSpeed'])}`);
}
