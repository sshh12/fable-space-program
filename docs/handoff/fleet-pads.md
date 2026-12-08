# Hand-off: fleet-pads (the launch hardware of every pad; running state)

STATE (always true): started 2026-12-07. PADS WITH HARDWARE: Ka Lae LC-1 only (untouched). Step 1 committed: the
staging spec flown and looked at, the perf spec run with the Albatross and the Egret, the arms of a tower meet the
vessel on the pad (or stay back), the generators sized for the smaller classes (LC-1's models byte-identical).
NEXT: the survey of every pad (tools/vehicle/site-ground.ts), the pads' layout tool, their pictures.

## Step 1: what was written and never run

### fleet-staging.spec.ts (gpu-shared, pages of bf261018)

`FLEET_STAGING=<the seven new vehicles>`: 1 passed (44 s); every stage of every vehicle, no page error, no
vessel not shown, none waiting. 41 pictures, out/screens/fleet-pads/staging/<vehicle>/staging-<k>.png, every one
looked at (contact sheets and full-resolution crops of every separation). Nothing drawn wrong after a separation,
no gap, no part inside another, except the two faults of request fleet-data-9 (the Kestrel LF's boost cover over
the capsule, staging-02; the Atoll's aft port, staging-03 and -04), which are item 3.

### vehicle.perf.spec.ts (gpu, pages of bf261018; three cpu jobs and a stack running throughout)

The spec now also measures the Albatross and the Egret (views scaled to the stack: `fill` frames it with the
60 degree lens, `tower` 20 m off its axis at three fifths of its height). p99 of the median window:

| View | Vehicle G-buffer < 0.8 | Vehicle shadows < 0.4 | Site G-buffer + shadow < 0.5 | Update p50 < 0.3 (CPU) | Triangles | Items |
|---|---|---|---|---|---|---|
| lunar fill | 0.017 | 0.207 | 0.097 | **0.340** | 286,398 | 125 |
| lunar tower | 0.070 | 0.253 | 0.077 | **0.410** | 332,192 | 125 |
| Albatross fill | 0.021 | 0.003 | 0.306 | 0.280 | 298,540 | 97 |
| Albatross tower | 0.072 | 0.266 | 0.072 | 0.260 | 285,814 | 97 |
| Egret fill | 0.018 | 0.209 | 0.329 | **0.335** | 242,902 | 116 |
| Egret tower | 0.054 | 0.015 | 0.304 | 0.150 | 181,468 | 116 |

Every GPU line holds for the largest vehicles: the Albatross's 1.39 M LOD-0 triangles are never drawn whole (a
stage's LOD 0 only where it is 700 px across), 0.30 M at the most. The CPU line fails for the LUNAR stack, whose
models and items have not changed (fleet-models: byte-identical), and for the Egret, under three cpu jobs and a
stack; the Albatross (fewer items) passes. The line is per item, not per triangle (the vehicle-pad hand-off:
three `MeshBatch.add` per item); it is the one the vehicle-pad hand-off already saw fail under load. Not loosened;
to be re-measured on a quieter machine (PACKAGE_RULES 16).

### The arms meet the vessel on the pad

A pad serves every vehicle of its class, and its tower carries the arms of all of them (fleet-data: the
`padInterface` of each vehicle names its umbilicals). `SiteState.fit` (src/render/vehicle/site/armFit.ts): the
site feature describes the vessel standing upright on the pad, and an arm swings in only where its plate meets
the skin (the vessel's envelope at the arm's height between the reach less 0.9 m and the reach plus 0.15 m); the
crew arm only to a command module's hatch within 1.5 m of its door. On LC-1 the lunar stack keeps every arm
(tests/unit/vehicle/armFit.test.ts); the Albatross on LC-1 no longer has the crew arm's white room and the M-3
arm inside its 9 m cruiser (the perf spec's Albatross tower view, pages of bf261018, shows them there).

### Generators for the smaller classes (LC-1 byte-identical)

`pad.launchMount`: the deck's fittings and the water system scale with the deck (`half / 11`, exactly 1 on LC-1),
`seatSize` (the clamp seats), `serviceMast` 0 (none). `pad.flameTrench`: `fullLength` (the full-height walls and
the deluge headers), fittings to the trench's scale (`halfWidth / 6`). `pad.tankFarm`: `scale`. `pad.umbilicalTower`:
`crewArmHeight` 0 = no crew arm. Every model of every LOD and the lights of LC-1's 34 structures hash the same
before and after (out/scratch/fleet-pads/hashsite.ts).
