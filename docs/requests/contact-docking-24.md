Status: open
From: netcode-client builder 21 (2026-12-15), the lead's item 4 (finding F2 of builder 19: "a member followed through a contact 1.3e-3
to 1.65e-3 m/s off where the island names 2e-4 - is the island's own twin within its tolerance there?")
Owner path: src/sim/island (island.ts `contactOutcomes`, `contactDue`, `outcomePending`, `contactTolerance`, the shadows; api.ts
`Island.outcomePending`, `Island.inContact`, `Island.contactTolerance`) - contact-docking
Blocking: no for a flight (what the pilot sees is within a pose correction); yes for "every settled tick the server's by the
comparison's law" through a contact (the two-pilot dock reads 40 to 520 unexplained ticks a flight: F2, held at its measure in
`OPEN_DOCK`)

# Request contact-docking-24: the island's own twin is NOT within its tolerance at the ticks F2 counts - an outcome is due there, and the island's words say otherwise

## What was measured (the island's own record, read at every tick the server hashed)
The probe out/scratch/netcode-client/b21/probes/f2twin.test.ts (logs `out/scratch/netcode-client/b21/logs/probe-f2twin-{stated,
compact}-9c50ac16.log`, on 9c50ac16's export): the two-pilot dock of tests/unit/client/commandAddress.test.ts with nobody pressing
(Ann flies `dockAgainPilot` - undock, away, back, capture, hard dock, stay; Bob aboard his station), behind 150 ms, the harness's
server. At every tick the server hashed, for every member it held in contact (`contactTolerance` not null): the island's record -
an outcome DUE (its `outcomes` map), `outcomePending`, and ITS TWIN (the shadow: what the island says a replica holds) against the
member. At every tick the comparison found unexplained: the replica's member against the twin and the server's, and the frame's
pose of that tick.
- THE SERVER's MEMBER-TICKS IN CONTACT: 876 not due with the twin within the tolerances; 102 DUE WITH THE TWIN BEYOND THEM (both
  streams).
- THE UNEXPLAINED (F2), stated / compact: (a) AT THE FRAMES' TICKS (tick mod 4 = 1, between two control ticks) 124 / 204
  member-ticks: THE ISLAND's RECORD SAYS DUE, ITS TWIN BEYOND THE TOLERANCE, AND THE REPLICA IS THE TWIN TO THE BIT (replica - twin
  dv 0). First `i2@112588904201`: "t-dock-tandem" server - twin dv 1.121e-3 m/s, dr 5.8e-6 m; "t-dock-tandem-2" 1.031e-3 m/s.
  `outcomePending` says FALSE for these (the offset is under half a pose correction's bounds: "a pose of it is a correction the
  replica takes"), so a comparison that reads the island's word (`outcomeDue` of tests/net/client/harness/compare.ts reads
  `outcomePending`) does not name them, and `contactTolerance` names 2e-4 for a member the island itself knows is off. At most of
  them the frame of that very tick states the member's pose within 4e-7 m/s of the server's; the replica takes it after its copy
  of the tick (the copy is what is compared). (b) AT THE CONTROL TICKS (mod 4 = 0) 21 / 64 member-ticks: NOT DUE, THE TWIN WITHIN
  THE TOLERANCE, THE REPLICA NOT THE TWIN: it took the frame's pose a tick or three before (the host states the pose of a member
  whose outcome is not pending), so it no longer holds what the island says a replica holds, and stepping alone from the pose it is
  beyond the tolerance again by the control tick while the server's member and its twin are within it.

## What is asked (the island's to decide; the client builds nothing until then)
1. A READ OF THE RECORD: whether an outcome of a member is DUE at this tick (`outcomes`), beside `outcomePending` (which answers
   "may a pose of it be stated") - or `contactTolerance` null / another word for a member whose twin the island itself has found
   beyond the tolerance. The comparison would then name such a member at such a tick by the island's own word, within the bound the
   island names for it, and nothing else of it.
2. THE TWIN AND THE POSE: the island's law of a contact's outcomes says a replica holds what it stepped alone from the last
   outcome; the host states poses of a member whose outcome is not pending, and a replica takes them - so at the next control tick
   the replica is neither the twin nor the server. Either the twin is what a replica holds after the poses it is sent (the island
   cannot know what was sent), or a member followed by its twin is not posed between its outcomes (a host's rule: then a replica
   is the twin to the bit at every tick, and (a) is the only kind left), or the law is restated with the bound a pose leaves.
THE CASE THAT WOULD SHOW IT: the probe above (one flight, a minute), or the island-level replica of followedEnds.test.ts with a
pose of the member given at the frames' ticks as a host gives it.
