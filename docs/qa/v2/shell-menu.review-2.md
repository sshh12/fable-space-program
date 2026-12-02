# shell-menu (wave 4.1), review 2 — 2026-12-02

Second pass by the reviewer of `docs/qa/v2/shell-menu.review-1.md` (3 blockers, 15 majors, front end 4 of 10). I changed nothing in the repository except this file; my scratch directory is deleted.

**Verdict: acceptable as finished for wave 4.1.** No blocker is left. Of the 34 findings of review 1, 23 are gone, 8 are partly gone and 3 are open (none of the 11 blocks). The front end is **6.5 of 10** (it was 4; the builder says 7.5). The rebuild brought 17 new findings: 4 majors (three in the launch-request owner, one in the identity seam) and 13 minors. The three owner majors should be mended before `app-integration-1` wires a real session.

## What I ran and what I relied on

- **Unit, through the gate:** `npx vitest run tests/unit/shell tests/unit/fakes src/input src/shell src/core/fakes tools/dev/boundaries.test.ts`: 20 files, 340 pass, 1 skipped. `typecheck:paths` for the package's paths: OK.
- **Browser: no run of my own.** I read the builder's run 13 log instead (`C:\dev\fable-space-game\out\shell-menu\run-13.log`): 47 passed, 1 skipped (the card render) in 39.7 min, then the perf project 1 passed. Its test titles, its contrast lines and its perf lines match the hand-off, and the pictures' file times (04:49 to 05:31) match the log. With three other agents on the one GPU slot that evidence was enough for the old findings.
- **Probes at the model level (tsx, no GPU):** the spawn flow (cases A, B, D, E of review 1 again, and F, G, H new), the machine (M1 to M3), the notices and the stored preferences. Cited below as "probe X".
- **Pictures:** 336 files in `C:\dev\fable-space-game\out\screens\shell-menu\` are run 13's. I opened about 150 of them, alone or on contact sheets: every screen at every size by day; by night every screen at 2560 and 3440 wide and the scene screens at the other three sizes; every state and card at 1280x720; both rows of the dive. The hub screens are the same picture by day and by night.
- **Stale files in that folder:** 12 pictures dated 2026-11-24 with no `-day` / `-night` in their names are round 1's; the 66 `explore-*` files of runs 8 and 10 predate look 3 or the last changes.
- **By reading only (the shell needs a DOM and I did not queue a browser run):** new findings N1, N2, N5, N10, N11, N13. Each says so.

Path legend (absolute):
- SHELL = `C:\dev\fable-space-game\src\shell\shell.ts`
- SCREENS = `C:\dev\fable-space-game\src\shell\screens.ts`
- MORE = `C:\dev\fable-space-game\src\shell\screensMore.ts`
- FLOW = `C:\dev\fable-space-game\src\shell\spawnFlow.ts`
- MACHINE = `C:\dev\fable-space-game\src\shell\machine.ts`
- IDENT = `C:\dev\fable-space-game\src\shell\identity.ts`
- SETTINGS = `C:\dev\fable-space-game\src\shell\settingsScreen.ts`
- NOTICES = `C:\dev\fable-space-game\src\shell\notices.ts`
- KIT = `C:\dev\fable-space-game\src\shell\dom\kit.ts`
- TYPES = `C:\dev\fable-space-game\src\shell\types.ts`
- RIGS = `C:\dev\fable-space-game\src\camera\menuRigs.ts`
- LAB = `C:\dev\fable-space-game\labs\shell\main.ts`

## PART A — The front end, by looking

### Across every screen

What changed since review 1, and holds at all five sizes:
- **One plate.** Top bar, left rail and bottom bar in one dark value (the gallery measures 9.9 to 11.1 of 255). The grey slabs and the scrim's bright blocks are gone.
- **The briefed palette and type scale.** Warm white, one amber accent, condensed titles as image, body at the 14 px floor or above (the gallery asserts the floors on every screen).
- **One primary action per screen**, as a full-width amber button at the rail's foot, with its key.
- **A designed focus** (an amber outline, never clipped) and a step bar (1 Craft, 2 Pad, 3 Briefing) in place of dead tabs.
- **Nothing clipped.** Where content is under the fold there is a "More" cue.
- **Composed, not scaled, on 3440.** The rail keeps its width, reading panels keep their measure and the hero takes the rest.

What still holds it down across screens:
- **The hub has no Earth.** Nine of the gallery's 20 screens (title, Play, My Ships, Universe, Settings, Display, Callsign, Credits, the ready card over Play), and identity, lobby and controls besides, show the same thing: a thin arc of light on pure black. No lit planet, no stars, no night lights. On 3440 that is about 80 % black.
- **Lamp bloom by night.** Flat white discs stand on the tower and the stack on the Hangar, Choose a craft, the stage view and Settings > Graphics: about six at 1920, about ten at 2560 and 3440.
- **Accent and warning are too close** (#E8A14A against #F2C14E). On the reconnecting briefing the stale note, the section labels and the focus ring read as one colour.
- **Developer words on player screens:** "Sound is not built yet: the menu is silent…", "Not on this page: it shows the menu alone…", "Fake vessel".

### Per screen

| Screen | Score | Works | Does not | Fix |
|---|---|---|---|---|
| Title (5 sizes) | 6 | Composed: wordmark, presence top right, "Press any key" centred under the arc, live ticker and UT at the foot. The arc has colour now. | About 95 % of the frame is black. It is tasteful and lifeless: not "a live Earth". | Stand the menu orbit where the lit planet fills the lower half (the dive's own frame a third of the way down is the best picture of the set). Stars at least. |
| Cold start | 6.5 | One line and one bar under the wordmark, in player words. | Black. | With the title. |
| Play | 6.5 | Reads as a game's front end: a lead card with a real render, two small cards, the universe row. Whole at 720 (the row was under the fold). | The free area is the arc on black. The Resume card's picture is a second arc. | The backdrop, as the title. A render of a ship in orbit on Resume. |
| Hangar, Choose a craft, by day | 8 | The best screen: the whole stack with its tower in the free area, coast behind, the stage strip, "Launch this craft". "7 more craft are being built." is one line. | Two thrust-to-weight figures with no words between them (read-out 1.30, strip "TWR 1.39"). "Can reach: Moon flyby, Moon orbit" under "Direct-ascent lunar landing and return" still contradicts itself. At 720 the default bearing puts a lightning tower across the stack. | Label the two figures (at the pad, in vacuum). A default bearing with the stack clear. |
| The same by night | 6 | The stack reads, floodlit. | The discs (above). | N-A below. |
| Stages apart | 7.5 day, 6 night | The real parts drawn apart, the strip under them. | The capsule end is tiny; by night the discs. | A slightly closer frame; the discs. |
| Choose a pad, by day | 5.5 | Site cards with local time, only the pads that take the craft, one summary line for the rest, the pads named on the globe. | The island is a dark shape half under blobby cloud: it reads as a place only by its markers. Ka Lae's day card shows sea and cloud, not the site. No amber primary on this screen. "No launch slot is free as far ahead as slots are given out" is clumsy. | A lower, closer site view, or the wall map's coast at low weight by day too. A card picture that shows the site. |
| Choose a pad, by night | 7.5 | **The wall map reads as a mission-control map, not a debug overlay:** coast, graticule with named crossings, town lights, pad marks, a 50 km scale. Holds at all five sizes. | At 3840 one crossing's name sits on the coast and a stub of the line shows inside it. | Leave out a name that touches the coast. |
| Briefing | 7.5 day, 7 night | A good establishing shot of the pad by day; a lit stage by night. Name field, crew, start view, "Good to know" in plain words. | By night nothing but the stage is in the frame. | A horizon glow is the scene's to give. |
| Launch queue card and reason | 7.5 | The place at title size where Launch stood, the estimate, the reason in plain ink ("The craft on the pad is still there: up to 12 s more."), what waits, Leave. The bar no longer says Launch. Stale and "left" states are calm and whole. | At 720 "Good to know" goes under the fold while the card stands. | Fine. |
| Request chip | 7 | Follows the player, covers nothing of the hero, keeps its height. | Nothing shows a pad that is READY once its card is gone (N1). | N1. |
| Transit, by day | 7 | No white frame. The Earth rising under the dive is the best frame of the set; the hold shows the pad. | The first second is black. From about 20 km the sea shows concentric lines (the ocean's), in the gallery's showcase frame. | The ocean's far field is another package's; say so in its request. |
| Transit, by night | 5.5 | From the floodlit pad on it is good. | Four tenths of the path are pure black, then the map at a 5 km scale is the coast as eight to ten straight segments: there it does read as a debug line (N12). | N12. |
| Hand-over, flight | 8 | The craft whole and lit, by day and by night. | No HUD in the lab. | app-integration-1. |
| Flight menu | 7.5 | Calm. "Your craft stands on the pad"; the leave line no longer contradicts itself. | - | - |
| Cards (9 seen) | 8 | One title, two or three lines, one amber action, the way out with its key, a plain dark shade. | The ready card cannot be put aside (N1, N5). | N1, N5. |
| Identity | 7.5 | No tab bar; one field, the verdict, one action. The code in a box, Copy and Save as buttons. | - | N7. |
| My Ships, with removals | 7 | How each ship is kept as the right-hand value, the reason below, what was removed while away with when and why, the count in the head. | The free area is empty: no ship, no map. The removed line's explanation appears above its list. "Show on the map" does nothing here (N14). | Show the selected ship's place; move the explanation under the list. |
| Universe | 7 | Four read-outs, topics, a reading panel at 16 px. Exact against ARCHITECTURE 15.5. | A reading screen over black. | The backdrop. |
| Settings, the list | 6 | Four rows with what is in force. | Sparse, and a developer's line about sound. | Fold Display's four rows into the list. |
| Settings > Graphics | 8 day, 6 night | Reads as a game's graphics screen: the profile as a headline, cost and "applies at once" per row, the strip with every level and the frame's estimate, the craft as live preview. Stale, own-choice and not-measured states are plain. | By night the preview is the discs. | N-A. |
| Display, Callsign | 6 | Plain and clear. | Plain. | - |
| Credits, Controls | 7 | Grouped, a reading panel, one key column. | - | - |
| States (offline, refused, reconnecting) | 7.5 | Each says what is wrong and offers the one thing to do; no stale number. | Two controls can claim F (N10). | N10. |

**1280x720:** nothing clipped. Under the fold behind a cue: the removed list on My Ships (the head states the count), two topics of Universe, the calibration button on Graphics, "Good to know" while the queue card stands. **3440x1440:** composed. **3840x2160:** scaled by the unit, clean.

### The builder's four, and what it missed

- **Lamp bloom:** agreed, and it is worse than stated at 2560 and 3440. It is the render core's (request shell-menu-9), but the menu chooses to drift, and a still camera has none. Until the core is mended the turntable should stand still by night unless the player turns it (N-A).
- **The pad screen by day "adequate":** agreed (5.5).
- **A sparse Settings list:** agreed, and the least of them.
- **Sizes other than 1080 not re-looked:** I looked. Nothing new but the heavier bloom and the one name on the coast at 3840.
- **Missed:** the hub's backdrop (the largest gap against "a menu over a live Earth"); the night dive's coarse coast; the two site and Resume card pictures; the accent and warning hues; the two unlabelled thrust-to-weight figures; the developer's lines.

### The lead's decisions

- **Right, and well executed:** the constant plate; one hero per screen with a truly free area; waiting and unavailable states first-class; the wall map by night; rules stated exactly; the link gating the live flow; Settings on the real model.
- **Right, execution incomplete:** one owner of a launch request. The ready pad lives only in its card (N1) and Resume was left outside the rule (N2).
- **To revisit:** the palette taken verbatim carries the document's flaw (accent and warning one hue apart). And the "Dawn Line" orbit over the night side gives a hub with no planet in it: under look 3 no exposure shows the night side's lights (the builder's own row of five says so).

## PART B — The 34 findings of review 1

"Gone" = verified by reading the code and its test, and by my probe where one is named.

| # | Finding | Now | Evidence |
|---|---|---|---|
| 1 | Recovery code can be lost (blocker) | Gone inside the menu | Lock at creation (IDENT:82-90), code cleared on confirm (IDENT:222-229). Probe M1: tab, back, launch, overlay, begin, depart, resume all refused under the lock. Run 13: flows "blocker 1". The page's edge is N7. |
| 2 | Abandon in one key, Rename a no-op (blocker) | Gone | Cards with the rule's effect and a name field (MORE:51-101). Run 13: flows "blocker 2". |
| 3 | A waiting request is orphaned (blocker) | Partly | The three ways of review 1 are closed: the chip and the ready card, the Practice confirmation, cancel of an unanswered request (probe D; run 13: four tests). Two new ways: N1, N2. |
| 4 | "Another offer" not wired; double spawn | Partly | Wired with a confirmation; a seat that lands during the cancel stands (probe A). A cancel that is not taken: N3. |
| 5 | Expiry rules against 15.5 | Gone | Read on the Universe pictures: last visit, any visit renews all, slots, docked craft, crowding from 70 % down to 24 h and 3 days with 60 min notice, the wall clock, outages. |
| 6 | Host cannot end a flight | Partly | `ended` and `Shell.flightEnded` (probe M2; run 13: flows "finding 6"). Refused while a card holds the flight menu: N4. The roll-back's sentence guesses its timer: N9. |
| 7 | Link does not gate the live flow | Gone | `liveClosedReason` (SCREENS:357-388), no stale number (SHELL:785-821). Run 13: two tests. Side effect: N10. |
| 8 | Stores rebuild the screen at 10 Hz | Gone | Text patched in place; a rebuild only on a change of structure and never under a pressed pointer. Run 13: 0 rebuilds, a held click lands; 0.066 and 0.110 ms a frame under ticking stores. |
| 9 | Queue edge states | Gone | Probes E, G, H: stale under any link but online, "lost" past the grace, a cancel that fails is not "left" and never throws. |
| 10 | Informative text exempt as disabled | Gone | No exemption in the spec. Run 13: 1,694 texts on 40 screens and states, worst 6.84:1; the 12 texts on controls that cannot act are at 7.9:1 or better. |
| 11 | My Ships by keyboard | Gone | Every row takes the focus (SHELL:1233-1237); run 13. |
| 12 | A rejected spawn stops launching | Gone | Probe B: ends as "failed", the next request is sent. |
| 13 | Callsign check retried for ever | Gone | One check per name (IDENT:139-160); run 13. |
| 14 | Leave line contradicts itself | Gone | Read on the flight menu pictures. |
| 15 | Free area not free | Gone | The stage minus every strip (SHELL:988-999); the stack is whole in the free area at all five sizes. |
| 16 | Launches per hour | Gone | "144 launches an hour" on the pad screen (SCREENS:798) and on the rules screen. |
| 17 | The lab hides flow gaps | Partly | Real input system and contexts (LAB:490, 596), the dive goes to the request's pad, side states follow the link. Still: every resume is refused, `trackShip` and `watchPad` are unanswered, `blocked` is never set. |
| 18 | No IME guard | Gone | SHELL:1394; run 13. |
| 19 | Title keys | Gone | SHELL:77, 1404-1415. |
| 20 | Mouse back twice | Gone | One handler, `popstate`; in flight it opens the flight menu. |
| 21 | Hover against keys | Gone | SHELL:1440-1456; run 13. |
| 22 | Tab key | Gone | Controls are tab stops (KIT:434); Tab cycles inside a card (SHELL:1416-1423). |
| 23 | Ids in selectors | Gone | `byFocusId`; no interpolated selector left. |
| 24 | Long and hostile names | Partly | Every sink I read is a text node in a `bdi`, clipped. One browser test (the removed list). An unbroken long word: N13. |
| 25 | Three number rules | Partly | One rule for numbers and units now. A locale date in Settings: N16. |
| 26 | Controls reference | Gone | Settings > Controls, in words. |
| 27 | Transit title | Gone | Names the request's pad. |
| 28 | Cost in flight | Partly | A store change sets a flag only; the history is bounded. Still no test of 100 opens. |
| 29 | Small-window keys | Gone | SHELL:1388-1396. |
| 30 | Takeover and admission wording | Partly | Worded per state; a card says the place is gone. No browser test of a takeover while queued or of the admission banner. |
| 31 | Settings not stored | Gone | Probe P1; run 13: settings "remember is restored". |
| 32 | Credits and fonts | Open, the lead's | The cloud map still ships with "No licence stated by the service". The mono face is the system's (no file, no request). |
| 33 | Recovery picture | Open | `identity-recovery-1280.png` still holds the fixture's code. |
| 34 | Leave guard | Open | Request shell-menu-2; `src\app\game.ts:342` unchanged. |

### New findings in what was rebuilt

**N1 — major. A ready pad lives only in its card; any other card removes it for good.**
- Where: `openModal` closes the open card (SHELL:272-274); only `onPhase` opens the ready card (SHELL:407-423, 459); the chip shows queued and requesting only (SHELL:870-878).
- Problem: after another card takes its place nothing offers the pad, and 90 s later the menu says "Nobody came".
- Reachable: a calibration started while queued. Its keys are swallowed (SHELL:1263), so the ready card cannot be answered by key, and its result card then replaces it (SHELL:649-659). Also any host notice (SHELL:1636-1638).
- Evidence: by reading; `padReady` has one opener and no test covers a second card.
- Fix: the ready pad is state. Show it in the chip ("Your pad is ready · about 70 s · Enter") whenever its card is not open, and open the card again when another closes.

**N2 — major. Resume is outside the one-owner rule.**
- Where: MORE:46-50, SHELL:595-600. Launch and Practice ask "Give up your place?"; Resume does not.
- Problem: a seat that lands during the resume's flight is taken as that flight's acknowledgement (SHELL:440-448 sends `spawnAcknowledged` with the pad craft's id); one that lands in flight opens nothing (SHELL:459). The pad is wasted, and a host that answers the roll-back as the lab does (LAB:610) ends whatever is being flown.
- Evidence: by reading. The lab refuses every resume, so no test can reach it.
- Fix: the same confirmation on Resume.

**N3 — major. `replace` waits without bound when the cancel is not taken, then launches unasked.**
- Where: FLOW:232-250; SHELL:479-488 has already begun the transit.
- Evidence: probe F. With `cancelSpawn` answering `{ ok: false }` and the old request still queued, `replace()` never returned; when the old request was later refused, the new one was sent by itself and the old refusal was overwritten (`…refused > requesting`).
- Fix: when the cancel is not taken and the request still waits, return that refusal at once; begin the transit only after the new spawn is out.

**N4 — minor. A flight the host ends while a card holds the flight menu leaves a dead flight.**
- Where: MACHINE:86 (a lock refuses every event), SHELL:1617-1632, 1602-1611. Cards reachable there: the calibration (SETTINGS:234, 309) and the recovery code (SETTINGS:446).
- Evidence: probe M3: `ended` and `left` are refused, the state stays `flightMenu`, and "Back to the flight" then enters `flight`.
- Fix: `flightEnded` closes any open card first.

**N5 — minor. A card the menu opens by itself takes keys at once.**
- Where: "Give up the pad" is on bare Delete (SHELL:421, 1276-1282), the key that is Abandon on My Ships. The abandon card's default focus is the destructive action.
- Problem: a Delete pressed as the ready card appears releases the pad the player queued for. By reading.
- Fix: no key for about 400 ms on an unbidden card; no destructive action on a bare key there; default focus on the safe choice of an irreversible card.

**N6 — major (the identity seam; for the lead). A used recovery code cannot be replaced.**
- Where: `IdentityHost.recover` returns the callsign only (TYPES:78); the card says "Welcome back" (SETTINGS:424-447).
- Problem: ARCHITECTURE 25 rotates the code on use, so after one recovery the player holds a dead code and sees no new one. The card is also offered in the flight menu's Settings and while a launch request waits.
- Fix: return and show the new code through the recovery screen; offer the card in the hub only, with no request pending.

**N7 — minor. The recovery code is still lost at the page's edge.**
- Where: a reload, a closed tab, or two presses of the browser's Back with no key between (the trap is armed again only by the next key or pointer press, SHELL:1483-1496). Settings has no "new recovery code" (frontend-ux 5.14 has one).
- Fix: arm `beforeunload` while the code is unconfirmed; add the action.

**N8 — minor. An unknown removal reason throws on every text tick.**
- Where: `removedWords` has no default (NOTICES:60-80); MORE:165-176 reads `.label` of its result. `delayWords` handles the same case.
- Evidence: probe: `undefined` for a reason of a newer wire.
- Fix: a default ("Removed").

**N9 — minor, honesty. "Rolled back" names a timer the contract does not state.**
- Where: NOTICES:72 and SHELL:1537 say "past the longest stay (5 min)".
- Problem: an owner who was away was most likely rolled back by the 60 s disconnect grace; a seat nobody flew to by the 90 s hold. `FlightEnd`'s own comment says "or past the disconnect grace".
- Fix: a neutral sentence, or a member that names the timer.

**N10 — minor. Two controls claim F while a link banner is up.**
- Where: the banner takes F first (SHELL:1323-1326); the screen's own caps stay (My Ships "Show on the map", the refusal's "Take…", the lobby's "All the rules", Graphics' "Run the calibration") and so does the bar (SHELL:841-861).
- Problem: during an admission queue F starts Practice from every screen that shows another F. By reading.
- Fix: drop the screen's cap while the banner owns the key, or give the banner its own.

**N11 — minor. A card whose command never answers holds the menu for ever.**
- Where: SHELL:327-353: while busy, Enter and Esc are refused, and the lock refuses the rest. By reading.
- Fix: after some seconds, "Still waiting · Esc stops waiting".

**N12 — minor, front end. The dive's wall map is too coarse from close.**
- Where: `data\defs\visuals\menu\siteMaps.json` holds 167 points for Ka Lae; at a 5 km scale the coast is eight to ten straight segments (`transit-1920x1080-night.png`).
- Fix: trace the contour at the finest level near the pads, or fade the map out by a 10 km scale.

**N13 — minor. An unbroken long name can overflow the request line.**
- Where: names are clipped at 32 code points, but nothing in KIT breaks a word. By reading; the hostile-name test covers the removed list only.
- Fix: `overflow-wrap: anywhere` on that line.

**N14 — minor. "Show on the map" is a button and a key that nothing answers** (MORE:113-118; LAB's default case). Hide it until a host answers, or say so.

**N15 — minor. R resets every own graphics choice at once**, without asking, and a failed reset says nothing (SETTINGS:236-255).

**N16 — minor. Two date styles and a missing read-out.** Settings shows a locale date ("Dec 1, 2026, 07:37 PM", SHELL:667) beside the title's ISO UT. The pad screen states local time and day or night, not the sun's elevation the brief asks for.

**N17 — minor. Two thrust-to-weight figures on the Hangar** (1.30 in the read-outs, 1.39 in the strip's first burn) with nothing to tell them apart.

**N-A — front end. Hold the turntable still by night** (the `motion` intent exists) until request shell-menu-9 is resolved.

### Asked for, and found sound

- **Text through text nodes only.** No `innerHTML`, `insertAdjacentHTML` or similar in `src\shell`, the lab or the fixtures. Player strings pass through `playerText` in the top bar, the ticker, the lobby row, ship rows, the request line on chip, queue card and cards, refusal reasons, the removed list, the callsign verdict and its suggestions.
- **What the menu stores.** One key, `fsp.menu.v1`: the hub's tab, the Settings page, the start view, the last craft name, the size, less motion. Every access is in try/catch (probe P1: a throwing store reads as empty and a write returns false; garbage is taken field by field). Nothing of the account: no callsign, no code.
- **The exposure hands back.** The `flight` hero asks for nothing (RIGS:225-226) and the lab clears the hint at the hand-over (LAB:726).
- **With no menu open.** `src\app` imports nothing of the shell; `src\camera\index.ts:34` exports pure functions only; every style is under `.sh-root`. In the lab the root is hidden and the scrim is empty (asserted in run 13). The reference-image gate cannot see the menu.
- **The three displays against the contract.** `LaunchQueueEntry.reason` (kind and seconds), `RemovedShip` (seven reasons) and the expiry view with no date are read member for member. `ClientStores` has no `removedShips` yet (request shell-menu-8, open): on a real session that list stays empty until the lead adds it.
- **Cards.** Focus starts on the field or the primary action, Tab and the arrows stay inside, Esc is the secondary action where there is one, and a card's text field leaves the page when it closes.

## PART C — The brief's acceptance

| Line | State | Evidence |
|---|---|---|
| Deploy flow by keyboard with focus per step; by mouse; Back everywhere; four sizes | Proven | Run 13: menu, mouse, flows, and the gallery walks the flow at five sizes by day and by night. |
| Camera on its path every frame | Proven | Run 13 (legibility, by day). |
| No transit frame at or above 33 ms | Proven | Run 13 perf: 515 frames, worst 21.5 ms. |
| HUD only after the spawn gate | Not done | No HUD in the lab: app-integration-1. |
| Holding drift on a slow acknowledgement | Proven | Run 13; the hold shows the pad. |
| A refused spawn re-targets | Proven | As a rise-back with the alternative in focus. |
| Night exposure within 1 EV at hand-over | Proven | 11.55 against 11.49. |
| Contrast at least 4.5:1 on every text box | Proven | 40 screens and states, worst 6.84:1, nothing exempt. Four captures over the drift, not a searched brightest frame. |
| Menu DOM at most 0.5 ms; text at most 10 Hz | Proven | 0.066 and 0.110 ms under ticking stores; 9.5 Hz. |
| Binding tables | Proven | Unit, my run. |
| Rules screen, default and staging | Proven | Unit, my run. |
| Credits: every source and licence | Proven | Run 13. |
| Practice with requests blocked; from an unreachable server | Proven on the fixture | A real `LocalSession` is session-switch's. |
| Cold start | Proven on lab flags | Run 13. |
| Wave-2 flight-ui, map, audio specs; FakeSession conformance | Conformance proven (unit, my run); the wave-2 specs not run | - |
| Exploded stage view | Proven | Pictures and menu.spec "the stages drawn apart". |
| Identity | Proven on the fixture | N6 and N7 open. |
| Settings on the SettingsModel | Partly | Graphics on the real model; the model's flight rows are not built. |
| Launch-window read-out, window slot, a friend's clock | Not done | Stated in the hand-off. |
| Spectate rig, resume transit, craft ticks on the title | Not done | Stated. |
| Menu audio | Not done | Blocked on the bus join. |
| HUD and map labels on the shipped type | Not done | Request shell-menu-4. |
| Camera rigs through `CameraRig.activate`; the real calibration host; the app wiring | Claimed | Path functions and the lab's glue; app-integration-1. |

Honestly another package's: the seven other craft and the other pads' models (fleet-models-pads); menu audio (the bus join); the real calibration host, the HUD gate and the wiring (app-integration-1); the lamp bloom (render core, shell-menu-9); the sea's lines from 20 km (the ocean's); `ClientStores.removedShips`, the leave guard and the rotated recovery code (the lead's contracts).

## The end

**Front end: 6.5 of 10** (7 by day along the launch path, 6 by night and on the hub).

**The three changes that matter most:**
1. **Give the hub an Earth.** Move the menu orbit so the lit planet is in the frame for the title, Play and the reading screens. Today nine of twenty screens are an arc on black.
2. **Finish the one owner.** The ready pad as state that no card can displace (N1), Resume inside the rule (N2), a bounded `replace` (N3).
3. **A night and pad pass.** The turntable still by night until the bloom is mended, the dive's map finer or gone sooner, and a pad screen by day on which the site reads without its labels.

**One line:** yes — acceptable as finished for wave 4.1, with N1 to N3 mended before app-integration-1 wires a real session and the rest carried by the next packages.
