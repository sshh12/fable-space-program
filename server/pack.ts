/**
 * ONE CONTAINER FOR VALUES WITH BYTES IN THEM: a document (`./doc.ts`: exact text) followed by the runs of
 * bytes it names. It is what a role link carries between roles (`./link/link.ts`) and what a journal chunk is
 * stored as (`./db/store.ts`), so both read back to the bit:
 *
 *   u32 LE  length of the text          the value as a document, in which every `Uint8Array` stands as
 *   bytes   the text, UTF-8             `{ "$b": i }`, the i-th run that follows
 *   u32 LE  number of runs
 *   per run: u32 LE length, the bytes
 *
 * A `Map` stands as `{ "$map": [[key, value], ...] }` in the order of its entries. A plain object whose only
 * member is `$b` or `$map` cannot be told from those and is refused (no document of the universe has one: its
 * own marks are `$s` and `$m`, src/universe/stored.ts).
 */
import { docToText } from './doc';

function strip(value: unknown, blobs: Uint8Array[], where: string): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object') return value;
  if (value instanceof Uint8Array) {
    blobs.push(value);
    return { $b: blobs.length - 1 };
  }
  if (Array.isArray(value)) return value.map((v) => strip(v, blobs, where));
  if (value instanceof Map) return { $map: [...value.entries()].map(([k, v]) => [strip(k, blobs, where), strip(v, blobs, where)]) };
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) throw new Error(`pack: ${where} holds a ${(value as object).constructor?.name ?? 'value of a class'}`);
  const keys = Object.keys(value);
  if (keys.length === 1 && (keys[0] === '$b' || keys[0] === '$map')) throw new Error(`pack: ${where} holds an object whose only member is ${keys[0]}, which is the container's own mark`);
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const v = (value as Record<string, unknown>)[k];
    if (v !== undefined) out[k] = strip(v, blobs, where);
  }
  return out;
}

function restore(value: unknown, blobs: Uint8Array[]): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = restore(value[i], blobs);
    return value;
  }
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o);
  if (keys.length === 1 && keys[0] === '$b') {
    const b = blobs[o.$b as number];
    if (!b) throw new Error('pack: a run of bytes is named that the container does not hold');
    return b;
  }
  if (keys.length === 1 && keys[0] === '$map') return new Map((o.$map as [unknown, unknown][]).map(([k, v]) => [restore(k, blobs), restore(v, blobs)]));
  for (const k of keys) o[k] = restore(o[k], blobs);
  return o;
}

const utf8 = new TextEncoder();
const utf8In = new TextDecoder('utf-8', { fatal: true });

/** The container of `value` (its own bytes: nothing of `value` is shared). */
export function pack(value: unknown, where = 'a value'): Uint8Array {
  const blobs: Uint8Array[] = [];
  const text = utf8.encode(docToText(strip(value, blobs, where), where));
  let size = 8 + text.length;
  for (const b of blobs) size += 4 + b.length;
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  view.setUint32(0, text.length, true);
  out.set(text, 4);
  let at = 4 + text.length;
  view.setUint32(at, blobs.length, true);
  at += 4;
  for (const b of blobs) {
    view.setUint32(at, b.length, true);
    out.set(b, at + 4);
    at += 4 + b.length;
  }
  return out;
}

/** The value of a container (`pack`'s inverse). The runs of bytes are copies: the container may be reused. */
export function unpack(bytes: Uint8Array): unknown {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fail = (): never => {
    throw new Error('pack: the container is cut short');
  };
  if (bytes.length < 8) fail();
  const textLength = view.getUint32(0, true);
  if (4 + textLength + 4 > bytes.length) fail();
  const text = utf8In.decode(bytes.subarray(4, 4 + textLength));
  let at = 4 + textLength;
  const n = view.getUint32(at, true);
  at += 4;
  const blobs: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    if (at + 4 > bytes.length) fail();
    const len = view.getUint32(at, true);
    at += 4;
    if (at + len > bytes.length) fail();
    blobs.push(bytes.slice(at, at + len));
    at += len;
  }
  if (at !== bytes.length) throw new Error('pack: bytes follow the container');
  return restore(JSON.parse(text), blobs);
}
