/**
 * Request shell-menu-10 (app-integration-1, on the lead's word of 2026-12-03): the menu on a LOCAL universe.
 * On the app the shell's lobby is the page's own universe, whose link is 'local'. Each test here fails on the
 * shell as it stood before the request:
 *  (a) a local universe is reachable: My Ships resumes, renames and abandons (`linkUp` was `state === 'online'`);
 *  (b) the top bar's dot for 'local' is the neutral one, not the red dot of a link that is down;
 *  (c) the flight menu's "If you leave now" on the pad followed the seat's state: a craft that was flown stayed on
 *      its pad and was kept in My Ships; one that was never flown went back to the hangar.
 * (c) IS RESTATED BY REQUEST session-switch-14 (the lead's decision of 2026-12-08: one rule in every universe - a
 * craft that stands on its pad when its pilot leaves it goes back to the hangar and the pad is released, flown or
 * not): on the pad there is one sentence, the one request shell-menu-13 wrote, and "<name> stays on its pad" is gone.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { LinkState, PadState } from '@/core/contracts/net';
import { createFakeSession } from '@/core/fakes/fakeSession';
import { leaveOutcome, seatFlown } from '@/shell/leaveOutcome';
import { LINK_DOT_CLASS, linkReachable, linkTone, linkWords } from '@/shell/link';
import { formatSpan, retentionSentence } from '@/shell/rulesView';
import { formatApsis, formatDuration, formatNumber } from '@/ui/format';
import { loadLibrary } from '../../../tools/sim/realWorld';

const STATES: LinkState['state'][] = ['local', 'offline', 'connecting', 'online', 'reconnecting', 'queued', 'takenOver', 'incompatible', 'maintenance'];
const fmt = { apsis: formatApsis, duration: formatDuration, number: formatNumber };
const link = (state: LinkState['state'], rttMs: number | null = null): Pick<LinkState, 'state' | 'rttMs'> => ({ state, rttMs });

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

describe('a local universe is reachable (a)', () => {
  it("carries the live flow for 'online' and for 'local', and for no other state", () => {
    expect(STATES.filter(linkReachable)).toEqual(['local', 'online']);
  });
});

describe("the top bar for a local universe is a neutral state (b)", () => {
  it("has the neutral dot for 'local' and for Practice; red stays for a link that is down", () => {
    expect(linkTone('local', false)).toBe('neutral');
    expect(LINK_DOT_CLASS[linkTone('local', false)]).toBe('sh-off');
    expect(linkTone('online', true)).toBe('neutral');
    expect(linkTone('online', false)).toBe('up');
    for (const s of ['offline', 'takenOver', 'incompatible', 'maintenance'] as const) expect(LINK_DOT_CLASS[linkTone(s, false)], s).toBe('sh-down');
    for (const s of ['reconnecting', 'connecting', 'queued'] as const) expect(LINK_DOT_CLASS[linkTone(s, false)], s).toBe('sh-stale');
  });

  it('says what the link is: a round trip only while it is known, Offline for a universe on this machine', () => {
    expect(linkWords(link('local'), false, formatNumber)).toBe('Offline');
    expect(linkWords(link('offline'), false, formatNumber)).toBe('Offline');
    expect(linkWords(link('online', 42), false, formatNumber)).toBe('Link 42 ms');
    expect(linkWords(link('online'), false, formatNumber)).toBe('Online');
    expect(linkWords(link('local'), true, formatNumber)).toBe('Practice · offline');
    // Every state has words.
    for (const s of STATES) expect(linkWords(link(s), false, formatNumber).length, s).toBeGreaterThan(0);
  });
});

describe('leaving on the pad says what will happen, by the craft\'s state (c)', () => {
  const pad = (vesselId: string | null, state: PadState['state']): Pick<PadState, 'vesselId' | 'state'> => ({ vesselId, state });

  it('reads the seat from the pads store: reserved = never flown, occupied = flown, no pad = not stated', () => {
    expect(seatFlown([pad('a', 'reserved'), pad('b', 'occupied'), pad(null, 'free')], 'a')).toBe(false);
    expect(seatFlown([pad('a', 'reserved'), pad('b', 'occupied')], 'b')).toBe(true);
    expect(seatFlown([pad('a', 'reserved')], 'c')).toBeNull();
    expect(seatFlown([pad('a', 'reserved')], null)).toBeNull();
  });

  it('a craft on its pad goes back to the hangar, flown or not, and nothing is added to My Ships (request session-switch-14: it said a flown one "stays on its pad" and was kept)', () => {
    const rules = defs.rules!['local']!;
    const snap = createFakeSession(defs, { scene: 'pad' }).snapshot();
    const never = leaveOutcome(snap, rules, fmt, false, false)!;
    expect(never.status).toContain('ON THE PAD');
    expect(never.lines.join(' ')).toContain('goes back to the hangar');
    expect(never.lines.join(' ')).toContain('nothing is added to My Ships');
    // Not stated (the seat's own state right after a launch), and flown: the same lines.
    expect(leaveOutcome(snap, rules, fmt)!.lines).toEqual(never.lines);
    const flown = leaveOutcome(snap, rules, fmt, false, true)!;
    expect(flown).toEqual(never);
    expect(flown.lines.join(' ')).not.toContain('stays on its pad');
    // No retention sentence: nothing of it is kept, on the local rules as on a server's.
    expect(flown.lines.join(' ')).not.toContain(retentionSentence(rules, fmt));
    const shared = defs.rules!['default']!;
    expect(leaveOutcome(snap, shared, fmt, false, true)!.lines.join(' ')).not.toContain(formatSpan(shared.expiry.craftRetention, formatNumber));
    expect(flown.tone).toBe('calm');
    // Practice keeps nothing, flown or not.
    expect(leaveOutcome(snap, rules, fmt, true, true)!.lines.join(' ')).toContain('Practice keeps nothing');
  });

  it("a craft on its pad is rolled back AT THE LEAVE on every universe, the page's own included (requests shell-menu-13 and session-switch-14): one sentence, flown or not, which says the pad is released and nothing of a next launch", () => {
    const snap = createFakeSession(defs, { scene: 'pad' }).snapshot();
    const name = snap.vessels.find((v) => v.id === snap.activeVesselId)!.name;
    // The page's own rules ('local') and a server's ('default'): the link no longer enters the sentence, nor the seat's state.
    for (const rules of [defs.rules!['local']!, defs.rules!['default']!]) {
      for (const flown of [false, true, null]) {
        const said = leaveOutcome(snap, rules, fmt, false, flown)!;
        expect(said.lines, `flown ${flown}`).toEqual([`${name} goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships.`]);
        expect(said.tone).toBe('calm');
        expect(said.lines[0]).not.toContain('until you launch again');
      }
    }
  });

  it('a craft out of its clamps keeps the sentences of where it is (it has left its pad: request session-switch-14)', () => {
    const rules = defs.rules!['local']!;
    const snap = createFakeSession(defs, { scene: 'pad' }).snapshot();
    const name = snap.vessels.find((v) => v.id === snap.activeVesselId)!.name;
    // The same craft, at rest on the ground after its clamps were released (it lifted off and came down again).
    const landed = { ...snap, vessels: snap.vessels.map((v) => (v.id === snap.activeVesselId ? { ...v, situation: 'landed' as const } : v)) };
    const said = leaveOutcome(landed, rules, fmt, false, true)!;
    expect(said.status).toContain('LANDED');
    expect(said.lines[0]).toBe(`${name} stays where it is.`);
    expect(said.lines[said.lines.length - 1]).toBe(`It is saved in My Ships. ${retentionSentence(rules, fmt)}`);
  });
});
