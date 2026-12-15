/**
 * WHAT A SESSION's DOWNSTREAM BUDGET HOLDS BACK OF THE ISLAND's OUTCOMES, AND WHAT THE PICTURE DRAWS MEANWHILE (builder 19; the
 * lead's question with request netcode-client-16: "does a product link hold a whole outcome back for seconds?"). From the
 * moment `watchHolds` is called: every `outcome` operation the server's islands report (`HostListener.ops`, with the world's
 * time), when it reached the bot's session (read where the session takes a message), or - when it never did - when the later
 * outcome of the same member that replaced it in the budget did; and, frame by frame, where the picture drew each member,
 * held after the flight against the server's state of the same tick. Said, not held: the cases that fly it state what they hold.
 */
import type { ServerMessage } from '@/core/contracts/net';
import { v3, type Vec3 } from '@/core/math/vec3';
import type { UniverseHost } from '@/universe/host';
import type { Bot, World, WorldServer } from './world';

interface Held {
  vesselId: string;
  tick: number;
  reportedMs: number;
  deliveredMs: number | null;
  replacedMs: number | null;
}

export interface HoldReport {
  /** Outcomes reported since the mark (`mark`), and of them delivered, replaced by a later one of the member, never either. */
  outcomes: number;
  delivered: number;
  replaced: number;
  never: number;
  /** From the report to the arrival (of it, or of the outcome that replaced it), ms: the median, the 90th percentile, the longest, and the longest's outcome in words. */
  medianMs: number;
  p90Ms: number;
  longestMs: number;
  longest: string;
  /** The farthest the picture drew a member from the server's state at the same tick while an outcome of it was held back, m, over this many frame-members. */
  drawnOffMost: number;
  /** Which member, in which frame. */
  drawnOffWhere: string;
  frameMembers: number;
}

export function watchHolds(world: World<WorldServer & { host: UniverseHost }>, bot: Bot): { mark(fromMs?: number): void; report(): HoldReport; line(r: HoldReport): string } {
  const held: Held[] = [];
  let markMs = -Infinity;
  world.server.host.taps.push({
    ops: (_islandId, ops) => {
      for (const o of ops) if (o.body.op === 'outcome') held.push({ vesselId: o.vesselId, tick: o.tick, reportedMs: world.scheduler.now(), deliveredMs: null, replacedMs: null });
    },
  });
  const arrived = new Map<string, number>();
  const session = bot.session as unknown as { receive(m: ServerMessage): void };
  const receive = session.receive.bind(bot.session);
  session.receive = (m: ServerMessage): void => {
    if (m.type === 'islandOp' && m.body.op === 'outcome') {
      const key = `${m.vesselId}@${m.tick}`;
      if (!arrived.has(key)) arrived.set(key, world.scheduler.now());
    }
    receive(m);
  };
  const drawn: { atMs: number; tick: number; states: Map<string, Vec3> }[] = [];
  const onFrame = bot.onFrame;
  bot.onFrame = (snap, s) => {
    onFrame?.(snap, s);
    const m = s.memberStates();
    if (m) drawn.push({ atMs: world.scheduler.now(), tick: m.tick, states: new Map([...m.states].map(([id, st]) => [id, { ...st.r }])) });
  };
  const until = (x: Held): number => x.deliveredMs ?? x.replacedMs ?? Infinity;
  return {
    mark(fromMs = world.scheduler.now()): void {
      markMs = fromMs;
    },
    report(): HoldReport {
      const since = held.filter((x) => x.reportedMs >= markMs);
      for (const x of since) {
        x.deliveredMs = arrived.get(`${x.vesselId}@${x.tick}`) ?? null;
        x.replacedMs = null;
        if (x.deliveredMs !== null) continue;
        for (const [key, ms] of arrived) {
          const at = key.lastIndexOf('@');
          if (key.slice(0, at) === x.vesselId && Number(key.slice(at + 1)) > x.tick && (x.replacedMs === null || ms < x.replacedMs)) x.replacedMs = ms;
        }
      }
      const waits = since.map((x) => until(x) - x.reportedMs).filter(Number.isFinite).sort((a, b) => a - b);
      let longest: Held | null = null;
      for (const x of since) if (longest === null || until(x) - x.reportedMs > until(longest) - longest.reportedMs) longest = x;
      let frameMembers = 0;
      let drawnOffMost = 0;
      let drawnOffWhere = '-';
      for (const x of since) {
        for (const f of drawn) {
          if (f.atMs < x.reportedMs || f.atMs > until(x)) continue;
          const r = f.states.get(x.vesselId);
          const truth = world.server.poses.get(`${x.vesselId}@${f.tick}`);
          if (!r || !truth) continue;
          frameMembers++;
          const off = v3.dist(r, truth.r);
          if (off > drawnOffMost) {
            drawnOffMost = off;
            drawnOffWhere = `"${x.vesselId}" in the frame of tick ${f.tick}, ${(f.atMs - x.reportedMs).toFixed(0)} ms after its outcome of ${x.tick} was reported`;
          }
        }
      }
      return {
        outcomes: since.length,
        delivered: since.filter((x) => x.deliveredMs !== null).length,
        replaced: since.filter((x) => x.deliveredMs === null && x.replacedMs !== null).length,
        never: since.filter((x) => x.deliveredMs === null && x.replacedMs === null).length,
        medianMs: waits.length > 0 ? waits[Math.floor(waits.length / 2)]! : NaN,
        p90Ms: waits.length > 0 ? waits[Math.floor(waits.length * 0.9)]! : NaN,
        longestMs: longest ? until(longest) - longest.reportedMs : NaN,
        longest: longest ? `"${longest.vesselId}" stamped ${longest.tick}, ${longest.deliveredMs !== null ? 'delivered' : longest.replacedMs !== null ? 'replaced by a later one' : 'never delivered'}` : '-',
        drawnOffMost,
        drawnOffWhere,
        frameMembers,
      };
    },
    line(r: HoldReport): string {
      return `THE BUDGET's HOLD of ${r.outcomes} outcomes: delivered ${r.delivered}, replaced by a later one ${r.replaced}, never ${r.never}; held (report to arrival, or to its replacement's) median ${r.medianMs.toFixed(0)} ms, 90th ${r.p90Ms.toFixed(0)} ms, longest ${r.longestMs.toFixed(0)} ms (${r.longest}); meanwhile the picture drew the member at most ${r.drawnOffMost.toFixed(3)} m from the server's (${r.drawnOffWhere}; ${r.frameMembers} frame-members)`;
    },
  };
}
