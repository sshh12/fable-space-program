Status: resolved (commit 51aa7810)
From: vfx (round 2 of 2026-12-15, item 1: B11, the night lift-off's blinks)
Owner path: tests/browser/render-core/blinkMeter.ts (`summarise`: the `period` of a run, lines 523-535)
Blocking: no for a flight; yes for every reading of "period 2" in B11's records

# Request core-20: the blink meter's `period` is the first lag it searches, not a period

## What is measured

The blink meter reports, for a run, "the lag (frames) at which the blink pixels per frame correlate most with
themselves": the autocorrelation of log(1 + blink pixels) per frame, searched over lags 2..48 (lag 1 is never
looked at), on the series as it is (its trend is not taken out), and a lag replaces the one before it only when it
is 0.02 higher.

On the night lift-off (e-plume-night, 1,200 frames) the series has a slow trend - many blinks at the ignition, few in
mid-flight, many again from 300 m up - and the autocorrelation of such a series is about the same at every small
lag. The lead's lead-vfx-b1 base (out/screens/vfx-b11/base/e-plume-night.json), T > 16, lags 1 to 4: 0.965, 0.971,
0.971, 0.967. The first lag searched, 2, wins: "period 2 (r 0.971)". It wins in every record of every round
(picture-stability r2, r3, r4 j5 as it is / jitter frozen / volume filter off, r5 j2, lead-b1 base / light every step),
whatever the arm, because the trend is in every arm.

With a 9-frame running mean taken out first (out/scratch/vfx/b11-analyse.cjs), the same records read at lag 1
-0.35 to -0.46 (the blink's own definition: a frame brighter than its neighbours is followed by one that is not) and AT
LAG 2 -0.10 TO +0.06: no period of two frames. What the blinks do follow is the TAA jitter's 8-frame cycle: the part
of the detrended series that the frame counter mod 8 explains is 0.15 to 0.30 with the jitter on (lead-b1 base 0.25
at T > 16, 0.19 at T > 32; picture-stability 4 j5 0.21 / 0.16; volume filter off 0.30 / 0.25) and 0.004 / 0.006 -
chance for 1,200 frames - with the jitter frozen; mod 2 explains 0.001 to 0.06.

The arms of vfx round 2 (pages of 2c7ce9e4, jobs vfx-r2-b11a / -b11b, records out/screens/vfx-b11-r2/<arm>/) say the
same: the game as it is "period 2 (r 0.969)", detrended lag 2 -0.08, phase mod 8 0.21; with the effects' lights off
(the sea's glitter gone) the meter finds "period 8 (r 0.47)" - the jitter's cycle, real (phase mod 8 0.13); with the
jitter frozen as well "period 3 (r 0.66 to 0.70)" while the detrended series reads -0.07 to -0.13 at lag 3 and the
phase is at chance (0.009 to 0.013): the trend again.

## Requested change

1. The run's period from the series with its trend taken out (a running mean of about 9 frames), lag 1 included.
2. Beside it the share of the detrended series that the frame counter's phase explains, mod 2 and mod the jitter
   sequence's length (8 at native resolution): the measure of "depends on the frame number" that B11's law asks for.
3. The line printed with both, so that a record says "period 2" only when there is one.

The analysis is out/scratch/vfx/b11-analyse.cjs (no GPU: it reads the records the spec writes), free to take over.

## 2026-12-15, core (round picture-stability 8, item 1): RESOLVED - the meter reads a period only where there is one; B11's blink HAS A PERIOD OF EIGHT FRAMES (the TAA jitter's cycle) AND NONE OF TWO

WHAT THE METER SAYS NOW (tests/browser/render-core/blinkMeter.ts `blinkPeriod`, `describePeriod`; commit 51aa7810; your
three points, and the lead's "the highest peak, with its r and the r of lag 2 beside it, none under a stated floor"):
- The series log(1 + blink pixels per frame) less its centred 9-frame running mean (fewer frames at the ends, as your
  analysis); its autocorrelation r(L) at lags 1 to 48 (at most a third of the frames). A peak is a lag of 2 or more over its
  left neighbour and not under its right one. Each peak P is scored by its COMB, the mean r over P and its multiples within
  48: a period repeats at each multiple; a likeness inside one cycle does not (the lift-off's 8-frame cycle correlates at
  lag 5, r 0.33 in your wip1-base at T > 16, and at 13, 21, 29 a little, but not at 10, 15, 20: comb 0.06 against 0.38 for 8).
- NONE where the highest comb is under 0.2 (`PERIOD_FLOOR`); else the period is the shortest peak whose comb is within three
  quarters of the highest (`PERIOD_HARMONIC`): an 8-frame cycle peaks at 8, 16, 24, 32, 40, 48 with r within a tenth of
  each other, and the highest of them is 24 or 32 or 48 as often as 8.
- Beside it, always: r at lag 1 and lag 2, the highest single peak, and the share of the detrended series' variance that
  the game's frame counter explains mod 2 and mod 8 with its chance level (cycle / frames). `BlinkSummary.period` is that
  object (`BlinkPeriod`: lag, r, comb, peak, r1, r2, phase2, phase8, chance2, chance8, detrend, floor); the printed line
  reads e.g. `period 8 (r 0.387, comb 0.381; highest peak lag 24 r 0.421; lag 1 -0.348, lag 2 -0.096; phase share mod 2
  0.003, mod 8 0.212 (chance 0.002 / 0.007))` or `period none (highest peak lag 34 r 0.08, floor 0.2; ...)`.
- Unit tests/unit/render-core/blinkPeriod.test.ts (6 of 6): a true period of 2 frames -> 2 (r 0.95); of 5 -> 5 (r 0.89,
  not 10 or 15); white flicker of 360 and 1,200 frames -> none (highest peak 0.07 to 0.16); a slow drift with flicker on it
  -> none; THE NIGHT LIFT-OFF's KIND (a drift holding nearly all of the raw variance, flicker, an 8-frame pattern of the
  frame counter with phases 0 and 5 alike) -> 8 (r 0.377, comb 0.374, highest peak lag 24 r 0.401; phase mod 8 0.356). The
  meter as it was fails all six (run on a copy of it): the drift and the lift-off's kind on substance, "period 2" (r 0.99,
  0.976), the others for lack of the reading's parts.

B11's RECORDED RUNS RE-READ (no flight: the 28 capture records of e-plume-night under out/screens/ - picture-stability
r2-after2, r3-j2 (two), r3-j6, r4 j5 (as is, ~denoise, ~jitter), r5 j2-night; the lead's vfx-b11/base and
light-every-step; your vfx-b11-r2 arms (18); rounds 6 and 7 took no blink capture of the lift-off, and out/screens/vfx/
holds none; the readings out/scratch/picture-stability-8/reread-b11.txt and reread-table.txt, script reread.ts there):
- WITH THE JITTER RUNNING (24 records): PERIOD 8 at both thresholds in every one - r 0.30 to 0.59, comb 0.30 to 0.58; the
  frame counter mod 8 explains 0.07 to 0.35 of the detrended series (chance 0.007; 0.013 for r3-j6's 600 frames), mod 2
  0.000 to 0.10. Every record the old meter called "period 2 (r 0.94 to 0.98)" is one of these.
- WITH THE JITTER FROZEN (4 records: r4 j5~jitter, your jitter, lights-jitter, all~jitter): NO PERIOD at either threshold
  (highest peak r 0.07 to 0.14) and the phase at chance (mod 8 0.004 to 0.015, mod 2 0.000 to 0.001).
- A TWO-FRAME ALTERNATION IN NONE: r at lag 2 between -0.19 and +0.08 in all 28 (-0.12 to -0.19 where the jitter is frozen:
  the 9-frame mean's own mark on flicker); r at lag 1 -0.20 to -0.46 with the jitter on (a blink's own definition).
- FREEZING THE JITTER TAKES AWAY THE PERIOD, NOT THE BLINKS: events of 16 px and more per 100 frames at T > 16 / T > 32,
  your base 969 / 102 -> jitter frozen 1,189 / 105; r4 j5 1,130 / 150 -> 903 / 76; with the lights off 44 / 26 -> 17 / 13.
SO B11's BLINK IS, BY THE CORRECTED METER: flicker with an EIGHT-FRAME PERIOD wherever the TAA jitter runs - the jitter's
Halton(2, 3) cycle of eight positions: 30 to 59 % of the detrended series repeats after 8 frames, 7 to 35 % on one fixed
phase of the frame counter for the whole flight (the cycle's pattern changes along the flight) - and the rest without a
period; NO PERIOD OF TWO FRAMES in any record of any round. Three rounds hunted a two-frame alternation on a
reading that was the trend's.
