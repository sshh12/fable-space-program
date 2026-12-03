Status: BUILT AS OPTION 1 (universe-directory F12, 2026-12-03, the commit whose subject begins "universe-directory: (F12) request session-switch-10"). The constructor of `UniverseHost` makes the vessel codec (its last statement: `void this.codec`), so the hash of the definition library is paid where the host is constructed, on every path; NOTHING CHANGES IN src/session. The hash, the bytes of an `add` row and what a host without a vessel writes are what they were (the mission's hash d534fd6218d2189d with 596,915 steps on a snapshot with the change; `tests/universe/host-codec.test.ts`: a host that writes nothing ahead hashes the library once, at its constructor, and the turn that seats its first pilot hashes nothing). NOT MEASURED BY F12: the table's line "`UniverseHost.settle` at the seat under 7 ms" (out/scratch/session-round4/launchCost.ts is the session's). A HOST THAT WRITES AHEAD (a server's: `checkpoints` not null) STILL HASHES THE LIBRARY ONCE MORE AT ITS FIRST ISLAND'S FIRST CHECKPOINT: that is the island codec's own ask (src/sim/island/codec.ts), which option 3 (the hash kept per library object in src/core/defs/hash.ts, not this package's path) would take away for every caller.
From: session-switch (round 4, 2026-12-03)
Owner path: src/universe/host.ts (`UniverseHost`: `private get codec()`, line 718 at f4de7892 - `hashLibrary(this.u.defs)` at the host's FIRST vessel by value)
Blocking: yes for app-integration-1's line "no frame at or above 33 ms from the title to control enabled on the pad" (request app-integration-17): it is what is left of the frame that seats the first launch of a session, and nothing in src/session can move it

## Problem

A HOST MAKES THE HASH OF THE WHOLE DEFINITION LIBRARY THE FIRST TIME IT PUTS A VESSEL INTO AN ISLAND
(`moveIn` -> `add` -> `journalAdd` -> `encode` -> `get codec` -> `hashLibrary`: the canonical text of every
body, site, part, vehicle, rule and scenario, then its hash): 13 to 15 ms in one piece. In a session that
begins with a craft that is under the loading screen (`ready`). In the menu's universe (`local-universe`,
nobody in it) it is IN THE FRAME THAT SEATS THE FIRST LAUNCH: `universeHost.settle()` after
`directory.attach` is 20.6 ms there (median of 20 launches, each in a session of its own; the worst 22.8), of
which the hash is 13 to 15 ms. The session has no way to have it made earlier: the getter is private, and
with `checkpoints: null` nothing else of the host encodes a vessel.

## Evidence

`npx tsx out/scratch/session-round4/launchCost.ts` (20 launches of `meridian-lunar` on Ka Lae LC-1 into
`local-universe` with `mission: 'lunar-direct'`, each in a session of its own, driven by frames of
`advance(1/60)` and `snapshot()`; instance methods wrapped by name, and a CPU profile of the first and the
last launch with `PROFILE=1`, read by out/scratch/session-round4/profile.mjs). The frame that seats the launch,
after session-switch's round 4 took the collision surface out of it (it was 77 to 115 ms):

| Part of the seat's turn | ms, median of 20 launches (each in a new session) | the worst |
|---|---|---|
| `placeStart` (final) | 1.0 | 1.6 |
| `UniverseHost.enter` | 1.3 | 1.8 |
| `Universe.attach` | 1.1 | 1.3 |
| `UniverseHost.settle` | 20.6, of which by the profile `hashLibrary` 13.0 (first launch of the process) to 15.0 (third), `encodeVessel` 1.0 to 5.0, `createIsland` 1.0 | 22.8 |
| everything else of the session's | 1.0 | 1.5 |

(out/scratch/session-round4/before20.log, on an export of f4de7892.)

WHAT IT IS WORTH, MEASURED (e45e1bfd, the same 20 launches; `PRIME=1` has the harness read the private getter
before the launch, which no code of the session may do): the seat's turn 27.3 ms median, 31.1 worst, with the
hash in it (`UniverseHost.settle` 21.9, 24.7); 7.4 and 11.1 with the codec made ahead (`settle` 2.8, 6.3). It is
then the largest single task of a launch through the menu (out/scratch/session-round4/after20b.log,
after20prime.log). In Chrome (app-integration-1's run a3, 3474ad9e) 16.0 ms of continuations are left after the
seat's frame.

The same profile, the lines of the seat frame: `settle 21.00 > carryOut 20.00 > moveIn 18.50 > add 18.50 >
journalAdd 18.00 > encode 18.00 > get codec 13.00 > hashLibrary 13.00 > canonicalText 9.01, hashText 3.99`
(out/scratch/session-round4/launch-cold-before.cpuprofile; the warm one: `get codec 15.00`).

## Requested change

The host's vessel codec is made WHERE NO FRAME WAITS FOR IT, one of:

1. in the constructor of `UniverseHost` (one statement: the codec's two members are a function of
   `universe.defs` alone); a session then pays it while it is constructed, before `ready`, on every path; or
2. a public member, `UniverseHost.prepare(): void` ("make what the first vessel by value will need"), which
   `LocalSession` calls from its start (`initialise`, `initialiseEmpty`); or
3. `hashLibrary` kept per library object in src/core/defs/hash.ts (a `WeakMap<DefLibrary, string>`; the
   island codec asks the same hash, src/sim/island/codec.ts:208), and the session asks it at its start.

WHAT MUST NOT CHANGE: the hash, the bytes of an `add` row, what a host without a vessel writes to its store.
With 1 nothing changes in src/session; with 2 or 3 the session adds one call (say which in the resolution).
The check: the table above, `UniverseHost.settle` at the seat under 7 ms on the first launch of a session.

## The check, measured by the requester (session-switch round 4, on an export of 8b447207)

The same 20 launches (out/scratch/session-round4/head20.log): `UniverseHost.settle` at the seat 2.1 ms median,
6.8 the worst (the first launch of the process); the seat's turn 5.6 ms median, 11.9 the worst, 7.2 the worst of
the other 19 (it was 27.3 and 31.1 on e45e1bfd); the session from `createSession` to `ready` 26 ms where it was
14 (the hash is there now). The island at the seat and 100 ticks after is what it was (`a13ec30787a990d7`,
`410341d1f08dd263`). Nothing was changed in src/session for it.
