/**
 * The record of what became of every vessel a session removed (ARCHITECTURE 7.4 "Growth is bounded", 15.5).
 * The rules that remove them are the universe's (the expiry sweep and the debris budgets of `src/universe`);
 * the session keeps the fates and says each removal that no island event has said.
 */
import { padLocationOf } from '@/core/defs/sites';
import { quat } from '@/core/math/quat';
import { DEG, RAD } from '@/core/math/scalar';
import { v3 } from '@/core/math/vec3';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import { dirFromLatLon } from '@/sim/frames/bodyFrames';
import type { BodyFrames, TerrainPolicy } from '@/sim/island';
import type { Vessel } from '@/sim/vessel';
import type { Presenter } from '@/sim/view/presenter';

/** What the record of fates reads of its session. */
export interface DebrisLogHost {
  readonly defs: DefLibrary;
  readonly scenario: ScenarioDef;
  readonly frames: BodyFrames;
  readonly policy: Pick<TerrainPolicy, 'drop'>;
  readonly view: Pick<Presenter, 'push'>;
}

/** What became of a vessel the session removed. */
export interface DebrisFate {
  vesselId: string;
  name: string;
  ut: number;
  /** 'lost': destroyed outright (a destruct, the floor of a body without a surface). */
  reason: 'burnedUp' | 'impact' | 'expired' | 'limit' | 'lost';
  bodyId: string;
  latitudeDeg: number;
  longitudeDeg: number;
  /** Great-circle distance from the scenario's launch site, m (-1 when on another body). */
  distanceFromSite: number;
}

export class DebrisLog {
  readonly fates: DebrisFate[] = [];

  constructor(
    private readonly w: DebrisLogHost,
    private readonly startPad: string,
  ) {}

  /** The record of a vessel that is gone. `announce`: the removal has no event yet. */
  fate(v: Vessel, bodyId: string, reason: DebrisFate['reason'], ut: number, announce: boolean): void {
    const w = this.w;
    const body = w.frames.info(bodyId);
    const dirFixed = quat.rotateInv(w.frames.orientAt(bodyId, ut), v3.normalize(v.r));
    const site = w.defs.sites[w.scenario.site]!;
    const launchedFrom = padLocationOf(site, this.startPad);
    const siteDir = dirFromLatLon(launchedFrom.latDeg * DEG, launchedFrom.lonDeg * DEG);
    this.fates.push({
      vesselId: v.id,
      name: v.name,
      ut,
      reason,
      bodyId,
      latitudeDeg: Math.atan2(dirFixed.z, Math.hypot(dirFixed.x, dirFixed.y)) * RAD,
      longitudeDeg: Math.atan2(dirFixed.y, dirFixed.x) * RAD,
      distanceFromSite: site.bodyId === bodyId ? v3.angle(siteDir, dirFixed) * body.radius : -1,
    });
    if (announce) w.view.push({ type: 'vesselRemoved', ut, vesselId: v.id, reason });
    // What the vessel's slots held is given back to the terrain authority.
    w.policy.drop(`vessel:${v.id}`);
    w.policy.drop(`impact:${v.id}`);
  }
}
