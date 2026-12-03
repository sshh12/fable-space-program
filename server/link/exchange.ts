/**
 * THE BLOCKING EXCHANGE (docs/ARCHITECTURE.md 16.1; the directory seam's transport contract, stage 5:
 * docs/handoff/universe-directory.md 0.000000000000000.A, items 3 and 4). A worker isolate that steps islands
 * reaches the directory on the process's main thread through CALLS IT WAITS FOR: the caller posts its request,
 * sleeps on a cell of shared memory (`Atomics.wait`) and takes the answer off its port without an event-loop
 * turn (`receiveMessageOnPort`). Nothing of the caller moves meanwhile: the barrier is the call (K = 0).
 *
 * BOTH ENDS ARE THE SAME THING (`SyncDuplex`): either may call, and an end that waits for an answer SERVES THE
 * CALLS OF THE OTHER while it waits (the directory asks a host for its part of a batch at the head of a flush
 * the host's own exchange caused: `HostAsk`; a host answers by more calls of its own). Calls nest strictly; a
 * note (`post`) is one-way, waits for nothing, and one that arrives inside a wait is delivered when the
 * outermost wait has ended, in order.
 *
 * The two cells are counts of what was posted towards each end: an end reads its count, looks at its port, and
 * sleeps only while the count stands where it read it, so a post between the look and the sleep wakes it.
 * NO TIMEOUT DECIDES ANYTHING OF THE GAME: `giveUpMs` is how long an end waits for a peer that says nothing
 * before it asks `alive` (a terminated isolate answers no call); a peer that is alive is waited for.
 */
import { receiveMessageOnPort, type MessagePort, type TransferListItem } from 'node:worker_threads';

type Wire = { k: 'c'; id: number; body: unknown } | { k: 'r'; id: number; body: unknown; error?: string } | { k: 'n'; body: unknown };

/** The peer of a blocking exchange ended before it answered. */
export class PeerGone extends Error {
  constructor(what: string) {
    super(`the peer of a blocking exchange is gone (${what})`);
  }
}

export interface DuplexOptions {
  port: MessagePort;
  /** Two counts on shared memory (`exchangeCells`). */
  cells: Int32Array;
  /** Which of the two is this end's: 0 the directory's side, 1 the worker's. */
  end: 0 | 1;
  /** A call of the other end: answered before anything else of this end moves. */
  onCall: (body: unknown) => unknown;
  /** A note of the other end. */
  onNote: (body: unknown) => void;
  /** How long a wait sleeps before it asks `alive`, ms (default 250), and whether the peer still lives (default: it does). */
  giveUpMs?: number;
  alive?: () => boolean;
  /** Told the microseconds of every call this end made, from the post to the answer (a measure). */
  timed?: (us: number) => void;
}

/** The shared memory of one exchange: two counts. */
export function exchangeCells(): Int32Array {
  return new Int32Array(new SharedArrayBuffer(8));
}

export class SyncDuplex {
  private readonly port: MessagePort;
  private readonly cells: Int32Array;
  private readonly mine: 0 | 1;
  private readonly theirs: 0 | 1;
  private nextId = 0;
  private depth = 0;
  private deferred: unknown[] = [];
  private closed = false;
  readonly count = { calls: 0, served: 0, notesIn: 0, notesOut: 0, sleeps: 0 };

  constructor(private readonly o: DuplexOptions) {
    this.port = o.port;
    this.cells = o.cells;
    this.mine = o.end;
    this.theirs = o.end === 0 ? 1 : 0;
    this.port.on('message', (m: Wire) => this.arrived(m));
  }

  private send(m: Wire, transfer?: readonly TransferListItem[]): void {
    this.port.postMessage(m, transfer as TransferListItem[] | undefined);
    Atomics.add(this.cells, this.theirs, 1);
    Atomics.notify(this.cells, this.theirs);
  }

  private serve(m: Extract<Wire, { k: 'c' }>): void {
    this.count.served++;
    let body: unknown;
    try {
      body = this.o.onCall(m.body);
    } catch (e) {
      this.send({ k: 'r', id: m.id, body: null, error: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) });
      return;
    }
    // (An answer is COPIED: what a directory answers with may be its own record's bytes.)
    this.send({ k: 'r', id: m.id, body });
  }

  /** What arrived while this end was in its event loop. */
  private arrived(m: Wire): void {
    if (this.closed) return;
    if (m.k === 'c') this.serve(m);
    else if (m.k === 'n') {
      this.count.notesIn++;
      this.o.onNote(m.body);
    }
    // (An answer outside a wait: its call gave up on a peer it took for gone. Dropped.)
  }

  /**
   * ONE BLOCKING CALL: the answer is there when this returns. `transfer`: buffers handed over, not copied.
   * `deadlineMs`: how long a peer that says nothing is waited for before it is taken for gone (`PeerGone`): for
   * the directory's thread, which cannot hear of an isolate's end while it waits (15.4: the missing heartbeat).
   * Absent: for ever (an isolate waits for its directory however late it is: the contract's item 4).
   */
  call(body: unknown, transfer?: readonly TransferListItem[], deadlineMs?: number): unknown {
    if (this.closed) throw new PeerGone('closed');
    const id = ++this.nextId;
    const t0 = this.o.timed || deadlineMs !== undefined ? performance.now() : 0;
    this.count.calls++;
    this.send({ k: 'c', id, body }, transfer);
    this.depth++;
    try {
      for (;;) {
        const seen = Atomics.load(this.cells, this.mine);
        const got = receiveMessageOnPort(this.port);
        if (got === undefined) {
          this.count.sleeps++;
          const slice = this.o.giveUpMs ?? 250;
          if (Atomics.wait(this.cells, this.mine, seen, deadlineMs === undefined ? slice : Math.min(slice, deadlineMs)) === 'timed-out') {
            if (this.o.alive && !this.o.alive()) throw new PeerGone('it answers no call');
            if (deadlineMs !== undefined && performance.now() - t0 >= deadlineMs) throw new PeerGone(`no answer in ${deadlineMs} ms`);
          }
          continue;
        }
        const m = got.message as Wire;
        if (m.k === 'c') this.serve(m);
        else if (m.k === 'n') this.deferred.push(m.body);
        else if (m.id === id) {
          if (m.error !== undefined) throw new Error(`the other end of a blocking exchange threw: ${m.error}`);
          this.o.timed?.((performance.now() - t0) * 1000);
          return m.body;
        }
        // (An answer to a call that gave up: dropped.)
      }
    } finally {
      this.depth--;
      if (this.depth === 0 && this.deferred.length > 0) {
        const notes = this.deferred;
        this.deferred = [];
        // (When the outermost call has its answer, before anything that arrives later is looked at: the notes of
        // one end reach the other in the order they were posted. A handler of notes therefore only takes note.)
        for (const n of notes) {
          if (this.closed) break;
          this.count.notesIn++;
          this.o.onNote(n);
        }
      }
    }
  }

  /** A note: one way, waited for by nobody. */
  post(body: unknown, transfer?: readonly TransferListItem[]): void {
    if (this.closed) return;
    this.count.notesOut++;
    this.send({ k: 'n', body }, transfer);
  }

  close(): void {
    this.closed = true;
    this.port.close();
  }
}

/**
 * The buffer of bytes that are HANDED OVER rather than copied, when the array owns its whole buffer (a view of
 * a larger or a shared buffer is copied): for bytes their sender holds nowhere else and never reads again (an
 * island's checkpoint, an island that migrates). Anything a sender may still hold is copied: a handed-over
 * buffer is empty where it came from.
 */
export function handedOver(bytes: Uint8Array | null | undefined, out: ArrayBuffer[] = []): ArrayBuffer[] {
  if (bytes && bytes.buffer instanceof ArrayBuffer && bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength && bytes.byteLength > 0 && !out.includes(bytes.buffer)) out.push(bytes.buffer);
  return out;
}

/**
 * UP-TIME AND WALL TIME ON SHARED MEMORY (the transport contract, item 5: "the same up-time and wall time as the
 * directory's, a shared base, never a clock of the worker's own start"). The thread the directory stands on
 * sets both; every isolate reads the same two numbers. They stand for the length of a pass.
 */
export class SharedTime {
  private readonly cells: Float64Array;

  constructor(readonly memory: SharedArrayBuffer = new SharedArrayBuffer(16)) {
    this.cells = new Float64Array(memory);
  }

  set(upMs: number, wallMs: number): void {
    this.cells[0] = upMs;
    this.cells[1] = wallMs;
  }

  upMs(): number {
    return this.cells[0]!;
  }

  wallMs(): number {
    return this.cells[1]!;
  }
}
