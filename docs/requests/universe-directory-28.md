Status: IN PART (universe-directory F13, 2026-12-03): THE HOST'S HALF IS BUILT, THE SESSION'S IS contact-docking's BY THE LEAD'S WORD. The host follows `docked` and `undocked` before anybody is told of them (`UniverseHost.docked`, `.undocked`, switch `host.docks`; `holder.docked` / `holder.undocked` with the tick of the operation, so that the directory's rule of ids makes the island's id): the rows the two vessels had are tombstones that name the assembly, whose row holds their craft and the pilots of both; an undock reopens the row of a craft that leaves alone; each pilot goes with the piece `Island.seatOf` names (tests/universe/docking-rows.test.ts: the docking pilot's flight with the ferry as the base and with the ferry absorbed). THE READING WAS VERIFIED: the null of face 1 was the SESSION's (its active vessel stayed the emptied object) on top of rows that did not follow; with the seat's guard (1e4541f6) and the host's half the station flight still ends in `LocalSession` (local.ts:1029) until the session follows the `docked` event, and face 2 (the stale roster entry) is the session's too. WHAT THE SESSION NEEDS, WRITTEN AND FLOWN AND TAKEN OUT AGAIN: docs/requests/contact-docking-2.md, section 2 (with it the station flight ran to its end). ALSO THERE, section 1: after a dock that absorbed the pilot's ferry and an undock, THE ISLAND seats the pilot in the station's piece.
From: contact-docking (builder 5, 2026-12-03)
Owner path: src/universe/host.ts (what the host does with an island's report), src/session/local.ts (the roster and the pilot's vessel after it)
Blocking: yes for a docking flight in a session whenever the pilot's craft is the LIGHTER of the two (a ferry at a station), and for a second docking with a vessel that was docked and undocked before

## Problem
THE HOST DOES NOT FOLLOW A HARD DOCK. Docking inside one island is built in the island (docs/handoff/contact-docking.md
section 9.3): at a hard dock the island merges the two members into the BASE (the heavier; equal mass: the lower
id), the absorbed member is gone WITHOUT a departure, every seat of the absorbed vessel is a seat of the merged
one, and the advance reports ONE `docked` event (`vesselId` the merged vessel's id, `partId` / `otherPartId` the
two port keys, `absorbedVesselId`) and, with `recordOps`, the `merge` operation. Nothing in src/universe reads
that event (`grep -n "absorbedVesselId\|'docked'" src/universe/host.ts`: no line), so the directory's row of the
absorbed vessel stays as it was and the session's roster keeps its vessel object:

1. THE PILOT'S OWN VESSEL IS ABSORBED (a ferry of 11 t that docks to a station of 15 t): the session's `active`
   vessel is no member any more, `Presenter.focus()` returns null, and the step that follows the dock throws:
   `TypeError: Cannot read properties of null (reading 'bodyId')` at `PilotSeat.afterAdvance`
   (src/sim/view/seat.ts:173) from `LocalUniverseSession.afterAdvance` (src/session/local.ts:1179).
2. THE OTHER VESSEL IS ABSORBED (the pilot's craft is the base): the session flies on, with a stale row. After an
   UNDOCK the piece is a vessel of the same id again, and the roster then has two entries of that id: the emptied
   object of the absorbed vessel first, the new vessel second. `Presenter.vesselById` finds the first, which is no
   member: the reborn vessel can be selected as a target (`setTarget` answers ok) and the target is dropped again
   at the next advance ("a targeted vessel that is gone is no target", `PilotSeat.afterAdvance`).

## Evidence
`DOCK_TARGET=station npx vitest run tests/unit/docking/dockingPilot.test.ts -t "a ferry that starts docked"`: the
docking pilot (through the controls only) undocks a ferry from a station core, comes back, is captured, and the
step of the hard dock throws the TypeError of 1. The same file without `DOCK_TARGET` (the target is a port on an
avionics ring, 750 kg: the ferry is the base) is green through capture, hard dock and the second undock; its
pilot backs away from the port by the clock, without the target card, because of 2 (the roster after the second
undock: `t-dock-tandem[10] t-dock-tandem-2[0] t-dock-tandem-2[2]`, printed by
out/scratch/contact-docking/b5-dockpilot.ts).

## Requested change
On a `docked` event of an island's report (it is in `AdvanceReport.events`, stamped with the dock's tick; the
`merge` operation of the same tick has the base's id before the merge in `AppliedOp.vesselId`):
- the row of `absorbedVesselId` becomes a tombstone that names the merged vessel (`UniverseCore.entomb(rec, tick,
  mergedInto, null)`: its worldline ends at the dock's tick; targets, plans and census handles follow the lineage),
  its craft become craft of the merged vessel's row, and the pilots that were seated in it are seated in the
  merged vessel (the island has moved their seats already: `Island.seatOf`);
- the session takes the merged vessel as the pilot's when the pilot's own was absorbed (`active`, the view's
  focus), and its roster holds no vessel object that is no member, no far object and no departed vessel;
- an `undocked` event with `newVesselIds` reopens the row of a craft that leaves alone (ARCHITECTURE section 3:
  "a craft that leaves alone reopens its own row"), which the lineage above then makes possible.
ARCHITECTURE 7.5 has the transaction ("the directory makes that change, with the island checkpoint and the
journal up to the dock tick, in one transaction before the `docked` event is released").

## Workaround in place
The docking pilot's test flies against a target lighter than the ferry, and the pilot leaves the port by the
clock. Nothing in src/universe or src/session was changed for it.
