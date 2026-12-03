# cold-start (round 1): what a first visitor waits for - hand-off, kept as a RUNNING STATE

Builder 1. The map this package starts from is docs/handoff/app-integration-1.md, sections 5a and 5a.1 (run c6:
the title on black at 3.66 s and 4.98 MB, the planet's first frame at 98.2 s and 283.65 MB, Play at 378.9 s and
433.86 MB; the terrain feature 278 s through its workers' pack sources).

THE LEAD'S TARGETS: (T1) the title over the live planet inside 8 s and 25 MB at 50 Mbit/s from a clean profile;
(T2) Play within 30 s and 150 MB, the rest arriving behind it, coarse first, refined in place; (T3) no step waits
for another's data without need.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-03, FIRST HOUR. Read: the app's 5a and 5a.1, the pack source, the cache, the streamer and its worker,
  the stand-in, the boot manifest. NOTHING CHANGED YET. What is established by reading (section 1 has it):
  - run c6 switched the HTTP cache off FOR THE PAGE ONLY (`Network.setCacheDisabled` on the page's session,
    tests/browser/app/coldstart.spec.ts) and throttled the page only: the eight tile workers were the only
    readers that went through Chrome's HTTP cache, with ranged requests into pack objects of up to 256 MiB that
    the stand-in (and the bucket) declare `immutable`. First suspect, to be measured in one short browser batch.
  - every worker makes its own pack source: its own pack list, its own index reads, its own resident pyramid
    (levels 0..2 of the Earth and the Moon: 252 height tiles a worker, 2,016 for eight), and none has the boot
    pack; a worker runs ONE job at a time, so a job's reads are batched with nobody else's.
  - the origin-private cache has ONE owner (the page: it opens first); the workers' caches are read-only, every
    read of theirs first asks the cache for a file that is not there, and every read of the page waits for its
    own write (`await c.put`) before it is answered.
  RUNNING: the headless measurement of the workers' pattern (out/scratch/cold-start/workerPattern.ts: the real
  pack source and height authority against the bucket stand-in over data/packs, 20 ms a request).
  NEXT: the browser batch (the HTTP cache with ranged requests from eight workers, the cache's reads and writes
  in a worker), then the cure, then items 2 to 4.
