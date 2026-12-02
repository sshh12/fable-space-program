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
(request shell-menu-6), a2e92f3 (the ready pad's hold, fixes from run 1), ffb3be9 (fixes from run 2), then the
card pictures and the commits after them.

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

"Browser" = a passing test in run 2 (ffb3be9's parent a2e92f3, 22 tests, 16.6 min, 18 passed; the four that
failed were the spec's own navigation, one layout fault the contrast test found, and a type floor: section 5).

| # | Finding | State | Evidence |
|---|---|---|---|
| 1 | The recovery code can be lost | FIXED | `ShellState.lock` (unit: "a modal card locks the menu"); browser: flows "blocker 1" - Escape, Backspace, Q, E, F, R, Delete, Tab, the browser's Back and four machine events leave nothing; no tab bar on the identity screen; the code is not in the page's HTML after "I have saved it" |
| 2 | Abandon with no confirmation; Rename a no-op | FIXED | browser: flows "blocker 2" - Delete opens a card ("unowned at once", "removed 2 days later", "Nobody can take it back"), Esc keeps the ship, a refused command is shown in the card, Enter abandons; Rename has a field with the name and the new name reaches the store and the row |
| 3 | A waiting request is orphaned | FIXED | browser: three tests "blocker 3" (the chip on pad, hub and rules screens; the seat while reading the rules opens "Your pad is ready", Enter flies to the request's pad; Practice asks first and withdraws before it starts; a seat nobody takes is held for `reservationHold`, then the pad goes on and it is said once) and "blocker 3c" (a request withdrawn in a held transit; the next launch gets its own answer, 2 requests, the second pad flown to); unit: `spawnFlow.test.ts` |
| 4 | "Another offer" not wired; `choose` double-spawns | FIXED | `SpawnFlow.replace`; unit "a seat that lands while the old request is being withdrawn STANDS"; the confirmation card `replaceRequest` (the cohort row and another pad go through `ctx.launch`) - the card itself has no browser test yet |
| 5 | Expiry rules wrong against 15.5 | FIXED | unit "as ARCHITECTURE 15.5 has them"; browser: menu.spec "Back from every screen" reads "after your last visit" and "visited only once" on the rules screen; four read-outs |
| 6 | The host cannot end a flight | FIXED | `Shell.flightEnded`; browser: flows "finding 6" - rolledBack from the flight (card with the rule's 5 min), takenOver from the flight menu with the server's words, a refused resume shown on My Ships |
| 7 | An unreachable link does not gate the live flow | FIXED | browser: flows "finding 7" (two tests) - Launch closed with its reason, focus on Practice, no "ms" and no head count, F is Practice as the banner says; on the briefing Launch closes while reconnecting and no request is sent |
| 8 | Stores rebuild the screen at 10 Hz | FIXED | browser: flows "finding 8" - 10 s of ticking stores on the pad screen: text refreshed more than 50 times, 0 rebuilds, the row is the same DOM node, a click held for 90 frames lands. Every browser test runs over ticking stores. Perf under ticking stores: NOT re-measured (the perf project was not run) |
| 9 | Queue edge states | FIXED | unit (stale under offline, 'lost' past the grace, a cancel not taken is not 'left', cancel never throws); browser: the stale note and Leave in view while reconnecting |
| 10 | Informative text exempted as disabled | FIXED in code; the full contrast table is run 3's | no opacity on any control; unavailable craft and pads are one line; the spec holds every text |
| 11 | My Ships unreadable by keyboard | FIXED | browser: flows "blocker 2 and finding 11" - Down reaches the ship flown elsewhere, its reason shows, the bar offers no Resume |
| 12 | A rejected spawn stops all launching | FIXED | unit "a spawn promise that REJECTS ..." |
| 13 | A failed callsign check retried for ever | FIXED in code | one check per name (`identity.ts` `live`); no test of its own |
| 14 | The leave line contradicts itself | FIXED | unit; browser: menu.spec reads "goes back to the hangar", no "kept for", "stands on the pad" |
| 15 | The free area is not free | FIXED | browser: menu.spec - the top and the base of the stack inside the free area and more than 55 % of the frame's height apart; pad names inside the free area |
| 16 | Launches per hour not shown | FIXED | unit; browser: the rules screen's "launches an hour from"; the pad screen's head line ("6 pads take a heavy craft · 144 launches an hour") |
| 17 | The lab hides flow gaps | PARTLY | the transit goes to the request's site and pad (asserted); a resume is refused with its reason instead of hanging; `flightEnded` has a hook. STILL: no InputSystem in the lab (`setContext` has no caller), `watchPad` and `trackShip` ignored, the side states calibrate / queued / blocked are set by nothing, one craft only (a launch from another pad arrives at an empty pad) |
| 18 | No IME guard | FIXED in code | `isComposing` / keyCode 229; no test |
| 19 | Title keys | FIXED | browser: Escape, Backspace, Tab, F2, Shift do not begin |
| 20-25 | mouse back once, hover guard, Tab order, ids never in a selector, long and bidi names, one number rule | FIXED in code | `byFocusId`, `playerText` (bdi, clipped), `withUnit`, `ordinal(n, number)`; no hostile-name test yet |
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

## 5. Browser runs of the round (real Chrome, real GPU, through the gate)

- Run 1 (491bf4e, menu + flows, 14 tests, 11.3 min): 8 passed. Found: the hidden attribute lost against
  `display` of a class (empty picture boxes, a stale head count left in the page), the first pointer move did
  not take the focus, the pad names overlapped on the globe, the transit said "Your pad", step numbers 11.5 px.
- Run 2 (a2e92f3, 22 tests, 16.6 min): 18 passed - every flow test of the blockers and findings, mouse,
  practice (2), retarget, cold start, Back everywhere, the Hangar, the held transit. Failed: menu.spec's
  keyboard flow on step numbers at 12 px (now 14); legibility by day and in the states on the spec's own
  navigation (the focus memory of Play; the refusal's alternative did not take the focus over the remembered
  pad: review A8, fixed); legibility at night on ONE text at 1.00:1: the second line of the Launch button
  touched its dark focus ring (fixed: the button is taller). Night hand-over 11.55 EV, settled 11.52 (0.03 EV).
- Run 3: see section 6.

## 6. Screens (pictures in out/screens/shell-menu/, looked at)

Section 7 lists what each still lacks against Part A of the review.

## 7. Left, in order

1. Whatever run 3 shows (section 6), then one whole run from a committed state with every spec, and the perf
   project (the menu's DOM cost under ticking stores; no transit frame at or above 33 ms on the whole dive).
2. Browser tests still to write: the `replaceRequest` card (another pad or the cohort start while queued), a
   hostile name (right-to-left, 200 characters) through every screen, the admission queue's banner, a
   takeover while queued, 100 opens and closes of the flight menu, the IME guard.
3. Settings: stored scale and motion, left / right to change a value, the graphics rows of
   capability-settings' model (the lab passes `settings: null`).
4. The lab: an InputSystem (the context intent), `watchPad`, `trackShip`, a second craft on another pad.
5. Not started: the launch-window read-out and the friend's clock (the planning service in the menu), the
   spectate rig, the resume flight's log-distance arc, audio (blocked), the HUD and map on the shipped type and
   palette (request shell-menu-4, now also the PALETTE: the menu is Dawn Line amber on warm white).
