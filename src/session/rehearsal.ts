/**
 * THE REHEARSAL (request app-integration-28; the lead's order of 2026-12-03). The single large frames of a launch
 * are mostly THE FIRST RUN OF THEIR CODE: the same ascent flown three times in one process has its ignition at
 * 12.0, 2.0 and 1.5 ms. A rehearsal runs that code once before the flight needs it: A SECOND SESSION of the
 * scenario, on the same terrain authority, whose stages are pressed at once with the levers open, flown in
 * frames until each press has done its work, and THROWN AWAY.
 *
 * IT IS OFFERED IN SLICES COUNTED IN WORK. The session reads no clock and sets no timer (PACKAGE_RULES 6): the
 * caller takes one `slice()` when it has room for one (a frame of a camera flight, a turn behind a title) and
 * the rehearsal does a counted amount in it:
 *   1. the first slice MAKES the scratch session (the one piece of work that is not divided: what a session
 *      costs to open, some hundreds of milliseconds for a scenario on a pad - a caller places it where a stall
 *      is not seen);
 *   2. every later slice flies `frames` FRAMES of it (`advance(frameSeconds)` and a `snapshot()`, as a frame loop
 *      does; one by default), waiting first for the terrain the scratch session asks for (the session's own
 *      protocol: `terrainPending` / `terrainRefusal`), pressing the next stage where the script says;
 *   3. the slice that ends the script disposes of the scratch session and answers true.
 * THE SCRIPT: the levers open, the first stage pressed in the first frame; after the clamps have let go (or, for
 * a press that releases none, at once) `settleFrames` frames more; then the next press, to `presses` presses.
 *
 * WHAT IT WARMS, by what it has seen happen (`Rehearsal.warmed`: the kinds of event of the scratch flight):
 * with one press the ignition, the clamps' release and their split (the pieces' structure and colliders, their
 * clearance, the host's row, the plan's first prediction off the pad, a snapshot with a second vessel); with
 * more presses each later stage's firing (a separation, the fairing's jettison when its stage is among them).
 * WHAT IT CANNOT: the collector's pauses (they fall where memory was allocated, not where code is new); code
 * only a later phase runs and the script does not reach (a sphere-of-influence hand-over, the entry's heating,
 * the canopies); and whatever is first run outside the session (a renderer's pipelines for a second vessel).
 *
 * IT NEVER TOUCHES THE FLIGHT. The scratch session is another session: its own universe, its own ids, its own
 * clock. The one thing it shares is the terrain authority it is given, which holds what was asked of it as it
 * would for any other reader. The flight flown after a rehearsal is the same flight to the hash
 * (tests/unit/session/rehearsal.test.ts; `tools/sim/stepCost.ts --rehearse` over the whole mission).
 */
import type { ControlInputs } from '@/core/contracts/controls';
import type { LocalSession } from '@/core/contracts/session';
import { terrainRefusalText } from '@/core/contracts/terrain';

export interface RehearsalOptions {
  /** How many stage presses are rehearsed (1: the ignition and the clamps' release). Default 1. */
  presses?: number;
  /** Frames flown after a press has done its work, before the next press or the end. Default 120 (two seconds). */
  settleFrames?: number;
  /** The frame the scratch session is flown in, s. Default 1/60. */
  frameSeconds?: number;
  /** The script is given up after this many frames in all (a scenario whose clamps never let go). Default 3,600. */
  maxFrames?: number;
}

export interface Rehearsal {
  /**
   * The next slice of work (see the head of this file): the first makes the scratch session, each later one flies
   * `frames` frames of it (default 1). Resolves TRUE WHEN THE REHEARSAL IS OVER (the scratch session is gone);
   * after that it does nothing and answers true. Rejects when the scratch session's terrain is refused.
   */
  slice(frames?: number): Promise<boolean>;
  readonly done: boolean;
  /** Slices taken and frames flown so far (counts of work, for a caller's budget and for a test). */
  readonly slices: number;
  readonly frames: number;
  /** The stage presses made so far, each with what the session answered. */
  readonly presses: readonly { frame: number; ok: boolean; reason: string | null }[];
  /** The kinds of event the scratch flight has had, in the order they first happened: what has run once. */
  readonly warmed: readonly string[];
  /** Give the rehearsal up: the scratch session is disposed of (also by the last slice). */
  dispose(): void;
}

const OPEN: ControlInputs = { pitch: 0, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 0 }, throttle: 1 };

/** A rehearsal over the session `open()` makes (the scenario's, on the flight's terrain authority: `rehearse` of ./index.ts). */
export function rehearsalOf(open: () => LocalSession, options: RehearsalOptions = {}): Rehearsal {
  const wanted = Math.max(1, Math.floor(options.presses ?? 1));
  const settle = Math.max(0, Math.floor(options.settleFrames ?? 120));
  const frameSeconds = options.frameSeconds ?? 1 / 60;
  const maxFrames = Math.max(1, Math.floor(options.maxFrames ?? 3600));
  let scratch: LocalSession | null = null;
  let ready = false;
  let done = false;
  let slices = 0;
  let frames = 0;
  /** The frame at which the press under way had done its work (-1: not yet). */
  let worked = -1;
  const presses: { frame: number; ok: boolean; reason: string | null }[] = [];
  const warmed: string[] = [];

  const end = (): void => {
    done = true;
    scratch?.dispose();
    scratch = null;
  };
  const press = (sim: LocalSession): void => {
    const r = sim.commands.stage();
    presses.push({ frame: frames, ok: r.ok, reason: r.ok ? null : (r.reason ?? null) });
    // (A press the session refuses has no work to wait for: the script goes on from here.)
    worked = r.ok && presses.length === 1 ? -1 : frames;
  };

  return {
    async slice(count = 1): Promise<boolean> {
      if (done) return true;
      slices++;
      if (scratch === null) {
        scratch = open();
        return false;
      }
      const sim = scratch;
      if (!ready) {
        await sim.ready;
        if (done) return true;
        ready = true;
        sim.setControls(OPEN);
        press(sim);
      }
      for (let k = Math.max(1, Math.floor(count)); k > 0 && !done; k--) {
        // The session's own protocol for a caller that awaits: ask, look for a refusal, wait, ask again.
        for (;;) {
          const pending = sim.terrainPending();
          const refused = sim.terrainRefusal();
          if (refused !== null) {
            end();
            throw new Error(`rehearsal: ${terrainRefusalText(refused)}`);
          }
          if (pending === null) break;
          await pending;
          if (done) return true;
        }
        sim.advance(frameSeconds);
        const shot = sim.snapshot();
        frames++;
        for (const e of shot.events) {
          if (!warmed.includes(e.type)) warmed.push(e.type);
          // (The first press has done its work when the clamps have let go.)
          if (worked < 0 && e.type === 'clampsReleased') worked = frames;
        }
        if (frames >= maxFrames) end();
        else if (worked >= 0 && frames >= worked + settle) {
          if (presses.length >= wanted) end();
          else press(sim);
        }
      }
      return done;
    },
    get done() {
      return done;
    },
    get slices() {
      return slices;
    },
    get frames() {
      return frames;
    },
    presses,
    warmed,
    dispose: end,
  };
}
