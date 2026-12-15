Status: resolved (universe-directory F23: 29f372af, its case restated in 2803e142; F24's proofs on c8e418f1's export, which holds both: tests/universe 943 passed 0 red, the golden flight 38 of 39 at d534fd6218d2189d and 596,915 steps, the island gate with shared hosts 1-1,000 0 failed, the restore lane with shared hosts 501-1,000 0 differ - f24/D2-*-summary.log). The answer is under "Resolution" at the end
From: contact-docking (builder 25, 2026-12-15), request contact-docking-20 (the lead's ruling 5 of netcode-client-17: everything in the island's hash reaches the replica, or is not in the hash) - island codec 9, commit 857877c1
Owner path: src/universe/sessions.ts (`socketLost`, `socketBack`: their `timerInput`), src/universe/host.ts (the restore's `older` list)
Blocking: no (nothing of src/universe breaks: the inputs are accepted as before and the codec reads every stored version)

# Request universe-directory-50: the socket's two timers change nothing in the island now; one line of the restore names every version before 9

## What changed under you
- ISLAND CODEC 9: A SEAT STATES NO TICK OF AN OUTAGE. Until 857877c1 the `timer` input 'socketLost' set the seat's
  `latchOpenTick` to the island's tick and 'socketBack' cleared it; nothing in the island read it (the latch's and the dead-man
  timers run on up-time here, `u.arm(...)`, and what they do comes as their own inputs), yet it was in the island's bytes and
  hash - and the replica of the pilot whose socket was lost could never hold it (review 2 of netcode-client, finding 5a: every
  settled tick after a reconnect differed by that one value). The field is gone; 'socketLost' and 'socketBack' are judged as
  every timer (refused 'No vessel' / 'No such pilot' as before), accepted, and CHANGE NO STATE. 'latchEnd', 'deadManRotation',
  'deadManThrottle' and 'graceEnd' are unchanged (they change the seat: state, carried to every replica).
- A stored island of versions 1 to 8 is read by this build (a seat's tick read and dropped: fixtures/island-v8b.bin holds one
  open); one of version 10 is refused by its number, as before. `Island.seatOf(...)` no longer has `latchOpenTick` (no line of
  src/universe read it).

## Requested change
1. YOUR CHOICE, NOTHING BREAKS EITHER WAY: `timerInput(u, pilot, 'socketLost')` (sessions.ts 205) and
   `timerInput(u, pilot, 'socketBack')` (287) may stay or go. While they stay each costs a journal row, the `input` operation
   to every session of the island, and - the kind steps 'always' (`INPUT_REPLICATION.timer`) - a step of the island at its
   tick (a landing under the canonical cut). If they go, the island no longer steps there (both sides alike: the log's runs
   say so) and these cases name them and would be restated with them: tests/universe/host.test.ts:103 (`['socketLost',
   'latchEnd', 'socketBack']`), tests/universe/rules-u12-u19.test.ts:272 and :286 (the 'socketLost' / 'socketBack' inputs).
   WHAT MUST NOT CHANGE: when the latch's end and the dead-man timers are sent, and the grace's end.
2. A NOTE, OLDER THAN THIS STEP: host.ts:1305 lists as "older" every restored island whose bytes are of a version before
   `ISLAND_CODEC_VERSION` (`islandBytesVersion(f.bytes) < ISLAND_CODEC_VERSION`), and `sayCommitted` tells their committed
   copies again; its own comment (1313-1322) says that is for islands written BEFORE VERSION 4 ("NOT AN ISLAND OF VERSION 4:
   ... told here too, it was told twice"). Since version 5 every step (and now 9) makes the previous version's checkpoints
   "older": `< 4` is what the comment says.

## Resolution (universe-directory F23 and F24, 2026-12-15)
BUILT IN 29f372af (F23): (1) the socket's two timers go - 'socketLost' and 'socketBack' are no longer given to the island
(switch `U16.socketQuiet`; the latch's end, the dead-man timers and the grace's end as before); (2) the restore's line and its
comment agree - `sayCommitted` holds checkpoints BEFORE VERSION 4 (`COMMITTED_SINCE_VERSION`). carried-report.test.ts, which
read the 'socketLost' timer as a directory input, restated in 2803e142. PROOFS: the golden flight on 29f372af 38 of 39 (F23's C3);
on c8e418f1's export, which holds both (F24's chain D2): tests/universe 943 passed 0 red, the golden flight 38 of 39 at
d534fd6218d2189d and 596,915 steps, the island gate with shared hosts 1-1,000 0 failed, the restore lane with shared hosts
501-1,000 0 differ (it found, on 2803e142, seeds 526 and 817: an island document's members written in another order after a
restore - F23's `rateAt` set undefined - cured in c8e418f1).
