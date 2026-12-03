# session-switch (wave 4.3): review 2, of the fix round after review 1

**MAY THE NEXT PACKAGES BUILD ON IT: YES, WITH CONDITIONS.** The four defects of review 1 are cured where
review 1 found them, on the live 32 bodies: its own cases pass as they were written, and the attacks made here
found no state in which the clock is held for good by mistake, no vessel missing from the snapshot, no hold
left at the terrain authority by a disposed session. The flight did not move. The conditions are one defect
on the road the cure itself built and five smaller ones; none of them stops a package from starting.

- **The condition that is a defect of the round (finding 1, MAJOR, universe-directory's file):** a move-in that
  had to wait is made OUTSIDE the host's hand-over hold, so the body is given back and read again. The body of
  a craft whose seat was taken while it loaded is read TWICE (253 tiles against 126), and a seat left and taken
  again in one turn costs a whole load although the body was in memory (129 tiles against 0). The session's
  clock stands for that second load. One statement of `UniverseHost.moveInWaiting`, tried here on a scratch copy.
- `bodies-activation`'s successors: yes. Under a REFUSAL the time strip says the wrong sentence after any seat
  change (finding 2).
- `app-integration-1`: yes. Its launch flow meets findings 3 and 4 (`cancelSpawn` beside a craft that was never
  flown; the shared 'pad' slot); its "another flight" can rely on `dispose()` (five sessions in sequence on a
  budget of one away body: nothing left behind), and must make the call itself: nothing calls `Game.stop()`
  today. Before its flight menu offers "leave the seat", the lead decides the two open points (section 4):
  as built, a pilot who left her seat is seated by the session in another ship when the craft she left dies,
  AND THAT SHIP TAKES THE LEVERS OF HER NEXT FRAME (measured: a parked ship in orbit at full throttle).
- `contact-docking`: yes. What a second ship sheds is in the snapshot at every step, once, in a stable order,
  and gone when it is gone (section 2.2).
- `netcode-client`, `server-persistence`: yes. Finding 1 is in `UniverseHost`, which a shard runs too.

Independent review, 2026-12-03, 08:50 to 09:50 UTC. Reviewed: the round's commits 318e3b4e, 69f2a7be, ea6c77a9,
0157e86d and universe-directory's 2f541462, on the tree at e634f125 and after (HEAD moved under the review,
to 9291ccd7 at its end; `git diff --stat e634f125 9291ccd7 -- src/session src/universe src/sim
src/core/contracts/session.ts src/core/contracts/sim.ts labs/bench src/app` is empty: nothing this review
reads changed). Nothing in the repository was changed but this file. Scratch (the cases, the logs named below, three exports of sources)
is under `out/scratch/review-session-switch-2/` (git-ignored): `cases/*.test.ts` run with `npx vitest run
--config out/scratch/review-session-switch-2/vitest.config.ts <file>`, several in one slot through
`scripts/run.mjs`, every heavy command through `tools/dev/heavy.mjs`, one at a time. THE CASES FLY THE LIVE
LIBRARY (`loadLibrary()`: data/defs, 33 bodies) on the baked tiles; the round's own away-body tests still load
the staged overlay (`loadLibraryOver()`), whose bodies are byte for byte the live ones today (`diff -rq
data/staged/bodies data/defs/bodies`: no difference). **Timings are provisional**: two to three jobs of other
builders ran beside every measurement; the step cost (section 5) states the load at each run.

STATE OF THIS FILE: complete. Section 6 (the browser) was NOT FLOWN by this review: the GPU slot was held by
the proof batches of the activation and of another builder at every look (08:50, 09:07, 09:13, 09:24, 09:42,
09:45, 09:49 UTC); what those batches say of the session's pages is quoted there as other people's runs.

---

## Findings

### 1. MAJOR (src/universe/host.ts, universe-directory's; the road the round built is the one its other cure does not reach): a move-in that waited is made outside the hand-over hold: the body is released and read again

**What.** `UniverseHost.handingOver` (host.ts:1896) holds an away body under a name of the host's own for the
length of an EFFECT that passes a vessel between an island and a far set, so that the taker asks before the
giver lets go (finding 11's cure). A vessel the far set cannot give up yet now WAITS (`movingIn`, finding 1's
cure) and is moved in later by `moveInWaiting` (host.ts:1924), from `settle()`, `step`, `advanceTo`: that call
of `moveIn` (host.ts:1935) is not inside `handingOver`. `FarSet.take` lets go of the far set's slot, which was
the body's last holder; the authority releases the body; `moveIn`'s own "ask while the body is still in
memory" (host.ts:1884) is skipped because no hand-over is in progress; the island asks at its next look and
the body is read again from the tiles, with the session's clock held.

**Evidence.** `cases/reread.test.ts` (the host as it is, the tiles from disk and never shut, tile reads
counted per tile set, `loadedBodies()` recorded at every turn), `logs/reread.log`:

```
R1c (nobody takes the seat):              tile reads of callisto: 126; loadedBodies: mercury -> callisto+mercury; the clock stood in 23 frames
R1  (the seat taken while the body loads): tile reads of callisto: 253; loadedBodies: mercury -> callisto+mercury -> mercury -> callisto+mercury; the clock stood in 42 frames
R2c (detach awaited, attach awaited):      tile reads of mercury after the seat was left: 0;   loadedBodies: mercury; the clock stood in 0 frames
R2  (detach and attach in one turn):       tile reads of mercury after the seat was left: 129; loadedBodies: mercury -> (none) -> mercury; the clock stood in 25 frames
```

R2c is the builder's third scene (seatAwaited.test.ts:294: "the body never leaves memory"): it passes because
the test awaits `detach()` before it calls `attach()`; the far set's request is answered at that await and the
move-in does not wait. First seen in `cases/seat-attack.test.ts` G, hand-over on, the tiles shut
(`logs/seat.log` line 46): after the awaits `"loaded":[]`, `"holdings":["mercury<-policy-9/body:i4"]`,
`"heldFor":"Terrain data loading"`.

**Why it matters.** The round's hand-off (10.1) says that with the hand-over "the body no longer leaves memory
when a seat is left and taken again, so this state is met only for a body that was never in memory or that
the authority refused". In exactly those states, and in any `detach` and `attach` made without an await
between (two calls of one click handler), every wait ends with a second load of the body: 16.2 MiB, tens of
milliseconds from disk, seconds over a network, and the whole session stands for it (finding 11 of review 1,
not closed on this road). NOT A REGRESSION: before the round every hand-over read the body again; what is
wrong is the claim, and what the next packages would build on it. A shard's restored move-in (`awaitsMoveIn`,
"made by the first look after the restore") takes the same road.

**Smallest cure.** In `moveInWaiting`, the move-in under the host's hold:
`this.handingOver(at.object.bodyId, () => this.moveIn(h, vesselId, h.island.tick))`. TRIED, on a scratch copy
of src/universe of HEAD with that one statement (`cure/`, `vitest.cure.config.ts`, `logs/cure.log`; no tracked
file was touched): R1 reads 127 tiles of Callisto against the control's 126 (the one more is the disc under
the craft) and `loadedBodies()` never loses the body; R2 reads 0 and the clock stands in 2 frames instead of
25; case G flies with the tiles still shut; the 18 seat cases, tests/unit/session/seatAwaited.test.ts and
tests/universe/lazy-terrain.test.ts pass on it (35 tests). The test is the scratch case with the reads as
its assertion.

### 2. MINOR (src/session; the mechanism is older, the sentence is the round's): under a refusal the time strip keeps the sentence of the last state change: after a seat is taken on a craft whose body the authority REFUSED it says "it can be flown when the ground is in", for good

**What.** `time.limitedBy` and `warp.limitedBy` of kind 'held' are the warp ladder's, made in `refreshWarp`
only when the session's state serial moved (local.ts:1069). What `heldFor()` (local.ts:747) answers changes
WITHOUT a change of that serial: a refused slot is asked again (island-core's policy: at every 120th look, and
at once whenever any slot is dropped, terrainPolicy.ts:277 and 320) and is "in flight, not refused" for that
moment. Every seat change drops a slot (the hand-over's own, or the island's), so the ladder is made anew in
exactly that moment and reads "no refusal": it says "Terrain data loading", or, when the seat waits for its
craft, "NAME is waiting for the ground of BODY: its seat is taken, and it can be flown when the ground is in".
Nothing touches the session while its clock is held, so the sentence stays. `commands.jump` asks `heldFor()`
afresh and answers with the refusal: the two disagree again (review 1, finding 8, third item), the other way
round.

**Evidence.** `cases/refused.test.ts` (a budget of 1.9 bodies; the pilot low over Mercury; a second craft low
over Callisto, refused; a frame loop that never awaits, a macrotask between frames), `logs/refused.log`:

```
BEFORE THE SEAT:                      600 frames: the strip said the refusal in 600; frames in which terrainRefusal() stood: 580, of which the strip did not say it: 0
THE SEAT OF THE REFUSED CRAFT TAKEN:  600 frames: "held: Second is waiting for the ground of Callisto: its seat is taken, and it can be flown when the ground is in" in 600;
                                      terrainRefusal() stood in 580, the strip did not say it in 580; a jump is refused with "Terrain memory is full: callisto needs 16.2 MiB more, ..."
  the same, 16 ms between frames:     300 frames: the same sentence in 300; the refusal stood in 290, not said in 290
BACK IN HER OWN CRAFT:                300 frames: "held: Terrain data loading" in 300; the refusal stood in 290, not said in 290
```

(The headless protocol is sound: `terrainPending()` then `terrainRefusal()` reads "null/refused" from the
second turn on; `awaitSessionTerrain` ends.)

**Why it matters.** The refusal's sentence is the only one that tells the player what to do ("held: mercury").
A player who takes the seat of the refused craft is told to wait for ground that never comes.

**Smallest cure (not tried).** The `held` getter touches the session when `terrainRefusal() !== null` changes (as it does
for `held` and `grounded`), or `blocks()` states the 'held' sentence from `heldFor()` at every build; and the
sentence of a slot that is being asked again after a refusal stays the refusal (`Hold.refusal` is kept while
'loading': terrainPolicy.ts:189). The scratch case's counts are the test.

### 3. MINOR for app-integration-1 (src/session `spawn`): a launch asked while the pilot sits in a craft she never flew rolls that craft back BEFORE the wait; withdrawn, "the pilot keeps the seat it had" is false

**What.** `spawn` rolls back every unflown craft of the session before it waits for the pad's ground
(`rollBackUnflown()`, local.ts:1521, 1640). The contract (session.ts, `cancelSpawn`): "withdrawn then, nothing
was placed, no pad is held and the pilot keeps the seat it had". The hand-off states the rule (10.1: "withdrawing
the new request does not bring it back") and not that the craft may be the one the pilot sits in.

**Evidence.** `cases/cancel-attack.test.ts` K4 (the real terrain authority; a second craft launched on Ka Lae
lc-2 and not flown; a third asked at Madrakah, withdrawn while its ground loads), `logs/cancel.log`:

```
[K4] a third launch asked (pending): "seat":null, "active":"meridian-lunar-2", "rows":["meridian-lunar:passive@-/-"]
[K4] cancelSpawn -> {"ok":true} | spawn -> {"ok":false,"reason":"The launch request was withdrawn by the player","alternative":null}
[K4] THE CONTRACT: "the pilot keeps the seat it had" (it had meridian-lunar-2): the seat is meridian-lunar; the craft it sat in has no row
```

The pilot ends in the FIRST craft (the session's hand-over seats her there at the next control tick).

**Smallest cure.** The roll-back at the place where the new craft is put down (after the wait, local.ts:1553),
with the pad chosen as if the unflown craft's pad were free; or the contract's sentence says what happens.

### 4. MINOR (src/session `spawn`; the builder's own worry, answered): a withdrawn launch that returns from its wait AFTER a later launch was seated drops that launch's 'pad' slot

The withdrawn request lets go of the shared 'pad' slot "only when no later request has asked for its own",
tested as `!this.spawning` (local.ts:1541), which is also true once the later request has been ANSWERED.
`cases/cancel-attack.test.ts` K3 (a launch at Madrakah lc-1 withdrawn, another asked at once at lc-3, then the
tiles): `policy 'pad' null about null` after the second craft stands on its pad (after a launch that was not
raced: `policy 'pad' in about earth`, K1). NO EFFECT WAS FOUND: the second craft stands where a session that
made only that launch has it, to the bit (`r=(5596785.114288522,-2216440.7756944685,2087085.654464989)` both),
the policy is not broken, `terrain.complete` true, 120 frames clean: the island's own disc holds the ground
under the craft. What is lost is the pin of the pad's wider disc. Cure: the slot is dropped only by the
request that asked for it last (remember the asker's `spawnSeq`).

### 5. MINOR (src/session): `addVessel()` on a disposed session takes a terrain hold that nothing gives back

`LocalUniverseSession.addVessel` and `form` (local.ts:976, 985: not of the contract; tests and scenes use them)
do not ask `live()`. `cases/dispose-attack.test.ts`: after `dispose()`, every call of the contract and of the
stores, and `form()`: holdings `[]`; after `addVessel(a craft low over Mercury)`:
`["mercury<-policy-1/far:live:mercury"]`, and a second `dispose()` returns at its first line: the body stays
loaded for the life of the authority. No caller outside tests (`git grep "addVessel(" -- src labs tools
deploy`: the vfx lab's own). Cure: `this.live()` in both.

### 6. MINOR (labs/bench/main.ts, src/app/game.ts): three places where a session can be let go without `dispose()`

Read, not run (`git grep -n "createSession(" -- src labs`: game.ts:183; labs/bench/main.ts:142, 195, 396; and
labs/integration/main.ts:474 under another name, one session a page).
- `placeScene` (bench/main.ts:195-201): when `next.ready` REJECTS, `next` is never disposed (it keeps what its
  start asked for); the replaced session is disposed only after the swap, as the hand-off says.
- `cpuProbe` (bench/main.ts:395-404): no `finally`; a throw of `ready` or of a step leaves the session.
- `Game.stop()` (game.ts:672-685) disposes, and NOTHING CALLS IT (`git grep "\.stop()" -- src/app src/shell`:
  the pilot's only): the frame's fatal path (game.ts:597-604) sets `running = false` and does not dispose. No
  harm today: `createGame` makes its own terrain authority (game.ts:182), so nothing is shared between two
  games. It becomes a leak on the day one authority serves two flights: app-integration-1's "another flight".

### 7. FOR THE LEAD (section 4 has the cases): the two "watched" states are told in two ways, and the auto-seat hands the survivor the levers of the next frame

After `detach()` the session still follows the craft that was left and the snapshot names NO vessel (the camera
goes to the map, the read-outs are neutral). After the loss of its craft the session follows a piece nobody
can be seated in and the snapshot NAMES it (the camera chases it, the read-outs are the piece's, `stage`
answers "No vessel", the directory seats nobody). And a pilot who left her seat is seated by the session in a
surviving ship: with the levers her frame loop still holds, that ship burns.

### 8. MINOR (tests/universe, universe-directory's): the test that went red in the builder's run needs four fifths of its limit when it runs alone

`adversarial-islands.test.ts:242` (the 65th vessel; limit 30 s): 21.8 to 24.6 s alone on HEAD, 23.4 to 24.8 s
on the universe before the rider (section 1b). The red was the load, and it will come back with the load.
Cure: a limit of its own, or fewer steps.

---

## 1. The gate on HEAD, live 32 bodies (item 1)

| What | Command | Result |
|---|---|---|
| The mission | `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission` on e634f125 (`logs/mission-1.log`; uncommitted in the tree: docs/handoff/universe-directory.md only) | **38 of 39**, 202 s (the flight 143 s). The one red is `full-mission.test.ts:526:151`, the golden's two tile-identity lines, AFTER lines 524 and 525 (the step count, the state hash) passed. `out/mission/nominal.json` (written 08:56:16 UTC by this run): hash **`d534fd6218d2189d`**, **596,915 steps**, 65,670 rails advances. `MISSION_UPDATE_GOLDEN` not set; tests/mission not edited |
| The session's gate (hand-off 10.7, command 2) | `SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts src/session src/sim tests/unit/session tests/unit/sim-island tests/unit/fakes tests/unit/fleet tests/unit/flight-ui tests/unit/pilot tools/dev/boundaries.test.ts` on e634f125 (`logs/gate2.log`; uncommitted then: three files of src/net and tests/net, another builder's) | **88 files, 792 of 792**, 785 s beside two jobs |
| tests/universe (command 3) | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/universe tests/universe tests/unit/sim-vessel/trajectory-fixtures tools/dev/guard-pins.test.ts` on e19c118a (`logs/universe.log`) | **53 files: 52 passed, 1 skipped; 713 tests passed, 2 skipped, 0 failed**, 122 s beside two jobs. The builder's one red (`adversarial-islands`, the 65th vessel, a 30 s limit) did not occur. Whether the hand-over made that test slower: section 1b (it did not) |
| The boundary test | `npx vitest run tools/dev/boundaries.test.ts` (`logs/boundaries.log`) | **93 of 93** |
| Review 1's cases, as they were written, on HEAD | `scripts/run.mjs r1-seat12 r1-held r1-ready r1-other` (`logs/r1-*.log`) | finding 1: 5 of 5, "setControls threw in 0 frames", `inconsistencies: []`; finding 2: "every row was in the snapshot at every look" (5 and 3 stages); before `ready`: 5 of 5; held requests: 2 of 3, the third being CASE 6 as review 1 wrote it (a session let go WITHOUT `dispose()`: the next is refused, which is now the contract's stated consequence; "LocalSession has a dispose(): true") |
| The typecheck of the round's paths, after f4843962 took the two `?` out of net.ts | `node tools/dev/typecheck-paths.mjs src/session src/sim/view src/core/fakes src/core/contracts src/universe tests/unit/session tests/unit/fakes labs/bench src/app` on c86bbcf4 (`logs/typecheck.log`) | "typecheck OK" for every path, both configurations |

### 1b. `adversarial-islands` under load: LOAD, not a slower path; and the test stands at four fifths of its limit when it runs alone

The test that timed out in the builder's run ("a 65th vessel that comes within the join distance of an island
at its budget is still admitted", tests/universe/adversarial-islands.test.ts:242, limit 30 s), alone, three
times on HEAD and three times with src/universe AS IT WAS BEFORE THE RIDER (an export of 2f541462^ under
`pre-rider/`, `@/universe` aliased to it: `vitest.pre-rider.config.ts`; host.ts and ruleSwitch.ts are the only
files that differ), alternating, with one other CPU job, a browser batch and a local stack beside
(`logs/adversarial*.log`):

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| HEAD (with the move-in that waits and the hand-over hold) | 24.6 s | 24.3 s | 21.8 s |
| src/universe of 2f541462^ | 24.8 s | 23.4 s | 23.9 s |

No difference: the rider did not make it slower. But the test needs 22 to 25 s of its 30 s on a machine that
is half idle: beside three jobs it goes red by itself (finding 8).

## 2. The four defects, attacked again on the live library (item 2)

### 2.1 The seat that waits for its craft: is there a false positive of `craftOutside` / `awaitCraft`?

**None found.** `cases/seat-attack.test.ts`, 18 tests, every case with `host.handOverHold` as the host is and
switched off (`logs/seat.log`); in every case no frame threw, `inconsistencies(sim)` was empty at the end, no
row said `attended` on a running clock without the pilot's seat in an island that holds the vessel
("unflown []"), and `dispose()` left `holdings() []`. The scene: the pilot low over Mercury (0.6 of the
circular speed at 30 km), a second capsule parked low over Callisto, whose body is not in memory; the tiles
shut where the case needs the body to stay out.

| Case | The clock; what the session says | The directory | The end |
|---|---|---|---|
| The seat taken, the body out (every case begins here) | `held` true; `time.limitedBy` "held: Second is waiting for the ground of Callisto: its seat is taken, and it can be flown when the ground is in"; `attach` answered `{ ok: true }`; 0 ticks in 30 frames | `second: attended@i3`, the island i3 EMPTY, the pilot's seat in `second`; the craft in the far set, on rails | - |
| A: the awaited craft removed by the directory while the seat waits (`destroyed`, `expired`, `lost`: what an expiry or the lost distance does) | `held` false at once (nothing waits for a craft that is gone); three ticks later the session has seated the pilot in her other craft (the as-built hand-over, section 4) and waits for that island's request ("Terrain data loading") until the next await | the row gone; `meridian-lunar: attended@i4` with the pilot's seat | 480 ticks in 240 frames (461 with the hand-over off: the body was read again) |
| C: the body REFUSED (a budget of 1.9 bodies) | before the seat: held, the refusal's sentence. The seat taken: held, 0 ticks in 60 frames with the terrain awaited; THE SENTENCE IS THE WAITING ONE (finding 2). The way back to her own craft: seated at once, the clock still held by the refused craft (as before the seat). The seat taken again, then the first craft removed (its body free): Callisto loads, the craft enters, the pilot has it | `second: attended@i3` (empty island) while it waits; `meridian-lunar: attended@i4` on the way back; at the end `second: attended@i5` with the seat | 1,138 ticks in 600 frames, `loaded ["callisto"]` |
| D: the seat left and taken again, twice, before the craft arrives | held throughout: the waiting sentence while seated, "Terrain data loading" and `activeVesselId` null while not | the row goes `attended@i3`, `passive`, `attended@i4`, `passive`, `attended@i5`; each empty island is closed, each waiting move-in dropped | the tiles opened: the craft a member of i5, the throttle of the next frame latched (1), 480 ticks in 240 frames |
| E: two craft at two away bodies: to the second while its body is out, back to the first, to the second again | in the second: held, waiting; back in the first: seated at once (her craft's body never left memory; with the hand-over OFF her own craft waits too, its body having been given back), held until the SECOND body is in ("Terrain data loading": the parked craft needs it, seat or no seat) | `meridian-lunar: attended@i4`, `second: passive` | the tiles opened: 240 ticks in 120 frames in the first; then the second taken: a seat at once, 221 ticks in 120 frames |
| F: `dispose()` while the seat is awaited | `held` false, nothing pending | - | `holdings() []`, `loadedBodies() []` at once and 200 ms after the tiles opened; the next session of the same authority at Callisto: ready |
| G: ONE craft near Mercury: detach, attach, detach, attach with no await between | held, "Meridian / Heron / Kestrel lunar stack is waiting for the ground of Mercury: ..." until the next await (the far set's request is never in within the call that makes it); then the craft is in, and, with the hand-over ON, THE BODY IS OUT AND ASKED FOR AGAIN (finding 1) | `attended@i3`, then `@i4`; four answers `{ ok: true }` | the tiles opened: seat, throttle 1, 480 ticks in 240 frames |
| H: two craft 300 m apart near one away body (one island by formation): the seat left, the OTHER craft taken, and back | no hold at all, in either world: 60 ticks in each 30 frames | both members of the pilot's island; the craft she is not in is `unattended@i4` in it | 480 ticks in 240 frames |

**"Whose island merges with another"** cannot be met while a seat waits: a merge is made after a step
(`mergePass` from `UniverseHost.after`), and a waiting seat holds the clock, so no step is made (`step()`
returns at `this.held`, local.ts:772). H is the nearest reachable form: the vessel passes from island to
island with its seats (`moveIn`, host.ts:1829-1838).

**What `craftOutside` can be true of, by reading (local.ts:701-704):** the pilot is seated by the directory, the
view has her craft, and the island the directory names for it does not hold it. `awaitCraft` first gives the
host its turn and follows the row to its island (local.ts:714-715); in every run above that ended the state at
the first look after its cause ended. A stale `hosted` (the pilot's vessel moved to another island by a merge)
is followed there by the same lines, earlier than the control tick that did it before the round.

**The early return of `step()` (a held report of the host).** `cases/spin.test.ts`: the host's `step` wrapped
and counted over six seat changes of one craft near Mercury and a second craft at Callisto taken while its
body loads, in a loop that never awaits: `host.step called 815 times; HELD REPORTS 0; frames in which the clock
stood with held false before and after: 0` (hand-over on; off: 774 calls, 0, 0). By reading, the host reports
held for the far set of the island's clock (`far.terrainHeld()`, host.ts:2251), for a move-in that waits (a
far object that lags, which implies the same far set is held) and for the island's own ground gate
(`Island.step` and `Island.terrainHeld` are one gate, island.ts:648-684): the session's `held` asks all three
before it calls. The pacer counts a step that made no tick as a step of the frame (pacing.ts: `this.lag +=
PHYSICS_DT`), so a frame cannot turn there without end.

### 2.2 What a second ship sheds in its own island

**Sound.** `cases/other-attack.test.ts` (`logs/other.log`; review 1's flight, a stack with three stages fired
steep and fast into the Earth's air; looked at after EVERY step, 22,727 steps each):

| Run | Most rows | Ever shown | An id twice | The survivors' order changed | A row not shown | Shown without a row for 5 steps | An end told of a vessel never shown | Not finite |
|---|---|---|---|---|---|---|---|---|
| O1 the pilot in orbit about the Earth | 8 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| O2 the pilot TAKES THE SEAT of the breaking ship when its fourth row is there (the island of the pieces becomes the pilot's) | 9 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| O3 the pilot about the Moon | 8 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |

At the end of each: one row, one vessel shown, the roster of one, nine fates, `inconsistencies []`. Two runs
of O1 have the same state hash at 16 instants and at the end (`4c284e7f0d813e9f`). Review 1's own case:
"every row was in the snapshot at every look".

### 2.3 `dispose()`

**Sound on the contract; findings 5 and 6 beside it.** `cases/dispose-attack.test.ts` (`logs/dispose.log`):
- After `dispose()` (called twice): every member of `commands` (24), of `universe` (7) and of `debug` (3),
  `snapshot`, `peek`, `step`, `advance`, `advanceRails`, `setControls`, `stateHash`, `nextEventUt` throw "the
  session was disposed". `held` false, `terrainPending()` and `terrainRefusal()` null, `stats()`,
  `debrisLog()` and every store answer; holdings after all of them: `[]`.
- **Five sessions in sequence over one provider with a budget of one away body** (1.9 pyramids), each at another
  away body, each ended at another moment: (1) Mercury, two craft, the seat changed, flown; (2) Callisto,
  DISPOSED WHILE ITS START WAS LOADING (126 tiles in flight: `ready` rejects with the sentence); (3) Ganymede,
  flown into the ground (two fates, the wreck in view); (4) Europa, HELD BY A REFUSAL (a second craft at Io)
  with a seat awaited on it; (5) Io. After every `dispose()`: `holdings [], loaded [], cache tiles 0, 0 MiB,
  charged 0, pending 0`; every `ready` but the second's resolved; the fifth is ready at the body the fourth
  was refused.
- `dispose()` while a seat is awaited: case F above.

### 2.4 `cancelSpawn`

**Sound for the withdrawal; findings 3 and 4 beside it.** `cases/cancel-attack.test.ts` on THE REAL TERRAIN
AUTHORITY (the builder's tests gate a flat fake's `loadDisc`): the session on Ka Lae lc-1, the launches asked
at Madrakah, whose pad discs are in no cache (90 tile reads) (`logs/cancel.log`):
- K1: while the launch waits the clock runs (60 ticks in 30 frames; `held` false). `cancelSpawn` `{ ok: true }`,
  the spawn "withdrawn by the player", the 'pad' slot gone, the seat and the row count unchanged, no pad
  taken; the tiles arriving afterwards place nothing; the next launch is seated on that pad.
- K2: THE GROUND ARRIVES IN THE SAME TURN AS THE CANCEL: the cancel made 0, 1, 2, 3, 4, 6, 8 and 12 microtask
  turns after the policy's slot reads 'in' (the launch has not gone on yet): eight times `{ ok: true }`, the
  spawn withdrawn, one row, the seat in the first craft, the 'pad' slot gone. Never a mix. (The other clean
  end, a seat that won, was not reached at these turns; by reading the launch is answered in one synchronous
  piece from local.ts:1553.)
- K3 and K4: findings 4 and 3.

---

## 3. The decisions as built (item 3)

- **`activeVesselId` null after `detach()`: agreed, with the one caller named.** The app's view manager asks
  `isAvailable` before every update and falls back (viewManager.ts:281-296); `cases/open-points.test.ts` P3
  on the REAL session's snapshot after `detach()`: the app's three rigs: no throw, `chase -> map`, back to
  `chase` when the seat is taken again; the chase rig alone: "createViewManager: no rig is available for this
  snapshot"; the lab camera on `active`: "lab camera: unknown vessel "active"" (src/render/core/lab/camera.ts:
  119). No lab and no page detaches. ONE caller of `universe.detach()` on a `LocalSession` exists in the tree:
  the shell's `releasePad` (src/shell/shell.ts:445, on `deps.practice`), which app-integration-1 wires: whatever
  then draws that session must have a rig that is available without a seat.
- **The debug mutators, `addNode` and `jump` at `ready` and while held:** review 1's cases on HEAD
  (`logs/r1-ready.log`, `r1-held.log`): before `ready` every one throws the sentence, the session then starts
  as the one nobody touched; while held `jump` answers with the refusal. `guarded` wraps functions only and
  `makeCommands` returns functions only (commands.ts:66-129). One consequence for whoever writes scenes on the
  32 bodies: a `debug.setVesselState` to within reach of an away body's ground holds the clock, and the NEXT
  debug call (`setResource` too, which moves nothing) throws "the clock is held" until the terrain is awaited.
- **"A held report means no step was made"**: section 2.1.
- **The fleet's ten hashes:** they ARE the old host's: `tests/unit/session/fleetFlights.json` against review
  1's records of both hosts (`out/scratch/review-session-switch/fleet-world-*.json`, `fleet-head-*.json`), by
  script: 10 of 10 state hashes and step counts equal. They reproduced in the gate's run above (the test is
  in tests/unit/session) and in a second run alone (`npx vitest run tests/unit/session/fleetFlights.test.ts`,
  `logs/fleet2.log`: 10 of 10, 63 s): each flight is compared in its hash, its counts, its vessels in view
  and its milestones (`expect(pin).toEqual(was)`).

## 4. The two things left for the lead (item 4)

`cases/open-points.test.ts`, the live library on flat terrain (`logs/open.log`).

**(a) A session that follows debris names the piece as `activeVesselId`: it is WATCHED, not seated.** The
capsule destroyed outright in orbit, two pieces beside it:

```
[P1] the capsule gone: activeVesselId "capsule-adapter" (controllable false, tier rails), directorySeat null, altitudeAsl 300000, stages 10, mission "failed: Every command part was lost"
[P1] commands.stage() -> "No vessel" | setSasEnabled -> "No vessel" | cycleActiveVessel -> "No other controllable vessel in range" | setWarpLevel(5) -> ok
[P1] universe.detach() -> "The session has no seat" | universe.attach(piece) -> "Not a craft of this account with a command part"
```

The contract's words ("the vessel the viewer is seated in; null when there is none") make it null. Made null
as the round made the detached pilot's, the player loses the view of the crash: the chase rig is unavailable
without an active vessel and the view goes to the map, the read-outs go neutral. So the two states in which
the session follows a vessel nobody sits in are told in two ways today (finding 7), and neither says which
vessel the frame follows AND that nobody sits in it. My reading: the snapshot needs one more member (the lead's
file): the vessel the session follows, beside the seat; until then the piece stays named, and a consumer
tells "watched" by `controllable: false` on that vessel.

**(b) A detached pilot is seated in a survivor when the craft she left dies.** The pilot leaves her seat 25 s
into the ascent (a second ship of hers parked in a 300 km orbit); her frame loop still holds the throttle
lever at 1, as the app's input does; the craft falls back and is lost at 50.5 s:

```
[P2-as-built] 50.5s activeVesselChanged meridian-lunar -> second | the directory seated her at 50.5 s
[P2-as-built] the second ship: {"tier":"full","throttle":1,"row":"attended"}    (snapshot: throttleApplied 1)
[P2-leaning]  the craft she left is gone: activeVesselId null, directorySeat null; the second ship {"tier":"rails","throttle":null,"row":"passive"}
[P2-leaning]  attach(second) -> { ok: true }; no frame threw; inconsistencies [] before and after
```

AS BUILT, THE SHIP SHE NEVER ASKED FOR BURNS: the session seats her (`upkeep`, local.ts:959, `handOver`), and
the levers of her next frame are latched there. "The leaning" was flown by a patch of the instance in the
scratch case (`handOver` not made while `left`): the wreck stays in view, `activeVesselId` stays null, nothing
threw in the two seconds after and in 240 frames after she took the second ship herself. What changes for
consumers if it is made so: no `activeVesselChanged` follows the loss (the loss is told by `vesselRemoved` and
`crewLost`); `cycleActiveVessel` answers "No other controllable vessel in range" for a pilot without a craft
in view, so she comes back by `attach` (the map, My Ships); the objectives stay those of the lost craft
("Crew lost: Impact" in both runs). NO TEST OF THE TREE PINS THE AUTO-SEAT OF A PILOT WHO LEFT: with the
leaning patched into the class (`leaning.setup.ts`, a setup file of `vitest.leaning.config.ts`; that the patch
is in force there is shown by this case's own "as built" flight, which then ends "seat null"), the seven files
of tests/unit/session that leave a seat or hand the pilot over (lifecycle, seatAwaited, universe, debris,
commands, heldShip, otherIsland) are **47 of 47** (`logs/leaning.log`). `left` is set by `detach()` alone, so
no test that never detaches can change. lifecycle.test.ts:243 ("the craft that was left is lost") asserts
only that the snapshot no longer names the lost craft.

## 5. The step cost (item 5): no difference beyond the noise; a look at `held` costs 3 to 20 ns more

**The instrument.** `scripts/stepCostAB.ts`: section 3.4's regimes and two more (the pad at rest, where the
round's lift-off bookkeeping runs; a craft low over Mercury, whose island holds an away body), two arms in one
process in alternating blocks of 240 steps. THE BEFORE ARM IS THE WHOLE ROUND UNDONE, not the session alone
(the builder's harness had the host and the view of the working tree in both arms): src/session and
src/sim/view of 318e3b4e^ and src/universe of 318e3b4e^ (which is 2f541462^), exported under `before/` with
their imports of each other made relative; nothing else under src/sim changed in the round (`git diff --stat
318e3b4e^ HEAD -- src/sim src/session src/universe`). Both arms end every regime in the same state in every
run. Eight runs (one of 80 blocks, seven of 200: 48,000 steps an arm and regime), 09:40 to 09:45 UTC.
**The machine was not quiet and could not be had quiet**: one single-process CPU job, a browser batch on the
GPU slot and a local stack ran beside every run (`[load at the start]` in each `logs/stepcost-*.log`); two of
the three CPU slots were free. So the spread is stated run by run.

| Regime | before, us a step: the medians of the eight runs; the least block | after: the medians; the least block | Ratio of the medians, run by run | Mean | One look at `held`, ns: before -> after |
|---|---|---|---|---|---|
| on the pad, at rest (lunar-direct) | 8.88 to 9.81; 8.48 | 8.62 to 9.39; 8.15 | 0.957, 0.953, 0.985, 0.954, 0.959, 0.955, 0.966, 0.949 | **0.960** | 41 -> 44 |
| ascent, first stage burning | 19.25 to 30.59; 10.44 | 19.48 to 31.91; 10.48 | 1.043, 1.005, 1.012, 1.002, 0.997, 0.988, 1.021, 1.012 | **1.010** | 53 -> 63 |
| low Earth orbit, coasting (qa-leo) | 6.76 to 11.53; 6.18 | 6.72 to 11.50; 6.18 | 0.999, 0.995, 0.996, 1.002, 0.998, 0.991, 0.980, 1.002 | **0.995** | 49 -> 52 |
| Earth entry: the coast above the air (qa-entry) | 4.52 to 7.65; 3.97 | 4.68 to 7.53; 3.99 | 1.055, 1.013, 1.035, 0.995, 0.984, 0.983, 1.005, 1.011 | **1.010** | 51 -> 55 |
| descent under drogues (the flight ends inside the window: a step of a session with nothing left) | 0.32 to 13.56; 0.13 | 0.33 to 12.45; 0.14 | 0.918, 1.049, 1.068, 1.039, 1.034, 1.072, 1.034, 1.045 | 1.032 | 24 -> 23 |
| lunar powered descent | 47.72 to 81.14; 16.13 | 47.47 to 77.50; 10.12 | 0.955, 1.036, 1.001, 0.990, 1.040, 0.995, 1.000, 1.015 | **1.004** | 52 -> 71 |
| landed on the Moon | 4.68 to 8.81; 4.42 | 4.72 to 8.79; 4.42 | 0.998, 1.003, 1.005, 1.010, 0.993, 1.006, 1.002, 0.975 | **0.999** | 67 -> 81 |
| low over Mercury, coasting (an away body) | 7.16 to 12.95; 6.63 | 7.18 to 12.99; 6.66 | 0.967, 0.996, 1.003, 0.990, 1.014, 1.002, 1.000, 1.003 | **0.997** | 1,232 -> 1,337 |

**Reading.** The medians of one run move by up to 5 % either way in the heavy regimes (the machine: the same
arm's median goes from 19 to 31 microseconds between runs of the ascent); over eight runs every mean is within
1 % of 1 but the pad's, which is 4 % CHEAPER in every run. THE BUILDER'S +5 % IN TWO REGIMES DOES NOT REPRODUCE
(the powered descent 0.955 to 1.040, mean 1.004; landed 0.975 to 1.010, mean 0.999): it was the machine's, as
the builder took it to be. What the round adds to a look at `held`, measured alone (200,000 looks on the
standing state, the least of five rounds, the median of the eight runs): 3 to 19 ns, about a tenth of a
percent of the cheapest step that integrates (the entry's coast, 4.5 microseconds); the drogues' row, where a
step does nothing else, shows the same +0.01 microseconds.
ONE NUMBER THAT IS NOT THE ROUND'S AND THAT bodies-activation's successors inherit: at an AWAY body a look at
`held` costs 1.2 to 1.5 microseconds in BOTH arms (the island's ground gate, island.ts:648, asked again by the
session at every step after the island's own step asked it): a tenth to a fifth of that regime's step.

## 6. The browser (item 6): NOT FLOWN BY THIS REVIEW

The GPU slot was never free of proof batches while this review ran (the first paragraph names the looks), and
the brief allows the batch only on a free slot. What other people's runs of this morning say of the session's
pages, READ in their logs, not flown here:
- The image gate on the live 32, pages of a9349452 (it holds the round's 318e3b4e and 69f2a7be, NOT the
  universe's 2f541462), the activation's builder (`out/scratch/bodies-activation/browser/images-live.log`):
  the eight session-driven views compare as recorded: `sweep-cockpit-leo`, `sweep-separation-debris`,
  `sweep-rails-warp`, `sweep-app-cockpit` at 0 pixels; `sweep-map-translunar`, `sweep-lunar-orbit`,
  `sweep-app-pad` inside their tolerances (the pad: 0.001 % of pixels, at most 18 levels); `sweep-hud-leo` one
  pixel by one level on its first load and the reference on its second (reported there as a picture with two
  states).
- tests/browser/integration half A, pages of 575bfb7f (it holds the whole round and the rider), the same
  builder (`.../func-A.log`): `chase-framing` 5 of 5 and `pad-pools` 2 of 2: the app on the session after the
  round, on 32 bodies. (Its five reds: the four known ones on pages without a session, and
  `origin.spec.ts:492`, which that builder is flying again by itself.)
No page of today leaves a seat, takes one near an away body, replaces a flight or withdraws a launch: nothing
a browser flew this morning touches findings 1 to 5.

---

## Checked and found sound (briefly)

- The flight, the session's gate, the directory's suites and the boundaries on the live tree (section 1).
- Review 1's four defects on its own cases (section 1, last row) and under the attacks of section 2.
- Finding 1 of review 1 in every form asked for: destroyed, expired and lost while awaited; refused; left and
  taken twice; two craft at two bodies; two craft at one body; dispose while awaited; the hand-over on and off.
- A disposed session at the terrain authority: nothing left, in five ways of ending.
- The withdrawal of a launch on the real authority, also in the turn its ground arrives; a second launch
  raced against a withdrawn one stands where it would have stood.
- The pinned fleet hashes are the old host's, and reproduce twice.
- The step cost of the whole round (session, view and the host's rider): inside the noise in eight runs
  (section 5); the round's paths typecheck after the server's builder took the two `?` out of net.ts.
- The lead's leaning (a detached pilot stays between ships) breaks no test of the tree (section 4).
- A refused body is asked again about once a second by a loop that never awaits, at the case's 32 frames a
  second (two looks at `held` a frame; island-core's rule, every 120th look): 10 `loadBody` calls and 10
  manifest reads in 9.2 s (`logs/refused.log`).
- A seat on a craft whose FATE HAS BEGUN (universe-directory's hand-off, 0.000000000000.B) does not put a
  `LocalSession` on an un-paced clock, by reading: its pacing clock is the live clock (`fates.ts`, `paces`),
  and `takeVessel` brings the row's head to the tick first (`settleOutside`).

## What could not be checked

- THE BROWSER (item 6): not flown; the slot was never free (section 6 says what others' runs show).
- The step cost on a quiet machine: it was never quiet (section 5 states the load and the spread of eight
  runs).
- Finding 1 over a network: the second load is counted in tile reads from disk, not timed in a browser.
- A merge of the pilot's island while a seat waits: not reachable (section 2.1).
- The other clean end of the cancel race (a seat that won): not reached by the turns tried.
- The leaning (section 4b) in a browser, and under the whole gate: the patch was run on the seven files that
  can change under it, not on the mission or the fleet (which never leave a seat).
- Whether a shard meets finding 1's second load (a restored move-in): read in the code, not run.

## What the lead must decide

1. Finding 1 goes to universe-directory (its file, its rule switch `host.handOverHold`): the cure is three
   lines; the round's claim "the body never leaves memory" is true only when the move-in does not wait.
2. The two open points of section 4: (b) first, because as built a ship burns that nobody asked to fly, and
   no test of the tree holds the present behaviour (47 of 47 under the leaning); then whether the snapshot
   gets a member for "the vessel the session follows" (a).
3. Finding 2: who owns the sentence of a held clock under a refusal (the session's ladder, or the policy's
   "asked again" state), before a page shows it to a player.
4. Finding 3: the roll-back after the wait, or the contract's sentence.
5. Who calls `Game.stop()` (finding 6), before one terrain authority serves two flights.
6. The stale paragraph above `LaunchQueueEntry` in session.ts ("answers a spawn at once ... reports that
   nothing waits"), which the builder left for the lead (hand-off 10.1).
7. Whether the browser lines of section 6 are owed by this review once the slot is free (one batch of about
   25 minutes: the eight views with `BASELINE_ONLY`, `chase-framing`, `pad-pools`), or are taken as flown by
   the activation's batches on pages that hold the round.
