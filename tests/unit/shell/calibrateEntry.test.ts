/**
 * The host's entry to the calibration (`Shell.calibrate()`, the first Play's; src/shell/machine.ts
 * `canCalibrateNow`): where the shell can show the plate when the HOST asks for a run, and where it answers false
 * and does nothing. The shell's own part of a run (the plate, the keys held, the result's card) is one path with
 * Settings' "Run it" and needs a page: tests/browser/app/calibration.spec.ts flies it on the game (the side state
 * entered, keys pressed during the run reaching nothing, false on a second call).
 */
import { describe, expect, it } from 'vitest';
import { canCalibrateNow, createShellMachine, type ShellEvent, type ShellState } from '@/shell/machine';

const at = (events: ShellEvent[]): ShellState => {
  const m = createShellMachine();
  for (const e of events) expect(m.send(e), JSON.stringify(e)).toBe(true);
  return m.state();
};
const TO_HUB: ShellEvent[] = [{ type: 'booted' }, { type: 'gatePassed' }, { type: 'begin' }];
const free = { running: false, runnable: true, card: false };

describe('the host asks for the calibration', () => {
  it('is taken in the hub, on any tab, with nothing over it', () => {
    expect(canCalibrateNow(at(TO_HUB), free)).toBe(true);
    expect(canCalibrateNow(at([...TO_HUB, { type: 'tab', tab: 'settings' }]), free)).toBe(true);
    expect(canCalibrateNow(at([...TO_HUB, { type: 'side', side: 'practice', on: true }]), free)).toBe(true);
  });

  it('is refused while a run is in flight: a second call changes nothing', () => {
    const m = createShellMachine();
    for (const e of TO_HUB) m.send(e);
    expect(canCalibrateNow(m.state(), free)).toBe(true);
    // What the shell does when it takes the call: the side state is entered and the run is in flight.
    expect(m.send({ type: 'side', side: 'calibrate', on: true })).toBe(true);
    expect(m.state().side).toContain('calibrate');
    expect(canCalibrateNow(m.state(), { ...free, running: true })).toBe(false);
    // The side state alone refuses it too (a run the shell itself began from Settings).
    expect(canCalibrateNow(m.state(), free)).toBe(false);
    // When the run is over the entry is open again.
    expect(m.send({ type: 'side', side: 'calibrate', on: false })).toBe(true);
    expect(canCalibrateNow(m.state(), free)).toBe(true);
  });

  it('is refused on a page that has no run to fly, and under an open card', () => {
    expect(canCalibrateNow(at(TO_HUB), { ...free, runnable: false })).toBe(false);
    expect(canCalibrateNow(at(TO_HUB), { ...free, card: true })).toBe(false);
  });

  it('is refused wherever the plate would take the place of something else', () => {
    // Before the title's key: the title; over the hub: an overlay; a locked menu; a blocked universe.
    expect(canCalibrateNow(at([{ type: 'booted' }, { type: 'gatePassed' }]), free)).toBe(false);
    expect(canCalibrateNow(at([...TO_HUB, { type: 'overlay', overlay: 'controls' }]), free)).toBe(false);
    expect(canCalibrateNow(at([...TO_HUB, { type: 'lock', name: 'card' }]), free)).toBe(false);
    expect(canCalibrateNow(at([...TO_HUB, { type: 'side', side: 'blocked', on: true }]), free)).toBe(false);
    // The deploy flow, the transit, the flight and its menu, the way back.
    const deploy = at([...TO_HUB, { type: 'launch' }]);
    expect(deploy.main).toBe('deploy');
    expect(canCalibrateNow(deploy, free)).toBe(false);
    for (const main of ['transit', 'flight', 'flightMenu', 'leaving'] as const) expect(canCalibrateNow({ ...at(TO_HUB), main }, free), main).toBe(false);
  });
});
