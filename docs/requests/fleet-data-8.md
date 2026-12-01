Status: open
From: fleet-data
Owner path: contact-docking's acceptance (the flight); the scenario contract and the world's scenario start (`ScenarioDef`, src/core/contracts, and its builder: the lead's and island-core's); fleet-data supplies the data (a vehicle definition, by lead decision under PACKAGE_RULES 7a)
Blocking: no (it decides when Enceladus, Io and Mimas can be flown at all)

## Problem
Three rows of the reach table close only with Pelican Heavy depots KEPT DOCKED at the Albatross's H ports as drop
tanks (tests/unit/fleet/reachTable.ts, `npx tsx tests/unit/fleet/reachTable.ts`, at the commit that adds this file):

| Body | Depot flights | Of them drop tanks | LH2 at the departure | Delta-v | Margin |
|---|---|---|---|---|---|
| Enceladus | 5 | 1 | 180 t in the cruiser + 45 t docked | 11,589 m/s | 731 m/s |
| Io | 5 | 1 | 180 t + 45 t | 11,589 | 916 |
| Mimas | 6 | 2 | 180 t + 2 x 45 t | 12,692 | 1,052 (with one drop tank: 90, MARGINAL) |

No start exists from which a flight can show them. A scenario names one vehicle; the library has no vehicle of the
cruiser with a depot docked; and they are not flyable by solar-system-sim (request solar-system-sim-5, section 4).
Lead decision of 2026-11-30: their proof by flight moves to contact-docking's acceptance. The table marks the three
rows "reach by calculation; flight pending a docked start".

## The start the flight needs (the assembled, refuelled state)
1. **Vessels.** The Albatross cruiser as it is after its separation: the `sc-` parts of `meridian-albatross`
   (assembly `albatross`) without `sc-nose-cap` (jettisoned in the ascent) and `sc-adapter` (left on the M-2).
   Docked to it, one or two Pelican Heavy depots as they are after their separation: the `dp-` parts of
   `meridian-pelican-heavy` (assembly `pelican-heavy-depot`) without `dp-interstage` (left on the M-3). These are
   `dp-tank` (tank-lh2-9m), `dp-ring` (avionics-ring-4, a remote command: the craft can be flown, so no
   `craftWithoutCommand`), `dp-port` (dock-port-h) and `dp-quad-1` to `-4`.
2. **Ports.** Depot 1's `dp-port` face to face with the cruiser's `sc-side-port` (H). For Mimas, depot 2's
   `dp-port` with `sc-side-port-2` (H). The cruiser's `sc-nose-port` (C) stays free.
3. **Tank levels, and the flights behind them.** The cruiser reaches the refuel orbit with 36.5 t of LH2 left
   (88.4 t after its own ascent, less the 3,196 m/s raise). Four depot flights fill its four `tank-lh2-9m` to
   45,000 kg each (180 t), which leaves 36.5 t in the fourth depot. Each drop-tank depot is full: `dp-tank`
   45,000 kg LH2, one depot flight each. RCSProp is as the rendezvous left it; the table assumes the quads full.
   (Not modelled: keeping the fourth filling depot as the drop tank, with its 36.5 t, would save a flight for
   Enceladus and Io if the margin allows.)
4. **Orbit and time.** The high refuel orbit of `deltaVToOrbit` (src/sim/nav/reach.ts): perigee 200 km, apoapsis
   `REFUEL_HIGH_ORBIT_SOI_SHARE` (0.4) of the Earth's sphere, 369,910 km from the centre, period 9.41 d. Its plane
   and apse line are set for the body's window as tests/unit/solar-system/flightPlane.ts sets a parking plane, and
   the start comes at least one revolution before the departure perigee. The windows are those of the table's
   six-year search. Enceladus, Io and Mimas are on broken-plane arcs (plane changes of 195, 142 and 191 m/s).
5. **The feed. Somebody must decide this before a flight means anything.** The table credits a drop tank as a
   stage: its LH2 is burned first, at the engines' full flow, and the empty depot (9.0 t) is cast off before the
   cruiser's own LH2 is used. The three Canopus-N draw 85 kg/s (750 kN at 8,826 m/s), and the escape from the
   refuel orbit is ONE burn about the perigee (planEscape). Today a docked port moves resources by its `transfer`
   (dock-port-h: 40 kg/s), into tanks that are full at the start. So either:
   (a) the engines draw across a docked port (a crossfeed rule of the vessel's resource flow), and the table
       stands; or
   (b) the depot is drained by transfer during the burn (40 kg/s per port, 45 t in 1,125 s) and cast off when
       empty. The depot then rides longer than the table assumes, and the three margins must be recomputed for
       that order (fleet-data does that once the rule is known).

## Requested change
1. **contact-docking:** take the three flights into the acceptance from this start, or from a flown docking of a
   depot to the cruiser in the refuel orbit followed by the departure.
2. **The start itself.** Choose one; neither is fleet-data's to change alone:
   - **A, no format change (preferred):** a vehicle definition of the assembled state. It is one part tree rooted
     at `sc-hab`, the depot's tree re-rooted at its `dp-port` and pre-docked face to face (the data model already
     holds pre-docked crafts: tests/unit/fleet/validate-gate.test.ts builds one). It starts in orbit through the
     present scenario format (`start.kind: 'orbit'`, `stagesAlreadyFired`, `resources` per part). Its stages:
     "Drop tank N cast off" (an `undock` of the cruiser's H port) and the NTR ignition. As far as src/sim/vessel/validate.ts reads, `validateVehicle` needs
     no change, but this has not been tried: no such vehicle may be written this round. `launchSequence` holds
     each STAGE to one craft, not the vehicle to one craft, and the cast-off acts on the cruiser's port. The pad checks do not apply at an orbit start. The vehicle must be kept out of the menu's
     fleet (`presentableVehicleIds`). Adding it is a vehicle definition: a lead decision under 7a (the original
     stack does not move). fleet-data writes it when the lead says so.
   - **B, a format change:** `ScenarioDef` gains `docked: [{ vehicle, partsOf: 'dp-', port: 'dp-port', to:
     'sc-side-port', resources }]`, and the world's scenario start joins several vehicles' subtrees at their ports.
     The owner is the lead (contract) with island-core (the builder).
3. **The feed rule** of section 5: (a) or (b), from whoever owns the vessel's resource flow (island-core) with
   contact-docking.

Must NOT change: the original stack and its hashed projection; the fleet vehicles as they are (each launches as
one craft).
