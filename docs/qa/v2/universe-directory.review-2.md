# universe-directory (wave 4.2): review 2

Second pass by the reviewer of `universe-directory.review-1.md`, after the fix rounds F1 to F5 (40 commits
since `20e8624e`). Date: 2026-12-02. Nothing in the repository was changed but this file.

**Reviewed commit:** `3fb79dd1`, in a clean worktree. **Method:** the 31 scenarios of review 1 were written
again from scratch and run (the worktree of review 1 was deleted), then their mirrors, then probes of what is
new, then the restore, which could not be run at all the first time. 54 scenarios in four probe files, all
through the public surface; the restore probes use the builders' kill-and-compare harness
(`tests/universe/hostRestore.ts`) with the reviewer's own script and kill points, and a directory-level twin
of the reviewer's own. Heavy commands through `tools/dev/heavy.mjs`. **Timings are provisional** (shared
machine). Line numbers are of `3fb79dd1`.

**Not examined:** the write volume of a busy lobby (in flight, as instructed), terrain against a resting
island, the away-body restore, write-then-tell by a probe of my own (the builders' tests of it are in the green
suite), the 15 transfer flights and `tests/mission` on LocalSession.

---

## 1. The twenty findings of review 1

| # | Finding | State | The probe's numbers |
|---|---|---|---|
| 1 | Pad timers keyed by the pad (BLOCKER) | **GONE** | ann live and unflown, bob on `cohort:1` on the same pad: both seats rolled back by 105 s; at 425 s carl is seated alone on the pad. bob flown and cleared, ann flown: ann is rolled back by her own stay. **The seeded hour (24 accounts, three pads, seed 99): 0 account-seconds of two vehicles on one pad on one clock (66 before), 0 of unflown seats past the hold (267 before), 0 past the cap**; 88 seats, 69 queued, 21 rolled back |
| 2 | An open session does not renew (BLOCKER) | **GONE** | Default rules, session open 17 days: nothing removed or lapsed, the parked ship shows no date while its owner is online. Logout on day 15: nothing lapses, both ships show 16 days from the logout. Staging rules, 20 minutes then logout: nothing removed in the session, nothing lapsed at logout or 130 s later, 830 s shown |
| 3 | The directory cannot be restored (BLOCKER) | **GONE**, directory and host; one write is not made with its decision (new finding N3) | Section 3 |
| 4 | U5 removes a ship parked ahead of the live clock | **GONE as decided**; the decision's first clause has a cost (N2) | The griefer who stands where the parked ship appears: `clearing { later: grief }` at the head tick, `relocate grief 57 m` 30 s later, both ships alive |
| 5 | A jump onto another clock is not screened against it | **GONE** | The hit line (1,504 m, 150 m/s, contact in 10 s): "The arrival would pass vic too closely". Mirrors, all accepted: a rendezvous arriving 1,758 m behind at 2 m/s; a pass at 500 m and at 100 m at 150 m/s |
| 6 | U11 only inside the leaver's island | **GONE** | Real islands, two islands, 26.6 s from a head-on contact at 100 m/s: refused ("contact with alpha predicted within 30 s"); 40 s out: allowed. Mirrors allowed: a pass at 40 m, a neighbour at rest 150 m off, traffic crossing 5 km away; under 1 ms each |
| 7 | An unlinked follower pins the host | **GONE** | `follow` without a link: refused. The stranger still joins the clock and is forked when the host asks for a rate (host: 100,000x in all five runs, alone, with an unlinked or a linked follower, coasting or burning; the host's jump of a day passes). From a pad: follow and join both refused |
| 8 | The queue is not served in order | **GONE** | ann is told "5 s" (65 before) and seated after 5 s; carl, arriving at 5 s, is queued behind |
| 9 | A jump from the pad | **GONE** | `jumpToTick`, `jumpToClock` and `hold` on a pad: refused ("On the pad: there is no jump, hold or join from a pad"). A rate request still forks at 1x, level with the live clock, as before |
| 10 | The census delta misses a manoeuvre | **GONE** | A 20 s burn, 20 polls: 12 name the vessel (every 2 s through the burn, at its end, once after), about 1.1 kB each |
| 11 | A rate request costs 160-200 ms in a crowded shell | **GONE** | The same shell and ellipse, twelve requests above 4x, each different from the last: 8.2 ms the first, 0.1 to 0.5 ms after, 10 ms in all (158 to 205 ms EACH before); a jump of a day 1 ms |
| 12 | The queue's estimate | **PARTLY**, as D49 reads the decision | "140 s" at 10 s; at 140 s "170 s more, `padOccupied`"; seated at 290 s. One correction, on time, with its reason, where there were four of "20 s". The FIRST number is still less than what is booked (the pad's interval ended 310 s on when it was given). The lead's sentence was "never promises less than what is booked" |
| 13 | The fence on four calls only | **GONE** | A fenced epoch is refused by `admit`, `release`, `toPassive`, `split`, `fallBehind`. The argument is optional (`null` is unchecked): the shard's RPC must make it mandatory, as the hand-off says |
| 14 | 36 prompts a minute | **GONE** | 1 prompt in 60 s, none pending |
| 15 | An attended craft at rest in a keep-out | **GONE** | The pad is `closed`, a launch that asks for it is seated on another pad. (The recovery of the craft counts the island's ticks: it is the builders' test on real islands that shows it, not this directory-level probe.) |
| 16 | LocalSession: the expired fragment is not announced | **GONE** | `tests/unit/sim-world` on LocalSession: 5 red of 137 (three by design, two of `lazySlots.test.ts` on World's slot name); the fragment test is green |
| 17 | A returning owner is not told what was removed | **GONE** | `removedWhileAway`: the craft, reason `expired`, its wall time |
| 18 | No entry for a rules change | **GONE** | `setRules` with a smaller heavy class: the waiting request is told "The vehicle no longer fits a pad of this site (the rules changed)" |
| 19 | The census does not sweep first | **GONE** | 30 minutes with nobody there: the first snapshot no longer lists the expired ship |
| 20 | What the proofs do not prove | (a) **GONE**: `carry.limit` off, seed 20: red at operation 81 ("runs at 2x on a plan that stops ... past its carry limit"), green with the rule on; `pad.reservationHold` off, seed 2419: red ("both stand on ka-lae/lc-3 on clock cohort:1"). (b) **GONE**: a twin must fail an `expect`. (c) stated | Three hand mutations at lines that are no switch (section 5) |

---

## 2. New findings

**N1. MAJOR. D77 is not the conservative reading: an acceptance outlives the seat, and the craft of an owner
who has left is carried without bound.** RUN.
Where: `src/universe/sessions.ts` (`endSeat` leaves `clock.acceptedBy` as it was; decision D77), read by
`solid.carryLimit`.
5.2: "idleness, absence and disconnection count as acceptance only up to the carry limit". Evidence: one
assembly of two craft, ann's and bob's, both aboard; ann proposes 100,000x, bob accepts (shared clock,
`acceptedBy [ann, bob]`). bob leaves the seat. The clock is ann's private clock at 100,000x, still
`acceptedBy [ann, bob]`, stop reason `cleared`: **after 400 s it is 468.7 days ahead of the live clock and
running; bob's limit is 30 days.** The control (bob never aboard): the clock stops at 29.99993 days, "Cannot
carry asm further: its owner has not agreed". By reading, the same end is reached through a lost socket (the grace
ends the seat); and a follower who un-follows stays in `acceptedBy` (run). The hard guard is then the only bound:
230 years. A player who agrees to one warp and logs out finds the craft, on return, where nobody on the live
clock can follow in under 230 years; this is 5.7's "a stranger dragging a ship or a station far ahead" by way
of one accepted prompt.
Fix: an acceptance is a seated, connected owner's. `endSeat` (explicit or by the grace) and a declared socket
loss strike the account from `acceptedBy`; an un-follow strikes an acceptance that was only by following;
`settleCarry` (which is called there already) then stops the clock at that craft's limit. What it costs the
pilot who stays is what U2 says docking costs: the assembly has the shorter limit until its owner is back.

**N2. MAJOR, the lead's decision F4, not its execution. "An unattended vessel is never cleared in favour of
an attended one", as the FIRST rule, makes a returning owner yield to a stranger who parked inside her ship
after her.** RUN.
Where: `src/universe/claims.ts` 187-192 (`laterArrival`: attended against unattended is decided before the
commit order).
Evidence: the owner's ship parked; a stranger's ship parked LATER in up-time, 3 m from its centre, its pilot
gone. The owner takes her seat: `clearing { later: parked }` (her own ship); 30 s with capture, engines and
RCS translation inhibited; then `relocate parked 57 m`. The stranger's ship, committed later, never moves, and
it happens again whenever she is seated on that place (three seatings: in the first her clock had not yet
reached the stranger's head; in the second the pair opened and she left 20 s into it; in the third it opened
in the first second and ended at 30 s with her ship moved). Cost to the stranger: one ship slot.
The commit order alone gives the right answer in all three cases: the griefer who stands where a parked ship
appears got there later (he moves); the stranger who parks inside a parked ship committed later (his ship is
moved 57 m: nothing is deleted since D-U5); and "taking the seat commits nothing anew", so the owner stays
the earlier one. An attended vessel's presence is otherwise always the later commit, so the first clause
changes the outcome ONLY in this case, and there it is wrong.
Fix: decide by the commit order; use "the attended one moves" as the tie-break.

**N3. MINOR. A pilot's last input time and last stamped tick are not written with the decision that sets
them: the one difference the kills found.** RUN.
Where: `src/universe/sessions.ts` 313-314 (`takeSeat` sets `lastInputUpMs` and `lastStampedTick` on the
record in place; nothing marks the `input` row).
Evidence: after `attach` and its batch the pilot holds `[1050000, 112588906000]` and the store `[1000000, 0]`;
a mere read (`u.pilot('ann')`) and a flush then write a batch of that one row. In the real-island twin (below)
a kill one batch after a re-seat left the killed universe without that row: batch 834 of the flight that
never stopped is `row input ann [1065000, ...]`, which the killed one never writes; nothing else differs. The
harm is small (a restart declares every socket lost and a resume sets the time anew; before that an idle
judgement of U6 reads an older time), but "every piece of state is written with the decision that changed it"
is not true here, and the builders' own comparison reports a difference at this kill.
Fix: `touch('input')` where the two fields are set (`takeSeat`, and wherever else a `PilotRec` is written in
place without `u.pilot()`); a write on READ is the wrong place for it.

**N4. MINOR. `host.rowRadius` is 2.5 times the sphere it needs: what a player loses.** RUN.
Where: `src/universe/host.ts` 244-246 (`boundingRadius + |centre of mass|`).
Measured: capsule 5.1 + 1.7 = 6.8 m; ferry 21.4 + 11.5 = 32.9 m (+54 %); whole stack 101.4 + 63.3 = 164.7 m
(+62 %). The island's own radius is already about the far end of the vehicle (the origin is at one end), so
the sum is about 2.5 times the smallest sphere about the centre of mass. Every measure of the directory grows
with it. Seen: **two ferries at rest 60 m apart (17 m between the island's spheres): `setRate 2x` is refused,
"contact with alpha predicted within 30 s"**; at 80 m it is allowed (the threshold is Ra + Rb + 10 = 75.8 m;
U11: "proximity alone never blocks"). By the same sum a ship that becomes solid within 65.8 m of a ferry is a
U5 pair, a relocation goes to 115.8 m, and the 28.2 case "a station-keeping neighbour at 100 m does not block
a departure" fails, by the same arithmetic, for any two craft of 45 m row radius (a station).
Fix: the radius about the centre of mass itself (the largest distance of a part's bound from it): conservative
and tight; seed 446 stays mended.

**N5. MINOR. Above about 30 km/s closing, with the mover under thrust, the merge is one control tick
late.** RUN. 60 km/s head-on, the mover burning, slices of one control tick: the two were still two islands
at a gap of 119,449 m and first one island at 118,949 m; the armed margin is 120,200 m (merge tick decided
1.97 s ahead). At 15.5 km/s: 31,437 m against 31,200 m, sound; coasting at 60 km/s: 120,373 m, sound. The
builders claim to 14 km/s. Fix: when either island must integrate, decide the merge tick a control tick of
closing earlier.

**N6. MINOR. The far-set clause of the resting rule has no test.** `UniverseHost.rests` (host.ts 2047: "the
run of a ship of its clock that meets the air") replaced by `return true`: **626 of 626 green** in
`tests/universe` and `tests/unit/session`, `fate-run.test.ts` and the island fuzzer's 31 sequences among them.
Either the clause is redundant (the directory's fate timer starts the run by itself) and should go, or it is
needed and nothing shows it.

**N7. MINOR. The queue after an outage.** (a) A waiting request is told `padOccupied, seconds: 7200` on an
estimate of 140 s: the two hours are the outage, counted as a pad's delay (the wall time last told is not
moved with the dates of 15.5). (b) A request whose session has NOT resumed is seated when its turn comes
(q2, 60 s after the restart) and its pad stands held for a pilot who is not there until the grace ends
(60 s later): the place is the session's by 5.9, the pad need not be. Fix: (a) move `toldReadyWallMs` by the
outage, or give the restart a reason of its own; (b) pass over an entry whose session is in its grace.

**N8. Seeds 1268 and 1842 of the island gate: not reduced by me either; what kind of fault it is.** I ran
1268 (red at operation 15, as stated) and rebuilt the state of its last look twice on the rig: a pilot on the
live clock beside a parked ship, an island of a clock 110 s ahead holding the second copy of that ship, with
and without a granted copy of another ship in the kept island, then the owner's seat and the merge. Neither
fails. What the code shows, as a lead and no more: `UniverseHost.islandOfMember` (host.ts 1157-1165) answers
with the FIRST island, in insertion order, that has a member of that id when the directory's row points at an
island that does not hold it yet, and an island of another clock that holds a by-value copy qualifies;
`moveIn` (1639-1643) then discards a clone and looks no further, and the island that closes hands the vessel
to the far set. That is the builders' kind 3 (a vessel changing hands while islands hold copies of it), and
more exactly a lookup by id that does not tell the vessel from a copy of it. It needs the copy's island to be
asked before the vessel's and no `arriving` entry; my two rebuilds went through the `arriving` path. A wrong
row in the host is the outcome (the directory has the owner seated in an island that does not hold her ship):
it stays a gate failure until found.

---

## 3. The restore (blocker 3), run for the first time

**Real islands.** Script of the reviewer's: two pilots, a burn, a parked station admitted as a copy, seeded
stick inputs stamped up to 20 ticks ahead, a fork to 2x and back, a link, a leave and a return, a lost and a
found socket; 90 s. Two flights, both cut at the same 25 batches (29 asked; four passes wrote none), one of
them made again from its store at each cut, a restore of a restore 25 times: during a copy (22), a burn (2),
a lost socket (2), a queued input (1). **918 control-tick hashes compared, 918 equal; 158 transcript lines,
equal; one batch differs (N3).**

**The directory with a pad crowd.** The seeded crowd of finding 1 (24 accounts, three pads, live and cohort,
cancels) for 900 s: 1,629 transcript lines, 108 seats, 942 queue tellings, 33 roll-backs. Killed after 36
batches and restored each time: **no line differs, the end state is equal** (queue with every place, every
interval and phase, rows, clocks, the next timer), every vessel id unique and the same as in the flight that
never stopped. **Restored each time from the store with every map in the opposite order: no line differs.**

**A restart with an outage** (three restores in a row, the last after two hours down, then `restarted`):

| Asked | Seen |
|---|---|
| The queue with waiting players | Both places kept. q1 resumes: told position 1 again, at once. q2 does not: seated in turn, rolled back by the grace (N7) |
| A pad interval's timers | On up-time: the unflown seat of a resumed session, seated 10 s before the kill, is rolled back 80 s after the restart (90 s of up-time); a session that does not resume by its pad grace, 60 s after |
| An outage longer than the resume window | The live clock moved 0 ticks in the first 29 s and 120 by 31 s; every session's socket declared lost; a shown removal date moved by exactly 7,200 s |
| Ids after three restarts | A new seat and a new private clock (`c17`) collide with nothing issued before |
| Two directories from one store in different row orders | Equal (above) |
| A kill between a decision and its telling | Not probed by me beyond N3; the builders' tests of D54 and D66 are in the green suite |

---

## 4. The mirrors, and what is new

- **Does the relocation let a pilot shove a parked ship's owner?** Yes, by N2: the owner moves, 57 m, after up
  to 30 s without engines, each time she is seated there; the stranger's cost is a ship slot. Nobody loses a
  ship in any of the three runs.
- **Does the screening of a jump onto another clock refuse honest rendezvous?** No (finding 5's mirrors).
- **Does the stricter `mayLeave` trap a pilot near traffic?** Not by traffic; by the row radius, at rest
  within 76 m of another ferry (N4).
- **Can the queue's reasons tell a player what it should not see?** No: `padOccupied`, `stayExtended` and
  the withdrawal say of a pad what `pads` already publishes of it (state, pilot, vessel).
- **`settleCarry`.** A rules change that shortens the advance limit while a clock carries the craft: the
  plan moves in the same call (until 5.0 days, stopped at 4.99998). D77 and the un-follow are N1.
- **The resting island.** Sound in what was run: a merge by predicted approach against an island that had
  rested 14 s, at 1, 15.5 and (coasting) 60 km/s; a pilot who logs out 6 s before the join distance of a lone
  ship that rests 9.3 s behind its clock: the passive ship is admitted at 2,987 m (join 3,000) and reserved at
  2,187 m (armed 2,200); two hosts with slices of 100, 250 and 30/70 ms: the same tick and hash at each of 20
  seconds; a replica through a late seat. Its two weak points are N5 and N6.

---

## 5. Checked and sound

- **The suites:** `npx vitest run tests/universe src/sim/orbit/conjunction tools/dev/boundaries.test.ts tests/unit/session` in the clean worktree: 731 passed, 2 expected failures (the two open seeds), 1 skipped, 51 files, 107 s (the mission on LocalSession among them). `tests/unit/sim-world` on LocalSession: 132 of 137.
- **Journal replay at arbitrary ticks:** 114 checkpoints, 97 islands still there, 97 equal.
- **The replica of review 1's scenario** (thruster pulses, a late seat, a resume after 20 s, a change of
  vessel): 4,077 control ticks equal to the server's hash, 1,360 slice comparisons, no mismatch; the watcher's
  4,966 B/s in the ten seconds of the late seat is unchanged to the byte.
- **`inputAck`:** +20, 0, -15 (re-timed), +29, +31 (dropped) as before.
- **The mutation runner:** 198 switches; a twin must fail an `expect`. Three hand mutations at lines that are
  no switch, together: `Universe.settled` emptied (17 tests red with the two below: the first lane, the four
  carry seeds, eight of `carry-replan.test.ts`), the id counter no longer written (both restore lanes of the
  fuzzer, the real-island lane, seeds 412 and 727, the long scenario, `restore.test.ts`), and the resting
  rule's far-set clause, which nothing catches (N6).
- **The fuzzer's first lane** is red without the carry limit (seed 20) and without the pad hold (seed 2419),
  and green on seed 20 with every rule on.
- **The restore's write discipline** apart from N3: the pad twin's 36 kills and the opposite row order.

---

## 6. The acceptance of the brief

| Line | State |
|---|---|
| A test per rule that fails with the rule removed | **Proven** (198 switches; hand mutations; the twin on an assertion) |
| The fuzzer, 10,000 sequences; the lane on real islands; the overlap invariant | **Proven** for the first lane and the restore lanes as the suite runs them; the island lane: its 31 sequences proven, the gate of seeds 1 to 1,000 **claimed**, 1,001 to 2,000 claimed at 998 with two open seeds (1268 re-run here: red; N8) |
| The adversarial cases of 28.2 | **Claimed** 17 of 17 (in the green suite); the first, as worded ("the intruder is cleared"), now ends with the victim moved (N2) |
| A 65th vessel admitted | **Claimed**; fragment merging moved to contact-docking |
| Every expiry row; the churn | **Proven** for row one (finding 2); the rest **claimed** |
| Launch slots; dwell across an outage | **Proven** for the hold across an outage (section 3); the formula **claimed** |
| The visible queue | **Proven**: order, the place through a restart, a reason when it grows. The first estimate against the booking: finding 12, PARTLY |
| The mission on LocalSession | **Proven** (in the suite); `tests/mission` and the transfer flights **claimed** |
| Journal replay; the directory and the host restored | **Proven** (sections 3 and 5) |
| Measured lines | **Proven** for the request's cost (finding 11); the rest as in review 1 |
| The typed messages | **Proven** for the island stream and the census delta |

## 7. May the next packages build on it as it stands?

**session-switch: yes** (five red sim-world tests on LocalSession are its own: three by design, two slot names).
**server-persistence: yes** (the restore holds under the reviewer's kills; N3 is a line; make the epoch mandatory in the shard's RPC; N1 before strangers share a clock).
**netcode-client: yes** (the island stream and the census delta hold; the relocation reaches a replica as a `pose` operation).
