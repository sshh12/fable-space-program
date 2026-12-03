/**
 * THE SERVER HALF OF THE NET LAB, IN A WORKER (brief `netcode-client`: "the same client bundle runs in Node
 * and in Chrome", against "an in-page or worker-hosted server half"). It is the server the client's Node
 * suites fly against (tests/net/client/harness/server.ts: the in-process universe behind the REAL server half
 * of the session layer, with the gateway's glue), on the real clock of this worker: its executor runs every
 * control tick of real time, and the page's session reaches it over a message port (`PortTransport`).
 *
 * What the page says: `boot` (the scenarios it adds to the library and the one whose start is the epoch),
 * `craft` (enter a scenario's craft for an owner), `connect` (a port: one socket), `truth` (the server's own
 * events and the state of a craft now, for the page's comparison).
 */
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { SimEvent } from '@/core/contracts/sim';
import { fetchDefSource } from '@/core/defs/fetchSource';
import { loadDefs } from '@/core/defs/loader';
import { RealScheduler } from '@/net';
import { tickOfInstant } from '@/sim/clock';
import { InProcessServer } from '../../tests/net/client/harness/server';
import { smoothGround } from './ground';
import { PortTransport } from './link';

export type ToServer =
  | { type: 'boot'; scenarios: ScenarioDef[]; epoch: string }
  | { type: 'craft'; id: number; scenarioId: string; owner: string; name: string; seated: boolean }
  | { type: 'connect'; port: MessagePort }
  | { type: 'truth'; id: number; vesselId: string }
  | { type: 'stop' };

export type FromServer =
  | { type: 'ready'; build: string; defsHash: string; bodies: number }
  | { type: 'craft'; id: number; vesselId: string }
  | { type: 'truth'; id: number; tick: number; wallMs: number; vessel: { parts: number; altitude: number; speed: number; throttle: number } | null; events: { tick: number; wallMs: number; type: SimEvent['type']; vesselId: string }[]; pumps: number; pumpMs: { p50: number; max: number } }
  | { type: 'failed'; message: string };

const scope = self as unknown as { postMessage(m: FromServer): void; onmessage: ((e: MessageEvent<ToServer>) => void) | null };
const wall = (): number => performance.timeOrigin + performance.now();

let server: InProcessServer | null = null;
let defs: DefLibrary | null = null;
let running = false;
let pumps = 0;
const pumpMs: number[] = [];
/** The server's own events as it made them, with this worker's wall clock at the pump that made them. */
const events: { tick: number; wallMs: number; type: SimEvent['type']; vesselId: string }[] = [];
let eventsSeen = 0;

async function loop(scheduler: RealScheduler): Promise<void> {
  const period = 1000 / 30;
  let next = scheduler.now();
  while (running && server) {
    const t0 = scheduler.now();
    await server.pump();
    pumps++;
    pumpMs.push(scheduler.now() - t0);
    if (pumpMs.length > 4096) pumpMs.splice(0, 2048);
    for (; eventsSeen < server.events.length; eventsSeen++) {
      const e = server.events[eventsSeen]!;
      events.push({ tick: e.tick, wallMs: wall(), type: e.event.type, vesselId: 'vesselId' in e.event ? String(e.event.vesselId) : '' });
    }
    next += period;
    const wait = next - scheduler.now();
    // (Behind by more than a pump: the cadence starts again from now instead of bursting to catch up.)
    if (wait < -period) next = scheduler.now();
    await new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, wait)));
  }
}

scope.onmessage = (event) => {
  const m = event.data;
  void (async () => {
    if (m.type === 'boot') {
      const base = await loadDefs(fetchDefSource());
      const scenarios = { ...base.scenarios };
      for (const s of m.scenarios) scenarios[s.id] = s;
      defs = { ...base, scenarios };
      const scheduler = new RealScheduler();
      const epoch = defs.scenarios[m.epoch];
      if (!epoch) throw new Error(`no scenario "${m.epoch}"`);
      // (Up-time 0 of the directory is this worker's clock at 0, the scenario's start: the live clock reads the second or so later that the library took to load.)
      server = new InProcessServer({ defs, terrain: smoothGround(defs), scheduler, epochTick: tickOfInstant(epoch.startUt, `scenarios/${epoch.id}.json: startUt`) });
      running = true;
      void loop(scheduler).catch((e: unknown) => scope.postMessage({ type: 'failed', message: e instanceof Error ? (e.stack ?? e.message) : String(e) }));
      scope.postMessage({ type: 'ready', build: server.build, defsHash: server.defsHash, bodies: Object.keys(defs.bodies).length });
      return;
    }
    if (!server || !defs) throw new Error('the server was not booted');
    if (m.type === 'craft') {
      // (A craft on its pad is entered for its seat, as the flights of the Node suites enter it; one in flight unseated.)
      const craft = await server.addScenarioCraft(m.scenarioId, m.owner, { name: m.name, seated: m.seated });
      scope.postMessage({ type: 'craft', id: m.id, vesselId: craft.vesselId });
    } else if (m.type === 'connect') {
      server.accept(new PortTransport(m.port), 'a');
    } else if (m.type === 'truth') {
      const hosted = server.host.islandOfMember(m.vesselId);
      const island = hosted ? hosted.island : null;
      const s = island ? island.stateOf(m.vesselId) : null;
      const member = island ? island.member(m.vesselId) : null;
      const body = island ? defs.bodies[island.bodyId]! : null;
      const sorted = [...pumpMs].sort((a, b) => a - b);
      scope.postMessage({
        type: 'truth',
        id: m.id,
        tick: island ? island.tick : -1,
        wallMs: wall(),
        // (The altitude of the craft's ORIGIN above the reference radius: what the page states of the craft it draws, like for like.)
        vessel: s && member && body ? { parts: member.vessel.parts.length, altitude: Math.hypot(s.r.x, s.r.y, s.r.z) - body.radius, speed: Math.hypot(s.v.x, s.v.y, s.v.z), throttle: member.vessel.appliedControls.throttle } : null,
        events: events.slice(),
        pumps,
        pumpMs: { p50: sorted[sorted.length >> 1] ?? 0, max: sorted[sorted.length - 1] ?? 0 },
      });
    } else if (m.type === 'stop') {
      running = false;
    }
  })().catch((e: unknown) => scope.postMessage({ type: 'failed', message: e instanceof Error ? (e.stack ?? e.message) : String(e) }));
};
