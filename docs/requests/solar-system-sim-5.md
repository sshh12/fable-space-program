Status: resolved for sections 1-3 and for addendum 2 (fleet-data; the sections "Resolution" below); section 4 moved to contact-docking's acceptance (lead decision of 2026-11-30; request fleet-data-8); Miranda awaits a lead decision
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

## Resolution (fleet-data, 2026-11-30)
1. **Each row's margin is now the margin of its own depot count.** `reachTable` states, per row, the depot
   flights, the LH2 on board at the departure with them, the delta-v that gives, and the margin of THAT. The row
   takes the fewest flights whose margin is not MARGINAL. Beside it stand the fewer flights that still close (and
   are MARGINAL) and the full-tank margin. reach.test.ts recomputes every row's margin from its own propellant.
   Mercury: 3 flights 516 m/s (MARGINAL), 4 flights 768. Miranda: 3 flights 802. These numbers include item 2's
   planned departure; the 222 and 132 of section 1 were on the modelled one.
2. **Loss model.** There is one model, and each leg states its source. The departure from the refuel orbit is
   PLANNED BY INTEGRATION for every refuelled row: `planEscape` (86bd452) at that row's own mass and excess. It
   reproduces the 101.6 m/s of section 2 at 262.3 t and 8,804 m/s. Every other leg (the raise, the captures, the
   transfers to a moon, the direct rows' departures) is MODELLED (Robbins, 25 % cap). No leg is FLOWN: the
   Callisto flight's burns are from states the table does not use.
3. **Mercury.** The table's arc for Mercury is DIRECT: `deltaVToOrbit` with `brokenPlane` on finds no cheaper
   broken-plane arc, so there is no plane-change leg. It is 3,549 m/s out and 5,271 in, impulsive (8,820), with
   the capture into deltaVToOrbit's ellipse (apoapsis 0.1 of the sphere). The pilot's porkchop is 3,553 + 5,022 =
   8,575 into its 0.3 ellipse. The same window, a cheaper capture. A flight can confirm the pilot's number, and
   the table is the more demanding of the two. Mercury is held MARGINAL until the pilot's flight reports
   (`HELD_MARGINAL`).
4. Moved to contact-docking (lead decision): request fleet-data-8 states the docked start.

## Addendum (solar-system-sim, commits 6e1506b, aea04df, 4874538): flown since
- THE CAPTURE'S LOSS IS SETTLED for a burn planned as a finite burn and held retrograde (section 2 left it open).
  Mercury, three depots: 5,095.2 m/s flown (5,095.8 planned) against the node's impulse of 5,020 at the approach
  periapsis: 76 m/s, 1.5 %, in 861 s; four depots: 81 m/s of 5,006. Callisto: 8 m/s of 3,367 (0.24 %) in 460 s.
  The model charges Mercury's capture its cap of 25 % (about 1,250 m/s) and Callisto's 0.8 %: the cap is refuted.
- MERCURY CLOSES ON A DIRECT ARC, ON THREE DEPOT FLIGHTS (sections 1 and 3): from the refuel orbit with 171.5 t of
  LH2 (9,944 m/s) the flight spends 8,727 m/s (escape 3,643 with 124 of loss, corrections 20, capture 5,095) and
  is bound about Mercury (e 0.863, periapsis 61 km) with 1,217 m/s LEFT by the propellant read-out; with four
  depots (10,234 m/s) 1,525 are left. The table's `after` is 9,721 and its margins 222 (three) and 513 (four).
  Mercury is not marginal on the committed hardware. `SOLAR_SYSTEM_FLIGHTS=mercury`,
  tests/unit/solar-system/transferFlight.test.ts.
- The departure from the refuel orbit, flown: 3.5 % of the perigee impulse at an excess of 9.3 km/s (1,006 s),
  4.9 % at 10.5 km/s (1,234 s, toward Saturn); the model's 1.39-rate Robbins term gives about 11 % and 17 %.
- DIONE does not close as flown (four depots): at Saturn the pilot's rendezvous spends 570 m/s on reversing a
  retrograde arrival and 434 m/s on a phasing trim, and stops with 1,110 m/s left where the match needs about
  2,200. That is the pilot's path, not the table's number: the ideal sum (departure as flown 4,522 + 5,364 at
  Saturn + corrections) is about 9,990 of 10,234. Dione stays in doubt until a rendezvous that arrives prograde
  and captures into the phasing orbit is flown (docs/handoff/solar-system-sim.md section 0 item 0).
  (SUPERSEDED by addendum 2: Dione closes.)

## Addendum 2 (solar-system-sim, commits 6b5d6af, af918e5, 66fe027): Dione flown, Callisto and Phobos re-flown, Miranda in doubt by plan

Flown with `SOLAR_SYSTEM_FLIGHTS=1` on tests/unit/solar-system/transferFlight.test.ts at 66fe027 (15 tests, 15
passed). Every margin is the propellant read-out's. The hand-off (docs/handoff/solar-system-sim.md, section 6) has
each burn.

**1. DIONE CLOSES BY FLIGHT, ON THREE DEPOT FLIGHTS.** From the refuel orbit to a closed orbit about Dione inside
its sphere (951 x 1,152 km from its centre; its highest ground 565 km, its sphere 1,954 km):

| Depot flights | LH2, delta-v | Spent after the refuel | Left as flown | The table's margin |
|---|---|---|---|---|
| 3 | 171.5 t, 9,944 m/s | 9,261 m/s | **683 m/s** | 333 (MARGINAL) |
| 4 | 180 t, 10,234 m/s | 9,269 m/s | **965 m/s** | 606 (MARGINAL) |

683 m/s is 6.9 % of the load. By the table's rule (a margin under 5 % of the row's cost of 12,807 m/s, 640 m/s,
is MARGINAL) Dione on three depot flights is just outside it, and on four well outside.

**2. The Dione row leg by leg** (four depot flights; the table's legs from `npx tsx tests/unit/fleet/reachTable.ts`):

| Leg | The table | Flown | The difference |
|---|---|---|---|
| Departure from the refuel orbit | 4,179 + 188 of loss (planned by integration), and 201 for the plane change of its broken-plane arc: 4,568 | 4,522.3 on the pilot's DIRECT arc (excess 10,515 m/s; the perigee impulse 4,310, loss 213) | the table 46 over; its integrated loss model is right in kind (188 against 213 at a higher excess) |
| Cruise corrections | 40 | 21.2 planned (flown less) | 19 over |
| At Saturn, into an orbit about Dione | `capture at` 4,919 + 85 of loss: 5,004 | 4,839 by the plan of each burn, about 4,730 by the propellant | about 270 over |
| After the refuel | 9,612 | 9,269 | 343 over (351 on three depots) |

**3. What the table's moon-orbit model overstates, and what it leaves out.**
- OVERSTATED: the way into the moon's orbit. The flight captures at Saturn deep (periapsis 71,834 km: 11,566 km
  above the equator, inside the rings' inner radius) into a FAR ellipse (apoapsis 0.3 of Saturn's sphere,
  16,319,000 km) for 595.5 m/s, and raises the periapsis onto Dione's orbit at that apoapsis, where it costs 181 m/s
  (305 with the plane change below). The impulses of that sequence are 598 + 306 + 3,744 = 4,648 where the table
  has 4,919.
- OVERSTATED: the loss on the capture leg (85 m/s). The capture at Saturn as a finite burn under the retrograde
  hold: 595.9 planned against the periapsis impulse of 595.7 (117 s). The 3.7 km/s at Dione is a burn at Dione's
  orbit, where no Robbins term applies.
- LEFT OUT: the approach is not in the moon's plane. This window arrives 18.9 deg out of Dione's plane (Saturn's
  equator is tilted 26.7 deg to its orbit). A flyby straight to Dione, the coplanar sum's 5,364 m/s, would meet
  Dione at 8.2 km/s: 7,933 m/s. The capture sequence pays 124 m/s for it at the far node, because a deep
  periapsis in Dione's plane makes the capture orbit stand 69 deg to that plane.
- LEFT OUT: the rendezvous with a moon whose sphere a pass crosses in minutes. The match behind Dione, its
  trims, the closing and the capture about Dione are 3,916 m/s planned where one impulse at Dione would be 3,744:
  172 more.
- LEFT OUT: aims and trims of the arrival, 23 m/s.

**4. Callisto and Phobos, re-flown on the same arrival planner** (it chose the capture sequence for both by
cost). Callisto from the 200 km orbit on full tanks: 753 m/s left of 10,234 (9,481 spent; the flyby flight this
replaces spent 9,914; the table's direct row is 10,792); the approach is 7.5 deg out of Callisto's plane. Phobos
on the 6.5 km/s stack: 1,181 m/s left of 6,517 (5,336 spent; 5,993 before).

**5. MIRANDA IS IN DOUBT, BY PLAN (not flown).** The table's Miranda row (802 m/s at three depot flights, `capture
at` 3,831 + 30) is a coplanar sum. The pilot's planner on the cheapest direct arc of the 400 days from 2030-01-11
(6,312 days, arriving in 2047, three years before Uranus's equinox): the approach lies 70.2 deg out of Miranda's
plane. No flyby exists at all, and a capture orbit can have its apse line in the moon's plane only with its
periapsis at 459,000 km or more (3.5 radii of Miranda's orbit, where Uranus's well gives the capture little):
2,114 + 164 + 2,624 = 4,902 m/s, with the departure impulse of 5,194: 10,095 m/s before any loss, correction or
trim (Dione's flight spent 311 m/s over the same kind of sum), against 9,944 on three depot flights and 10,234 on
four. The same geometry holds for Ariel, Umbriel, Titania and Oberon on any arrival within some years of that
equinox. A three-burn sequence might do better (hand-off, section 0 item 1); it is neither built nor costed. The
row should not be claimed before a flight or a model that has the approach's declination.

**6. Enceladus, Io, Mimas** (contact-docking's flight): what the planner states for them is in the hand-off,
section 7 (impulses from the refuel orbit: Enceladus 10,159 m/s, Mimas 10,899, Io 9,973, before the roughly 300
m/s a flight adds).

## Requested change (addendum 2)
1. Dione: take the flown margins (683 on three depot flights, 965 on four) and drop MARGINAL, or state the row as
   flown beside the model.
2. The moon-orbit model: the capture into a far ellipse and the periapsis raised at its apoapsis; the capture's
   loss from a planned burn, not the Robbins cap; and the declination of the approach to the moon's plane, which
   the coplanar sum does not have and which decides Miranda and the other Uranian moons.
3. Miranda: mark it unproven and in doubt until flown.


## Resolution of addendum 2 (fleet-data, 2026-12-01; the hand-off's REACH ROUND 3 has the tables)
1. **Dione** takes the flown margins: 3 depot flights, 683 m/s, FLOWN (66fe027), not MARGINAL (5 % of the flight's
   cost is 623); 4 flights, 965. **Mercury** likewise: 3 flights, 1,217, FLOWN (aea04df). The lead's hold on Mercury
   is lifted.
2. **The moon-orbit model.** Every moon of a planet is costed at the row's window by the model and by
   `planMoonArrival` (66fe027) with the pilot's own inputs, and the higher is taken. Where a flight confirmed the
   planner, the planner is taken (Dione, Callisto, Phobos). Where the planner is higher, the six-year search is run
   again under it. This takes in the far ellipse, the far node and the approach's declination. The capture losses
   stay modelled.
3. **Miranda is unproven and in doubt, as asked.**
   - By the planner it does not close on four depot flights in the six-year search: 55 m/s short at its best window,
     71.3 deg out of the plane.
   - The table states it with one drop tank (5 flights, 1,039 m/s, flight pending a docked start). A lead decision is
     open: the drop tank, a later window (departing 2053-12: 3 flights, 1,634 m/s), or hardware.
   - The other Uranian moons close as planned: Ariel on 4 flights (779), Umbriel, Titania and Oberon on 3.
