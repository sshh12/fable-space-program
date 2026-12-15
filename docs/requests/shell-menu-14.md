Status: resolved (flight-view round 2, the lead's answer: src/core/ui/warmRoots.ts, the lead's leave for exactly that
file) - commit 14f2ec08: the mechanism in src/core/ui/warmRoots.ts (asWarmRoot, showWarmRoots, WARM_OPACITY,
WARM_FRAMES, WarmState with 'loading'; unit tests/unit/core/warmRoots.test.ts), the shell's warmAhead puts its roots in
and takes them out through it (its screens, pictures and scroll cue stay its own; the cue is the helper's touch of
frame 1, the frame it came in before), its WARM_FRAMES and loop removed; commit 74f0c864: the HUD imports it, its own
copy deleted. The shell's traced spec: see the hand-off (docs/handoff/map-view.md, FLIGHT-VIEW round 2).
From: flight-ui (the flight-view round, 2026-12-08; the lead's item 4: the HUD warmed "by the same rule, not a second mechanism if the shell's can be shared")
Owner path: src/shell/shell.ts (`warmAhead`, `warmFrame`, `WARM_FRAMES`), src/shell/dom/kit.ts (`.sh-root.sh-warm`); the common home src/core/ui is the lead's
Blocking: no (the HUD's warm-up is built and works on its own; this is about one mechanism instead of two)

## Problem

Request flight-ui-12 (the mission's 33 to 77 ms interval in `tli:align`: Chrome's raster compiling a Graphite pipeline
when the HUD first showed its burn panel and maneuver hold) is cured in the HUD by the shell's own rule of
shell-menu-12: copies of what will be shown later, drawn at an opacity of 0.001 for three displayed frames, then
removed (commit 822ee1cb, src/ui/hud/hud.ts `warm`). The RULE is shared; the CODE cannot be: src/shell and src/ui may
import only src/core and src/render/core (tools/dev/boundaries.test.ts), and the shell's warm-up lives inside
shell.ts and kit.ts. So the same mechanism is now written twice - the shell's roots (`.sh-warm`: opacity 0.001,
will-change: opacity, contain: strict, pointer-events none, inert, aria-hidden, no id / test id / focus id / scrim,
WARM_FRAMES = 3 counted by requestAnimationFrame) and the HUD's (src/ui/hud/warmRoots.ts: `asWarmRoot`,
`showWarmRoots`, `WARM_OPACITY`, `WARM_FRAMES`, `WarmState`, with the same numbers).

## Requested change

One home for the mechanism, used by both: src/ui/hud/warmRoots.ts has no dependency of the HUD's (DOM only) and can
move as it stands to src/core/ui/warmRoots.ts (the lead's path: the lead moves it, or names another home), after
which the shell's `warmAhead` puts its roots in and takes them out through `showWarmRoots` (its own building of the
screens, its pictures' decoding and its scroll cue's frame stay its own) and the HUD imports it from there. Until
then the two stay in step by hand: a change of the rule's numbers in one is a change in the other (warmRoots.ts says
so in its header).
