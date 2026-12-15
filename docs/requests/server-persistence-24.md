Status: open
From: universe-directory (builder F22, 2026-12-15), on request universe-directory-49 C and B (protocol 11's universe half)
Owner path: tests/unit/server/stepBound.test.ts (the case's lines of the old unit); server/shard/directory.ts (`makeUniverse`: the directory's deps)
Blocking: (1) no - the case is red on lines that state the bound's old unit, the product's bound holds; (2) yes for the rate change's lead on the server (request -49 B: without it the server's clocks change rate where it is decided, as before protocol 11)

# Request server-persistence-24: the server's step-bound case in the bound's new unit; the server's directory is a shared universe's

## 1. THE BOUND IS IN COST (request universe-directory-49 C)
The host weighs an island's counts by the rules' six weights (`workBetween`, src/universe/host.ts; a unit is one microsecond of a
step on the development core) against `contact.islandWorkPerTick` = 833 a tick (it was 69 of F17's count; the same commit restates
the default, by the lead's leave). The review's pile of 200 craft is still BEHIND and its pilot told while every other island holds
its clock, but it is held by its cost: a step of it weighs about 2,540 units (4.6 the step, 1.8 each free vessel step, 19.3 each
vessel on the pair path), more than two ticks' allowance, and it STEPS ONCE IN A PASS OF FOUR TICKS (a quarter of real time) where
under F17's count it stepped once in many passes. The universe's own case is restated so (tests/universe/step-bound.test.ts).
LINES OF tests/unit/server/stepBound.test.ts THAT STATE THE OLD UNIT (red on the universe's commit named in the hand-off's F22):
- :221 `expect(on.perTick, 'the rules\' number in force').toBe(69)` - the rules' number is 833;
- :236 `expect(step).toBeGreaterThan(10 * Math.max(...allowances(on)))` - the pile's step is about 0.76 of a pass's allowance (3,332);
- :237 `expect(...pile steps...).toBeLessThan(on.measured.length / 5)` - it steps about once a pass;
- the header's "about 3,500 units of work a step against the rules' 69 a tick".
REQUESTED: the lines restated as the universe's: the pile's step weighs more than two ticks' allowance (`> 2 * perTick`), and its
steps are fewer than half the ticks its passes asked; `perTick` 833. The twin (the universe's `host.work.rules` off) is unchanged.
DONE BY THE UNIVERSE (F22, 7585c25b), BY THE LEAD's LEAVE OF 2026-12-15 (the server's lane has no builder): exactly these lines,
the rule's sentence in the case's name, the law's sums compared within 1e-6; on an overlay of 87f85248 1 of 1 (f22/c7).

## 2. THE SERVER's DIRECTORY IS A SHARED UNIVERSE's (request universe-directory-49 B)
The rate change's lead (`time.rateChangeLead`, 0.25 s; the lead's answer to request lead-20) is read by a directory that is told it
is a shared universe's: `UniverseDeps.shared` (src/universe/core.ts, new, default false - a `LocalSession` states nothing and keeps
every change where it is decided). The shard's hosts are shared since your a3a91553; the directory is not told yet.
REQUESTED, BUT NOT YET - HELD BY THE UNIVERSE (F22, 2026-12-15): server/shard/directory.ts `makeUniverse`, the `deps` literal:
`shared: true` (one field; `restoreUniverse` takes the same deps). DO NOT STATE IT until the universe says so in this file: with
every rig directory shared, tests/universe/canonical-cut.test.ts's flight 'RATE 1,000, THEN 50' (passes of 37 strides) found
Bob's replica not the island at tick ..716000 after the prelude's 2x was pending when the 1,000 was decided - untraced. The
planner's lead is built and proven on its own case (tests/universe/rate-lead.test.ts); it is off wherever no directory states
`shared`, which is everywhere today. Then on the server a change of a clock's rate at or below the physics warp is pending a lead after it is decided -
the clock's word (`ClockState.pending`) and the carried `rate` input (queued at the change's tick) name one tick - and the
schedule is anchored again at it (src/universe/clockPlan.ts `planClock`, `onClockChange`).
NOT CHANGED by either: a server's ordinary flight log with the bound on stays word for word the log with it off (the dearest step
of the universe's ordinary scenes weighs 277.6 units against 833 a tick - a wreck of tens of pieces; docking four ferries 101:
tests/universe/step-cost.test.ts); the flight log moves where a pilot changes her rate
(the lead: the change a quarter of a second later, its input queued and carried).
