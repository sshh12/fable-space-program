# netcode-client: independent review 1

Reviewer: independent (did not build the package). Date: 2026-12-03.

WHAT WAS REVIEWED. The package's own code at commit `84656e5a` (`src/client`, `labs/net`, `tests/net/client`,
`tests/unit/client`). Those paths did not change afterwards: `git diff --stat 84656e5a <sha> -- src/client
labs/net tests/net/client tests/unit/client` is empty for every later commit named here (`8541177e`,
`0f4b666a`, `408d74b5`). The simulation and the server's sender UNDER the client moved three times during the
review, and every result says which commit it is of:

| Commit | What is under the client |
|---|---|
| `84656e5a` | the package's own commit; the server's "structural loan" (6e6e8535) with its cap at 4 s |
| `8541177e` | the loan's cap at 6 s (the lead's commit for the budget seeds), AND contact-docking's pile (57c41887: an island welds its touching debris) |
| `408d74b5` | HEAD when the last sample was flown: the pile, and the state form 2 (bdf8786d) |

## VERDICT

**READY WITH CONDITIONS.** The core holds on checks the builders did not choose: no reversal in 252 unseen
seeds on either stream on three commits, the 18 solo flights and the observed flight to the builders' numbers,
and the ring on the island's state copy gives the server's island by hash wherever I probed it (across a
staging, a break-up, a dock, an undock, the own craft's destruction). The conditions, each a line:

1. THE LAB PAGE MUST COME UP IN CHROME AND ITS BATCH BE FLOWN GREEN: on the commit declared ready the package's
   browser batch is 1 of 7 (finding 1). Until then "the same client bundle runs in Chrome" is not shown for
   the final client by the package. (The reviewer's variant, the same pages with `process` defined for the
   one module that asks for it, is 6 of 6, the hidden tab on a real clock among them: the final client itself
   runs in Chrome. What is dead is the package's proof, by one unguarded line of its harness.)
2. THE OWN CRAFT'S LINE (no correction above 0.5 m outside a stall's second) IS NOT HELD AT 150 ms: 3 of my 14
   hard landings at 150 ms show the craft whole and sinking into the ground for a fifth to a third of a second
   and then its wreck 1.5 to 3.5 m away (finding 2). Build the builder's item 0, or the lead restates the line
   with the case named (a threshold watch that arms less than about 1.2 s before the event).
3. THE REPLICA MUST NOT LET GO OF THE LIVE ISLAND'S TERRAIN: twice a second (every `islandSlow` it compares)
   and at every restore that decodes, the session releases the pilot's craft's ground disc at the terrain
   authority and asks for it again (finding 3). Cure it and fly a landing on a ground that is not in memory
   for free before the first flight over real terrain.
4. A DOCK MUST NOT ASK FOR THE ISLAND: the checksum after a `merge` is looked up by the id the vessel had
   before it (finding 4).
5. THE ZERO-REVERSAL LINE'S HARNESS MUST KNOW A WELD: on the simulation as it now is the line's own assertion
   is red on wrecks that weld, on both streams (finding 5).
6. A SESSION WHOSE CRAFT IS GONE MUST SAY SO: with the stream that ends one operation early (request
   universe-directory-29) it keeps a one-part wreck that is not there and reads "seated" (finding 6).
7. AN `islandEnter` THAT CANNOT BE READ MUST NOT LEAVE THE SESSION DEAF (finding 7).

Not judged, as ordered: turning `COMPACT_OUTCOMES` / `WITHHOLD_POSES` on by default.

## How the checks were run

- Node suites and probes: `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=<sha>
  -- <command>` (an export of the commit, never the working tree). Short single-seed traces (under a minute)
  were run through `at-head` without the gate.
- The reviewer's probes are in `out/scratch/netcode-client-review/` (git-ignored; named with each finding).
  They listen to the builders' harness (`tests/net/client/harness`) or drive `PredictingReplica` against a
  twin island; none edits a file of the package.
- Browser: the package's batch as the hand-off gives it (the harness serves a snapshot of HEAD), then a
  variant of the reviewer's own (finding 1).
- Read line by line: `src/client/net/netSession.ts`, `src/client/net/replica.ts`, the harness
  (`world.ts`, `reversalRuns.ts`, `flights.ts`, parts of `server.ts`), `tests/unit/client/reconnect.test.ts`,
  `replica.test.ts` (first half), `tests/net/client/reversals.test.ts`, `flights.test.ts`, the browser spec
  and its configuration, `labs/net/ground.ts`. NOT read line by line: `near.ts`, `census.ts`, `stores.ts`,
  `wire.ts`, `keepAlive.ts`, `src/client/endpoints`, `identity`, `planning`, `poll` (they were only run, in
  the unit suite).

## Findings, most severe first

### 1. THE LAB PAGE DOES NOT COME UP IN CHROME ON THE COMMIT THAT IS "READY FOR REVIEW": the package's browser batch is 1 of 7 (blocker for the row "the same client bundle runs in Node and in Chrome"; no player meets it)

- What: every flight page of `labs/net` stops in its boot at "the server worker". The page's worker hosts
  `InProcessServer` of `tests/net/client/harness/server.ts`; its constructor calls `contactSettings()` (lines
  99 to 102), which reads `process.env['NET_CONTACT']` with no guard, and a browser's worker has no `process`.
  The function came with builder 7's contact-stream settings; builder 7 flew no browser batch.
- Evidence: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c
  tests/net/client/browser/playwright.config.ts`, pages a snapshot of HEAD = `0f4b666a`. Log:
  `out/scratch/netcode-client-review/browser-batch.log`. 1 passed (the identity page), 6 failed, each with
  `[test-api] the server worker: ReferenceError: process is not defined at contactSettings
  (tests/net/client/harness/server.ts:20:15) at new InProcessServer (...server.ts:103:18) at
  labs/net/server.worker.ts:60:13`, then `the boot stands at "the server worker" after 30 s`.
- Pictures: the batch wrote ONE, `out/screens/netcode-client/identity-first-load.png`. I looked at it: a dark
  page with five lines of light text top left: "net lab: identity", "created: LAB969391 (23cbe0c0-...)",
  "signature verified: true", "private key: private, extractable false, export: InvalidAccessError: Failed to
  execute 'exportKey' on 'SubtleCrypto': key is not extractable", "storage persisted: false   ephemeral:
  notPersistent   warn before the first ship: true". That is what it must show. THE OTHER 21 FILES
  IN THAT DIRECTORY ARE BUILDER 6's of 05:28 (pages of 3efbd328, the codec's copier): not pictures of the
  final client.
- Reproduce: the command above on any commit since `contactSettings` exists.
- The reviewer's variant (the same pages with `process` defined for that one module; the hidden tab in a
  Chrome of its own): 6 of 6, under "The browser, flown by the reviewer" in What holds.

### 2. A FORESEEABLE BREAK OF THE PILOT'S OWN CRAFT IS FLOWN THROUGH WHEN THE WATCH ARMS LATE: at 150 ms the craft sinks whole into the ground for 0.2 to 0.35 s, then its wreck appears 1.5 to 3.5 m away (major; the lead's line "the own craft takes no correction above 0.5 m outside a stall's second" is missed at 150 and at 300 ms)

- How often, on seeds the builders did not pick (1000 to 1251, the same on both streams and on 84656e5a,
  8541177e and 408d74b5): 3 of the 14 hard landings at 150 ms (seeds 1052, 1070: the break 16 ticks late,
  what is left 3.45 m off; 1232: 7 ticks, 1.51 m), 1 of 14 at 300 ms (1073: 13 ticks, 2.80 m), and 9 of the 28
  overheat runs at 300 ms (the canopy staged into the flow: the own craft put back WHOLE by 0.58 to 1.29 m).
  The compact stream's own assertion is red on 1052, 1070, 1232. The builders report 3 of about 56 at 150 ms
  (674, 926, 998); my sample has 3 of 14.
- What decides it: in all three the seeded fall ends 0.77 to 1.17 s after the run begins, so the island's
  threshold watch (two seconds before the ground) armed with the picture's lead barely drained: 30, 33 and
  130 ms of the 250 ms it needs at 150 ms. THE OTHER 11 LANDINGS AT 150 ms, whose watch had its two seconds,
  ARE RIGHT: the break is shown in the frame in which the picture reaches the tick it broke at (-17 to 0 ms),
  nothing stands and nothing jumps, 0 corrections (`foresee.ts`, SEEDS=1016,1034,1088,...).
- Frame by frame, seed 1052 at 150 ms (`SEEDS=1052 BEFORE=40 AFTER=700 node tools/dev/at-head.mjs
  --commit=84656e5a -- npx tsx C:/dev/fable-space-game/out/scratch/netcode-client-review/foresee.ts`; log
  `foresee-84656e5a-stated.log`; the same frames on the compact stream at 8541177e). Times are from the frame
  that shows the first event; the craft's origin is 8.96 m up when its feet touch:
  - -217 ms: the picture reaches the tick at which the server broke the craft (origin 8.96 m). The craft is
    drawn whole, 9 parts.
  - -217 to 0 ms (13 frames): the craft is drawn WHOLE and goes on down at 8 m/s: origin 8.96 to 7.58 m, its
    feet 1.4 m under the ground. (The replica never decides a threshold outcome; it does not stop the craft
    at the ground either.)
  - 0 ms: the frame carries `touchdown` and four `jointBroken` (the sound and the effects of the hit), with
    the craft still whole and still sinking. The server's craft at that tick is 1.08 m higher.
  - 0 to +117 ms (8 frames): still whole, still sinking: origin 6.83 m, feet 2.1 m under the ground; the
    server's craft is by then 3.45 m higher and rising.
  - +133 ms: `partDestroyed`, `explosion`; the craft has 6 parts and is drawn 3.45 m higher than a frame
    before (one correction, "wreck": not blended), then rises at 17 m/s as the server's does.
  So: 21 frames (350 ms) of a whole lander sinking 2.1 m into the ground, the bang in the middle of it, then
  the wreck 3.45 m up in one frame.
- When a player meets it: whenever the watch arms late. A seat taken, an island sent again or a link that
  comes back in the last second before a hit; a collision with another craft; and on real terrain a craft
  that flies into rising ground (the watch measures clearance over speed under the craft; the suites' ground
  is flat, so this is not flown). A player at 150 ms sees it plainly.
- Severity: major for the crash it happens in (a crash is seen once and remembered), not a blocker: nothing
  is reversed, and what is drawn after the correction is the server's.

### 3. THE REPLICA LETS GO OF THE LIVE ISLAND'S TERRAIN HOLDS: twice a second while `islandSlow` is compared, and at every restore that decodes (major RISK, proven as a mechanism, its effect on real ground NOT flown by anyone)

- What: `PredictingReplica.checkSlow` (replica.ts 655 to 708) makes a second island of the ring's copy
  (`this.copier.island(copy)`, a `decodeIsland` with the session's own `deps`) and disposes it in `finally`.
  `Island.dispose` (src/sim/island/island.ts 796) drops the policy's slots `vessel:<id>` and `impact:<id>`
  of every member, and the body's slot when the island holds its body's ground (`dropGround`; this last by
  reading only: on the suites' ground no island ever holds it). The policy is the session's one `SessionPolicy`, and
  the slots have the names the LIVE island holds its ground under. So every compared `islandSlow` (2 Hz)
  releases the pilot's craft's disc and its impact hint's disc at the terrain authority; the live island asks
  again at its next look. The same in `stateCopier.restore` / `codecCopier.restore` when a restore decodes
  (the new island is made first, then `held.dispose()` drops the slots the new one holds under the same
  names), and in `stateCopier.bytes` (the suites' hash line only).
- Why nobody saw it: the suites' ground (`flatTerrain`) and the lab's (`labs/net/ground.ts`) have `release:
  () => undefined` and a disc that is in at once.
- Evidence (`terrain.ts`: the client's terrain counts, and answers a disc one turn of the event loop later).
  `NOHASH=1 SEEDS=1016,1002 node tools/dev/at-head.mjs --commit=84656e5a -- npx tsx
  C:/dev/fable-space-game/out/scratch/netcode-client-review/terrain.ts`:
  - seed 1016, a landing at 150 ms WITH NO RESTORE AT ALL: discs asked for 37, slots released 37
    (`vessel:meridian-lunar` 18, `impact:meridian-lunar` 18) in 16 s, the same on both copiers; 19 of 961
    frames began with a terrain request of the session in flight. With `NOSLOW=1` (the replica handed no
    `islandSlow`): 3 and 3, 2 frames.
  - seed 1002, a staging run: without `islandSlow` the state copier (2 restores by a decode) releases 54
    slots, the codec's copier (38 by a decode) 245.
- What a player would meet: NOT KNOWN, and that is the finding. With a real authority a released disc may be
  unpinned and evicted, a disc asked again is a promise the app's loop waits on (ARCHITECTURE 17.2), and on a
  lazily served body the body's own slot goes with `dropGround` ("a lazily served body no slot holds any more
  is released there", terrainPolicy.ts 311). The candidates are a hitch twice a second in the last minutes
  of a landing, a replica that steps some ticks on coarser ground than the server's (corrections at the
  ground), or a held clock. The first flight over real ground is the joint gate's; this should not be found
  there.
- Reproduce: the command above. Cure (not mine to make): the island read for `islandSlow` and the island a
  restore replaces must not release slots another island of the same policy holds.

### 4. EVERY HARD DOCK ASKS FOR THE ISLAND AGAIN: the checksum after a `merge` is looked up by the vessel's id from before it (minor for a player today: contact is outside the package's acceptance; a certain red in the joint gate's "no resync")

- What: `PredictingReplica.compareChecksums` (replica.ts 1061) takes `island.member(vesselId)` and
  `island.checksumOf(vesselId)` with the operation's `vesselId`, which by contract is "the id it had BEFORE
  the operation" (src/sim/island/api.ts, `AppliedOp`), while the checksum is "for the vessel the operation
  leaves at the body's first slot". A merge leaves a vessel with a NEW id (`a~station~<tick>`), so the lookup
  finds nothing: `checksum: after "merge" on "station" at tick ... the replica holds no such vessel, the
  server 23 parts`, and `needsResync` is set.
- Evidence (`structure.ts`: the client's `PredictingReplica` 18 ticks ahead of a twin island; two craft dock,
  the pilot undocks, the server destroys her craft): in all 12 flights (both copiers, outcomes 6, 40 and 100
  ticks late, commands on time and late) the dock asks for the island 1 to 3 times, each for this reason. It
  is a false alarm: with the island NOT sent again (`IGNORE_MERGE_CHECKSUM=1`) the replica is still the
  server's island by hash after the dock, and the mismatch then fires at every replay through the merge (13
  times with outcomes 100 ticks late).
- Reproduce: `node tools/dev/at-head.mjs --commit=84656e5a -- npx tsx
  C:/dev/fable-space-game/out/scratch/netcode-client-review/structure.ts` (log `structure-84656e5a.log`).
- For a player: an island sent again at the moment of the hard dock (some kB to tens of kB, the session's
  "entered" path), no visible jump in the probe (corrections of millimetres).

### 5. ON THE SIMULATION AS IT NOW IS (the pile, 57c41887) THE ZERO-REVERSAL LINE'S OWN ASSERTION IS RED, AND A WELD THAT BREAKS AGAIN IS DRAWN AS A PIECE THAT VANISHES FOR ONE FRAME ("the client meeting the pile"; the harness is the package's, the flicker is the simulation's; minor)

- What the harness does: `Bot.frame` (harness/world.ts) counts a vessel with more parts than a frame before
  as "pieces rejoined" and a vessel that is drawn again as "vanished and drawn again". A weld of the server
  (`remove` + `replace`) is both. The session's own count of reversals stays 0.
- Evidence, only on commits with the pile (`rejoin.ts` traces which vessel, which frame, which operations):
  - the builder's budget seed 450 (compact, 8541177e): `a vessel gained parts in 1 frame(s)`: the server
    welded `fairing#panel2` and `descent-stage` into `m3` (1 to 3 parts) at one tick, as two `remove` and two
    `replace`; the client applied them at that tick.
  - seed 1116 (staging, 0 ms; red on 8541177e on both streams and on 408d74b5): the server welds
    `landing-legs` and `fairing#panel1` into `fairing#panel0` at tick ...796, SPLITS `panel0` again at ...797,
    welds `landing-legs` and `panel3` into `panel2` at ...800 and splits that at ...805. On screen
    `landing-legs` vanishes for one frame, comes back, vanishes for three frames, comes back.
  - On 84656e5a (no pile) the same seeds are clean.
- Also only with the pile, seed 1116 on the compact stream: an outcome 68 to 72 ticks behind the picture at a
  round trip of 0 ms, a piece put back 20.80 m where its bound is 11.03 m (22.02 / 11.04 on 408d74b5), and
  the own craft's own break shown 23 ticks late (240 ticks on 408d74b5; "the server's rule" by the harness's
  naming). Records that waited in the session's budget in a wreck that welds: the server's stream, not traced
  further here.
- Reproduce: `SEEDS=1116 NET_CONTACT=compact,withhold node tools/dev/at-head.mjs --commit=8541177e -- npx tsx
  C:/dev/fable-space-game/out/scratch/netcode-client-review/rejoin.ts`.
- For the lead: the harness must tell a weld from a rejoin (the server's `AdvanceReport.merged`, or the
  `remove`/`replace` pair of one tick); and a weld that breaks at the next tick is the pile's to look at.

### 6. THE PILOT'S OWN CRAFT DESTROYED WHOLE: the stream ends one operation early (the universe's, request universe-directory-29) and the client then keeps a one-part wreck that is not there, reads "seated", and takes commands (minor: it does not hang, it shows the events, and the pilot can fly again)

- `ownGone.ts` (the lander into the lunar ground at 150 m/s, at 150 and at 0 ms; `node tools/dev/at-head.mjs
  --commit=84656e5a -- npx tsx C:/dev/fable-space-game/out/scratch/netcode-client-review/ownGone.ts`):
  - THE SERVER: `touchdown`, 4 `jointBroken`, 9 `partDestroyed`, 3 `explosion`, `crewLost`, 2
    `vesselRemoved`; 8 operations (5 `destroy`, 3 `outcome`); the pilot's record has no vessel, no island.
  - THE STREAM AS THE SESSION HEARD IT: 7 of the 8 operations. The last `destroy`, the one that ends the
    craft, never arrives. This is what the server's builder found at the host's level, seen from the client.
  - THE PICTURE: 9 parts, then 6, 3, 1 within 0.1 s, with the events shown as they come, `crewLost` and the
    own craft's `vesselRemoved` among them. THEN, FOR AS LONG AS I WATCHED (12 s): the replica holds
    `meridian-lunar` with 1 part, the snapshot draws it and names it active and followed, `seated` is true,
    the link is online, a stage command is taken as pending. No resync is asked, nothing is counted.
  - CAN SHE FLY AGAIN: yes. An attach to another craft of hers on the same session is answered ok, the
    island comes, her lever reaches the server (throttle 1).
- At the replica's level, when the `destroy` DOES arrive (`structure.ts`, third phase): the replica is the
  server's island by hash after the own craft's destruction, on both copiers, in 12 of 12 flights.
- What is the client's: it acts on nothing but operations. The reliable event stream told it `vesselRemoved`
  of the vessel it sits in, and no frame of that island comes any more; a session that still "sits" in that
  vessel seconds later could say so (`seated` false, the wreck kept in view as `view.lose` does for a
  departure). Whoever cures the stream, the client should not depend on its last operation.

### 7. AN `islandEnter` THAT CANNOT BE INFLATED LEAVES THE SESSION DEAF FOR GOOD, WITH THE LINK "ONLINE"; one that inflates to bytes that are no island is an unhandled rejection that drops the messages behind it (minor for a player; an operator meets it after a deploy that changes what a blob is)

- What: `NetSession.receive` (netSession.ts 1357) opens a gate, `void inflate(...).then(...)` with no
  rejection handler. A blob that does not inflate: the gate is never closed, every later message is pushed
  into it (an unbounded array), nothing is applied, the picture runs on prediction, nothing is asked again.
  A blob that inflates but does not decode: `this.gate = null; this.entered(...)` throws inside the `then`,
  the messages held behind it are never replayed, the rejection is unhandled (a Node bot ends there).
- Evidence (`gate.ts`): "[not deflate] six seconds later: unhandled rejections ["TypeError"]; the gate HOLDS
  180 messages; link online; the picture's tick ran on by 718 ticks; resyncs asked 0"; "[deflate of bytes
  that are no island] unhandled rejections ["IslandOpError: island: not an island blob"]; the gate is open".
- Reproduce: `node tools/dev/at-head.mjs --commit=84656e5a -- npx tsx
  C:/dev/fable-space-game/out/scratch/netcode-client-review/gate.ts`.

### 8. A SESSION THAT WAS TAKEN OVER FLIES ON; AND THE PACKAGE'S HARNESS NEVER GIVES THE SECOND SESSION AN ISLAND, SO THE TAKE-OVER IS PROVEN ONLY AS TWO LINK STATES (minor; the first half is the app's to handle, the second is a hole in the proof)

- `edges.ts`, scenario E (`ONLY=E`, and `RESYNC_ON_TAKEOVER=1 ONLY=E`), at 84656e5a:
  - As the harness is: the second session is "online", its attach is answered ok, it receives keys and deltas
    (`islandKey` 14, `islandDelta` 405) and NO `islandEnter`: 0 islands entered, `ready` never resolves, its
    replica has no island, a command answers "No vessel". The harness's `verifyAuth` does not do what the
    real shard does when a session opens (`server/shard/core.ts` 569: `this.feed.resync(accountId)`, "its
    next messages hold the island"). The package's test (`reconnect.test.ts`, "TAKEN OVER") asserts the two
    link states and nothing of the second session's picture.
  - With the island sent as the real shard sends it: the second session works (island entered, its lever
    closes the server's throttle, its command is answered).
  - THE FIRST SESSION, after `takenOver`: `seated` stays true, its picture runs on in real time (598 ticks in
    5 s) with the throttle open that the second pilot closed, a command given on it is taken as pending, and
    ten seconds on its craft is drawn 661 m from where the second session draws it. The link store says
    `takenOver`; nothing else stops it. An app that does not stop drawing on that state shows a false world.

### 9. DURING AN OUTAGE THE PICTURE OBEYS LEVERS NO SERVER HAS; AT THE RESUME THE CRAFT IS PUT BACK BY WHAT THEY CHANGED (minor; a decision to state, not a defect of the code)

- `edges.ts` A: the link is cut in a burn, the pilot closes her throttle one second into the outage. On
  screen the engine is off for the rest of it; the server's latch keeps it open. Online again 8.98 s after the
  cut (5 s of outage, then the backoff's next attempt): the island comes, the craft is put back 138.6 m, the
  HUD's event reads RESYNCED, the server's throttle closes 300 ms after the link is back, one lever sample is
  told dropped. Afterwards the own craft is drawn on the server's to 0.000 mm. With no lever touched (the
  builders' test) there is no jump. ARCHITECTURE 13.5 says "beyond that the player sees their own inputs lag,
  never a false world"; for the length of an outage this is a world with her inputs and without the
  server's. Say in the HUD's link state what the picture is worth while it reads "reconnecting".

### 10. WHAT THE DRAIN COSTS THE PILOT, REPRODUCED (minor; the builders' numbers stand)

`levers.ts` at 84656e5a (`node tools/dev/at-head.mjs --commit=84656e5a -- npx tsx
C:/dev/fable-space-game/out/scratch/netcode-client-review/levers.ts`; log `levers-84656e5a.log`):

| | 0 ms | 150 ms | 300 ms | the builders |
|---|---|---|---|---|
| the throttle acts on screen, in free flight on an orbit | 0 ms | 0 ms | 0 ms | - |
| falling, the lever given about 1 s before the ground (under the watch) | 67 ms (drain 42) | 133 ms (drain 114) | 167 ms (drain 127) | - |
| standing on the ground 4 s after a soft landing, awake | 67 ms | 217 ms | 317 to 383 ms | 60 / 208 / 360 ms |
| the same 25 s after the landing | 67 ms (still awake) | 217 ms (still awake) | 0 ms (asleep) | - |
| a soft landing (the scripted pilot, 1.0 m/s): the picture runs slower than 0.97 for | 1.4 s (0.95) | 2.2 s (0.86 to 0.95) | 2.8 s (0.82 to 0.91) | 1.2 to 2.2 s |
| the drain at the touchdown | 60 ms | 208 ms | 360 ms | |

What a player at 150 ms would notice, in my judgement:
- THE HARD LANDING WHOSE WATCH HAD ITS TWO SECONDS: nothing wrong. The last two seconds run 9 to 14 % slow; in
  a fall that reads as nothing.
- THE HARD LANDING OR COLLISION WHOSE WATCH ARMED LATE (finding 2): yes, plainly.
- THE SOFT LANDING: the slow-down itself, no (0.2 s more over the last two seconds). The lever, perhaps: in
  the last second of a powered descent, where the throttle is worked hardest, the engine answers on screen
  0.13 to 0.2 s after the key, where it answered at once all the way down. The server applies the lever when
  it always did; only the picture is late, so the landing is not harder, it feels softer in the hand.
- STANDING ON THE GROUND, AWAKE: yes, when she opens the throttle to lift off again: nothing for a fifth of a
  second. And the craft stayed awake for the 25 s I watched at 0 and 150 ms after a touch of throttle, so
  this is not a matter of the first seconds after a landing.

### 11. PROOFS THAT CANNOT FAIL, OR DO NOT PROVE WHAT THEIR NAME SAYS (note)

- `tests/unit/client/crash.test.ts` 114: `(COMPACT ? it : it.fails)('seed 6: no frame states a member of
  which an outcome ... has not been sent, and the island is never asked for again')`. On the stream the
  servers send today the unit suite is green BECAUSE this case fails (272 passed, 1 expected fail), and
  `it.fails` is satisfied by any throw. It is honest about what it marks; it is still a real fault of the
  default stream shown as green, and it stops guarding the moment anything else in that test throws.
- The flight test records `hashesDifferent` and asserts nothing on it. In my flight of the 18 it is not
  zero: the powered descents have 46 to 91 settled control ticks whose hash is not the server's (of 6,865 to
  14,719), the entries 4 to 10, the ascent at 300 ms 1. The seeded line does not record hashes at all; my
  probe did (below): 1.2 % of the settled control ticks of break-up runs differ, identically on both
  copiers. Nobody has said what those ticks are (a watched member held at its limits is my guess, untraced).
- The observed flight has NO SAMPLE in three of its tiers: `nearCoasting` (ARCHITECTURE 13.5: 1 m within
  20 km), `islandCoasting` and `islandThrusting` all compare 0 states. The bound "1 m within 20 km" is
  asserted nowhere in `tests/net/client`.
- "TAKEN OVER" (finding 8) and "A DISCONNECT OF 5 s" (`corrections.maxSize < 5` is the only bound on the
  jump) prove less than their titles.
- The browser spec asserts neither corrections nor RESYNCED nor resyncs in the landings, and in the ascent
  not the corrections; the hand-off's "corrections 0" is in the read-outs only.
- The cost bounds are asserted only under `COST_ASSERT=1`. That is right for a correctness gate (no
  wall-clock assertion runs in it: checked), and it means the two cost rows are held by nobody.

### 12. TWO THINGS THAT GROW WITHOUT A BOUND (note)

- `ReplicaStats.correctionSizes` (replica.ts 72, 1231) takes one number per correction for the life of the
  replica, and `NetSession.netStats()` walks it at every call. A session with stalls makes hundreds a minute
  (the ascent at 300 ms with stalls: 1,495 in ten minutes).
- `PredictingReplica.reported` (replica.ts 385) keeps the last control state of every vessel id a frame ever
  named, until the next `islandEnter`.
  (Checked and bounded: the ring, `ops`, `states`, `told`, `samples`, `made`, `own` by `trim`; `predicted`,
  `told` of the session by time; `removed` at 4,096; `commandAnswered` at 64; `correctionLog` at 512.)

## What holds (the reviewer's own numbers beside the builders')

### The seeded line on seeds the builders did not pick (seeds 1000 to 1251: 252 runs, 14 of each kind at each profile)

`NET=1 NET_CONTACT=<stream> REVERSAL_FROM=1000 REVERSAL_COUNT=252 REVERSAL_REPORT=<abs>.jsonl node
tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=<sha> -- npx vitest run
tests/net/client/reversals.test.ts`, read with the reviewer's `sum.mjs`. Reports:
`out/scratch/netcode-client-review/rev-{stated,compact}-1000[-<sha>].jsonl`.

| | STATED, 84656e5a | COMPACT, 84656e5a | COMPACT, 8541177e (cap 6 s, the pile) | STATED, 8541177e | COMPACT, 408d74b5 (HEAD: pile, form 2) |
|---|---|---|---|---|---|
| reversals (the session's count) | 0 | 0 | 0 | 0 | 0 |
| staging events shown of the server's; twice | 440 of 440; 0 | 440 of 440; 0 | 440 of 440; 0 | 440 of 440; 0 | 440 of 440; 0 |
| threshold outcomes shown; before the server | 14,006; 0 | 14,033; 0 | 14,119; 0 | 14,096; 0 | 14,109; 0 |
| predictions open at the end | 0 | 0 | 0 | 0 | 0 |
| "pieces rejoined" / "drawn again" by the harness | 0 / 0 | 0 / 0 | 2 / 3, seed 1116: welds (finding 5) | 2 / 3, seed 1116 | 2 / 3, seed 1116 |
| the island asked for again | 82 in 60 of 84 staging runs, 11 RESYNCED | 0 | 0 | 59 in 42 of 84 staging runs, 14 RESYNCED | 0 |
| outcomes that arrived after a frame had stated their member | 1,342 of 6,276 (up to 325 ticks) | 0 of 12,690 | 0 of 12,887 | 1,407 of 7,073 (up to 381 ticks) | 0 of 12,886 |
| the own craft put back WHOLE by more than 0.5 m outside a stall's second | 11 runs: 9 overheat at 300 ms (0.58 to 1.29 m); staging 1191 (2.73 m), 1215 (10.68 m) | 9 runs, all overheat at 300 ms | the same 9 | 11 runs: the 9, staging 1050 (0.77 m), 1191 (2.73 m) | the same 9 |
| the own craft's break shown more than two frames late outside a stall's second | 1052, 1070, 1232 (150 ms), 1073 (300 ms) | the same four | the four, and 1116 (23 ticks) | the four | the four, and 1116 (240 ticks) |
| a piece beyond max(5 m, speed x 0.3 s) outside a stall's second | 13 staging runs (worst 33.10 m against 18.81 m) | none | 1116 (20.80 m against 11.03 m) | 13 staging runs (worst 37.93 m against 9.95 m) | 1116 (22.02 m against 11.04 m) |
| the line's own assertion | green (the restated line is printed, not held, on this stream) | RED: 1052, 1070, 1232 | RED: those three and 1116 | RED: 1116 (the welds) | RED: those three and 1116 |

Read against the lead's lines, per stream:
- ZERO REVERSALS: held on both streams on every commit flown.
- NO FRAME OF A MEMBER AHEAD OF ITS CONTACT OUTCOME: held on the compact stream (0 of 12,690 / 12,887 /
  12,886); not on the stated-pose stream (about a fifth of the outcomes, in 83 of 84 staging runs), which is
  the stream's known fault and the reason the island is asked for again there.
- THE OWN CRAFT WITHIN 0.5 m OUTSIDE A STALL'S SECOND: NOT held on either stream (finding 2). Without the
  late-armed landings and the canopies at 300 ms it holds on the compact stream in every run but 1116 on the
  commits with the pile.
- A PIECE WITHIN max(5 m, speed x 0.3 s): held on the compact stream on 84656e5a (252 of 252); one run
  misses it on the commits with the pile (1116). Not held on the stated-pose stream (13 staging runs).
- Beside the builders' thousand (seeds 0 to 999 on 43f52f91, before the loan): the zero-reversal row agrees.
  The stated-pose stream asks for its island in 60 of 84 staging runs here against 325 of 334 there, and no
  staging run of the compact stream misses the restated line on 84656e5a against 13 of 334 there: the loan.

### The builder's budget seeds on the server's commit (8541177e, the compact stream)

`NET_CONTACT=compact,withhold SEEDS=21,132,363,396,450,510,546,585,744,777,171,702,906,921 node
tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=8541177e -- npx tsx
C:/dev/fable-space-game/out/scratch/netcode-client/b7-seed.ts` (log `budget-seeds-8541177e.log`): ALL 14 HOLD
THE RESTATED LINE (own craft put back 0, own breaks late 0, pieces beyond their bound 0), 0 reversals, 0
resyncs, no frame ahead of an outcome (0 of 1,808 outcomes). One, seed 450, is flagged by the line for "a
vessel gained parts in 1 frame": a weld of the pile (finding 5). The name "the server's rule" in
`knownMissOf` covers nothing in these fourteen any more; in my own sample it covers seed 1116 on the commits
with the pile.

### The ring on the island's state copy, across structure

- AT THE REPLICA'S LEVEL (`structure.ts`, 84656e5a): the client's `PredictingReplica` 18 ticks ahead of a twin
  island; two craft dock (16 `capture`, 311 `outcome`, 1 `merge`), the pilot undocks (her own command, shown
  at once, re-timed by the server), the server destroys her craft. Outcomes arrive 6, 40 or 100 ticks late
  (so the restore they bring goes back across the structural operations after them), her switch every 37
  ticks reaches the server late every other time, on both copiers: 12 flights, 36 comparisons with the server
  brought to the replica's tick, 36 OF 36 EQUAL BY HASH. The state copier restored across a shape 1 to 5
  times a flight (13 with the resync of finding 4 switched off, still equal by hash). A first form of the
  probe showed a difference after the destroy; that was the probe's (its server stepped a resting island where
  a host advances it on rails), and the control `destroyLockstep.ts` shows the island's own replica equal.
- IN THE SEEDED RUNS (`ringhash.ts`: each seed flown on the state copy and on the codec's copier): 108 seeds
  of the compact stream on 8541177e (the welds in it) and 54 of the stated-pose stream on 84656e5a. THE TWO
  COPIERS GIVE ONE RESULT RECORD IN 162 OF 162 SEEDS, and the same hash counts: 3,221 rollbacks (state copy:
  3,053 in place, 168 by a decode of another shape), 636 of 54,606 settled control ticks not the server's on
  either copier; 1,720 rollbacks (1,522 / 198), 249 of 27,024.
- "A correction that arrives while another replay is in flight": a replay is synchronous inside `advance`, so
  nothing arrives during one. What can interleave is the inflating of an `islandEnter` (the gate holds the
  stream in order: read, and finding 7 for its failure) and an island asked for while the pilot works her
  levers (`edges.ts` D, at 150 and 300 ms: three islands for three asks, the server's throttle the pilot's at
  the end, no lever lost, the own craft on the server's to 0.000 mm, 0 of 111 and 0 of 107 hashes differ, one
  correction of 5 cm at 300 ms).

### The 18 solo flights and the observed flight (84656e5a)

`NET=1 FLIGHT_REPORT=<abs> OBSERVED_REPORT=<abs> ... npx vitest run tests/net/client/flights.test.ts
tests/net/client/observed.test.ts`: 2 files, 3 tests passed. 18 OF 18 FLIGHTS COMPLETED; no correction beyond
tolerance outside a stall's second in any; without stalls no correction beyond tolerance at all (the largest
0.10 mm); no reversal, no resync, nothing above 5 m. EVERY COUNTED FIELD OF EVERY FLIGHT EQUALS THE BUILDERS'
REPORT of 43f52f91 (corrections, beyond tolerance, largest, re-timed, hashes compared and different): 18 of
18. The largest with stalls: ascent 61 mm (150 ms) and 114 mm (300 ms), descent 1.5 and 3.6 mm.
The observed flight: under thrust 2.57 m within 20 km (bound 5) and 14.33 m beyond (50); coasting beyond 20 km
1.18 m (2); at rest 0.001 m; each staging event once; with the reach raised 14.78 m and 1.21 m. The builders'
numbers to the digit. (Three tiers have no sample: finding 11.)

### The unit suite

`npx vitest run src/client tests/unit/client tools/dev/boundaries.test.ts`: on 84656e5a (stated) 23 files,
272 passed, 1 expected fail; with `NET_CONTACT=compact,withhold` on 8541177e 23 files, 273 passed. The
boundary rules are in it and green (the client imports no server code).

### The two cost rows (84656e5a, through the CPU gate beside other builders' jobs: provisional)

| Row | The builders' bench (`cost.test.ts`), flown by me | The builders' report | A bench of my own (`cost.ts`) |
|---|---|---|---|
| a frame with two vessels, p99 1.5 ms | median 0.28, p99 1.35, largest 4.8 ms: MET | 0.23 / 0.69 | the scripted ascent at 150 ms, the frames with two vessels in the island (up to 42 parts): median 0.19, p99 0.62, largest 9.5 ms (16,502 frames): MET |
| a restore and replay of ten craft, 2 ms | 18 ticks: median 1.32, p99 2.60, largest 2.85 ms: met at the median, MISSED at the p99 | 1.25 / 2.76 | 17 ticks, the pilot's own lever re-timed: median 1.02, p99 1.72, largest 1.75 ms (300): met |

The replay row stands at its bound: which side of 2 ms its p99 falls on depends on the bench and the load.
Outside the rows: with 7 vessels in the island the frame's p99 is 3.35 ms (125 frames), and single frames of
5 to 9.5 ms occur in every measurement (not traced; a collector's pause is my guess).

### The browser, flown by the reviewer (the final client in Chrome 158; pages a snapshot of HEAD = `8412955f`, the package's paths those of 84656e5a)

`node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c
out/scratch/netcode-client-review/browser/playwright.config.ts` (spec `browser/net-shim.spec.ts` beside it; log
`browser-batch-shim.log`): the package's tests with ONE difference, the module
`tests/net/client/harness/server.ts` is served with `const process = { env: {} };` before it (so the stream is
the harness's default, every pose stated). 6 OF 6 PASSED. Pictures: `out/screens/netcode-client-review/`.

- THE ASCENT, 30 s at 150 ms: 1,802 frames; link online, round trip 151.5 ms, margin 33 ms, lead 113 ms;
  corrections 0, rollbacks 0, reversals 0, no resync, 1 island entered, 43 `islandSlow` compared and none
  differed; the session's frame on the page's thread median 0.54 ms, p99 1.17 ms, the longest 15.2 ms;
  planning in its worker, the longest piece on the page's thread 0.29 ms; 736 m up, 70.8 m/s, 35.3 MN.
  `ascent-30s.png`: three lines of read-outs top left on a dark page ("link online", "lowest point 686.26 m",
  "parts 38 (42 in view, 2 vessels)", "rtt 151 ms lead 113 ms drain 0 ms margin 33 ms corrections 0
  reversals 0"), nothing else (the stack is out of the frame). Right.
- THE FOUR HARD LANDINGS (50 m, at rest; 12.7 m/s at the ground). No reversal, no resync, nothing RESYNCED
  in any. Numbers beside builder 6's of 3efbd328 (the codec's copier), read from the same `landing-*.json`:

  | | 0 ms | 150 ms | 300 ms | 150 ms, no drain |
  |---|---|---|---|---|
  | the break shown after the server made it | 5 ms (b6: 9) | 109 ms (99) | 182 ms (153) | 106 ms (109) |
  | the whole craft's lowest point in the frame before the break is shown | -0.97 m (-1.00) | -1.14 m (-0.99) | -1.15 m (-0.72) | -3.97 m (-4.13) |
  | frames with it more than 5 cm under the ground | 6 (6) | 7 (6) | 7 (4) | 20 (21) |
  | the origin's step in the frame the break is shown | -0.19 m | +0.21 m | +0.25 m | +6.43 m |
  | the drain reached (the lead) | 110 (77) ms | 252 (143) ms | 275 (218) ms | 0 (151) ms |
  | the picture's rate in the two seconds before | 0.91 to 0.96 | 0.86 | 0.82 to 0.87 | 1.00 |
  | corrections | 0 | 1, under 0.05 mm | 1, under 0.05 mm | 1 of 6.25 m |

  THE STATE COPY CHANGED NOTHING THAT CAN BE SEEN: with the drain the wreck appears within a quarter of a
  metre of where the whole craft was drawn, at every latency. Two things are NOT as the hand-off describes
  them, in builder 6's own records as in mine: (a) "no silhouette reaches below the ground line" holds for
  the strobe's silhouettes (one every 200 ms) and not for the frames: the whole craft is drawn with its
  lowest point up to 1.0 to 1.15 m under the ground in the six or seven frames before the break, AT 0 ms TOO,
  where the picture is the server's to 5 ms. Most of it is the server's own craft, which goes 0.6 to 0.9 m
  down before the server breaks it (the simulation's to look at, like the cabin thrown back up at 12.6 m/s);
  the picture's own share is at most 0.26 m. (b) the wreck's read-outs say "corrections 1" at 150 and 300 ms,
  not 0. At 300 ms the drain is 275 of the 401 ms it aims for when the craft hits: not wholly drained.
- THE PICTURES OF THE LANDINGS, each looked at:
  - `landing-rtt{0,150,300}-falling.png`, `landing-rtt150-nodrain-falling.png`: read-outs ("landing", the
    round trip, "drain on" / "drain off", "link online", "flying", lowest point 37.8 to 38.7 m, vertical -2.7
    to -3.2 m/s, parts 9, corrections 0, reversals 0), `legsToggled` at the right, the ground band along
    the bottom, the craft above the frame. Right.
  - `landing-rtt0-strobe.png`: silhouettes every 200 ms down ONE unbroken line; the drawn origin (blue) and
    the server's (red) on top of each other in the last second; the red line "the server broke it" and the
    yellow "the break is shown" one on the other; the last whole silhouette with its stage just over the
    ground line; at the yellow line the cabin alone, then the cabin rising. Right.
  - `landing-rtt150-strobe.png`: the same, the two lines about 110 ms apart; the blue line runs on down
    between them to about 7.9 m and turns in a V with no gap. Right.
  - `landing-rtt300-strobe.png`: the two lines about 180 ms apart; in the last second the server's red marks
    run 1 to 2 m below the blue line and, after the break, above it (a picture drained by a quarter of a
    second at 12 m/s, as it must be); the blue line is unbroken. Right.
  - `landing-rtt150-nodrain-strobe.png`: THE COMPARISON, AND IT LOOKS WRONG AS IT MUST: the last whole
    silhouette has its stage from about -1.7 m to +1.6 m, through the ground line; the blue line runs down
    to about 5 m, ENDS, and starts again at about 11.5 m at the yellow line.
  - `landing-rtt150-film.png`, `landing-rtt300-film.png` (whole), `landing-rtt0-film.png`,
    `landing-rtt150-nodrain-film.png` (the cells around the break): every frame a cell with its time; the
    whole craft (the cabin on the wide stage) a little lower in each; in the three or four cells before
    "0 ms" the stage's base lies in the ground band (by up to about a metre; without the drain the stage is
    wholly under it at -25 ms); in "0 ms" the cabin alone, with an orange bar on the ground where the stage
    was at 0 and 150 ms and WITHOUT one at 300 ms; after it the cabin alone, higher in each cell.
  - `landing-*-wreck.png` (4): "landed"; the cabin alone, two boxes one on the other, mid-frame, lowest point
    16.3 m (19.3 without the drain), going up at 12.61 m/s; parts 6; the list touchdown, partDestroyed,
    explosion, partDestroyed, vesselRemoved, partDestroyed, vesselRemoved; reversals 0; drain 110, 252,
    275 ms and 0. Right, but for "corrections 1" at 150 and 300 ms.
- A REALLY HIDDEN TAB FOR 60 s, ON A REAL CLOCK. Under Playwright a page cannot be hidden (it switches focus
  emulation on in its own session, which another session cannot switch off: why builder 6's seventh test
  failed at its precondition). The reviewer's test starts a Chrome of its own, drives it over the raw
  DevTools protocol and brings another tab of the same window to the front. Result: hidden for 63 s by the
  page's own record (visible, hidden, visible); 0 animation frames while hidden; 2,278 session timers ran
  from the keep-alive worker, the longest gap between two 79 ms; one socket; the link online throughout; the
  server's throttle 1 before, after 60 s hidden and after the return, its speed 7,689.5 then 7,720.3 m/s;
  after the return ONE island asked for ("no frame for 60.1 s (the tab was hidden)"), two islands entered in
  all, 0 ticks replayed, 0 corrections, nothing RESYNCED, 0 reversals, no lever lost, no page error.
  `hidden-tab-after-return.png`: read-outs only ("burn", "link online", "flying", lowest point 377,771 m,
  parts 9, "rtt 152 ms lead 135 ms drain 0 ms margin 67 ms corrections 0 reversals 0"). THE ROW "A HIDDEN TAB
  FOR 60 s KEEPS THE BURN" HOLDS IN A REAL CHROME ON THE FINAL CLIENT. (One page, one run; the server half is
  a worker of the same page, which a hidden tab does not throttle.)

### The edges (`edges.ts`, 84656e5a)

- A RECONNECT IN THE MIDDLE OF A BURN: resumes; the lever is stated again and reaches the server 300 ms after
  the link is back (finding 9 for what the picture did meanwhile).
- THE SERVER NO LONGER KNOWS THE SESSION (its token table emptied, the socket cut; as near to a restart as the
  harness comes): link "reconnecting (injected disconnect)", then "reconnecting (The session is not known
  here.)", then online 2.2 s after the cut on a NEW session; the island is sent again, the burn never stopped,
  0 corrections, nothing RESYNCED, no error. A clean way back, BECAUSE the harness's universe still knew the
  pilot's seat; what a restarted server knows of her is the resume window, which is not built (below).
- TIME WARP ENTERED AND LEFT WITH ANOTHER CRAFT 80 m AWAY (two pilots, 150 ms each, the near tier and the
  relevant set sent): level 2 gives a private clock at 3x ("limited by The lead cap"), level 5 at 10x on the
  directory's rails; back at 1x each time. Nothing broke: 1 correction of 0.000 m each, 0 RESYNCED, 0
  reversals, no resync, no vessel drawn again, the other pilot's picture never steps back, 0 hashes differ.
  WHAT A PLAYER SEES: from the first warp on, neither snapshot holds the other craft any more (she is 8 s,
  then 43 s ahead; the census of both still lists both), and it does not come back when she returns to 1x.
  That is the time model, not a fault of the session; whether an echo 80 m away belongs in the scene is not
  mine to say.
- INPUT WHILE A RESYNC IS IN FLIGHT: clean (above).
- A SECOND SESSION OF THE SAME PILOT: finding 8.

### The code

No stub, no TODO (`git grep` over the package's paths at 84656e5a: none). `src/client` reads no clock but the
scheduler it is given; `Math.random` only as the default of the reconnect jitter and of the tab's id. No
wall-clock assertion inside the correctness gate. The session's `dispose` lets go of what it holds (read; the
package's `dispose.test.ts` is in the unit suite). The faults found by reading are findings 3, 4, 7 and 12.

### The builder's own list of what is not done (hand-off, builder 7's items 0 to 6), each against my runs

- 0, the own craft's foreseeable event flown through: TRUE, and at 150 ms more frequent in my sample than
  in theirs (finding 2). It is not about the stream: the same seeds on both.
- 1, a break-up with vessel contact: TRUE as stated for the stated-pose stream (the island asked for again in
  60 of 84 staging runs on 84656e5a, 42 of 84 on 8541177e; no reversal; no piece rejoined and no vessel drawn
  again before the pile). On the compact stream the "records that waited in the session's budget" are GONE
  with the loan in the builder's fourteen seeds (14 of 14 hold) and in my 84 staging runs on 84656e5a; one
  run has them again on the commits with the pile (1116).
- 2, the unit case of a state-form outcome is not written: not looked for beyond the builder's word. The
  line stands for it here too: 12,690 to 12,887 outcomes of the compact stream applied in my sample with no
  operation refused and no island asked for.
- 3, what the session draws between "the island is asked for" and its arrival: on my seeds no fault of the
  line came of it on the stated-pose stream (0 rejoined, 0 drawn again in 252 runs on 84656e5a with 82
  resyncs), and levers worked through three forced resyncs leave nothing behind (`edges.ts` D).
- 4, the two cost rows: TRUE as stated (above).
- 5, the resume window and the shard recovery not built: TRUE (not flown by me either). The hidden tab NOT
  SHOWN: now shown, by the reviewer's test. No browser batch by builder 7: TRUE, and the batch was dead
  (finding 1).
- The two craft that pass through each other in the client's harness (`b7-touch.ts`): not looked at.

## What could not be checked, and why

- THE PACKAGE'S OWN BROWSER BATCH ON THE FINAL CLIENT: it cannot run (finding 1). What I flew is a variant.
  Of its 18 pictures I looked at 16 whole, and at two of the films (0 ms; 150 ms without the drain) only in
  the cells from -160 ms to +330 ms, enlarged.
- A RESUME AFTER A REAL SERVER RESTART, AND THE SHARD RECOVERY: not built (the builder's item 5); the harness
  cannot restart its universe. Only the client's side of a refused resume was flown (above).
- REAL TERRAIN: every Node suite stands on `flatTerrain`, the lab on a smooth sphere. Finding 3 is a mechanism
  shown on a ground that counts, not an effect seen on tiles.
- THE REAL SERVER: every line here is against the in-process universe behind the session layer's server half,
  as the brief orders; the first run against `server/` is the joint gate's.
- A QUIET MACHINE: the cost rows were measured beside other builders' jobs.
- NOT REVIEWED IN DEPTH: planning, identity, the endpoint document, the poller, the census and the near tier
  were run (the unit suite, the observed flight) and not read line by line.
- THE STATED-POSE STREAM'S RESYNCS were counted, not traced (the stream's known fault).
