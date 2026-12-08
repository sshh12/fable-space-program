/**
 * A SESSION WITH TWO CRAFT THAT CAN DOCK (tests/unit/docking/dockingPilot.test.ts): a scenario has one vehicle,
 * so the two start as ONE, mated port to port in the vehicle's file, in low orbit: the fleet's crew ferry as it
 * flies in orbit (the Kestrel capsule with its type C port on the nose, the Plover service module with its four
 * thruster quads: assembly `kestrel-lf` less what the ascent sheds), and on its port a station of the fleet's
 * parts (an Atoll core with a type C port on its forward end). The pilot sits in the ferry's capsule; the
 * station is the second craft of the vehicle. Undocked by the pilot's command they are two vessels of one island.
 */
import type { DefLibrary, ScenarioDef, VehicleDef } from '@/core/contracts/defs';
import type { Island } from '@/sim/island';
import { armPort } from '@/sim/vessel/modules/dockingPortState';
import { orbitScenario } from '../session/fixtures';

/**
 * THE STATION'S OWNER ARMED ITS PORT, IN THE SCENARIO'S START (craft sovereignty: the ferry's pilot arms only her own
 * craft's ports, so the port she is docked to is armed by its owner before she flies; a scenario has no word for a
 * port's state, so it is put in by value, before anything steps), in the island of a local session (`LocalSession.island`).
 * Throws when the island has no such port.
 */
export function armTargetPort(session: object): void {
  const island = (session as { island: Island }).island;
  for (const m of island.members) {
    const i = m.vessel.parts.findIndex((p) => p.instanceId === STATION_PORT);
    if (i >= 0 && armPort(m.vessel, i, true)) return;
  }
  throw new Error(`the island has no port "${STATION_PORT}" to arm`);
}

/** Instance ids of the two ports (a part key is `craftId/instanceId`). */
export const FERRY_PORT = 'port';
export const STATION_PORT = 'st-port';
export const TANDEM = 't-dock-tandem';

const FERRY_PARTS = ['capsule', 'apex-cover', 'port', 'capsule-adapter', 'sm', 'lyra-a', 'quad-1', 'quad-2', 'quad-3', 'quad-4'];

/**
 * The library with the mated pair as a vehicle, and a scenario that starts it on a circular orbit 400 km above
 * the Earth, its thrusters enabled. `target`: what the ferry's port is mated to: 'station', an Atoll core of
 * 15 t with fuel (heavier than the ferry's 11 t: at a hard dock the STATION is the base and the ferry's vessel is
 * absorbed), or 'buoy', an avionics ring of 400 kg (the ferry is the base and keeps its vessel id).
 */
export function tandemLibrary(defs: DefLibrary, target: 'station' | 'buoy' = 'station'): { lib: DefLibrary; scenario: ScenarioDef } {
  const assembly = defs.assemblies?.['kestrel-lf'];
  if (!assembly) throw new Error('the library has no assembly "kestrel-lf"');
  const ferry = FERRY_PARTS.map((id) => {
    const p = assembly.parts.find((x) => x.id === id);
    if (!p) throw new Error(`assembly "kestrel-lf" has no part "${id}"`);
    return { ...p };
  });
  const base = defs.vehicles['solstice-kestrel']!;
  const vehicle: VehicleDef = {
    ...base,
    id: TANDEM,
    name: 'Ferry on a station',
    parts: [
      ...ferry,
      // The station's port is mated to the ferry's in the file: dock node to dock node.
      { id: STATION_PORT, def: 'dock-port-c', parent: FERRY_PORT, parentNode: 'face', node: 'face', stageGroup: 'atoll' },
      { id: 'st-core', def: target === 'station' ? 'atoll-core' : 'avionics-ring-4', parent: STATION_PORT, parentNode: 'bottom', node: 'top', stageGroup: 'atoll' },
    ],
    stageGroups: [
      { id: 'capsule', label: 'Kestrel capsule' },
      { id: 'sm', label: 'Plover service module' },
      { id: 'atoll', label: target === 'station' ? 'Atoll core' : 'Docking target' },
    ],
    // (One stage, fired before the scenario starts: the service module's thrusters are enabled, as after the ferry's own spacecraft separation.)
    stages: [{ label: 'Thrusters', icon: 'decoupler', actions: [{ kind: 'enableRcs', parts: ['quad-1', 'quad-2', 'quad-3', 'quad-4'] }] }],
    abort: [],
    actionGroups: {},
  };
  delete (vehicle as { uses?: unknown }).uses;
  delete (vehicle as { padInterface?: unknown }).padInterface;
  const lib: DefLibrary = { ...defs, vehicles: { ...defs.vehicles, [vehicle.id]: vehicle } };
  const scenario: ScenarioDef = { ...orbitScenario(defs.scenarios['lunar-direct']!, 't-dock', 'earth', 400_000, 400_000, 1), vehicle: vehicle.id, target: null, suggestedLanding: null };
  return { lib, scenario };
}
