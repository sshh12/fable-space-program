/**
 * The flight of the activation tool (tools/bodies/activate.mjs; review 1 of solar-system-sim, finding 2): flies the
 * headless `lunar-direct` mission with the scripted pilot, exactly as the golden test does (the harness's
 * `fly()`), on the definition library of the repository layout THIS FILE STANDS IN, and prints one JSON object:
 * the state hash and the step count the golden is compared with, the tile sets flown on, and how the flight
 * ended. The tool copies it into its temporary layout for a dry run, so the library flown is the activated copy.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/bodies/activate-flight.ts
 */
import { fly, tileContentHashes } from '../../tests/mission/harness';

async function main(): Promise<void> {
  const flight = await fly();
  const last = flight.run.last;
  const out = {
    rootBodyId: flight.defs.rootBodyId,
    bodies: Object.keys(flight.defs.bodies).length,
    hash: flight.hash,
    steps: flight.run.stats.steps,
    tiles: tileContentHashes(flight.defs),
    stop: flight.run.reason,
    failure: flight.run.failure,
    missionFailed: last.mission.failed,
    failureReason: last.mission.failureReason,
    missionElapsed: flight.run.simTime,
    milestones: flight.milestones.map((m) => m.id),
    lastMilestone: flight.milestones.length ? flight.milestones[flight.milestones.length - 1]!.id : null,
    wallSeconds: flight.wallSeconds,
  };
  console.log(`ACTIVATE-FLIGHT ${JSON.stringify(out)}`);
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.log(`ACTIVATE-FLIGHT ${JSON.stringify({ error: e instanceof Error ? (e.stack ?? e.message) : String(e) })}`);
    process.exit(1);
  },
);
