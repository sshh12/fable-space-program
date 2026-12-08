/**
 * THE STAGE NEVER OFFERS WHAT IS NOT THERE (menu-round, item 3; src/shell/heroArrival.ts): the rule that decides
 * whether the hero a screen asked for is drawn, and the stage's arrival line while it is not - the share never goes
 * back for the same hero, never says 100 % of a hero that is not drawn, and the words for a screen reader are one
 * sentence for the whole of an arrival (announced once).
 */
import { describe, expect, it } from 'vitest';
import { arrivalShare, ArrivalLine, heroDrawn, type AskedHero } from '@/shell/heroArrival';
import type { HeroArrival, HeroShown } from '@/shell/types';

const shown = (s: Partial<HeroShown> & Pick<HeroShown, 'subject'>): HeroShown => ({ vehicleId: null, siteId: null, padId: null, arriving: null, ...s });
const pieces = (done: number, total: number | null): HeroArrival => ({ unit: 'pieces', done, total });
const TURNTABLE: AskedHero = { subject: 'turntable', vehicleId: 'azimuth-pathfinder' };

describe('the hero asked is drawn', () => {
  it('when the host does not say (no `heroShown`), and always for the planet and the flight', () => {
    expect(heroDrawn(TURNTABLE, null)).toBe(true);
    expect(heroDrawn(null, shown({ subject: 'earth' }))).toBe(true);
    expect(heroDrawn({ subject: 'earth' }, shown({ subject: 'turntable' }))).toBe(true);
    expect(heroDrawn({ subject: 'flight' }, shown({ subject: 'earth' }))).toBe(true);
  });

  it('the turntable: only when THAT craft stands on it (the planet instead, an empty pad, or another craft are not it)', () => {
    expect(heroDrawn(TURNTABLE, shown({ subject: 'turntable', vehicleId: 'azimuth-pathfinder' }))).toBe(true);
    expect(heroDrawn(TURNTABLE, shown({ subject: 'earth' }))).toBe(false);
    expect(heroDrawn(TURNTABLE, shown({ subject: 'turntable', vehicleId: null }))).toBe(false);
    expect(heroDrawn(TURNTABLE, shown({ subject: 'turntable', vehicleId: 'meridian-lunar' }))).toBe(false);
  });

  it('a site, and a pad of a site: only that site, and that pad of it', () => {
    const site: AskedHero = { subject: 'site', siteId: 'ka-lae' };
    expect(heroDrawn(site, shown({ subject: 'site', siteId: 'ka-lae' }))).toBe(true);
    expect(heroDrawn(site, shown({ subject: 'site', siteId: 'madrakah' }))).toBe(false);
    expect(heroDrawn(site, shown({ subject: 'earth' }))).toBe(false);
    const pad: AskedHero = { subject: 'pad', siteId: 'ka-lae', padId: 'lc-1' };
    expect(heroDrawn(pad, shown({ subject: 'pad', siteId: 'ka-lae', padId: 'lc-1' }))).toBe(true);
    expect(heroDrawn(pad, shown({ subject: 'pad', siteId: 'ka-lae', padId: 'lc-2' }))).toBe(false);
    expect(heroDrawn(pad, shown({ subject: 'site', siteId: 'ka-lae' }))).toBe(false);
  });
});

describe('how far an arrival has come', () => {
  it('is a share of the total the host knows, held to 0..1; none without a total', () => {
    expect(arrivalShare(null)).toBeNull();
    expect(arrivalShare(pieces(3, null))).toBeNull();
    expect(arrivalShare(pieces(0, 0))).toBeNull();
    expect(arrivalShare({ unit: 'bytes', done: 512, total: 2048 })).toBe(0.25);
    expect(arrivalShare(pieces(12, 10))).toBe(1);
    expect(arrivalShare(pieces(-1, 10))).toBe(0);
  });
});

describe("the stage's arrival line", () => {
  it('says the name and the share while the craft is not drawn; the share never goes back, never says 100 %, and is gone once the craft is drawn', () => {
    const line = new ArrivalLine();
    const name = 'Azimuth 1 / Pathfinder';
    const a = line.next(TURNTABLE, shown({ subject: 'turntable', arriving: pieces(3, 10) }), name)!;
    expect(a).toEqual({ key: 'turntable|azimuth-pathfinder||', what: name, percent: 30, announce: `${name} is on its way.` });
    // The host's total grew (another piece was found): the share it gives falls, the line does not.
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', arriving: pieces(3, 14) }), name)!.percent).toBe(30);
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', arriving: pieces(9, 14) }), name)!.percent).toBe(64);
    // Everything is in and the craft is not drawn yet: 99, never 100.
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', arriving: pieces(14, 14) }), name)!.percent).toBe(99);
    // The host cannot say how far for a moment: the line keeps what it said.
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', arriving: null }), name)!.percent).toBe(99);
    // The craft is drawn: no line.
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', vehicleId: 'azimuth-pathfinder' }), name)).toBeNull();
  });

  it('says only what is arriving while the host cannot say how far; the words for a screen reader stay one sentence the whole arrival', () => {
    const line = new ArrivalLine();
    const first = line.next(TURNTABLE, shown({ subject: 'earth' }), 'Azimuth 1 / Pathfinder')!;
    expect(first.percent).toBeNull();
    const later = line.next(TURNTABLE, shown({ subject: 'turntable', arriving: { unit: 'bytes', done: 1, total: 4 } }), 'Azimuth 1 / Pathfinder')!;
    expect([later.key, later.announce]).toEqual([first.key, first.announce]);
  });

  it('starts again for another hero (another craft chosen while the first was arriving), and for none of a host that does not say', () => {
    const line = new ArrivalLine();
    expect(line.next(TURNTABLE, shown({ subject: 'turntable', arriving: pieces(8, 10) }), 'A')!.percent).toBe(80);
    const other = line.next({ subject: 'turntable', vehicleId: 'meridian-lunar' }, shown({ subject: 'turntable', vehicleId: 'azimuth-pathfinder', arriving: pieces(1, 10) }), 'B')!;
    expect([other.key, other.percent, other.announce]).toEqual(['turntable|meridian-lunar||', 10, 'B is on its way.']);
    expect(line.next(TURNTABLE, null, 'A')).toBeNull();
  });
});
