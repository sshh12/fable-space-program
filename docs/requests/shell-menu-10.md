Status: items 1, 2 and 4 DONE by app-integration-1 ON THE LEAD'S WORD of 2026-12-03 (the shell's package is closed): src/shell/link.ts (new: `linkReachable`, `linkTone`, `linkWords`, `LINK_DOT_CLASS`), shell.ts (`linkUp` and the top bar's words and dot through link.ts), leaveOutcome.ts (`seatFlown`; `leaveOutcome(..., flown)`: a flown craft on its pad stays and is kept), screens.ts (the flight menu hands the seat's state from the pads store), index.ts (the exports); tests/unit/shell/localLink.test.ts (each test fails on the shell as it stood). Item 3 (the Play card's "LIVE UNIVERSE" on a local lobby) is OPEN: not in the lead's word. Not flown in a browser at this line: the app's menu.spec.ts (third test) is the check
From: app-integration-1
Owner path: src/shell/shell.ts (`linkUp`, line 250; the top bar's words, lines 999 to 1027), src/shell/leaveOutcome.ts (the flight menu's "If you leave now"), tests/unit/shell (shell-menu)
Blocking: YES for "leave and resume a parked ship" of app-integration-1's acceptance (tests/browser/app/menu.spec.ts, third test: red with this reason)

## Problem

The lead's decision of 2026-12-03: on the app the menu's `lobby` IS THE PAGE'S LOCAL UNIVERSE, a `LocalSession`
whose link is always 'local' (app-integration-2 hands the `NetSession` in). The shell takes a 'local' link for
a link that is DOWN in three places, and for one that is up in a fourth:

1. `const linkUp = (): boolean => deps.lobby.stores.link.get().state === 'online';` (shell.ts:250). My Ships
   therefore says "The universe cannot be reached now", "RESUME · CANNOT BE RESUMED NOW", and offers neither
   Enter = Resume nor a working Rename / Abandon (screensMore.ts 28, 47, 53, 77, 198, 224): a ship the player
   left a minute ago in this very universe cannot be gone back to. `spawnFlow.ts:104-106` already counts
   'local' beside 'online' (a launch works).
2. The top bar says "OFFLINE" with the red dot (`sh-down`) for the local universe (shell.ts 1000 to 1022: `up`
   is `state === 'online'`), on every screen, beside a Play card that says "LIVE UNIVERSE · Launch".
3. The Play screen's Launch card is labelled "LIVE UNIVERSE" and the Practice card "OFFLINE" when both are the
   same local universe (the hub cannot know that today; it can know that the lobby's link is 'local').
4. THE FLIGHT MENU'S "IF YOU LEAVE NOW" DOES NOT SAY WHAT A LOCAL UNIVERSE DOES. Seen: on the pad, nothing
   fired, the menu says "Meridian goes back to the hangar and the pad is released. Nothing is lost, and nothing
   is added to My Ships." The pilot leaves; the craft STAYS on its pad and IS in My Ships ("Meridian ·
   Prelaunch · Earth · Kept"). A `LocalSession` rolls back only a craft it never flew to, and counts a craft as
   flown from its first live input (src/session/local.ts 1426: every frame of a flight sends one), so a craft
   the player sat in for a second is kept. Whose sentence is wrong is the lead's to say (the shell's words for
   rules/local.json, or the session's rule for a craft that never left its pad); the two do not agree.

## Evidence

tests/browser/app/menu.spec.ts on pages of c5c57e5f (out/scratch/app-integration-1/logs/b2-menu-direct-requests.log):
the launch to Ka Lae LC-2, the flight menu, the leave and the list are green; `My Ships: ... Meridian
(meridian-lunar-2, prelaunch, idle)`; Enter on the ship does nothing (state stays `hub/ships`).
Pictures: out/screens/app-integration-1/my-ships.png (the resume block), flight-menu.png (the sentence of item
4), menu-hub-play.png (the top bar and the two cards).

## Requested change

1. `linkUp`: `state === 'online' || state === 'local'` (as spawnFlow.ts has it), so that My Ships resumes,
   renames and abandons on a local universe.
2. The top bar for a lobby whose link is 'local': words of its own ("Local universe", the dot not red), no
   head count.
3. The Play screen on a local lobby: the Launch card without "LIVE UNIVERSE" (or with "THIS COMPUTER").
4. The leave outcome on a local universe agrees with what the session does (or the session does what the
   sentence says).
