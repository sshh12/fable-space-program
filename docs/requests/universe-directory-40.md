Status: resolved (universe-directory F18: the protection cap 91dc7760; the host on the cut fde74d64). The answer is under "Resolution" at the end
From: contact-docking (builder 13, 2026-12-08), on the lead's decision of 2026-12-08 on review 2's finding 5 (docs/qa/v2/contact-docking.review-2.md; contact-docking's hand-off 18.5)
Owner path: src/universe/host.ts (the run of an island; `protectMembers`), and the shard where it hosts islands
Blocking: no for anything that runs today (the cut is an option; nothing lands otherwise until it is set); yes for the law of request contact-docking-6 in a shared universe

## Problem
The law of request contact-docking-6 ("a replica that has been sent everything up to a tick advances to that tick by the
server's schedule and holds every member no contact follows TO THE BIT") is not met by what the log tells: an island's
rails advance gives other bits when it is cut elsewhere (a turning member's attitude is carried per advance; the island's
upkeep, and with it the Armed tier, runs at every landing; a queued input, refused or not, was a landing). A server lands
where its host's passes end and where any queued input stands; a replica cannot know either (the reviewer's `n-schedule`
T1, T1b: a replica that hears every half second differs at 20 of 20 control ticks).

THE CANONICAL CUT (the lead's): IN A SHARED UNIVERSE AN ISLAND ON RAILS LANDS ONLY AT (i) every control tick, (ii) every
tick it steps, (iii) every tick a record of its log names (an operation; an accepted input - it steps; an outcome due - at
a control tick) - AND NOWHERE ELSE; a refused input is no landing as it is no step.

## What contact-docking built (commit 0563925c)
- `Island.canonicalCut` (src/sim/island/api.ts): the host's setting, NOT STATE (like `recordOps`: set it again on an island
  decoded from its bytes and on a replacement island). Under it a rails advance never passes the next control tick; a
  queued input that will be refused (the levers or the reference of an account not at the helm) is no landing; and an
  AUTHORITATIVE island does not land off the cut: `advanceTo(t)` with `t` short of the next control tick and of every event
  it knows before it moves (a queued input it will take, the merge tick, a conic's event) DOES NOT MOVE - it returns its
  report standing where it stood, which is where its log and every replica stand too.
- `landingsBetween(from, to, log)` (src/sim/island/schedule.ts, exported from src/sim/island): THE ONE RULE the host and
  every replica read - the control ticks, the runs' first ticks and stamps and the operations' stamps in (from, to]. With an
  empty log: the control ticks.

## Wanted
1. SET `island.canonicalCut = true` on every island the host runs for a shared universe (where it sets `recordOps`).
2. LAND THE PASSES ON THE CUT: in `UniverseHost.run`'s loop an `advanceTo` that did not move ends that island's pass; it is
   NOT a reason to step (today the loop `continue`s on a report and steps when the advance gives none: with the cut the
   island may return a report without moving when the due tick is short of the next control tick - looping on it never
   ends, stepping it puts a step where the log would need one for no reason). The island stands up to three ticks behind
   the host's due tick on rails, never more, and never steps to catch up.
3. THE PROTECTION CAP (finding 4's part that is the island's; hand-off 18.6): the island protects at most
   `contactPairBudget` pieces of debris at once and refuses a `protect` beyond it ('Protection cap: ...'). `protectMembers`
   diffs what it wants against the island's flags: a refused protection would be asked again (and journaled) every pass.
   Ask once, or leave a refused id until a place frees (a protection taken back, the member gone).
4. Nothing changes on the wire: the stream already carries the operations and the stepped runs (protocol 9).

## The model, as a case
tests/unit/docking/canonicalCut.test.ts: `hostPass` is the host's loop (a step where the island must integrate,
`advanceTo(end)` elsewhere, the pass over when the island does not move); host passes of 1, 5 and 37 ticks give ONE island
(the same replicated hash at every control tick), and a replica that follows its log by the cut after every pass and after
every fifth is that island at every control tick - the reviewer's scenes T1, T1b, T1c, T3, and 20 refused levers on rails.

## Order
Switch together with the client (request netcode-client-9): a client that follows by the cut against a server that does not
land on it, or the other way, is not to the bit for a member that turns on rails or enters the Armed tier.

## 2026-12-08, contact-docking builder 14: THE CUT'S GRID SCALES WITH THE ISLAND'S RATE (commit 27d08111; the lead's correction)
WHAT CHANGED: under `Island.canonicalCut` an island on rails no longer lands at every control tick but at the multiples of
`cutStride(rate)` - the control interval times ITS RATE, `4 x floor(rate)` ticks (never under 4: a rate under 1, or 0, lands at
every control tick) - and at every tick it steps, every tick a record of its log names, and every tick its rate changes. A
grid of every control tick was 30 landings a second of SIMULATED time: 30,000 a second of real time at 1,000 and 300 million
at 10,000,000; now it is 30 a second of real time at any whole rate. At rate 1 nothing moves (the grid is every control tick,
as on 0563925c); with the option unset nothing changes at all.
- THE RATE IS THE ISLAND'S OWN: `Island.rate`, state in its bytes, changed only by the `rate` input at its tick. The host
  already tells every island of a clock its rate (`clockPlan.ts`, `hostGone.ts`, and `createIsland`'s `rate`): KEEP DOING SO -
  the grid is read from it. A rate change is an input: queued for a tick it is a landing (the island will not coast past it),
  and due it makes the island step (a run of the log).
- FOR THE LOOP (item 2 above, unchanged in kind): `advanceTo(t)` with `t` short of the next tick of the grid (`nextGridTick(
  island.tick, island.rate)`, exported from src/sim/island) and of every event the island knows does not move. At rate r the
  island stands up to `4 x floor(r)` ticks behind the host's due tick on rails (up to 4e7 at 10,000,000: 3.9 days of the
  island's time, a thirtieth of a second of real time), never more, and never steps to catch up. A host that wants to know
  where its pass will end reads `landingsBetween(from, to, log, island.rate)` (the log's `rates` records, optional, add the
  changes in between).
- A FINDING FOR THE LEAD, NOT A REQUEST OF YOURS: an island with an Armed pair (a tumbling piece 2 km off a capsule) at
  10,000,000 takes more than 200 s for one landing of 4e7 ticks (the Armed tier's look-ahead grows with the span); the lone
  capsule takes 1 ms. A host without the cut at that warp pays the same per pass. Your encounter screen (10 m) does not keep
  such a pair out of that warp.
THE CASE: tests/unit/docking/canonicalCut.test.ts (`hostPass` is still the host's loop): the reviewer's scenes at rates 1, 50,
1,000 and 10,000,000 in passes of 1, 5 and 37 real ticks (k x the rate ticks of the island), a rate change queued mid-flight:
one replicated hash at every landing, 30.0 rails landings a second of real time at every rate.

## Resolution (universe-directory F18, 2026-12-08)
1. and 2. fde74d64: a host of a shared universe (`HostOptions.shared`, switch `host.cut`) sets `Island.canonicalCut` where it
   sets `recordOps`; `UniverseHost.run` ends an island's pass ON A LANDING (its next grid tick, event or merge tick beyond the
   pass's limit: it stands, on time, never stepped to catch up); formation's horizon is rounded up to the next grid tick
   (the approach bound is not: short of the grid the island steps). A `LocalSession` sets nothing (the golden flight
   d534fd6218d2189d on the commit's export). Case tests/universe/canonical-cut.test.ts (rates 1 and 1,000 then 50, passes
   of 1, 5 and 37 strides, Bob's replica by the cut, a restore). 3. 91dc7760: a refused protection is asked once, and again
   when a place frees. FOUND ON THE WAY (request contact-docking-9): a clock's jump under the cut is one landing a stride.
