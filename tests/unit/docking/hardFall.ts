/**
 * THE HARD FALL (contact-docking builder 18; the lead's question after c4a1810e: does a craft that falls hard still break?).
 * A craft dropped upright onto flat ground on a BARE ISLAND (`createIsland`, the suites' flat terrain, authoritative, every
 * piece a member as the island makes it), and at every tick, from outside the simulation, where each contact probe of each
 * member stands against the ground and how fast its point moves toward it:
 *
 * - THE MEETING SPEED OF A PROBE is its point's closing speed along the ground's normal (relative to the turning ground) at the
 *   END OF THE TICK BEFORE the tick at whose end it stands in or on the ground (`approach`), and at the end of that tick
 *   (`after`, when its part is still there). The simulation judges the speed at the sub-step it first touches, which lies
 *   between the two: `approach` exceeds it by at most one tick of gravity (1.6 cm/s on the Moon, 8.2 cm/s on the Earth) when
 *   nothing else of the craft is touching, and `after` is below it when something is.
 * - A PART'S TOLERANCE is its probes' own (`Probe.crash`: the definitions' `crashTolerance` of an authored contact point, a leg
 *   pad's included; the structural 6 m/s of a probe the engine synthesises from the bounds and of a leg's hinge).
 * - THE LAW (the lead's, 2026-12-08): A PART THAT MEETS THE GROUND FASTER THAN ITS CRASH TOLERANCE IS DESTROYED OR BREAKS OFF,
 *   whatever happened to the legs before it. A part's meeting is OVER when both `approach` and `after` exceed its probe's
 *   tolerance (`after` absent: the part was gone at the end of that tick); EDGE when only `approach` does.
 * - A PART'S LOWEST POINT (`lowestOfParts` of crushedGear.ts, the rule the picture draws by): every structural probe's sphere and
 *   every deployed leg's pad moved up its strut by the leg's `compression`.
 */
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { SimEvent } from '@/core/contracts/sim';
import { quat, type Quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';
import { tickOfInstant } from '@/sim/clock';
import { createIsland, type Island } from '@/sim/island';
import { applyStartResources, attitudeAlong } from '@/sim/island/scenarioStart';
import { assembleVessel, computeMassProps, seededCraftIds, structureOf, vesselBaseY, type Vessel } from '@/sim/vessel';
import { setup, type Setup } from '../sim-island/helpers';

/** The drop heights of the table (the craft's lowest point above the ground, m). */
export const HEIGHTS = [3, 10, 30, 100, 225, 1000] as const;
/** The client's case flies 14 s from its start (tests/unit/client/slots.test.ts `fly(30, 14)`). */
export const CLIENT_WINDOW_S = 14;
const TPS = 120;
/** After the touchdown the flight goes on until every member sleeps on the ground or is gone, at most this long, s. */
const AFTER_S = 100;

export type CraftKind = 'scenario lander' | 'touchdown lander' | 'capsule';

/**
 * The craft: the lander of qa-powered-descent as its scenario starts it (6 stages fired, the gear deployed, its tanks as the
 * scenario fills them); the same lander at touchdown mass (descent stage 7 % full, as crushedGear.ts makes it - the library has
 * one part with legs, heron-landing-legs, and one craft that carries it); the capsule after its separation (8 stages fired).
 */
export function craftOf(defs: DefLibrary, kind: CraftKind): Vessel {
  const sc = defs.scenarios['qa-powered-descent']!;
  const fired = kind === 'capsule' ? 8 : 6;
  const v = assembleVessel(defs, sc.vehicle, { stagesAlreadyFired: fired, craft: { craftId: 'faller', joinedTick: 0, ids: seededCraftIds() } });
  if (sc.resources) applyStartResources(v, sc.resources);
  if (kind === 'touchdown lander') {
    for (const p of v.parts) if (p.def.id === 'heron-descent-stage') p.resources = p.resources.map((x, i) => (i < 2 ? x * 0.07 : x));
    computeMassProps(v);
  }
  v.hold = null;
  v.surface = 'none';
  v.anchor = null;
  return v;
}

export interface Drop {
  body: 'moon' | 'earth';
  craft: CraftKind;
  /** Moon: the height of the lowest point at rest; Earth: the Moon's height whose impact speed is given. */
  height: number;
  /** The slots case's own start instead: the craft's ORIGIN `height` m above the ground at rest in BCI, zero rate. */
  clientStart?: boolean;
}

export interface Meet {
  part: string;
  kind: 'pad' | 'crushed' | 'probe';
  tick: number;
  approach: number;
  after: number | null;
  tol: number;
}

export interface PartFate {
  part: string;
  def: string;
  /** The first meeting of the part with the ground, and its worst (the largest `approach` over tolerance). */
  first: Meet | null;
  worst: Meet | null;
  /** destroyed at (tick, cause) / alive in (vessel id). */
  destroyed: { tick: number; cause: string } | null;
  aliveIn: string | null;
  /** The piece it left the craft in (it broke off), with the tick. */
  brokeOff: { vesselId: string; tick: number } | null;
  verdict: 'OVER' | 'EDGE' | 'under' | 'never met';
}

export interface Leg {
  leg: number;
  collapsedAt: number | null;
  crushed: number | null;
}

export interface FallResult {
  drop: Drop;
  label: string;
  /** The drop's tick 0 is the start; ticks count from 1 at the first step's end. */
  touchdownTick: number;
  /** The touchdown event: its speed (m/s), its part, and its instant into its tick in sub-steps (0 to 4: the event's `ut`). */
  touchdown: { speed: number; part: string; subStep: number } | null;
  legs: Leg[];
  /** The ticks of the gear's `jointBroken` events (one per leg that collapses; seen even when the gear is gone that tick). */
  legEvents: number[];
  parts: PartFate[];
  pieces: { id: string; from: string; tick: number; gone: { tick: number; reason: string } | null }[];
  /** At the end: every member, its parts, hold, its lowest point above the ground (negative: in it). */
  end: { id: string; parts: number; hold: string | null; crew: boolean; lowest: number; speed: number }[];
  deepest: number;
  deepestAt: string;
  /** The part that stood deepest. */
  deepestPart: string;
  /** Departures within the client's window (14 s from the start). */
  goneInClientWindow: number;
  ticks: number;
  /** The law broken: parts OVER their tolerance that are neither destroyed nor broken off. */
  faults: string[];
}

const partKey = (v: Vessel, i: number): string => `${v.parts[i]!.instanceId}`;

interface ProbeView {
  key: string;
  part: number;
  kind: 'pad' | 'crushed' | 'probe';
  /** Height of the probe's lowest point above the ground, m, and its closing speed toward it, m/s. */
  gap: number;
  closing: number;
  tol: number;
}

/** Every contact probe of `v` as it stands (pads of deployed legs where their struts put them). */
function probesOf(v: Vessel, state: { r: Vec3; v: Vec3 }, spin: Vec3, radius: number): ProbeView[] {
  const st = structureOf(v);
  const out: ProbeView[] = [];
  const q: Quat = v.q;
  const view = (key: string, part: number, kind: ProbeView['kind'], local: Vec3, pr: { radius: number; crash: number }): void => {
    const p = v3.add(state.r, quat.rotate(q, local));
    const pl = v3.len(p);
    const up = v3.scale(p, 1 / pl);
    // `state` is the VES origin's (Island.stateOf); the point moves with it and the body rate about it.
    const vel = v3.sub(v3.add(state.v, quat.rotate(q, v3.cross(v.w, local))), v3.cross(spin, p));
    out.push({ key, part, kind, gap: pl - radius - pr.radius, closing: -v3.dot(vel, up), tol: pr.crash });
  };
  const counts = new Map<number, number>();
  for (const pr of st.probes) {
    const k = counts.get(pr.part) ?? 0;
    counts.set(pr.part, k + 1);
    view(`${partKey(v, pr.part)}#${k}`, pr.part, 'probe', pr, pr);
  }
  for (const lg of st.legs) {
    if (lg.state.deploy < 0.999) continue;
    for (let l = 0; l < lg.probes.length; l++) {
      const pr = lg.probes[l]!;
      const s = lg.strut[l]!;
      const c = lg.state.compression[l]!;
      view(`${partKey(v, pr.part)}#pad${l}`, pr.part, lg.state.broken[l] ? 'crushed' : 'pad', { x: pr.x + s.x * c, y: pr.y + s.y * c, z: pr.z + s.z * c }, pr);
    }
  }
  return out;
}

/** The island and the craft placed for the drop (the round trip's sweep flies the same start: roundTrip.ts). */
export function place(s: Setup, d: Drop): { island: Island; vessel: Vessel } {
  const sc: ScenarioDef = s.defs.scenarios['qa-powered-descent']!;
  const tick = tickOfInstant(sc.startUt, 'qa-powered-descent');
  const island = createIsland(s.deps, { id: 'fall', tick, bodyId: d.body, mode: 'authoritative' });
  const vessel = craftOf(s.defs, d.craft);
  const body = s.defs.bodies[d.body]!;
  const up = { x: 0, y: 0, z: 1 };
  const spin = s.system.spin(d.body);
  // Upright (radialOut, as statePose makes it for a craft at rest).
  vessel.q = attitudeAlong(up, v3.anyOrthogonal(up));
  if (d.clientStart) {
    // The slots case's start: r = [0, 0, R + height], v = 0, attitude radialOut (statePose), no rate.
    vessel.r = v3.scale(up, body.radius + d.height);
    vessel.v = v3.zero();
    vessel.w = v3.zero();
  } else {
    const gMoon = s.defs.bodies['moon']!.mu / s.defs.bodies['moon']!.radius ** 2;
    const vImpact = Math.sqrt(2 * gMoon * d.height);
    // The Moon: the lowest point `height` above the ground at rest. The Earth: a quarter metre above it, coming down so
    // that it meets the ground at the Moon's impact speed of that height (the air's drag over a quarter metre is nil).
    const gap = d.body === 'moon' ? d.height : 0.25;
    const gBody = body.mu / body.radius ** 2;
    const v0 = d.body === 'moon' ? 0 : Math.sqrt(Math.max(0, vImpact * vImpact - 2 * gBody * gap));
    vessel.r = v3.scale(up, body.radius + gap - vesselBaseY(vessel));
    vessel.v = v3.add(v3.cross(spin, vessel.r), v3.scale(up, -v0));
    vessel.w = quat.rotateInv(vessel.q, spin);
  }
  island.add(vessel);
  return { island, vessel };
}

const nameOf = (e: SimEvent): string => ('partId' in e && typeof e.partId === 'string' ? e.partId.split('/').pop()! : '');

/** Fly one drop until every member sleeps on the ground or is gone (at most `AFTER_S` after the touchdown). */
export function fall(defs: DefLibrary, d: Drop): FallResult {
  const s = setup(defs);
  const { island, vessel } = place(s, d);
  const body = defs.bodies[d.body]!;
  const spin = s.system.spin(d.body);
  const origin = vessel.id;
  const instance = new Map<string, string>(vessel.parts.map((p) => [p.instanceId, p.def.id]));
  const meets = new Map<string, Meet[]>();
  const touching = new Map<string, boolean>();
  const lastClosing = new Map<string, number>();
  /** Per part, its lowest probe at the end of the last tick: gap, closing speed, kind, tolerance. */
  const lastLow = new Map<string, { gap: number; closing: number; kind: Meet['kind']; tol: number; tick: number }>();
  const legEvents: number[] = [];
  const destroyed = new Map<string, { tick: number; cause: string }>();
  const brokeOff = new Map<string, { vesselId: string; tick: number }>();
  const pieces: FallResult['pieces'] = [];
  const legs: Leg[] = [];
  let touchdownTick = -1;
  let touchdown: FallResult['touchdown'] = null;
  let deepest = Infinity;
  let deepestAt = '';
  let deepestPart = '';
  let goneInClientWindow = 0;
  const window = CLIENT_WINDOW_S * TPS;
  // Fall time from rest, generously: the cap for a craft that never lands is fall + AFTER_S.
  const fallTicks = Math.ceil((Math.sqrt((2 * (d.height + 20)) / (body.mu / body.radius ** 2)) + 5) * TPS);
  let tick = 0;
  let quietSince = -1;
  const start = island.tick;
  for (;;) {
    const rep = island.step();
    tick = island.tick - start;
    for (const e of rep.events) {
      if (e.type === 'touchdown' && touchdownTick < 0 && e.vesselId === origin) {
        touchdownTick = tick;
        const into = (e.ut - (island.ut - 1 / TPS)) * TPS * 4;
        touchdown = { speed: e.speed, part: nameOf(e), subStep: into };
      }
      if (e.type === 'partDestroyed') {
        const name = nameOf(e);
        if (!destroyed.has(name)) destroyed.set(name, { tick, cause: e.cause });
        // A part destroyed by the ground in the tick it met it: its meeting is its lowest probe's closing speed at the end
        // of the tick before (it is gone at the end of this one).
        const low = lastLow.get(name);
        if (e.cause === 'impact' && !meets.has(name) && low) meets.set(name, [{ part: name, kind: low.kind, tick, approach: low.closing, after: null, tol: low.tol }]);
      }
      if (e.type === 'jointBroken' && nameOf(e) === 'landing-legs') legEvents.push(tick);
    }
    for (const a of rep.arrivals) {
      if (a.vesselId === a.fromVesselId) continue;
      pieces.push({ id: a.vesselId, from: a.fromVesselId, tick, gone: null });
      const m = island.member(a.vesselId);
      if (m) for (const p of m.vessel.parts) if (!brokeOff.has(p.instanceId)) brokeOff.set(p.instanceId, { vesselId: a.vesselId, tick });
    }
    for (const g of rep.departures) {
      const piece = pieces.find((p) => p.id === g.vesselId);
      if (piece) piece.gone = { tick, reason: g.reason };
      if (tick <= window) goneInClientWindow++;
    }
    // The probes of every member at this tick's end.
    let allQuiet = island.members.length > 0 || touchdownTick >= 0;
    for (const m of island.members) {
      const v = m.vessel;
      if (v.destroyed || v.parts.length === 0) continue;
      if (v.hold !== 'asleep') allQuiet = false;
      const state = island.stateOf(v.id)!;
      // Legs: a newly collapsed leg, with the length its strut was crushed by.
      for (const p of v.parts) {
        for (const ms of p.modules) {
          if (ms.type !== 'legs' || p.instanceId !== 'landing-legs') continue;
          for (let l = 0; l < ms.broken.length; l++) {
            let leg = legs.find((x) => x.leg === l);
            if (!leg) legs.push((leg = { leg: l, collapsedAt: null, crushed: null }));
            if (ms.broken[l] && leg.collapsedAt === null) {
              leg.collapsedAt = tick;
              leg.crushed = ms.compression[l]!;
            }
          }
        }
      }
      for (const pv of probesOf(v, state, spin, body.radius)) {
        const was = touching.get(pv.key) ?? false;
        const now = pv.gap <= 0;
        if (now && !was) {
          const meet: Meet = { part: partKey(v, pv.part), kind: pv.kind, tick, approach: lastClosing.get(pv.key) ?? pv.closing, after: pv.closing, tol: pv.tol };
          const list = meets.get(meet.part) ?? [];
          list.push(meet);
          meets.set(meet.part, list);
        }
        touching.set(pv.key, now);
        lastClosing.set(pv.key, pv.closing);
        const name = partKey(v, pv.part);
        const low = lastLow.get(name);
        if (!low || low.tick !== tick || pv.gap < low.gap) lastLow.set(name, { gap: pv.gap, closing: pv.closing, kind: pv.kind, tol: pv.tol, tick });
        if (pv.gap < deepest) {
          deepest = pv.gap;
          deepestAt = `${v.id === origin ? 'the craft' : v.id}'s ${partKey(v, pv.part)} (${pv.kind}) at tick ${tick}${touchdownTick >= 0 ? ` (+${tick - touchdownTick})` : ''}`;
          deepestPart = partKey(v, pv.part);
        }
      }
    }
    // A probe whose part is gone at this tick's end: its meeting of this tick has no `after`.
    for (const [part, list] of meets) {
      const last = list[list.length - 1]!;
      if (last.tick === tick && destroyed.get(part)?.tick === tick) for (const x of list) if (x.tick === tick) x.after = null;
    }
    if (allQuiet && touchdownTick >= 0) {
      if (quietSince < 0) quietSince = tick;
      if (tick - quietSince >= 2 * TPS) break;
    } else quietSince = -1;
    if (island.members.length === 0 && touchdownTick >= 0) break;
    if (touchdownTick >= 0 && tick - touchdownTick >= AFTER_S * TPS) break;
    if (touchdownTick < 0 && tick >= fallTicks + AFTER_S * TPS) break;
  }
  const over = (m: Meet): boolean => m.approach > m.tol && (m.after === null || m.after > m.tol);
  const parts: PartFate[] = [...instance].map(([inst, def]) => {
    const list = meets.get(inst) ?? [];
    let worst: Meet | null = null;
    for (const m of list) if (!worst || m.approach - m.tol > worst.approach - worst.tol) worst = m;
    const aliveIn = island.members.find((m) => m.vessel.parts.some((p) => p.instanceId === inst))?.vessel.id ?? null;
    const verdict: PartFate['verdict'] = list.length === 0 ? 'never met' : list.some(over) ? 'OVER' : list.some((m) => m.approach > m.tol) ? 'EDGE' : 'under';
    return { part: inst, def, first: list[0] ?? null, worst, destroyed: destroyed.get(inst) ?? null, aliveIn, brokeOff: brokeOff.get(inst) ?? null, verdict };
  });
  const faults: string[] = [];
  for (const p of parts) {
    if (p.verdict !== 'OVER') continue;
    const m = (meets.get(p.part) ?? []).find(over)!;
    // Destroyed, or broke off (left the craft as a piece) at or after the meeting.
    const kept = p.destroyed === null && (p.brokeOff === null || p.brokeOff.tick < m.tick - 1);
    if (kept) faults.push(`${p.part} met the ground at ${m.approach.toFixed(2)} m/s (${m.kind}, tick ${m.tick}) over its tolerance ${m.tol} and is ${p.aliveIn ? `alive in ${p.aliveIn}` : 'gone'}${p.brokeOff ? `, broke off at ${p.brokeOff.tick}` : ''}`);
  }
  const end = island.members.map((m) => {
    const v = m.vessel;
    const state = island.stateOf(v.id)!;
    const low = Math.min(...probesOf(v, state, spin, body.radius).map((x) => x.gap));
    return { id: v.id, parts: v.parts.length, hold: v.hold, crew: v.crewAlive, lowest: low, speed: v3.len(v3.sub(state.v, v3.cross(spin, state.r))) };
  });
  const label = d.clientStart ? `${d.body} ${d.craft}, origin ${d.height} m (the slots case's start)` : `${d.body} ${d.craft} ${d.body === 'moon' ? `from ${d.height} m` : `at the Moon's ${d.height} m speed`}`;
  return { drop: d, label, touchdownTick, touchdown, legs, legEvents, parts, pieces, end, deepest, deepestAt, deepestPart, goneInClientWindow, ticks: tick, faults };
}

const f2 = (x: number | null | undefined): string => (x === null || x === undefined ? '-' : x.toFixed(2));

/** One flight's lines of the table. */
export function tableOf(r: FallResult): string {
  const td = r.touchdownTick;
  const rel = (t: number): string => (td >= 0 ? `${t - td >= 0 ? '+' : ''}${t - td}` : `@${t}`);
  const lines: string[] = [];
  lines.push(
    `### ${r.label}: first contact ${r.touchdown ? `${f2(r.touchdown.speed)} m/s (${r.touchdown.part}, tick ${td})` : 'NONE'}; ${r.ticks} ticks flown`,
  );
  if (r.legs.length > 0 || r.legEvents.length > 0) {
    const seen = r.legs.map((l) => `leg ${l.leg} ${l.collapsedAt === null ? 'stands' : `collapsed ${rel(l.collapsedAt)} (crushed ${f2(l.crushed)} m)`}`).join('; ');
    lines.push(`  legs: ${r.legEvents.length === 0 ? 'none collapses' : `${r.legEvents.length} collapse at ${[...new Set(r.legEvents)].map(rel).join(', ')}`}${seen ? ` (at the ticks' ends: ${seen})` : ''}`);
  }
  for (const p of r.parts) {
    const m = p.worst;
    const met = m ? `met ${f2(m.approach)}/${f2(m.after)} m/s (${m.kind}, ${rel(m.tick)}) tol ${m.tol} ${p.verdict}` : 'never met the ground';
    const fate = p.destroyed ? `DESTROYED ${rel(p.destroyed.tick)} (${p.destroyed.cause})` : p.aliveIn ? `alive in ${p.aliveIn}` : 'gone with its piece';
    lines.push(`  ${p.part.padEnd(18)} ${met}; ${fate}${p.brokeOff ? `; broke off ${rel(p.brokeOff.tick)} as ${p.brokeOff.vesselId}` : ''}`);
  }
  lines.push(`  pieces: ${r.pieces.length === 0 ? 'none' : r.pieces.map((p) => `${p.id} ${rel(p.tick)}${p.gone ? ` gone ${rel(p.gone.tick)} (${p.gone.reason})` : ' stays'}`).join('; ')}`);
  lines.push(`  at the end: ${r.end.length === 0 ? 'no member' : r.end.map((e) => `${e.id} ${e.parts} parts, ${e.hold ?? 'free'}, crew ${e.crew ? 'alive' : 'lost'}, lowest ${f2(e.lowest)} m, ${f2(e.speed)} m/s`).join('; ')}`);
  lines.push(`  deepest ${r.deepest.toFixed(3)} m: ${r.deepestAt}; members gone within ${CLIENT_WINDOW_S} s of the start: ${r.goneInClientWindow}`);
  if (r.faults.length > 0) lines.push(`  THE LAW BROKEN: ${r.faults.join(' | ')}`);
  return lines.join('\n');
}
