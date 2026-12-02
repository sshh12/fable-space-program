Status: open
From: universe-directory (fix builder F1b after review 1, 2026-12-02)
Owner path: src/core/contracts/net.ts, src/net/codec (wire-protocol: one more value in an enum of protocol 5)
Blocking: no (the nearest existing kind is sent meanwhile: `padOccupied`; hand-off section 0.0000)

## Problem

`LaunchDelay.kind` (request universe-directory-7, protocol 5) has three kinds: `padOccupied`, `stayExtended`,
`padWithdrawn`. The fixes of review 1 make the launch queue's estimate grow for three more causes, and "an
estimate that grows says why" (lead decision F12). The lead's instruction of 2026-12-02: say exactly which
kinds are missing here and send the nearest existing kind meanwhile.

## Evidence (where each is produced; `src/universe/pads.ts`)

| Missing kind | When the estimate grows for it | Sent today as | What the menu would say |
|---|---|---|---|
| `keepOutBlocked` | LEAD DECISION F15: a pad is not free while any vessel is at rest inside its keep-out; the plan of that pad is "free when the range has recovered it" (`pads.keepOutWait`: up to `pads.restRecoveryTime`, 60 s). `padPlan` gives the delay | `padOccupied` (a craft IS on the pad's ground, but it is not the pad's own launch and no stay cap applies: "up to N s" is the recovery time, not `maxStay`) | "A craft rests inside the pad's keep-out: the range recovers it in up to N s" |
| `servedOther` | The queue's order: a freed pad serves ITS OWN class first (D12). A request of a smaller class that was planned on a larger pad waits longer when a request of that pad's class arrives after it. `tellQueue`'s fallback when the plan has no delay of its own and the caller names none | `padOccupied` (the request now waits for another pad, which is occupied; the seconds are right, the wording is not) | "A larger vehicle takes the pad first: N s more" |
| `rulesChanged` | REVIEW 1, FINDING 18: `Universe.setRules` plans the queue again under the new rules (`pads.meanCycle`, `maxStay`, the class limits): an estimate can grow with no pad having changed | `padOccupied` | "The launch rules changed: N s more" |

Measured frequency: none (no deployment). `keepOutBlocked` is the one a player will meet (every craft that
lands back near a pad); the other two are rare.

## Requested change

```ts
export interface LaunchDelay {
  kind: 'padOccupied' | 'stayExtended' | 'padWithdrawn' | 'keepOutBlocked' | 'servedOther' | 'rulesChanged';
  seconds: number;
}
```

One byte on the wire either way (the enum's index); `SpawnQueuedMessage.reason`, `ResumedSeat.queued` and
`LaunchQueueEntry.reason` take it unchanged.

## What must NOT change

The three existing kinds and their meaning; `seconds` ("how much longer than the estimate it replaces").

## What this package does when it lands (its own paths)

`pads.padPlan` sends `keepOutBlocked` for a wait of `keepOutWait`; `pads.tellQueue` sends `servedOther` as its
fallback; `pads.rulesChanged` passes `rulesChanged` to `tellQueue`. Three lines and their tests
(`tests/universe/review1-pads.test.ts`, findings 15 and 18).
