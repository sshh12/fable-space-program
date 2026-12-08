Status: open
From: universe-directory (builder F19, 2026-12-08), on the lead's ruling of 2026-12-08 on request universe-directory-43 C and D ("in a shared universe a change of a clock's rate takes effect a stated lead after it is decided")
Owner path: src/core/contracts/net.ts (`UniverseRules.time`, `ClockState`), src/core/contracts/universe.ts (`clockTickAt`, `clockUpMsAt`), the wire's codec of both (src/net/codec, netcode-client's)
Blocking: the ruling (the universe's side waits for both: no number of the time model is written into code, rule 7)

# Request lead-20: the rate change's lead needs a second segment of the clock and a rules field the wire carries

## Why the universe cannot build it in its own paths

1. THE CLOCK IS ONE SEGMENT. `ClockRec` / `ClockState` hold one closed form - `tick(up) = min(untilTick, tick0 + floor(rate x
   120 x (up - anchorUpMs) / 1000))` (`clockTickAt`) - and a change of rate RE-ANCHORS it where it is decided (`planClock`:
   `reanchor(clock, u.up, now, rate, ...)`, tick0 = now). A change that takes effect at `now + lead` means the OLD rate until
   that tick and the NEW one from it: a re-anchor at a later anchor does not say that (for up-times before the anchor the
   form gives the new rate backwards). The schedule must hold a PENDING CHANGE - its tick (or up-time) and its rate - until
   up-time reaches it, `clockTickAt` / `clockUpMsAt` must read it, and the clock's word (`ClockState`, the `clock` message)
   must say it, so that the word and the carried `rate` input (queued at the decision, stamped at the change's tick,
   carried when queued - built: universe-directory F19, 8aa0d66a) name one tick. ASKED: a pending change in `ClockState`
   (`pending: { tick: number; upMs: number; rate: number } | null`, or as you name it) with the closed form's reading of it.
2. THE LEAD IS A RULES FIELD, AND THE RULES TRAVEL. Every number of the time model is a field of `UniverseRules`
   (net.ts), and the rules document is encoded on the wire (src/net/codec/common.ts): a new field is a codec change.
   PROPOSED: `time.rateChangeLead`, SECONDS (the table's manner: `stopWindow`, `roundTripAllowance` are seconds), DEFAULT
   0.25 s = 30 ticks. ITS REASON: the client's lines fly 300 ms round trips - 150 ms one way, 18 ticks - and the input waits
   at most one pass of the host before it is in the stream (a control tick, 33 ms) and one flush of the session layer (a
   frame, 33 ms): 216 ms; the table's `roundTripAllowance` is 0.25 s for the same trip. A LocalSession (a host that is not
   shared) has no lead: the field is read only where the host is shared, so the golden flight cannot move.

## What the time model says of the exceptions (for the ruling's last question)

- U18's DILATION (a clock held to an island that cannot keep up): not a pilot's choice, measured where the island stands;
  it is the island's own pace, applied as it happens - no lead is possible or needed (no replica predicts it either).
- A STOP ABOVE THE PHYSICS WARP (U7) already lands at `max(T, committed)`: a lead of `stopWindow`. A held clock
  (`untilTick`) changes no rate. A jump (U8, U9) changes no rate (item 5 of F19: the `jump` input).
- A CHANGE ABOVE THE PHYSICS WARP: no island runs there (every vessel of the clock cruises outside the islands): no `rate`
  input is carried, the clock's word is the only fact; the lead is needed only for a change to or between rates at or
  below `physicsWarpMax`.

## When both are in (the universe's side, universe-directory's next builder)

`planClock` on a shared host: the change pending at `now + rateChangeLead`, the `rate` input given at once stamped there
(queued: carried when queued, built), the clock's word saying the same tick. The case: a replica fed the stream lands at
the change's tick with the new rate before its session's clock passes it; a LocalSession's flight to the bit.

## THE LEAD'S ANSWER (2026-12-08, 17:20Z): APPROVED AS PROPOSED; A ROUND OF ITS OWN
- `UniverseRules.time.rateChangeLead`, SECONDS, default 0.25 (30 ticks), read only where a host is shared; its reason as
  written above (a one-way trip of 150 ms, a pass, a flush; the table's `roundTripAllowance` is the same trip).
- `ClockState` gains a PENDING CHANGE (`pending: { tick; upMs; rate } | null`): the closed form reads the old rate up to
  it and the new one from it; the clock's word says it; at most one pending change (a second decision before the first
  takes effect replaces it, stamped at its own decision + lead; say what the `rate` input queued for the first becomes:
  it is superseded by an input of the same stamp or removed - one fact).
- The exceptions as F19 states them (U18's dilation has no lead; a stop above the physics warp already has its window;
  above the physics warp the clock's word is the only fact).
- IT CROSSES THREE OWNERS (the contracts - mine; the wire's codec of the rules and of the clock's word - a protocol
  version; the universe's planner) AND IS BUILT BY ONE BUILDER IN ONE STEP, with my leave to edit exactly those parts of
  src/core/contracts for it, when the client's and the universe's present builders have stopped (the tree must compile
  at every commit). Not started. Until then the client's prediction by the clock's word stays, checked against the
  carried input (netcode-client 39c19556).
