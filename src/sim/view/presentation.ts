/**
 * THE PRESENTATION VESSEL (`VesselSnapshot.presentation`; request app-integration-16, the lead's decision of
 * 2026-12-03): a vehicle of the library standing on a pad as a snapshot AND NOTHING ELSE. It has no physics,
 * no owner and no seat; no session holds it, no island steps it, no directory lists it. It is what a menu
 * shows on its turntable while the universe has nobody in it: the app adds it to the snapshot it renders.
 *
 * A PURE FUNCTION OF THE LIBRARY AND OF THE BODY'S SNAPSHOT: the vehicle is assembled with the frozen facade
 * of the vessel package (`assembleVessel`, as a session assembles the craft it spawns), stands on the pad's
 * mount by the pad state of a spawned craft (its lowest point on the pad's elevation plus the mount height,
 * nose up, the ventral side toward the pad's azimuth), and is stated by the function the snapshot's own
 * vessels are stated by (`toVesselSnapshot`): the same members, the same part list, the same craft block.
 * What differs is said by the contract's flag: `presentation: true`, `controllable: false`, nobody at the helm.
 *
 * WHO SKIPS IT (sim.ts: "nameplates, the map, audio and LOD observers ignore it"): the audio model, the map's
 * scene and census, the HUD's nameplates. `buildLodObservers` keeps it: the turntable looks at it from 100 m.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { BodySnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { padOf, padLocationOf } from '@/core/defs/sites';
import { quat } from '@/core/math/quat';
import { DEG } from '@/core/math/scalar';
import { v3 } from '@/core/math/vec3';
import { corotationVelocity, directionOfAzimuth, enuBasis, fixedPosition } from '../frames/bodyFrames';
import { resolvePadElevation } from '../frames/padState';
import { toVesselSnapshot } from '../vessel';
import { assembleVessel, splitForStage, vesselPartSnapshots, type Vessel } from '../vessel/public';
import { vesselBaseY } from '../vessel/structure';

/** The gap between two pieces of the exploded stage view at `explode` 1, as a share of the stack's height. */
export const PRESENTATION_PIECE_GAP = 0.1;

/** The id of the presentation vessel of a vehicle: no craft of a universe has it (craft ids carry no colon). */
export const presentationVesselId = (vehicleId: string): string => `presentation:${vehicleId}`;

export interface PresentationPlace {
  /** The snapshot of the site's body in the frame the vessel is drawn in (`SimSnapshot.bodies`): its pose is the pad's. */
  body: BodySnapshot;
  site: string;
  pad: string;
}

export interface PresentationOptions {
  /**
   * 0..1: the stage pieces drawn apart along the stack's axis (the Hangar's exploded stage view): the parts
   * that leave together at a stage are one piece, the lowest piece stays, each one above is lifted by its rank
   * times `PRESENTATION_PIECE_GAP` of the stack's height times this. Default 0: the stack as it stands.
   */
  explode?: number;
  /** The ground's height at the pad, m above the body's radius: needed only for a pad whose definition says 'terrain'. */
  padElevation?: number;
}

/**
 * The piece of the exploded stage view each part belongs to, by part instance id, ranked from the lowest piece
 * (0) upward, and the number of pieces: `splitForStage` walked over the whole stage list says which parts leave
 * together. A stage that cannot be fired structurally ends the walk; the pieces found so far are the view.
 */
export function stagePieces(defs: DefLibrary, vehicleId: string): { pieceOf: Map<string, number>; pieces: number } {
  const vehicle = defs.vehicles[vehicleId];
  if (!vehicle) throw new Error(`presentationVessel: unknown vehicle "${vehicleId}"`);
  const whole = vesselPartSnapshots(assembleVessel(defs, vehicleId));
  const found = new Map<string, number>();
  let v: Vessel = assembleVessel(defs, vehicleId);
  let next = 0;
  const baseId = (id: string): string => id.split('#')[0]!;
  try {
    for (let i = 0; i < vehicle.stages.length; i++) {
      const r = splitForStage(defs, v, i);
      const leaving = r.spawned.flatMap((s) => vesselPartSnapshots(s).map((p) => baseId(p.instanceId))).filter((id) => !found.has(id));
      if (leaving.length > 0) {
        for (const id of leaving) found.set(id, next);
        next++;
      }
      v = r.vessel;
    }
  } catch {
    // (The pieces found so far are the view.)
  }
  for (const p of whole) if (!found.has(p.instanceId)) found.set(p.instanceId, next);
  // Ranked by where a piece sits in the stack, not by when it leaves: the lowest stays, each one above is lifted more.
  const height = new Map<number, { sum: number; n: number }>();
  for (const p of whole) {
    const k = found.get(p.instanceId)!;
    const h = height.get(k) ?? { sum: 0, n: 0 };
    h.sum += p.localPos.y;
    h.n++;
    height.set(k, h);
  }
  const order = [...height.entries()].sort((a, b) => a[1].sum / a[1].n - b[1].sum / b[1].n).map(([k]) => k);
  const pieceOf = new Map<string, number>();
  for (const p of whole) pieceOf.set(p.instanceId, order.indexOf(found.get(p.instanceId)!));
  return { pieceOf, pieces: Math.max(1, order.length) };
}

/**
 * The vehicle `vehicleId` standing on the pad `at.pad` of the site `at.site`, as a vessel snapshot in the frame
 * of `at.body` (the snapshot of the site's body): `presentation: true`, not controllable, nobody at the helm,
 * at rest on the body. Throws for a vehicle, a site or a pad the library does not have, and for a body
 * snapshot that is not the site's body.
 */
export function presentationVessel(defs: DefLibrary, vehicleId: string, at: PresentationPlace, opts: PresentationOptions = {}): VesselSnapshot {
  const vehicle = defs.vehicles[vehicleId];
  if (!vehicle) throw new Error(`presentationVessel: unknown vehicle "${vehicleId}"`);
  const site = defs.sites[at.site];
  if (!site) throw new Error(`presentationVessel: unknown site "${at.site}"`);
  if (!site.pads.some((p) => p.id === at.pad)) throw new Error(`presentationVessel: ${site.name} has no pad "${at.pad}"`);
  const body = defs.bodies[site.bodyId];
  if (!body || at.body.id !== site.bodyId) throw new Error(`presentationVessel: the body snapshot is of "${at.body.id}", the site ${site.name} is on "${site.bodyId}"`);
  const vessel = assembleVessel(defs, vehicleId);
  // The pad state of a craft that is spawned there (src/sim/frames/padState.ts), with the body's pose taken from
  // its snapshot: the lowest point of the vessel on the pad's elevation plus the mount height.
  const pad = padOf(site, at.pad);
  const where = padLocationOf(site, pad.id);
  const elevation = resolvePadElevation(site, opts.padElevation, pad.id);
  const rFixed = fixedPosition(where.latDeg * DEG, where.lonDeg * DEG, body.radius + elevation + pad.mountHeight - vesselBaseY(vessel));
  const qFixedToRoot = at.body.qFixedToRoot;
  const r = quat.rotate(qFixedToRoot, rFixed);
  const v = corotationVelocity(r, at.body.spinRoot);
  const enu = enuBasis(qFixedToRoot, r);
  const yAxis = enu.up;
  const zAxis = v3.neg(directionOfAzimuth(pad.azimuthDeg * DEG, enu));
  const q = quat.fromBasis(v3.cross(yAxis, zAxis), yAxis, zAxis);
  vessel.r = r;
  vessel.v = v;
  vessel.q = q;
  vessel.w = quat.rotateInv(q, at.body.spinRoot);
  vessel.name = vehicle.name;
  const radius = v3.len(r);
  const snap = toVesselSnapshot(vessel, {
    bodyId: site.bodyId,
    tier: 'full',
    situation: 'prelaunch',
    translationMode: 'landed',
    rRoot: v3.add(at.body.rRoot, r),
    vRoot: v3.add(at.body.vRoot, v),
    sunVisibility: 1,
    gravity: body.mu / (radius * radius),
    inAir: false,
  });
  snap.id = presentationVesselId(vehicleId);
  snap.presentation = true;
  snap.controllable = false;
  snap.helm = { ...snap.helm, accountId: null, callsign: null };
  const explode = Math.max(0, Math.min(1, opts.explode ?? 0));
  if (explode > 0) {
    // The stack's height by its parts' bounds along the axis, as the Hangar measures it.
    let low = 0;
    let high = 0;
    for (const p of snap.parts) {
      const bounds = defs.parts[p.def]?.bounds;
      if (!bounds) continue;
      low = Math.min(low, p.localPos.y + bounds.yMin);
      high = Math.max(high, p.localPos.y + bounds.yMax);
    }
    const gap = Math.max(1, high - low) * PRESENTATION_PIECE_GAP;
    const { pieceOf } = stagePieces(defs, vehicleId);
    for (const p of snap.parts) p.localPos = { ...p.localPos, y: p.localPos.y + (pieceOf.get(p.instanceId) ?? 0) * gap * explode };
  }
  return snap;
}
