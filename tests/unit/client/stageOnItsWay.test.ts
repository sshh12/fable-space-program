/**
 * A STRUCTURAL COMMAND ON ITS WAY IS NOT GIVEN AGAIN (builder 22; the lead's first item of the round: THE ENTRY AT
 * rtt300-stalls ended "splashdown: the active vessel is gone" on each stream from fca6bf4b on).
 *
 * WHAT HAPPENED (out/scratch/netcode-client/b22/probes/i1gone, i1chute; logs b22/logs/probe-i1*-5f13c42f.log): her capsule was
 * gone ON THE SERVER TOO. Its main chute opened at ..505323 at 7.35 km and 130 m/s, outside its envelope, and failed at once
 * (`chuteFailed`); the drogues had been cut with the mains' stage at ..505263; the capsule hit the ground at ..513922
 * (`touchdown`, `partDestroyed`, `explosion`, `crewLost`, `vesselRemoved`): her replica was told by the `destroy` of that tick.
 * THE FIRST WRONG TICK IS ..505263: THE MAINS' STAGE NOBODY MEANT. Under a stall her stage for the drogues could not be shown
 * before the server (`mayPredict`: the margin the stall took away), so for a round trip and more the stage panel still offered
 * the drogues' stage - and the scripted pilot, reading it, pressed again at every control tick: fifteen stage commands in
 * 0.6 s, stamped ..505181 to ..505253. The server fired the drogues at the first; the next thirteen fell in the stage's lockout
 * of 0.5 s; the fifteenth, applied late at ..505263, was past it and fired THE MAINS at 7.4 km. (acf72049 completed the flight
 * because its stall fell elsewhere: the fault was there all along.) A player who presses stage and sees nothing happen presses
 * again just the same.
 *
 * THE LINE: a stage, an abort or the legs pressed while the same command is on its way and not shown is answered as that one and
 * not sent (`NetStats.structuralFolded`); and the picture says the stage stack is locked out while a stage is on its way (the
 * snapshot's `staging.lockout`, and the helm craft's), as a stage that fired says so for its own lockout.
 *
 * THE SCENE: the capsule of qa-entry at the state of qa-drogues (7 km over the recovery zone) with its drogues still to fire
 * (`stagesAlreadyFired` 8), on a link of 300 ms, her levers given at every control tick. The margin is taken away (the up link
 * stalled 0.7 s: her levers reach the server after their stamps, and the server says so), then the pilot asks for the drogues
 * by the mission pilot's own rule (the stage stack offers stage 8 and is not locked out) and the down link stalls 0.7 s with
 * the first press: the server's answer and its frames come a second and more after it. RED BEFORE (the case laid over 5f13c42f,
 * the parent of the cure, each stream; out/scratch/netcode-client/b22/logs/ov-i1red-*.log): the margin -591.7 ms at the press,
 * 26 presses for the drogues while the first was on its way, 51 frames with the stage stack open, and the server fired TWO
 * stages - the drogues (deployed at ..506781) and the mains' stage nobody meant: the mains deployed at ..506853 AND FAILED, as
 * in the flight. With the cure: one press, 51 frames locked out, one stage fired; the hammering player's 25 more folded.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ControlInputs } from '@/core/contracts/controls';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { SimEvent } from '@/core/contracts/sim';
import { library, profileOf, World } from '../../net/client/harness/world';

const SCENE = 'stage-on-its-way';
const NEUTRAL: ControlInputs = { pitch: 0, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 0 }, throttle: 0 };
let defs: DefLibrary;

beforeAll(async () => {
  const base = await library();
  const entry = base.scenarios['qa-entry']!;
  const drogues = base.scenarios['qa-drogues']!;
  const scene: ScenarioDef = { ...entry, id: SCENE, milestones: [], startUt: drogues.startUt, start: drogues.start, stagesAlreadyFired: 8 };
  defs = { ...base, scenarios: { ...base.scenarios, [SCENE]: scene } };
}, 120_000);

interface Flown {
  /** Stage presses the pilot made, and frames in which a stage of hers was on its way with the picture's stage stack locked out / not locked out. */
  presses: number;
  lockedOnItsWay: number;
  openOnItsWay: number;
  /** The server's events of her craft: stages fired, chutes deployed by kind, chutes failed. */
  fired: number;
  deployed: string[];
  failed: number;
  folded: number;
  shownAtOnce: boolean;
  line: string;
}

/** `rule`: 'pilot' presses while the stack offers stage 8 and is not locked out (the mission pilot's rule); 'hammer' while it offers stage 8 at all (a player who presses again whatever the panel says). */
async function fly(rule: 'pilot' | 'hammer'): Promise<Flown> {
  const world = await World.create({ scenario: SCENE, defs });
  const events: { tick: number; event: SimEvent }[] = [];
  let ownId = '';
  world.server.host.taps.push({
    events: (source, list) => {
      for (const e of list) if ('vesselId' in e && e.vesselId === ownId) events.push({ tick: source.tick, event: e });
    },
  });
  const craft = await world.server.addScenarioCraft(SCENE, 'ann', { seated: false });
  ownId = craft.vesselId;
  const bot = world.addBot('ann', profileOf('rtt300', 3));
  await world.seat(bot, craft.vesselId);
  // (Her levers move at every control tick, as a pilot's do: each is a sample sent, whose margin the server measures and says.)
  let k = 0;
  const levers = (): ControlInputs => ({ ...NEUTRAL, pitch: k++ % 2 === 0 ? 0.02 : -0.02 });
  bot.pilot = levers;
  const marginNow = (): number | null => bot.session.netStats().inputMarginMs;
  // (Until the session's lead has found the link: her levers reach the server ahead of their stamps.)
  await world.run(8, () => (marginNow() ?? -1) > 0);
  const before = marginNow();
  // THE MARGIN TAKEN AWAY: her levers of 0.7 s reach the server after their stamps.
  bot.socket.stall('up', 700);
  await world.run(2, () => (marginNow() ?? 0) < 0);
  const margin = marginNow();
  expect(before, 'the margin before the stall').not.toBeNull();
  expect(before!, 'the margin before the stall').toBeGreaterThan(0);
  expect(margin, 'the margin after the stall').not.toBeNull();
  expect(margin!, 'the margin after the stall').toBeLessThan(0);
  let presses = 0;
  let shownAtOnce = false;
  let lockedOnItsWay = 0;
  let openOnItsWay = 0;
  bot.pilot = (s, commands, session) => {
    const offered = s.staging.nextStage === 8;
    if (offered && (rule === 'hammer' || !s.staging.lockout)) {
      const r = commands.stage();
      presses++;
      // (With the first press the answer and the frames are held a second: the window in which a press was given again.)
      if (presses === 1) {
        bot.socket.stall('down', 700);
        shownAtOnce = session.peek().staging.nextStage !== 8;
        expect(r.ok).toBe(true);
      }
    }
    return levers();
  };
  bot.onFrame = (snap) => {
    // (A stage of hers on its way: pressed, not shown.)
    if (presses === 0 || snap.staging.nextStage !== 8) return;
    if (snap.staging.lockout) lockedOnItsWay++;
    else openOnItsWay++;
  };
  await world.run(4);
  world.finish();
  const fired = events.filter((x) => x.event.type === 'stageFired').length;
  const deployed = events.filter((x) => x.event.type === 'chuteDeployed').map((x) => `${(x.event as Extract<SimEvent, { type: 'chuteDeployed' }>).mode}@${x.tick}`);
  const failed = events.filter((x) => x.event.type === 'chuteFailed').length;
  const folded = bot.stats.structuralFolded;
  const line = `${rule}: margin ${margin} ms at the press; ${presses} stage press(es) (shown at once: ${shownAtOnce}), ${folded} folded; frames with a stage on its way: ${lockedOnItsWay} locked out, ${openOnItsWay} open; THE SERVER: ${fired} stage(s) fired, chutes deployed [${deployed.join(', ')}], ${failed} failed; reversals ${bot.stats.reversals}, resyncs ${bot.stats.resyncsAsked}`;
  console.log(line);
  bot.session.dispose();
  return { presses, lockedOnItsWay, openOnItsWay, fired, deployed, failed, folded, shownAtOnce, line };
}

describe('a structural command on its way is not given again (the entry at rtt300-stalls)', () => {
  it('THE MISSION PILOT\'s RULE: the stage stack reads locked out while her stage is on its way - she presses once, the server fires the drogues and nothing else', async () => {
    const f = await fly('pilot');
    // (The scene holds what found it: the stage could not be shown before the server.)
    expect(f.shownAtOnce, f.line).toBe(false);
    expect(f.presses, f.line).toBe(1);
    expect(f.openOnItsWay, f.line).toBe(0);
    expect(f.lockedOnItsWay, f.line).toBeGreaterThan(10);
    expect(f.fired, f.line).toBe(1);
    expect(f.deployed, f.line).toEqual([expect.stringMatching(/^drogue@/)]);
    expect(f.failed, f.line).toBe(0);
  }, 120_000);

  it('A PLAYER WHO PRESSES AGAIN WHATEVER THE PANEL SAYS: every press while her stage is on its way is answered as that one and not sent - the server fires one stage', async () => {
    const f = await fly('hammer');
    expect(f.shownAtOnce, f.line).toBe(false);
    expect(f.presses, f.line).toBeGreaterThan(5);
    expect(f.folded, f.line).toBe(f.presses - 1);
    expect(f.fired, f.line).toBe(1);
    expect(f.deployed, f.line).toEqual([expect.stringMatching(/^drogue@/)]);
    expect(f.failed, f.line).toBe(0);
  }, 120_000);
});
