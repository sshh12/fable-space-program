/**
 * THE STAGE NEVER OFFERS WHAT IS NOT THERE (menu-round, item 3; the lead's finding of 2026-12-08 from two pictures:
 * "Choose a craft" on the production page a moment after it opened - the planet from orbit, no craft, and TAKE APART
 * [X], TURN [J], ZOOM [I] and the stages' card offered for a craft that was not drawn; the same screen on the dev
 * server with the Pathfinder on its pad). On a cold page over a real line the turntable's craft, its pad and the
 * ground under it arrive seconds after the screen.
 *
 * THE RULE, read from what the host says it draws (`ShellDeps.heroShown`; the shell never reaches into the
 * renderer):
 * - a hero of the turntable, a site or a pad is DRAWN when the host draws that very craft, site or pad; the planet
 *   and the flight's own view are always drawn; a host that does not say draws every hero the moment it is asked;
 * - while the hero asked is not drawn, THE STAGE SAYS WHAT IS ARRIVING AND HOW FAR (`ArrivalLine`): the name, and
 *   the share of bytes or of pieces when the host knows it - a share that NEVER GOES BACK for the same hero (a total
 *   that grows does not move it back), floored so that it never says 100 % before the hero is drawn - and announces
 *   it once to a screen reader;
 * - the keys and cards of a thing that is not drawn are not offered (screens.ts: the turntable's take apart, turn,
 *   zoom, the stage strip's STAGES card); choosing a craft and going on is never held by the wait.
 */
import type { HeroArrival, HeroShown, HeroSubject } from './types';

/** The hero a screen asks for (screens.ts `Hero`: the fields the rule reads). */
export interface AskedHero {
  subject: HeroSubject;
  vehicleId?: string | null;
  siteId?: string | null;
  padId?: string | null;
}

/** True when the hero asked is what the host draws now (`shown` null: a host that does not say, which draws every hero at once). */
export function heroDrawn(asked: AskedHero | null, shown: HeroShown | null): boolean {
  if (asked === null || shown === null) return true;
  switch (asked.subject) {
    case 'turntable':
      return shown.subject === 'turntable' && shown.vehicleId === (asked.vehicleId ?? null);
    case 'site':
      return shown.subject === 'site' && shown.siteId === (asked.siteId ?? null);
    case 'pad':
      return shown.subject === 'pad' && shown.siteId === (asked.siteId ?? null) && shown.padId === (asked.padId ?? null);
    case 'earth':
    case 'flight':
      return true;
  }
}

/** The share of an arrival, 0 to 1; null when the host cannot say how far (no total, or none to speak of). */
export function arrivalShare(a: HeroArrival | null): number | null {
  if (a === null || a.total === null || !(a.total > 0) || !Number.isFinite(a.done)) return null;
  return Math.min(1, Math.max(0, a.done / a.total));
}

/** One state of the stage's arrival line. */
export interface ArrivalState {
  /** The hero asked, as a key: a new one starts a new line (and a new announcement). */
  key: string;
  /** What is arriving: the craft's, the site's or the pad's name. */
  what: string;
  /** Whole per cent shown, never less than the last shown for the same hero; null while the host cannot say how far. */
  percent: number | null;
  /** The words for a screen reader, the same for the whole of one arrival (announced once). */
  announce: string;
}

const keyOf = (h: AskedHero): string => `${h.subject}|${h.vehicleId ?? ''}|${h.siteId ?? ''}|${h.padId ?? ''}`;

/** The stage's arrival line over the frames: what it says while the hero asked is not drawn, null once it is. */
export class ArrivalLine {
  private key: string | null = null;
  private percent: number | null = null;

  next(asked: AskedHero | null, shown: HeroShown | null, what: string): ArrivalState | null {
    if (asked === null || shown === null || heroDrawn(asked, shown)) {
      this.key = null;
      this.percent = null;
      return null;
    }
    const key = keyOf(asked);
    if (key !== this.key) {
      this.key = key;
      this.percent = null;
    }
    const share = arrivalShare(shown.arriving);
    // Floored, so that it never says 100 % of a hero that is not drawn; never less than it said before.
    if (share !== null) this.percent = Math.max(this.percent ?? 0, Math.min(99, Math.floor(share * 100)));
    return { key, what, percent: this.percent, announce: `${what} is on its way.` };
  }
}
