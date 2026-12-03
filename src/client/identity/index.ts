/**
 * THE DEVICE IDENTITY (docs/ARCHITECTURE.md 25): an account is a callsign and a device key. The key is an
 * ECDSA P-256 pair made in this browser, its private half NON-EXTRACTABLE and kept in IndexedDB; nothing else
 * identifies a player: no e-mail, no password, nothing typed but a callsign. Anonymous by default.
 *
 *   create(callsign)     a new key pair, the account at the API, the recovery code (shown once)
 *   sign(nonce, ...)     the challenge of a gateway: ECDSA/SHA-256 over nonce || utf8(serverId) || utf8(build),
 *                        the 64 bytes r || s (what `server/gate/identity.ts` checks)
 *   recover(code)        a NEW key pair in this browser bound to the account the code belongs to; the code is
 *                        rotated on use: the answer carries the account's new code, the typed one is dead
 *   renewRecoveryCode()  a new code for this account; the old one stops working
 *
 * THE STORAGE IS ASKED TO PERSIST (`navigator.storage.persist`) when the account is made or recovered. A
 * browser that will not keep the key (a private window, storage that is cleared when the browser closes, a
 * refusal) makes the profile EPHEMERAL: `ephemeral` says why, and `mustWarnBeforeFirstShip()` is true until
 * the player has been told (`acknowledgeEphemeral`), so the menu warns BEFORE the first ship is launched that
 * the recovery code is the only way back.
 *
 * A SECOND TAB of the same browser profile holds the same key and would take the flight over (13.2): the
 * tabs find each other on a channel (`TabChannel`: a BroadcastChannel in the browser) and each is told
 * (`onDuplicate`), before either opens a socket.
 *
 * Everything the platform gives is passed in (the storage, the API, WebCrypto, the channel): the module runs
 * in Node for the bots and the tests with `memoryStorage()`, and in Chrome with `indexedDbStorage()`.
 */

/** What is kept of the identity: the account and its key pair (`CryptoKey` objects: IndexedDB stores them as they are, the private half never leaves the browser's key store). */
export interface StoredIdentity {
  accountId: string;
  callsign: string;
  keys: CryptoKeyPair;
}

export interface IdentityStorage {
  load(): Promise<StoredIdentity | null>;
  save(record: StoredIdentity): Promise<void>;
  clear(): Promise<void>;
  /** Ask the browser to keep this origin's storage. True: it will; false: it may be evicted; null: the storage does not outlive the page at all (memory). */
  persist(): Promise<boolean | null>;
}

/** The account service (the API role: `POST /api/account`, the recovery routes), behind an interface. */
export interface IdentityApi {
  /** A new account for a callsign and a device key (the 65 bytes of the uncompressed P-256 point). */
  createAccount(callsign: string, publicKey: Uint8Array): Promise<{ ok: true; accountId: string; callsign: string; recoveryCode: string } | { ok: false; reason: string }>;
  /** Bind a new device key to the account a recovery code belongs to; the code is rotated. */
  recover(code: string, publicKey: Uint8Array): Promise<{ ok: true; accountId: string; callsign: string; recoveryCode: string } | { ok: false; reason: string }>;
  /** A new recovery code; `proof` signs utf8('renew:' + accountId) with the device key. */
  renewRecoveryCode(accountId: string, proof: Uint8Array): Promise<{ ok: true; recoveryCode: string } | { ok: false; reason: string }>;
}

/** Tabs of one browser profile talking to each other (`BroadcastChannel`, or a test's bus). */
export interface TabChannel {
  post(message: unknown): void;
  listen(handler: (message: unknown) => void): void;
  close(): void;
}

export type Ephemeral =
  /** The browser keeps the key. */
  | null
  /** The storage does not outlive the page (no IndexedDB: a private window, a bot). */
  | 'memory'
  /** The browser would not promise to keep the storage: it may be evicted. */
  | 'notPersistent';

const KEY_PARAMS = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN_PARAMS = { name: 'ECDSA', hash: 'SHA-256' } as const;

const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

function concat(...parts: Uint8Array[]): Uint8Array {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Standard base64 of bytes (the form a public key travels in to the API). */
export function base64(bytes: Uint8Array): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += A[a >> 2]! + A[((a & 3) << 4) | (b >> 4)]! + (i + 1 < bytes.length ? A[((b & 15) << 2) | (c >> 6)]! : '=') + (i + 2 < bytes.length ? A[c & 63]! : '=');
  }
  return out;
}

export interface DeviceIdentityOptions {
  storage: IdentityStorage;
  api: IdentityApi;
  /** WebCrypto (`crypto.subtle` of the browser and of Node). */
  subtle: SubtleCrypto;
  /** The channel of this browser profile's tabs; absent: no duplicate is looked for (a bot). */
  tabs?: TabChannel;
  /** A number that tells this tab from another (default: from Math.random). */
  tabId?: string;
}

export class DeviceIdentity {
  private record: StoredIdentity | null = null;
  private eph: Ephemeral = null;
  private warned = false;
  private duplicate = false;
  private readonly duplicateListeners = new Set<() => void>();
  private readonly tabId: string;

  private constructor(private readonly o: DeviceIdentityOptions) {
    this.tabId = o.tabId ?? Math.random().toString(36).slice(2);
  }

  /** The identity of this browser as its storage holds it (none yet: `accountId` null until `create` or `recover`). */
  static async open(o: DeviceIdentityOptions): Promise<DeviceIdentity> {
    const id = new DeviceIdentity(o);
    id.record = await o.storage.load();
    if (id.record) await id.askToPersist();
    if (o.tabs) {
      o.tabs.listen((m) => id.heard(m));
      o.tabs.post({ identity: 'hello', tab: id.tabId });
    }
    return id;
  }

  get accountId(): string | null {
    return this.record ? this.record.accountId : null;
  }

  callsign(): string | null {
    return this.record ? this.record.callsign : null;
  }

  // -------------------------------------------------------------------------------------- the account

  private async newKeys(): Promise<{ keys: CryptoKeyPair; publicKey: Uint8Array }> {
    // (extractable: false makes the PRIVATE half non-extractable; the public half of a pair can always be exported.)
    const keys = await this.o.subtle.generateKey(KEY_PARAMS, false, ['sign', 'verify']);
    return { keys, publicKey: new Uint8Array(await this.o.subtle.exportKey('raw', keys.publicKey)) };
  }

  private async keep(record: StoredIdentity): Promise<void> {
    await this.o.storage.save(record);
    this.record = record;
    this.warned = false;
    await this.askToPersist();
  }

  private async askToPersist(): Promise<void> {
    const kept = await this.o.storage.persist().catch(() => false);
    this.eph = kept === true ? null : kept === null ? 'memory' : 'notPersistent';
  }

  /** The first Play: a key pair and the account. The recovery code is shown once by the menu and kept nowhere here. */
  async create(callsign: string): Promise<{ ok: true; recoveryCode: string } | { ok: false; reason: string }> {
    if (this.record) return { ok: false, reason: 'This browser already has an account' };
    const { keys, publicKey } = await this.newKeys();
    const a = await this.o.api.createAccount(callsign, publicKey);
    if (!a.ok) return a;
    await this.keep({ accountId: a.accountId, callsign: a.callsign, keys });
    return { ok: true, recoveryCode: a.recoveryCode };
  }

  /** Bind THIS browser to the account of a recovery code (a new key pair here; the code is rotated: the answer's code is the account's from now on). */
  async recover(code: string): Promise<{ ok: true; callsign: string; recoveryCode: string } | { ok: false; reason: string }> {
    const { keys, publicKey } = await this.newKeys();
    const a = await this.o.api.recover(code.trim(), publicKey);
    if (!a.ok) return a;
    await this.keep({ accountId: a.accountId, callsign: a.callsign, keys });
    return { ok: true, callsign: a.callsign, recoveryCode: a.recoveryCode };
  }

  async renewRecoveryCode(): Promise<{ ok: true; recoveryCode: string } | { ok: false; reason: string }> {
    if (!this.record) return { ok: false, reason: 'This browser has no account yet' };
    const proof = await this.signBytes(utf8(`renew:${this.record.accountId}`));
    return this.o.api.renewRecoveryCode(this.record.accountId, proof);
  }

  /** Forget the account in this browser (the key is gone with it: only the recovery code leads back). */
  async forget(): Promise<void> {
    await this.o.storage.clear();
    this.record = null;
  }

  // ----------------------------------------------------------------------------------------- signing

  private async signBytes(data: Uint8Array): Promise<Uint8Array> {
    if (!this.record) throw new Error('DeviceIdentity: no account in this browser (create or recover first)');
    return new Uint8Array(await this.o.subtle.sign(SIGN_PARAMS, this.record.keys.privateKey, data as BufferSource));
  }

  /** The gateway's challenge: nonce || utf8(serverId) || utf8(build), signed with the device key (64 bytes, r || s). */
  sign(nonce: Uint8Array, serverId: string, build: string): Promise<Uint8Array> {
    return this.signBytes(concat(nonce, utf8(serverId), utf8(build)));
  }

  /** What a `NetSession` authenticates with (`NetSessionOptions.identity`). Throws without an account. */
  sessionIdentity(): { accountId: string; sign(nonce: Uint8Array, serverId: string, build: string): Promise<Uint8Array> } {
    if (!this.record) throw new Error('DeviceIdentity: no account in this browser (create or recover first)');
    return { accountId: this.record.accountId, sign: (nonce, serverId, build) => this.sign(nonce, serverId, build) };
  }

  // ----------------------------------------------------------------------------------- the profile

  /** Why the browser will not keep the key; null when it will. */
  get ephemeral(): Ephemeral {
    return this.eph;
  }

  /** True while the profile is ephemeral and the player has not been told: the menu warns before the first ship is launched. */
  mustWarnBeforeFirstShip(): boolean {
    return this.record !== null && this.eph !== null && !this.warned;
  }

  acknowledgeEphemeral(): void {
    this.warned = true;
  }

  // -------------------------------------------------------------------------------------- the tabs

  /** Another tab of this browser profile is open on the game. */
  get duplicateTab(): boolean {
    return this.duplicate;
  }

  onDuplicate(listener: () => void): () => void {
    this.duplicateListeners.add(listener);
    return () => void this.duplicateListeners.delete(listener);
  }

  private heard(message: unknown): void {
    if (typeof message !== 'object' || message === null) return;
    const m = message as { identity?: unknown; tab?: unknown };
    if (m.tab === this.tabId || (m.identity !== 'hello' && m.identity !== 'here')) return;
    // (A tab that opens says hello; every tab that hears it answers, so both sides know.)
    if (m.identity === 'hello') this.o.tabs?.post({ identity: 'here', tab: this.tabId });
    if (!this.duplicate) {
      this.duplicate = true;
      for (const l of [...this.duplicateListeners]) l();
    }
  }

  /** The page goes: the channel is closed (the other tabs are not told: a tab that opens later asks again). */
  close(): void {
    this.o.tabs?.close();
  }
}

/** A storage that does not outlive the page: the bots, the tests, a browser without IndexedDB (the profile is then ephemeral: 'memory'). */
export function memoryStorage(): IdentityStorage {
  let held: StoredIdentity | null = null;
  return {
    load: () => Promise.resolve(held),
    save: (record) => {
      held = record;
      return Promise.resolve();
    },
    clear: () => {
      held = null;
      return Promise.resolve();
    },
    persist: () => Promise.resolve(null),
  };
}

/**
 * The browser's storage: one record in an IndexedDB object store (the key pair is stored as `CryptoKey`
 * objects by structured clone: the private half stays non-extractable), and `navigator.storage.persist()`
 * for the promise to keep it. `storageManager` absent: the browser cannot be asked (taken as not persistent).
 */
export function indexedDbStorage(factory: IDBFactory, storageManager: { persist(): Promise<boolean>; persisted?(): Promise<boolean> } | null, name = 'fsp-identity'): IdentityStorage {
  const STORE = 'identity';
  const KEY = 'device';
  const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      const req = factory.open(name, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB could not be opened'));
    });
  const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = work(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      });
    } finally {
      db.close();
    }
  };
  return {
    load: async () => ((await run<StoredIdentity | undefined>('readonly', (s) => s.get(KEY) as IDBRequest<StoredIdentity | undefined>)) ?? null),
    save: async (record) => void (await run('readwrite', (s) => s.put(record, KEY))),
    clear: async () => void (await run('readwrite', (s) => s.delete(KEY))),
    persist: async () => {
      if (!storageManager) return false;
      if (storageManager.persisted && (await storageManager.persisted())) return true;
      return storageManager.persist();
    },
  };
}
