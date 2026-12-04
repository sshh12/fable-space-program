/**
 * WHERE THE DATA COMES FROM, AND THE BOOT PACK, ASKED FOR BY THE PAGE'S ENTRY (the cold start's first seconds).
 *
 * Run c12 (the staged start, 50 Mbit/s and 20 ms): the program ran at 1.32 s and asked for the endpoint document
 * then - BEHIND the definitions' files, some 120 of which were still queued on the page's six connections: the
 * document and the pack list took 1.01 s, the boot pack was asked for at 2.33 s and was with the reader at
 * 3.99 s, and the terrain's start, which reads nothing before the pack is in, stood for 1.58 s of the 3.12 s the
 * first stage took. The link meanwhile carried the definitions' last files and little else.
 *
 * Here the entry (main.ts, the small chunk) asks AT ONCE, before the definitions' files and beside the program's
 * download: the endpoint document; and when that answers, the pack list of its first API candidate and THE BOOT
 * PACK. `fetch` is what `resolveDelivery` is handed in place of the platform's: it answers those three addresses
 * from the requests made ahead - each once, with the answer they got, a failure included - and everything else
 * from the platform. The delivery's own checks (the document's shape, the pack's length and hash) are what they
 * were: this module reads only the two addresses it needs out of the document and decides nothing.
 *
 * THE PACK'S BYTES ARE READ HERE AS THEY ARRIVE (a response nobody reads stalls when the browser's pipe is full)
 * and handed over whole.
 *
 * Part of the entry chunk: it imports nothing of the program (tests/unit/app/entry.test.ts).
 */
type FetchFn = typeof fetch;

/** Where the page asks for the endpoint document (the shell role and the stack's dev server serve it there). */
export const ENDPOINTS_URL = '/endpoints.json';

/** True on the dev server's unbundled page (Vite states it at build time: a production build has `DEV` false). */
export function servedByDevServer(): boolean {
  return (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV === true;
}

export interface DeliveryAhead {
  /** The platform's `fetch`, with the endpoint document, the first pack list and the boot pack answered from the requests made ahead. */
  fetch: FetchFn;
  /**
   * Resolved when everything this module asks for has been ASKED FOR (the document has answered and its two
   * follow-ups are on their way, or there are none): the definitions' files are queued behind it, not in front.
   */
  issued: Promise<void>;
}

/** The address a request is for, absolute. */
function hrefOf(input: RequestInfo | URL, pageUrl: string): string | null {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  try {
    return new URL(raw, pageUrl).href;
  } catch {
    return null;
  }
}

export function deliveryAhead(platform: FetchFn, pageUrl: string, opts: { /** False: the page reads plain files and asks for no document (the dev server's page). */ askEndpoints: boolean; /** False: no boot pack (`&bootpack=0`). */ bootPack: boolean }): DeliveryAhead {
  if (!opts.askEndpoints) return { fetch: platform, issued: Promise.resolve() };
  /** Address -> the answer asked for ahead; taken once. */
  const ahead = new Map<string, Promise<Response>>();
  const keep = (href: string, answer: Promise<Response>): void => {
    // (Awaited by the delivery when it asks; a failure nobody has asked about yet must not be unhandled.)
    answer.catch(() => undefined);
    ahead.set(href, answer);
  };
  /** A request of this module as a user-timing measure, `app.boot.<what>` (the cold-start spec reads them into its record). */
  const measured = <T>(what: string, work: Promise<T>): Promise<T> => {
    const from = performance.now();
    const done = (): void => void performance.measure(`app.boot.${what}`, { start: from, end: performance.now() });
    work.then(done, done);
    return work;
  };
  const documentUrl = new URL(ENDPOINTS_URL, pageUrl).href;
  const document = measured('the endpoint document (asked for by the entry)', platform(documentUrl, { cache: 'no-cache' }));
  // (The delivery reads the document's body itself: it gets a copy that nobody has read.)
  keep(documentUrl, document.then((res) => res.clone()));
  const issued = document
    .then(async (res) => {
      if (!res.ok) return;
      const doc = (await res.json()) as { api?: unknown; bootPack?: { url?: unknown } } | null;
      const api = Array.isArray(doc?.api) ? doc.api[0] : undefined;
      if (typeof api === 'string') {
        const listUrl = new URL('/packs.json', new URL(api, pageUrl)).href;
        keep(listUrl, measured('the pack list (asked for by the entry)', platform(listUrl, { cache: 'no-cache' })));
      }
      const pack = doc?.bootPack?.url;
      if (opts.bootPack && typeof pack === 'string') {
        const packUrl = new URL(pack, pageUrl).href;
        // Read whole as it arrives, and handed over as a response of its own with the same status.
        keep(
          packUrl,
          measured(
            "the boot pack's bytes (asked for by the entry)",
            platform(packUrl).then(async (got) => new Response(got.ok ? await got.arrayBuffer() : null, { status: got.status, statusText: got.statusText })),
          ),
        );
      }
    })
    // (A document that cannot be read or is not the document: the delivery says so when it asks; nothing more is asked for ahead.)
    .catch(() => undefined);
  return {
    issued,
    fetch(input, init) {
      const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
      const href = method === 'GET' ? hrefOf(input, pageUrl) : null;
      const answer = href !== null ? ahead.get(href) : undefined;
      if (href !== null && answer) {
        ahead.delete(href);
        return answer;
      }
      return platform(input, init);
    },
  };
}
