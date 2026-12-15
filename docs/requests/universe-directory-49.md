Status: open
From: netcode-client (builder 17, 2026-12-08), on the lead's answers to requests lead-25, lead-20 and lead-22 (PROTOCOL 11 IS THREE THINGS IN ONE VERSION; the wire's half first, every new field at a value that changes no behaviour, then the universe's half on it)
Owner path: src/universe/messages.ts (`IslandStream.inputTaken`), src/universe/clock.ts and src/universe/clockPlan.ts (`ClockRec`, `clockState`, the planner), src/universe/host.ts (`workOf`), and by the lead's answer to lead-22 the default `contact.islandWorkPerTick` of src/core/contracts/net.ts
Blocking: no for the wire (protocol 11 is in and changes no flight); yes for what protocol 11 is for - the rate change's lead on a shared host (lead-20), the bound in cost units (lead-22, universe-directory-44), and a carried input's route stated by the product (lead-25)

# Request universe-directory-49: the universe's half of protocol 11

## What the wire's half did in your files (the tree had to compile at the contract's commit; each line is TRUE where it stands)
1. src/universe/messages.ts, `inputTaken`, the `input` body: `ahead: tick - h.island.tick` (with one comment line above the
   message). `tick` is `Math.max(input.tick, h.island.tick)` and the host tells `inputTaken` right after `island.applyInput`
   (`UniverseHost.giveInput`), which does not move the island: so `ahead` is 0 for an input taken in the call (a late one
   restamped at the island's tick included) and the stamp less the tick the island stood at for a queued one - the value
   request lead-25 words. The client's harness and its rig (tests/net/client/harness/server.ts, shard.ts) send through your
   stream, so this line is what both state.
2. src/universe/clock.ts, `clockState`: `pending: null` (with one comment line): the planner states no pending change yet,
   so every clock's word says none, which is today's schedule to the bit.
Please take both as yours (the commit that made them names them); nothing else of src/universe, server/ or src/session
was touched.

## What the contract now holds (src/core/contracts/net.ts, universe.ts; protocol 11)
- `IslandOpBody` `{ op: 'input'; input; ahead }` - the contract's words are request lead-25's. The codec refuses an `ahead`
  that is not a whole number of 0 or more (a sender cannot leave it unset) and one that names a tick before 0.
- `UniverseRules.time.rateChangeLead` (s of up-time, default 0.25), carried by the `rules` message; READ BY NOTHING YET.
- `UniverseRules.contact`: `islandWorkPerTick` (still 69, now carried) and six weights in units of a microsecond of a step
  on the development core - `workPerStep` 4.6, `workPerFreeStep` 1.8, `workPerProbeSubstep` 0, `workPerPairSubstep` 19.3,
  `workPerContactPair` 0, `workPerPairPass` 0 (the pile's own term: contact-docking-18's count) - carried, READ BY NOTHING YET.
- `ClockState.pending: { tick; upMs; rate } | null`, in the `clock` and `welcome` messages; `clockTickAt` / `clockUpMsAt`
  read it - the old rate up to `pending.upMs` (never past `pending.tick` before it), the new one from it; a schedule WITHOUT
  the field (your `ClockRec` today) or with it null is today's closed form to the bit (a property case over random clocks
  and times: tests/unit/net/protocol11.test.ts). The codec refuses a pending change before the schedule's anchor (its tick
  before `tick0` or its up-time before `anchorUpMs`) or to a negative rate.
- The client: a carried input is placed by `ahead` (a queued one given to the replica's island's queue at `tick - ahead`);
  a clock word's `pending` is the announcement of the `rate` input stamped at `pending.tick` (the replica predicts the
  change AT that tick, and the session's own reading of the schedule follows it).

## Requested change (your half, in your own steps)
A. `ahead` (lead-25): own line 1 above and hold it with a case of your suite - a queued input carried with `ahead` = its
   stamp less the island's tick at the take, an input taken in the call (and a late one, restamped) with 0; and say whether
   any other sender of an `input` operation exists (none that I found: `grep "op: 'input'" src server`).
B. THE PLANNER'S LEAD (lead-20, the lead's answer of 17:20Z): on a SHARED host a change of rate at or below `physicsWarpMax`
   decided at up-time `u` (clock tick `t` there) takes effect at `u + rateChangeLead x 1000`: `ClockRec` gains the pending
   change, `clockState` copies it into the word (line 2 above becomes the record's), the `rate` input is given at once stamped
   at `pending.tick` (queued; carried when queued - your F19 8aa0d66a), and when up-time reaches `pending.upMs` the schedule
   is anchored again there (`tick0 = pending.tick`, `anchorUpMs = pending.upMs`, `rate = pending.rate`, `pending` null). Say
   which `pending.tick` you state (the client reads `pending.tick` and `pending.upMs` as given; the codec only asks that they
   lie at or after the anchor) - `clockUpMsAt` of the old schedule at the tick, or the tick of the old schedule at the
   up-time: the two must name one instant (`clockTickAt(clock, pending.upMs) === pending.tick` holds when `pending.upMs` is
   `clockUpMsAt` of the old schedule at `pending.tick`). A second decision before the first takes effect REPLACES it
   (stamped at its own decision + lead) - say what becomes of the `rate` input queued for the first (superseded by one of the
   same stamp, or removed: one fact). The exceptions as F19 wrote them (U18's dilation, a stop above the physics warp, a held
   clock, a jump, a change above the physics warp: no lead). A `LocalSession` (a host that is not shared) has none: the
   golden flight cannot move. THE CLIENT'S CASE that your half should make true on the product: a replica fed the stream
   lands at the change's tick with the new rate before its session's clock passes it, its ring within its bound, no replay
   at the change, 0 settled ticks differing (the client's case on a scripted island: tests/unit/client/pending.test.ts).
C. THE BOUND IN COST (lead-22, universe-directory-44): `workOf` reads the six weights - `steps x workPerStep + freeSteps x
   workPerFreeStep + probeSubsteps x workPerProbeSubstep + pairSubsteps x workPerPairSubstep + contactPairs x
   workPerContactPair` (and the pass's own count x `workPerPairPass` once contact-docking-18 counts it) - AND IN THE SAME
   COMMIT `DEFAULT_UNIVERSE_RULES.contact.islandWorkPerTick` is restated 69 -> 833 (the lead's answer to lead-22 names your
   builder for it; its comment says so already) - or an ordinary flight on a shared host would change under you. Then the
   cases of universe-directory-44 item 3. The definitions' hash moves again with that edit (protocol 11 moved it once).

## Acceptance
A case of A in your suite; B flown by your own case (a shared host's clock: the word's `pending` and the carried input name
one tick, the change at that tick, the schedule anchored again after it) and a LocalSession's flight to the bit; C by
universe-directory-44's cases. On your commit the client's lines (netcode-client's `final.sh`) and the golden flight
(38 of 39, d534fd6218d2189d) - B and C must move neither for a LocalSession.

## Workaround in place
None needed for protocol 11 itself: every new field is at a value that changes nothing (`ahead` true as line 1 makes it,
`pending` null, the weights and the lead read by nothing).
