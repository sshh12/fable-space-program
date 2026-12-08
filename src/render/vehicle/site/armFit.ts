/**
 * What the arms of a pad's tower meet on the vessel standing on the pad (SiteState.fit). A pad serves every
 * vehicle of its class and its tower carries the arms of all of them; on a given vessel an arm swings in only
 * where its plate meets the skin: the vessel's outer radius at the arm's height lies between the arm's reach
 * less the gap its hoses cross and the reach itself (an arm whose plate would stand in the air or inside the
 * hull stays back), and the crew arm only to a crew hatch at its height.
 *
 * The vessel's radius at a height is the largest over the parts that span it of the part's distance from the
 * axis plus its bounding radius (a conservative envelope: fittings included).
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { PartSnapshot } from '@/core/contracts/sim';
import { quat, v3 } from '@/core/math';
import type { ArmFit } from './types';

/** An arm's plate may stand this far beyond the vessel's envelope (the hoses and the plate's stand-off), m. */
export const ARM_GAP = 0.9;
/** ... and the envelope may reach this far past the plate (bounds over fittings, not over the skin), m. */
export const ARM_OVERLAP = 0.15;
/** A crew hatch within this height of the crew arm's door is served by it, m. */
export const CREW_DOOR = 1.5;

/**
 * The arms' view of a vessel standing upright on a pad, its origin `height` m above the pad plane. Only the
 * definitions of its parts and their places in the vessel frame are read.
 */
export function armFit(defs: DefLibrary, vessel: { parts: readonly Pick<PartSnapshot, 'def' | 'localPos' | 'localRot'>[] }, height: number): ArmFit {
  const spans: { y0: number; y1: number; r: number }[] = [];
  const hatches: number[] = [];
  for (const p of vessel.parts) {
    const d = defs.parts[p.def];
    if (!d) continue;
    const y = height + p.localPos.y;
    const axis = quat.rotate(p.localRot, v3.unitY());
    const off = Math.hypot(p.localPos.x, p.localPos.z);
    if (Math.abs(axis.y) > 0.9) {
      const a = y + axis.y * d.bounds.yMin;
      const b = y + axis.y * d.bounds.yMax;
      spans.push({ y0: Math.min(a, b), y1: Math.max(a, b), r: off + d.bounds.radius });
    } else {
      // A part on its side: its length lies across the vessel.
      const reach = Math.max(d.bounds.radius, Math.abs(d.bounds.yMin), Math.abs(d.bounds.yMax));
      spans.push({ y0: y - d.bounds.radius, y1: y + d.bounds.radius, r: off + reach });
    }
    for (const m of d.modules) {
      if (m.type !== 'command') continue;
      if (m.hatch) hatches.push(y + quat.rotate(p.localRot, v3.fromTuple(m.hatch.pos)).y);
      else for (const s of m.seats) hatches.push(y + quat.rotate(p.localRot, v3.fromTuple(s.pos)).y);
    }
  }
  return {
    arm(y, reach) {
      let r = 0;
      for (const s of spans) if (y >= s.y0 && y <= s.y1) r = Math.max(r, s.r);
      return r > reach - ARM_GAP && r <= reach + ARM_OVERLAP;
    },
    crew: (y) => hatches.some((h) => Math.abs(h - y) <= CREW_DOOR),
  };
}
