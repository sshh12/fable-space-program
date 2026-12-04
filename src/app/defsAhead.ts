/**
 * THE DEFINITIONS, ASKED FOR AHEAD (the cold start's first seconds: what runs side by side).
 *
 * `prefetchedDefSource`: the loader reads its files one after the other (each `read` awaited before the next:
 * about 250 of them), which on a real link is one round trip a file - measured on the production build at
 * 50 Mbit/s and 20 ms of latency, 11.0 s for 0.83 MB (a file every 50 ms). Here the whole list is in flight when
 * it is known, and the loader's reads are answered from those requests, in the loader's own order and with its
 * own errors.
 *
 * `definitionsAhead`: the page's entry (main.ts, the small chunk) asks for them BEFORE THE PROGRAM IS IN: the
 * listing and every listed file cross the link beside the program's megabytes instead of behind them. On run
 * c10 the program ran at 1.21 s and the definitions' 235 files took from 1.24 s to 3.14 s - 1.9 s in which the
 * link carried 0.87 MB, a round trip at a time; asked for with the page's first script they are in when the
 * program needs them. This module is part of the entry chunk: it imports nothing of the program
 * (tests/unit/app/entry.test.ts).
 */
import { fetchDefSource } from '@/core/defs/fetchSource';
import type { DefSource } from '@/core/defs/loader';

/**
 * `source` with every listed file asked for as soon as the listing is known - and, with `after`, not before that
 * has settled: what must be queued on the page's connections AHEAD of some 235 small files (the boot pack's
 * megabytes: deliveryAhead.ts) is asked for first.
 */
export function prefetchedDefSource(source: DefSource, after: Promise<unknown> = Promise.resolve()): DefSource {
  const ahead = new Map<string, Promise<unknown | undefined>>();
  let listing: Promise<string[]> | null = null;
  const settled = after.then(
    () => undefined,
    () => undefined,
  );
  return {
    list() {
      listing ??= Promise.all([source.list(), settled]).then(([files]) => {
        for (const file of files) {
          if (ahead.has(file)) continue;
          const read = source.read(file);
          // (A read the loader never comes to, after an earlier file failed, must not be an unhandled rejection; the loader's own await of it still rejects.)
          read.catch(() => undefined);
          ahead.set(file, read);
        }
        return files;
      });
      return listing;
    },
    read: (path) => ahead.get(path) ?? source.read(path),
  };
}

/** The definitions under `baseUrl`, the listing asked for NOW and every listed file when it is known (and `after` has settled); what the loader is handed later. */
export function definitionsAhead(baseUrl = '/defs', after?: Promise<unknown>): DefSource {
  const source = prefetchedDefSource(fetchDefSource(baseUrl), after);
  // (A listing that cannot be read is the loader's error to state, when it asks.)
  source.list().catch(() => undefined);
  return source;
}
