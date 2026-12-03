Status: open
From: server-persistence (builder 7)
Owner path: deploy/roles/dump.ts (the `dump` role)
Blocking: the brief's dump row of server-persistence (the dump's content and its restore), before the first compose run of it

## Problem
The dump role reads its change marker and names its excluded tables WITHOUT THE LOBBY'S SCHEMA, and excludes the
data of the two partitioned tables BY THEIR PARENTS ONLY. Found by reading both sides (2026-12-03); NOT RUN: the
embedded Windows bundle of the host stack has no `pg_dump`, so this is a statement about arguments and SQL, to
be proven in the pinned image.

1. THE MARKER IS NEVER FOUND. `deploy/roles/dump.ts` asks `select to_regclass('meta')` and then `select
   value::text from meta where key = 'change_seq'` on a plain connection. The server's tables are in the lobby's
   schema (`LOBBY_SCHEMA`, `lobby` on the stack: `server/db/schema.ts` creates the schema and every role
   connection sets `search_path` to it, `server/db/pool.ts`); a connection of the dump job has the database's
   default search path, where `meta` does not exist. So `marker` is null, the job logs `dump-no-marker` and
   EVERY DUE RUN DUMPS: an idle universe uploads 24 dumps a day, which is the case 15.3 names as the reason for
   the marker. (`meta.change_seq` itself is kept as 15.2 wants it: a heartbeat, the lease and a `usage_hour` row
   do not move it; `server/db/store.ts`.)
2. THE EXCLUSIONS MATCH NOTHING. `--exclude-table-data island_jrnl` (and `island_ckpt`, `usage_hour`): a pattern
   without a schema matches only tables visible in the search path of pg_dump's own connection (the rules of
   psql's `\d`), and the tables are in the lobby's schema. And `island_jrnl` and `island_ckpt` are PARTITIONED
   (by the hour; by five minutes: `server/db/store.ts`, `partition of`): their rows are in the partitions, which
   `--exclude-table-data` of the parent does not cover. As written the dump would carry every journal chunk and
   every checkpoint that the retention rule has not dropped yet.

## Evidence
`deploy/roles/dump.ts` lines 147 to 162 (the two queries, the argument list); `server/db/schema.ts` lines 70 to
85 and 130 to 131; `server/db/store.ts` lines 400 to 402 (the partitions) and 430 (the marker). No run.

## Requested change
Either of:
(a) the dump role takes the lobby's schema as a setting (`LOBBY_SCHEMA`, the game role's own variable) and
    - reads the marker as `select value::text from "<schema>".meta where key = 'change_seq'` (with
      `to_regclass('"<schema>".meta')` for the first-start case),
    - passes `--exclude-table-data-and-children=<schema>.island_jrnl`, `...=<schema>.island_ckpt` (PostgreSQL 16
      and later; the image installs client 18) and `--exclude-table-data=<schema>.usage_hour`,
    - and, since a restore must not need the excluded partitions: nothing more (the partitions' DDL is in the
      dump, empty; the store creates the partition of a period when it first writes into it);
(b) or the role asks a module of server/ for both (the schema is server-persistence's: a `dumpPlan(schema)` that
    returns the marker's SQL and pg_dump's arguments), which keeps the knowledge in one place. A successor of
    server-persistence builds that module if the lead prefers (b); deploy/ may import server/, not the reverse.

The restore tool and its test (an empty database, `pg_restore`, then the directory's own read: every passive
record back, the flights restart from their passive records) are server-persistence's and are not built.

## Workaround in place
None. Nothing runs the dump role on the host stack (no `pg_dump`); a compose run of it today would upload at
every due interval and include the journal and the checkpoints.
