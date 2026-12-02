Status: decided by the lead (2026-11-30: LEAD NOTE at the end of contact-docking's brief, docs/WORK_PACKAGES_V2.json, 7babd2e and the commit after); open for contact-docking's acceptance flight
From: fleet-data
Owner path: contact-docking's acceptance (the flight) and the scenario's `docked` start (contact-docking with the scenario contract's owner)
Blocking: no (it decides when Enceladus, Io and Mimas can be flown)

## Problem
Three rows of the reach table close only with Pelican Heavy depots kept docked at the Albatross's H ports as drop
tanks (tests/unit/fleet/reachTable.ts, `npx tsx tests/unit/fleet/reachTable.ts`). No start exists from which a
flight can show them: a scenario names one vehicle, and no vehicle carries the cruiser with a depot docked
(request solar-system-sim-5, section 4). The table marks the three rows "reach by calculation; flight pending a
docked start".

## Lead decisions (2026-11-30)
1. A docked assembly at a start is a fact of the SCENARIO, given as a `docked` list of vessel-and-port pairs. It is
   not a pre-docked vehicle. The fleet's vehicles stay one craft at launch, and `validateVehicle` is unchanged.
2. **THE OPERATING RULE OF A DROP TANK.**
   - A drop tank feeds no engine.
   - Propellant moves between docked craft only through the port, at the port's rate (H: 40 kg/s), by the
     player's transfer command during a COAST.
   - The pattern is: burn, transfer in the coast, undock the empty depot before the next burn.
   - No port rate is raised to make a row close.
3. One of Enceladus, Io and Mimas is flown whole from its docked start, in contact-docking's acceptance.

## The three rows under the operating rule (`dropTankSchedule`, held by reach.test.ts)
The schedule a pilot can fly from the refuel orbit:
- The departure is ONE escape burn. The refuel orbit's perigee speed is 10,912 m/s against 11,009 to escape there:
  no perigee kick fits below escape. It burns the cruiser's own LH2 only, with every depot carried (dry 9.0 t each:
  tank, ring, port, quads).
- In the cruise after it, each depot moves its 45 t into the room that burn left (1,125 s at 40 kg/s; the arcs
  are 966 to 1,907 days), and each empty depot is undocked.
- The corrections allowance is a burn of that cruise.
- The plane change and the capture come from the cruiser's tanks, each after a coast that moves what is left.

| Body | Depot flights (drop tanks) | Departure | Coast after it | Margin | Under the staging formula of 9ce1acb |
|---|---|---|---|---|---|
| Enceladus | **6 (2)** | 370.3 t, burns 148.3 of 180 t | moves 2 x 45 t, drops 2 | **1,576 m/s** | 5 (1): 731 |
|  | 5 (1): closes, MARGINAL | 316.3 t | moves 45 t, drops 1 | 626 (4.5 % of cost) | |
| Io | **5 (1)** | 316.3 t, burns 96.2 of 180 t | moves 45 t, drops 1 | **917 m/s** | 916 |
| Mimas | **6 (2)** | 370.3 t, burns 148.3 of 180 t | moves 2 x 45 t, drops 2 | **937 m/s** | 1,052 |
|  | 5 (1): does NOT close | | | the capture lacks 0.2 t (95.3 t to burn, 95.1 t held) | 90 |

**How the earlier 1,052 m/s for Mimas was computed.** It used the staging formula: ve ln((full + k (dry + load)) /
(full + k dry)) + the full tanks' delta-v. That credits the drop tank's LH2 as burned FIRST through the engines,
with the empty depot cast off before the cruiser's own propellant is touched. Under the rule, the depots' 18 t of
dry mass ride the whole departure instead, and their LH2 only enters the room the departure burnt: 937 m/s.

None of the three needs a seventh depot flight, and all three close. Enceladus moves from 5 to 6 flights for a
margin over 5 %; with 5 it closes at 626 m/s, MARGINAL.

## The start the flight needs (the assembled, refuelled state, as a scenario's `docked` list)
1. **Vessels.**
   - The Albatross cruiser as it is after its separation: the `sc-` parts of `meridian-albatross` without
     `sc-nose-cap` and `sc-adapter`.
   - One or two Pelican Heavy depots as they are after their separation: the `dp-` parts of
     `meridian-pelican-heavy` without `dp-interstage`. These are `dp-tank`, `dp-ring` (a remote command),
     `dp-port` and `dp-quad-1` to `-4`.
2. **Ports.** Depot 1's `dp-port` to the cruiser's `sc-side-port` (H); depot 2's `dp-port` to `sc-side-port-2` (H),
   for Mimas and Enceladus. The cruiser's `sc-nose-port` (C) stays free.
3. **Tank levels.** The cruiser's four `tank-lh2-9m` are full at 45,000 kg each, after 4 filling depot flights. It
   reached the refuel orbit with 36.5 t of its 88.4 t left after the 3,196 m/s raise, so 36.5 t stays in the
   fourth depot. Each drop-tank depot's `dp-tank` is full at 45,000 kg. RCSProp is as the rendezvous left it (the
   table assumes the quads full).
4. **Orbit and time.**
   - The high refuel orbit: perigee 200 km, apoapsis 0.4 of the Earth's sphere (369,910 km from the centre),
     period 9.41 d.
   - Plane and apse line set for the body's window, as tests/unit/solar-system/flightPlane.ts sets a parking
     plane.
   - The start at least one revolution before the departure perigee.
   - The three are broken-plane arcs (plane changes of 195, 142 and 191 m/s).

## Miranda (2026-12-01; a lead decision is open)
By the transfer pilot's arrival planner, Miranda does not close on four depot flights within the table's six-year
search (55 m/s short; the approach is 71.3 deg out of its plane near Uranus's equinox). The table states it with ONE
depot kept docked as a drop tank under the operating rule above: 5 depot flights, 1,039 m/s, from the same docked
start (depot 1 at `sc-side-port`). If the lead takes that, Miranda joins this request. If the lead takes a later
window instead (departing 2053-12: 3 flights, 1,634 m/s), it does not. See the hand-off's REACH ROUND 3.
