/**
 * THE API ROLE'S PUBLIC ROUTES (docs/ARCHITECTURE.md 16.1, 25, 26): the account (create, recover, renew the
 * recovery code, rename, delete) and the lobby list. JSON; every answer `Cache-Control: no-store`. No e-mail
 * anywhere: an account is a callsign and a device key, and what proves an account outside a session is its
 * device key's signature over a sentence that names the act (`renew:`, `rename:`, `delete:`).
 *
 * THE ANONYMOUS API ROUTES HAVE A DAILY BYTE BUDGET AND A PER-ADDRESS WINDOW (16.2: 1 GB a day at stage 0); a
 * request with the token of a live session is served outside both. Account creation and recovery attempts are
 * limited per address and hour besides (`Accounts`). The module speaks in plain values, like the publisher.
 */
import type { LobbySummary } from '@/core/contracts/net';
import type { Accounts } from '../gate/identity';
import { AddressWindow, DayBudget, TokenRate } from '../pub/budget';
import { PREFLIGHT } from '../pub/publisher';

export interface ApiSettings {
  bytesPerDay: number;
  perAddressBytes: number;
  perAddressWindowS: number;
  /** Requests a second ONE live session's token is served after a burst of `tokenBurst` (2 and 10); beyond, 429 (review 1, finding 9). */
  tokenRequestsPerS: number;
  tokenBurst: number;
}

export interface ApiDeps {
  settings: ApiSettings;
  now: () => number;
  accounts: Accounts;
  /** Whether this process is the directory's writer now (an account is a write of the directory). */
  open: () => boolean;
  /** The lobby list; null while the directory cannot be asked. */
  lobbies: () => Promise<LobbySummary[] | null>;
  liveSession: (token: string) => boolean;
  /** Bytes that left: to an anonymous request (the egress route `api`) or to a live session's (`api.session`). */
  sent: (bytes: number, address: string, anonymous: boolean) => void;
}

export interface ApiRequest {
  method: string;
  path: string;
  /** The body as JSON, read by the role (at most 4 kB); undefined when it was none or not JSON. */
  body: unknown;
  authorization: string | null;
  address: string;
}

export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array;
}

const ROUTES: Record<string, 'GET' | 'POST'> = { '/api/account': 'POST', '/api/recover': 'POST', '/api/recovery/renew': 'POST', '/api/account/rename': 'POST', '/api/account/delete': 'POST', '/api/lobbies': 'GET', '/api/challenge': 'GET' };
const bytesOf = (base64: unknown): Uint8Array | null => (typeof base64 === 'string' && /^[A-Za-z0-9+/_-]+=*$/.test(base64) ? new Uint8Array(Buffer.from(base64, 'base64')) : null);

export class Api {
  readonly day: DayBudget;
  readonly addresses: AddressWindow;
  readonly stats = { requests: 0, served: 0, servedSession: 0, refusedBytes: 0, refusedAddress: 0, refusedToken: 0, bytes: 0 };
  readonly tokens: TokenRate;

  constructor(private readonly deps: ApiDeps) {
    this.day = new DayBudget(deps.settings.bytesPerDay, deps.now);
    this.addresses = new AddressWindow(deps.settings.perAddressBytes, deps.settings.perAddressWindowS, deps.now);
    this.tokens = new TokenRate(deps.settings.tokenRequestsPerS, deps.settings.tokenBurst, deps.now);
  }

  private answer(status: number, value: unknown, address: string, anonymous: boolean, retryAfterS?: number): ApiResponse {
    const body = Buffer.from(JSON.stringify(value));
    const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After', 'Content-Length': String(body.length) };
    if (retryAfterS !== undefined) headers['Retry-After'] = String(retryAfterS);
    this.stats.bytes += body.length;
    if (anonymous && status !== 429) {
      this.day.add(body.length);
      this.addresses.add(address, body.length);
    }
    this.deps.sent(body.length, address, anonymous);
    return { status, headers, body };
  }

  /** A request for one of the API's public routes; null for a path that is not one of them. */
  async handle(req: ApiRequest): Promise<ApiResponse | null> {
    const method = ROUTES[req.path];
    if (method === undefined) return null;
    if (req.method === 'OPTIONS') return { status: 204, headers: PREFLIGHT, body: new Uint8Array(0) };
    const d = this.deps;
    this.stats.requests++;
    const token = req.authorization !== null && /^Bearer \S+$/.test(req.authorization) ? req.authorization.slice(7) : null;
    const session = token !== null && d.liveSession(token);
    const anonymous = !session;
    const refuse = (r: { status: number; reason: string; retryAfterS?: number }): ApiResponse =>
      r.status === 429 ? this.answer(429, { error: r.reason, retryAfterS: r.retryAfterS ?? 60 }, req.address, anonymous, r.retryAfterS ?? 60) : this.answer(r.status, { error: r.reason }, req.address, anonymous);
    if (req.method !== method) return refuse({ status: 405, reason: `${req.path} takes ${method}` });
    // (A live session's token is outside the anonymous budgets, not outside every budget: its own rate.)
    if (session && !this.tokens.take(token!)) {
      this.stats.refusedToken++;
      return refuse({ status: 429, reason: 'Too many requests with this session', retryAfterS: 1 });
    }
    if (anonymous) {
      if (!this.day.open) {
        this.stats.refusedBytes++;
        this.day.refuse();
        return refuse({ status: 429, reason: 'The anonymous API routes of today are spent', retryAfterS: Math.min(this.day.secondsToReset(), 3600) });
      }
      if (!this.addresses.open(req.address)) {
        this.stats.refusedAddress++;
        this.addresses.refuse();
        return refuse({ status: 429, reason: 'Too many requests from this address', retryAfterS: 60 });
      }
    }
    const served = (status: number, value: unknown): ApiResponse => {
      this.stats.served++;
      if (session) this.stats.servedSession++;
      return this.answer(status, value, req.address, anonymous);
    };
    if (req.path === '/api/lobbies') {
      const lobbies = await d.lobbies();
      return lobbies ? served(200, { lobbies }) : refuse({ status: 503, reason: 'standby' });
    }
    if (!d.open()) return refuse({ status: 503, reason: 'standby' });
    // A nonce for one proof (renew, rename, delete): this server's, spent when it is presented, good for two minutes.
    if (req.path === '/api/challenge') return served(200, d.accounts.challenges.issue(d.now()));
    const body = (typeof req.body === 'object' && req.body !== null ? req.body : null) as Record<string, unknown> | null;
    if (body === null) return refuse({ status: 400, reason: 'The request is not JSON' });
    const now = d.now();
    switch (req.path) {
      case '/api/account': {
        const key = bytesOf(body.publicKey);
        if (typeof body.callsign !== 'string' || key === null) return refuse({ status: 400, reason: 'callsign and publicKey (base64) are needed' });
        const r = await d.accounts.create(body.callsign, key, req.address, now);
        return r.ok ? served(201, { accountId: r.accountId, callsign: r.callsign, recoveryCode: r.recoveryCode }) : refuse(r);
      }
      case '/api/recover': {
        const key = bytesOf(body.publicKey);
        if (typeof body.code !== 'string' || body.code.length > 64 || key === null) return refuse({ status: 400, reason: 'code and publicKey (base64) are needed' });
        const r = await d.accounts.recover(body.code, key, req.address, now);
        return r.ok ? served(200, { accountId: r.accountId, callsign: r.callsign, recoveryCode: r.recoveryCode }) : refuse(r);
      }
      // (THE THREE PROOFS: each over a sentence that ends with a nonce of `GET /api/challenge`, spent when presented; review 1, finding 3.)
      case '/api/recovery/renew': {
        const proof = bytesOf(body.proof);
        if (typeof body.accountId !== 'string' || typeof body.nonce !== 'string' || proof === null) return refuse({ status: 400, reason: 'accountId, nonce (of /api/challenge) and proof (base64) are needed' });
        const r = await d.accounts.renew(body.accountId, body.nonce, proof, now);
        return r.ok ? served(200, { recoveryCode: r.recoveryCode }) : refuse(r);
      }
      case '/api/account/rename': {
        const proof = bytesOf(body.proof);
        if (typeof body.accountId !== 'string' || typeof body.callsign !== 'string' || typeof body.nonce !== 'string' || proof === null) return refuse({ status: 400, reason: 'accountId, callsign, nonce (of /api/challenge) and proof (base64) are needed' });
        const r = await d.accounts.rename(body.accountId, body.callsign, body.nonce, proof, now);
        return r.ok ? served(200, { callsign: r.callsign }) : refuse(r);
      }
      default: {
        const proof = bytesOf(body.proof);
        if (typeof body.accountId !== 'string' || typeof body.nonce !== 'string' || proof === null) return refuse({ status: 400, reason: 'accountId, nonce (of /api/challenge) and proof (base64) are needed' });
        const r = await d.accounts.delete(body.accountId, body.nonce, proof, now);
        return r.ok ? served(200, { deleted: true }) : refuse(r);
      }
    }
  }
}
