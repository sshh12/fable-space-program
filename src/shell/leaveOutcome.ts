/**
 * The flight menu's "If you leave now" (ARCHITECTURE 23, U16; frontend-ux 5.16), computed from the snapshot and
 * the rules in force. What U16 does on an explicit leave: the throttle is closed at the leave tick; then a
 * quiescent vessel becomes passive at its head, and any other is flown to rest by an unattended run with no
 * invented input (no stage fired, no chute opened); a private clock holds. The lines say which of these
 * applies to the craft as it is now, and for how long the ship is kept (`expiry.craftRetention`).
 *
 * Also the page's leave-guard rule (`shouldGuardUnload`): only a flight under way arms the browser's "leave
 * this page?" question; a session without an active vessel (the menu, a lobby) never does.
 */
import type { PadState, UniverseRules } from '@/core/contracts/net';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import type { NumberFormat } from './format';
import { formatSpan, retentionSentence } from './rulesView';

export interface LeaveOutcome {
  /** The craft's state in one line ("ENGINES FIRING 64 % · SAS PROGRADE"), for the menu's header. */
  status: string;
  /** What happens if the player leaves now, one sentence per effect, most important first. */
  lines: string[];
  /** 'calm' when nothing is lost by leaving now; 'caution' when the craft is under power, in an atmosphere or on an impact course. */
  tone: 'calm' | 'caution';
}

const activeOf = (s: SimSnapshot): VesselSnapshot | null => (s.activeVesselId === null ? null : (s.vessels.find((v) => v.id === s.activeVesselId) ?? null));

/** The page's leave guard: true only while a flight is under way (an active vessel that has left the pad or started elsewhere, and is not lost). */
export function shouldGuardUnload(s: SimSnapshot): boolean {
  if (s.activeVesselId === null || s.mission.failed) return false;
  if (s.staging.nextStage > 0) return true;
  // A session started from a scenario that does not begin on a pad is a flight from its first frame; a session
  // without a scenario (a lobby) has a flight under way once its vessel has fired a stage (above).
  return s.scenario !== null && s.scenario.startKind !== 'pad';
}

/**
 * Whether the session HAS FLOWN TO the craft it sits in, as the pads store states it (`PadState.state` of the
 * pad the craft stands on: 'reserved' = a seat nobody has flown to yet, the hold "through briefing and transit";
 * 'occupied' = the craft was flown: a live input since its seat). Null when the craft stands on no pad of the
 * stores (it has left its pad, or the session watches no pad of its site).
 */
export function seatFlown(pads: readonly Pick<PadState, 'vesselId' | 'state'>[], vesselId: string | null): boolean | null {
  if (vesselId === null) return null;
  const pad = pads.find((p) => p.vesselId === vesselId);
  return !pad ? null : pad.state === 'occupied' ? true : pad.state === 'reserved' ? false : null;
}

/**
 * `practice`: a LocalSession (offline): nothing of it is kept, and the lines say so instead of the retention rule.
 *
 * ON THE PAD - THE CRAFT IN ITS CLAMPS, `situation` 'prelaunch' - THERE IS ONE SENTENCE, FLOWN OR NOT, ON EVERY
 * UNIVERSE (request session-switch-14, the lead's decision of 2026-12-08: "one rule in every universe - a craft that
 * stands on its pad when its pilot leaves it goes back to the hangar"): "<name> goes back to the hangar and the pad is
 * released. Nothing is lost, and nothing is added to My Ships." The page's own universe (a `LocalSession`: its
 * `detach`, `attach` and `cycleActiveVessel` roll such a craft back and free its pad in the command's turn) and a
 * server's (the directory gives the pad up at the leave: src/universe/sessions.ts `leaveSeat` -> pads.ts
 * `padGivenUp`) do it alike. "Flown" matters once the craft has LEFT its pad - the clamps' release, the line of
 * src/session/local.ts `onPad` - and a craft out of its clamps keeps the sentences of where it is (on the ground:
 * "stays where it is").
 * HISTORY: from 2026-12-03 (request shell-menu-10) a craft that WAS flown "stays on its pad" and was kept in My
 * Ships, and until 2026-12-08 (requests session-switch-12, shell-menu-13) a never-flown one waited on its pad on the
 * page's own universe; both sentences are gone with those behaviours.
 * `_flown` (`seatFlown`: the pads store's 'occupied' or 'reserved') NO LONGER CHANGES ANY LINE and is not read; the
 * flight menu (src/shell/screens.ts, not this round's path) still passes it, and the parameter goes when it stops
 * (request shell-menu-15). FOR app-integration-2: where a server holds the pad for the reservation's seconds after a
 * leave, the sentence follows `PadState.state` and those seconds.
 */
export function leaveOutcome(s: SimSnapshot, rules: UniverseRules, fmt: Pick<NumberFormat, 'apsis' | 'duration' | 'number'>, practice = false, _flown: boolean | null = null): LeaveOutcome | null {
  const formatApsis = fmt.apsis;
  const formatDuration = fmt.duration;
  const v = activeOf(s);
  if (!v) return null;
  const r = s.readouts;
  const name = v.name;
  const powered = r.throttle > 0 && r.thrust > 0;
  const lines: string[] = [];
  let caution = false;
  const statusParts: string[] = [];
  if (powered) statusParts.push(`ENGINES FIRING ${Math.round(r.throttle * 100)} %`);
  if (r.sasEnabled) statusParts.push(`SAS ${r.sasMode.replace(/([A-Z])/g, ' $1').toUpperCase()}`);

  if (powered) {
    caution = true;
    lines.push(`The throttle closes the moment you leave (it is at ${Math.round(r.throttle * 100)} %).`);
  }
  const impact = s.patches.current.find((p) => p.endReason === 'impact');
  switch (v.situation) {
    case 'prelaunch':
      statusParts.unshift('ON THE PAD');
      // Rolled back at the leave, flown or not, not kept: a craft that has not left its pad is no ship of the account (ARCHITECTURE 9.4, 15.5).
      lines.push(practice ? `${name} is taken off the pad. Practice keeps nothing.` : `${name} goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships.`);
      return { status: statusParts.join(' · '), lines, tone: 'calm' };
    case 'landed':
    case 'splashed':
      statusParts.unshift(v.situation === 'landed' ? 'LANDED' : 'SPLASHED DOWN');
      lines.push(`${name} stays where it is.`);
      break;
    case 'orbiting':
      // Above the body's true (flattened) surface, as the HUD's orbit block states them (src/ui/model.ts `shownApsides`; request presentation-sweep-12).
      statusParts.unshift(`ORBITING · ${formatApsis(r.apoapsisAltitudeAsl)} × ${formatApsis(r.periapsisAltitudeAsl)}`);
      lines.push(`${name} stays in its orbit (periapsis ${formatApsis(r.periapsisAltitudeAsl)}).`);
      break;
    case 'escaping':
      statusParts.unshift('ESCAPING');
      lines.push(`${name} coasts on along its escape path.`);
      break;
    case 'flying':
    case 'suborbital': {
      caution = true;
      statusParts.unshift(v.situation === 'flying' ? 'IN THE ATMOSPHERE' : 'SUBORBITAL');
      if (impact) lines.push(`${name} is on a course to the ground and reaches it in ${formatDuration(impact.tEnd - s.ut)}: nobody fires a stage or opens a parachute for you.`);
      else lines.push(`${name} flies on unattended until it comes to rest: nobody fires a stage or opens a parachute for you.`);
      break;
    }
  }
  if (v.crafts.length > 1) {
    lines.push(`The assembly stays docked; the helm passes as the docking rules say (after ${formatSpan(rules.docking.helmRequestTimeout)} without input).`);
  }
  if (s.time.clockKind === 'private' && s.time.relation !== 'live') lines.push('Its private clock holds where it is; nothing runs on while you are away.');
  // What renews what (ARCHITECTURE 15.5): the owner's last SESSION, and any session renews every craft.
  lines.push(practice ? 'This is Practice: nothing is kept when you leave.' : `It is saved in My Ships. ${retentionSentence(rules, fmt)}`);
  return { status: statusParts.join(' · '), lines, tone: caution ? 'caution' : 'calm' };
}
