Status: resolved (the contract and the fakes; two producers and the shell follow, see Resolution)
From: shell-menu (fifth builder, 2026-12-02: the three displays of protocol 5)
Owner path: src/core/contracts/session.ts (the lead's), and with it the producers of `ClientStores`: netcode-client (the `NetSession`, from `ShipsMessage.removed`), src/session (`LocalSession`: always empty), src/core/fakes (this package's: done, see below)
Blocking: no. My Ships is built and tested against the menu fixture, which states the list through the member below as an optional member of the SHELL's own session type until the contract has it.

## Problem
Protocol 5 tells a returning owner what the universe removed while the account had no session
(`ShipsMessage.removed?: RemovedShip[]`, request universe-directory-7, section 3: the craft, its vessel, the
owner's name of it, the vehicle, one of seven reasons and the wall time; no sentence). The message reaches the
gateway session and the wire, and stops there: `ClientStores` has `ships: Store<readonly ShipRecord[]>` and no
member for what was removed, so no screen can read it from a real session. universe-directory-7 left the store
member to the lead ("a store member `removedShips` on `ClientStores` would carry it (the lead's to add or not)").

## Evidence
- `src/core/contracts/session.ts` `ClientStores`: `ships` only. `src/net/session/client.ts` fills no store from
  a `ships` message yet (netcode-client's).
- `src/shell/types.ts` `ShellSession.removedShips?` (this package's stand-in), `src/shell/screensMore.ts`
  (My Ships: "Removed while you were away", newest first, each line worded from the reason and the date by
  `removedWords` of `src/shell/notices.ts`), `src/core/fakes/menuStores.ts` (`MenuFixture.removedShips`),
  `tests/browser/menu/flows.spec.ts` ("removed while away").

## Requested change
One member of `ClientStores`:

```ts
/**
 * What the universe removed of the account's craft while it had no session (`RemovedShip` of the wire;
 * `ShipsMessage.removed`), as the session received it: oldest first, at most `WIRE_CONSTANTS.removedShipsMax`.
 * Empty when nothing was removed, and always empty in a `LocalSession` (it has no absent owner). Stated once per
 * session (a resume states it again); the menu words each line from the reason and the wall time.
 */
removedShips: Store<readonly RemovedShip[]>;
```

Producers: the `NetSession` sets it from every `ships` message that carries `removed` (absent = keep what it
has; the gateway states it in the first `ships` of a session); `LocalSession` and `FakeSession` hold an empty
list. When it lands, `ShellSession.removedShips` goes and the shell reads `session.stores.removedShips`: a
two-line change in `src/shell/screensMore.ts` and `src/shell/types.ts`, and the fixture moves its store into
`stores`.

## What must not change
`ClientStores.ships` and `ShipRecord`; the wire's `RemovedShip`.

## Resolution (the lead's contract keeper, 2026-12-02)

Granted as asked, with one difference: THE MEMBER IS OPTIONAL FOR NOW.

- `ClientStores.removedShips?: Store<readonly RemovedShip[]>` (`src/core/contracts/session.ts`), with the doc
  comment: what it is, who fills it (the `NetSession` from every `ships` message that carries `removed`;
  the `LocalSession` from `Universe.removedWhileAway`), and that it is emptied when the session that was
  shown it ends. Optional because the two real producers are other builders' and do not state it yet; a
  required member would have broken their typecheck in the middle of their rounds. It becomes required when
  both fill it (the next tighten), and until then a reader takes an absent store for an empty list.
- The fakes state it: `FakeSession.stores.removedShips` (always empty) and the menu fixture's
  `stores.removedShips`, which is THE SAME STORE OBJECT as the fixture's `removedShips` beside `stores`.
- **For the shell's builder (not edited by me): `session.stores.removedShips` REPLACES the stand-in
  `ShellSession.removedShips`** (`src/shell/types.ts`, `src/shell/screensMore.ts`: read
  `session.stores.removedShips?.get() ?? []`). When the shell reads the member, the fixture's copy beside
  `stores` and its line in `tests/unit/fakes/menuStoresProtocol5.test.ts` go.
- **For netcode-client and session-switch**: fill the store as the doc comment says (`src/net/session/
  client.ts`; `src/session/local.ts` with `src/session/stores.ts`).
- **The second list, ships MOVED while away** (request universe-directory-9): not added. The wire's member
  is not committed yet (`git log -- src/core/contracts/net.ts` ends at 8cfc33db, protocol 5; the file
  carries its builder's uncommitted work). Next pass: `ClientStores.movedShips?`, the same shape and rules,
  once the wire's type is in a commit. DONE: the second pass below.

## Resolution, second pass (the lead's records agent, 2026-12-02): `ClientStores.movedShips`

The wire has `ShipsMessage.moved?: MovedShip[]` since protocol 6 (7813f491, request universe-directory-9), so
the twin is in:

- `ClientStores.movedShips?: Store<readonly MovedShip[]>` (`src/core/contracts/session.ts`), OPTIONAL as
  `removedShips` is and for the same reason; both become required in one tighten. Its doc comment: what the
  range moved of the account's craft while it had no session, oldest first, at most
  `WIRE_CONSTANTS.removedShipsMax`; NOTHING WAS REMOVED (every craft named is still in `ships`); filled by a
  `NetSession` from every `ships` message that carries `moved` (a message without it keeps what the store
  has) and by a `LocalSession` from `Universe.movedWhileAway` (which answers newest first: the store holds
  the wire's order, oldest first, none older than `expiry.accountRetention`, as `shipsOf` states it); emptied
  when the session that was shown it ends.
- The fakes state it: `FakeSession.stores.movedShips` (always empty); the menu fixture's `stores.movedShips`,
  which is THE SAME STORE OBJECT as the settable `MenuFixture.movedShips` beside `stores`
  (`movedShips.set(list)`, as a session sets it from a `ships` message); `MenuStoresOptions.moved`; and
  `menuMovedFixture(defs, nowWallMs)`: two ships of `menuShipsFixture`, oldest first ('Lander A' moved 57 m
  six days ago, 'Meridian 3' 212 m 31 hours ago).
- **THE LINE THE SHELL NEEDS (src/shell is not edited by me):** in My Ships (`src/shell/screensMore.ts`,
  beside `removedNow`):
  `const movedNow = (): MovedShip[] => [...(deps.lobby.stores.movedShips?.get() ?? [])].sort((a, b) => b.movedWallMs - a.movedWallMs);`
  (`newestFirst` of `notices.ts` is keyed on `removedWallMs`: it needs a twin or a key), each entry worded from `distance` and `movedWallMs` (universe-directory-9: "The range moved NAME 57 m to
  clear another craft (date)"; the server sends no sentence, and the name is a client's: shown as text, as a
  removed ship's is), under a heading of its own and NOT among "Removed while you were away": the craft is
  still a row of the ship list. The lab states a list with `createMenuFixture(defs, { moved:
  menuMovedFixture(defs, now) })`, a spec with `window.__shell.fixture.movedShips.set([...])`.
- **For netcode-client and session-switch**: fill the store as the doc comment says, beside `removedShips`
  (`src/net/session/client.ts`; `src/session/local.ts` with `src/session/stores.ts`).
- NOT EDITED, and whose: `tests/unit/fakes/menuStoresProtocol5.test.ts` has no line for the new store (the
  typecheck holds both fakes to the member: the fixture's `stores` is typed with every key of `ClientStores`
  required, `FakeStores` states it; a runtime check of both ran green from the lead's scratch,
  `out/scratch/lead-records-2/j3-check.ts`); the menu's builder adds the test with its screen. The stale
  sentence in `src/universe/universe.ts` (`movedWhileAway`: "No message of the wire carries it yet") is
  universe-directory's.
