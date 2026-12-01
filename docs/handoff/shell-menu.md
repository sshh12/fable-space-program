# Hand-off: shell-menu (wave 4.1) - RUNNING STATE of the fix round (third builder)

The package is NOT finished. This note is the running state of the fix round after the review of 2026-11-24
(`docs/qa/v2/shell-menu.review-1.md`: 3 blockers, 15 majors, front end 4 of 10). It says what is fixed with its
evidence, what is built but NOT YET SEEN IN A BROWSER, and what is left, in order. Earlier history:
`git log --oneline -- src/shell src/camera src/input labs/shell tests/browser/menu`, and this file at 1fb6167.

## 0. Where the round stands (2026-11-30)

- Commit 8e6e827: the models and the whole shell are rebuilt and COMPILE; 173 unit tests pass
  (`npx vitest run tests/unit/shell tests/unit/fakes/menuStores.test.ts tests/unit/fakes/identityFixture.test.ts src/input tools/dev/boundaries.test.ts`).
- NOT YET DONE at that commit: no browser run of the rebuilt front end (no picture of it exists; the pictures in
  out/screens/shell-menu/ are the OLD front end), the lab's camera heroes (turntable in the free area, the
  site with its pads marked, the pad at the briefing, the holding frame under the cloud), the card pictures,
  the browser specs (they still drive the old screens and will fail until rewritten).

## 1. Findings of the review (Part B) - fixed / partly / not, with the evidence

| # | Finding | State | Evidence |
|---|---|---|---|
| 1 | The recovery code can be lost | FIXED in code, unit-proven; browser test to write | `ShellState.lock`: from "creating" until "I have saved it" no event but the release applies (`tests/unit/shell/model.test.ts` "a modal card locks the menu"); the identity screen has no tab bar; `needsIdentity` stays true while a code is unconfirmed; the code is cleared from the flow and the DOM on confirmation (`src/shell/identity.ts`) |
| 2 | Abandon with no confirmation; Rename a no-op | FIXED in code; browser test to write | `src/shell/screensMore.ts` `shipsScreen`: a confirm card that states the rule's effect (`unownedCraftRetention`, the docked case, "nobody can take it back"), a rename card with a real field, results as a note, errors in the card; the fixture renames and abandons for real (`menuStores.test.ts`) |
| 3 | A waiting request is orphaned | FIXED in code, unit-proven for the flow; browser test to write | One `SpawnFlow` per session for the shell's life; the chip (`request-chip`) on every hub and deploy screen; a seat anywhere but its own briefing opens "Your pad is ready" (held for `pads.maxStay`, then `detach` and a plain message); Practice or another launch while one waits = confirmation that names it, then cancel-then-spawn; `transit:back` withdraws the unanswered request (`spawnFlow.test.ts`: "not yet answered can be withdrawn, and its answer never reaches the next one", "ADOPTS an entry") |
| 4 | "Another offer" not wired; `choose` double-spawns | FIXED, unit-proven | `SpawnFlow.replace`; "a seat that lands while the old request is being withdrawn STANDS" |
| 5 | Expiry rules wrong against 15.5 | FIXED, unit-proven | `rulesView.ts`: four read-outs (kept / crowded / docked / clock), "after your last visit; any visit renews all", the pressure rule with its threshold, cap and both floors, docking, the wall clock; `retentionSentence` on the briefing, My Ships, the flight menu (`model.test.ts` "as ARCHITECTURE 15.5 has them") |
| 6 | The host cannot end a flight | FIXED in code, machine unit-proven; lab hook and browser test to write | `Shell.flightEnded({ cause, craftName, reason })`, machine event `ended`, cards for rolledBack / takenOver / destroyed / sessionLost / resumeRefused with the rules' numbers |
| 7 | An unreachable link does not gate the live flow | FIXED in code; browser test to write | `liveClosedReason`: Launch (hub, lobby, briefing) is closed with its reason while the link is not online, the focus starts on Practice, the banner's key (F) runs its own action first, no RTT or head count beside a lost link |
| 8 | Stores rebuild the screen at 10 Hz | FIXED in code; the ticking fixture exists; browser test to write | Screens patch text in place (`ScreenView.live`), rebuild only when `key()` changes, never under a pressed pointer or a text field; scroll positions and focus kept; `createMenuFixture({ live: true })` ("live stores change every second") |
| 9 | Queue edge states | FIXED, unit-proven | stale under any link that is not online; 'lost' past the grace; a cancel the universe did not take is not 'left'; `cancel` never throws |
| 10 | Informative text exempted as disabled | FIXED in code; the contrast spec must lose its exemption | no opacity on disabled controls (a dashed edge and a reason in ink); unavailable craft and pads are ONE summary line |
| 11 | My Ships unreadable by keyboard | FIXED in code | disabled rows take the focus; the detail follows it |
| 12 | A rejected spawn stops all launching | FIXED, unit-proven | "a spawn promise that REJECTS ends the request with its reason, and the next launch works" |
| 13 | A failed callsign check retried for ever | FIXED in code | one check per name; an error settles it until the name changes |
| 14 | The leave line contradicts itself | FIXED, unit-proven | on the pad: "goes back to the hangar", never "kept"; Practice: "nothing is kept" |
| 15 | The free area is not free | PARTLY | the shell hands out the stage minus every `data-occupy` strip (`freeArea`); the LAB must frame into it (next) |
| 16 | Launches per hour not shown | FIXED in code, unit-proven for the rules screen | pad screen and rules screen from `rules.pads.meanCycle` and the site files |
| 17 | The lab hides flow gaps | NOT YET | the lab still dives to LC-1 and ignores resume / watchPad / trackShip; next |
| 18 | No IME guard | FIXED in code | `isComposing` / keyCode 229 in the shell's key handler |
| 19-34 | Minors | 19, 20, 21, 22, 23, 24, 25, 26, 27, 28 (history bound), 29, 30 fixed in code; 31 (settings not stored), 33 (mask the picture), 34 (leave guard: request shell-menu-2) open | see the code; browser proof to come |

## 2. Lead decisions of the round, as built

1. Palette and type: Dawn Line (`SHELL_COLORS`, `dom/kit.ts`), the 4.3 type scale with its floors; the queue is
   neutral, the warning colour only for stale and lost.
2. One owner of a launch request: section 1, rows 3, 4, 9, 12. `cancelSpawn` is used as "cancel ANY pending
   request": request shell-menu-6 (to file) asks for the contract's words.
3. The recovery code is modal (row 1). Abandon and rename are cards (row 2).
4. Waiting and unavailable states: rows 10, 11; one summary line per list; scroll boxes with a visible cue.
5. Heroes: the shell's side is built (`HeroSubject` earth / turntable / site / pad / flight, `exploded`,
   `ShellDeps.project` for pad markers, `ShellDeps.cards` for pictures); the lab's side and the pictures are next.
6. Rules: row 5, 16.
7. Host-ended flights and the link gate: rows 6, 7.
8. Not this package's: shell-menu-5, shell-menu-2, the root index.html's inline script, real Practice and
   identity. Menu audio: BLOCKED on the join of `AudioBusNameV2` into `AudioBusName`; nothing built in its place.

## 3. Left, in order

1. The lab (`labs/shell/main.ts`): frame the hero into the free area (turntable whole and large with the
   exploded stage view, the site from about 150 km with `project`, the pad from a few kilometres at the
   briefing, the transit's hold below the cloud with the pad in view), dive to the REQUEST's pad, `&live=1`
   ticking fixture by default, hooks for `flightEnded`, resume.
2. The browser specs rewritten for the new screens, with the tests that would have caught blockers 1-3 and
   findings 6, 7, 8 in the browser; contrast over EVERY text of every state with no exemption; 1920x1080 added.
3. Card pictures rendered by the lab, committed under public/assets/ui/cards with their provenance.
4. Pictures at five sizes over a bright and a dark backdrop, each looked at; then the screens one by one
   against Part A of the review.
5. Requests to file: shell-menu-6 (the contract's words for `cancelSpawn`).
6. Not started, as before: the launch-window read-out and the friend's clock (need the planning service in
   the menu), spectate and watch-pad, Settings' graphics rows (capability-settings' model), audio.
