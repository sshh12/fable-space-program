/**
 * A DRAIN AND A RESTART IN THE ASCENT, AND WHAT THE FLIGHT DOES AFTER IT (the unit rig; opt-in: it plays the kept
 * ascent script of the stack suites, `SP_SCRIPT=out/scratch/server-persistence/script-cache.json`, which is not
 * tracked). WHY: the stack's slice (a drain at T+45 s, a restart, thirty more seconds of flight) went red at HEAD
 * on 2026-12-03 13:28Z with three parts destroyed by COLLISION twelve seconds after the restart, where five
 * pilots flying the same script without a restart reach T+95 s whole. Since contact between vessels is real, a
 * stack that breaks apart is seen. This case separates the restore from the replay:
 *
 *   - no restart: the script to T+80 s (the control: nothing breaks);
 *   - a restart with NO outage and NO late lever (the rig drains at a tick, restores, resumes at once and goes on
 *     feeding the script on time): what the RESTORE does to the flight;
 *   - a restart with the client away for two seconds, which then sends what was due meanwhile at once (what the
 *     stack's wire-level client does: it has no replica and cannot steer): what the REPLAY does to it.
 *
 * The flat stand-in is the ground (the flight is in the air after the first second).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ClockState, ServerMessage, WireCommand } from '@/core/contracts/net';
import { TICKS_PER_SECOND } from '@/core/contracts/net';
import { clockTickAt } from '@/net';
import { makeRig, type Rig } from './rig';

const SCRIPT = process.env.SP_SCRIPT;
const LEAD = 18;

interface Entry {
  offset: number;
  input: { kind: 'controls'; controls: { throttle: number; pitch: number; yaw: number; roll: number; translate: { x: number; y: number; z: number } }; sasHold: { x: number; y: number; z: number } | null } | { kind: 'reference'; reference: 'surface' | 'orbit' } | { kind: 'command'; command: WireCommand };
}
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** How long the stack's slice leaves the levers alone once the restored island steps again, s (run of 2026-12-03 16:23Z: it looked 0.458 s after the island had moved). */
const LEVER_GAP_S = 0.46;

async function fly(script: Entry[], variant: 'none' | 'restart' | 'restartAway' | 'restartLate' | 'gap'): Promise<{ firstBreakS: number | null; destroyed: number; broken: number; late: number; causes: string[] }> {
  let rig: Rig = await makeRig(null, { rules: 'default' });
  let session = 1;
  rig.tell({ t: 'open', session, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
  rig.client(session, { type: 'spawn', reqId: 1, request: { vehicleId: 'azimuth-pathfinder', site: 'ka-lae', pad: 'lc-4', slot: { kind: 'live' }, name: 'Slice' } });
  await rig.run(0.5);
  expect(rig.last('seat')!.result).toMatchObject({ ok: true });
  const heard = (): ServerMessage[] => rig.messages.get(session) ?? [];
  const clock = (): ClockState => {
    const list = heard().filter((m): m is Extract<ServerMessage, { type: 'clock' }> => m.type === 'clock');
    const own = list.filter((m) => m.role === 'own').at(-1);
    return (own ?? list.filter((m) => m.role === 'live').at(-1))!.clock;
  };
  const tickNow = (): number => clockTickAt(clock(), rig.core.time.upMs());
  const start = Math.ceil((tickNow() + 2 * TICKS_PER_SECOND) / 4) * 4;
  let next = 0;
  let seq = 0;
  let cmd = 100;
  const events: { atS: number; type: string; cause: string }[] = [];
  let seen = 0;
  const feed = (): void => {
    const now = tickNow();
    while (next < script.length && start + script[next]!.offset <= now + LEAD) {
      const e = script[next++]!;
      const tick = start + e.offset;
      if (e.input.kind === 'controls') {
        const c = e.input.controls;
        rig.client(session, { type: 'input', samples: [{ seq: ++seq, applyTick: tick, sasHold: e.input.sasHold, throttle: clamp(Math.round(c.throttle * 255), 0, 255), pitch: clamp(Math.round(c.pitch * 127), -127, 127), yaw: clamp(Math.round(c.yaw * 127), -127, 127), roll: clamp(Math.round(c.roll * 127), -127, 127), tx: clamp(Math.round(c.translate.x * 127), -127, 127), ty: clamp(Math.round(c.translate.y * 127), -127, 127), tz: clamp(Math.round(c.translate.z * 127), -127, 127) }] });
      } else if (e.input.kind === 'reference') rig.client(session, { type: 'command', cmdId: ++cmd, tick, command: { kind: 'velocityReference', reference: e.input.reference } });
      else rig.client(session, { type: 'command', cmdId: ++cmd, tick, command: e.input.command });
    }
  };
  const collect = (): void => {
    const list = heard();
    for (; seen < list.length; seen++) {
      const m = list[seen]!;
      if (m.type !== 'event') continue;
      if (m.event.type === 'partDestroyed' || m.event.type === 'jointBroken') events.push({ atS: (m.tick - start) / TICKS_PER_SECOND, type: m.event.type, cause: 'cause' in m.event ? String(m.event.cause) : '' });
    }
  };
  const flyTo = async (seconds: number, feeding = true): Promise<void> => {
    while (tickNow() < start + seconds * TICKS_PER_SECOND) {
      if (feeding) feed();
      await rig.run(1 / 30);
      collect();
    }
  };
  await flyTo(45);
  if (variant !== 'none') {
    rig.tell({ t: 'freeze', reason: 'drain' });
    await rig.run(0.2);
    expect(rig.last('frozen')!.islands).toHaveLength(1);
    const before = rig.last('frozen')!.islands[0]!;
    rig = await rig.restart(variant === 'restartAway' ? 2 : 0);
    const restored = rig.last('ready')!.islands[0]!;
    expect({ tick: restored.tick, hash: restored.hash }).toEqual({ tick: before.tick, hash: before.hash });
    session = 2;
    seen = 0;
    rig.tell({ t: 'open', session, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: true });
    await rig.run(1 / 30);
    // (Away: the island stands held for its pilot; the script's entries of those two seconds are sent when the client is back, all at once.)
    if (variant === 'restartAway') await rig.run(0.1);
    // (Late: what the stack's slice does. The restored island steps for a while before the player looks again; the
    // entries of that while are then sent at once, each late.)
    if (variant === 'restartLate') await flyTo((restored.tick - start) / TICKS_PER_SECOND + LEVER_GAP_S, false);
  }
  // (A gap and NO restart: the levers are left alone for the same while in a flight that was never stopped.)
  if (variant === 'gap') await flyTo(45 + LEVER_GAP_S, false);
  await flyTo(80);
  const late = heard().filter((m): m is Extract<ServerMessage, { type: 'inputAck' }> => m.type === 'inputAck').reduce((n, m) => n + m.late.length, 0);
  return { firstBreakS: events[0]?.atS ?? null, destroyed: events.filter((e) => e.type === 'partDestroyed').length, broken: events.filter((e) => e.type === 'jointBroken').length, late, causes: [...new Set(events.map((e) => `${e.type}:${e.cause}`))] };
}

describe.skipIf(!SCRIPT)('a drain and a restart in the ascent: the restore against the replay (opt-in: SP_SCRIPT)', () => {
  it('the script to T+80 s without a restart, with a restart and no late lever, and with a client that was away two seconds', async () => {
    const script = (JSON.parse(fs.readFileSync(path.resolve(SCRIPT!), 'utf8')) as { script: Entry[] }).script.filter((e) => e.offset <= 82 * TICKS_PER_SECOND);
    const none = await fly(script, 'none');
    const restart = await fly(script, 'restart');
    const away = await fly(script, 'restartAway');
    // THE REPLAY'S OWN PART (builder 9): the levers left alone for 0.46 s after a restart, and for 0.46 s WITHOUT one.
    const late = await fly(script, 'restartLate');
    const gap = await fly(script, 'gap');
    console.log(`restart in the ascent: ${JSON.stringify({ none, restart, away, late, gap })}`);
    // (Kept beside the run: restart-flight.json under the scratch directory of the tree the suite runs in.)
    const dir = process.env.SP_SCRATCH_DIR ?? path.join(process.cwd(), 'out', 'scratch', 'server-persistence');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'restart-flight.json'), `${JSON.stringify({ none, restart, away, late, gap }, null, 1)}\n`);
    // THE CONTROL: the script without a restart breaks nothing.
    expect(none).toMatchObject({ firstBreakS: null, destroyed: 0, broken: 0 });
    // THE RESTORE: a flight that is restored at a tick and fed on time is the flight that was never stopped.
    expect(restart, 'a restart with no outage and no late lever').toMatchObject({ firstBreakS: null, destroyed: 0, broken: 0 });
    // THE REPLAY (found 2026-12-03, builder 9): half a second without levers breaks this open-loop flight about
    // ten seconds later, near the largest dynamic pressure, WITH OR WITHOUT a restart (run of 16:30Z on the
    // working tree at 556c0f65: after a restart the first joint at T+56.8 s, without one at T+56.5 s, four joints and one part
    // destroyed by collision each). The stack's slice left that gap after its restart; it plays on now.
    expect(gap.broken, 'the levers left alone for 0.46 s, no restart: the script is not a flight any more').toBeGreaterThan(0);
    expect(late.broken, 'the same gap after a restart').toBeGreaterThan(0);
  }, 1_200_000);
});
