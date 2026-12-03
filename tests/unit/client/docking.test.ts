/**
 * DOCKING OVER THE WIRE: THE NETWORK SESSION TELLS THE STORY A LOCAL SESSION TELLS (review 1 of netcode-client,
 * finding 4, with the lead's word after contact-docking's e6726150 and 2206abb1; request server-persistence-14).
 *
 * The scene is tests/unit/docking/dockSession.ts': a crew ferry mated port to port to a target in low orbit, the
 * pilot in the ferry's capsule, flown by a `NetSession` behind a 150 ms link against the in-process server.
 *
 * WHAT IS HELD:
 *  - THE THREE DOCKING COMMANDS REACH THE WIRE: `setControlPoint`, `armPort`, `undock` of `PlayerCommands` were not
 *    mapped by the network session at all (the shard takes them since the server's 4d0f6f94); the replica's
 *    island takes each as the server's will, and after each the replica is the server's island.
 *  - THE PILOT'S VESSEL THROUGH AN UNDOCK: she stays in the piece that holds the part she flies from, her own
 *    craft, named for it; the snapshots name it, never a frame without a vessel of hers, and (as a local
 *    session) no `activeVesselChanged` is told for a vessel that merely has another id.
 *  - THE WHOLE FLIGHT BY THE DOCKING PILOT of src/pilot (undock, back away, align and roll, come back, capture,
 *    hard dock, undock, leave: the flight of tests/unit/docking/dockingPilot.test.ts, over the wire): A HARD
 *    DOCK ASKS FOR NO ISLAND (the merge leaves a vessel of another id and the replica holds the server's
 *    checksum against that vessel), and against the station, where the ferry's vessel is the absorbed one, her
 *    vessel is the assembly from the dock, told by `activeVesselChanged` after the `docked`, and her own ferry
 *    again from the undock, told again. THIS FLIGHT IS SKIPPED WHILE REQUEST contact-docking-3 IS OPEN: the pilot
 *    holds 'portAlign', and the vessel codec does not decode a vessel in a target SAS mode, so no island with
 *    it can be read by anyone. The test asks the codec, and runs by itself from the commit that cures it.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { DockingPortState, SimEvent, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { createDockingPilot } from '@/pilot';
import { decodeIsland } from '@/sim/island';
import { FERRY_PORT, STATION_PORT, tandemLibrary } from '../docking/dockSession';
import { islandAt, orbiter, PILOT, setup } from '../sim-island/helpers';
import { library, profileOf, World, type Bot } from '../../net/client/harness/world';

let defs: DefLibrary;
/** The reason the vessel codec gives for not decoding a vessel whose SAS holds 'portAlign'; null: it decodes (request contact-docking-3 is answered). */
let codecRefuses: string | null = null;

beforeAll(async () => {
  defs = await library();
  const s = setup(defs);
  const body = Object.keys(defs.bodies).find((id) => defs.bodies[id]!.atmosphere)!;
  const island = islandAt(s, body);
  const v = orbiter(defs, 'probe', 6, s.system.body(body).mu, s.system.body(body).radius + 400_000);
  v.sas.mode = 'portAlign';
  island.add(v, { pilot: PILOT, attended: true });
  try {
    decodeIsland(s.deps, island.encode(), { mode: 'predict' }).dispose();
  } catch (e) {
    codecRefuses = e instanceof Error ? e.message : String(e);
  }
  island.dispose();
}, 120_000);

const DOCKING: ReadonlySet<SimEvent['type']> = new Set<SimEvent['type']>(['undocked', 'dockCapture', 'docked', 'activeVesselChanged']);
const active = (s: SimSnapshot): VesselSnapshot => s.vessels.find((v) => v.id === s.activeVesselId)!;
const keyOf = (v: VesselSnapshot, instanceId: string): string => {
  const p = v.parts.find((x) => x.instanceId === instanceId)!;
  return `${p.craftId}/${p.instanceId}`;
};
const portOf = (v: VesselSnapshot, instanceId: string): DockingPortState => v.parts.find((x) => x.instanceId === instanceId)!.modules.find((m): m is DockingPortState => m.type === 'dockingPort')!;

async function mated(target: 'buoy' | 'station'): Promise<{ world: World; bot: Bot; lib: DefLibrary; scenario: ScenarioDef; vesselId: string }> {
  const tandem = tandemLibrary(defs, target);
  const scenario = tandem.scenario;
  const lib: DefLibrary = { ...tandem.lib, scenarios: { ...tandem.lib.scenarios, [scenario.id]: scenario } };
  const world = await World.create({ scenario: scenario.id, defs: lib });
  const craft = await world.server.addScenarioCraft(scenario.id, 'ann', { seated: false });
  const bot = world.addBot('ann', profileOf('rtt150', 3));
  await world.seat(bot, craft.vesselId);
  return { world, bot, lib, scenario, vesselId: craft.vesselId };
}

describe('the three docking commands of a NetSession, behind a 150 ms link', () => {
  it('`setControlPoint`, `armPort` and `undock` reach the server\'s island and the replica takes them as the server\'s will: the helm flies from the port, the port is disarmed and armed, the mated pair parts and the pilot is in her own craft; no island is asked for, nothing is reversed, and the replica is the server\'s island', async () => {
    const f = await mated('buoy');
    const s = f.bot.session;
    const serverVessel = () => f.world.server.host.islandOfMember(s.activeVesselId!)!.island.member(s.activeVesselId!)!.vessel;
    const start = s.snapshot();
    const own = keyOf(active(start), FERRY_PORT);
    const flown: string[] = [];
    let unseated = 0;
    f.bot.onFrame = (snap) => {
      if (snap.activeVesselId === null) unseated++;
      else if (flown[flown.length - 1] !== snap.activeVesselId) flown.push(snap.activeVesselId);
    };
    await f.world.run(1);
    // CONTROL FROM HERE: the helm's control part is the port, on the server and in the picture.
    const before = active(s.snapshot()).helm.controlPart;
    expect(s.commands.setControlPoint!(own).ok).toBe(true);
    await f.world.run(1);
    const controlled = active(s.snapshot()).helm.controlPart;
    const serverPart = serverVessel().parts[serverVessel().helm.controlPart]!;
    // THE PORT DISARMED, THEN ARMED.
    expect(s.commands.armPort!(own, false).ok).toBe(true);
    await f.world.run(1);
    const disarmed = portOf(active(s.snapshot()), FERRY_PORT).armed;
    expect(s.commands.armPort!(own, true).ok).toBe(true);
    await f.world.run(1);
    const armed = portOf(active(s.snapshot()), FERRY_PORT).armed;
    // THE UNDOCK: the mated pair parts.
    const pair = s.activeVesselId!;
    expect(s.commands.undock!(own).ok).toBe(true);
    await f.world.run(3);
    f.world.finish();
    const after = s.snapshot();
    const stats = s.netStats();
    const events = f.bot.events.map((e) => e.event).filter((e) => DOCKING.has(e.type));
    const line =
      `the control part ${before} -> ${controlled} (the server's helm flies from "${serverPart.instanceId}"); the port armed ${disarmed} then ${armed}; the pilot's vessel ${flown.join(' > ')} (it was ${pair}); vessels after the undock ${after.vessels.map((v) => `${v.id}(${v.parts.length})`).join(', ')}; events ${events.map((e) => e.type).join(', ')}; ` +
      `frames without a vessel of hers ${unseated}; the island asked for ${stats.resyncsAsked} time(s) ${JSON.stringify(stats.resyncReasons)}, checksum mismatches ${stats.checksumMismatches}, reversals ${stats.reversals} ${JSON.stringify(stats.reversalKeys)}, corrections ${stats.corrections.count} (the largest ${stats.corrections.maxSize.toFixed(4)} m); hashes ${f.bot.hashes.different} of ${f.bot.hashes.compared} differ`;
    console.log(`[docking] the commands: ${line}`);
    expect(controlled, line).toBe(own);
    expect(controlled, line).not.toBe(before);
    expect(serverPart.instanceId, line).toBe(FERRY_PORT);
    expect(disarmed, line).toBe(false);
    expect(armed, line).toBe(true);
    // The pair parted: two vessels, the pilot in the one with her capsule, named for her craft; the other holds the target's port.
    expect(after.vessels.length, line).toBe(2);
    expect(active(after).parts.some((p) => p.instanceId === 'capsule'), line).toBe(true);
    expect(after.vessels.find((v) => v.id !== after.activeVesselId)!.parts.some((p) => p.instanceId === STATION_PORT), line).toBe(true);
    expect(events.map((e) => e.type), line).toEqual(['undocked']);
    expect(flown, line).toHaveLength(2);
    expect(flown[0], line).toBe(pair);
    expect(unseated, line).toBe(0);
    expect(s.seated, line).toBe(true);
    // The seat is where the server's island has it.
    expect(f.world.server.u.pilots.get('ann')?.vesselId, line).toBe(after.activeVesselId);
    expect(stats.resyncsAsked, line).toBe(0);
    expect(stats.checksumMismatches, line).toBe(0);
    expect(stats.reversals, line).toBe(0);
    expect(f.bot.hashes.compared, line).toBeGreaterThan(50);
    expect(f.bot.hashes.different, line).toBe(0);
    s.dispose();
  }, 300_000);
});

describe.each(['buoy', 'station'] as const)('the docking pilot over a 150 ms link, at a %s', (target) => {
  it('undocks, backs away, aligns, comes back, is captured, hard-docks, undocks and leaves, through the snapshot, the levers and the commands of a NetSession: no island is asked for, nothing is reversed, and the pilot\'s vessel is told as a local session tells it', async ({ skip }) => {
    // (BLOCKED BY REQUEST contact-docking-3 while the vessel codec refuses a vessel whose SAS holds a target mode: the pilot holds 'portAlign'.)
    if (codecRefuses !== null) console.log(`[docking] the pilot's flight at a ${target} is SKIPPED: request contact-docking-3 is open (${codecRefuses})`);
    skip(codecRefuses !== null);
    const f = await mated(target);
    const session = f.bot.session;
    const start = session.peek();
    const pilot = createDockingPilot(f.lib, f.scenario, { ownPort: keyOf(active(start), FERRY_PORT) });
    const phases: string[] = [];
    const flown: string[] = [];
    let unseated = 0;
    let prevUt = start.simUt;
    f.bot.pilot = (s, commands) => {
      if (pilot.done || pilot.failure !== null) return null;
      const controls = pilot.update(s, commands, s.simUt - prevUt);
      prevUt = s.simUt;
      if (phases[phases.length - 1] !== pilot.phase) phases.push(pilot.phase);
      return controls;
    };
    f.bot.onFrame = (snap) => {
      if (snap.activeVesselId === null) unseated++;
      else if (flown[flown.length - 1] !== snap.activeVesselId) flown.push(snap.activeVesselId);
    };
    await f.world.run(400, () => pilot.done || pilot.failure !== null);
    f.bot.pilot = () => null;
    await f.world.run(4);
    f.world.finish();
    const stats = session.netStats();
    const events = f.bot.events.map((e) => e.event).filter((e) => DOCKING.has(e.type));
    const r = pilot.report;
    const line =
      `the docking pilot over the wire (${target}): ${pilot.failure ?? 'done'}; phases ${phases.join(' > ')}; events ${events.map((e) => e.type).join(', ')}; the pilot's vessel ${flown.join(' > ')}; frames without a vessel of hers ${unseated}; ` +
      `at the capture: lateral ${r.atCapture?.lateral.toFixed(3)} m, misalignment ${r.atCapture?.angleDeg.toFixed(2)} deg, closing ${r.atCapture?.closing.toFixed(3)} m/s; undocks ${r.undocks}, captures ${r.captures}, docks ${r.docks}; ` +
      `the island asked for ${stats.resyncsAsked} time(s) ${JSON.stringify(stats.resyncReasons.map((x) => x.slice(0, 140)))}, checksum mismatches ${stats.checksumMismatches}, islands entered ${stats.enters}; corrections ${stats.corrections.count} (the largest ${stats.corrections.maxSize.toFixed(3)} m), RESYNCED ${stats.corrections.resynced}; reversals ${stats.reversals} ${JSON.stringify(stats.reversalKeys)}; re-timed ${stats.retimed}; hashes ${f.bot.hashes.different} of ${f.bot.hashes.compared} differ`;
    console.log(`[docking] ${line}`);
    // THE FLIGHT IS FLOWN, through the commands of the network session.
    expect(pilot.failure, line).toBeNull();
    expect(pilot.done, line).toBe(true);
    expect(phases, line).toEqual(['depart', 'align', 'approach', 'capture', 'docked', 'leave']);
    expect(r, line).toMatchObject({ undocks: 2, captures: 1, docks: 1, lost: [], approaches: 1 });
    // A DOCK ASKS FOR NO ISLAND, and nothing is reversed.
    expect(stats.resyncsAsked, line).toBe(0);
    expect(stats.checksumMismatches, line).toBe(0);
    expect(stats.enters, line).toBe(1);
    expect(stats.reversals, line).toBe(0);
    expect(stats.corrections.resynced, line).toBe(0);
    // THE PILOT'S VESSEL, as the snapshots name it: the mated pair, her ferry after the first undock, the assembly of the dock, her ferry.
    expect(unseated, line).toBe(0);
    expect(flown, line).toHaveLength(4);
    const ferry = flown[1]!;
    expect(flown[3], line).toBe(ferry);
    const kinds = events.map((e) => e.type);
    if (target === 'buoy') {
      // The ferry is the base: it keeps the pilot through the dock and the undock, and no change of her vessel is told.
      expect(kinds, line).toEqual(['undocked', 'dockCapture', 'dockCapture', 'docked', 'undocked']);
    } else {
      // THE FERRY WAS THE ABSORBED ONE: she is aboard the assembly from the dock, and in her ferry again from the undock, each told after the event that made it so.
      expect(kinds, line).toEqual(['undocked', 'dockCapture', 'dockCapture', 'docked', 'activeVesselChanged', 'undocked', 'activeVesselChanged']);
      const dock = events.find((e): e is Extract<SimEvent, { type: 'docked' }> => e.type === 'docked')!;
      const changes = events.filter((e): e is Extract<SimEvent, { type: 'activeVesselChanged' }> => e.type === 'activeVesselChanged');
      expect(dock.absorbedVesselId, line).toBe(ferry);
      expect(flown[2], line).toBe(dock.vesselId);
      expect(changes[0], line).toMatchObject({ previousVesselId: ferry, vesselId: dock.vesselId });
      expect(changes[1], line).toMatchObject({ previousVesselId: dock.vesselId, vesselId: ferry });
    }
    session.dispose();
  }, 300_000);
});
