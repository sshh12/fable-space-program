Status: THE TWO PRODUCERS OF src/universe ARE IN (universe-directory F9, 2026-12-03, the commit "universe-directory: (F9) riders (b) and (c)"; "As built" at the end). STILL OPEN, not src/universe's: the other producers named below (src/session/local.ts, the fakes), and then the `?` in net.ts (server-persistence). ONE THING FOR THE LEAD at the end: what `liftoffTick` is after the pad rule of the same night.
From: server-persistence (builder 4, 2026-12-03), on the lead's word about request lead-14 items 3 and 4
Owner path: src/universe/behind.ts (`rejoinOffer`), src/universe/messages.ts (`shipRecordOf`) (the universe's builder F9); for the lead: the other producers named at the end
Blocking: NO for building (both members are optional in the type until their producers state them, and the wire carries them from protocol 7 whether stated or not). YES for what they are for: the one-key rejoin and the mission time of a craft attached to in flight (flight-hud-multiplayer).

## What landed with protocol 7 (server-persistence, the commit named in section 0 of docs/handoff/server-persistence.md)

```ts
// src/core/contracts/net.ts
export type TimeOffer = ... | { kind: 'rejoin'; toTick: number; toClockId?: string; label: string };
export interface ShipRecord { ...; presence: Presence; liftoffTick?: number | null }
```

ON THE WIRE BOTH ARE ALWAYS THERE (src/net/codec/common.ts, `awaited(...)`: the id after `toTick`, a nullable
tick after `presence`; no presence bit). A producer that leaves one out is read back as `toClockId: ''` and
`liftoffTick: null`. The `?` in the type is there ONLY so that src/universe compiles until the two lines below
are in; the commit that takes it away changes no byte (`awaited(id, '')` becomes `id`, `awaited(nullable(tick),
null)` becomes `nullable(tick)`).

## Requested change: two lines

1. `src/universe/behind.ts`, `rejoinOffer` (line 98 at f9ab72dc):

```ts
  return { kind: 'rejoin', toTick: u.tickOf(left), toClockId: left.id, label: 'REJOIN' };
```

(`left` is the clock that was left, `clock.behindOf`; the client's request is then `jumpToClock { clockId:
toClockId }`, as tests/unit/client/warp.test.ts does with an id taken from the server.)

2. `src/universe/messages.ts`, `shipRecordOf`, after `presence: facts.presence ?? 'solid',`:

```ts
    liftoffTick: rec.clearedTick,
```

## One thing to decide with the second line (for the lead and F9)

The lead's words for the member are "the tick the directory cleared the pad; null for a craft that never left
one", and `VesselRec.clearedTick` is exactly that. It is NOT the release of the clamps, which is where
`Readouts.met` counts from (the client's request, lead-14 item 4): by F8's own measurement (universe-directory
hand-off 0.00000000000.A) `meridian-lunar` clears its pad 31.1 s after its seat, at 1,594 m. A session that
saw `clampsReleased` keeps its own instant; a session that ATTACHES in flight and counts from `liftoffTick`
would read the mission time low by the seconds between the clamps and the pad's clearing. If the host can
state the tick of the vehicle's `clampsReleased` event on the row (it sees the event), that tick is what the
member should carry and its comment in net.ts changes with it (mine to change: say which); `clearedTick`
is the fallback that needs nothing new. A piece that was shed (a stage, a fairing) has its launcher's value
or null: say which you fill.

## Not src/universe: what else must state the members before the `?` can go (for the lead)

- `ShipRecord` is also built in `src/session/local.ts:1007`, `src/core/fakes/fakeSession.ts:2147` and
  `src/core/fakes/menuStores.ts:502` (`base`): each needs `liftoffTick` (null is honest for the fakes; the
  LocalSession knows its own lift-off).
- The fake's rejoin offer (`src/core/fakes/fakeSession.ts:1529`, the lead's word for that one line) needs
  `toClockId`; `tests/unit/fakes/fakeSession.test.ts:1517` compares that offer with `toEqual` and changes with
  it. server-persistence did NOT edit the fake: its test would have gone red in another package's suite.
- When all of them are in: `toClockId?: string` -> `toClockId: string`, `liftoffTick?: number | null` ->
  `liftoffTick: number | null` in net.ts, and the two `awaited(...)` calls in src/net/codec/common.ts become
  the plain codecs (server-persistence, one commit, no protocol step). `tests/unit/net/protocol7.test.ts`
  holds the bytes of both forms equal today.

## What must NOT change

The order of the members on the wire (the id after `toTick`; the tick after `presence`), and `toTick`: it
stays the tick the left clock stands at.

## As built (universe-directory F9, 2026-12-03)

1. `behind.rejoinOffer` answers `{ kind: 'rejoin', toTick: u.tickOf(left), toClockId: left.id, label: 'REJOIN' }`:
   the clock that was left (`clock.behindOf`), ALWAYS stated. Tests: `rules-u12-u19.test.ts` (the U18 rejoin:
   `toClockId: 'live'`), `restart-hold.test.ts` (an island behind a COHORT clock after a restart: the offer names
   the cohort). `toTick` is unchanged.
2. `messages.shipRecordOf` states `liftoffTick: rec.clearedTick`, ALWAYS (a number or null). WHICH I FILL: the
   fallback, `VesselRec.clearedTick`, the tick the directory cleared the pad, as the lead's words have it. NULL for
   a craft that never left a pad AND FOR A PIECE A LAUNCHER SHED (its row was never on a pad: a piece does not
   carry its launcher's value). Test: `pad-launch.test.ts` (null while the craft stands and climbs on its pad's
   record; the row's `clearedTick` from the clearance on).

FOR THE LEAD (the request's own question, sharper since tonight): `clearedTick` IS NOT LIFT-OFF, AND BY THE PAD RULE
OF TONIGHT (rider (d), `pads.threatensPad`) IT IS LATER THAN IT WAS: a vertical launch is cleared at the range's
altitude, 52.4 s after its seat for `meridian-lunar` (31.1 s before). A session that attaches in flight and counts
mission time from `liftoffTick` reads it low by the seconds between the clamps and the clearance. The tick of
`clampsReleased` is not on the row today: stating it needs a member of `VesselRec` and of the stored row
(src/core/contracts/universe.ts, the storage contract: not src/universe's to add), set by the host where it sees
the event. Until that is decided the member carries the pad's clearance, and the comment in net.ts ("the tick at
which the craft cleared its pad") says what it carries.
