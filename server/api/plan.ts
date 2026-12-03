/**
 * THE PLANNING ENDPOINT'S HANDLER (docs/ARCHITECTURE.md 6.3; `POST /api/plan`, `./api.ts`): the pure planning
 * functions the client's providers call, cached per vessel and target revision. NO PLANNING IS HERE: this file
 * is the cache around five functions it is handed (`PlanFunctions`: the request revived from JSON, its shape
 * checked, its key, its computation, the answer's JSON), and what it answers is what the client's own in-process
 * handler answers for the same text, to the byte.
 *
 * WHERE THE FUNCTIONS COME FROM. They are pure and belong in src/sim/nav (the lead's decision on request
 * lead-17); today they stand in src/client/planning, which server/ may not import, and their move is request
 * netcode-client-4. Until it is in, no process makes a `PlanCache` and the route answers 404.
 *
 * THE SCOPE (`handle(body, scope)`): the key names REVISIONS and the states arrive in the request, so answers of
 * two callers that must not share them are kept apart by the scope the route passes (the caller's account).
 */

/** The pure half, as src/sim/nav will export it (`planRequest.ts`, `planCompute.ts`). */
export interface PlanFunctions<System, Request, Result> {
  /** The request from parsed JSON (numbers that JSON cannot carry are strings in it). */
  revive(parsed: unknown): Request;
  /** A sentence when what a stranger sent is not a request; null when it is one. */
  problem(system: System, request: unknown): string | null;
  /** The call, the vessel and its revision, the target and its revision, the call's own arguments. */
  key(request: Request): string;
  compute(system: System, request: Request): Result;
  /** Whether an answer that is kept still answers the request (the next approaches, once the first has passed, do not). */
  stillAnswers(result: Result, request: Request): boolean;
  encode(value: unknown): string;
}

export interface PlanCacheStats {
  requests: number;
  hits: number;
  refused: number;
  entries: number;
  /** Milliseconds in the computations that were made, in all, and the longest. */
  computeMs: number;
  computeMaxMs: number;
}

export class PlanCache<System, Request, Result> {
  private readonly kept = new Map<string, Result>();
  private readonly counts = { requests: 0, hits: 0, refused: 0, computeMs: 0, computeMaxMs: 0 };

  constructor(
    private readonly fn: PlanFunctions<System, Request, Result>,
    private readonly system: System,
    private readonly now: () => number,
    /** How many answers are kept (the least recently used goes first). */
    private readonly capacity = 4096,
  ) {}

  /** A plan request's JSON text -> the status and the answer's JSON text. */
  handle(body: string, scope: string): { status: number; body: string } {
    this.counts.requests++;
    try {
      const request = this.fn.revive(JSON.parse(body));
      const problem = this.fn.problem(this.system, request);
      if (problem !== null) {
        const e = new Error(`planning: ${problem}`);
        e.name = 'PlanningRequestError';
        throw e;
      }
      const key = `${scope}|${this.fn.key(request)}`;
      const held = this.kept.get(key);
      if (held !== undefined && this.fn.stillAnswers(held, request)) {
        this.counts.hits++;
        // (Most recently used last: the oldest entry is the first key of the map.)
        this.kept.delete(key);
        this.kept.set(key, held);
        return { status: 200, body: this.fn.encode({ ok: true, result: held, computeMs: 0, cached: true }) };
      }
      const t0 = this.now();
      const result = this.fn.compute(this.system, request);
      const computeMs = this.now() - t0;
      this.counts.computeMs += computeMs;
      if (computeMs > this.counts.computeMaxMs) this.counts.computeMaxMs = computeMs;
      this.kept.delete(key);
      this.kept.set(key, result);
      while (this.kept.size > this.capacity) this.kept.delete(this.kept.keys().next().value!);
      return { status: 200, body: this.fn.encode({ ok: true, result, computeMs, cached: false }) };
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      this.counts.refused++;
      return { status: 400, body: this.fn.encode({ ok: false, error: { name: err.name, message: err.message } }) };
    }
  }

  stats(): PlanCacheStats {
    return { ...this.counts, entries: this.kept.size };
  }
}
