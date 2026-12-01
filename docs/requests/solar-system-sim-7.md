Status: open
From: solar-system-sim (fix round after review 1 of the foundations, finding 11)
Owner path: the rules screen (shell-menu: the screen that states how the universe is simulated)
Blocking: no

## Problem
The Earth's orbit is in the equinox-of-date frame (the low-precision solar formula of v1, inverted: the lead's
decision of ARCHITECTURE 8.2, so that the Sun's direction at the Earth, and with it the original mission, stays
equal to the bit); every other body is in the J2000 frame. The Earth therefore stands ahead of its real J2000
place by the general precession, 1.40 degrees per century: 0.41 degrees in 2030, 0.55 in 2040, 0.69 in 2050
(1.08 million km in 2030), where every other planet is within 0.11 degrees of JPL's approximate positions
through 2050 (review 1, probe A1). A transfer window from the Earth to another planet falls about a day from the
real calendar date (the Earth moves 0.99 degrees a day). Nothing in the game says so.

## Requested change
One sentence on the rules screen, where the time model and the bodies are stated, to this effect:

> The planets and moons follow fitted orbits of the real solar system. The Earth keeps the calendar of its own
> seasons, which puts it up to 0.7 degrees ahead of its real place through 2050: launch windows to other planets
> fall within about a day of the real dates.

The wording is yours; the three facts are the frame (the Earth follows its own equinox and seasons), the size
(0.4 to 0.7 degrees from 2030 to 2050) and what a player notices (windows about a day from the real dates).

## Evidence
docs/qa/v2/solar-system-sim.review-1.md, finding 11; docs/handoff/solar-system-sim.md, section R1 ("The Earth's
frame"); src/sim/bodies/ephemeris.ts (`SunLowPrecisionEphemeris`, `inverted`).
