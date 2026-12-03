/**
 * Request shell-menu-10 (app-integration-1, on the lead's word of 2026-12-03): the menu on a LOCAL universe.
 * On the app the shell's lobby is the page's own universe, whose link is 'local'. Each test here fails on the
 * shell as it stood before the request:
 *  (a) a local universe is reachable: My Ships resumes, renames and abandons (`linkUp` was `state === 'online'`);
 *  (b) the top bar's dot for 'local' is the neutral one, not the red dot of a link that is down;
 *  (c) the flight menu's "If you leave now" on the pad follows the seat's state: a craft that was flown stays on
 *      its pad and is kept in My Ships; one that was never flown goes back to the hangar.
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

  it('a craft that was never flown goes back to the hangar; one that was flown stays on its pad and is kept in My Ships', () => {
    const rules = defs.rules!['local']!;
    const snap = createFakeSession(defs, { scene: 'pad' }).snapshot();
    const never = leaveOutcome(snap, rules, fmt, false, false)!;
    expect(never.lines.join(' ')).toContain('goes back to the hangar');
    expect(never.lines.join(' ')).toContain('nothing is added to My Ships');
    // Not stated: the seat's own state right after a launch.
    expect(leaveOutcome(snap, rules, fmt)!.lines).toEqual(never.lines);
    const flown = leaveOutcome(snap, rules, fmt, false, true)!;
    expect(flown.status).toContain('ON THE PAD');
    expect(flown.lines[0]).toContain('stays on its pad');
    expect(flown.lines.join(' ')).not.toContain('goes back to the hangar');
    // With the rule's own sentence about how long (the local rules keep a ship for good; the default rules state their days).
    expect(flown.lines[flown.lines.length - 1]).toBe(`It is saved in My Ships. ${retentionSentence(rules, fmt)}`);
    const shared = defs.rules!['default']!;
    expect(leaveOutcome(snap, shared, fmt, false, true)!.lines.join(' ')).toContain(formatSpan(shared.expiry.craftRetention, formatNumber));
    expect(flown.tone).toBe('calm');
    // Practice keeps nothing, flown or not.
    expect(leaveOutcome(snap, rules, fmt, true, true)!.lines.join(' ')).toContain('Practice keeps nothing');
  });

  it("on the page's own universe a never-flown craft waits on its pad until the next launch, and the sentence says so", () => {
    const rules = defs.rules!['local']!;
    const snap = createFakeSession(defs, { scene: 'pad' }).snapshot();
    const local = leaveOutcome(snap, rules, fmt, false, false, true)!;
    expect(local.lines).toHaveLength(1);
    expect(local.lines[0]).toContain('waits on its pad until you launch again');
    expect(local.lines[0]).toContain('sends it back to the hangar and frees its pad');
    expect(local.lines[0]).toContain('not kept in My Ships');
    // Nothing of it claims that the pad is free at the leave.
    expect(local.lines[0]).not.toContain('the pad is released');
    expect(local.tone).toBe('calm');
    // A universe that is not this page's (a server frees the pad at the leave) keeps the sentence it had.
    expect(leaveOutcome(snap, rules, fmt, false, false, false)!.lines[0]).toContain('goes back to the hangar and the pad is released');
    // A flown craft is the same sentence on either: it stays and is kept.
    expect(leaveOutcome(snap, rules, fmt, false, true, true)!.lines[0]).toContain('stays on its pad');
  });
});
