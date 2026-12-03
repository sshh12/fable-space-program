/**
 * THE INTAKE OF TILES: what a tile source answers is taken up (inflated, decoded, placed in the cache, its seams
 * reconciled) in SLICES OF A STATED SIZE, with a turn of the event loop given back between two slices (request
 * app-integration-33).
 *
 * Why. A body's resident pyramid is some hundreds of tiles (the Earth's 1,020, the Moon's 510: 99.7 MB of files,
 * 170 MB inflated), and a source that has them answers them all within the same half second (the page's reader of
 * packs from its memory, a dev server from the disk). Each answer used to be taken up where it arrived: about
 * half a millisecond of this thread a tile (inflate 0.31 to 0.41 ms, the delta decode 0.07 to 0.09, the counts
 * 0.07 to 0.08, the seams 0.13 to 0.17 of a height tile; tools/terrain-core/intake-probe.ts), in eight to ten
 * short tasks and forty to fifty promise jobs a tile, one behind the other with no pause: 95 % of the thread for
 * 0.7 s, in which a chain of immediates beside the load got ten turns and the browser drew a frame every tenth of
 * a second (run m4 of app-integration-1: nine consecutive frames of 33 to 117 ms, no task of 50 ms among them).
 * No single task was long; there were thousands, queued ahead of every frame.
 *
 * How. An answer that arrives only WAITS here (`enter`: no work in the task it arrived in). A slice admits the
 * arrivals that wait, in the order they came, up to `sliceBytes` of decoded samples (always one at least); they
 * are taken up together; when the last of them has left (`leave`), a turn of the event loop is asked for
 * (`YieldTurn`: a real task boundary, never a promise job) and the next slice begins in it. So between two turns
 * that a frame, an input event or another task can use lies the work of ONE slice at most, however many answers
 * arrived at once, and the first slice begins in a task of its own too.
 *
 * What it does not change: which tiles a request reads and when it asks for them (every ask of a request still
 * leaves in the call that made it: a reader of packs merges the neighbouring ranges of one turn), what a tile
 * holds once it is resident, and the cache's decisions (taken in the call, before any answer). The order in which
 * tiles become resident was never part of an answer (the seams' canonical values are a function of the files).
 */
import { HEIGHT_TILE_STORED } from '../core/geo/tileCodec';

/** A turn of the event loop given back: resolves in a LATER TASK (after the I/O, the input and the frame that were due), never in the same run of promise jobs. */
export type YieldTurn = () => Promise<void>;

/** Bytes of a height tile's decoded samples: 259 x 259 counts of two bytes, 134,162 B. */
const HEIGHT_TILE_BYTES = HEIGHT_TILE_STORED * HEIGHT_TILE_STORED * 2;

/**
 * THE SIZE OF A SLICE where the inflate runs on the thread that asks for it (a browser's page and its workers),
 * bytes of decoded samples: two height tiles (268,324 B: about a millisecond of the thread with their seams), or
 * four tiles of a land-cover layer (65,536 B each).
 */
export const INTAKE_SLICE_BYTES = 2 * HEIGHT_TILE_BYTES;

/**
 * The size of a slice in Node, where `DecompressionStream` inflates on the thread pool and a slice's width is
 * also how many tiles inflate at once: sixteen height tiles (2,146,592 B; some 6 ms of the thread between two
 * turns, in tasks of a tile each). The creation of the default provider over the files, the median of five in
 * turn (tools/terrain-core/intake-probe.ts --creation, 2026-12-03, beside other builders' runs): 624 ms with
 * everything taken up as it waits (as before the intake), 595 ms at sixty-four, 588 ms at sixteen, 694 ms at
 * four, 809 ms at two.
 */
export const INTAKE_SLICE_BYTES_NODE = 16 * HEIGHT_TILE_BYTES;

/** What the intake has done so far (`TerrainDiagnostics.intake`). */
export interface IntakeStats {
  /** The bound of a slice, bytes of decoded samples. */
  sliceBytes: number;
  /** Slices begun, each in a turn of its own: the turns given back. */
  slices: number;
  /** Arrivals taken up, and their decoded bytes. */
  tiles: number;
  bytes: number;
  /** The most that one slice took up (the longest run of work between two turns), in tiles and in decoded bytes. */
  longestSliceTiles: number;
  longestSliceBytes: number;
  /** Arrivals that wait for a slice now, and those of the open slice that are being taken up. */
  waiting: number;
  open: number;
}

/** The receiving port of a message channel, as far as it is used here (`ref` and `unref`: Node's ports alone have them). */
interface TurnPort {
  onmessage: ((ev: unknown) => void) | null;
  ref?(): void;
  unref?(): void;
}

/** What a context offers for a turn: its message channel (a page, a worker and Node each have one). */
export interface TurnScope {
  MessageChannel?: new () => { port1: TurnPort; port2: { postMessage(message: unknown): void } };
}

interface ContextTurn {
  yieldTurn: YieldTurn;
  sliceBytes: number;
}

/** One channel a context, shared by every intake in it (the turns are given in the order they were asked for). */
const turnsOf = new WeakMap<object, ContextTurn>();

/**
 * THE TURN OF A CONTEXT: a message posted to a channel of the intake's own. Not a timer and not a clock (nothing
 * here is a function of time; what a load answers does not depend on when its turns come): the one way to end a
 * task that a page, a worker and Node all have. A browser runs the posted message in the order of posting with
 * everything else, so a frame that was due when the slice ended is drawn first; there is no clamp to 4 ms as a
 * nested timer has and no pause in a hidden page; Node delivers it in a later turn of its loop, after the
 * immediates and the timers that were due.
 *
 * Node: a port with a listener keeps the process alive, so the port is held (`ref`) only while a turn is due.
 */
function turnOf(scope: TurnScope): ContextTurn {
  let t = turnsOf.get(scope);
  if (t) return t;
  if (!scope.MessageChannel) throw new Error('terrain intake: this context has no MessageChannel to end a task with; hand a turn in (TerrainProviderOptions.yieldTurn)');
  const { port1, port2 } = new scope.MessageChannel();
  // the turns asked for, in their order: a message each
  const due: (() => void)[] = [];
  port1.onmessage = () => {
    const next = due.shift();
    if (due.length === 0) port1.unref?.();
    next?.();
  };
  port1.unref?.();
  t = {
    yieldTurn: () =>
      new Promise<void>((resolve) => {
        if (due.push(resolve) === 1) port1.ref?.();
        port2.postMessage(0);
      }),
    // (a port that can be let go of is Node's)
    sliceBytes: typeof port1.unref === 'function' ? INTAKE_SLICE_BYTES_NODE : INTAKE_SLICE_BYTES,
  };
  turnsOf.set(scope, t);
  return t;
}

/** The turn of the context this module runs in (`scope`: the global scope, or a test's). */
export function defaultYieldTurn(scope: TurnScope = globalThis as unknown as TurnScope): YieldTurn {
  return turnOf(scope).yieldTurn;
}

/** The slice of the context this module runs in: `INTAKE_SLICE_BYTES_NODE` in Node, `INTAKE_SLICE_BYTES` on a page and in a worker. */
export function defaultSliceBytes(scope: TurnScope = globalThis as unknown as TurnScope): number {
  return turnOf(scope).sliceBytes;
}

export class TileIntake {
  /** Arrivals that wait for a slice, in the order they came (from `head`). */
  private waiting: { bytes: number; go: () => void }[] = [];
  private head = 0;
  /** Arrivals of the open slice that have not left yet. */
  private open = 0;
  /** A turn was asked for and has not come yet. */
  private turning = false;
  private slices = 0;
  private tiles = 0;
  private bytes = 0;
  private longestSliceTiles = 0;
  private longestSliceBytes = 0;

  constructor(
    private readonly yieldTurn: YieldTurn = defaultYieldTurn(),
    readonly sliceBytes: number = defaultSliceBytes(),
  ) {}

  /**
   * An arrival of `bytes` decoded bytes waits for its slice: the promise resolves inside it. The caller takes the
   * arrival up then and says `leave()` when it is done with it (also when it failed or was no longer wanted).
   */
  enter(bytes: number): Promise<void> {
    return new Promise<void>((go) => {
      this.waiting.push({ bytes, go });
      this.next();
    });
  }

  /** An arrival of the open slice was taken up; after the last one the next slice gets its turn. */
  leave(): void {
    if (--this.open === 0) this.next();
  }

  stats(): IntakeStats {
    return {
      sliceBytes: this.sliceBytes,
      slices: this.slices,
      tiles: this.tiles,
      bytes: this.bytes,
      longestSliceTiles: this.longestSliceTiles,
      longestSliceBytes: this.longestSliceBytes,
      waiting: this.waiting.length - this.head,
      open: this.open,
    };
  }

  /** Ask for the turn of the next slice, unless one is open or asked for, or nothing waits. */
  private next(): void {
    if (this.turning || this.open > 0 || this.head === this.waiting.length) return;
    this.turning = true;
    void this.yieldTurn().then(() => {
      this.turning = false;
      this.slice();
    });
  }

  /** Admit the arrivals that wait, in their order, up to the slice's bound (one at least). */
  private slice(): void {
    let tiles = 0;
    let bytes = 0;
    while (this.head < this.waiting.length) {
      const w = this.waiting[this.head]!;
      if (tiles > 0 && bytes + w.bytes > this.sliceBytes) break;
      this.head++;
      tiles++;
      bytes += w.bytes;
      this.open++;
      w.go();
    }
    if (this.head === this.waiting.length) {
      this.waiting = [];
      this.head = 0;
    }
    this.slices++;
    this.tiles += tiles;
    this.bytes += bytes;
    if (tiles > this.longestSliceTiles) this.longestSliceTiles = tiles;
    if (bytes > this.longestSliceBytes) this.longestSliceBytes = bytes;
  }
}
