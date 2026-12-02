Status: open
From: universe-directory (fix builder F6 after review 2, 2026-12-02)
Owner path: src/core/contracts/net.ts, src/net/codec (wire-protocol: one optional member of `ShipsMessage`)
Blocking: no (the directory keeps the list and hands it out through `Universe.movedWhileAway`; nothing is sent)

## Problem

The lead's decision on the second review's finding N2: the later arrival of a U5 pair is decided by the COMMIT
ORDER ALONE, so the vessel the range moves to clearance at the timeout can be a ship whose owner is away (a
stranger who parked inside a parked ship after its owner; a ship echo-parked where a pilot is). Nothing is
removed, but an owner must be told that her ship is no longer where she left it, as she is told of a removal
(15.5: "shown as such"). A pilot aboard is told by the notice of the move. AN OWNER WITHOUT A SESSION IS TOLD BY
NO MESSAGE OF THE WIRE: `ShipsMessage` carries `removed` (request universe-directory-7) and nothing for a move.

## Evidence

`src/universe/claims.ts` `atTimeout` -> `UniverseCore.rangeMoved(rec, awayFromVesselId, distance)`: one entry
per craft of the moved vessel whose owner has no connected session, kept in `AccountRec.movedShips` (stored with
the account; bounded by `WIRE_CONSTANTS.removedShipsMax`; emptied when the session that was told ends, exactly as
`removedShips`). `Universe.movedWhileAway(accountId)` returns them newest first. Tests: tests/universe/
rules-u1-u5.test.ts ("the three seatings"), with the twin of `U5.movedList`.

Frequency: one entry per relocation of an absent owner's ship (a relocation needs 30 s of an overlap that did not
clear by itself): rare.

## Requested change

```ts
/** A craft of the account that the range moved clear of another craft while its owner had no session. */
export interface MovedShip {
  craftId: string;
  vesselId: string;
  name: string;
  vehicleId: VehicleId;
  /** The craft it was moved clear of, and how far, m. */
  awayFromVesselId: string;
  distance: number;
  /** Wall time of the move, ms since the Unix epoch. */
  movedWallMs: number;
}

export interface ShipsMessage {
  // ...
  /** What the range moved since the account's last session ended, oldest first; bounded as `removed` is. */
  moved?: MovedShip[];
}
```

`src/universe/records.ts` has the same shape as `MovedShip` (it would then be the contract's), and
`messages.shipsOf` would state `moved: u.movedWhileAway(accountId)` beside `removed`. The menu's line: "The range
moved NAME 57 m to clear another craft (date)".
