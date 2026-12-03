Status: DONE by the lead (2026-12-03 23:28Z): the four are RE-RECORDED on the pages of 98017598 (a commit whose image gate had every other checkpoint at its reference), each EXACT - three loads, one picture (`parachute-descent` c8dbdb01, `splashdown` ab77342c, `ocean-climb-2m` 2296e9db, `ocean-climb-200m` 738b2814); every PNG looked at (the capsule under its two canopies over a slate sea under the deck, twice; the near sea with a soft pale sheen where the deck's gap stands; the sea from 200 m without a film). `splashdown`'s discarded lead-in differed from its capture by the whole frame on one load of three: the sky's probe (request ocean-19), thrown away by the first-capture rule. `ocean-climb-2m` was recorded from five loads before and from three now: a five-load recording follows. `ascent-cloud-deck` is not re-recorded. The earlier text of this line:
  accepted by the lead (2026-12-03), NOT YET RECORDED. Looked at: `ocean-climb-200m` beside its reference - the pale lens-shaped films with drawn rims under the horizon and the pale streak below them are gone, the sea under the deck is one slate sheen: the new picture is the right one. The four are re-recorded by the lead ONCE, after the round's open regression is cured (`exact.spec.ts` `splashdown`: a load's first capture differs from its second since 3ae41f96 - a view that is not frame-exact is never recorded; an ocean builder has it). `ascent-cloud-deck` (909 pixels in the plume's trail on some loads) is not re-recorded: it stays with requests ocean-12 / core-7.
From: ocean (round of 2026-12-03, items 2 and 4: the mirror's cloud terms on the cloud grid, the sea's image under a deck)
Owner path: tests/browser/baselines.manifest.json, data/baselines (the lead: the reference images; PACKAGE_RULES 15a)
Blocking: yes for the image gate on four checkpoints (they differ on every load from b8335ba4 on)

## Problem
The sea under a cloud deck is drawn differently since b8335ba4: the forward pass takes the mirror's cloud terms
from the ocean's cloud grid (128 x 72 screen cells, sixteen rays of the sea's image a cell) instead of one lookup
per pixel along the mean mirrored ray. A deck's gaps no longer stand in the water as pale blue films with drawn
edges (the lead's reading of `ocean-climb-200m`, hand-off `lead-baseline-v2` 34.2): they are a soft change of the
sea's sheen. Under an open or broken sky the grid holds closed = 0 and the picture is the reference to the bit.

## The checkpoints that move (the image gate on pages of 100072b7, 2026-12-03 17:03Z, one load each, Chrome 158)

| Checkpoint | pixels that differ | by up to | mean | 99.9th percentile | What is different (looked at) |
|---|---|---|---|---|---|
| `ocean-climb-2m` | 872,361 | 36 levels | 2.30 | 22 | the films' glare on the left half of the sea is a soft pale band on the wave faces; the meter 12.12 -> 12.17 EV, so the whole frame moves by a level or two |
| `ocean-climb-200m` | 824,535 | 58 levels | 2.22 | 27 | the lens-shaped pale blue films with dark middles and drawn rims under the horizon (x 0-440, y 150-178) are gone: a slate sheen that lightens softly; the meter 12.18 -> 12.16 EV |
| `splashdown` | 510,995 | 12 levels | 1.02 | 9 | the same slate sea under its deck, a softer sheen towards the right; nothing the eye finds without the other picture beside it |
| `parachute-descent` | 459,323 | 7 levels | 0.50 | 5 | nothing the eye finds |

The other 28 of the 33 are their references (the 24 exact ones among them at 0 pixels): every clear-sky sea view,
`pad-noon`, `pad-sunset`, `shoreline`, the ascent, LEO and translunar views. Actual pictures:
`out/screens/baselines/<name>.actual.png` and `.diff.png`. `ENVIRONMENT CHANGED` was printed for the seven
checkpoints the manifest records under Chrome 157 and for no other.

## Requested change
Re-record the four once, on b8335ba4 or later (no later commit of this round moves the sea).

## Also seen in that run, NOT the sea's: `ascent-cloud-deck`
909 pixels by 1 level (mean 0.0003) on its one load, all under the vehicle in the plume's trail (x 610-680,
y 620-670 of `out/screens/baselines/ascent-cloud-deck.diff.png`); the view holds neither the horizon nor the sea,
and it is a STEPPED view. It is the place of one of the two clusters by which `exact.spec.ts` `near-sea-stepped`
differed between loads on 2026-12-02 (the plume's trail in a sky without atmosphere). The gate was run with one
load per exact checkpoint (`BASELINE_EXACT_TRIES=1`); with the usual three it may pass. For the lead: a stepped
view's plume or cloud state differs on some loads (requests `ocean-12`, `core-7`); not re-recorded, not explained
further here.
