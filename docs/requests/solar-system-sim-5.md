Status: open
From: solar-system-sim
Owner path: tests/unit/fleet/reachTable.ts, tests/unit/fleet/reach.test.ts, docs/handoff/fleet-data.md (fleet-data); the scenario start of a docked assembly (fleet-data with contact-docking)
Blocking: no (it decides which of the six MARGINAL bodies can be claimed, and which can be flown at all)

## Problem
The transfer pilot now flies the Albatross's long burns (commit 86bd452: perigee kicks, a plane trim, the escape,
all planned as finite burns and flown under SAS holds). One whole flight and the integrated plans give numbers
the reach table (`npx tsx tests/unit/fleet/reachTable.ts`, read at 86bd452) does not have. Four findings; none is
a flight of a marginal body (none is flown: see the last section).

## 1. The depot count does not deliver the margin stated beside it
`reachTable` states `depots = ceil((need - atRefuel) / load)` and, in the same row, `margin = min(dvAscent -
before, dvFull - after)`: the margin of FULL tanks (180 t, 10,234 m/s). With the table's own numbers (cruiser
82.3 t dry, 36.6 t left at the refuel orbit after the 3,195 m/s raise, 45 t per depot, exhaust speed 8,826 m/s):

| Body | after, m/s | depots stated | LH2 on board with them | delta-v with them | margin stated | margin those depots give |
|---|---|---|---|---|---|---|
| Mercury | 9,721 | 3 | 171.6 t | 9,943 | 513 | 222 |
| Miranda | 9,811 | 3 | 171.6 t | 9,943 | 423 | 132 |
| Dione | 10,061 | 4 | 180 t (full) | 10,234 | 173 | 173 |

Mercury and Miranda reach the stated margin only with a FOURTH depot flight. Either the row states the margin of
its depot count, or the count that gives the stated margin.

## 2. The loss model against integrated and flown burns
The table's finite-burn loss is Robbins' (omega t)^2 / 24 of the leg, capped at 25 %.
- Departure from the high refuel orbit, full tanks (262.3 t, 750 kN), excess 8.8 km/s: the impulse at the perigee
  is 3,183 m/s and takes 935 s. The model (omega = 1.39 x the 200 km circular rate) gives 9.9 %: 314 m/s. The
  burn integrated under the prograde hold with the spool lag (transferMath.ts `planEscape`; held to an independent
  integrator in tests/unit/solar-system/transferBurn.test.ts) loses 102 m/s (3.2 %); under a node's inertial hold
  149 m/s. PLANNED, not flown.
- Departure from the six-day kick orbit at 183 t, FLOWN (Callisto): impulse 3,227 m/s, planned 3,280.4, flown
  3,279.7: loss 54 m/s (1.7 %).
- The whole departure from the 200 km parking orbit to an excess of 8,795 m/s, FLOWN: 6,397 m/s (kicks 1,888 and
  1,228, trim 0.6, escape 3,280) against 6,307 for the one impulse: 90 m/s (1.4 %). The table's `direct` Callisto
  row is 10,792 m/s; the flight spent 9,890 m/s by the propellant read-out (344 of 10,234 m/s left in a bound
  orbit about Callisto, e 0.68), 9,810 by the pilot's record of its burns.
So for a departure flown the way the pilot flies it the model is conservative by about 200 m/s on the refuel-orbit
leg: the 'after' cost of every refuelled body is overstated by that much, on that leg. The CAPTURE legs are not
measured by a planned finite burn yet: the one capture flown on the Albatross (3,367 m/s at Callisto under a
node's inertial hold, about 8 minutes) ended bound at e 0.68 with its apoapsis at 10,990 km, and what the long
burn lost against the node's impulse was not separated; the model's 25 % cap on Mercury's capture (about 1,250
m/s of its 5,022) is neither confirmed nor refuted.

## 3. Mercury's number rests on an arc the pilot does not fly
The table's Mercury (`after` 9,721) is a BROKEN-PLANE arc from a six-year search. The pilot flies direct Lambert
arcs with corrections. Its own porkchop over the same six years from the refuel orbit (impulsive, direct arcs,
capture at 122 km into an ellipse of apoapsis 0.3 of Mercury's sphere): the best window departs 850 days after
2030-01-11 (95 days of flight): 3,553 m/s out (excess 9,386) and 5,022 m/s in (excess 8,010), 8,575 m/s; the next
best 8,925 (day 484) and 9,385 (day 1,206); the other 21 windows cost 9,972 to 13,467. With the departure loss
of section 2 (about 4 %) and corrections that is about 8,800 m/s before the capture's finite-burn loss, against
9,943 m/s (three depots) or 10,234 (four): Mercury closes on a direct arc only if the 5 km/s capture, a burn of
about 14 minutes past a body 2,440 km in radius, loses less than about 1,100 m/s (three depots) or 1,400 (four).
That is what a flight must show.

## 4. Three of the six marginal bodies have no start a flight could be made from
Enceladus, Io and Mimas close only with one or two depots KEPT DOCKED as drop tanks. A scenario names one
vehicle (one part tree); the library has no vehicle or scenario of the cruiser with a depot at its H port, and
`validateVehicle` holds every fleet vehicle to one craft at launch. Until a docked start exists (a scenario of an
assembled vessel, or a flown docking by contact-docking) no package can fly these three from "the assembled,
refuelled state"; without the drop tank Enceladus is short by 1,258 m/s, Io by 675, Mimas by 2,074 (full tanks,
the table's `after`).

## Requested change
1. `reachTable`: state the margin of the depot count in the row (or raise the count); correct the hand-off's
   list (Mercury and Miranda at 3 depots: 222 and 132 m/s; at 4: 513 and 423).
2. Take the measured departure losses, or state that the table's are an upper bound for a prograde-held burn.
3. A scenario start of the cruiser with a docked depot (or say that it waits for contact-docking), so that the
   drop-tank bodies can be flown at all.

## Which bodies the evidence puts in doubt
None is refuted and none is proven. In doubt until flown: Mercury (the capture, section 3, and the depot count,
section 1), Miranda (132 m/s at the stated three depots), Dione (173 m/s, 1.7 % of its cost, with a rendezvous
whose reversal and phasing cost Phobos 1,770 m/s more than the table's coplanar sum). Not flyable today:
Enceladus, Io, Mimas (section 4).
