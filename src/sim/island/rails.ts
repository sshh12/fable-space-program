/**
 * A vessel on rails (ARCHITECTURE 7.1 "rails propagation always from the epoch state"; 5.1 "quiescent").
 *
 * The orbit is that of the CENTRE OF MASS (the vessel's origin is re-derived from its attitude), so a vessel
 * that rotates about its centre of mass stays exactly on its conic. The same point-mass gravity is used on
 * rails and when integrating, so both hand-overs are exact. A state at a tick is evaluated from the clock
 * base of the tick (src/sim/clock.ts): the same expression for a step and for a rails landing.
 */
import { v3, type Vec3 } from '@/core/math/vec3';
import { baseUtOfTick, nearestTick, offsetOfTick, utOfTick } from '../clock';
import { makeOrbit, propagate, type Orbit } from '../orbit/kepler';
import { predictPatchesWithOrbits } from '../orbit/patches';
import type { BodyFrames } from './frames';

/**
 * 'terrain': THE EVENTS OF THE CONIC ARE NOT KNOWN YET. The conic comes below the top of an away body's ground
 * (`BodyFrames.asksGround`), so the search for the ground ahead asks heights, and a conic is never searched in
 * the call that makes it: the body is held first (an unloaded body has no heights). `ut` is the instant the
 * search starts from and `nextBodyId` the body whose sphere was just entered (the boundary crossed is no event
 * again for the first second), null for a conic made inside it. Whoever has the ground of the body replaces it
 * by the conic's event (`resolveTerrainEvent`) before the vessel moves on: the same event, from the same
 * arguments, whenever that is.
 */
export type RailsEventKind = 'soiEnter' | 'soiExit' | 'atmosphere' | 'impact' | 'recheck' | 'terrain';

/** The next instant at which a vessel on rails cannot simply go on along its conic. */
export interface RailsEvent {
  ut: number;
  kind: RailsEventKind;
  nextBodyId: string | null;
}

/**
 * The first event of the conic `orbit` about `bodyId` after `t`: the end of its first predicted patch. The
 * ground ahead is found on the body's stable surface (`member`: of an island's member, on that surface raised
 * by what the host declares the real ground can stand above it, `BodyFrames.memberSurface`): where the conic
 * comes below the top of an away body, the caller has that body's ground (`railsEventOf` for one that may not).
 */
export function computeRailsEvent(frames: BodyFrames, bodyId: string, orbit: Orbit, t: number, member = false): RailsEvent | null {
  const s = propagate(orbit, t);
  const p = predictPatchesWithOrbits(frames.system, { bodyId, r: s.r, v: s.v }, t, [], { maxPatches: 1, terrainHeight: member ? frames.memberSurface : frames.heldSurface, ...(frames.lostDistance !== undefined ? { lostDistance: frames.lostDistance } : {}) }).current[0];
  if (!p) return null;
  const patch = p.patch;
  switch (patch.endReason) {
    case 'soiEnter':
    case 'soiExit':
      return { ut: patch.tEnd, kind: patch.endReason, nextBodyId: patch.nextBodyId ?? null };
    case 'atmosphere':
      return { ut: patch.tEnd, kind: 'atmosphere', nextBodyId: null };
    case 'impact':
      return { ut: patch.tEnd, kind: 'impact', nextBodyId: null };
    default:
      return { ut: patch.tEnd, kind: 'recheck', nextBodyId: null };
  }
}

/**
 * Centre-of-mass state on `orbit` at `utNew`. An instant on the grid is the clock base of its tick plus whole
 * ticks: propagate with the two apart (exact time of flight), for a step and for a rails landing alike, so
 * that a vessel on rails is in the same state at a tick however the clock got there. An event instant inside
 * a tick is propagated to as it is.
 */
export function railsStateAt(orbit: Orbit, utNew: number): { r: Vec3; v: Vec3 } {
  const tick = nearestTick(utNew);
  if (utOfTick(tick) !== utNew) return propagate(orbit, utNew);
  return propagate(orbit, baseUtOfTick(tick), offsetOfTick(tick));
}

/**
 * Express a state about `from` in the frame of the body the event leads to, at the event's instant: the
 * child's state is taken off on entering its sphere of influence, the body's own state about its parent is
 * added on leaving. The one transformation of a hand-over: every member of an island takes it with the
 * same body state.
 */
export function crossSoi(frames: BodyFrames, from: string, ev: { ut: number; kind: 'soiEnter' | 'soiExit'; nextBodyId: string | null }): { to: string; shift: { r: Vec3; v: Vec3 }; sign: 1 | -1 } {
  const to = ev.nextBodyId!;
  if (ev.kind === 'soiEnter') return { to, shift: frames.system.stateRelParent(to, ev.ut), sign: -1 };
  return { to, shift: frames.system.stateRelParent(from, ev.ut), sign: 1 };
}

/** Apply a hand-over shift to a state (new arrays; the inputs stand). */
export function shifted(s: { r: Vec3; v: Vec3 }, x: { shift: { r: Vec3; v: Vec3 }; sign: 1 | -1 }): { r: Vec3; v: Vec3 } {
  return x.sign < 0 ? { r: v3.sub(s.r, x.shift.r), v: v3.sub(s.v, x.shift.v) } : { r: v3.add(s.r, x.shift.r), v: v3.add(s.v, x.shift.v) };
}

/**
 * The events of a vessel after it crossed into `to` at `ut`: the boundary just crossed is not an event again
 * for the first second (hysteresis).
 */
export function eventAfterCrossing(frames: BodyFrames, to: string, orbit: Orbit, ut: number, member = false): RailsEvent | null {
  let next = computeRailsEvent(frames, to, orbit, ut + 1e-3, member);
  if (next && next.ut <= ut + 1 && (next.kind === 'soiEnter' || next.kind === 'soiExit')) next = computeRailsEvent(frames, to, orbit, ut + 1.001, member);
  return next;
}

/**
 * The event of a conic that was just made about `bodyId` (`crossing`: by entering its sphere at `t`, else at
 * `t` inside it): the conic's event at once, but 'terrain' where its search asks heights of an away body. The
 * rule looks at the conic alone, never at what is loaded: the same state has the same event on every host.
 */
export function railsEventOf(frames: BodyFrames, bodyId: string, orbit: Orbit, t: number, crossing: boolean, member = false): RailsEvent | null {
  if (frames.asksGround(bodyId, orbit, t)) return { ut: t, kind: 'terrain', nextBodyId: crossing ? bodyId : null };
  return crossing ? eventAfterCrossing(frames, bodyId, orbit, t, member) : computeRailsEvent(frames, bodyId, orbit, t, member);
}

/** The event a 'terrain' event stands for, by a caller that has the ground of the body. */
export function resolveTerrainEvent(frames: BodyFrames, bodyId: string, orbit: Orbit, ev: RailsEvent, member = false): RailsEvent | null {
  return ev.nextBodyId !== null ? eventAfterCrossing(frames, bodyId, orbit, ev.ut, member) : computeRailsEvent(frames, bodyId, orbit, ev.ut, member);
}

/** The orbit of a centre-of-mass state about a body at `ut`. */
export function orbitOf(frames: BodyFrames, bodyId: string, s: { r: Vec3; v: Vec3 }, ut: number): Orbit {
  return makeOrbit(bodyId, frames.info(bodyId).mu, s.r, s.v, ut);
}
