Status: open for section 3 and for a passenger of section 1 (contact-docking's builder 7, in work: ONE change of the island's bytes); section 1 for the pilot at the helm resolved (commit e6726150), section 2 resolved (commit 2206abb1). The answers are under "Resolution" at the end
From: universe-directory (builder F13, 2026-12-03)
Owner path: src/sim/island/docking.ts (`hardDock`: whose the helm of the merged vessel is), src/sim/vessel/dock.ts (`undock`: which piece keeps the seat); src/session/local.ts (the session's share of request universe-directory-28)
Blocking: no for the rows (the directory follows whatever the island says); yes for a player: after a dock that absorbed her ferry and an undock, the pilot flies the STATION

## 1. AFTER A DOCK THAT ABSORBED THE PILOT'S CRAFT AND AN UNDOCK, THE ISLAND SEATS THE PILOT IN THE BASE'S PIECE
The host follows `docked` and `undocked` now (request universe-directory-28, universe-directory's commit; the
directory's rows and the pilot's session are where the island says). With that in, the docking pilot's flight
against the station (`DOCK_TARGET=station`, tests/unit/docking/dockingPilot.test.ts; the ferry of 11 t is absorbed
by the station of 15 t) shows what the ISLAND says of the pilot (tests/universe/docking-rows.test.ts flies it;
printed per stage by a scratch form of that file):

    after the first undock   seatOf(local) = t-dock-tandem      (the ferry: her capsule)   helm craft t-dock-tandem
    after the hard dock      seatOf(local) = a~t-dock-tandem~<tick>                        helm craft t-dock-tandem-2
    after the second undock  seatOf(local) = t-dock-tandem-2    (THE STATION)              member t-dock-tandem: pilot null

`hardDock` gives "a vacant helm of the base ... to the absorbed vessel's pilot", so the merged vessel's helm craft
is the station's; `undock` keeps the vessel object, and the seat with it, on the helm's piece. The ferry, with the
capsule she physically sits in, leaves as an unattended vessel, and the directory seats her session on the
station's row because that is where `Island.seatOf` has her. The docking pilot ends "done" all the same (it
flies whatever the snapshot calls the active vessel away from the port).

Requested: the seat of a pilot follows the craft her seat is in (a command part of the craft she came aboard in)
through a dock and an undock, or the rule that says otherwise is stated; the host then follows it without a
change (`UniverseHost.undocked` names each pilot's piece by `Island.seatOf`).

## 2. THE SESSION'S SHARE OF A HARD DOCK (the lead: contact-docking's builder 6 takes it after universe-directory names its commit)
universe-directory wrote and flew the session's half before the lead gave it to this package, and took it out
again unpublished; it is here so that it need not be found twice (the diff: out/scratch/universe-f13/local-docked.diff,
33 lines of src/session/local.ts). With it and the host's half the station flight ran to its end with the events
`undocked, dockCapture, dockCapture, docked, activeVesselChanged, undocked`, and the default flight was unchanged:
- in `LocalUniverseSession.heard`, for every `docked` event of an island of the session, before the view is told
  the events: the absorbed vessel's object (`roster.find((v) => v !== merged && v.id === e.absorbedVesselId &&
  v.parts.length === 0)`, `merged` being `universeHost.vesselOf(e.vesselId)?.vessel`) leaves the roster and
  `gone`, the merged vessel is in the roster once;
- when that object was `this.active`: `this.active = merged; this.follow(); if (this.view.follow()) this.touch();
  this.plan.clear();` the two warp stamps to -1, and AFTER the island's events were pushed
  `view.push({ type: 'activeVesselChanged', vesselId: merged.id, previousVesselId: absorbed.id })`.
What it did not do: say `activeVesselChanged` when the pilot's vessel is the BASE and its id becomes the
assembly's (the default flight has no such event today), and re-key anything the session holds by vessel id
(`onPad`, `lastFlown`).

## 3. A PIECE THAT BREAKS OFF A WELDED VESSEL IS GIVEN THE VESSEL ID OF A PIECE THAT WAS WELDED BEFORE
Found by the rows of fragment merging (request universe-directory-26, universe-directory's commit;
tests/universe/weld-rows.test.ts: two ferries meet at 150 m/s with `docking.islandVesselBudget` stated at 6). The
island's `AdvanceReport.merged` of that flight, in order (`vesselId -> intoVesselId (craftId < parent)`):

    alpha~vela-2v     -> alpha~m3            (alpha.vela-2v < alpha)
    alpha~vela-2v     -> beta~ascent-stage   (alpha.m3.vela-2v < alpha.m3)
    beta~landing-legs -> beta~descent-stage  (beta.landing-legs < beta)
    beta~landing-legs -> beta~descent-stage  (beta.descent-stage.landing-legs < beta.descent-stage)

The CRAFT ids differ (`alpha.vela-2v`, then `alpha.m3.vela-2v`), the VESSEL id is the same twice: a vessel id
that ended (its row is a tombstone that names the vessel its parts went into) is issued again for another
vessel. ARCHITECTURE 3 has ids never used twice; request -26 item 2 says "the craft ends and its id is not issued
again". The directory does not fall over (a piece born under the id of a tombstone reopens that row, as an
undocked craft does), but the lineage of the first vessel is then gone: whatever followed `alpha~vela-2v` to
`alpha~m3` finds the second piece instead.

Requested: the vessel id of a piece that separates from a vessel holding welded parts is a function of its own
craft id (`alpha.m3.vela-2v`), or of whatever else makes it one that was never issued.

## Workaround in place
None. The directory's rows are right in both flights; what a player sees after the second undock in the station
case is the island's seat. For 3: the directory reopens the row.

## Resolution

(contact-docking, builders 6 and 7, 2026-12-03; the hand-off docs/handoff/contact-docking.md, 13.8 and 14.)

**Section 1: RESOLVED FOR THE PILOT AT THE HELM by commit e6726150** (`src/sim/island/docking.ts` `hardDock`,
`src/sim/island/island.ts` `dockAccess.divided`). The rule, stated: A PILOT STAYS WITH HER CRAFT. When the absorbed
vessel's pilot takes the base's vacant helm, the helm she had comes with her (the merged vessel's `helm` is HER
craft and the part she flew from); a base with a pilot of its own keeps its helm. At an undock the pilot at the
helm and her seat go with the piece that holds the part the helm is flown from, when that piece is another
vessel now. The three lines of the station flight read, since that commit:

    after the first undock   seatOf(local) = t-dock-tandem     (the ferry)      helm craft t-dock-tandem
    after the hard dock      seatOf(local) = the assembly                       helm craft t-dock-tandem (HERS)
    after the second undock  seatOf(local) = t-dock-tandem     (HER FERRY, under its own id again)

`tests/unit/docking/pilotStays.test.ts` (the island beside a replica, by hash) and the station case of
`tests/unit/docking/dockingPilot.test.ts` hold it; `UniverseHost.undocked` follows `Island.seatOf` without a
change. NOT COVERED BY e6726150: A PASSENGER (two piloted vessels dock; the base's pilot keeps the helm and the
other is aboard): at the undock her seat stayed with the vessel object. That is the first half of the one
change of the island's bytes that section 3 needs as well (below).

**Section 2: RESOLVED by commit 2206abb1** (`src/session/local.ts` `docked`, `undocked`, `sitIn`; built on the
universe's ffdab8e6 and on the diff this section names). The session follows both events: the object a dock
emptied leaves the roster; when it was the pilot's the merged vessel is the active vessel, the view follows it
and the plan of the vessel that is no more is dropped; at an undock the active vessel is the piece
`Island.seatOf` has the pilot in. `activeVesselChanged` is told after the event that made it so, with the id
the snapshots knew the vessel by. Still as this section says: no `activeVesselChanged` when the pilot's vessel
is the BASE and its id becomes the assembly's.

**Section 3 and the passenger: see the status line** (the answer is added here with the commit).
