Status: resolved for 1 and 2 (universe-directory F18: 95d260b8); 3 not traced. The answer is under "Resolution" at the end
From: server-persistence (builder 16, 2026-12-08), on request server-persistence-17 (the shard's `shared: true`)
Owner path: src/universe/host.ts (`UniverseHost.run`, the work bucket `HostedIsland.work`), src/universe/behind.ts (the clock's `limitedBy` of an island that falls behind)
Blocking: YES - request server-persistence-17 is NOT COMMITTED until both are cured: with `shared: true` the shard (1) puts an ORDINARY LAUNCH FROM A PAD behind and (2) THROWS IN ITS PASS when an island of more than 64 vessels falls behind

## What was flown
`shared: true` in the shard's host options in both shapes (out/scratch/server-persistence/b16/item1-shared.diff: three
lines of server/shard/core.ts and seam.ts), laid over a43799c6 (out/scratch/server-persistence/b15/overlay.mjs), through
the cpu gate. The unit rig's ordinary flight log (tests/unit/server/flightLog.ts: two pilots launch from two pads of Ka
Lae, one flies eight seconds under thrust, a drain, a restore; no pile), its sha256 over every word the shard says
(out/scratch/server-persistence/b16/record.test.ts; logs b16/record-*.log):

| a43799c6 + `shared: true`, the universe's switches | words | sha256 | batches | `clock` words |
|---|---|---|---|---|
| a43799c6 as it is (not shared), one isolate and two threads | 1,340 | 37b016aa1c7971f2 | 360 | 13 |
| shared, `host.cut` AND `host.work.rules` off | 1,340 | 37b016aa1c7971f2 (the same: nothing else of `shared` moves it) | 360 | 13 |
| shared, the bound off (`host.work.rules`), THE CUT ON | 1,471 | 94ca9c9021f30e5f | 491 | 13 |
| shared, the cut off (`host.cut`), THE BOUND ON | 1,387 | 34b403b6f5f48641 | 386 | 20 |
| shared, both on (one isolate and two threads, the same) | 1,518 | d4f1f64627fccb3f | 517 | 20 |

## 1. THE BOUND PUTS AN ORDINARY LAUNCH BEHIND
With the bound on, PILOT1's island - his Meridian under thrust and its launch clamp, `[meridian-lunar,
meridian-lunar~clamp-1]`, some 3.2 s after lift-off - is BEHIND at the pass of up-tick 671 (epoch-relative): it made 3
of the pass's 4 steps (tick 667 -> 670, due 671) at 1 unit of work each (3 free steps; no probe, no pair sub-step, no
pair in contact) and stopped with ITS BUCKET AT 0 (`HostedIsland.work` after the call: bucket 0, step 1, at 671). U18
then gave it a private clock at rate 0.5 ("Behind: this island cannot hold real time", `limitedBy` kind `held`), and
the flight goes on dilated. In the whole flight NO STEP OF ANY ISLAND COST MORE THAN 34.5 UNITS (half the rules' 69):
the island's work as counted by `workOf` never came near the allowance, so the bucket was emptied by something other
than its steps' work - by reading, around the clamp's arrival in the island (a member added; a new `HostedIsland` or
a step whose `spent` is not the island's own counters' difference). Probe: out/scratch/server-persistence/b16/
padwork.test.ts (logs b16/padwork-ov3.log: every call in which an island stepping or behind ends short of its due
tick, with its counters and its bucket). THE LEAD'S CONDITION FOR THE CHANGE IS THAT THE BOUND COSTS AN ORDINARY FLIGHT
NOTHING: it does not.
WANTED: the trace, and the bucket made so that an island whose steps cost less than the allowance never falls behind
by it (a case: an ordinary launch from a pad with its clamp, on a shared host, never behind).

## 2. A BEHIND ISLAND OF MORE THAN 64 VESSELS MAKES THE SHARD'S PASS THROW
The review's 200 launched craft entered by value beside a pilot's ship at the shard (the server-level case kept at
out/scratch/server-persistence/b16/stepBound.test.ts.keep: the pile 60 m ahead of Ann along her track, turned with her
frame so the pieces touch as in tests/universe/step-bound.test.ts; Bob launching from Ka Lae): once the pieces touch
and are committed, the island (201 vessels) falls behind by the bound, and the clock the directory tells Ann's session
carries `limitedBy.vesselIds` = every vessel of the island (src/universe/behind.ts). The wire's `TimeLimit` holds at
most 64 (`vesselIds: array(id, 64)`, src/net/codec/common.ts:343): `WireEncodeError: clock: clock: limitedBy: vesselIds:
array: more than 64 elements`, thrown from `DirectoryCore.frame` (server/shard/directory.ts:854) through `tellAll` and
`ShardCore.passOnce` - THE SHARD'S PASS THROWS (on the stack: a fatal of the game process, and the same island again
after its restore). Without the bound the same pile is stepped to its due tick every pass and never behind (the twin:
360 steps in 90 passes, 10,700 to 18,300 units a pass), so the crash is reached through the bound; any other way an
island of more than 64 vessels falls behind reaches it too.
WANTED: a `limitedBy` the wire carries whatever the island's size (its causes capped at the wire's 64, or none for an
island's own overload, which `TimeLimit` documents as "empty when it is the pilot's own situation"); the owner of the
wire's bound is netcode-client if the bound is to move instead.

## What server-persistence does when both are in
Lays `shared: true` over the commit that holds both, flies the flight log (the cut's move of it stated with both
hashes, the bound's none), the server-level case (Bob on time after every pass, the law in every window, Ann told; the
twin red), and commits the change with the case; the five pilots are measured again then.

## 3. FOR THE LEAD, NOT A FAULT: THE CUT ALONE RAISES THE STORE'S BATCHES OF THE ORDINARY FLIGHT BY 36 %
With the cut on and the bound off the flight log has 491 batches where it had 360 (+131); its sessions' frames are as
many as before (492 `server` words both) and no clock more (13 both). Why the cut writes more batches is not traced. A batch a pass more is what the stack's five-pilot suite counts as
`batches a pass` (1.05 to 1.11 since d5c6ee43); it is the product's new log by the lead's word when the change lands,
and is stated here so that it is not read as the bound's.

## Resolution (universe-directory F18, 2026-12-08: commit 95d260b8)
1. THE TRACE: a call of `UniverseHost.run` that refilled nothing cut the bucket. `runAwaited` calls `run` again at the same
   up-time after a terrain answer (the trailing lane calls it at an earlier one), and every call refilled AND capped the
   bucket at `max(given, step)`: given 0, the pass's allowance was cut to one step's worth. Your line "bucket 0 step 1 at
   671 upTick 671" is that: the last refill at the call's own up-time; the first round waited for ground at 667, the next
   kept 3 units, 3 steps, short. CURE: a call at or before the up-time of the last refill gives nothing and takes nothing
   (switch `host.work.refill`). CASE tests/universe/pad-bound.test.ts: a Meridian launched from Ka Lae's LC-1 with its
   clamp on a shared host, eight seconds in passes of a control tick: never short, never behind, never told; its journal
   and hash those of the same flight with `host.work.rules` off; twin red; in process and over the mirror.
2. An island's own situation names no vessel in its clock's `limitedBy` (`fallBehind`, and clockPlan's 'held'), as
   `TimeLimit` documents; tests/universe/step-bound.test.ts's 200 craft: Ann's clock message 'held' with no vessel, and it
   encodes. (The other limits name the one or two vessels that cause them; `carryLimit` names the carried assembly's.)
3. The cut's 131 more batches: not traced here. By reading, every island on rails that does not rest lands at every tick of
   its grid under the cut (every control tick at rate 1) and each landing is a journaled `advance`, where without the cut it
   landed once a pass at most (once a batch in the trailing lane). Proof of 1 and 2 on an export of 81123c91 with the files
   laid over: tests/universe, tests/unit/session, boundaries 1,215 passed, 0 red; the golden flight 38 of 39, d534fd6218d2189d.
