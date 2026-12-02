Status: resolved (2026-12-02, by universe-directory's fix builder F7, on the lead's leave to add this one optional member to the wire: see RESOLUTION at the end)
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

## RESOLUTION (universe-directory F7, 2026-12-02)

Built as requested, in the wire's own files by the lead's leave for exactly this member:

- `src/core/contracts/net.ts`: `MovedShip` (the shape above) and `ShipsMessage.moved?: MovedShip[]` (optional, as
  `removed` is: absent means none). **`WIRE_PROTOCOL_VERSION` is 6**: the wire's own rule (its hand-off, 0.10: "a
  version is one delivered round"; protocol 5 was delivered at 8cfc33db) makes a layout change of `ships` after
  that a new version. A client of protocol 5 is told `refused { reason: 'protocol' }` as any older one is.
- `src/net/codec/common.ts` `movedShip` (four ids, the owner's name at most `WIRE_RANGES.maxNameBytes`, the
  distance a finite float64 that is not negative, the wall time) and `src/net/codec/messages.ts`: `ships` carries
  `moved: opt(array(movedShip, WIRE_CONSTANTS.removedShipsMax))` after `removed`: one presence byte when absent.
  The codec refuses a list of more than 64.
- WHO BOUNDS IT: the SENDER. The gateway session bounds `removed` (`ServerSession.boundRemoved`); it was not
  touched (not in the leave). `messages.shipsOf` states the list oldest first, none older than
  `expiry.accountRetention` on the wall clock, and the directory keeps the newest 64 of an account
  (`UniverseCore.rangeMoved`). If the wire's owner wants the session to bound `moved` as it bounds `removed`, it
  is three lines beside `boundRemoved`.
- `src/universe/records.ts`: `MovedShip` is the contract's type. `src/universe/messages.ts` `shipsOf` states
  `moved` (switch `U5.movedTold`).
- Recorded: the nine transcripts (`npx tsx tests/unit/net/transcripts/record.ts`: they carry the protocol number;
  20 lines changed). No fixture holds a `ships` message: the `.fspw` files are unchanged.
- Test: `tests/universe/clearing.test.ts`, "the owner of a ship the range moved while he was away is told by the
  wire" (real islands; the message through `encodeFrame` and `decodeFrame`; stated until the session ends; none
  older than the retention), with the twin of `U5.movedTold`. The codec's own random round trip of every message
  type covers the new member (`src/net`).
- NOT BUILT, and whose it is: the menu's line and a store member such as `ClientStores.movedShips` (shell-menu,
  the lead's session contract); `NetSession` copying `ships.moved` to it (netcode-client).
