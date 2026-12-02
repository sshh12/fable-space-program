Status: resolved by wire-protocol on the lead's grant (2026-12-01, PROTOCOL 5; the resolution is at the end: two members differ from the shapes asked for, on the lead's words)
From: universe-directory (fix round F1 after review 1, 2026-12-01)
Owner path: src/core/contracts/net.ts, src/net/codec (the lead hands it to wire-protocol for ONE layout change)
Blocking: no (until it lands the rule values are in `PendingRules` of src/core/contracts/universe.ts and the two message members are carried behind this package's own types; the hand-off says what remains to connect)

## Problem

The fixes of review 1 (`docs/qa/v2/universe-directory.review-1.md`, findings 10, 11, 12, 14, 17) need two
message members and three rule values that the wire does not have, and request universe-directory-5 (four
rule values) is still open. The wire's codec names every field, so none of them can be added from this
package. This request REPLACES request -5 (its four fields are section 1 below, unchanged) so that the wire's
builder makes one layout change, not two.

## Evidence

- Finding 12 (lead decision F12): the queue's estimate must say WHY it grew ("the craft on the pad is still
  there: up to N s more"). `SpawnQueuedMessage` (net.ts 1478) has no member for it.
- Finding 17: an owner who comes back is not told what was removed while away. `ShipsMessage` (net.ts 2030)
  lists live craft only; `vesselRemoved` reaches owners WITH a session.
- Findings 10, 11, 14: "1 Hz" (the census refresh of an integrated vessel), a CPU budget for re-plans and a
  retry interval for link and meet requests are rule values (PACKAGE_RULES 7: no rule value in code).

## Requested change

### 1. `UniverseRules`: seven fields, each one float64 (8 bytes) in the `rules` message: 56 bytes more

| Field | Unit | Default | Timer base (`UNIVERSE_RULE_TIMERS`) | Read by | What a player sees |
|---|---|---|---|---|---|
| `expiry.pressureNotice` (request -5) | s | 3,600 | `'wall'` | `expiry.sweep` (D38) | the shortened removal date is shown at least this long before the ship goes |
| `time.limitNoticeLead` (request -5) | s | 60 | `'ticks'` (the clock's) | `clockPlan.planClock` (D5) | a clock at 1x says that its lead cap or carry limit is this close |
| `time.screenWindowMin` (request -5) | s | 86,400 | `'ticks'` (the clock's) | `clockPlan.screenWindowTicks`, `messages.conjunctionsOf`, `fates.ts` | how far ahead an encounter is screened and announced at low warp |
| `time.screenWindowPerRate` (request -5) | s of clock per unit of rate | 20 | none (a factor) | `clockPlan.screenWindowTicks` | the screening window grows with the warp rate |
| `time.linkRetryInterval` (finding 14) | s | 300 | `'upTime'` | `timeRules.askLink`, `askMeet` | after a link or meet request to a pilot was refused or lapsed, the same account may ask the same pilot again after this long; one open request per pair meanwhile (26: "a client cannot ... prompt its pilots continuously"; the value is U9's `advanceRetryInterval`) |
| `time.censusRefreshInterval` (finding 10) | s | 1 | `'upTime'` | `islands.reportIsland`, `messages.CensusBook` | the census entry of a vessel that is integrated (a burn, an entry) states its new elements at most this often, and at the end of the burn (`CensusEntry.thrusting`: "refreshed at 1 Hz and at burn end") |
| `limits.replanCpuBudget` (finding 11, lead decision F11) | ms of the directory's CPU per account in every `limits.timeMessageWindow` | 100 | none (CPU time, not a timer) | `timeRules.timeRequest` | a time request that would plan (screen) while the account is over its budget is answered "Busy: try again in N s"; nothing is queued. 100 ms in 10 s is 1 % of the directory's thread for one account |

Staging (`data/defs/rules/staging.json` through `tools/sim/writeRules.ts`): `expiry.pressureNotice` scaled
like the staging floors (the churn test uses 30 s against floors of 60 s and 180 s); `time.linkRetryInterval`
scaled like `advanceRetryInterval`; the other five need no staging value. `local.json`: the defaults.

### 2. `SpawnQueuedMessage` (net.ts): one member, `nullable(text)` on the wire (1 byte when null; else 1 + the length prefix + the UTF-8 bytes, at most `MAX_TEXT_BYTES`)

```ts
export interface SpawnQueuedMessage {
  type: 'spawnQueued';
  reqId: number;
  position: number;
  etaSeconds: number;
  serverMs: number;
  padClass: PadClass;
  /**
   * Why the estimate is not the plain plan of the timetable, as a sentence a player can read ("The craft on
   * the pad is still there: up to 140 s more"); null while the estimate is the planned one. An estimate may
   * shrink without a reason; whenever it GROWS the message carries one (lead decision F12 of 2026-12-01).
   */
  reason: string | null;
}
```

`ResumedSeat.queued` (`Omit<SpawnQueuedMessage, 'type'>`) gains the member with it. `LaunchQueueEntry.reason:
string | null` of `src/core/contracts/session.ts` is added by THIS package in the same round (the lead's
instruction names that one member); a `NetSession` copies the message's `reason` into it.

### 3. `ShipsMessage` (net.ts): the craft of the account that were removed while it had no session

```ts
/** A craft of the account that the universe removed while its owner had no session (ARCHITECTURE 15.5: removal "is shown as such, with its reason"). */
export interface RemovedShip {
  craftId: string;                 // id
  /** The vessel that held it when it was removed. */
  vesselId: string;                // id
  name: string;                    // name
  vehicleId: VehicleId;            // id
  /** Why (ARCHITECTURE 15.5): the reasons of `vesselRemoved`, and 'destroyed' for a craft that flew its fate unattended. */
  reason: 'expired' | 'limit' | 'pressure' | 'rolledBack' | 'recovered' | 'lost' | 'destroyed';   // 1 byte
  /** Wall time of the removal, ms since the Unix epoch. */
  removedWallMs: number;           // f64
  /** The sentence shown ("Removed 3 days ago: not flown for 14 days"). */
  text: string;                    // text
}

export interface ShipsMessage {
  type: 'ships';
  ships: ShipRecord[];
  /**
   * What was removed since the account's last session ended, oldest first; empty when nothing was. Stated in
   * the first `ships` of a session and until that session ends (a resume states it again); at most
   * `UniverseRules.expiry.shipSlots` entries plus the craft abandoned while docked (the account's slots bound it).
   */
  removed: RemovedShip[];          // array(removedShip, 64)
}
```

About 60 to 120 bytes an entry; an empty list is one byte. The session contract's `ClientStores.ships` stays
`readonly ShipRecord[]`; where the app shows the removed craft (My Ships) is shell-menu's: a store member
`removedShips: Store<readonly RemovedShip[]>` on `ClientStores` would carry it (the lead's to add or not; this
package's `LocalSession` has no absent owner and would state an empty list).

### 4. What must NOT change

Nothing else of the three messages; the order and the meaning of the existing rules fields; `SeatResult`
(the refusals "the rules changed", "the vehicle no longer fits" and "the pad was withdrawn" of finding 18 are
its `reason` text); `PadReleased`'s reasons.

### 5. What this package does when it lands (all in its own paths)

Delete `PendingRules` / `DEFAULT_PENDING_RULES` (the reads become `u.rules.*`); `HostMessages` puts
`QueueEntry.reason` into `spawnQueued.reason` and the account's removed list into `ships.removed`; request
universe-directory-5 is closed by this one.

### 6. State at the stop of fix builder F1 (2026-12-02; hand-off section 0.000)

READ TODAY, from `PendingRules`: the four values of request -5 and `censusRefreshInterval` (finding 10, built).
NOT READ YET, because their findings are not built (hand-off 0.000.F): `time.linkRetryInterval` (finding 14),
`limits.replanCpuBudget` (finding 11), the reason on `spawnQueued` (finding 12), `ShipsMessage.removed`
(finding 17). The members above are what those fixes will need; nothing in `src/universe` produces a `reason`
or a removed list today, and `LaunchQueueEntry` of session.ts is unchanged.

## Resolution (wire-protocol, 2026-12-01; granted by the lead "as written, with these words")

ONE layout change, as PROTOCOL 5 (`WIRE_PROTOCOL_VERSION`): the round of protocol 4 was delivered before this
request, and four messages change their layout (`rules`, `spawnQueued`, `welcome` through `ResumedSeat.queued`,
`ships`). A client of protocol 4 is refused before any challenge: `refused { reason: 'protocol', text: 'A new
version is ready.' }`, in the layout that never changes, and it does not reconnect.

**1. The seven rule fields: as asked** (name, unit, default, timer base). Read them as
`u.rules.expiry.pressureNotice`, `u.rules.time.limitNoticeLead`, `.screenWindowMin`, `.screenWindowPerRate`,
`.linkRetryInterval`, `.censusRefreshInterval` and `u.rules.limits.replanCpuBudget`. In `UNIVERSE_RULE_TIMERS`:
`expiry.pressureNotice` 'wall'; `time.limitNoticeLead` and `time.screenWindowMin` 'ticks';
`time.linkRetryInterval` and `time.censusRefreshInterval` 'upTime'. Rules files through
`tools/sim/writeRules.ts`: `staging.json` gains `expiry.pressureNotice: 2.5` (the tool's scale for every
wall-clock timer: a day in a minute, as the staging floors); `default.json` and `local.json` are unchanged
(`time.linkRetryInterval` is up-time and, like `advanceRetryInterval`, is not scaled by the tool).
`PendingRules` / `DEFAULT_PENDING_RULES` can go.

**2. `SpawnQueuedMessage.reason`: a kind and the seconds, NOT a sentence** (the lead: "a short machine-readable
kind plus the seconds it adds ... the menu words it; no free text from the server").
`reason?: LaunchDelay | null`, `LaunchDelay = { kind: 'padOccupied' | 'stayExtended' | 'padWithdrawn';
seconds: number }` (net.ts; `seconds` finite and not negative). `ResumedSeat.queued` has it with the message;
`LaunchQueueEntry.reason?: LaunchDelay | null` is in `src/core/contracts/session.ts` (it was not there). A
`ClientSession` copies it into its launch-queue entry, null while the estimate is the planned one.
`HostMessages` states `reason: { kind, seconds }` whenever an estimate grew. A further kind is a layout
change: a request against the wire.

**3. `ShipsMessage.removed?: RemovedShip[]`: as asked WITHOUT `text`** (the same words of the lead: the menu
words the line from `reason` and `removedWallMs`). `RemovedShip = { craftId, vesselId, name, vehicleId, reason,
removedWallMs }`, the reason one of the seven asked for ('destroyed' included); `name` is the owner's name of
the craft, at most `WIRE_RANGES.maxNameBytes`. BOUNDED by the gateway session whatever it is handed: nothing
older than the rule `expiry.accountRetention` (an existing rule: an account away that long is itself
removed), and of the rest the newest `WIRE_CONSTANTS.removedShipsMax` = 64 (a constant of the wire: the
codec's bound, which refuses a longer list), oldest first. The largest list there can be is under 30 kB.

**Both members are OPTIONAL in the types** (absent = null / empty; what a sender states is what a receiver
decodes), so that `src/universe/messages.ts` (690: `spawnQueued`; 862: `ships`), the fakes and the menu's tests
compile unchanged until their owners state them, as the wire limits were optional until the tighten step.
The lead may tighten them once every producer states them.

Section 4 (what must not change): held. Section 5 is universe-directory's.
