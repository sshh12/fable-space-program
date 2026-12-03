/**
 * HOW A RIG'S HOST REACHES ITS DIRECTORY (src/universe/port.ts): the suites on real islands hand their host
 * the `Universe` itself, as `LocalSession` and a one-isolate server do. `HOST_RIG_PORT` (or `hostRig`'s option
 * `port`) puts something else between them, for the lanes that prove the seam:
 *
 *   (unset), `direct`   the `Universe` itself: in process, no cache, no message.
 *   `strict`            the same `Universe` behind a proxy that THROWS when the host reaches a member the port
 *                       does not name, or sets one it may not set (`strictPort`). Nothing else differs: a suite
 *                       or a fuzz lane that is green in process and red here has found a member that is not on
 *                       the port.
 */
import { DIRECTORY_PORT_CALLS, DIRECTORY_PORT_FIELDS, DIRECTORY_PORT_HOLDER_CALLS, type DirectoryPort } from '@/universe/port';
import type { Universe } from '@/universe/universe';

export type PortKind = 'direct' | 'strict';

const KINDS: readonly PortKind[] = ['direct', 'strict'];

/** The kind `HOST_RIG_PORT` names; `direct` when it is unset. */
export function portKind(): PortKind {
  const named = process.env.HOST_RIG_PORT;
  if (named === undefined || named === '') return 'direct';
  if (!(KINDS as readonly string[]).includes(named)) throw new Error(`host rig: HOST_RIG_PORT is "${named}"; it names one of ${KINDS.join(', ')}`);
  return named as PortKind;
}

/** The members a host may SET on its port. */
const SETTABLE: readonly string[] = ['hostJournals', 'hostWrites'];

/**
 * The `Universe` behind a proxy that lets through exactly the port: reading a member that is not on it, calling
 * a holder's call that is not on it, or setting anything but `hostJournals` and `hostWrites` throws. Every
 * method runs on the `Universe` itself (what the directory calls on itself is not the host's reach). `reached`
 * collects the members that were reached, by the names of `DIRECTORY_PORT_MEMBERS`.
 */
export function strictPort(u: Universe, reached: Set<string> = new Set()): DirectoryPort {
  const members = new Set<string>([...DIRECTORY_PORT_CALLS, ...DIRECTORY_PORT_FIELDS]);
  const holderCalls = new Set<string>(DIRECTORY_PORT_HOLDER_CALLS);
  const guard = <T extends object>(target: T, allowed: Set<string>, prefix: string, settable: readonly string[]): T =>
    new Proxy(target, {
      get(t, prop) {
        if (typeof prop !== 'string') return Reflect.get(t, prop, t) as unknown;
        if (!allowed.has(prop)) throw new Error(`the directory port: the host reached "${prefix}${prop}", which is not a member of DirectoryPort (src/universe/port.ts)`);
        reached.add(prefix + prop);
        const value = Reflect.get(t, prop, t) as unknown;
        if (typeof value === 'function') return (...args: unknown[]) => (value as (...a: unknown[]) => unknown).apply(t, args);
        if (prefix === '' && prop === 'holder') return guard(value as object, holderCalls, 'holder.', []);
        return value;
      },
      set(t, prop, value) {
        if (typeof prop !== 'string' || !settable.includes(prop)) throw new Error(`the directory port: the host set "${prefix}${String(prop)}", which a host may not set`);
        reached.add(prefix + prop);
        return Reflect.set(t, prop, value, t);
      },
    });
  return guard(u, members, '', SETTABLE) as unknown as DirectoryPort;
}

/** What a rig hands its host as the directory: the `Universe`, or what `kind` puts before it. */
export function portOver(u: Universe, kind: PortKind = portKind()): DirectoryPort {
  return kind === 'strict' ? strictPort(u) : u;
}
