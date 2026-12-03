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
 *   `mirror`            A MIRROR IN THE SAME ISOLATE (src/universe/mirror.ts, the seam's stages 3 and 4): the
 *                       host holds a `MirrorPort` with records of its own and reaches the `Universe` ONLY
 *                       through messages, each passed through `structuredClone` both ways (it severs every
 *                       reference and throws at a function). What a status says is answered from it (no poll
 *                       crosses). A suite or a lane that is green in process and differs here has found
 *                       something the messages do not carry.
 *   `mirror-asked`      the same with every poll of a settle a message of its own (stage 3: what the status
 *                       of stage 4 saves is the difference of the two in exchanges).
 *   `mirror-verify`     `mirror`, and after every exchange the endpoint compares EVERY record of the directory
 *                       with what it last sent and throws at a change no mark covered. It walks every record:
 *                       for suites, not for the long lanes.
 *   `mirror-split`      `mirror` WITH NO DIRECTORY BESIDE THE HOST (request universe-directory-25, item 1): the
 *                       host stands as it stands in a worker. Whatever takes the directory by the host
 *                       (`localDirectory`: `new HostMessages(host)`, `shipsOf`, the session support) THROWS.
 *                       A suite's stream is then the two objects made each on its side (`messagesOver`): an
 *                       `IslandStream` of the host alone, told to a `DirectoryDocuments` of the `Universe`
 *                       alone through the mirror's exchange.
 */
import type { UniverseHost } from '@/universe/host';
import { DirectoryDocuments, HostMessages, IslandStream, type MessagesOptions } from '@/universe/messages';
import { DirectoryEndpoint, MirrorPort } from '@/universe/mirror';
import { DIRECTORY_PORT_CALLS, DIRECTORY_PORT_FIELDS, DIRECTORY_PORT_HOLDER_CALLS, directoryBeside, directoryOf, type DirectoryPort } from '@/universe/port';
import type { Universe } from '@/universe/universe';

export type PortKind = 'direct' | 'strict' | 'mirror' | 'mirror-asked' | 'mirror-verify' | 'mirror-split';

const KINDS: readonly PortKind[] = ['direct', 'strict', 'mirror', 'mirror-asked', 'mirror-verify', 'mirror-split'];

/** The two ends of a mirror the rig made, by its port (what a measurement reads: `DirectoryEndpoint.count`, `MirrorPort.count`). */
const ENDS = new WeakMap<DirectoryPort, { endpoint: DirectoryEndpoint; port: MirrorPort }>();

export function mirrorEnds(port: DirectoryPort): { endpoint: DirectoryEndpoint; port: MirrorPort } | null {
  return ENDS.get(port) ?? null;
}

/**
 * A HOST'S PORT THAT REACHES `u` THROUGH MESSAGES ALONE, IN THIS ISOLATE: a `DirectoryEndpoint` on the directory,
 * a `MirrorPort` for the host, and between them a transport that passes every exchange, every reply and every
 * question of the directory through `structuredClone`. The directory itself is named beside the port for the
 * callers that are not the host (`directoryBeside`: `HostMessages`' documents, the session support).
 */
export function mirrorPort(u: Universe, options: { polls?: 'known' | 'asked'; verify?: boolean; /** The directory is NOT named beside the port (`mirror-split`): the host stands as in a worker. */ alone?: boolean; /** A measurement: the time inside the directory's side of the exchanges (`handleMs`) and in the transport's two copies of each (`cloneMs`). */ meter?: { handleMs: number; cloneMs: number } } = {}): MirrorPort {
  const endpoint = new DirectoryEndpoint(u, { verify: options.verify ?? false });
  const meter = options.meter;
  // WHAT THE ISLAND'S STREAM ASKS OF ITS PORT IS THE DIRECTORY'S AT EVERY EXCHANGE (the verifying mirror; request
  // universe-directory-25, item 1): the number of the batch that will hold what was decided so far, the durable
  // number and the two times, as the mirror states them when its host is about to speak, against the `Universe`'s.
  let made: MirrorPort | null = null;
  let checking = false;
  const streamReads = (): void => {
    if (!options.verify || checking || made === null) return;
    checking = true;
    try {
      const mine = { writeSeq: made.writeSeq, durableSeq: made.durableSeq, up: made.up, wall: made.wall };
      const theirs = { writeSeq: u.writeSeq, durableSeq: u.durableSeq, up: u.up, wall: u.wall };
      for (const key of ['writeSeq', 'durableSeq', 'up', 'wall'] as const) if (mine[key] !== theirs[key]) throw new Error(`host rig: the mirror states ${key} ${mine[key]} where the directory has ${theirs[key]}`);
    } finally {
      checking = false;
    }
  };
  const port: MirrorPort = new MirrorPort({
    defs: u.defs,
    system: u.system,
    time: u.time,
    polls: options.polls ?? 'known',
    news: () => endpoint.news[0]!,
    // (The store's durable number as a worker reads it off shared memory: one number, no record.)
    durable: () => u.storage.durableSeq,
    send: meter
      ? (exchange) => {
          const t0 = performance.now();
          const up = structuredClone(exchange);
          const t1 = performance.now();
          const reply = endpoint.handle(up);
          const t2 = performance.now();
          const down = structuredClone(reply);
          meter.cloneMs += t1 - t0 + (performance.now() - t2);
          meter.handleMs += t2 - t1;
          return down;
        }
      : (exchange) => {
          streamReads();
          return structuredClone(endpoint.handle(structuredClone(exchange)));
        },
  });
  made = port;
  // (A host whose isolate ended answers nothing: as a transport over two threads answers for it, `hostDied`.)
  endpoint.attach((q) => (DEAD.has(port) ? (q.ask === 'unwritten' ? false : null) : structuredClone(port.asked(structuredClone(q)))));
  if (!options.alone) directoryBeside(port, u);
  ENDS.set(port, { endpoint, port });
  return port;
}

/** The mirrors whose host is dead (`hostDied`). */
const DEAD = new WeakSet<MirrorPort>();

/**
 * THE ISOLATE OF THE HOST BEHIND THIS PORT HAS ENDED AND THE DIRECTORY LIVES (ARCHITECTURE 15.4; src/universe/
 * hostGone.ts): nothing of the host is asked again. Over a mirror the directory's question for its part of a batch
 * is answered as a transport answers for an isolate that ended (nothing); in process the directory's `hostWrites`
 * is let go. The host itself is not touched: what it "still says" is the test's to say.
 */
export function hostDied(port: DirectoryPort, u: Universe): void {
  const ends = ENDS.get(port);
  if (ends) DEAD.add(ends.port);
  else u.hostWrites = null;
}

/**
 * THE STREAM OF A SUITE'S SESSIONS GOES ON OVER THE HOST THAT RESTORED THE ISLANDS (`HostMessages.rehost`): the
 * stream of the new host, made where that host stands (`messagesOver`), in the place of the dead one's; the
 * directory's documents and the join are the ones the sessions were told by.
 */
export function rehostOver(feed: HostMessages, host: UniverseHost, options: MessagesOptions = {}): void {
  const ends = mirrorEnds(host.u);
  if (!ends || directoryOf(host) !== null) {
    feed.rehost(host);
    return;
  }
  ends.endpoint.listen((effect, at) => feed.documents.effect(effect, at));
  feed.rehost(new IslandStream(host, { ...options, told: (effect, at) => ends.port.told(effect, at) }));
}

/**
 * THE STREAM OF A SUITE'S SESSIONS over a host of this rig and its directory `u`: `new HostMessages(host, options)`
 * as a one-isolate caller makes it, wherever the directory stands in the host's isolate (in process, or beside a
 * mirror). OVER A MIRROR WITH NO DIRECTORY BESIDE THE HOST (`mirror-split`) THE TWO OBJECTS ARE MADE EACH ON ITS
 * SIDE: `DirectoryDocuments` of the `Universe` alone, listening at the host's endpoint; `IslandStream` of the host
 * alone, which hands what its host told on through the mirror (`MirrorPort.told`: one exchange, through
 * `structuredClone` like every other); and `HostMessages` holds the two as a gateway would, joining what each
 * hands a session by its place. A reach across throws: the stream has the host and its port, the documents the
 * directory, and `localDirectory(host)` has nothing to answer with.
 */
export function messagesOver(host: UniverseHost, u: Universe, options: MessagesOptions = {}): HostMessages {
  const ends = mirrorEnds(host.u);
  if (!ends || directoryOf(host) !== null) return new HostMessages(host, options);
  const documents = new DirectoryDocuments(u);
  ends.endpoint.listen((effect, at) => documents.effect(effect, at));
  return new HostMessages(new IslandStream(host, { ...options, told: (effect, at) => ends.port.told(effect, at) }), documents);
}

/** The kind `HOST_RIG_PORT` names; `direct` when it is unset. */
export function portKind(): PortKind {
  const named = process.env.HOST_RIG_PORT;
  if (named === undefined || named === '') return 'direct';
  if (!(KINDS as readonly string[]).includes(named)) throw new Error(`host rig: HOST_RIG_PORT is "${named}"; it names one of ${KINDS.join(', ')}`);
  return named as PortKind;
}

/**
 * The kind for a suite that MEASURES AT SCALE (10,000 passive rows, 1,000 islands): the rig's, but never the
 * verifying mirror, which walks every record of the directory after every exchange (what it finds, it finds in
 * the suites of a handful of vessels; at ten thousand rows it only takes hours).
 */
export function measuringPortKind(): PortKind {
  const kind = portKind();
  return kind === 'mirror-verify' ? 'mirror' : kind;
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
  switch (kind) {
    case 'strict':
      return strictPort(u);
    case 'mirror':
      return mirrorPort(u);
    case 'mirror-asked':
      return mirrorPort(u, { polls: 'asked' });
    case 'mirror-verify':
      return mirrorPort(u, { verify: true });
    case 'mirror-split':
      return mirrorPort(u, { alone: true });
    default:
      return u;
  }
}
