Status: resolved (no longer reproduces on HEAD: the meter holds the incident bound beside all four giants; no change to the meter)
From: planet-render (round 1, 2026-12-08; acceptance g of the round: the exposure beside the giants, which is another builder's)
Owner path: src/render/core/post/exposure.ts (the meter: the incident-light bound, the compensation curve)
Blocking: no (the pictures are taken as the meter exposes them; this says where that is wrong)

## Problem
Beside the four giants the meter settles at (EV100, the full disc at phase 0 from 20 radii filling a third of the
frame; the time frozen at the fake session's default; giants lab):

| | Sun's illuminance (about) | Sunny 16 | Settled | |
|---|---|---|---|---|
| Jupiter | 1/27 of the Earth's, 4,700 lux | 10.3 | 10.40 | at the incident-light bound (+0.1): right |
| Saturn | 1/91, 1,400 lux | 8.5 | 8.65 | at the bound: right |
| Uranus | 1/368, 350 lux | 6.5 | 6.09 | 0.4 EV BRIGHTER than the sunlit scene asks |
| Neptune | 1/906, 140 lux | 5.2 | 4.86 | 0.4 EV brighter |

(Phase 90 and 150 settle within 0.5 EV of these; the limb from 3,000 km at the same EV as the disc.)
At Uranus and Neptune the bound does not hold the meter: their decks are bright (albedo 0.5 to 0.75 after the
round's normalisation), the meter's mean-to-mid-grey takes them up, and the disc's centre reaches 1.0 to 1.3 in the
HDR target: in the tone curve's shoulder, where Uranus' pale cyan turns almost white
(out/screens/planet-render/uranus-disc-0.png) and Neptune's blue pale (neptune-disc-0.png). A sunlit body seen in
full sun should look as a sunlit surface does at sunny 16 (white at 0.8), whatever its albedo.

## Evidence
tests/browser/giants/giants.spec.ts (`ev` of every picture in out/screens/planet-render/measures.json, keys
jupiter, saturn, uranus, neptune); the pictures out/screens/planet-render/<giant>-disc-<phase>.png. The sun's
illuminance at the body: 128,000 lux x (1 AU / d)^2, d at the frame's time.

## Requested change
Where the frame's lit geometry is sunlit (the meter's sunlit share, METER2 rule 8 (b)), let the incident-light bound
hold from both sides, within a margin of the meter's choosing (the exposure not brighter than sunny 16 for the sun
at the camera by more than, say, 0.15 EV), so that a bright body in full sun is not lifted into the shoulder. What
must NOT change: the Earth's and the Moon's checkpoints (they sit at the bound from below or above it today: the lead
re-records only what the change moves).

## Resolution
picture-stability round 4, 2026-12-15. Measured on the pages of 98774e41, which hold planet-render round 2's
4848b971 (the disc-centre I/F from the colour indices; a target out of reach keeps a fifth of the centre under the
knee): pictureStability.spec.ts `c16-giants` (labs/giants, radii 20, phase 0, fov 7, deterministic, 48 frames;
log out/scratch/picture-stability-4/logs/j3-cabin-entry.log, inputs out/screens/picture-stability-4/j3-cabin-entry/
c16-<giant>-meter.json). The target of all four is now the incident-light bound, sunny 16 + 0.1: Jupiter 10.40
(target 10.40), Saturn 8.65 (8.65), Uranus 6.51 (target 6.63 = sunny 16 6.53 + 0.1; the exposure still on its way
after 48 frames), Neptune 5.27 (target 5.33 = 5.23 + 0.1); in every one the bound takes 0.40 EV off the histogram's
ask (the deck is now metered brighter than mid-grey would put it) and no pixel of the HDR target stands over 1.0
pre-exposed. So the 0.4 EV of the request is gone with the decks' new normalisation, and the meter is not changed:
a bound from below at sunny 16 - 0.15 for "all-sunlit" frames would move pad-noon, ascent-10km, ascent-40km,
reentry-peak-heating and shoreline, which sit at the floor sunny 16 - 0.5 today (round 3's recorded inputs replayed:
out/scratch/picture-stability-4/checkpointsSun.ts). With the hue-true shoulder (looks 4-6) a disc that does reach
1.0 to 1.3 pre-exposed shows at 233 to 237 with its colour, not white.
