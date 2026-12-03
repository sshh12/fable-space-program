Status: DONE by the lead (2026-12-03): both specs load the direct path (`scenario=lunar-direct`); shell.spec.ts no longer names three bodies - it holds every body the page states against the definitions' index; typechecked, not flown: fly them in your next batch
From: app-integration-1
Owner path: tests/browser/integration/pad-pools.spec.ts (line 74), tests/browser/shell/shell.spec.ts (line 8) (the lead's, or the specs' owners)
Blocking: no for app-integration-1; YES for the two specs: both are red from the commit that makes the menu the page's default

## Problem

Since app-integration-1 the page WITHOUT `?scenario=` is the game (ARCHITECTURE 23): the gate, the title, the
menu over the live scene, and a flight where the transit hands it over. A page that wants a scenario flown at
once names it (`?scenario=<id>`: the direct path, behind the loading screen, exactly as before), and `&pilot=1`
alone still flies the definitions' mission (tests/browser/gate/built.spec.ts and the two bench specs rely on
that and keep their pages). `src/app/settings.ts` `isDirectPath` is the rule.

Two specs outside this package's paths load the page with no scenario and expect the craft on the pad:

- `tests/browser/integration/pad-pools.spec.ts:74` `openPage(page, '/?capture=0&scale=1&governor=off&mute=1', ...)`:
  "the pad at 1440p fits the tile pools, comes to rest ...". On the menu path the view is the menu orbit and
  nobody stands on a pad.
- `tests/browser/shell/shell.spec.ts:8` `openPage(page, '/?capture=0', ...)`: "boots on the discrete GPU, loads
  definitions and presents frames". (This test is red on HEAD before this change for another reason: it expects
  `document.documentElement.dataset.bodies` to be `earth,moon,sun`, and the library has 32 bodies since a08688f8.)
  On the menu path `window.__test.page.scenarioId` is null (no scenario was asked for), which its
  `expect(scenarios).toContain(info.scenarioId)` does not take.

## Evidence

`src/app/settings.ts` (`isDirectPath`, `menuScenario`), `src/app/main.ts` (the two paths);
`tests/browser/app/menu.spec.ts` drives the menu path. `grep -rn "openPage(page, '/?" tests/browser | grep -v scenario=`
lists every page load without a scenario: the two above, the gate's specs (which wait for `window.__test` or
`window.__fspGate` only and hold on either path) and three with `pilot=1` (direct path).

## Requested change

1. `tests/browser/integration/pad-pools.spec.ts:74`: `'/?scenario=lunar-direct&capture=0&scale=1&governor=off&mute=1'`
   (the definitions' mission scenario: the page it had before, unchanged).
2. `tests/browser/shell/shell.spec.ts:8`: `'/?scenario=lunar-direct&capture=0'`, and its body list for the 32
   bodies (or a count), which is the spec owner's call.

Nothing else changes for a page that names its scenario: the image gate, the budget, every integration spec
and the browser mission by URL load `?scenario=` and are served the same boot as before.
