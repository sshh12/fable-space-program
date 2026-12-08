/**
 * THE SERVER'S RECORD OF ITS ISLANDS, KEPT FROM A HOST'S TAPS (builder 16, for the rig: ./shard.ts): what every comparison of a
 * bot is made against (`WorldServer`'s `hashes`, `poses`, `islandParts`, `resting`, `contactTicks`, `welded`, `ended`,
 * `merges`, `inputQueuedAt`). THE SAME RULES AS `InProcessServer`'s own record (./server.ts `notePoses` and its taps), but for
 * the grid of the hashes: the harness's server hashes an island at its control ticks and where a pump of its own ends; the
 * rig cannot see where the shard's pass ends an island, so this record hashes AT EVERY TICK AN ISLAND STANDS AT (a superset:
 * a bot compares the ticks its ring holds that the record has). (`InProcessServer` keeps its own copy of these rules: moving it
 * onto this class is a change of the harness's server whose proof is the 18 solo flights' tick set - not made this round.)
 */
import { TICKS_PER_SECOND } from '@/core/contracts/net';
import type { SimEvent } from '@/core/contracts/sim';
import type { Island } from '@/sim/island';
import type { UniverseHost } from '@/universe/host';
import { carriedByInput } from '@/universe/messages';
import type { ServerPose } from './server';

export class IslandRecord {
  readonly hashes = new Map<string, string>();
  readonly poses = new Map<string, ServerPose>();
  poseSeconds = 30;
  readonly islandParts = new Map<string, number>();
  readonly resting = new Set<string>();
  readonly contactTicks = new Set<string>();
  readonly welded: { vesselId: string; tick: number; parts: number }[] = [];
  readonly ended: { vesselId: string; tick: number }[] = [];
  readonly merges: { islandId: string; vesselId: string; tick: number; afterContact: boolean }[] = [];
  readonly events: { tick: number; event: SimEvent }[] = [];
  /** The inputs the islands took of a kind the operation carries, in the call and queued, and the spans a queued one waits in an island's queue. */
  readonly inputsTaken = { atOnce: 0, queued: 0, byKind: {} as Record<string, number> };
  readonly queuedSpans: { islandId: string; from: number; to: number }[] = [];
  /** The tick each island stood at when it took an input, by `<islandId>|<account>|<sequence>|<stamp>` (the rig's check of the wire's rule). */
  readonly takenAt = new Map<string, number>();
  private readonly membersOf = new Map<string, Map<string, number>>();

  /** Kept from `host`'s taps from now on (`carries`: the host's stream carries the island's inputs, as the shard's does). */
  constructor(host: UniverseHost, carries: boolean) {
    host.taps.push({
      inputTaken: (islandId, input, receipt) => {
        if (!receipt.accepted) return;
        const h = host.islands.get(islandId);
        if (!h) return;
        // (EVERY input the island queued waits in its queue - and its bytes - until its stamp: the gateway's levers and commands
        // included, which the harness's server notes at its own gate, `noteQueued`; the rig sees them here, at the host.)
        const queued = input.tick > h.island.tick;
        this.takenAt.set(`${islandId}|${input.accountId}|${input.seq}|${input.tick}`, h.island.tick);
        if (this.takenAt.size > 8192) for (const k of [...this.takenAt.keys()].slice(0, 4096)) this.takenAt.delete(k);
        if (queued) {
          this.queuedSpans.push({ islandId, from: h.island.tick, to: input.tick });
          if (this.queuedSpans.length > 4096) this.queuedSpans.splice(0, 2048);
        }
        if (!carries || !carriedByInput(input)) return;
        const name = input.kind === 'command' ? `command ${input.command.kind}` : input.kind;
        this.inputsTaken.byKind[name] = (this.inputsTaken.byKind[name] ?? 0) + 1;
        if (queued) this.inputsTaken.queued++;
        else this.inputsTaken.atOnce++;
      },
      advanced: (islandId) => {
        const h = host.islands.get(islandId);
        if (!h) return;
        this.hashes.set(`${islandId}@${h.island.tick}`, h.island.hash());
        this.notePoses(h.island);
      },
      events: (source, events) => {
        for (const event of events) {
          this.events.push({ tick: source.tick, event });
          if (this.events.length > 8192) this.events.splice(0, 4096);
          if (event.type === 'docked' && source.islandId !== null) {
            let afterContact = false;
            for (let t = source.tick - 4; t < source.tick; t++) if (this.contactTicks.has(`${source.islandId}@${t}`)) afterContact = true;
            this.merges.push({ islandId: source.islandId, vesselId: event.vesselId, tick: source.tick, afterContact });
          }
        }
      },
    });
  }

  /** True while an input waits in the island's queue at that tick (`InProcessServer.inputQueuedAt`). */
  inputQueuedAt(islandId: string, tick: number): boolean {
    for (let i = this.queuedSpans.length - 1; i >= 0; i--) {
      const s = this.queuedSpans[i]!;
      if (s.islandId === islandId && tick > s.from && tick <= s.to) return true;
    }
    return false;
  }

  /** `InProcessServer.notePoses`, rule for rule. */
  private notePoses(island: Island): void {
    let parts = 0;
    const before = this.membersOf.get(island.id);
    const now = new Map<string, number>();
    for (const m of island.members) now.set(m.vessel.id, m.vessel.parts.length);
    if (before) {
      for (const [id, n] of now) if ((before.get(id) ?? n) < n) this.welded.push({ vesselId: id, tick: island.tick, parts: n });
      for (const id of before.keys()) if (!now.has(id)) this.ended.push({ vesselId: id, tick: island.tick });
      if (this.welded.length > 4096) this.welded.splice(0, 2048);
      if (this.ended.length > 4096) this.ended.splice(0, 2048);
    }
    this.membersOf.set(island.id, now);
    let contact = false;
    for (const m of island.members) {
      const s = island.stateOf(m.vessel.id);
      if (!s) continue;
      const v = m.vessel;
      parts += v.parts.length;
      const tol = island.contactTolerance(v.id)?.position ?? null;
      if (tol !== null) contact = true;
      this.poses.set(`${v.id}@${island.tick}`, { r: { ...s.r }, v: { ...s.v }, bodyId: island.bodyId, thrusting: v.thrust > 0, parts: v.parts.length, tol });
    }
    this.islandParts.set(`${island.id}@${island.tick}`, parts);
    if (contact) this.contactTicks.add(`${island.id}@${island.tick}`);
    if (island.members.some((m) => m.vessel.restTimer > 0)) this.resting.add(`${island.id}@${island.tick}`);
    const keep = this.poseSeconds * TICKS_PER_SECOND;
    for (const set of [this.contactTicks, this.resting]) {
      if (set.size <= keep * 2) continue;
      let n = set.size - keep;
      for (const k of set) {
        if (n-- <= 0) break;
        set.delete(k);
      }
    }
    for (const map of [this.islandParts, this.hashes] as Map<string, unknown>[]) {
      if (map.size <= keep * 2) continue;
      let n = map.size - keep;
      for (const k of map.keys()) {
        if (n-- <= 0) break;
        map.delete(k);
      }
    }
    if (this.poses.size > keep * 8) {
      let n = this.poses.size - keep * 4;
      for (const k of this.poses.keys()) {
        if (n-- <= 0) break;
        this.poses.delete(k);
      }
    }
  }
}
