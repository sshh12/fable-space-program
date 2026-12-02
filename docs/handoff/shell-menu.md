# Hand-off: shell-menu (wave 4.1) - RUNNING STATE of the fix round (third builder)

The package is NOT finished. This note is the running state of the fix round after the review of 2026-11-24
(`docs/qa/v2/shell-menu.review-1.md`: 3 blockers, 15 majors, front end 4 of 10). It says what is fixed with its
evidence, which screens were looked at, and what is left, in order. History:
`git log --oneline -- src/shell src/camera src/input labs/shell tests/browser/menu`.

## 0. What the round did

The shell was rebuilt on the review, logic and front end together: `src/shell/{shell,screens,screensMore,identity,
spawnFlow,machine,rulesView,leaveOutcome,types}.ts`, `src/shell/dom/kit.ts`, `src/camera/menuRigs.ts` (the hero
path), `src/core/fakes/menuStores.ts` (a fixture whose stores tick), `labs/shell/main.ts` (the heroes), and the
specs. Commits: 8e6e827 (models and shell), 5ff6224 (lab and hero path), 491bf4e (browser specs), 0c8a037
(request shell-menu-6), a2e92f3 (the ready pad's hold, fixes from run 1), ffb3be9 (run 2), 2989596 (the card
pictures), 96b59db (run 3), cf3ab27 (run 4), bba27c2 (run 5), 804ade4 (the shade under a card). HEAD of the
package's code: 804ade4.

## 1. How to run and verify

- Unit: `npx vitest run tests/unit/shell tests/unit/fakes/menuStores.test.ts tests/unit/fakes/identityFixture.test.ts src/input`
  (176 pass). `tools/dev/boundaries.test.ts` fails on `src/sim/orbit/conjunction/chain.ts` (not this package's);
  `tests/unit/fakes/deprecated.test.ts` rule "html" on the root index.html (capability-settings').
- Lab: `/labs/shell/?governor=off&queue=free|busy|full&live=0&rules=default|staging|local&ack=<s>&refuse=1&link=<state>&admission=queued&scale=<x>&reduced=1&identity=new&padhour=<h>&holdboot=1&planet=1`.
  The lobby's stores TICK by default (`&live=0` freezes them).
- Browser (ONE GPU slot, through the gate): `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu --project=functional`
  (`cards.spec.ts` is skipped unless `CARDS_RECORD=1`); the perf project: `--project=perf` (NOT re-run this round).
  Specs: `menu.spec.ts` (keyboard flow, heroes in the free area, Back everywhere, the Hangar's stage view, the
  held transit), `flows.spec.ts` (one test per blocker and per finding 6, 7, 8, 11), `legibility.spec.ts`
  (contrast of every text of every state, the transit on its path, the night hand-over), `gallery.spec.ts`
  (five sizes by day and by night: nothing clipped, no text under the floors), `mouse`, `practice`, `retarget`,
  `coldstart`, `menu.perf`.

## 2. Findings of the review (Part B)

"Browser" = a test that PASSED in run 6 (bba27c2: flows 12 of 12, legibility by day and in the states) and in
run 5 (cf3ab27: menu 4 of 4, the gallery by day at five sizes); section 5 has every run.

| # | Finding | State | Evidence |
|---|---|---|---|
| 1 | The recovery code can be lost | FIXED | `ShellState.lock` (unit: "a modal card locks the menu"); browser: flows "blocker 1" - Escape, Backspace, Q, E, F, R, Delete, Tab, the browser's Back and four machine events leave nothing; no tab bar on the identity screen; the code is not in the page's HTML after "I have saved it" |
| 2 | Abandon with no confirmation; Rename a no-op | FIXED | browser: flows "blocker 2" - Delete opens a card ("unowned at once", "removed 2 days later", "Nobody can take it back"), Esc keeps the ship, a refused command is shown in the card, Enter abandons; Rename has a field with the name and the new name reaches the store and the row |
| 3 | A waiting request is orphaned | FIXED | browser: three tests "blocker 3" (the chip on pad, hub and rules screens; the seat while reading the rules opens "Your pad is ready", Enter flies to the request's pad; Practice asks first and withdraws before it starts; a seat nobody takes is held for `reservationHold`, then the pad goes on and it is said once) and "blocker 3c" (a request withdrawn in a held transit; the next launch gets its own answer, 2 requests, the second pad flown to); unit: `spawnFlow.test.ts` |
| 4 | "Another offer" not wired; `choose` double-spawns | FIXED | `SpawnFlow.replace`; unit "a seat that lands while the old request is being withdrawn STANDS"; browser: flows "finding 4" - another pad while one waits opens a card that names the waiting request, Esc keeps the place (1 request sent), Enter withdraws and asks again (2 requests, the second pad) |
| 5 | Expiry rules wrong against 15.5 | FIXED | unit "as ARCHITECTURE 15.5 has them"; browser: menu.spec "Back from every screen" reads "after your last visit" and "visited only once" on the rules screen; four read-outs |
| 6 | The host cannot end a flight | FIXED | `Shell.flightEnded`; browser: flows "finding 6" - rolledBack from the flight (card with the rule's 5 min), takenOver from the flight menu with the server's words, a refused resume shown on My Ships |
| 7 | An unreachable link does not gate the live flow | FIXED | browser: flows "finding 7" (two tests) - Launch closed with its reason, focus on Practice, no "ms" and no head count, F is Practice as the banner says; on the briefing Launch closes while reconnecting and no request is sent |
| 8 | Stores rebuild the screen at 10 Hz | FIXED | browser: flows "finding 8" - 10 s of ticking stores on the pad screen: text refreshed more than 50 times, 0 rebuilds, the row is the same DOM node, a click held for 90 frames lands. Every browser test runs over ticking stores. Perf under ticking stores (run 4): menu DOM 0.403 ms a frame on the hub, 0.277 ms on the pad screen (line 0.5), text 9.5 Hz |
| 9 | Queue edge states | FIXED | unit (stale under offline, 'lost' past the grace, a cancel not taken is not 'left', cancel never throws); browser: the stale note and Leave in view while reconnecting |
| 10 | Informative text exempted as disabled | FIXED | no opacity on any control; unavailable craft and pads are one line; NO text is exempt in the spec. Run 6: day 16 screens, 717 texts, worst 6.97:1; states 17, 619 texts, worst 6.97:1; night 4 screens, 163 texts, worst 7.44:1 (out/screens/shell-menu/contrast-{day,states,night}.json) |
| 11 | My Ships unreadable by keyboard | FIXED | browser: flows "blocker 2 and finding 11" - Down reaches the ship flown elsewhere, its reason shows, the bar offers no Resume |
| 12 | A rejected spawn stops all launching | FIXED | unit "a spawn promise that REJECTS ..." |
| 13 | A failed callsign check retried for ever | FIXED in code | one check per name (`identity.ts` `live`); no test of its own |
| 14 | The leave line contradicts itself | FIXED | unit; browser: menu.spec reads "goes back to the hangar", no "kept for", "stands on the pad" |
| 15 | The free area is not free | FIXED | browser: menu.spec - the top and the base of the stack inside the free area and more than 55 % of the frame's height apart; pad names inside the free area |
| 16 | Launches per hour not shown | FIXED | unit; browser: the rules screen's "launches an hour from"; the pad screen's head line ("6 pads take a heavy craft · 144 launches an hour") |
| 17 | The lab hides flow gaps | PARTLY | the transit goes to the request's site and pad (asserted); a resume is refused with its reason instead of hanging; `flightEnded` has a hook. STILL: no InputSystem in the lab (`setContext` has no caller), `watchPad` and `trackShip` ignored, the side states calibrate / queued / blocked are set by nothing, one craft only (a launch from another pad arrives at an empty pad) |
| 18 | No IME guard | FIXED in code | `isComposing` / keyCode 229; no test |
| 19 | Title keys | FIXED | browser: Escape, Backspace, Tab, F2, Shift do not begin |
| 20-25 | mouse back once, hover guard, Tab order, ids never in a selector, long and bidi names, one number rule | FIXED in code; 21 in the browser | flows "finding 21" (a new screen under a resting pointer does not take the focus); `byFocusId`, `playerText` (bdi, clipped), `withUnit`, `ordinal(n, number)`; no hostile-name test yet |
| 26, 27 | controls reference reachable and in words; the transit names the request's pad | FIXED | browser: menu.spec (Settings > Controls, "Previous tab") |
| 28-30 | in-flight cost, small-window keys, takeover wording | FIXED in code | a closed menu still has `hidden: true, scrim: 0` asserted |
| 31 | Settings not stored; Enter only cycles | NOT DONE | |
| 33, 34 | mask the recovery picture; the leave guard | open | request shell-menu-2 |

## 3. Lead decisions of the round, as built

1. Palette and type: Dawn Line (`SHELL_COLORS`), the type scale of frontend-ux 4.3 with its floors (checked on
   every screen by `smallText`). The queue is neutral; the warning colour marks stale and lost only.
2. One owner of a launch request: `spawnFlow.ts` (one flow per session), the chip, the ready card, the
   confirmations. `cancelSpawn` = any pending request: request shell-menu-6, GRANTED by the lead (the records
   agent writes the contract's words). The ready pad is held for `rules.pads.reservationHold` from the seat
   (lead decision of 2026-11-30); the directory rolls back at its end and tells the session: `Shell.flightEnded
   ({ cause: 'rolledBack' })` in the menu shows "The pad went to the next launch" once. The menu fixture does
   the same (`arrived()`, `onRolledBack`, `heldSeat`).
3. The recovery code is modal; abandon and rename are cards.
4. Waiting and unavailable states: one summary line per list, every text held to 4.5:1, scroll boxes with a
   thin bar and a "More" cue, 1920x1080 added to the sizes, the frame anchored to the viewport's edges (on an
   ultrawide display the rail keeps its width and the hero gets the room).
5. Heroes: `ShellIntent` 'frame' carries the subject (earth / turntable / site / pad / flight), `exploded`
   and the TRULY free area (the stage minus every strip). The lab frames the craft whole (88 % of the free
   height), the stages apart (`splitForStage` walked once, the real parts moved along the stack), the site
   from above with `ShellDeps.project` markers, the pad from the transit's own hold (1.9 km out, 600 m up),
   and holds the transit there with the pad in view. Card pictures: `public/assets/ui/cards` (7 renders of the
   game, `cards.json` with their provenance), handed in as `ShellDeps.cards`.
6. Rules: ARCHITECTURE 15.5 as four read-outs and the detail; launches per hour per class from `pads.meanCycle`.
7. Host-ended flights and the link gate: findings 6, 7.
8. Not this package's: shell-menu-5 (it still fails the night test and the cards spec after their own
   assertions), shell-menu-2, the root index.html's inline script, real Practice and identity. Menu AUDIO is
   blocked on the join of `AudioBusNameV2` into `AudioBusName`; nothing is built in its place.

## 4. Public API (changes of this round)

```ts
Shell += flightEnded(end: FlightEnd): void                       // rolledBack | takenOver | destroyed | sessionLost | resumeRefused
Shell.hooks() += rebuilds, modal, lock, chip
ShellDeps -= padCycleSeconds;  += project?(siteId, padId): { x, y } | null;  += cards?: Record<string, string>
ShellIntent 'frame': subject: HeroSubject ('earth' | 'turntable' | 'site' | 'pad' | 'flight'), + padId, + exploded; free = the truly free area
ShellState += lock: string | null;  ShellEvent += { type: 'lock', name } | { type: 'unlock' } | { type: 'ended' }; 'depart' from hub and title too
SpawnFlow: spawn, cancel(): Promise<CommandResult>, replace(request), pending(), acknowledge(); phase 'queued' += staleBy, adopted; RefusalCause += 'failed' | 'ended'
rulesView(rules, fmt, formatWallDate, pads?: PadsByClass): { heading, effective, headlines: RuleHeadline[4], sections }; retentionSentence(rules, fmt)
leaveOutcome(snapshot, rules, fmt, practice = false)
src/camera: TransitPlan += holdRadius?, endLookHeight?; holdPointFixed(plan, holdAngle?); padFrameFixed(radius, lat, lon, height)
createMenuFixture: live?: boolean; rejectNext, failNextCommand, setLive, arrived, onRolledBack, heldSeat; cancelSpawn withdraws any pending request; rename / abandon act on the ships store
```

For the app (app-integration): build `ShellDeps.project` from the view's projection; frame each `HeroSubject`
into `free`; call `flightEnded` on the directory's roll-back, a takeover, a destroyed vessel, a session lost
and a refused resume; start the chase rig at `TransitPlan.endOffsetEnu` looking at `endLookHeight`; tell the
directory when the session has flown to its craft (the fixture's `arrived()`).

## 5. Browser runs of the round (real Chrome, real GPU, through the gate; logs in out/shell-menu/run-N.log)

| Run | Commit | What | Result |
|---|---|---|---|
| 1 | 491bf4e | menu + flows | 8 of 14. Found: the hidden attribute lost against a class's display (empty picture boxes, a stale head count), the first pointer move did not take the focus, pad names overlapped, step numbers 11.5 px |
| 2 | a2e92f3 | all functional but the gallery | 18 of 22: every flow test green. Found: the refusal's alternative did not take the focus (review A8); one text at 1.00:1 (the Launch button's second line on its focus ring) |
| 3 | ffb3be9 | menu, legibility, gallery | menu 4 of 4; nothing clipped at any size. Found: the stale place at 4.45:1; My Ships' hero black (the picture was taken mid-glide); the plate 8.9 to 18.9 of 255 between scenes |
| 4 | 96b59db | THE FIRST FULL PASS: every spec, functional + perf, 36 min | 28 of 35 (1 skipped: the card render). Flows 12 of 12, menu 4 of 4, gallery by day 5 of 5, states, mouse, practice 2, retarget, cold start, perf. Red: the six night tests on shell-menu-5 only (one of them on a file-system error of a PNG write), and the day contrast on text a card covered (a fault of the measurement) plus a real one: a long pad name pushed the key cap out of the Launch button |
| 5 | cf3ab27 | legibility, gallery, menu | gallery by day 5 of 5 with the stricter clip check, menu 4 of 4, states. Day contrast: the screen's amber primary button under a card's shade at 1.46:1 (it now stands down while a card is open) |
| 6 | bba27c2 | legibility + flows | 14 of 15: flows 12 of 12, contrast by day and in the states with nothing below 4.5:1. Red: the night test, after all of its own assertions, on shell-menu-5 |
| 7 | 804ade4 | the three tests that show cards | 3 of 3 (the shade under a card without the blurred copy of the scene) |

Measured (run 4 unless said): menu DOM 0.403 ms a frame on the hub and 0.277 ms on the pad screen under ticking
stores (line 0.5); text 9.5 Hz; the WHOLE dive from the menu orbit (the ready card's flight): 599 frames, p50
16.66 ms, p99 18.24, worst 27.72, none at or above 33; the camera on its path in every frame (269 frames from
the briefing's hold, largest step 23 m, 0 off the path); night hand-over 11.53 EV against 11.42 settled (0.11 EV,
run 6); the plate's mean level on twelve screens at five sizes: 9.9 to 13.9 of 255 (spread at most 3.9 within a
size), brightest pixel 18; contrast as in row 10 of section 2.

NOT RUN this round: the reference-image gate (no file outside the menu changed: src/shell, src/camera/menuRigs.ts,
src/core/fakes/menuStores.ts, labs/shell and the menu's specs; none of them is on a checkpoint's page, and the
shell is not wired into the app yet, so no checkpoint pixel can move; the lead may want it run all the same),
the wave-2 flight-ui, map and audio specs, the FakeSession conformance suite (fakeSession.ts was not touched).
The last full pass is run 4; after it `dom/kit.ts`, `shell.ts`, `screens.ts`, `rulesView.ts` and the specs
changed, covered by runs 5 to 7 except mouse, practice, retarget, cold start and perf, which were NOT re-run
after cf3ab27.

## 6. Screens (pictures in out/screens/shell-menu/: `<screen>-<width>x<height>-<day|night>.png` from the gallery, `<name>-1280.png` from the other specs)

Every screen is saved at 1280x720, 1920x1080, 2560x1440, 3440x1440 and 3840x2160, by day and by night (the
gallery of run 5: 16 screens x 10). The clip, type-floor and plate checks ran on ALL of them. LOOKED AT by eye
are the pictures named here (about 40 of the 250); the rest were only measured.

| Screen | Hero | At the bar? | Pictures looked at | What still holds it down |
|---|---|---|---|---|
| Title | the limb from the menu orbit | close | title-1920x1080-day (before the call to action moved below the limb; the moved one NOT looked at) | the limb is what the renderer gives at that sun angle (a flat white band); no craft ticks |
| Cold start | - | not judged | none of the new one (the test reads the line and the bar) | - |
| Play | the limb | yes | hub-play-1280, hub-play-1920x1080-day | the Launch picture is hazy (the pad at noon from 1.9 km) |
| Hangar / Choose a craft | the whole stack on its pad, 88 % of the free height; the stages apart | yes | deploy-vehicle-1280, hub-hangar-1920x1080-day, hub-hangar-stages-1280, deploy-vehicle-with-chip-3440x1440-day | ONE craft (seven are being built); "can reach" stops at Moon orbit under a tagline that says landing (the analysis' ladder) |
| Choose a pad | the site from above, its pads named on the globe | by day | deploy-pad-1280, deploy-pad-1920x1080-day, deploy-pad-3440x1440-night | by night the globe is black but for the lights (the names still read); the ground is soft at that height; no launch-window read-out, no friend's clock |
| Briefing | the pad from the flight's own hold | yes at LC-1 | mouse-briefing-1280 (an older framing), launch-queue-1280, launch-queue-1920x1080-day, backdrop-day-deploy-briefing | every pad but LC-1 is a bare slab (no structures in the site files: fleet-data-6) and has no craft in this lab |
| Launch queue | as the briefing | yes | launch-queue-1280, launch-queue-1920x1080-day | - |
| Request chip, ready pad, confirmations, flight-ended cards | - | yes for those looked at | deploy-vehicle-with-chip-3440x1440-day, modal-pad-ready-1920x1080-day, modal-abandon-1280 (twice) | modal-rename, modal-replace-request, modal-pad-lapsed, modal-flight-ended-*, request-chip-* NOT looked at |
| Spawn refused, offline banner, briefing-reconnecting | - | measured only | none | not looked at (contrast and clip checks passed) |
| Transit | the pad ahead; the hold 1.9 km out with the pad in view | by day | transit-holding-1280 (day), transit-1920x1080-night | by night the dive is a black frame with the pad's lights as one dot until the last kilometres |
| Flight hand-over, flight menu | the craft whole at the end pose | yes | flight-menu-1920x1080-day | the fake names its craft "Fake vessel"; no HUD in the lab |
| Identity | the limb | yes | identity-recovery-1280 | identity-callsign-1280 NOT looked at |
| My Ships | the limb | yes | hub-ships-1920x1080-day (black hero, fixed), hub-ships-1920x1080-night | no picture of the ships themselves |
| Universe | the limb beside the reading panel | yes | hub-universe-1280, hub-universe-3840x2160-day | no live solar-system board, no capacity report in the lab |
| Settings | the limb | no | hub-settings-1280x720-day | four rows; Enter cycles; nothing stored; no graphics rows |
| Credits, Controls, the universe's page | the limb | credits yes | hub-credits-1280x720-day | hub-controls-1280 and hub-lobby-1280 NOT looked at |

## 7. Left, in order

1. LOOK at the pictures section 6 marks as not looked at, and at each screen at the sizes not yet looked at
   (most screens were looked at at one or two sizes only).
2. One more full pass from HEAD with the perf project (the last full pass is run 4, section 5).
3. Browser tests still to write: a hostile name (right-to-left, 200 characters) through every screen, the
   admission queue's banner, a takeover while queued, 100 opens and closes of the flight menu, the IME guard,
   the callsign check that fails once (finding 13).
4. Settings: stored scale and motion, left / right to change a value, the graphics rows of
   capability-settings' model (the lab passes `settings: null`).
5. The lab: an InputSystem (the context intent has no consumer), `watchPad`, `trackShip`, a craft on the pad
   that was asked for (today one craft, on LC-1), the side states calibrate / queued / blocked.
6. Not started: the launch-window read-out and the friend's clock (the planning service in the menu), the
   spectate rig, the resume flight's log-distance arc (a resume is refused in the lab), craft ticks on the
   title, AUDIO (blocked on the join of `AudioBusNameV2` into `AudioBusName`; nothing is built in its place),
   the HUD and the map on the shell's type AND palette (request shell-menu-4: the menu is now Dawn Line amber
   on warm white).
7. Requests: shell-menu-2 (the app's leave guard) and shell-menu-4 open; shell-menu-5 open (the spot shadow's
   empty draw: it alone keeps the six night tests red); shell-menu-6 GRANTED (the contract's words are in
   session.ts at 673d92f; the fake session's `launchQueue` scene still cancels a queued request only and should
   follow). solar-system-sim-7 is TAKEN: its sentence is on the rules screen, topic "One shared universe"
   (96b59db); the request file is that package's to close.
