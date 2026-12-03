/**
 * RECOVERY CODE AND IDENTITY (brief `netcode-client`, acceptance: "a new device key bound by the code sees the
 * same account; the old code is refused; the ephemeral-profile warning fires before the first ship").
 *
 * `DeviceIdentity` of src/client/identity with Node's WebCrypto, a storage that holds `CryptoKey` objects as
 * IndexedDB does, and an account service in process that checks every signature with the public key it was
 * given. (The IndexedDB storage itself, `indexedDbStorage`, needs an IndexedDB: it runs in the browser line;
 * package.json has no fake of it.)
 */
import { describe, expect, it } from 'vitest';
import { base64, DeviceIdentity, memoryStorage, type IdentityApi, type IdentityStorage, type StoredIdentity, type TabChannel } from '@/client/identity';

const subtle = globalThis.crypto.subtle;
const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

/** The account service: accounts by id, each with its device keys and its one recovery code. */
class Accounts implements IdentityApi {
  readonly accounts = new Map<string, { callsign: string; keys: Uint8Array[]; code: string }>();
  private n = 0;

  private code(): string {
    return `CODE-${String(++this.n).padStart(4, '0')}`;
  }

  createAccount(callsign: string, publicKey: Uint8Array): ReturnType<IdentityApi['createAccount']> {
    for (const a of this.accounts.values()) if (a.callsign === callsign) return Promise.resolve({ ok: false, reason: 'That callsign is taken' });
    const accountId = `acc-${this.accounts.size + 1}`;
    const code = this.code();
    this.accounts.set(accountId, { callsign, keys: [publicKey], code });
    return Promise.resolve({ ok: true, accountId, callsign, recoveryCode: code });
  }

  recover(code: string, publicKey: Uint8Array): ReturnType<IdentityApi['recover']> {
    for (const [accountId, a] of this.accounts) {
      if (a.code !== code) continue;
      a.keys.push(publicKey);
      a.code = this.code();
      return Promise.resolve({ ok: true, accountId, callsign: a.callsign, recoveryCode: a.code });
    }
    return Promise.resolve({ ok: false, reason: 'That recovery code is not known' });
  }

  async renewRecoveryCode(accountId: string, proof: Uint8Array): ReturnType<IdentityApi['renewRecoveryCode']> {
    const a = this.accounts.get(accountId);
    if (!a || !(await this.signedBy(accountId, utf8(`renew:${accountId}`), proof))) return { ok: false, reason: 'Not signed by a key of this account' };
    a.code = this.code();
    return { ok: true, recoveryCode: a.code };
  }

  /** True when `signature` over `data` verifies against one of the account's device keys (as the gateway checks a challenge). */
  async signedBy(accountId: string, data: Uint8Array, signature: Uint8Array): Promise<boolean> {
    for (const raw of this.accounts.get(accountId)?.keys ?? []) {
      const key = await subtle.importKey('raw', raw as BufferSource, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      if (await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature as BufferSource, data as BufferSource)) return true;
    }
    return false;
  }
}

/** A storage that keeps what it is given across "page loads" (a browser's IndexedDB), with the browser's answer to the persistence request. */
function browserStorage(persistent: boolean): IdentityStorage & { held: StoredIdentity | null; asked: number } {
  const s = {
    held: null as StoredIdentity | null,
    asked: 0,
    load: () => Promise.resolve(s.held),
    save: (record: StoredIdentity) => {
      s.held = record;
      return Promise.resolve();
    },
    clear: () => {
      s.held = null;
      return Promise.resolve();
    },
    persist: () => {
      s.asked++;
      return Promise.resolve(persistent);
    },
  };
  return s;
}

function challenge(nonce: Uint8Array, serverId: string, build: string): Uint8Array {
  const out = new Uint8Array(nonce.length + utf8(serverId).length + utf8(build).length);
  out.set(nonce, 0);
  out.set(utf8(serverId), nonce.length);
  out.set(utf8(build), nonce.length + utf8(serverId).length);
  return out;
}

describe('the device identity', () => {
  it('the first Play makes a P-256 key whose private half cannot be exported, an account for the callsign, and a recovery code', async () => {
    const api = new Accounts();
    const storage = browserStorage(true);
    const id = await DeviceIdentity.open({ storage, api, subtle });
    expect(id.accountId).toBeNull();
    expect(id.callsign()).toBeNull();
    const made = await id.create('KESTREL');
    expect(made).toEqual({ ok: true, recoveryCode: 'CODE-0001' });
    expect(id.callsign()).toBe('KESTREL');
    const keys = storage.held!.keys;
    expect(keys.privateKey.extractable).toBe(false);
    expect(keys.privateKey.algorithm).toMatchObject({ name: 'ECDSA', namedCurve: 'P-256' });
    await expect(subtle.exportKey('pkcs8', keys.privateKey)).rejects.toThrow();
    await expect(subtle.exportKey('jwk', keys.privateKey)).rejects.toThrow();
    // The public key went to the service as the 65 bytes of the uncompressed point.
    const sent = api.accounts.get(id.accountId!)!.keys[0]!;
    expect(sent.length).toBe(65);
    expect(sent[0]).toBe(4);
    expect(base64(sent).length).toBe(88);
    // Nothing but the account, the callsign and the key pair is kept: no e-mail, no name, no code.
    expect(Object.keys(storage.held!).sort()).toEqual(['accountId', 'callsign', 'keys']);
    expect(await id.create('OTHER')).toEqual({ ok: false, reason: 'This browser already has an account' });
  });

  it("a gateway's challenge is signed over nonce, server id and build: 64 bytes that verify with the key the service holds, and with no other data", async () => {
    const api = new Accounts();
    const id = await DeviceIdentity.open({ storage: browserStorage(true), api, subtle });
    await id.create('KESTREL');
    const nonce = new Uint8Array(16).map((_, i) => i * 7);
    const session = id.sessionIdentity();
    const signature = await session.sign(nonce, 'lobby', 'build-1');
    expect(signature.length).toBe(64);
    expect(await api.signedBy(session.accountId, challenge(nonce, 'lobby', 'build-1'), signature)).toBe(true);
    expect(await api.signedBy(session.accountId, challenge(nonce, 'lobby', 'build-2'), signature)).toBe(false);
    expect(await api.signedBy(session.accountId, challenge(nonce, 'other', 'build-1'), signature)).toBe(false);
  });

  it('the key survives a page load: the same account signs again without the service', async () => {
    const api = new Accounts();
    const storage = browserStorage(true);
    const first = await DeviceIdentity.open({ storage, api, subtle });
    await first.create('KESTREL');
    const again = await DeviceIdentity.open({ storage, api, subtle });
    expect(again.accountId).toBe(first.accountId);
    expect(again.callsign()).toBe('KESTREL');
    const nonce = new Uint8Array(16).fill(9);
    expect(await api.signedBy(again.accountId!, challenge(nonce, 'lobby', 'b'), await again.sign(nonce, 'lobby', 'b'))).toBe(true);
  });

  it('A NEW DEVICE KEY BOUND BY THE CODE SEES THE SAME ACCOUNT; THE OLD CODE IS REFUSED', async () => {
    const api = new Accounts();
    const laptop = await DeviceIdentity.open({ storage: browserStorage(true), api, subtle });
    const made = await laptop.create('KESTREL');
    const code = made.ok ? made.recoveryCode : '';
    // Another browser: no key, the code typed in (with the spaces a player pastes around it).
    const phoneStorage = browserStorage(true);
    const phone = await DeviceIdentity.open({ storage: phoneStorage, api, subtle });
    const bound = await phone.recover(`  ${code} `);
    expect(bound).toEqual({ ok: true, callsign: 'KESTREL', recoveryCode: 'CODE-0002' });
    expect(phone.accountId).toBe(laptop.accountId);
    expect(phone.callsign()).toBe('KESTREL');
    expect(phoneStorage.held!.keys.privateKey.extractable).toBe(false);
    // Both devices sign for the one account, each with its own key.
    const nonce = new Uint8Array(16).fill(3);
    expect(api.accounts.get(laptop.accountId!)!.keys.length).toBe(2);
    expect(await api.signedBy(phone.accountId!, challenge(nonce, 'lobby', 'b'), await phone.sign(nonce, 'lobby', 'b'))).toBe(true);
    expect(await api.signedBy(laptop.accountId!, challenge(nonce, 'lobby', 'b'), await laptop.sign(nonce, 'lobby', 'b'))).toBe(true);
    // The code that was typed is dead: a third browser is refused with it, and keeps no account.
    const third = await DeviceIdentity.open({ storage: browserStorage(true), api, subtle });
    expect(await third.recover(code)).toEqual({ ok: false, reason: 'That recovery code is not known' });
    expect(third.accountId).toBeNull();
    // The new code works, once.
    expect((await third.recover('CODE-0002')).ok).toBe(true);
    expect(third.accountId).toBe(laptop.accountId);
  });

  it('a new recovery code is asked for with a signature of the device key; the old code stops working', async () => {
    const api = new Accounts();
    const id = await DeviceIdentity.open({ storage: browserStorage(true), api, subtle });
    expect(await id.renewRecoveryCode()).toEqual({ ok: false, reason: 'This browser has no account yet' });
    await id.create('KESTREL');
    expect(await id.renewRecoveryCode()).toEqual({ ok: true, recoveryCode: 'CODE-0002' });
    const other = await DeviceIdentity.open({ storage: browserStorage(true), api, subtle });
    expect((await other.recover('CODE-0001')).ok).toBe(false);
    expect((await other.recover('CODE-0002')).ok).toBe(true);
  });

  it('THE EPHEMERAL-PROFILE WARNING FIRES BEFORE THE FIRST SHIP: a browser that will not keep the key says so until the player was told', async () => {
    const api = new Accounts();
    // A browser that keeps its storage: nothing to warn of, and it was asked.
    const kept = browserStorage(true);
    const safe = await DeviceIdentity.open({ storage: kept, api, subtle });
    expect(safe.mustWarnBeforeFirstShip()).toBe(false);
    await safe.create('SAFE');
    expect(kept.asked).toBe(1);
    expect(safe.ephemeral).toBeNull();
    expect(safe.mustWarnBeforeFirstShip()).toBe(false);
    // A browser that refuses the persistence request.
    const evictable = await DeviceIdentity.open({ storage: browserStorage(false), api, subtle });
    await evictable.create('EVICT');
    expect(evictable.ephemeral).toBe('notPersistent');
    expect(evictable.mustWarnBeforeFirstShip()).toBe(true);
    evictable.acknowledgeEphemeral();
    expect(evictable.mustWarnBeforeFirstShip()).toBe(false);
    // A private window (no storage that outlives the page): the same, with its own reason.
    const memory = await DeviceIdentity.open({ storage: memoryStorage(), api, subtle });
    expect(memory.mustWarnBeforeFirstShip()).toBe(false);
    await memory.create('PRIVATE');
    expect(memory.ephemeral).toBe('memory');
    expect(memory.mustWarnBeforeFirstShip()).toBe(true);
  });

  it('two tabs of one browser profile find each other before either opens a socket', async () => {
    const api = new Accounts();
    const storage = browserStorage(true);
    const handlers: ((m: unknown) => void)[] = [];
    const channel = (): TabChannel => {
      let mine: ((m: unknown) => void) | null = null;
      return {
        post: (m) => {
          for (const h of handlers) if (h !== mine) h(m);
        },
        listen: (h) => {
          mine = h;
          handlers.push(h);
        },
        close: () => {
          if (mine) handlers.splice(handlers.indexOf(mine), 1);
        },
      };
    };
    const first = await DeviceIdentity.open({ storage, api, subtle, tabs: channel(), tabId: 'tab-1' });
    let told = 0;
    first.onDuplicate(() => told++);
    expect(first.duplicateTab).toBe(false);
    const second = await DeviceIdentity.open({ storage, api, subtle, tabs: channel(), tabId: 'tab-2' });
    expect(first.duplicateTab).toBe(true);
    expect(second.duplicateTab).toBe(true);
    expect(told).toBe(1);
    // A tab alone again after the other closed is not told twice; a third tab is told of the one that is left.
    second.close();
    const third = await DeviceIdentity.open({ storage, api, subtle, tabs: channel(), tabId: 'tab-3' });
    expect(third.duplicateTab).toBe(true);
    expect(told).toBe(1);
  });
});
