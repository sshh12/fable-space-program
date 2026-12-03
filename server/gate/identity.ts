/**
 * IDENTITY (docs/ARCHITECTURE.md 25): an account is a record with one or more credentials; today the one kind
 * is `deviceKey`, an ECDSA P-256 public key the client made on first Play. To connect, the client signs
 * `nonce || serverId || build` (the server's nonce bytes, then the two strings in UTF-8) with SHA-256; the
 * signature is the 64 bytes r || s that WebCrypto makes. No cookie, no password; anonymous by the user's decision.
 *
 * Callsigns: unique without regard to case (`citext`), 3 to 14 characters of A-Z, 0-9 and '-', the first a
 * letter. Account creation is limited per address and hour (26).
 */
import { randomUUID, webcrypto } from 'node:crypto';
import type pg from 'pg';
import type { IdentityProof } from '@/net';
import type { Db } from '../db/pool';

const CALLSIGN = /^[A-Z][A-Z0-9-]{2,13}$/;
/** An uncompressed P-256 point: 0x04, X, Y. */
const RAW_KEY_BYTES = 65;

export function proofBytes(nonce: Uint8Array, serverId: string, build: string): Uint8Array {
  const enc = new TextEncoder();
  const a = enc.encode(serverId);
  const b = enc.encode(build);
  const out = new Uint8Array(nonce.length + a.length + b.length);
  out.set(nonce, 0);
  out.set(a, nonce.length);
  out.set(b, nonce.length + a.length);
  return out;
}

export async function verifyDeviceKey(publicKey: Uint8Array, proof: Pick<IdentityProof, 'nonce' | 'serverId' | 'build' | 'signature'>): Promise<boolean> {
  if (publicKey.length !== RAW_KEY_BYTES || proof.signature.length !== 64) return false;
  try {
    const key = await webcrypto.subtle.importKey('raw', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, proof.signature, proofBytes(proof.nonce, proof.serverId, proof.build));
  } catch {
    return false;
  }
}

export type CreateResult = { ok: true; accountId: string; callsign: string } | { ok: false; status: number; reason: string };

export class Accounts {
  private readonly created = new Map<string, number[]>();

  constructor(
    private readonly db: Db,
    /** A write transaction of the directory on its spare connection (fenced by the lease's token; it moves the dump's marker). */
    private readonly write: (fn: (c: pg.Client) => Promise<void>) => Promise<void>,
    private readonly perAddressHour: number,
  ) {}

  /** The account of a proof whose signature one of its device keys made; null for anything else. */
  async verify(proof: IdentityProof): Promise<{ accountId: string; callsign: string } | null> {
    if (!/^[0-9a-f-]{36}$/i.test(proof.accountId)) return null;
    const rows = await this.db.use('spare', async (c) =>
      (
        await c.query<{ callsign: string; public_key: Buffer }>(
          `select a.callsign, k.public_key from account a join credential k on k.account_id = a.id
            where a.id = $1::uuid and k.kind = 'deviceKey' and k.revoked_at is null`,
          [proof.accountId],
        )
      ).rows,
    );
    for (const r of rows) if (await verifyDeviceKey(new Uint8Array(r.public_key), proof)) return { accountId: proof.accountId, callsign: r.callsign };
    return null;
  }

  /** A new account with its first device key. */
  async create(callsignGiven: string, publicKey: Uint8Array, address: string, now: number, unlimited = false): Promise<CreateResult> {
    const callsign = callsignGiven.trim().toUpperCase();
    if (!CALLSIGN.test(callsign)) return { ok: false, status: 400, reason: 'A callsign has 3 to 14 characters of A-Z, 0-9 and -, the first a letter' };
    if (publicKey.length !== RAW_KEY_BYTES || publicKey[0] !== 4) return { ok: false, status: 400, reason: 'The device key must be an uncompressed P-256 point (65 bytes)' };
    if (!unlimited) {
      const recent = (this.created.get(address) ?? []).filter((t) => now - t < 3_600_000);
      if (recent.length >= this.perAddressHour) return { ok: false, status: 429, reason: 'Too many accounts were made from this address in the last hour' };
      recent.push(now);
      this.created.set(address, recent);
    }
    const id = randomUUID();
    try {
      // (A write of the directory like every other: in a transaction that holds the lease's token, 15.3.)
      await this.write(async (c) => {
        await c.query('insert into account (id, callsign) values ($1::uuid, $2)', [id, callsign]);
        await c.query(`insert into credential (account_id, kind, public_key, label) values ($1::uuid, 'deviceKey', $2, 'first device')`, [id, Buffer.from(publicKey)]);
      });
    } catch (e) {
      if ((e as { code?: string }).code === '23505') return { ok: false, status: 409, reason: 'That callsign is taken' };
      throw e;
    }
    return { ok: true, accountId: id, callsign };
  }
}
