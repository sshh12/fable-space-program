# contact-docking: independent review 2

FIRST FORM, WRITTEN WHILE THE REVIEW IS STILL RUNNING (committed early because the account can be cut off without
warning). Everything below is measured by the reviewer's own probes unless it says "read"; sections marked PENDING are
not yet looked at. The final form replaces this one.

Reviewed state: commit `1cc68a64` (export `out/scratch/at-head/1cc68a64ed6c/tree`, made by `tools/dev/at-head.mjs`;
HEAD moved to `27dd471b` during the review: `git diff --stat 1cc68a64 27dd471b` touches `src/app/game.ts` and
`src/app/menu.ts` only, nothing of this package). Reviewer: independent, built nothing of it.

Probes and logs: `out/scratch/contact-docking-review-2/` (git-ignored). Every probe runs on the export through the gate:

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-review-2/vitest.config.ts <probe name>

`r1-probe-*.test.ts` are review 1's probes with two changes only: the path of the export they import the test scenes
from, and the directory they write to. `n-*.test.ts` are new. Each writes `<name>.out.txt` beside itself.

## PROVISIONAL VERDICT: NOT READY (three new majors of the fix round, below; the rest of the review is pending)

## What is established so far

### Review 1's findings, looked for again

| review 1 | state | by which probe | what I saw |
|---|---|---|---|
| [1] a destroyed part survives a joint break | CURED | `r1-probe-physics2` Q1 | at 30 and 40 m/s `ferry-a/sc-port` is "a part of: no member" after the step |
| [2] a second pair's damage on the wrong part | CURED | `r1-probe-physics2` Q1 | "destroyed together and by neither alone": none in four of five cases; in the fifth (both ferries at 30 m/s) the aft port, which A's own collision event names |
| [3] an undock under thrust flies through the station | CURED, with the stated limit confirmed | `n-nascent` V1 (15 flights with the levers worked), V2 | never through; the deepest any two parts stood in each other without a contact: 420.3 mm (the capsule in the core, 2.4 s after the undock) |
| [4] `outcomeLost` of an Armed member | CURED | `r1-probe-physics` P5 | the outcome is whole, 908 B, the replica took it, one hash |
| [7] the docking read-out behind the port and tail first | CURED | `r1-probe-readout` | 6 m behind: all six flags out; tail first reads 180 |
| [8] a part exactly at its tolerance | CURED | `r1-probe-physics` P1 | at 2.5 m/s nothing is destroyed; at 3 m/s the port |
| [5], [6] | PENDING | | |

### NEW 1. MAJOR - a pilot who stages while docked is left behind in the station; her capsule flies off with nobody at its helm

`n-nascent` V3. The Kestrel ferry docked at the Atoll's side port, its pilot at the helm of the assembly (helm craft
`visitor`). She presses the stage key twice: "Service module jettison", then "Drogues" (the stage that decouples the
apex cover her docking port stands on). After the second press:

    members a~station~...[15 parts; crafts station+visitor.sc-apex-cover; pilot pilot-a; helm craft station]
          | visitor[1 parts; crafts visitor; pilot null; helm craft visitor] | visitor~sc-capsule-adapter[7 parts ...]
    seat {"v":"a~station~...","c":"visitor"}

The capsule she sits in is the member `visitor`, pilot `null`. Her seat is in the station's vessel, she is that vessel's
pilot, and its helm is now THE STATION'S craft: her throttle (still open from before the stage) moves the station (the
two members part at 1.8 m/s and are at 9 to 19 m/s three to nine seconds later). An undock re-seats every pilot in her
own craft (`IslandImpl.reseat`); a stage action that separates the helm's craft from an assembly by a decoupler does not
(`IslandImpl.command`, `case 'stage'`: `reseat` runs only when the events hold an `undocked`).
Expected (ARCHITECTURE 7.5): "Staging while docked separates the pieces physically; each departing piece is a new
craft"; a pilot stays with her craft (the lead's rule of 2026-12-03).

### NEW 2. MAJOR - a pilot who is not at the helm cannot undock her own craft; no host passes the helm

`n-sovereignty` S2, S3. Two ferries at one station nobody is aboard: the first to dock holds the helm. The second
pilot's `undock` of her own port, `armPort` of her own port, `stage` and `abort` are each refused 'Not at the helm'.
She leaves only after the first pilot has undocked. With the station flown by its owner the same holds for both
visitors. The helm passes by the host's `helm` input, and no host sends one (`grep "kind: 'helm'"` over `src` and
`server` of the export: the type's declaration only). Expected (ARCHITECTURE 7.5): "Each owner's commands for their own
craft are always accepted: fire their own stage stack, abort, arm and release their own ports"; "A passenger who does
not want to come along undocks, which is always possible."

### NEW 3. MAJOR - `stage`, `abort` and `controlPoint` act on the vessel's helm craft, not on the craft the seat sits in

`n-sovereignty` S2, S2b. The cure of craft sovereignty (c5b034cf) guards `armPort` and `undock`. The other commands
that name a craft read `vessel.helm.craft`, which stays the previous holder's craft when the helm passes (a) by the
host's `helm` input without a craft - exactly how `tests/unit/docking/sovereignty.test.ts:65` passes it - or (b) by a
`seat` input onto a helm its holder left. In both, the visitor's stage command fired the station's own stage:

    S2b stacks before: station: next stage 3/4 "Module separation"; a-ferry: next stage 4/7 "Service module jettison"
    S2b ANN stage -> ok events stageFired[Module separation],decoupled

and `controlPoint` accepted the station's core and refused her own capsule ('No such part on this craft'). NEW 1 is a
third way into the same state (the pilot left at the helm of the station's craft).

## PENDING

The step schedule (c), the replicated form (d), the bytes of versions 1 to 3 (b), `protect` (g), the docking pilot (f),
finding [5]'s cost (3), the hard landing of request contact-docking-7 (4), the tests themselves (6).

## The golden flight

`node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=1cc68a64 -- npm run -s test:mission`, once,
on the export of 1cc68a64 (log `mission-1cc68a64.log`): 38 of 39 in 137.6 s. The one red is
`tests/mission/full-mission.test.ts:526`, the tile-identity line (earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`
flown; `f5e6ef420bda7cea`, `597c5d666b132450` recorded). It stands after lines 524 and 525, which hold the step count
and the state hash against `tests/mission/golden.json` (596915 steps, `d534fd6218d2189d`) and passed.
