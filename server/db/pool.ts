/**
 * THE CONNECTIONS OF A DIRECTORY PROCESS, COUNTED (docs/ARCHITECTURE.md 15.3): at most four, each with one
 * purpose: the LEASE session (it holds the advisory lock: when it is gone the lease is gone), the batch WRITER,
 * a READER (the restore, the public documents, /ops) and one SPARE (the API's account routes). `max_connections`
 * is 40 and a rollout overlaps two `game` processes with the dump job and an operator session, so nothing here
 * opens a fifth: a purpose has one connection, opened when it is first asked for, and its users take turns
 * (`use` queues them).
 */
import pg from 'pg';
import { checkedIdent } from './schema';

export type Purpose = 'lease' | 'writer' | 'reader' | 'spare';
export const PURPOSES: readonly Purpose[] = ['lease', 'writer', 'reader', 'spare'];

export interface DbOptions {
  url: string;
  schema: string;
  /** Shown in pg_stat_activity (`application_name`): the role and the instance, never a secret. */
  appName: string;
  /** A connection of `purpose` ended without being closed here (Postgres restarted, the network went). */
  onLost?: (purpose: Purpose, error: Error | null) => void;
}

interface Held {
  client: pg.Client;
  tail: Promise<unknown>;
}

export class Db {
  readonly schema: string;
  private readonly held = new Map<Purpose, Held>();
  private readonly opening = new Map<Purpose, Promise<Held>>();
  private closed = false;
  /** How long a connection attempt may take, ms. (Shortened while a lost database is asked again, 15.4: an attempt that hangs on a server that is not there yet must not outlast the server's start by seconds.) */
  connectTimeoutMs = 5000;

  constructor(private readonly opts: DbOptions) {
    this.schema = checkedIdent(opts.schema, 'the lobby schema');
  }

  /** How many connections this process holds now (the metric the rollout row asserts a peak on). */
  get open(): number {
    return this.held.size + this.opening.size;
  }

  private async connect(purpose: Purpose): Promise<Held> {
    // (TCP keep-alive: a peer that went without a FIN, a platform move of the database's container, is noticed by
    // the kernel instead of never; review 1, finding 1. Until it is, a statement on such a connection WAITS, and
    // the game role's bound on durability freezes the clocks: a wait, never a loss.)
    const client = new pg.Client({ connectionString: this.opts.url, connectionTimeoutMillis: this.connectTimeoutMs, application_name: `${this.opts.appName}:${purpose}`, keepAlive: true, keepAliveInitialDelayMillis: 10_000 });
    const lost = (error: Error | null): void => {
      if (this.held.get(purpose)?.client !== client) return;
      this.held.delete(purpose);
      if (!this.closed) this.opts.onLost?.(purpose, error);
    };
    client.on('error', (e) => lost(e));
    client.on('end', () => lost(null));
    await client.connect();
    // (The schema may not exist yet: the search path names it all the same, and the lease holder creates it.)
    await client.query(`set search_path to ${this.schema}, public`);
    const h: Held = { client, tail: Promise.resolve() };
    return h;
  }

  private async get(purpose: Purpose): Promise<Held> {
    if (this.closed) throw new Error('db: closed');
    const have = this.held.get(purpose);
    if (have) return have;
    let opening = this.opening.get(purpose);
    if (!opening) {
      opening = this.connect(purpose).then(
        (h) => {
          this.opening.delete(purpose);
          if (this.closed) {
            void h.client.end().catch(() => undefined);
            throw new Error('db: closed');
          }
          this.held.set(purpose, h);
          return h;
        },
        (e: unknown) => {
          this.opening.delete(purpose);
          throw e;
        },
      );
      this.opening.set(purpose, opening);
    }
    return opening;
  }

  /** Run `fn` on the one connection of `purpose`, after whoever uses it now. */
  async use<T>(purpose: Purpose, fn: (c: pg.Client) => Promise<T>): Promise<T> {
    const h = await this.get(purpose);
    const run = h.tail.then(
      () => fn(h.client),
      () => fn(h.client),
    );
    h.tail = run.catch(() => undefined);
    return run;
  }

  /** Whether the connection of `purpose` is open now. */
  has(purpose: Purpose): boolean {
    return this.held.has(purpose);
  }

  /** Close the connection of one purpose (it is opened again when next asked for). */
  async drop(purpose: Purpose): Promise<void> {
    const h = this.held.get(purpose);
    if (!h) return;
    this.held.delete(purpose);
    await h.client.end().catch(() => undefined);
  }

  async close(): Promise<void> {
    this.closed = true;
    const all = [...this.held.values()];
    this.held.clear();
    await Promise.all(all.map((h) => h.client.end().catch(() => undefined)));
  }
}
