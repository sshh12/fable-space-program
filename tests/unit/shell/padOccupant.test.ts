/**
 * A PAD IS OCCUPIED BY WHAT RESTS ON IT (the lead's ruling of 2026-12-08 on request session-switch-14): on the page's
 * own universe a pad that reads 'occupied' holds a craft of the player's - the one she sits in short of its clearance,
 * or one of hers at rest inside its keep-out - and a launch to it sends that craft to the hangar first. The pad board
 * names the craft ("<name> is on it") and the briefing says what the launch will do to it (src/shell/screens.ts
 * `padStateWords`, `briefingScreen`, through `ownCraftOnPad` and `launchOverOwnCraft` of src/shell/pads.ts).
 */
import { describe, expect, it } from 'vitest';
import type { PadState } from '@/core/contracts/net';
import { launchOverOwnCraft, ownCraftOnPad } from '@/shell/pads';

const pad = (state: PadState['state'], vesselId: string | null): Pick<PadState, 'state' | 'vesselId'> => ({ state, vesselId });
const ships = [
  { vesselId: 'v-hopper', name: 'Hopper' },
  { vesselId: 'v-other', name: 'Other' },
];

describe('the craft of hers on a pad of the page\'s own universe', () => {
  it("names the craft on an occupied pad from My Ships, and 'Your craft' when the list does not name it", () => {
    expect(ownCraftOnPad(pad('occupied', 'v-hopper'), true, ships)).toBe('Hopper');
    expect(ownCraftOnPad(pad('occupied', 'v-unlisted'), true, ships)).toBe('Your craft');
  });

  it('names nothing on a pad free, reserved (her seat, never flown: it goes back at any launch), unstated or without a craft', () => {
    expect(ownCraftOnPad(pad('free', null), true, ships)).toBeNull();
    expect(ownCraftOnPad(pad('reserved', 'v-hopper'), true, ships)).toBeNull();
    expect(ownCraftOnPad(pad('occupied', null), true, ships)).toBeNull();
    expect(ownCraftOnPad(null, true, ships)).toBeNull();
  });

  it("names nothing on a shared universe: there 'occupied' is a pilot's craft whose stay runs, and no launch moves it", () => {
    expect(ownCraftOnPad(pad('occupied', 'v-hopper'), false, ships)).toBeNull();
  });

  it('the briefing says what the launch will do to it', () => {
    expect(launchOverOwnCraft('Hopper')).toBe('Hopper is on this pad. Launching here sends it back to the hangar first, and it leaves My Ships.');
  });
});
