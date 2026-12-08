# Hand-off: shell-menu (wave 4.1) - RUNNING STATE after round 6 (sixth builder, 2026-12-02)

## MENU-ROUND (2026-12-08, builder of the round `menu-round`; packages shell-menu and session-switch) - THE NEWEST LINE IS THE TRUTH

STATE, step 11 - THE ROUND'S END (context: about 580k tokens used; the tree clean in this round's paths). NO MENU OR
TITLE CHECKPOINT MOVED BY THIS ROUND: THE MANIFEST HAS NONE (its 33 are the integration lab's and the app's flight
pages; none loads labs/shell). THE IMAGE GATE (compare only, BASELINE_ACTUAL_DIR=out/screens/menu-round/baselines,
BASELINE_EXACT_TRIES=1, class gpu-shared, PAGES OF 422bb164 - after 47b959d7, holding every commit of this round; log
out/scratch/menu-round/logs/g7-image-gate.log): 30 OF 33 THE SAME (sweep-app-pad within its tolerance: mean 0.0023,
max 31, 0.107 % of pixels); THREE DIFFER, ALL THREE THE COAST'S SURF FOAM, A FINDING FOR THE OCEAN AND THE LEAD, NOT
THIS ROUND'S: pad-noon (8,972 px, up to 139), pad-sunset (6,189 px, up to 80), shoreline (23,949 px, up to 185) - the
bright flat foam patches of the references on the shore are not in the actual pictures (crops, reference | actual |
diff x8: out/screens/menu-round/crops/pad-noon-surf.png, pad-noon-surf-right.png, pad-sunset-surf.png,
shoreline-surf.png). Between 47b959d7 and 422bb164 the ocean committed 37980769 ("THE SURF'S FOAM AS A COVERAGE THAT
AGES"), 04f046a4 ("NO SURF FOAM IN A POOL BEHIND A RIM") and 19c98964 (request ocean-24); the three pages use the
integration lab's fake session and load neither src/shell nor src/session (labs/integration imports neither; src/session
only with `sim=real`, which the three do not ask): BY ELIMINATION, no A/B of mine.
STATE, step 10 (context: about 545k tokens used): THE WHOLE MENU SUITE IS GREEN (tests/browser/menu and
tests/browser/shell but the recorder; class gpu; three jobs of 14.1, 15.9 and 16.4 min, each under the 20): J1 11 of
11 (pages of 75e86e23), J2 19 of 19 (70564adc), J3 38 passed and 10 skipped (88e0b824; log
out/scratch/menu-round/logs/g6-suite-j3.log) - 68 PASSED, 0 FAILED, 10 SKIPPED BY THEIR OWN SWITCHES (cards.spec's
render and explore.spec's six: EXPLORE=1 / a card's recording; baseline-look: BASELINE_EXPECT_LOOK; baseline-tooling
two: BASELINE_TOOLING_PROOF). THE THREE PAGES ARE THREE HEADS (other builders committed between the jobs); EACH HOLDS
1b4ef5d8, THE ROUND'S LAST COMMIT OF src/shell, labs/shell AND tests/browser/menu - THE SHELL'S CODE IS THE SAME IN
ALL THREE. ITEM 5's C FLOWN: flows.spec #27 (the briefing of a pad without its model on the lab's `&bare=lc-2`) green.
The image gate (compare only) queued: log g7-image-gate.log.
STATE, step 9 (context: about 510k tokens used): SUITE J2 GREEN - 19 of 19 in 15.9 min (class gpu, PAGES OF 70564adc,
which hold 1b4ef5d8 and every later commit of this round; log out/scratch/menu-round/logs/g5-suite-j2.log): displays 4,
hostile 2, legibility 3 of 3 (DAY, STATES AND NIGHT: no text under 4.5:1), menu 4, settings 3, startView (ITEM 5's B
FLOWN: the Kestrel LF's launch carries 'cockpit', the Pathfinder's 'chase' with 'cockpit' stored and no OUTSIDE |
CABIN offered), warmAhead 2 (ITEM 7 AGAIN: with the warm-up 0 raster compiles after the scene and 0 after the key;
T1 3.05 s against 3.11 held and 3.28 off, T2 16.90 against 16.94 held - the arm off's Play 32.0 s, its first
browser, as in g2). J3 (flows - C - retarget, mouse, cards, practice, coldstart, explore, tests/browser/shell but the
recorder) queued; then the image gate.
STATE, step 8 (context: about 470k tokens used): SUITE J1 GREEN - gallery.spec 10 of 10 sizes and heroArrival.spec, 11
of 11 in 14.1 min (class gpu, PAGES OF 75e86e23, which hold 1b4ef5d8; log out/scratch/menu-round/logs/g4-suite-j1.log);
the arrival line read by legibility's measure: "Arriving" 7.89:1, the name 7.89:1, the share 7.89:1. J2 (legibility,
settings, menu, displays, hostile, startView, warmAhead) queued at 16:15Z (log g5-suite-j2.log); then J3 (flows,
retarget, mouse, cards, practice, coldstart, tests/browser/shell), then the image gate.
STATE, step 7 (context: about 450k tokens used): REQUEST app-integration-41 IS BUILT AND FLOWN BY THE APP'S BUILDER (its
status line: menu.ts `heroShown`, the stage's cross-fade src/app/stageFade.ts, run q5 gpu-quiet on the production page
of e5cc421e: "no frame of a wait offered the craft's keys; the arrival a cross-fade"; "Choose a craft" to the craft
drawn cold 12.94 s for the Pathfinder - the home body's heights sharing the line with 43 to 50 MB of maps, the app's
to shorten). Suite J1 (gallery, heroArrival; class gpu) still waits behind gpu-shared jobs at 15:57Z.
STATE, step 6 (context: about 430k tokens used): RUN g3 (suite part B, class gpu, PAGES OF 302977e2 = 54d9508e and
before; log out/scratch/menu-round/logs/g3-suite-b.log; 20.2 min - OVER THE 20, not cancelled): 15 of 18. GREEN:
heroArrival.spec (ITEM 3 PROVEN ON THE LAB: pictures out/screens/shell-menu/arrival-1-before.png - the empty pad, the
cell "ARRIVING / AZIMUTH 1 / PATHFINDER / 11 %" in the STAGES card's place, prompts ENTER CHOOSE and ESC BACK only;
arrival-4-after.png - the craft, the STAGES card with X, TAKE APART / TURN / ZOOM; looked at), gallery 9 of 10 sizes
(the Hangar's stage view with the Pathfinder: ITEM 4's explode reds gone), legibility states and night (THE "Launch
Complex 6 (light)" TEXT CURED: no text under 4.5:1), settings 3 of 3 (the 'Cabin' line). RED, ALL THREE THIS ROUND'S
AND CURED IN 1b4ef5d8: legibility day - the arrival line stood on Settings > Graphics over a drawn craft ("Arriving"
2.2:1: a turntable hero naming no craft was compared with the craft drawn); gallery 3840 x 2160 night - a crossing
name on a pad's stacked name; startView.spec - a pointer left on the rail. Suite J1 (gallery, heroArrival) queued on
1b4ef5d8; then J2 (legibility, settings, menu, warmAhead, displays, hostile, startView), J3 (flows, retarget, mouse,
cards, practice, coldstart, tests/browser/shell), then the image gate.
STATE, step 5 (context: about 360k tokens used): ITEM 7 PROVEN ON THE LAB (job g2, pages of 6aac26e5: 0 raster
compiles after the scene is built and 0 after the key; T1/T2 unmoved within one load; section "Item 7" below). Run g2
also: menu.spec 4 of 4 (the deploy flow and the Hangar with the Pathfinder on the lab's turntable: item 4's lab cure
holds there); heroArrival.spec and startView.spec red BY THEIR OWN FAULTS (capitals; a pointer left on the rail),
cured in 54d9508e - the arrival's "before" read in the run: prompts ENTER CHOOSE | ESC BACK, the strip [arrival cell,
three inert burn cells], "ARRIVING AZIMUTH 1 / PATHFINDER 11 %", status "Azimuth 1 / Pathfinder is on its way.".
Job g3 (suite part B: heroArrival, startView, legibility, settings, gallery) running from 15:09Z on the pages of
302977e2 (gallery now 1.2 to 1.3 min a size where it was 34 s: the Hangar's stage view is drawn now; THE JOB WILL RUN
PAST 20 MINUTES - not cancelled). THE LEAD'S WORD ON THE IMAGE GATE (789b6cd6): on pages of 47b959d7 or later it
reads 33 of 33 - any checkpoint that differs in this round's gate is this round's or a finding.
STATE, step 4 (context: about 330k tokens used): THE LEAD'S ITEM 7 (mid-round) TAKEN: the warm-up of the next screens
before the scene's first frame - BUILT AND COMMITTED (7b5994cb: shell.ts warmAhead no longer waits for the snapshot;
the lab's shell ticks during the boot as the app's does; warmAhead.spec measures T1/T2 per arm and the compiles after
the scene), NOT FLOWN. The legibility list read and cured in the layout (12fd5957), not flown. Request
app-integration-41 written (3305390c: the app fills `heroShown`; the arrival a cross-fade). Job g1 still waits for
the GPU line (another builder's mission run held it from 13:18Z to 14:07Z). The rest of step 3 below stands.
STATE, step 3 (context: about 210k tokens used): ITEM 1 DONE AND PROVEN (019d6192; the golden flight on its export 38
of 39, d534fd6218d2189d at 596,915 steps; request session-switch-12 resolved). ITEM 2's SENTENCE COMMITTED (008691f2);
its board picture (tests/browser/app/leaveBoard.spec.ts) QUEUED, NOT FLOWN (job g1, log
out/scratch/menu-round/logs/g1-leave-board.log; the GPU line held by another builder's mission run) - request
shell-menu-13 stays open until it is. ITEM 3 BUILT (8c6c4aa0), ITEM 4's LAB CURE BUILT (8c6c4aa0), ITEM 5's B SPEC
WRITTEN (f9fd98da): NONE FLOWN YET. THE LAB NOW SHOWS THE CHOSEN CRAFT (the Pathfinder, the list's first): EVERY MENU
CHECKPOINT OF THE IMAGE GATE THAT PASSES "Choose a craft" OR A PAD WITH THE LAB'S CRAFT MAY MOVE BY IT - not run yet.
The request to the app for item 3 is not written yet (it waits for the lab's frames around the arrival).

### Item 1 - a craft that never flew and is left is rolled back, its pad free at once (request session-switch-12)

- src/session/local.ts `detach()` (019d6192): when the seat's craft stands on its pad and the session never flew to it, the
  leave rolls it back (`rollBack`: removed without debris, `padReleased` 'rolledBack', `vesselRemoved` 'rolledBack'), and
  the stores are flushed in the command's own turn: THE PADS STORE READS 'free' BEFORE THE COMMAND'S PROMISE RESOLVES and
  its listeners have been told. Nothing of the craft is left in view: `active` is null (the session stands as a
  universe nobody has entered: `Presenter.empty`; no `followedVesselId`, no wreck kept on the pad - the path a left craft
  that is gone took until now, `handOver` -> `keepWreck`, would have drawn it on the free pad), and its objectives are
  dropped (with no controllable vessel left they would fail as "Every command part was lost"). A FLOWN craft is left as
  before (U16: it stays where it is, its pad 'occupied').
- WHAT "NEVER FLEW" IS, SAID ONCE (local.ts, the comment of `onPad`): the session has flown to a craft from the first
  control the craft TOOK while the pilot sat in it: a lever off rest that reached the seat (throttle above zero, or any
  attitude or translation axis off zero: `PilotSeat.setControls` -> `liveInput`; levers given while the session has no
  seat or its seat waits for its craft are dropped there) or a stage the island FIRED (`commands.stage` answered ok).
  Nothing else is (SAS, lights, a rate of the clock, a camera, frames at rest). THE ONE CHANGE TO THE REQUEST'S
  DEFINITION (`onPad.flown`): a REFUSED stage counted as flying until now (`flew()` ran before the stage was asked);
  it changed nothing of the craft, so it no longer counts. The lever's rule is src/sim/view/seat.ts's (not this round's
  path) and is unchanged.
- PROOF: tests/unit/app/leaveUnflown.test.ts (the app builder's, unedited) 3 of 3 with its two Leave cases green;
  tests/unit/session/leaveNeverFlown.test.ts 7 of 7 (a throttle of 5 % is flying and the craft stays; a stage fired with
  no lever is flying and the craft stays; SAS on and off and a rate of the clock are not flying; the board free in the
  turn of the leave with no frame between the launch's answer and the leave - the snapshot then names no active and no
  followed vessel and lists no wreck, 120 frames on no `missionFailed`, the session's structural consistency holds;
  left twice: the second refused "The session has no seat" and nothing changes, the next launch seated on the same pad
  and flown; left while the NEXT launch is still on its way in slices: the craft left is rolled back at once, the next
  is seated when its slices are done and is itself rolled back when left; left with no seat while the first launch is
  on its way: refused, and the launch withdrawn places nothing). `npx vitest run tests/unit/session tests/unit/app
  tools/dev/boundaries.test.ts` through the gate on the working tree: 64 files, 425 of 425.
  ("Leaving while the craft's pack is still arriving": read as the two moments the session has - no frame between the
  seat and the leave, and the next launch still in its slices; the app's packs of models are not the session's.)
- WHAT THE SHARED UNIVERSE DOES (read, not edited: src/universe/sessions.ts `leaveSeat`, pads.ts `padGivenUp` /
  `rollBack`, tests/universe/review1-pads.test.ts rule 'pad.leave'): a pilot who leaves (`Universe.leave`, explicit) a
  craft that stands on its pad (`rec.pad !== null`, she the only pilot aboard, the interval not 'safing') has it rolled
  back at once: removed, the interval ended 'rolledBack', the pad free, the queue served, the session told "You left the
  craft on its pad: it was rolled back to the hangar". FOR A CRAFT THAT NEVER FLEW ('reserved') THAT IS THIS ROUND'S
  RULE: the pad is free at once. NO REQUEST TO universe-directory IS NEEDED FOR IT.
  TWO DIFFERENCES THE LEAD SHOULD KNOW (not this rule's; no request written - a ruling first):
  (1) THE SERVER ROLLS BACK A FLOWN CRAFT TOO ('occupied': the review's own case calls `flownTo` before the leave):
  "Nothing stands on a pad without the session that was seated there", while the LocalSession keeps a flown craft on its
  pad (U16, the request's "a craft the session has flown to is left as today") and the menu tells the player of a flown
  craft "<name> stays on its pad. It is saved in My Ships." - on a server that sentence is false.
  (2) A LocalSession's `attach` / `cycleActiveVessel` away from a never-flown craft on its pad leaves it there until the
  next launch (`takeVessel` leaves the seat by the directory alone); the shared directory refuses an attach while
  seated ("Leave the present seat first"), so there the leave comes first and rolls it back. The app's menu path leaves
  by `detach` before it attaches, so the player meets this only by cycling vessels on the pad.
- THE GOLDEN FLIGHT ON THE EXPORT OF 019d6192 (`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --
  npm run -s test:mission`; log out/scratch/menu-round/logs/m1-mission-019d6192.log): 38 of 39, the one red at
  tests/mission/full-mission.test.ts:526 (the tile sets' identity) after lines 524 and 525 passed: d534fd6218d2189d at
  596,915 steps.

### Item 2 - the flight menu's sentence follows item 1 (request shell-menu-13)

- 008691f2: src/shell/leaveOutcome.ts has ONE sentence for a never-flown craft on its pad on every universe ("<name> goes
  back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships."); its `local` argument
  is gone (nothing else read it), the flight menu (screens.ts) no longer passes the link. A flown craft, Practice and
  every other situation unchanged. tests/unit/shell/localLink.test.ts (the sentence on the 'local' and the 'default'
  rules); tests/unit/shell 108 passed, 1 skipped. A COMMENT OF THE APP'S still quotes the old sentence
  (tests/browser/app/menu.spec.ts:166, a comment only: the app builder's file).
- THE BOARD FLOWN (job g1: tests/browser/app/leaveBoard.spec.ts, class gpu-shared, PAGES OF f39d7627, which hold
  019d6192 and 008691f2; log out/scratch/menu-round/logs/g1-leave-board.log): 1 passed (44.7 s). The Pathfinder to
  ka-lae/lc-4, 'reserved' before the leave; Esc, Leave without flying; at the hub lc-4 'free'; on "Choose a pad" "9 of
  9 pads free", LC-4 "Free NOW" (leave-board-5-board-after-leave.png, looked at); the flight menu says "Azimuth goes
  back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships." (leave-board-4,
  looked at; "Azimuth" is the name the app's launch gives the craft, not the shell's). Request shell-menu-13 resolved.

### Item 3 - the craft screen never offers what is not there (8c6c4aa0)

- API (src/shell/types.ts, exported from '@/shell'): `ShellDeps.heroShown?(): HeroShown` - read by the shell at its
  text clock; `HeroShown { subject: HeroSubject; vehicleId; siteId; padId; arriving: HeroArrival | null }` (what the
  stage shows NOW: for 'turntable' the craft drawn on the pad, null while the pad stands empty);
  `HeroArrival { unit: 'bytes' | 'pieces'; done; total: number | null }` (how far what the host fetches for the hero
  asked has come; `total` null = it knows only that it is on its way). ABSENT: the host draws every hero at once (the
  app until its request is built: the product is unchanged until then).
- THE RULE (src/shell/heroArrival.ts, `heroDrawn`, `arrivalShare`, `ArrivalLine`): a turntable / site / pad hero is
  drawn when the host draws THAT craft / site / pad; the planet and the flight always are. While the hero asked is
  not drawn, the stage's strip holds one quiet cell, "ARRIVING <name> <n> %" (the share floored, never 100 %, never
  less than it said for the same hero; no per cent while the host cannot say), in the STAGES card's place on the
  craft screens and in a strip of its own at the stage's foot on a site or pad screen; a polite status
  (`[data-testid="hero-arrival-status"]`, role status) is given "<name> is on its way." once an arrival.
- THE KEYS (screens.ts `vehicleScreen`, the Hangar and "Choose a craft"): TAKE APART, TURN, ZOOM in the prompt bar and
  the strip's STAGES card are offered only while the craft is drawn; X and J/L/I/K do nothing before; the burn cells
  stay as plain cells (the definition's figures); the screen is built again when the craft arrives (its `key()`).
  Choosing and "Choose a pad" never wait.
- THE LAB'S CONTROL: `&herodelay=<s>` (labs/shell/main.ts): a craft arrives that many seconds after the turntable first
  asks for it; until then the home pad stands empty and the lab's `heroShown` says its parts are arriving as pieces;
  `__shell.hero()` has `shown`, `held`, `heldFor`.
- PROOF: tests/unit/shell/heroArrival.test.ts 7 of 7; tests/browser/menu/heroArrival.spec.ts (before / the last frame
  before / the first after / after / apart; keys absent then present; the status said once; the share never back;
  the next craft arriving while "Choose a pad" goes on) - NOT FLOWN YET.

### Item 4 - the shell's suite: the lab shows what the product shows (8c6c4aa0)

- THE LAB'S TURNTABLE draws any presentable craft the screen names (it drew only `presentableVehicles(defs)[0]` and
  framed every other craft as the planet): every craft is assembled when first shown, stands on the home pad's mount,
  is taken apart by its own stage walk; the pad's vessel (the fake session's one, which the transit flies to) is drawn
  as the craft shown last, and the transit ends at its height. So the specs that waited for `explode === 1` or the
  hero 'turntable' (gallery x10, legibility day, menu.spec's Hangar and deploy flow, settings' Graphics) meet the
  Pathfinder on its pad as the product does - NOT FLOWN YET.
- SETTINGS' "A flight starts" IS A PREFERENCE OVER EVERY CRAFT (settingsScreen.ts): Outside | Cabin, the caption "Where
  you sit at launch; a craft without a cabin starts outside". IT NAMED THE CRAFT LAST CHOSEN AND CALLED ITS INSIDE VIEW
  "Camera" - since 929f03d8 a craft without a cabin starts outside, and no host draws a "camera" view: the product's
  fault, cured in the product, not by naming a craft in the spec (the lead's line said the spec; the spec now passes
  unchanged). The craft detail's "Inside view" says None for such a craft (it said Camera).
- THE TWO LEGIBILITY LISTS: read in out/scratch/app-integration-1/logs/b5-s1-shell-menu.log - "+12" and "+7" are the
  LINES OF THE DIFF in the failure, not texts: the lists are ONE text, "Launch Complex 6 (light)" (12 px, p2 1.70:1,
  worst pixel 1.00:1) on the pad screen, in two states (deploy-pad-full, spawn-refused) and at night (deploy-pad).
  To be read on the next run's picture.

### Item 7 (the lead's, mid-round) - the warm-up of the next screens before the scene's first frame (7b5994cb)

- THE CHANGE: src/shell/shell.ts `warmAhead` no longer waits for `deps.snapshot()` (the scene's first frame): it runs
  at the title's first text tick after the title is drawn. ON THE APP'S PAGE the shell ticks from the title by its own
  requestAnimationFrame (src/app/game.ts, `shellTicking`), so the warm roots go in ~0.1 to 0.2 s after the title's DOM
  (~3.2 s on the production page) - about 2.3 s BEFORE the first frame (5.5 s), over the still title, where the
  page waits for the renderer's pipelines. Nothing else of it changed (the same two screens, the same three frames at
  opacity 0.001).
- THE LAB NOW BOOTS AS THE APP DOES (labs/shell/main.ts): its shell ticks during the boot from its creation (until
  this round it was first updated with the frame loop, after the scene was built: the lab's title, and its warm-up,
  came after the scene); marks `lab:title`, `lab:scene` (every feature started: the lab's stand-in for the app's
  first frame, "T1 of the lab") and `lab:play` (Play offered, T2).
- PROOF (job g2: tests/browser/menu/warmAhead.spec.ts, class gpu, traced, one fresh browser an arm, PAGES OF 6aac26e5,
  which hold 7b5994cb; log out/scratch/menu-round/logs/g2-warm-arrival-startview-menu.log; traces
  out/scratch/menu-round/warm-traces/warm-{off,on,held}.json): 2 of 2 passed.
  | arm (one load each) | title | warm roots in | scene built (T1 of the lab) | Play (T2) | raster compiles after the scene | after the key | longest raster wait after the key |
  |---|---|---|---|---|---|---|---|
  | OFF (`&warm=0`; the first browser of the run) | 1.15 s | - | 3.98 s | 26.23 s | 9 (the title's own, ~0.5 s before the key, 47.8 ms the longest) | 6 | 99.7 ms |
  | ON (as shipped) | 0.84 s | 1.27 s | 3.13 s | 16.81 s | **0** | **0** | 0.5 ms |
  | HELD (the roots at opacity 0: nothing of them rastered) | 0.83 s | 1.26 s | 3.11 s | 17.02 s | 10 | 6 | 106.1 ms |
  Every one of the arm off's 6 compiles after the key is compiled before it with the warm-up, AT THE WARM-UP ~16 s
  before the key, before the scene was built; the title's own 9 compiles after the scene (arm off) are gone too (the
  warm screens share their kinds of paint). T1 AND T2: ON against HELD (the same boot with nothing rastered) 3.13 against
  3.11 s and 16.81 against 17.02 s - ONE LOAD EACH, no measurable cost; the arm OFF ran first in a cold run and its
  3.98 / 26.23 s are not comparable. ON THE PRODUCTION PAGE IT IS THE APP BUILDER'S TO MEASURE (T1 5.5 s against 8,
  T2 22.2 s against 30; the 183 to 200 ms ~2.95 s after the first frame should be gone): two things to look at there -
  the warm-up now asks for the cards' pictures (3 on the lab) at ~3.2 s, beside the boot pack on the line, and the
  vehicle screen's copy reads every presentable craft's analysis then (the app warms them one a frame from the title).

### Item 5 - B and C flown, the whole suite

- B (929f03d8): tests/browser/menu/startView.spec.ts (the lab's `lastTransit()` has the intent's `startView` and the
  craft) FLOWN GREEN in J2 (pages of 70564adc): the Kestrel LF to ka-lae/lc-3 carries 'cockpit'; the Pathfinder, offered
  no OUTSIDE | CABIN and told "Outside: this craft has no cabin.", carries 'chase' with 'cockpit' stored. THE APP'S
  HAND-OVER INTO THE CABIN is the app's spec (src/app/handOverView.ts). Request shell-menu-11's status is the app
  builder's to close with that spec.
- C (2fb53b03): flows.spec #27 on the lab's `&bare=lc-2` FLOWN GREEN in J3 (pages of 88e0b824).
- THE WHOLE SUITE: see STATE step 10 (68 passed, 10 skipped by their own switches, 0 failed; no red to own).

### Item 6 - the image gate: see STATE step 11 (30 of 33; the three that differ are the coast's surf, not this round's).

ROUND 6 IS SECTION 0c (READ FIRST) AND SECTION 12 (review 2, finding by finding). Sections 0b to 11 are the
earlier rounds' own words; where round 6 changed what they describe, 0c and 12 say so.

## 0c. Round 6 in short (after review 2, `docs/qa/v2/shell-menu.review-2.md`: acceptable as finished, front end 6.5 of 10)

The round's brief: the reviewer's three changes, then every finding N1 to N17 and N-A, the palette and the
developer's words. What is true at the round's last commit is in the table of section 12; the browser runs of
the round are rows 14 onward of section 5.

1. THE HUB HAS AN EARTH. The menu eye rides the DAWN LINE on the day's side, as a craft on a dawn-dusk orbit
   does (`src/camera/menuRigs.ts`: `MENU_ORBIT`, `menuEye`, `menuFraming`): 800 km up, 6 degrees of arc into the
   day, heading along the line with the sun on its right. The sunlit globe fills the lower part of the free
   area, the low sun rakes the cloud tops, the dawn line runs from the foreground to the limb at a fifth of the
   free area's width, and the night falls away at the left edge, under the rail. Its place is taken from the
   SUN's direction, never from a longitude, so the composition is this one at any time of the universe's day;
   what turns under it is the globe (looked at 12 h apart: `explore-earth-title-hour0`). It rides along the line
   at 0.02 deg a second (less motion stops it). Each screen has its framing: the limb at 0.42 of the free
   area's height on the title, Play, My Ships and Settings; at 0.66 behind a reading panel (Universe, Credits,
   Controls: the `frame` intent's new `quiet`), and the camera glides between the two. Exposure EV 14 by
   `exposureHint` (chosen from a row: up to 13.5 a cloud deck is one white shape). The title's foot is the
   menu's bottom bar (a plate: the lit planet stands behind it). No stars and no night lights at a sunlit
   exposure: said, not hidden.
2. THE ONE OWNER IS FINISHED (N1 to N3): section 12.
3. THE NIGHT AND PAD PASS (N-A, N12, the pad screen by day, the day transit's first second): section 12.

API of round 6 (for app-integration-1 and the identity service; every one is the shell's own type):

```ts
// src/camera
MENU_ORBIT { altitude, dayDeg, alongDeg, rateDegPerS, limbAt, limbAtQuiet, dawnAt };  type MenuOrbit
menuFraming(free, viewport: { width, height }, fovY, quiet, x = MENU_ORBIT): { limbRise, dawnRight }
menuEye(body, radius, { altitude, dayDeg, alongDeg, rateDegPerS, limbRise, dawnRight, t, drift }): EyePose   // sunBehindLimbDeg is GONE
MENU_EXPOSURE.earthEv = 14
turntableDrifts(night, reducedMotion): boolean        // by night the turntable stands unless the player turns it (shell-menu-9)
TRANSIT_TURN_IN_S = 1.6;  transitTurnIn(seconds): number   // the dive TURNS onto the path's direction, it does not cut
// src/shell
ShellIntent 'frame' += quiet: boolean                 // a reading panel stands over the free area
ShellDeps += spectate?: { ship?: boolean }            // 'trackShip' is answered: My Ships offers "Show on the map" (absent: it does not)
IdentityHost.recover(code): Promise<{ ok: true; callsign; recoveryCode } | { ok: false; reason }>   // CHANGED: the NEW code (ARCHITECTURE 25: rotated on use)
IdentityHost += renewRecoveryCode?(): Promise<{ ok: true; recoveryCode } | { ok: false; reason }>   // frontend-ux 5.14: regenerate
SpawnFlow.replace(request, sent?: () => void)         // bounded; `sent` when the NEW request is out
Shell.hooks() += modalReady, padReady
ModalSpec += irreversible?: boolean                   // the focus starts on the way out
siteMap.ts: SiteMap.near?, coastFor(map, pxPerKm), NEAR_COAST_FROM_PX_PER_KM, MAP_DAY_WEIGHT, mapLook(sunElevationDeg)
machine: 'ended' applies under a card's lock and releases it
// src/core/fakes
MenuFixture += failNextCancel(reason, answersOk?);  IdentityFixture: recover rotates, += renewRecoveryCode(), knows(code)
// labs/shell
&resume=1 (a resume is accepted: the page's craft stands in for the ship), &callsign=<string>, &scene=lowOrbit,
&tune += orbitAltitude, orbitDayDeg, orbitAlongDeg, limbAt, limbAtQuiet, dawnAt;  __shell.acknowledged(), flown()
```

FOR app-integration-1: (a) the hub's camera is `menuEye(earth, radius, { ...MENU_ORBIT's four numbers,
...menuFraming(intent.free, viewport, fovY, intent.quiet), t, drift })` with `exposureHint` EV `MENU_EXPOSURE.earthEv`,
and a glide whenever the `frame` intent's `quiet` or free area changes; (b) `turntableDrifts` decides the
turntable's own turning; (c) a roll-back the directory reports ends the flight ONLY when it is the flown
vessel's (the lab's `flown`): a seat nobody flew to is the shell's own count (`padReady`); (d) a host with a
spectate view states `spectate.ship`; (e) THE DIVE FROM THE MENU ORBIT: its view turns from where the menu
looked onto the path over `TRANSIT_TURN_IN_S` (orientation `slerp(start, path, transitTurnIn(t))`, position the
path's), AND THE HOST LOOKS ALONG THE HOME PAD'S BEARING ONCE BEFORE THE TITLE OFFERS A KEY (the lab's opening
move in the boot's last step, labs/shell/main.ts `opening`): the menu eye looks along the dawn line, a quarter
of the globe from where a dive looks first, and the first time that part of the globe came into view cost one
frame of 460 to 625 ms inside the dive (measured four times: frame 0 with a cut, frame 59 with the turn);
with the opening move the dive's worst frame is 25.5 ms. A dive to a pad of ANOTHER site is not warmed by it:
measure it when a second site has a model.

FOR THE PACKAGE THAT IMPLEMENTS THE IDENTITY SERVICE (netcode-client / universe-directory): `recover` must
answer with the account's NEW recovery code (the typed one is dead from that answer on), and
`renewRecoveryCode` rotates on request. The menu shows either through the recovery screen, locked until "I have
saved it", with `beforeunload` armed for exactly that long.

`ClientStores.removedShips` LANDED during the round (the lead's 2ac57cdf, request shell-menu-8 resolved): My
Ships reads `session.stores.removedShips` since 32c5bd67 and the stand-in beside the stores is gone from
`ShellSession`.

NOT THIS PACKAGE'S (unchanged, said again): the leave guard (shell-menu-2: the app's), the lamp bloom itself (shell-menu-9: the render core's), the
sea's concentric lines from 20 km (the ocean's), the cloud map's licence (the lead's), the other craft and pad
models, menu audio, the real calibration host.

This note is the running state after the review of 2026-11-24 (`docs/qa/v2/shell-menu.review-1.md`: 3 blockers, 15
majors, front end 4 of 10), the fix round of the third builder (sections 0 to 5: its own words, kept), round 4
(sections 0a, 6 to 10: built, never run in a browser) and ROUND 5 (section 0b, the runs 10 to 12 of section 5, the
screens table of section 6, section 7 "left", section 11): the first browser pass of round 4, what it showed, the
screens LOOKED AT under look 3 at five sizes by day and by night, and the three displays of protocol 5.
History: `git log --oneline -- src/shell src/camera src/input labs/shell tests/browser/menu`.

## 0b. Round 5 in short

- RUN, real Chrome, through the gate, each from a committed state: run 10 (the smoke of round 4's specs and the
  1080p gallery: 8 of 10), run 11 (EVERY functional menu spec: 42 of 46 in 38.9 min), run 12 (THE
  REFERENCE-IMAGE GATE: 33 of 33 clean; its menu part void, on another package's change of the same minute), run
  13 (THE WHOLE PASS GREEN: 47 of 47 functional, the perf project 1 of 1, on the final tree of the night's core
  work). Round 4's code ran at the first try with four faults (section 5, rows 10 and 11); findings 13, 17, 18
  and 31 are now proven in the browser. Unit: 227 pass (18 files).
- THE SPOT-SHADOW WARNING (request shell-menu-5) IS GONE since the render core's 5cee44cd: the six night tests end
  green, their own assertions and `expectNoErrors`.
- LOOKED AT: every screen of the gallery at 1920x1080 by day and by night on contact sheets and the changed ones
  1:1 (run 10), then the sets of run 11 at 1280x720, 2560x1440, 3440x1440 and 3840x2160 on sheets with the night
  pad screen, Settings > Graphics, the dive's frames and the limb crops 1:1. Section 6 is the table: per screen
  what was seen, at the bar or not, and the picture's name.
- FOUND BY LOOKING, AND CHANGED: the menu orbit's exposure (6.5, from the row under look 3); the dive's first
  three seconds were a BLACK frame by day and by night (flown at three times the pace now); the night dive lost
  its map 20 km up and then showed it again over the lit pad (the scale was measured wrongly); the wall map was
  an outline (it has a graticule, named crossings and a scale bar now); Play at 720 (whole now); the strip's
  baselines in Settings; "3.2 days ago"; a banner and the chip over a pad's name at 720.
- SEEN AND NOT THE MENU'S: by night the pad's lamps bloom into large discs on the stack while the turntable
  drifts, and are points when the camera stands still (request shell-menu-9, with twelve still bearings as
  evidence). The meter's incident-light bound (the default since d620f1fc, under run 13) cannot move the title
  or the hub: they ask for EV 6.5 by `exposureHint`; the day heroes left to the meter were re-shot under it in
  run 13 and looked at at 1920x1080 (the Hangar, the site, the briefing, the dive: none washed out).
- BUILT: the three displays of protocol 5 (section 11), each with its browser test over ticking stores; request
  shell-menu-8 (the `ClientStores` member for what was removed while away).
- NOT DONE, in order: section 7.

## 0a. Round 4 in short: what is true at 8a4df6ac

- LOOKED AT: all 258 pictures of the third builder's set (out/screens/shell-menu: about 60 opened one by one,
  the others on contact sheets of 4 to 7 at 500 to 1000 px a picture: enough for composition, not for small
  type), and the 44 pictures of the exposure rows of run 8 (`explore-*`). Section 6 has what was seen.
- FOUND BY LOOKING, AND FIXED IN CODE: the whole dive by day was a WHITE frame for half its length; the
  refusal's alternative pushed the rail 26 px sideways; the request chip broke inside a pad's name; state
  pictures were taken in mid-glide; the menu orbit's sunrise line was a flat white band (the meter reads EV 0.7
  there); the night screens (section 8).
- BUILT: the night screens (section 8), Settings on capability-settings' model and what the menu stores
  (section 9), the leftovers (section 10). Commits a2252f31, b79d60a9, 8a4df6ac.
- VERIFIED: unit only. `tests/unit/shell tests/unit/fakes src/input` 202 pass, `tools/dev/boundaries.test.ts`
  and the deprecation test pass, `typecheck:paths` clean for every path touched, check-stubs clean.
- NOT VERIFIED: NOTHING OF b79d60a9 AND 8a4df6ac HAS RUN IN CHROME. The one browser run of the round is run 8
  (the exposure rows, at a2252f31). A smoke run of the new specs was queued twice for the one GPU slot behind
  other agents' runs for about an hour in all, never started, and was cancelled when the builder had to stop
  (no process of it is left). So the Settings screen, the wall map, the night hold, the exposure values in
  force, the input system in the lab and every new browser test are UNSEEN and UNRUN: expect first-run faults.
- The reference-image gate was NOT run (and must not be before docs/STATUS.md says "recorded under look 3").

## 0. What the third builder's round did

The shell was rebuilt on the review, logic and front end together: `src/shell/{shell,screens,screensMore,identity,
spawnFlow,machine,rulesView,leaveOutcome,types}.ts`, `src/shell/dom/kit.ts`, `src/camera/menuRigs.ts` (the hero
path), `src/core/fakes/menuStores.ts` (a fixture whose stores tick), `labs/shell/main.ts` (the heroes), and the
specs. Commits: 8e6e827 (models and shell), 5ff6224 (lab and hero path), 491bf4e (browser specs), 0c8a037
(request shell-menu-6), a2e92f3 (the ready pad's hold, fixes from run 1), ffb3be9 (run 2), 2989596 (the card
pictures), 96b59db (run 3), cf3ab27 (run 4), bba27c2 (run 5), 804ade4 (the shade under a card). HEAD of the
package's code: 804ade4.

## 1. How to run and verify

- Round 5: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu --project=functional`
  is every menu spec (47 tests, about 40 min; `EXPLORE=1` adds the picture rows of `explore.spec.ts`, of which
  "AS SHIPPED" saves ten frames of the dive by day and by night with no value changed on the page, and the
  Hangar by night at twelve bearings); `displays.spec.ts` is the three displays of protocol 5; the lab takes
  `&away=0` (nothing was removed while away) and `&queuestep=<s>` (seconds a step of the launch queue takes).
  Unit: 227 pass (18 files) at 8afed5e2. One hold of the slot for several invocations:
  `node tools/dev/heavy.mjs --class=gpu -- node out/scratch/shell-menu-5/batch.mjs functional perf gate`
  (a scratch script, git-ignored: each step is one `npx playwright test ...` line, printed).
- THE LAB'S RECORDED CALIBRATION must be a result capability-settings' store takes
  (`tests/unit/fakes/recordedCalibration.test.ts`): when that store asks more of a result, the lab's start fails
  and with it EVERY menu test (run 12). Run the unit suites before a browser run.
- Unit: `npx vitest run tests/unit/shell tests/unit/fakes src/input` (202 pass at 8a4df6ac);
  `tools/dev/boundaries.test.ts` and `tests/unit/fakes/deprecated.test.ts` pass on today's tree.
  `SITE_MAPS_RECORD=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/shell/siteMaps.test.ts`
  traces data/defs/visuals/menu/siteMaps.json again from the baked tiles (7 s).
- Lab: `/labs/shell/?governor=off&queue=free|busy|full&live=0&rules=default|staging|local&ack=<s>&refuse=1&link=<state>&admission=queued&scale=<x>&reduced=1&identity=new&padhour=<h>&holdboot=1&planet=1`,
  and since round 4 `&tune=<name>:<value>,...` (the camera's exposure and night framing: `Tuning` in
  labs/shell/main.ts; also `__shell.tune({...})`), `&graphics=fresh|display|browser`, `&calibration=scripted`.
  The lobby's stores TICK by default (`&live=0` freezes them). Without `&scale` / `&reduced` the menu's stored
  size and motion stand (they are kept in `localStorage['fsp.menu.v1']`).
- Round 4's specs: `settings.spec.ts` (3 tests), `explore.spec.ts` (skipped unless `EXPLORE=1`: rows of
  exposures and framings to choose from by looking), five tests appended to `flows.spec.ts` (findings 13, 17, 18,
  the briefing of a pad without a model), the gallery with Settings' pages and the wall map. `heroSettled` and
  `shot` now wait for the camera AND for the exposure (`hero().arriving`).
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
| 13 | A failed callsign check retried for ever | FIXED | one check per name (`identity.ts` `live`); browser (runs 10, 11): flows "finding 13" (the fixture's `failNextCheck` and `checks`: one check, none in three seconds of ticks, a changed name is checked anew) |
| 14 | The leave line contradicts itself | FIXED | unit; browser: menu.spec reads "goes back to the hangar", no "kept for", "stands on the pad" |
| 15 | The free area is not free | FIXED | browser: menu.spec - the top and the base of the stack inside the free area and more than 55 % of the frame's height apart; pad names inside the free area |
| 16 | Launches per hour not shown | FIXED | unit; browser: the rules screen's "launches an hour from"; the pad screen's head line ("6 pads take a heavy craft · 144 launches an hour") |
| 17 | The lab hides flow gaps | PARTLY; round 4's part in the browser (runs 10, 11: flows "finding 17") | the transit goes to the request's site and pad (asserted); a resume is refused with its reason; `flightEnded` has a hook. Round 4: the lab has the real `createInputSystem` (the context intent switches it, its `flightMenu` action opens the menu, its capture is the menu's fullscreen control), the shell sets the side states `calibrate` (its own run), `reconnecting` and `queued` (from the link store); flows "finding 17". NEEDS THE APP: `watchPad` and `trackShip` (no spectate rig, no map here), `blocked` (the gate's), a craft on any pad but the first, a ship to resume |
| 18 | No IME guard | FIXED | `isComposing` / keyCode 229; browser (runs 10, 11): flows "finding 18" |
| 19 | Title keys | FIXED | browser: Escape, Backspace, Tab, F2, Shift do not begin |
| 20-25 | mouse back once, hover guard, Tab order, ids never in a selector, long and bidi names, one number rule | FIXED in code; 21 in the browser | flows "finding 21" (a new screen under a resting pointer does not take the focus); `byFocusId`, `playerText` (bdi, clipped), `withUnit`, `ordinal(n, number)`; no hostile-name test yet |
| 26, 27 | controls reference reachable and in words; the transit names the request's pad | FIXED | browser: menu.spec (Settings > Controls, "Previous tab") |
| 28-30 | in-flight cost, small-window keys, takeover wording | FIXED in code | a closed menu still has `hidden: true, scrim: 0` asserted |
| 31 | Settings not stored; Enter only cycles | FIXED | `prefs.ts` (per browser profile, field by field, every access in try/catch: unit "what the menu remembers between visits"); left / right change a value, Enter steps up and starts over; browser (run 11): settings.spec "remember is restored". Run 10 found the stored tab NOT restored: of three ways off the title one applied it, and drawing Play first stored Play (`begin()` in shell.ts takes both steps before the hub is drawn) |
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

Round 4 (b79d60a9, 8a4df6ac):

```ts
// src/camera/menuRigs.ts
MENU_EXPOSURE = { earthEv: 5, siteNightEv: 0, padNightEv: 8.5, stagesNightBiasEv: -2.5, rateEvPerS: 2.5, transitRateEvPerS: 6, nightBelowDeg: -6, dayFollowEv: 3 }
menuExposureHint(hero: { subject, exploded }, night, meteredEv, x = MENU_EXPOSURE, arriving = false): ExposureAsk | null
transitExposure(plan: { startEv, padEv, startAltitude }, altitude, night, meteredEv, x?): ExposureAsk     // down to the hold
belowHoldExposure(meteredEv, night, x?): number                                                        // below it
TransitSample -= exposureHint
// src/shell
ShellDeps += projectGeo?(siteId, latDeg, lonDeg): { x, y } | null;  += storage?: Pick<Storage, 'getItem' | 'setItem'> | null
ShellDeps.settings: SettingsHost = { graphics: GraphicsHost | null }      // the old model() / graphicsRows() / change() / runCalibration are gone
GraphicsHost: view(), preview(change), presets, apply(change): Promise<void>, reset(), adapter, origin(), stale(), overrides(),
              calibration: { shots, seconds | null, run: ((onProgress) => Promise<{ outcome, preset, notes }>) | null, unavailable }
GraphicsChange = { preset } | { settingId, level } | { pixelCap };  GraphicsView = bench's GraphicsModel, structurally
IdentityHost += recover?(code): Promise<{ ok: true; callsign } | { ok: false; reason }>
ShellIntent += { kind: 'motion'; reduced: boolean }                       // at the start and at every change: stop the camera's drift
Shell.hooks() += settings: 'list' | 'graphics' | 'display' | 'callsign' | null
Shell.calibrate(): boolean          // (app-integration-1, builder 3, on the lead's word of 2026-12-03) THE HOST'S ENTRY TO THE CALIBRATION: the same `runCalibration` as Settings' "Run it" (one plate, one result card); false and nothing done when a run is in flight, the page has no run, or the shell is anywhere but the hub with no overlay, card or lock (machine.ts `canCalibrateNow(state, { running, runnable, card })`; tests/unit/shell/calibrateEntry.test.ts)
                                    // CALLED BY src/app/game.ts at the first Play (the title's key has opened the hub, the record says the first run is due, the shots' data is resident); what the plate shows and the machine's states are unchanged
readPrefs / writePrefs / MENU_PREFS_KEY ('fsp.menu.v1'), siteMapOf / mapPath / mapWeight / miniMap / SITE_MAPS_SECTION, SETTINGS_SECTIONS
// src/core/fakes
createIdentityFixture: += accounts, recover(code), checks, failNextCheck(message);  recordedCalibration.ts: RECORDED_CALIBRATION, RECORDED_CALIBRATION_WALL_MS
```

For the app (app-integration), round 4 adds: give the camera `menuExposureHint` for the hero of the 'frame'
intent (night = the sun under `MENU_EXPOSURE.nightBelowDeg` at the hero's site; `arriving` = during the glide to
a hero and until the exposure is within 0.15 EV of what the screen wants, as labs/shell/main.ts does) and
`transitExposure` / `belowHoldExposure` along the dive; hold a night pad from 340 m out and 135 m up
(`NIGHT_HOLD_*` of the lab) and frame a site so its pads span a fifth of the free area; build
`ShellDeps.projectGeo`; build `SettingsHost.graphics` over `startGraphics` / `storeManual` / `Renderer.setQuality`
as labs/shell/settingsHost.ts does (with the app's own record and its real `CalibrationHost` as `calibration.run`);
honour the 'motion' intent. The hint ends with the menu: with no menu open the camera asks for nothing.

For the app (app-integration), from the third round: build `ShellDeps.project` from the view's projection; frame each `HeroSubject`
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
| 8 | a2252f31 | round 4: `explore.spec.ts` only (EXPLORE=1), 44 pictures | both tests ran to their end and saved every picture; both are red on shell-menu-5's warning alone (`shadow.spot0` / `spot1` "index count of 0"). Read from it: the meter's EV at the menu orbit 0.65, at the night site and the far night pad -6 (its floor), at the close night pad 11.4; the dive by day STILL white at u 0.4 when it only follows the meter (it reads the night side first) |
| 9 | b79d60a9, then 8a4df6ac | round 4: the new specs as a smoke run | NEVER STARTED: queued twice behind other agents' GPU runs, cancelled. out/shell-menu/run-9.log holds only the gate's waiting lines |
| 10 | 90b40143 | ROUND 5, the first browser pass of round 4: its new specs and the gallery at 1920x1080 by day and by night (waited 29 min for the slot, ran 8.9 min) | 8 of 10. Green at the first try: the five new flows tests (13, 17, 18, the briefing of a pad without a model), the "orbit between" row, BOTH galleries (the wall map, the night hold, Settings' pages, the transit's exposure: nothing clipped, no text under the floors, the plate 9.9 to 11.1 of 255) and the stale-calibration test. Red: the settings spec asked for a date that starts with a digit ("Dec 1, 2026"); the stored hub tab was not restored (finding 31). NO spot-shadow warning (core 5cee44cd) |
| 11 | 9fdea887 | EVERY functional menu spec, 47 tests, 38.9 min | 42 passed, 4 failed, 1 skipped (the card render). Flows 17 of 17, menu 4 of 4, the gallery 10 of 10 (five sizes, day and night, with the new map and Play assertions), mouse, practice 2, retarget, cold start, the night legibility and hand-over (11.54 EV against 11.52 settled), the shipped dive, displays 3 of 4. Red, each mended at its cause in e52bba24: day contrast (the stepper's arrow at a value's end, 2.74:1: no longer drawn); state contrast (at 1280x720 a banner and the chip reached onto a pad's name on the site view, 1.35:1: the side column takes its band off a site's free area); settings "Restarting the view" (read after the restart was over); displays "removed" (the test's own walk). Contrast otherwise: day worst 6.97:1 over 19 screens, night worst 4.72:1 (a crossing's name of the wall map) |

| 12 | 3063051b | One hold of the slot (waited 91 min for it behind three other batches): every functional spec, the perf project, THE REFERENCE-IMAGE GATE | THE GATE IS GREEN: all 33 checkpoints compare clean in 17.8 min, 0 pixels on every exact one. Two first loads were another state and their reference on the second load (`ocean-climb-2m` 63,210 pixels by up to 8 levels; `sweep-app-pad` 264 pixels by up to 6): the far-sea kind of request lead-9, for the lead. THE MENU PART IS VOID: all 47 functional tests and the perf test failed at the lab's start. Cause, outside this package and mended inside it: the page server froze capability-settings' review-2 work as saved (committed three minutes later as 23085bdf), in which a measured calibration result must state the canvas it was solved for; the lab's recorded calibration did not, the store refused it, and the lab reports that as a page error. The recording states it now (8afed5e2) and a unit test holds it to the store |
| 13 | 8afed5e2 (the tree at d620f1fc: the core's final rule for shadowed spots, 3b6a3076, and the meter's incident-light bound as the default) | One hold (waited 48 min): EVERY functional menu spec, then the perf project | ALL GREEN. Functional 47 of 47 in 39.7 min (1 skipped: the card render): displays 4 of 4, the shipped dive and the Hangar's twelve bearings, flows 17 of 17, the gallery 10 of 10 (five sizes, day and night), legibility 3 of 3, menu 4 of 4, mouse, practice 2, retarget, cold start, settings 3 of 3. No spot-shadow warning. Perf 1 of 1 |

| 14 | f93131e2 | ROUND 6: `explore.spec.ts` "the hub's Earth" only (the rows the orbit was chosen from: exposure, how far into the day, altitude, the limb's and the dawn line's place, behind a reading panel, another hour), 1920x1080, 3.3 min | Every row of the first page saved and LOOKED AT (`explore-earth-*`); the test itself red on its own walk (the second page opened on the tab the first was left on). Chosen from it: 6 deg into the day, EV 14 |
| 15 | 653319a3 (the tree at a3f2c8a; served with two uncommitted files of src/universe, which the lab does not load) | Waited 36 min for the slot. The changed specs: displays 4, flows 23 (six new: review 2), the gallery 10 (five sizes, day and night), legibility 3, menu 4, settings 3; 44.5 min | 45 of 46. EVERY new and changed test green at its first run but one: flows "N2: a seat that lands under a resume's flight" FOUND A FAULT (a request that still waits under a resume's flight turned that flight round when its place moved: the camera rose back and the shell stayed in transit; mended in b6f33c35: only the flight to a request's own pad takes its place, its seat or its refusal). The plate 9.9 to 10.7 of 255 on every screen of every size OVER THE LIT PLANET; contrast day worst 6.97:1 (the title 9.08:1), states 6.86:1, night 6.78:1; the night hand-over 11.55 EV against 11.51 settled |

| 16 | b6f33c35 | Waited 58 min (behind `ocean-batch1`, 47 min, then `lead-budget-compare`): the N2 test again, the hostile-name tests, the card record, the dive as shipped | VOID in one minute: every test failed at the lab's start. Cause, outside this package: the page server froze the ocean package's shader in the middle of an edit (`let patch = ...` in src/render/ocean/shaders/waterBrdf.ts: `patch` is a reserved word of WGSL), gone from its tree three minutes later. Since then the batch script begins with a PROBE (a short test that opens the lab whole, tried again a few times) before the long steps are spent |
| 17 | b6f33c35, then 32c5bd67 for the last steps | Waited 5 min: the same batch | The N2 test GREEN (and "blocker 3 ... chip" again); the card record green (Resume: the craft in a low orbit over the lit planet: LOOKED AT, the craft off-centre, mended); the dive AS SHIPPED and the Hangar's twelve night bearings green: LOOKED AT (`explore-shipped-dive-day-*`: no dark frame at all by day, the lit globe with the sun's glint, the limb, the island, the pad; `-night-*`: the dawn side and the terminator's cloud in orange light, ONE dark frame of ten, the wall map at a 20 km scale, THE FINE COAST at 5 km with the pad's marker, the floodlit pad growing). `hostile.spec.ts` RED at its first run on a real fault: the bottom bar stated a lobby's name outside an isolated run (mended in b0717aa5; the spec now walks every screen before it asserts) |

| 18 | b0717aa5 (the pages: the snapshot of the latest commit, 8974501b for the functional and perf steps, 7e848011 for the gate: since the lead's 67552968 a run serves THE COMMIT, never the working tree) | Waited 74 min (behind `ocean-batch2a`, 63 min, and `ss-ref-images`). One hold: the probe, EVERY functional menu spec (59.3 min), the perf project, the reference-image gate | FUNCTIONAL 53 of 56 (1 skipped: the card render): displays 4, cold start, the dive and the Hangar as shipped, flows 22 of 23, the gallery 10 of 10, legibility 3 (nothing below 4.5:1; worst 6.78:1), menu 4, mouse, practice 2, retarget, settings 3 (the rotated recovery code, the reset that asks, the date). RED: flows "N10" on the test's own expectation (the behaviour was as asked: the one F in view was the banner's own button; mended, run 19) and `hostile.spec.ts` twice on REAL faults (the ship's name under Resume and the link's reason in a banner outside an isolated run; a reason with no break in it left the banner; mended in 0fd03c3b, run 19). PERF RED: menu DOM 0.097 ms a frame on Play and 0.162 on the pad screen (line 0.5), text 9.7 Hz; THE DIVE 594 frames, p50 16.66, p99 18.34 ms, and ONE FRAME OF 580 ms (run 13: worst 21.5): see run 19. THE GATE on 7e848011: see below. The card record of this run's first step wrote Launch, Practice and Resume; its later steps served the commit's OLD card files (the lead's notice): the pictures were committed after it (0fd03c3b) and are looked at in use in run 19 |

| 19 | 842701f4 (the pages: the snapshot of 1448f83b) | Waited 232 min in all (behind this package's run 18 until 20:20, then `harness-proof` 19 min and `ocean-batch3` 119 min). The hostile-name tests, the gallery at 1920x1080, N10's test, the perf project twice | `hostile.spec.ts` 2 of 2 GREEN (both strings through every screen: nothing made of them but text, every one isolated, none outside its box); the gallery 2 of 2 with the committed card pictures LOOKED AT in use (Resume: the craft over the planet; the site cards' line on one line: "02:14 local · sun −55°"; "TWR at the pad" on one line; "To the briefing"); N10 GREEN. PERF RED TWICE, and now it says where: THE LONG FRAME IS FRAME 0 OF THE DIVE (625 ms and 612 ms of 593 and 594 frames; p50 16.66, p99 19.4 and 18.5; every other frame under 33 ms; menu DOM 0.101 / 0.112 ms a frame on Play, 0.125 on the pad screen). Cause, as read: the menu eye looks along the dawn line and the path toward the pad, a quarter of the globe aside; cut to the path's direction, the first frame shows what nothing had loaded. Mended in 32304882 (the view turns onto the path over 1.6 s: `transitTurnIn`): run 20 |

| 20 | 32304882 | Queued at 22:50 UTC behind the session-switch batch: the probe, the perf project, the dive as shipped | NEVER STARTED: the machine bugchecked (16:47 local, another agent's batch on the GPU) while it waited 115 min in the queue. Nothing of this package was unsaved. THE TURN-IN OF THE DIVE (32304882) IS THEREFORE UNIT-TESTED ONLY until run 21 |

| 21 | 0ac968fa (the pages: the snapshots of b3054092, 17a616c8 and, for the gate, 74dd85f3), after the machine's restart, in the lead's GPU order (the records agent, the ocean, the session switch, then this), 21 min | The probe, the perf project, the dive as shipped, the gallery at 1920x1080, THE REFERENCE-IMAGE GATE | THE GATE IS GREEN WHOLE: 33 of 33 checkpoints the same in 13.9 min on 74dd85f3, after the lead's re-record of the sea views (26 of 33, STATUS): 29 exact at 0 pixels, `lunar-touchdown`, `sweep-map-translunar`, `sweep-lunar-orbit` and `sweep-app-pad` within their tolerances. The gallery 2 of 2 on the ocean's new sea, the plate 9.9 to 10.7, the hub's Earth LOOKED AT again on it (title by day and by night, Play, the transit: the planet holds, a deeper sea with its glint; the concentric lines of the sea from 20 km are gone). The dive as shipped green and looked at WITH THE TURN-IN (the view banks round onto the path; no cut). PERF STILL RED, and it says what the frame is: with the turn-in the one long frame MOVED from frame 0 to frame 59 (462 ms; 591 frames, p50 16.66, p99 19.2), a second into the dive, where the turning view first reaches the part of the globe toward the pad: a first-time load of the SCENE, not a cost of the menu (menu DOM 0.102 / 0.167 ms a frame). Next: the lab's opening move (74dd85f3: the boot's last step looks along the home pad's bearing first, so that load is taken before the title offers a key): run 22 |

| 22 | 196e9738 (the pages: the snapshot of the latest commit at each step), 12 min | The probe, the perf project TWICE, a smoke of the flow (cold start, menu 4, mouse, practice 2) on the lab's opening move | ALL GREEN. PERF GREEN TWICE: THE DIVE 597 frames, p50 16.66, p99 19.99, WORST 25.5 ms, and 599 frames, p99 18.64, WORST 25.7 ms: NO FRAME AT OR ABOVE 33 (the first-time load is taken in the boot's last step). Menu DOM a frame, visible minus hidden, under the CPU load of other agents' runs: Play 0.230 and 0.066 ms, the pad screen -0.044 and 0.427 ms (line 0.5; runs 18 to 21: 0.097 to 0.112 and 0.125 to 0.167); text 9.2 to 9.7 Hz. The smoke 8 of 8 |

| 23 | 7de52863 (the pages: the snapshot of 3320392c, which holds this package's last code, 74dd85f3), 26.6 min | The probe; flows, legibility, the hostile-name walk and displays ON THE FINAL CODE (the turn-in, the opening move) | ALL GREEN, 32 of 32: flows 23 of 23 (every test of review 2: N1 twice, N2 twice, N3, N4 and N11, N5, N10), legibility 3 of 3 (nothing below 4.5:1: day worst 6.97:1, states 6.86:1, night 6.65:1; the camera on its path in every frame of the dive with the turn-in; the night hand-over 11.55 EV against 11.50 settled), hostile 2 of 2, displays 4 of 4 |

WHAT RAN ON WHAT, at the round's end. On the FINAL code (74dd85f3): flows 23 of 23, legibility 3, hostile 2,
displays 4 (run 23); perf twice, cold start, menu 4, mouse, practice 2, retarget (run 22 and the probes); the
dive and the Hangar as shipped, the gallery at 1920x1080 by day and by night, the reference-image gate 33 of
33 (run 21, the gate on 74dd85f3 itself). On b0717aa5 and not after it (run 18's whole pass; the code that
changed since is the isolation of three strings, the dive's turn-in and the lab's opening move): the gallery
at the other four sizes and settings 3 of 3. Every menu spec has therefore been green in round 6 on the final
code or on the code one step before it; none is red.

THE REFERENCE-IMAGE GATE, FIRST RUN (run 18, on commit 7e848011, 46 min; SUPERSEDED by run 21's green whole gate): EVERY VIEW WITHOUT DAYLIT SEA IS
CLEAN, 13 checkpoints: at 0 pixels `ascent-cloud-deck`, `leo-night`, `leo-nadir-night`, `translunar-moon`,
`lunar-terminator-20000km`, `lunar-orbit-low-sun`, `lunar-surface-cockpit`, `sweep-map-translunar`,
`sweep-cockpit-leo`, `sweep-rails-warp` and `sweep-app-cockpit` (the app in flight with no menu open), and
within their own tolerances `lunar-touchdown` and `sweep-lunar-orbit`. The 19 that differ are the views with
the daylit sea (`pad-noon`, `pad-sunset`, `ascent-10km`, `ascent-40km`, `leo-day`, `leo-terminator`,
`leo-nadir-day`, `translunar-earth`, `lunar-terminator-5000km`, `reentry-peak-heating`, `parachute-descent`,
`splashdown`, the four `ocean-climb-*`, `sweep-hud-leo`, `sweep-separation-debris`, `sweep-app-pad`): STALE BY
THE OCEAN'S VISUAL ROUND (its commits b2f5f4e9 and 8e35feaf; the lead's notice of 2026-12-02 and
docs/STATUS.md), not by the menu, which no checkpoint's page loads. Not repeated for the sea views. WHEN THE
OCEAN'S ROUND LANDS the sea behind the day screens (the title's planet, Play, the dive, the Launch card's
picture) will look a little different: the plate's constancy test is the guard, and the hub's Earth should be
looked at again then.

MEASURED IN ROUND 5 (run 13): menu DOM 0.066 ms a frame on Play and 0.110 ms on the pad screen under ticking
stores (line 0.5; text 9.5 Hz); THE WHOLE DIVE from the menu orbit: 515 frames, p50 16.66 ms, p99 17.92, worst
21.48, NONE at or above 33 (with its dark stretch at three times the pace); contrast with no text exempt: day 19
screens and 871 texts, worst 6.97:1; states 17 screens and 653 texts, worst 6.91:1; night 4 screens and 170
texts, worst 6.84:1; the night hand-over 11.55 EV against 11.49 settled (0.06 EV); the plate 9.9 to 11.1 of 255
on every screen of every size. The reference-image gate: run 12, 33 of 33.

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

## 6. Screens after round 6: what was LOOKED AT (run 15's set, the lit planet), and where each stands

Pictures: out/screens/shell-menu, `<screen>-<width>x<height>-<day|night>.png` of run 15 (every screen at the five
sizes by day and by night is in the folder; a later run rewrites the same names). Looked at on contact sheets
of three or four at 960 px a picture (composition, colour, collisions; not small type), and 1:1 where said:
1280x720 day (title, Play, My Ships, Settings, the pad screen, the briefing, the transit, the ready card);
1280x720 night (Play, the Hangar); 1920x1080 night (title, the Hangar, the pad screen, the briefing, Universe,
Credits, the transit, Settings > Graphics); 2560x1440 night (title, Play, the stages apart) and day (the pad
screen); 3440x1440 day (title, Play, the pad screen) and night (Universe, the Hangar); 3840x2160 day (title,
Credits) and night (My Ships, the Hangar); 1:1: `explore-earth-title-ev13.5`, `explore-earth-play-day9`,
`ready-chip-universe-1280`. NOT looked at this round: the flight and flight-menu pictures (unchanged), the
state pictures of the flows other than the ready chip.

| Screen | What is seen now | Against review 2's row |
|---|---|---|
| Title | THE LIT PLANET: the globe fills the lower three fifths, the dawn line at the left with the low sun on the cloud tops beside it, the blue limb, black space above for the wordmark and the presence; on 3440 a sun glint on the sea at the right. The foot is a plate (the menu's bottom bar). By "night" (12 h on) the same picture over another part of the globe | was 6: "95 % of the frame is black" |
| Play, My Ships, Settings (list, Display, Callsign) | The planet in the free area with the limb at two fifths of its height and the dawn line at its left edge; composed at all five sizes. My Ships has no dead "Show on the map"; Settings says sound in a player's words | was 6.5 / 7 / 6: "the arc on black" |
| Universe, Credits, Controls | The reading panel, with the planet lower behind and beside it (on 3440 the free area to the right of the panel is the planet) | was 7: "a reading screen over black" |
| Hangar, Choose a craft, the stages apart, Settings > Graphics BY NIGHT | THE TURNTABLE STANDS STILL: the lamps are small points on the tower and the stack reads floodlit, at 1280, 1920, 2560, 3440 and 3840 wide. NO flat disc in any picture of the set | was 6: "about six discs at 1920, about ten at 2560 and 3440" |
| the same by day | unchanged (the best screen); "TWR at the pad 1.30", "TWR 1.39 in vacuum" in the strip, the ladder's label says landings are not rated. At 1280x720 the strip's second line wraps | was 8 |
| Choose a pad, by day | The island reads as a place WITHOUT its labels: its coast as a thin line on the live globe, through the cloud. The site cards are the sites' maps (sea blue by day, black by night) with the pads marked and "12:01 local · sun 65°"; the amber primary "To the briefing" | was 5.5: "a dark shape half under blobby cloud" |
| Choose a pad, by night | unchanged: the wall map | was 7.5 |
| Transit, by night | Nine of the ten frames as shipped (run 17): it leaves over the lit dawn side and crosses the terminator's cloud in orange light (the best two frames of the night set), ONE dark frame, then the wall map at 20 km, and from close the coast is A COAST: the fine contour near the pads at the 5 km scale (also `transit-1920x1080-night`), not eight straight segments; the floodlit pad grows under its marker. In the last frame the lamps bloom into discs (the camera moves: shell-menu-9, the render core's) | was 5.5: "four tenths of the path are pure black, then ... a debug line" |
| Transit, by day | NO dark frame: nine of the ten frames as shipped looked at on a sheet (run 17): the lit globe with the sun's glint, the limb with the globe under it, the island through cloud, the coast, the pad, the stack | was 7: "the first second is black" |
| The ready pad | the card ("Not yet" with Esc; "Give up the pad" without a key), and the chip "Your pad is ready · Held for about 90 s more" with Go to the pad in focus (`ready-chip-universe-1280`) | was: "nothing shows a pad that is READY once its card is gone" |
| Briefing, flight, flight menu, identity, cards, states | unchanged by design; the warning colour is the yellow-green with its triangle | - |

THE ROWS BELOW ARE ROUND 5'S (the screens before the lit planet; kept for what they say about the scene).

Pictures: out/screens/shell-menu, the gallery as `<screen>-<width>x<height>-<day|night>.png` (runs 10 to 12; a later
run rewrites the same names). "1:1" = the picture opened by itself; "sheet" = on a contact sheet of four to ten
(composition, colour and collisions, not small type). The sizes are 1280x720, 1920x1080, 2560x1440, 3440x1440 and
3840x2160. "At the bar" = it would not embarrass beside a shipped AAA game's menu at the same resolution.

| Screen | Looked at | What is seen | At the bar? | What holds it down, and whose it is |
|---|---|---|---|---|
| Title | `explore-title-ev3.5` / `5` / `6.5` / `8` (the limb cropped 1:1 at 1080p); `title` 1920x1080-day and 2560x1440-night, 3440x1440-day (sheets) | Composed at every size: wordmark left, presence right, the call to action centred under the arc, ticker and UT at the foot. THE LIMB HAS COLOUR UNDER LOOK 3: at the shipped EV 6.5 a bright core at the sunrise point, blue above it and an orange line under it along the rest of the arc (at EV 5 it was a flat pale band for most of its length, at 8 the core is gone) | YES | The night side under the orbit is plain black at every exposure of the row: no town lights, no airglow, no stars (the scene's, not the menu's). Craft ticks on the title are not built |
| Cold start | `coldstart-loading-1280` (sheet) | Wordmark, one line and one bar, presence and the ticker, on black | yes, for what it is | - |
| Play | `explore-play-ev6.5` 1:1; `hub-play` 1280x720-day, 3440x1440-day, 2560x1440-night (sheets) | A game's front end: one lead card with a render, two small ones, the universe row, the arc in the free area. At 1280x720 the two small cards carry no picture and the universe row is IN VIEW (it was under the fold) | YES, every size | - |
| Hangar / Choose a craft | `hub-hangar` 1920x1080-day and -night, 3440x1440-day, 1280x720-night; `deploy-vehicle-with-chip` 1920x1080-day and -night (sheets) | The whole stack in the free area with the stage strip under it; on 3440 between the lightning towers; the chip covers nothing of the stack | YES by day; by night NOT QUITE | By night four to six large white bloom discs stand ON the stack, at every size, in runs 10, 11 and 13. They are there ONLY WHILE THE CAMERA MOVES: the same view standing still (`explore-hangar-night-turn0` to `turn11`, twelve bearings, run 13, same exposure 11.2 to 11.4) has small lamp points and reads well. The turntable drifts by design: request shell-menu-9 to the render core; nothing was changed in the menu to hide it |
| Stages apart | `hub-hangar-stages` 1920x1080-day and -night, 2560x1440-night (sheets) | By day good. By night (2.5 EV under the meter) every piece is lit and reads; the capsule end is dim | day YES; night adequate | The floodlights stand on the tower: what is lifted above them gets less light; and the same discs as the Hangar's (shell-menu-9) |
| Choose a pad, by day | `deploy-pad` 1920x1080-day, 1280x720-day, 3440x1440-day (sheets) | The site from higher: the island's end under broken cloud, the pads named, the site cards (a render by day, the map by night) | adequate | From this height the land is low in contrast against the sea and half under cloud: it reads as a place only with the markers (the live globe's look; a lower sun or less cloud would carry it) |
| Choose a pad, by night | `deploy-pad-1920x1080-night` 1:1 (runs 10 and 11); 1280x720, 2560x1440, 3840x2160 (sheets) | THE WALL MAP READS AS A MISSION-CONTROL MAP: the island's coast as a thin line, the live globe's town lights inside it, the graticule in hairlines with its crossings named, a 50 km scale, the pads as diamonds with their names, nothing colliding (run 11 showed a name on the coast's line and one cut by the frame's edge; in run 13's picture, looked at 1:1 on the core's final tree, each name cuts the line behind it and is whole) | YES | - |
| Briefing / launch queue, by day | `deploy-briefing` and `launch-queue` 1920x1080-day, 3440x1440-day (sheets); `launch-queue-reason-1280` (sheet) | A good establishing shot at every size; the queue card reads as a headline, with its reason under the estimate | YES | - |
| Briefing / launch queue, by night | `deploy-briefing` and `launch-queue` 1920x1080-night, 1280x720-night, 2560x1440-night, 3840x2160-night (sheets) | The floodlit apron and stack as a lit stage, whole, in the middle of the free area | YES | Nothing but the stage is in the frame (no horizon, no sky glow at EV 8.5): the scene's |
| Transit, by day | `transit-1920x1080-day` 1:1; `explore-shipped-dive-day-u0.05` to `u0.95` (ten frames, sheet, runs 11 and 12) | NO WHITE FRAME at any size. The dive: the limb leaves the frame, a dark stretch over the night side, then the sunlit Earth rises (the best frame of the set), the coast, the pad, the stack. Run 11: the dark stretch was three frames of ten of the path; it is flown at three times the pace since, about a second (run 13: the same ten frames, the island clearer under the new meter rule; 515 frames in all, worst 21.5 ms) | YES | From about 20 km the sea shows curved dark and light lines (the ocean's far field; not the menu's). The first second is a dark frame: the menu orbit stands over the night side |
| Transit, by night | `transit-1920x1080-night`, `transit-2560x1440-night`; `explore-shipped-dive-night-u0.05` to `u0.95` (ten frames, sheet, runs 11 and 12) | Run 11: four black frames of ten, then the wall map with the pad's marker and the scale, then the floodlit pad growing into the hero; the map's lines came BACK over the lit pad in the last three frames. RUN 13 (ten frames, sheet): four dark frames of the path flown in about a second, then the map with the pad's marker and a 5 km scale, the map fading (0.76 at a 1 km scale, gone from there) as the floodlit pad grows into the hero; no line over the lit pad | yes, from the map on | The first stretch crosses a globe with nothing lit on it: it can only be made short (it is: a second) |
| Flight hand-over, flight menu | `flight-1920x1080-day`, `flight-1280x720-night`, `flight-menu-1280x720-night`, `flight-menu-1920x1080-night` (sheets) | The craft whole, lit, by day and by night; the menu calm | YES | - |
| Cards | `modal-pad-ready` 1920x1080-day and -night; `modal-abandon-1280` (sheets) | One primary action, a plain dark shade over the sharp scene | YES | - |
| Identity | `identity-callsign-1280`, `identity-recovery-1280` (sheet) | One field, the verdict, one primary action; the code in a mono face | YES | - |
| My Ships | `hub-ships` 1920x1080-day, 1280x720-day, 3440x1440-day, 3840x2160-night; `hub-ships-online-1280`, `hub-ships-dated-1280` (sheets) | Rows with how each ship is kept as the right-hand value, the detail, what was removed while away, Resume. At 1280x720 the removed list starts under the fold behind the "More" cue; the head of the screen says how many were removed | YES | - |
| Universe | `hub-universe` 1920x1080-day, 1280x720-day, 3440x1440-day (sheets) | Four read-outs, the topics, a reading panel | yes, for a reading screen | - |
| Settings, the list | `hub-settings-1920x1080-day` (sheet) | Four rows with what is in force, one line about sound, over the arc | adequate | Sparse: four rows in the upper left of a dark frame; it is a list, and it looks like one |
| Settings > Graphics | `hub-settings-graphics-row-1920x1080-day` 1:1; 1280x720-day, 3440x1440-day, 3840x2160-night, `hub-settings-graphics-1920x1080-night` (sheets) | The profile as a headline ("Chosen for this machine / ULTRA / the adapter, the date"), a row per setting with its cost and how it applies, the craft on its pad as the live preview, the strip with the estimate's bar and every level of the row in focus with its time. Reads as a game's graphics screen, not as a form | YES by day; by night as the Hangar | The calibration cannot be flown on this page (the app's `CalibrationHost`: app-integration-1); the lab does not fit the recorded calibration to its canvas (`fitToCanvas`: the app's start); by night the preview carries the Hangar's discs (shell-menu-9) |
| Settings > Display, Callsign | `hub-settings-display` and `hub-settings-callsign` 1920x1080-day (sheet) | Four value rows; a read-out, two paragraphs and two buttons | yes, plain | - |
| Credits, Controls | `hub-credits` 1920x1080-day, 1280x720-day; `hub-controls-1280` (sheets) | Grouped, readable; one key column | yes | - |

## 6a. The same table as round 4 left it (SUPERSEDED: its pictures are of runs 4 to 8, before look 3)

THE PICTURES IN out/screens/shell-menu ARE STILL THE THIRD BUILDER'S (runs 4 to 7; the galleries are run 5's)
plus run 8's `explore-*` rows. Every one of them was looked at in round 4: "1:1" = opened by itself, "sheet" =
on a contact sheet (composition only). NO PICTURE EXISTS YET OF ANY SCREEN AS ROUND 4 LEFT IT: the last column
says what the code now does and has not been seen doing. "At the bar" is judged on what was seen.

| Screen | Looked at (round 4) | What was seen | At the bar, as seen? | Changed in round 4, UNSEEN |
|---|---|---|---|---|
| Title | title 1280x720-day, 1920x1080-day, 3440x1440-day, 1920x1080-night 1:1; the other six on a sheet; explore-title-meter / ev9 / 10.5 / 12 / 13.5 | Composed at every size (wordmark left, presence right, the call to action under the limb, ticker and UT at the foot); on 3440 the eye goes to the limb's bright middle, then down to the call to action. The limb is a flat white band at the meter's EV 0.65; at EV 9 a thin crisp line with its orange and blue and a black globe | close: the band is the fault | the menu orbit asks for EV 5 (between the two rows that were seen; `explore.spec.ts` "orbit between" saves 2 / 3.5 / 5 / 6.5 / 8 to choose from) |
| Cold start | coldstart-loading-1280 (sheet) | wordmark, one line and one bar, on black | yes for what it is | - |
| Play | hub-play 1280x720-day, 1920x1080-night, 3440x1440-day 1:1; seven on a sheet; offline-banner-1280 1:1 | reads as a game's front end: one hero card with a render, two small ones, the universe row. At 720 the universe row is under the fold behind a "More" cue. The limb behind it is the blown band; the Resume card's picture is a small limb | yes at 1080 and up; 720: the row under the fold | the exposure (as the title) |
| Hangar / Choose a craft | hub-hangar 1280x720-day, 1920x1080-night, 3440x1440-day 1:1 and seven on a sheet; deploy-vehicle-with-chip 1280x720-day 1:1 and seven on a sheet; turntable pictures (sheet) | the best screen: the whole stack in the free area by day and floodlit by night, the stage strip under it; on 3440 the stack stands in the middle of the free area between the lightning towers. The request chip covers nothing of the stack but broke "Launch Complex / 1" | yes, day and night | the chip's names do not break |
| Stages apart | hub-hangar-stages 1920x1080-night, 3440x1440-day 1:1; eight on a sheet; explore-stages-night-bias 0 / -1.5 / -3 / -4.5 | by day good; by night the lifted stages are in the dark (the floodlights stand on the tower): two lit cylinders in a black frame | day yes, night no | by night 2.5 EV under the meter (the row at -3 shows the upper stages and the capsule) |
| Choose a pad | deploy-pad 1280x720-day, 1920x1080-night, 3440x1440-day 1:1; seven on a sheet; request-chip-pad, spawn-refused 1:1; explore-site-* (11) | by day a live overhead view with the pads named, but only the island's tip and blocky cloud texels; by night a black globe with two smeared town lights and a black site card. At EV 8, 5, 2, -1, -4 and at the meter's -6 the land does NOT appear: no exposure carries this screen at night. From higher (explore-site-day-span0.25 / 0.15) the island reads as a place | day: adequate; night: NO | the site from higher (pads span a fifth of the free area); by night EV 0 and THE DRAWN WALL MAP (section 8); the night site card is the map; the refusal no longer shifts the rail |
| Briefing / launch queue | deploy-briefing 1280x720-day, 1920x1080-night, 3440x1440-day 1:1; seven on a sheet; launch-queue 1280x720-day, 3440x1440-day 1:1 and seven on a sheet; briefing-reconnecting, launch-queue-left, practice-briefing (1:1 or sheet); explore-pad-night-* (17) | by day a good establishing shot at every size (the pad small but placed, the coast curving away; the queue card reads as a headline). By night a white blob in a black frame (the meter sits on -6). At 380 m and EV 8 the floodlit apron and stack read as a lit stage | day yes; night NO | by night a hold 340 m out and 135 m up at EV 8.5; a pad without a model is briefed by its site (section 10) |
| Transit | transit 1280x720-day 1:1 and ALL TEN of the gallery; transit-1280, transit-holding-1280; explore-dive-day / -night (14) | THE GALLERY'S DAY TRANSIT IS A PURE WHITE FRAME AT ALL FIVE SIZES (the whole dive from the hub; never opened before). The dive from the briefing by day is good. By night: black, then one dot, then a blown stack | NO, day and night | by day the sunlit prior at once, then the meter; by night the night screens' exposures, the wall map and the pad's marker until the camera is close |
| Flight hand-over, flight menu | flight and flight-menu galleries (sheets); flight-menu-night, flight-night-* (sheet) | the craft whole, lit, by day and by night; the menu calm | yes | - |
| Cards (ready pad, rename, abandon, replace, lapsed, ended, refused resume, Practice leaves) | modal-pad-ready gallery (sheet); the eight modal-*-1280 (sheets) | clear, one primary action. The gallery's and the lapsed card's pictures predate 804ade4 and still show the blurred limb under the shade | yes (as of 804ade4's three pictures) | - |
| Identity | identity-callsign-1280 1:1; identity-recovery-1280 (third builder) | clean, one field, the verdict, one primary action | yes | - |
| My Ships | hub-ships 1280x720-day, 3440x1440-day 1:1; seven on a sheet; flown-elsewhere (sheet) | rows readable, the expiry as the right-hand value. The "day" pictures show a thin crisp limb and the "night" ones the blown band: the same view at two moments of the exposure's settling (the picture was taken while the meter still came down from the Hangar) | yes | the orbit has ONE exposure whatever screen came before |
| Universe, lobby page | hub-universe 1280x720-day, 3440x1440-day 1:1; seven on a sheet; hub-lobby, hub-universe-pads (sheet) | four read-outs, the topics, a reading panel; on 3440 rail, panel and limb side by side | yes for a reading screen | - |
| Settings | hub-settings gallery (sheet): four rows | not a screen | NO | rebuilt (section 9); no picture |
| Credits, Controls | hub-credits 1920x1080-night 1:1 and seven on a sheet; hub-controls-1280 (sheet) | grouped, readable; the blown limb shows as a white block in the gap between rail and panel; the keys' words stood in a different column per group | credits yes; controls close | one key column; the exposure |

## 7. Left, in order (after round 6)

1. THE RUNS: section 5, the last rows, say what is green on the round's last commit and what was not run
   (the paragraph "WHAT RAN ON WHAT"). Every acceptance line that was green after round 5 is green: the image
   gate 33 of 33 (run 21), perf (run 22), the functional specs (run 18 whole, then the changed ones).
   THE BUILDER'S OWN SCORES after looking (review 2 gave the front end 6.5: 7 by day along the launch path, 6 by
   night and on the hub): THE HUB 8 (a lit planet at the dawn line at every size and hour; no stars, no night
   lights, craft ticks not built, the Settings list still sparse); THE LAUNCH PATH BY DAY 8 (the pad screen
   reads as a place now, the dive has no dark frame and banks in; the stage strip wraps at 1280x720); BY NIGHT
   7.5 (the turntable without discs, the wall map a coast from close, the terminator on the way down; one dark
   frame of ten in the dive, the lamps' discs in its last frame, the stages apart as before).
2. Of review 2's per-screen table, NOT TAKEN (each small, none a finding with a number): the Settings list is
   still four rows (Display's rows are not folded into it); My Ships' free area shows the planet, not the
   selected ship's place (it needs the spectate view, item 3); the removed craft's explanation still stands
   above its list (below it, it would be under the fold at 1280x720 while the line in focus is in view); the
   stages apart are framed as before (the capsule end small); a crossing's name that touches the coast at
   3840x2160 was not looked for again; at 1280x720 the stage strip's second line wraps since it says "in
   vacuum". The Hangar's default bearing has the stack clear of the tower at every size by night (looked at);
   by day the turntable turns.
3. NOT BUILT, each one of the brief's (unchanged since round 5): the launch-window read-out and the friend's
   clock on the pad screen; the spectate rig (`trackShip` is offered only where a host states `spectate.ship`;
   `watchPad` goes out and nothing answers); craft ticks on the title; MENU AUDIO (the bus join); the
   SettingsModel's flight rows.
4. Browser tests still open: a takeover while queued; 100 opens of the flight menu. (Round 6 wrote the
   hostile-name walk and the admission banner's test.)
5. NOT THIS PACKAGE'S: the lamps' bloom while the camera moves (shell-menu-9, open: the dive's last frame by
   night still shows it; the turntable no longer does); the sea's concentric lines from 20 km (the ocean's);
   stars and the night side's lights from the menu orbit at a sunlit exposure (the scene's: none shows at EV
   14); the cloud map's licence (the lead's; a procedural replacement is decided); the other craft and the
   other pads' models; the real calibration host and the wiring (app-integration-1: section 0c says what it
   must do); the leave guard (shell-menu-2); the identity service (section 0c: `recover` answers the new code).
6. The site photographs of public/assets/ui/cards (`site-*-day`, `site-*-night`) are no longer shown or
   recorded (the site cards are their maps).

## 7b. Left after round 5 (SUPERSEDED by section 7; kept for its detail)

1. Nothing is red: run 13 is green whole, the image gate was green in run 12. NOT RE-RUN after run 13: nothing
   changed after it but this note and request shell-menu-9. NOT LOOKED AT in run 13's set (only tested): the
   sizes other than 1920x1080 (they were looked at in run 11's set, before the dive's pace, the map's halo and
   the chip's fixed height); `hub-ships-removed-1280` was looked at, `launch-queue-reason-1280` in run 11's.
   The wave-2 flight-ui, map and audio specs and the FakeSession conformance suite were not run this round
   (nothing of theirs was touched; `tests/unit/fakes` passes).
2. NOT BUILT, each one of the brief's: the launch-window read-out and the friend's clock on the pad screen; the
   spectate rig (the intents `watchPad` and `trackShip` go out; there is no rig and no map in this lab); craft
   ticks on the title; MENU AUDIO (blocked on the join of the buses: one line in Settings says so); the
   SettingsModel's flight rows (look sensitivity, invert, HUD scale, nameplates, feed: nothing in the menu's lab
   consumes them).
3. Browser tests still open: a hostile name through EVERY screen (round 5 has one on the removed list only), the
   admission banner, a takeover while queued, 100 opens of the flight menu.
4. NOT THIS PACKAGE'S, and not built round: the other seven craft and the other pads' models
   (fleet-models-pads: the briefing of a pad without a model shows its site, section 10); the real calibration
   host and the wiring into the app (app-integration-1: sections 4 and 11); what section 6's last column names
   in the scene (the night side's lights from the menu orbit, the floodlights' bloom on the stack, the sea's
   lines from 20 km).
5. Requests: shell-menu-9 FILED (the render core: the pad's lamps bloom into large discs while the camera
   moves, not when it stands still: the Hangar by night); shell-menu-8 OPEN (`ClientStores.removedShips`; the
   shell reads its own stand-in meanwhile);
   shell-menu-5 RESOLVED by the render core (5cee44cd: no warning in runs 10 to 12); shell-menu-7 granted, and
   the lab's host is on it (`fromRecord`, the model's own `preview`, the record's run time); shell-menu-2 and -4
   open; presentation-sweep-12: My Ships still needs the ship record's `Asl` pair (the contract's).
6. The night cards `site-*-night` of public/assets/ui/cards are no longer shown (the map is) and can go at the
   next card record.

## 7a. What round 4 left (SUPERSEDED by section 7; kept for its detail)

1. RUN round 4 from 8a4df6ac (the tree was never run in Chrome). First the smoke:
   `EXPLORE=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu/settings.spec.ts tests/browser/menu/flows.spec.ts tests/browser/menu/explore.spec.ts --project=functional -g "Settings > Graphics|remember is restored|stale calibration|finding 13|finding 18|finding 17|not modelled yet|orbit between"`.
   Expect first-run faults in: settingsScreen.ts (the value rows, the strip, the notices), labs/shell/settingsHost.ts
   (the record's start, `setQuality` at boot), the wall map (`moveMap` in shell.ts, `projectGeo` in the lab), the
   input system's order with the shell's key listener, `hero().arriving` never clearing on a drifting scene
   (`heroSettled` then times out at 60 s: widen `ARRIVED_EV` or settle on a timer).
2. The whole functional pass and the gallery (now 21 screens x 10), then LOOK: the hub at EV 5 against the rows of
   "orbit between" (change `MENU_EXPOSURE.earthEv` to the row that keeps the line's colours AND the night side's
   lights); the night pad screen with its map and the night site card; the night briefing; the dive by day
   (no white frame: `explore.spec.ts` second test saves seven frames of it) and by night; Settings' three pages
   at five sizes (the strip with 8 to 11 cells on 2560 and wider; the rail's scroll at 720); the briefing of
   Launch Complex 2. Fill section 6's last column with pictures.
3. The perf project (`menu.perf`) under ticking stores, with the map: `mapPath` projects about 170 to 290 points
   whenever the camera moves (every frame of a glide and of the night dive); the 0.5 ms line is measured on
   screens at rest.
4. After docs/STATUS.md says "recorded under look 3": the gallery once more (the bright screens: hub-play by day,
   the briefing), then THE REFERENCE-IMAGE GATE. Round 4 changed no file on a checkpoint's page (src/shell,
   src/camera/menuRigs.ts, src/core/fakes, labs/shell, data/defs/visuals/menu, the specs); the camera asks for an
   exposure only through a menu rig, so with no menu open nothing can move. Not run.
5. Not done in round 4: Play at 1280x720 keeps its universe row under the fold; the night cards of
   public/assets/ui/cards (`site-*-night`) are no longer shown (the map is) and can go at the next card record;
   the third builder's list of browser tests still open (a hostile name through every screen, the admission
   banner, a takeover while queued, 100 opens of the flight menu); the launch-window read-out, the friend's
   clock, the spectate rig, craft ticks on the title, AUDIO (blocked: one line in Settings says so).
6. Requests: shell-menu-7 FILED (capability-settings: the calibration's duration, the stored cost model, a
   preview on the model). shell-menu-2 and -4 open; shell-menu-5 open (the lead has it: it alone turned run 8
   red). presentation-sweep-12: the shell's own part is done (the leave line); its My Ships part needs the ship
   record's `Asl` pair (the contract's).

## 8. The night screens (lead decision), as built

What run 8 showed: the meter exposes a frame for its bulk and the bulk of a menu's backdrop is not its subject
(EV 0.65 over the night side from the menu orbit, -6 over a dark sea). (a) THE EXPOSURE HINT carries the menu orbit,
the night pad from close, the stages by night and the dive. (b) It does NOT carry a site from above by night:
at no exposure does the land appear. So:

- `MENU_EXPOSURE` (src/camera/menuRigs.ts) holds every value; `menuExposureHint` per screen, `transitExposure` and
  `belowHoldExposure` along the dive (below the hold the meter leads, so the hand-over still lands on the settled
  exposure: the "hand-over within 1 EV" test is unchanged and NOT RE-RUN). While the camera glides to a hero and
  until the exposure has arrived, a sunlit hero is led to the meter's reading at 6 EV a second (the render core
  stops down at half a stop a second over the last three stops since cebd480); arrived, it is the meter's again.
- The night hold: 340 m out, 135 m up (the briefing's view and the transit's hold are the same point).
- THE WALL MAP: data/defs/visuals/menu/siteMaps.json (Ka Lae 1 line of 167 points, Madrakah 8 lines of 283: the
  sea-level contour of the game's own terrain within 150 km, at full detail within 45 km of the first pad),
  drawn as one SVG path in the stage through `ShellDeps.projectGeo` (re-projected only when the camera moved),
  weighted by the site's sun (`mapWeight`: none above -1 deg, all below -8 deg), under the pads' markers. On the
  dive it carries the request's pad as a marker and fades between 12 and 60 px a kilometre. The site card by
  night is the same map (`miniMap`), north up, pads as amber marks. NOT drawn: the terminator (at a site's
  night it is thousands of kilometres out of a 280 km frame), pad outlines (3 px at that height).
- ROUND 5, after looking at it (`deploy-pad-1920x1080-night` of runs 10 and 11): the coast alone read as an
  outline, not as a map. Under the coast there is now THE GRATICULE (whole degrees around the coast, hairlines at
  a quarter of the coast's weight), every crossing NAMED ("19° N 157° W", with a dark halo that cuts the lines
  behind the letters; a name that would stand on a pad's marker or its name, on the scale bar, or be cut by the
  frame's edge is left out), and A SCALE BAR of a round length at the foot of the free area ("50 km" over a site;
  on the dive it steps down with the altitude). On the dive the map and the pad's marker stay until a kilometre
  spans 0.65 of the free area's height (the camera under two kilometres: the floodlit pad is the picture); before,
  they left 20 km up and came back in the last seconds (the scale was measured over 5 km of latitude, which from
  close by runs to the horizon). The gallery asserts the graticule, the names (none on a marker) and the scale.

## 9. Settings, as built (frontend-ux 5.14, 9.6)

A list (Graphics, Display, Controls, Callsign; one line: "Sound is not built yet") and a page per part; Back from
a page goes to the list. `Shell.hooks().settings` names the page.

- GRAPHICS is capability-settings' model and nothing else (settingsView.ts turns it into words; unit-tested over
  the real `GraphicsSettings`): "Chosen for this machine" / "Your own choice, over the calibration", the preset as
  the headline, "<adapter> · calibrated <date>"; a notice per stale reason ("... made on another display. Its
  values still apply; run it again ...") and for the player's own settings (marked with a dot); rows Preset,
  Resolution (with the floor it drops to) and one per declared setting with its predicted milliseconds and
  "applies at once" / "the view restarts for a second"; LEFT / RIGHT change, Enter steps up and starts over, the
  mouse has the arrows and THE STRIP (every level of the row in focus with its time and the frame's, the level in
  force marked, an estimate cell with the bar against the budget and "Applying" / "Restarting the view" while a
  change is pending); the bottom bar says "Clouds: High · applied to the view behind"; R resets to the
  calibration's values; F runs the calibration after a card that says what it flies and how long; while it runs
  the side state `calibrate` is on, no key reaches the menu, one plate says which flight is on; a card states the
  outcome. The hero is the craft on its pad (from the flight menu: the flight).
- THE LAB (labs/shell/settingsHost.ts): the real model, store and `setQuality`; its own record under
  `lab.shell.fsp.graphics.v1` (never the game's); started from a RECORDED calibration of the reference machine
  (src/core/fakes/recordedCalibration.ts, checked against `measuredResult` and `storeCalibration` in node). IT
  CANNOT FLY THE CALIBRATION (no real session): the action is closed with "Not on this page ... The game runs it";
  `&calibration=scripted` plays the steps for the screen's states and measures nothing. The app's
  `CalibrationHost` (capability-settings hand-off, section 10, item 9) is what makes it real.
- DISPLAY: the size of the menu (85 / 100 / 115 / 130 %), less motion, fullscreen and keyboard, where a flight
  starts. CALLSIGN: the callsign, "Use a recovery code" (a card with a field; `IdentityHost.recover`).
- STORED per browser profile (`fsp.menu.v1`, prefs.ts): the hub's tab (the hub opens there), the Settings page
  last open, the start view, the craft's name of the last briefing, the size, less motion when the player set it.
- NOT built: the SettingsModel's flight rows (look sensitivity, invert, HUD scale, nameplates, feed: nothing in
  the menu's lab consumes them), audio.

## 10. Leftovers of the brief, and for other packages

- presentation-sweep-12, the shell's part: leaveOutcome.ts states `apoapsisAltitudeAsl` / `periapsisAltitudeAsl`
  (unit: "states the apsides above the true surface").
- FOR fleet-models-pads: every pad but Launch Complex 1 has no structures yet. Until it has, the briefing of such
  a pad shows its SITE (the pad screen's view: the coast, the other pads as small marks, this pad marked and
  named, the wall map by night) instead of a bare slab from the hold; `pad.structures.length === 0` decides it
  in `briefingScreen`, so a pad that gets its model gets its own briefing view with no change here. The transit
  to such a pad still ends at an empty pad in this lab (one craft, on the first pad).
- FOR app-integration-1: section 4's two paragraphs, and section 11's last paragraph.

## 11. Round 5: the three displays of protocol 5, and what else changed

The server sends no sentence for any of the three; the words are the menu's (`src/shell/notices.ts`, unit
`tests/unit/shell/notices.test.ts`), with every number from the rules document in force.

1. THE LAUNCH QUEUE'S REASON (`LaunchQueueEntry.reason`, a `LaunchDelay { kind, seconds }`). `delayWords`: "The
   craft on the pad is still there: up to 3 min more." (`padOccupied`), "The craft on the pad has extended its
   stay: ..." (`stayExtended`), "A pad of this size was taken out of use: ..." (`padWithdrawn`); the bound is
   rounded UP (140 s is "up to 3 min"), a reason that adds no time states the cause alone, a kind of a newer wire
   reads "The wait has grown." It stands on the queue card under the estimate and on the request chip, in plain
   ink (the warning colour still marks a stale place only), patched in place, and goes when the estimate is the
   planned one again. Browser: `displays.spec.ts`, two tests (a stepped queue: each kind, card and chip, 0
   rebuilds; and over the live lobby, which lets a pad overstay). Pictures `launch-queue-reason-1280`,
   `request-chip-reason-1280`.
2. REMOVED WHILE AWAY (`ShipsMessage.removed`, `RemovedShip`). `ClientStores` HAS NO MEMBER FOR IT (request
   shell-menu-8, open): until it has, the shell reads `ShellSession.removedShips?: Store<readonly RemovedShip[]>`
   beside `stores` (a two-line change in `types.ts` and `screensMore.ts` when the member lands). My Ships: the
   head says "3 of 10 ships · 3 removed while you were away"; under the ships a list "Removed while you were
   away", newest first, each line the name (a text node, isolated, clipped), a short reason and "26 h ago"; a
   line takes the focus, the detail then reads "Why it was removed" with the rule's own numbers (`removedWords`:
   seven reasons), and nothing but Back is offered. Browser: `displays.spec.ts` "My Ships states what was
   removed" (order, the detail for `expired` and `rolledBack`, a hostile name as text, one rebuild when the list
   changes and none at rest, no section when nothing was removed). Picture `hub-ships-removed-1280`.
3. KEPT WHILE ITS OWNER IS ONLINE. The directory states no date for the ships of an owner who has a session
   (`expiryOf`: `atWallMs: null`, rule `craftRetention`, "Kept while its owner is online"), and My Ships' reader
   always has one: the rows say "Kept · while you are online" (`keptWords`; "while an owner is online" for an
   assembly, "while it is flown", "while on its pad", "no end date" under rules that never remove), the detail
   gives the store's sentence and the rule ("kept for 14 days after your last visit ends"), and a date the store
   DOES state is still a time left, in the warning colour in its last day. The rules screen follows: "Nothing
   expires while you are online ... the 14 days begin when your visit ends", and a date the pressure rule
   shortened "is shown on the ship at least 60 min before it acts" (`expiry.pressureNotice`). The fixture's ships
   state exactly what the directory states (held word for word to `src/universe/expiry.ts` by
   `tests/unit/fakes/menuStoresProtocol5.test.ts`). Browser: `displays.spec.ts` "an online owner". Pictures
   `hub-ships-online-1280`, `hub-ships-dated-1280`.

API of round 5:

```ts
// src/shell
ShellSession += removedShips?: Store<readonly RemovedShip[]>          // until ClientStores has it (shell-menu-8)
notices.ts: delayWords(reason, fmt), removedWords(r, nowWallMs, rules, fmt), agoWords, newestFirst, keptWords(expiry, nowWallMs, rules, fmt)
siteMap.ts += graticuleOf(map, stepDeg = 1, sampleDeg = 0.25), degreeLabel(latDeg, lonDeg), scaleBar(pxPerKm, maxPx, num?)
ScreenView.map += grid, graticule, labels, scale
retentionSentence: "... after your last visit ends; any visit renews all of them."
// src/camera
MENU_EXPOSURE.earthEv = 6.5;  TRANSIT_DARK_PACE = 3;  transitPace(plan, night, padInFrame, meteredEv, x?): number
// src/core/fakes/menuStores.ts
MenuStoresOptions += removed;  MenuFixture += removedShips (settable), delayQueue(reason);  menuRemovedFixture(defs, nowWallMs)
menuShipsFixture(defs, nowWallMs)                                    // its third argument (the rules) is gone
```

For the app (app-integration-1), round 5 adds: fly the dive at `transitPace(...)` times its speed, eased (the
lab: a fifth of a second), with `padInFrame` = the pad on this side of the globe and inside the frame; hand
`removedShips` in with the lobby session; the wall map needs nothing new (`ShellDeps.projectGeo` as before).

## 12. Round 6: review 2, finding by finding

"Unit" = `npx vitest run tests/unit/shell tests/unit/fakes src/input src/shell src/core/fakes tools/dev/boundaries.test.ts`
(20 files). "Browser" names the test; whether it has RUN GREEN is the last column, from the runs of section 5
(rows 14 onward). A test that "fails on the code before" was written against review 2's own evidence: what the
old code did is stated.

| # | Finding | What was done | The test (old code against new) | Run green? |
|---|---|---|---|---|
| change 1 | The hub has no Earth | Section 0c, item 1 | unit `menuRigs.test.ts` "the menu eye" (three tests: the sun's height at the point under the eye, the sun on the right, the dawn line and the limb at the framing's pixels at 1280x720 and 3440x1440, both framings; the ride); browser: the gallery's pictures, the contrast | see section 5 |
| N1 | A ready pad lives only in its card | `shell.ts` `holdPadReady`: the seat is STATE from the moment it lands until the player goes to it, gives it up or its hold runs out. Its card opens whenever no other card is open and the menu is in view (`offerCards`, every frame); "Not yet" (Esc) puts it aside; whenever the card is not open the chip shows "Your pad is ready · Held for about 70 s more" with Go to the pad and Give it up, and the focus lands on Go. Notices of the menu's own (a lapsed pad, an ended request, an ended flight, a calibration's result) QUEUE behind an open card and behind the ready card; none displaces a card the player is answering | flows "review 2, N1: a pad that comes up under a calibration ..." (old: the result card replaced the ready card and the pad lapsed unseen); "review 2, N1 and N5: ... a notice never takes the place of a card that is being answered" (old: the ready card closed the rename card); "blocker 3 ... chip" (the card put aside, the chip, the flight from the chip) | |
| N2 | Resume is outside the rule | `shell.ts` `resume`: with a request waiting, the card "Give up your place?" (cancel first, then the flight; a cancel that is not taken is said in the card and resumes nothing); with a pad ready, "Give up the pad?" (`padInTheWay`, which Launch and Practice ask too). A seat is acknowledged ONLY to the flight that goes to its own request (`onPhase`): under a resume's flight it becomes the ready pad, kept for the menu. The lab: `&resume=1` accepts a resume; a roll-back ends only the flight of its own vessel | flows "review 2, N2: Resume while a request waits asks first ..." (old: no card; the transit began with the request still queued); "review 2, N2: a seat that lands under a resume's flight ..." (old: `spawnAcknowledged` with the pad craft's id went to the resume's flight, and the lab's roll-back ended the ship's flight) | |
| N3 | `replace` waits without bound, then launches unasked | `spawnFlow.ts` `replace`: a cancel that is not taken, with the old request still waiting, is that refusal AT ONCE; the old request is as it was; nothing is sent later. `shell.ts` `launch`: the card "Give up your place?" holds the menu until the NEW request is out (`sent`), then the flight begins (`beginTransit`); a new request that queues at once shows its place with no flight; an old seat that stood becomes the ready pad | unit `spawnFlow.test.ts` "replace is BOUNDED ..." (probe F; old: never returned, then `refused > requesting` by itself) and "replace says when the NEW request is out ..."; flows "review 2, N3: another launch whose cancel is not taken ..." (old: the transit began at once) | unit: yes |
| N4 | A flight ended under a card leaves a dead flight | `machine.ts`: `ended` applies under a card's lock and releases it; `shell.ts` `flightEnded` closes the open card first | unit `model.test.ts` "a flight the host ends while a card holds the flight menu ..." (probe M3; old: `ended` and `left` refused); flows "review 2, N4 and N11 ..." | unit: yes |
| N5 | An unbidden card takes keys at once | A card the menu opens by itself takes no key and no click for 0.4 s (`UNBIDDEN_CARD_DEAF_S`), has no key cap on its destructive action and Delete does nothing on it; an irreversible card (Abandon) starts with the focus on its way out (`ModalSpec.irreversible`) | flows "review 2, N1 and N5" (Esc, then Enter and Delete in the same instant the ready card opens: old: Delete gave the pad up); "blocker 3 ..." (Delete on the ready card does nothing, no cap); "blocker 2" (Enter alone keeps the ship) | |
| N6 | A used recovery code cannot be replaced | `IdentityHost.recover` answers with the NEW code; the menu shows it through the recovery screen (`replacedCodeFlow`, the identity lock, "The code you typed is used up ..."); the recover card and "New recovery code" are offered in the hub only, with no request pending and no pad ready | settings "... a recovery code" (the old code is dead in the service, the new one is shown and holds the menu) | |
| N7 | The code is lost at the page's edge | `beforeunload` is armed exactly while a code is unconfirmed; Settings > Callsign has "New recovery code" (`IdentityHost.renewRecoveryCode`), asked first | settings, the same test (a cancelable `beforeunload` is prevented while the code shows, not after) | |
| N8 | An unknown removal reason throws | `notices.ts` `removedWords` has a default ("Removed") | unit `notices.test.ts` "a reason of a newer wire ..." (old: threw) | yes |
| N9 | "Rolled back" names a timer the contract does not state | Both sentences (My Ships' detail, the flight-ended card) state the rule and name no clock as the one that ran out | unit `notices.test.ts`; displays "My Ships states what was removed" | unit: yes |
| N10 | Two controls claim F under a link banner | While a banner offers its action, the screen's own F leaves the bottom bar and its caps are not shown (`claimKey`) | by reading; NO browser test of its own (the admission banner's test is still open: section 7, item 3 of round 5) | - |
| N11 | A card whose command never answers | After 8 s (`CARD_PATIENCE_S`) the card says "Still waiting for an answer · Esc stops waiting", and Esc then closes it with a note | flows "review 2, N4 and N11 ..." (a rename that never answers) | |
| N12 | The dive's wall map is coarse from close | THE COAST IS TRACED AGAIN NEAR THE PADS (chosen over fading the map out, which leaves a black frame with one dot): 40 m cells thinned to 12 m inside a square that holds every pad with 8 km to spare (Ka Lae 570 points, Madrakah 1,696), drawn in place of the map's own lines from 5 px a kilometre (`coastFor`) | unit `siteMaps.test.ts` (five times the points a kilometre; none outside its square); looked at: section 6 | unit: yes |
| N13 | An unbroken long name overflows | `overflow-wrap: anywhere` on every isolated run (`bdi`); `hostile.spec.ts`: two hostile strings through EVERY screen that shows a player's string | browser `hostile.spec.ts` (two tests) | |
| N14 | "Show on the map" does nothing | Offered only where the host states `spectate.ship` | by reading (the lab states none: the button, the key and the prompt are gone there) | - |
| N15 | R resets every graphics choice at once | A card asks first and names how many; a reset that fails says so in the card | settings "the graphics rows ..." | |
| N16 | Two date styles; no sun elevation | One style, the UT's ("2026-12-01 19:37", the player's clock); the site cards state "12:01 local · sun 71° up" | settings (the date's form) | |
| N17 | Two unlabelled thrust-to-weight figures | "Thrust to weight at the pad" (read-out), "TWR 1.39 in vacuum" (the strip); the ladder's label says that it rates no landing (the craft's own description is fleet-data's file) | by looking: section 6 | - |
| N-A | The turntable drifts by night | `turntableDrifts`: by night it stands unless the player turns it | unit `menuRigs.test.ts`; looked at: section 6 | unit: yes |
| - | The pad screen by day | The coast alone lies on the globe at half weight by day (`mapLook`; no graticule, names or scale); the site cards show the site's MAP at any hour (sea blue by day); the screen has its primary action ("To the briefing") | unit `siteMapDrawing.test.ts`; the gallery (day: opacity 0.5, the coast drawn, no label) | unit: yes |
| - | Accent and warning one hue apart | THE WARNING MOVED: #DDE84F (31 degrees of hue from the accent's amber, was 9; 14.8:1 on the plate), and a shape with it: a triangle before warning text, a warning plate's label and a warning card's title; the link's dot a triangle while stale, a square while down | the contrast test (every text) | |
| - | Developer's words | "Sound comes with a later update ..."; "The calibration is not available here."; "That ship cannot be reached right now."; the fake's vessel carries the craft's name | settings (the sound line, the calibration line) | |
| - | The Resume card's picture, the first black second | Resume: the craft in a low orbit (`&scene=lowOrbit`, the card record); the dive starts over the lit globe now | looked at: section 6 | - |

THE LAST COLUMN, AS RUN IN CHROME (where the table's cell is empty or says "unit"): GREEN in run 18 (the whole
functional pass on b0717aa5) and before it in runs 15 and 17: change 1 (the gallery at five sizes by day and by
night, the plate, the contrast), N1 (three tests), N2 (two tests; the second found a fault in run 15 and is
green since run 17), N3, N4 and N11, N5, N6 and N7 (settings), N9 (displays), N12 and N-A (the gallery and the
dive as shipped, LOOKED AT), N15 and N16 (settings), the pad screen by day (the gallery's day assertions), the
palette (the contrast of every text), the developer's words (settings). RED in run 18 and mended after it,
GREEN OR NOT in run 19 (section 5 says): N10 (its test's own expectation) and N13 (`hostile.spec.ts`: three
real faults of isolation and one of width, found by the walk itself). By reading only: N14, N17's words.
THE ONE RED LINE OF THE BRIEF: the dive's worst frame (section 5, runs 18 and 19).

NOT DONE in round 6, exactly: section 7.
