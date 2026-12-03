/**
 * THE SHARD HOST, the process's side (docs/ARCHITECTURE.md 16.1): it starts a worker isolate ON DEMAND, hands it
 * what it is told in batches (one per flush interval, `LINK_FLUSH_MS`), and passes on what the isolate says.
 * One isolate is what this builder's slice runs; the second isolate of stage 0, migration between isolates and
 * the recovery of a dead one are named in docs/handoff/server-persistence.md.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MessageChannel, Worker } from 'node:worker_threads';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import type { FromShard, ToShard } from '../link/messages';
import { portLink, type LinkEnd } from '../link/port';
import { ISLAND_KIND, ISOLATE_KIND } from './entry';
import { lobbyRules, type IslandIsolateInit, type IsolateInit } from './isolate';
import { DirectoryThread, splitMemory } from './split';

export interface ShardHostOptions {
  init: Omit<IsolateInit, 'kind'>;
  flushMs: number;
  /** The isolate's old-generation heap limit, MB (a worker isolate's budget is 200 MB plus what it holds of islands; 16.2). */
  heapLimitMb: number;
  onMessage: (message: FromShard) => void;
  /** The isolate ended (its exit code; an operator's fault command, an error). */
  onExit: (code: number) => void;
  /** The process's side of the link is timed (the main thread's time in the link's containers: `../meter.ts`). */
  timed?: (section: 'link.pack' | 'link.unpack', ms: number) => void;
}

export class ShardHost {
  private worker: Worker | null = null;
  private link: LinkEnd<FromShard, ToShard> | null = null;
  private queue: ToShard[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly opts: ShardHostOptions) {}

  get running(): boolean {
    return this.worker !== null;
  }

  get stats(): LinkEnd<FromShard, ToShard>['stats'] | null {
    return this.link?.stats ?? null;
  }

  start(): void {
    if (this.worker) return;
    // One bundle in the image and on the stack (`main.mjs`: a worker runs the same file); the sources under tsx otherwise.
    const self = fileURLToPath(import.meta.url);
    const bundled = !self.endsWith('.ts');
    const file = bundled ? self : path.join(path.dirname(self), 'entry.ts');
    const worker = new Worker(file, {
      workerData: { ...this.opts.init, kind: ISOLATE_KIND } satisfies IsolateInit,
      execArgv: bundled ? [] : ['--import', 'tsx'],
      resourceLimits: { maxOldGenerationSizeMb: this.opts.heapLimitMb },
    });
    this.worker = worker;
    const link = portLink<FromShard, ToShard>(worker, this.opts.timed);
    this.link = link;
    link.onBatch((messages) => {
      for (const m of messages) this.opts.onMessage(m);
    });
    worker.on('error', (e) => this.opts.onMessage({ t: 'fatal', error: e.message }));
    worker.on('exit', (code) => {
      if (this.worker !== worker) return;
      this.worker = null;
      this.link = null;
      this.opts.onExit(code);
    });
  }

  /** Something for the shard: it leaves with the next batch. `now`: the batch leaves at once (a start, a freeze). */
  send(message: ToShard, now = false): void {
    this.queue.push(message);
    if (now) this.flush();
    else if (this.timer === null) this.timer = setTimeout(() => this.flush(), this.opts.flushMs);
  }

  flush(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (this.queue.length === 0 || !this.link) return;
    const batch = this.queue;
    this.queue = [];
    this.link.send(batch);
  }

  /** End the isolate without a word (the operator's fault command; the end of a drain). */
  async terminate(): Promise<void> {
    const w = this.worker;
    this.worker = null;
    this.link = null;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
    if (w) await w.terminate();
  }
}

/** What the process holds of its shard, whichever shape it has: one isolate with the universe in it (`ShardHost`), or the universe here and the islands in a worker (`SplitShardHost`). */
export interface ShardLike {
  readonly running: boolean;
  /** What the shape counts of its own traffic, for the operator's page. */
  readonly stats: Record<string, number> | null;
  start(): void;
  send(message: ToShard, now?: boolean): void;
  flush(): void;
  terminate(): Promise<void>;
}

export interface SplitShardHostOptions {
  init: Omit<IsolateInit, 'kind'>;
  /** The worker isolate's old-generation heap limit, MB. */
  heapLimitMb: number;
  onMessage: (message: FromShard) => void;
  /** The worker isolate ended (its exit code). */
  onExit: (code: number) => void;
  /** The main thread's time answering the worker: the exchanges of its host's mirror and the calls of the door (`../meter.ts`). */
  timed?: (section: 'seam.exchange' | 'seam.door', ms: number) => void;
}

/**
 * THE SHARD ON TWO THREADS, the process's side (the directory seam's stage 5; `./split.ts`): THE ONE `Universe` ON
 * THIS THREAD (`DirectoryThread`: the directory's half of the shard, the join of every session's stream, the
 * batches handed to the writer without a link) and its islands in ONE worker isolate (`IslandThread`), started on
 * demand. This thread drives the passes: it hands the worker what arrived, answers its calls, and sleeps to the
 * boundary the worker names (an idle universe to its earliest timer; an arrival wakes it).
 *
 * The definition library is loaded here as well (the universe reads it: the pads, the bodies, the rules); the
 * terrain authority is the worker's alone.
 */
export class SplitShardHost implements ShardLike {
  private worker: Worker | null = null;
  private thread: DirectoryThread | null = null;
  /** What was sent before the directory's thread stood (the library is read first). */
  private early: ToShard[] = [];
  private wake: (() => void) | null = null;

  constructor(private readonly opts: SplitShardHostOptions) {}

  get running(): boolean {
    return this.worker !== null;
  }

  get stats(): Record<string, number> | null {
    return this.thread ? { ...this.thread.count } : null;
  }

  start(): void {
    if (this.worker) return;
    const init = this.opts.init;
    const log = (event: string, fields?: Record<string, unknown>): void => void process.stdout.write(`${JSON.stringify({ t: new Date().toISOString(), level: 'info', event, role: init.name, thread: 'isolate', ...fields })}\n`);
    const fatal = (e: unknown): void => this.opts.onMessage({ t: 'fatal', error: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) });
    // One bundle in the image and on the stack (`main.mjs`: a worker runs the same file); the sources under tsx otherwise.
    const self = fileURLToPath(import.meta.url);
    const bundled = !self.endsWith('.ts');
    const file = bundled ? self : path.join(path.dirname(self), 'entry.ts');
    let lobby: IslandIsolateInit['lobby'];
    try {
      lobby = lobbyRules(init, log);
    } catch (e) {
      fatal(e);
      return;
    }
    const { port1, port2 } = new MessageChannel();
    const memory = splitMemory();
    const worker = new Worker(file, {
      workerData: { ...init, kind: ISLAND_KIND, port: port2, memory, lobby } satisfies IslandIsolateInit,
      transferList: [port2],
      execArgv: bundled ? [] : ['--import', 'tsx'],
      resourceLimits: { maxOldGenerationSizeMb: this.opts.heapLimitMb },
    });
    this.worker = worker;
    worker.on('error', (e) => fatal(e));
    worker.on('exit', (code) => {
      if (this.worker !== worker) return;
      this.worker = null;
      const thread = this.thread;
      this.thread = null;
      thread?.fail(new Error(`the shard's isolate ended (exit code ${code})`));
      this.opts.onExit(code);
    });
    void (async () => {
      const defs = await loadDefs(fsDefSource(path.resolve(init.defsDir)));
      if (this.worker !== worker) return;
      const thread = new DirectoryThread({
        defs,
        settings: { ...lobby, epochTick: init.epochTick, shipsEveryS: init.shipsEveryS },
        now: () => performance.now(),
        wall: () => Date.now(),
        send: (messages) => {
          for (const m of messages) this.opts.onMessage(m);
        },
        log,
        port: port1,
        memory,
        alive: () => this.worker === worker,
        onFatal: (error) => {
          if (this.thread === thread) this.opts.onMessage({ t: 'fatal', error });
        },
        ...(this.opts.timed ? { timed: this.opts.timed } : {}),
      });
      this.thread = thread;
      thread.onWake = () => this.wake?.();
      thread.receive(this.early.splice(0));
      await this.loop(thread);
    })().catch(fatal);
  }

  /** The passes, one after another: the next at the boundary the pass before named, at once when it is behind, and when something arrives for a shard that sleeps on its timer. */
  private async loop(thread: DirectoryThread): Promise<void> {
    while (this.thread === thread) {
      let wait: number;
      try {
        wait = await thread.pass();
      } catch (e) {
        // (The worker is gone or its pass failed: `onFatal` and `onExit` have said so.)
        if (this.thread === thread) this.opts.onMessage({ t: 'fatal', error: e instanceof Error ? e.message : String(e) });
        return;
      }
      if (wait <= 0) {
        // (Behind its boundary: the next pass at once, after whatever arrived meanwhile is taken in.)
        await new Promise<void>((resolve) => setImmediate(resolve));
        continue;
      }
      await new Promise<void>((resolve) => {
        const timer = Number.isFinite(wait) ? setTimeout(done, wait) : null;
        const self = this;
        function done(): void {
          if (timer !== null) clearTimeout(timer);
          self.wake = null;
          resolve();
        }
        // Something arrived: an idle shard carries it out at once; a running one at its next boundary.
        this.wake = thread.idle || !Number.isFinite(wait) ? done : null;
      });
    }
  }

  /** Something for the shard: carried out by its next pass (`now` changes nothing here: there is no link to batch for). */
  send(message: ToShard): void {
    if (this.thread) this.thread.receive([message]);
    else this.early.push(message);
  }

  flush(): void {
    // (Nothing waits on a link: what was sent is in the directory's inbox already.)
  }

  /** End the isolate without a word (the end of a drain). */
  async terminate(): Promise<void> {
    const w = this.worker;
    const thread = this.thread;
    this.worker = null;
    this.thread = null;
    this.early = [];
    this.wake?.();
    // (A pass that is under way ends with it: nothing waits for a worker that is told to go.)
    thread?.fail(new Error('the shard was ended'));
    if (w) await w.terminate();
  }
}
