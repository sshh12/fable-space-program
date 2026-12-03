/**
 * THE OPERATOR SWITCH OFF, AS ON PRODUCTION (brief `server-persistence`, acceptance): bulk provisioning, the fault
 * commands and a lifted admission cap are refused, each with the operator's token given; the process stands.
 * And the admission cap that is in force refuses the session beyond it with `full`.
 *
 * RUN (the stack's launcher sets the switch on; this run turns it off and makes the cap two):
 *   STACK_NAME=fsp-server-persistence NET=1 STACK_GAME_OPERATOR_SWITCH=off STACK_GAME_ADMISSION_CAP=2 npm run stack -- --fresh --rules=default -- npx vitest run tests/net/server/switch.test.ts
 */
import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashLibrary } from '@/core/defs/hash';
import type { StatusDocument } from '@/core/contracts/net';
import { loadLibrary } from '../../../tools/sim/realWorld';
import { WireClient } from './client';
import { ops } from './script';
import { endpoints, servedCommit, sleep, stackState, until } from './stack';

describe('the operator switch off: combined shape, host stack', () => {
  it('bulk provisioning, the fault command and a lifted admission cap are refused; the cap in force refuses the third session with `full`', async () => {
    servedCommit();
    const api = endpoints().api[0]!;
    const headers = { 'content-type': 'application/json', 'x-ops-token': stackState().control!.token };
    await until('the game process active', async () => (await ops()).state === 'active', 60_000, 200);
    const first = (await ops()) as unknown as { instance: string; admission: { cap: number | null; operatorSwitch: boolean } };
    expect(first.admission, 'start the stack with STACK_GAME_OPERATOR_SWITCH=off STACK_GAME_ADMISSION_CAP=2').toEqual({ cap: 2, refusedFull: 0, operatorSwitch: false });

    const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
    const publicKey = Buffer.from(await webcrypto.subtle.exportKey('raw', pair.publicKey)).toString('base64');
    const bulk = await fetch(`${api}/ops/accounts`, { method: 'POST', headers, body: JSON.stringify({ accounts: [{ callsign: `bulk${Date.now() % 100000}`, publicKey }] }) });
    expect(bulk.status).toBe(403);
    expect(await bulk.json()).toEqual({ error: 'the operator switch is off' });
    const lift = await fetch(`${api}/ops/admission`, { method: 'POST', headers, body: JSON.stringify({ cap: null }) });
    expect(lift.status).toBe(403);
    const raise = await fetch(`${api}/ops/admission`, { method: 'POST', headers, body: JSON.stringify({ cap: 500 }) });
    expect(raise.status).toBe(403);
    const fault = await fetch(`${api}/ops/fault/exit`, { method: 'POST', headers });
    expect(fault.status).toBe(403);
    await sleep(500);
    const after = (await ops()) as unknown as { instance: string; state: string; admission: { cap: number | null } };
    expect(after).toMatchObject({ instance: first.instance, state: 'active', admission: { cap: 2 } });

    // THE CAP IN FORCE: two sessions stand, the third account is refused `full` and told when to ask again; one of the two reconnects freely.
    const defs = await loadLibrary();
    const health = (await (await fetch(`${api}/healthz`)).json()) as { buildId: string };
    const tag = String(Date.now() % 1_000_000);
    const clients: WireClient[] = [];
    try {
      for (let k = 0; k < 3; k++) clients.push(await WireClient.create(`cap${k}x${tag}`, health.buildId, hashLibrary(defs)));
      for (const c of clients.slice(0, 2)) {
        c.connect();
        await c.untilOnline(15_000);
      }
      clients[2]!.connect();
      await until('the third session refused', () => clients[2]!.refusal !== null, 15_000, 50);
      expect(clients[2]!.refusal).toEqual({ reason: 'full', retryAfterMs: 15_000 });
      expect(clients[2]!.online).toBe(false);
      const status = (await (await fetch(`${endpoints().pub[0]}/status.json`)).json()) as StatusDocument;
      expect(status).toMatchObject({ state: 'open', online: 2, softCap: 2 });
      const live = (await (await fetch(`${endpoints().pub[0]}/live.json`)).json()) as { lobbies: { status: string }[] };
      expect(live.lobbies[0]!.status).toBe('queued');
      expect(((await ops()) as unknown as { admission: { refusedFull: number } }).admission.refusedFull).toBeGreaterThanOrEqual(1);

      // THE ADDRESS A LIMIT IS COUNTED ON, AS ON PRODUCTION'S DEFAULT (review 1, finding 4: no proxy is trusted, so a
      // forwarding header is the sender's own text). THE REVIEWER'S CASE: twelve accounts, each with an `X-Real-IP`
      // of its own, from this one socket address: five an hour is the limit, three were made above, so two more are
      // made and ten are refused (it was 201 twelve times).
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
        const res = await fetch(`${api}/api/account`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `10.77.0.${i + 1}` }, body: JSON.stringify({ callsign: `hdr${i}x${tag}`.slice(0, 14), publicKey: Buffer.from(await webcrypto.subtle.exportKey('raw', k.publicKey)).toString('base64') }) });
        statuses.push(res.status);
        await res.arrayBuffer();
      }
      expect(statuses.filter((s) => s === 201)).toHaveLength(2);
      expect(statuses.filter((s) => s === 429)).toHaveLength(10);
      // Recovery codes likewise: ten an hour from the one address whatever the headers say, and one slow hash for each wrong code.
      const tries = await Promise.all(Array.from({ length: 48 }, (_, i) => fetch(`${api}/api/recover`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `10.78.0.${i + 1}` }, body: JSON.stringify({ code: 'AAAAA-AAAAA-AAAAA-AAAAA', publicKey }) }).then(async (r) => (await r.arrayBuffer(), r.status))));
      expect(tries.filter((s) => s === 401).length + tries.filter((s) => s === 429).length).toBe(48);
      expect(tries.filter((s) => s === 401).length).toBeLessThanOrEqual(10);
      const door = (await ops()) as unknown as { accounts: { limited: number; recoverFailed: number; slowHashes: { run: number; waited: number; refused: number } } };
      expect(door.accounts.limited).toBeGreaterThanOrEqual(48);
      // (One hash a wrong code, and three for the three accounts' own codes and the two more: never two for a guess.)
      expect(door.accounts.slowHashes.run).toBeLessThanOrEqual(5 + 10);
    } finally {
      for (const c of clients) c.stop();
    }
  }, 180_000);
});
