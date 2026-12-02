Status: decided by the lead (2026-11-30: LEAD NOTE at the end of contact-docking's brief, docs/WORK_PACKAGES_V2.json, 7babd2e and the commit after; 2026-12-01: Miranda joins the group); open for contact-docking's acceptance flight
From: fleet-data
Owner path: contact-docking's acceptance (the flight) and the scenario's `docked` start (contact-docking with the scenario contract's owner)
Blocking: no (it decides when Enceladus, Io, Mimas and Miranda can be flown)

## Problem
Four rows of the reach table close only with Pelican Heavy depots kept docked at the Albatross's H ports as drop
tanks (tests/unit/fleet/reachTable.ts, `npx tsx tests/unit/fleet/reachTable.ts`): Enceladus, Io, Mimas, and since
2026-12-01 Miranda. No start exists from which a flight can show them. A scenario names one vehicle, and no vehicle
carries the cruiser with a depot docked (request solar-system-sim-5, section 4). The table marks the four rows
"reach by calculation; flight pending a docked start".

## Lead decisions
1. (2026-11-30) A docked assembly at a start is a fact of the SCENARIO, given as a `docked` list of vessel-and-port
   pairs. It is not a pre-docked vehicle. The fleet's vehicles stay one craft at launch, and `validateVehicle` is
   unchanged.
2. (2026-11-30) **THE OPERATING RULE OF A DROP TANK.**
   - A drop tank feeds no engine.
   - Propellant moves between docked craft only through the port, at the port's rate (H: 40 kg/s), by the player's
     transfer command during a COAST.
   - The pattern is: burn, transfer in the coast, undock the empty depot before the next burn.
   - No port rate is raised to make a row close.
3. (2026-11-30) Contact-docking's acceptance flies at least one of the group whole from its docked start.
4. (2026-12-01) **Miranda's row stands as stated: five depot flights, one of them kept docked as a drop tank,
   1,039 m/s.** That is inside the six-flight rule, with no change of hardware and no dependence on a departure 23
   years after the epoch. Miranda joins the group.

## The four rows under the operating rule (`dropTankSchedule`, held by reach.test.ts; numbers of REACH ROUND 3)
The schedule a pilot can fly from the refuel orbit:
- The departure is ONE escape burn. The refuel orbit's perigee speed is 10,912 m/s against 11,009 to escape there:
  no perigee kick fits below escape. It burns the cruiser's own LH2 only, with every depot carried (dry 9.0 t each:
  tank, ring, port, quads).
- In the cruise after it, each depot moves its 45 t into the room that burn left (1,125 s at 40 kg/s, in arcs of
  948 to 6,095 days), and each empty depot is undocked.
- The corrections allowance is a burn of that cruise.
- The plane change and the arrival burns come from the cruiser's tanks, each after a coast that moves what is left.
- The arrival at each moon is the higher of the model's and the transfer pilot's planner (`planMoonArrival`), at
  the window searched under it.

| Body | Depot flights (drop tanks) | Window (departure, arrival) | Departure | Coast after it | Margin |
|---|---|---|---|---|---|
| Enceladus | 5 (1) | arrives 2035-10-04 (1,886 d) | 316.3 t, burns 125.2 of 180 t | moves 45 t, drops 1 | 722 m/s |
| Io | 5 (1) | arrives 2032-08-27 (948 d) | 316.3 t, burns 96.3 of 180 t | moves 45 t, drops 1 | 970 m/s |
| Mimas | 6 (2) | arrives 2035-03-20 (1,688 d) | 370.3 t, burns 152.3 of 180 t | moves 2 x 45 t, drops 2 | 848 m/s |
| **Miranda** | **5 (1)** | departs 2030-08-24, arrives 2047-05-02 (6,095 d) | 316.3 t, burns 141.8 of 180 t | moves 45 t, drops 1 | **1,039 m/s** |

**How the earlier 1,052 m/s for Mimas was computed** (round of 2026-11-30). It used the staging formula: ve
ln((full + k (dry + load)) / (full + k dry)) + the full tanks' delta-v. That credits the drop tank's LH2 as burned
FIRST through the engines, with the empty depot cast off before the cruiser's own propellant is touched. Under the
rule, the depots' 18 t of dry mass ride the whole departure instead, and their LH2 only enters the room the
departure burnt.

None of the four needs a seventh depot flight, and all four close.

## The start the flight needs (the assembled, refuelled state, as a scenario's `docked` list)
1. **Vessels.**
   - The Albatross cruiser as it is after its separation: the `sc-` parts of `meridian-albatross` without
     `sc-nose-cap` and `sc-adapter`.
   - One or two Pelican Heavy depots as they are after their separation: the `dp-` parts of
     `meridian-pelican-heavy` without `dp-interstage`. These are `dp-tank`, `dp-ring` (a remote command),
     `dp-port` and `dp-quad-1` to `-4`.
2. **Ports.** Depot 1's `dp-port` goes to the cruiser's `sc-side-port` (H), for all four. Depot 2's `dp-port` goes to
   `sc-side-port-2` (H), for Mimas only. The cruiser's `sc-nose-port` (C) stays free.
3. **Tank levels, and the flights behind them.**
   - The cruiser reached the refuel orbit with 36.5 t of the 88.4 t its ascent left, after the 3,196 m/s raise.
   - Filling depot flights 1 to 4 fill its four `tank-lh2-9m` to 45,000 kg each (180 t). 36.5 t stays in the
     fourth depot, which leaves.
   - Depot flight 5 (and 6, for Mimas) docks and stays: `dp-tank` full at 45,000 kg.
   - RCSProp is as the rendezvous left it (the table assumes the quads full).
4. **Orbit and time.**
   - The high refuel orbit: perigee 200 km, apoapsis 0.4 of the Earth's sphere (369,910 km from the centre),
     period 9.41 d.
   - Plane and apse line set for the body's window, as tests/unit/solar-system/flightPlane.ts sets a parking
     plane.
   - The start at least one revolution before the departure perigee.
   - Enceladus and Io are on broken-plane arcs (plane changes of 188 and 134 m/s); Mimas is on a direct arc.
5. **Miranda's start, in the same form.**
   - **Vessels:** the cruiser and one depot.
   - **Ports:** depot 1's `dp-port` at `sc-side-port`.
   - **Tank levels:** the cruiser 4 x 45,000 kg after filling flights 1 to 4; the docked depot's `dp-tank` 45,000 kg
     from flight 5.
   - **Orbit:** the high refuel orbit above.
   - **Plane, for the 2047 window:** the departure is at the perigee on 2030-08-24 (UT 967,043,176 s after J2000),
     at an excess speed of 11,330 m/s. The asymptote's unit vector in the root axes is (0.4790, 0.8054, 0.3491).
     The plane and apse line must hold that asymptote (flightPlane.ts's rule).
   - **The arc:** broken-plane, its plane change of 121 m/s on 2035-08-26 (0.3 of the 6,095-day flight).
   - **Arrival:** 2047-05-02. The approach is 71.3 deg out of Miranda's plane. As the pilot plans it: a capture at
     Uranus into the far ellipse 2,154 m/s, the far node 172, at Miranda 2,624 (a tiny moon: the capture sequence).
   - Reproduce with `plannedWindow(defs, 'miranda', true, true)` and `effectiveLegs(defs, 'miranda', true, true)`
     (reachTable.ts).
