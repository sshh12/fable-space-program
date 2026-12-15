Status: open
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
