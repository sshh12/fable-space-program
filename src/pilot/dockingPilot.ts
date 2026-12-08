/**
 * THE DOCKING PILOT: a craft flown to a docking port BY INSTRUMENTS, through the controls a player has and
 * nothing else (ARCHITECTURE 7.5; the brief's rule for every scripted flight). It reads the snapshot it is
 * handed: the docking instrument (`Readouts.docking`: the axial gap, the alignment, the roll to the nearest
 * step, the closing speed, the per-limit flags of the capture envelope, the phase), the target card
 * (`Readouts.target`: the range port to port and the velocity relative to the target in the CTL frame), the
 * navball's target marker (the direction from the own port to the target port, in the craft's axes) and the
 * port's own module state. It acts through `PlayerCommands` (`setControlPoint`, `armPort`, `setTarget`,
 * `setSasMode('portAlign')`, `undock`) and the levers (the three translation axes, the roll axis). It arms ONLY ITS
 * OWN PORT (craft sovereignty: a pilot arms only a port of the craft she sits in); the target's port is its owner's
 * to arm, and a start docked to a port that is not armed is refused in words.
 *
 * THE FLIGHT, from a craft that is DOCKED by the port it is told (the start of a ferry that leaves a station
 * and comes back) or from one that has a port targeted already:
 *   depart    undock; back away along the port's axis to the stand-off distance; stop there
 *   align     the SAS holds the own port's axis against the target port's ('portAlign'); the roll lever brings
 *             the roll to the nearest allowed step; the thrusters hold the place
 *   approach  along the target port's axis: the lateral offset is flown out first, the closing speed follows
 *             the distance down to the middle of the envelope's band; inside the last metres the craft goes
 *             on only while the instrument's flags are green, and backs off to the stand-off when they are not
 *   capture   the latches have it (the instrument's phase is 'soft'): levers neutral, the SAS let go
 *   docked    the phase is 'hard'. After `stay` seconds: undock.
 *   leave     the port it left is targeted on the vessel that has it again; back out along the axis to the
 *             stand-off by the target card, braking only a motion toward the port: done.
 * A capture that is missed or lost (the `captureLost` event names why) sends it back to the stand-off for
 * another approach, up to `attempts` times.
 *
 * WHAT IT CAN FLY: a craft whose port is on its nose (the port's axis within 20 degrees of the craft's +Y: the
 * roll lever then turns it about the port's axis and the SAS's pointing holds the other two); a target in the
 * same island that does not manoeuvre. It says so, and fails, on anything else.
 */
import type { ControlInputs, PlayerCommands, CommandResult } from '@/core/contracts/controls';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { DockingPortState, PartSnapshot, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { quat } from '@/core/math/quat';
import { DEG } from '@/core/math/scalar';
import { v3, type Vec3 } from '@/core/math/vec3';
import { PilotCore, type PilotLogEntry } from './core';

export interface DockingPilotOptions {
  /** Part key (`craftId/instanceId`) of the own docking port. */
  ownPort: string;
  /** Where the approach begins and a missed one goes back to: this far in front of the target port, m. Default 8. */
  standoff?: number;
  /** Seconds to stay docked before undocking again; null = stay docked (the flight ends at the hard dock). Default 3. */
  stay?: number | null;
  /** Approaches allowed before the pilot gives up. Default 3. */
  attempts?: number;
}

/** What a docking flight did, counted from the events the snapshots showed. */
export interface DockingReport {
  undocks: number;
  captures: number;
  docks: number;
  /** Every capture that was missed or lost, as the event named it. */
  lost: string[];
  approaches: number;
  /** The instrument's numbers at the last look before the capture: what the latches were handed. */
  atCapture: { axial: number; lateral: number; angleDeg: number; rollDeg: number; closing: number; lateralSpeed: number; rateDegPerS: number } | null;
  /** RCS propellant fraction used over the flight. */
  propellantUsed: number;
}

export interface DockingPilot {
  update(snapshot: SimSnapshot, commands: PlayerCommands, dt: number): ControlInputs;
  readonly phase: string;
  readonly done: boolean;
  readonly failure: string | null;
  readonly log: PilotLogEntry[];
  readonly report: DockingReport;
  onLog: ((e: PilotLogEntry) => void) | null;
}

const keyOf = (p: PartSnapshot): string => `${p.craftId}/${p.instanceId}`;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

/** A velocity error of this size is full lever, m/s; below the dead band the thrusters stay shut. */
const LEVER_FULL = 0.06;
const LEVER_DEADBAND = 0.004;
/** The lateral offset is flown out at this fraction of itself per second, and no faster than these speeds far and near, m/s. */
const LATERAL_GAIN = 0.15;
const LATERAL_SPEED_FAR = 0.25;
const LATERAL_SPEED_NEAR = 0.04;
/** Inside this distance the approach is "near": the gates of the envelope are held, m. */
const NEAR = 2.5;
/** Roll: rate asked per radian of error, the largest rate, rad/s, and the rate error that is full lever. */
const ROLL_GAIN = 0.4;
const ROLL_RATE_MAX = 4 * DEG;
const ROLL_LEVER_FULL = 2 * DEG;

class Pilot extends PilotCore implements DockingPilot {
  readonly report: DockingReport = { undocks: 0, captures: 0, docks: 0, lost: [], approaches: 0, atCapture: null, propellantUsed: 0 };
  private readonly standoff: number;
  private readonly stay: number | null;
  private readonly attempts: number;
  /** The port the own one is, or was, docked to, and the vessel it is a part of once the two are apart. */
  private peerKey: string | null = null;
  /** The own port's axis in the craft's axes (unit). */
  private axis: Vec3 = { x: 0, y: 1, z: 0 };
  private rcsAtStart: number | null = null;
  private steady = 0;

  constructor(
    defs: DefLibrary,
    scenario: ScenarioDef,
    private readonly o: DockingPilotOptions,
  ) {
    super(defs, scenario);
    this.standoff = o.standoff ?? 8;
    this.stay = o.stay === undefined ? 3 : o.stay;
    this.attempts = o.attempts ?? 3;
    this.physicsWarp = false;
  }

  // ------------------------------------------------------------------------------------ what it reads

  private ownPart(): PartSnapshot | null {
    return this.v.parts.find((p) => keyOf(p) === this.o.ownPort) ?? null;
  }

  private portState(part: PartSnapshot | null): DockingPortState | null {
    const m = part?.modules.find((x): x is DockingPortState => x.type === 'dockingPort');
    return m ?? null;
  }

  /** The vessel, other than the pilot's, that has the peer port as a part. */
  private peerVessel(): VesselSnapshot | null {
    if (this.peerKey === null) return null;
    return this.s.vessels.find((x) => x.id !== this.s.activeVesselId && x.parts.some((p) => keyOf(p) === this.peerKey)) ?? null;
  }

  /**
   * Where the target port is and how the craft moves against it, in the craft's own axes: `d` from the own
   * port's face to the target's (the target card's range along the navball's target marker), `u` the craft's
   * velocity relative to the target (the card's, turned from the CTL frame of the control part). Null while the
   * instruments do not show a port target.
   */
  private relative(): { d: Vec3; u: Vec3; axial: number; lateral: Vec3 } | null {
    const t = this.rd.target;
    const marker = this.s.navball.markers.target;
    if (!t || t.ref.kind !== 'port' || !marker || t.relVelocity === null) return null;
    const control = this.v.parts.find((p) => keyOf(p) === this.v.helm.controlPart);
    const d = v3.scale(marker, t.range);
    const u = control ? quat.rotate(control.localRot, t.relVelocity) : t.relVelocity;
    const axial = v3.dot(d, this.axis);
    return { d, u, axial, lateral: v3.addScaled(d, this.axis, -axial) };
  }

  // ------------------------------------------------------------------------------------- what it does

  private must(r: CommandResult | undefined, what: string): boolean {
    if (r === undefined) {
      this.fail(`the session has no command to ${what}`);
      return false;
    }
    if (!r.ok) {
      this.fail(`could not ${what}: ${r.reason ?? 'refused'}`);
      return false;
    }
    return true;
  }

  /** The translation levers for a wanted velocity against the target: `closing` along the port's axis, the lateral offset flown out no faster than `lateralMax`. */
  private fly(rel: { u: Vec3; lateral: Vec3 }, closing: number, lateralMax: number): void {
    let side = v3.scale(rel.lateral, LATERAL_GAIN);
    const speed = v3.len(side);
    if (speed > lateralMax) side = v3.scale(side, lateralMax / speed);
    const want = v3.addScaled(side, this.axis, closing);
    const lever = (x: number): number => (Math.abs(x) < LEVER_DEADBAND ? 0 : clamp(x / LEVER_FULL, -1, 1));
    this.out.translate = { x: lever(want.x - rel.u.x), y: lever(want.y - rel.u.y), z: lever(want.z - rel.u.z) };
  }

  /** The roll lever: the roll to the nearest allowed step is flown out about the port's axis (a positive roll of the craft about its nose lowers the instrument's roll). */
  private roll(): void {
    const dk = this.rd.docking;
    if (!dk) return;
    const want = clamp(ROLL_GAIN * dk.rollDeg * DEG, -ROLL_RATE_MAX, ROLL_RATE_MAX);
    const error = want - this.v.w.y;
    this.out.roll = Math.abs(dk.rollDeg) < 0.3 && Math.abs(this.v.w.y) < 0.05 * DEG ? 0 : clamp(error / ROLL_LEVER_FULL, -1, 1);
  }

  /** The capture that the last snapshot lost, if any (the event of the own port). */
  private lostCapture(): string | null {
    for (const e of this.s.events) {
      if (e.type === 'captureLost' && e.partId === this.o.ownPort) return e.reason === 'envelope' ? `outside the envelope (${e.limit ?? '?'})` : e.reason;
    }
    return null;
  }

  private count(): void {
    // (By the own port's key: the vessel's id is another before and after a dock.)
    const own = this.o.ownPort;
    for (const e of this.s.events) {
      if (e.type === 'undocked' && (e.partId === own || e.otherPartId === own)) this.report.undocks++;
      else if (e.type === 'dockCapture' && e.partId === own) this.report.captures++;
      else if (e.type === 'docked' && (e.partId === own || e.otherPartId === own)) this.report.docks++;
    }
    if (this.rcsAtStart === null && this.rd.rcsFraction !== null) this.rcsAtStart = this.rd.rcsFraction;
    if (this.rcsAtStart !== null && this.rd.rcsFraction !== null) this.report.propellantUsed = this.rcsAtStart - this.rd.rcsFraction;
  }

  /** Target the peer port on the vessel that has it now. */
  private acquire(): boolean {
    const other = this.peerVessel();
    if (!other || this.peerKey === null) return false;
    if (this.rd.target?.ref.kind === 'port' && this.rd.target.ref.portId === this.peerKey && this.rd.target.ref.vesselId === other.id) return true;
    return this.must(this.cmd.setTarget({ kind: 'port', vesselId: other.id, portId: this.peerKey }), 'target the port');
  }

  // -------------------------------------------------------------------------------------- the phases

  protected start(): void {
    const part = this.ownPart();
    const port = this.portState(part);
    if (!part || !port) {
      this.fail(`the vessel has no docking port "${this.o.ownPort}"`);
      return;
    }
    const node = this.defs.parts[part.def]?.attachNodes.find((n) => n.kind === 'dock');
    if (!node) {
      this.fail(`part "${part.def}" has no dock node`);
      return;
    }
    this.axis = v3.normalize(quat.rotate(part.localRot, { x: node.dir[0], y: node.dir[1], z: node.dir[2] }));
    if (this.axis.y < Math.cos(20 * DEG)) {
      this.fail('this pilot docks with a port on the nose (the port\'s axis within 20 degrees of the craft\'s +Y)');
      return;
    }
    if (!this.must(this.cmd.setControlPoint?.(this.o.ownPort), 'control from the port')) return;
    if (!this.must(this.cmd.setRcsEnabled(true), 'enable the thrusters')) return;
    if (!this.must(this.cmd.setSasEnabled(true), 'enable the SAS')) return;
    if (!this.must(this.cmd.armPort?.(this.o.ownPort, true), 'arm the own port')) return;
    if (port.state === 'hard' && port.peer !== null) {
      // DOCKED: the port it is docked to is a part of this vessel while the two are one. CRAFT SOVEREIGNTY: a pilot arms
      // only her own craft's ports, so the port docked to must have been armed by its owner (the scenario's start); one
      // that is not could never capture her again, and the pilot says so before it lets go.
      this.peerKey = port.peer.partKey;
      const peer = this.portState(this.v.parts.find((p) => keyOf(p) === this.peerKey) ?? null);
      if (!peer?.armed) {
        this.fail(`the port docked to (${this.peerKey}) is not armed by its owner: a pilot arms only her own craft's ports`);
        return;
      }
      if (!this.must(this.cmd.undock?.(this.o.ownPort), 'undock')) return;
      this.go('depart', 180, `undocked from ${this.peerKey}`);
      return;
    }
    const t = this.rd.target;
    if (!t || t.ref.kind !== 'port') {
      this.fail('the craft is not docked and no port is targeted');
      return;
    }
    this.peerKey = t.ref.portId;
    this.go('depart', 180, `to ${this.peerKey}`);
  }

  protected tick(): void {
    this.count();
    switch (this.phase) {
      case 'depart':
      case 'retreat':
        return this.depart();
      case 'align':
        return this.align();
      case 'approach':
        return this.approach();
      case 'capture':
        return this.capture();
      case 'docked':
        return this.docked();
      case 'leave':
        return this.leave();
      default:
        this.fail(`unknown phase "${this.phase}"`);
    }
  }

  /** Back to the stand-off distance in front of the target port, and stop there. */
  private depart(): void {
    if (!this.acquire()) return;
    const rel = this.relative();
    // (The first snapshots after the undock show the target card only once the target is selected.)
    if (!rel) return;
    this.ensureSas('portAlign');
    this.roll();
    const short = this.standoff - rel.axial;
    // Away at up to 0.4 m/s, slowing into the stand-off; never toward the port from here.
    const closing = short > 0.3 ? -clamp(0.15 * short, 0.08, 0.4) : short < -1 ? clamp(0.1 * -short, 0.05, 0.3) : 0;
    this.fly(rel, closing, LATERAL_SPEED_FAR);
    if (Math.abs(short) <= 1 && v3.len(rel.u) < 0.03) this.go('align', 240, `at ${rel.axial.toFixed(1)} m`);
  }

  /** Hold the place; the SAS brings the port's axis round, the roll lever the roll. */
  private align(): void {
    if (!this.acquire()) return;
    const rel = this.relative();
    const dk = this.rd.docking;
    if (!rel || !dk) return;
    this.ensureSas('portAlign');
    this.roll();
    this.fly(rel, 0, LATERAL_SPEED_FAR);
    const aligned = Math.hypot(dk.angleDeg[0], dk.angleDeg[1]) < 1 && Math.abs(dk.rollDeg) < 1.5 && dk.rateDegPerS < 0.2 && v3.len(rel.u) < 0.03 && v3.len(rel.lateral) < 0.5;
    this.steady = aligned ? this.steady + this.dt : 0;
    if (this.steady >= 1) {
      this.steady = 0;
      this.report.approaches++;
      this.go('approach', 300, `approach ${this.report.approaches}: aligned to ${Math.hypot(dk.angleDeg[0], dk.angleDeg[1]).toFixed(2)} deg, roll ${dk.rollDeg.toFixed(2)} deg`);
    }
  }

  private approach(): void {
    const lost = this.lostCapture();
    if (lost !== null) return this.missed(lost);
    const dk = this.rd.docking;
    if (dk?.phase === 'soft') {
      this.cmd.setSasEnabled(false);
      this.go('capture', 120, `soft capture: closing ${this.report.atCapture?.closing.toFixed(3) ?? '?'} m/s, lateral ${this.report.atCapture?.lateral.toFixed(3) ?? '?'} m`);
      return;
    }
    if (!this.acquire()) return;
    const rel = this.relative();
    if (!rel || !dk) return;
    this.ensureSas('portAlign');
    this.roll();
    const offset = v3.len(rel.lateral);
    const near = rel.axial < NEAR;
    // The closing speed by the distance: down to a decimetre a second for the last metres (the middle of a type C
    // port's band of 0.03 to 0.30 m/s, and inside a type H port's 0.01 to 0.15).
    let closing = clamp(0.08 * rel.axial, 0.1, 0.5);
    // Near the port the craft goes on only on the axis and aligned; else it waits where it is until it is.
    const green = dk.within.lateral && dk.within.angle && dk.within.roll && dk.within.rate && dk.within.lateralSpeed;
    if (near && (offset > 0.08 || !green)) closing = rel.axial < 0.6 ? -0.05 : 0;
    this.fly(rel, closing, near ? LATERAL_SPEED_NEAR : LATERAL_SPEED_FAR);
    this.report.atCapture = { axial: dk.axial, lateral: Math.hypot(dk.lateral[0], dk.lateral[1]), angleDeg: Math.hypot(dk.angleDeg[0], dk.angleDeg[1]), rollDeg: dk.rollDeg, closing: dk.closing, lateralSpeed: dk.lateralSpeed, rateDegPerS: dk.rateDegPerS };
  }

  private missed(why: string): void {
    this.report.lost.push(why);
    if (this.report.approaches >= this.attempts) {
      this.fail(`no capture in ${this.attempts} approaches (the last: ${why})`);
      return;
    }
    this.cmd.setSasEnabled(true);
    this.go('retreat', 180, `capture lost (${why}): back to the stand-off`);
  }

  /** The latches have it: hands off until the hard dock. */
  private capture(): void {
    const lost = this.lostCapture();
    if (lost !== null) return this.missed(lost);
    if (this.portState(this.ownPart())?.state === 'hard') {
      this.go('docked', (this.stay ?? 0) + 60, 'hard dock');
      if (this.stay === null) this.done = true;
    }
  }

  private docked(): void {
    if (this.stay === null || this.phaseTime < this.stay) return;
    if (!this.must(this.cmd.undock?.(this.o.ownPort), 'undock')) return;
    this.cmd.setSasEnabled(true);
    this.go('leave', 120, 'undocked again');
  }

  /**
   * Away from the port it has just left, BY THE TARGET CARD: the port it left is a part of another vessel again
   * from the tick of the undock (the vessel it was docked to, under its own id again), which is targeted as it
   * was before the dock. The craft holds its axis on that port and backs out along it until the card's range
   * along the axis is the stand-off, pushing away while it is short of it and braking only a motion TOWARD the
   * port (a light target that the port's spring sent off is not followed): done when it is that far and not
   * closing.
   */
  private leave(): void {
    if (!this.acquire()) return;
    const rel = this.relative();
    // (The first snapshots after the undock show the target card only once the port is selected on its vessel.)
    if (!rel) return;
    this.ensureSas('portAlign');
    const short = this.standoff - rel.axial;
    // The craft's velocity toward the port along its axis, by the card (positive: closing).
    const closing = v3.dot(rel.u, this.axis);
    const want = short > 0.3 ? -clamp(0.15 * short, 0.08, 0.4) : Math.min(closing, 0);
    const error = want - closing;
    this.out.translate = v3.scale(this.axis, Math.abs(error) < LEVER_DEADBAND ? 0 : clamp(error / LEVER_FULL, -1, 1));
    if (short <= 1 && closing <= 0.03) {
      this.out.translate = v3.zero();
      this.note(`clear of the port: ${rel.axial.toFixed(1)} m off it by the target card, ${(-closing).toFixed(2)} m/s away from it`);
      this.done = true;
    }
  }
}

/** A docking pilot for the craft the snapshots are of. `scenario`: the session's (the pilot reads its milestones as every pilot does; a docking flight has none). */
export function createDockingPilot(defs: DefLibrary, scenario: ScenarioDef, options: DockingPilotOptions): DockingPilot {
  return new Pilot(defs, scenario, options);
}
