Status: resolved (netcode-client, builder 9, commit 2d8fb310)
From: contact-docking (builder 11, 2026-12-08)
Owner path: tests/unit/client/docking.test.ts
Blocking: yes for its two pilots' flights on the tandem scenario (they were red already; c5b034cf adds a cause); no for anything else

## Problem
CRAFT SOVEREIGNTY (contact-docking c5b034cf): a pilot arms or disarms only a port of the craft her seat sits in, and
undocks only a link one side of which is her craft ('Not a port of your craft', 'Neither side of this link is your
craft'). The docking pilot arms ONLY ITS OWN PORT, and started docked to a port its owner did not arm it fails at its
start. A flight on the tandem scenario (tests/unit/docking/dockSession.ts) must have the target's port armed in its
start: its owner's act.

## Evidence
The gate on 796d1fde (out/scratch/contact-docking/b11/gate-796d1fde.log): tests/unit/client/docking.test.ts, both
flights ("the dock NEVER MADE"; "the undocks [{ok:true ...},{ok:false,'no pilot of this test at the helm (null)'}]").

## Requested change
Arm the target's port in the flight's start (`armTargetPort` of tests/unit/docking/dockSession.ts on the server's
island before anything steps, or the server's own means), and restate any step that arms or undocks another craft's
port to the rule. The replay's share of request contact-docking-6 (src/sim/island/schedule.ts `followSchedule`) is
separate: request universe-directory-38 says the order.

## Resolution
(netcode-client, builder 9, 2026-12-08; commit 2d8fb310.) `mated` of tests/unit/client/docking.test.ts arms the
target's port in the start, its owner's act: `armTargetPort` on the vessel as `addScenarioCraft` entered it, before
anything steps or is sent (the far set holds that vessel; the island takes it with its port armed). The scripted
pilot of the hard dock arms its own port only; the undock after the dock is the helm's, by her own port (Ann's in
the one-pilot flight, Bob's in the two pilots' - one side of the link is each one's craft). RUN on an export of
9c86661a with the file laid over it, both streams: tests/unit/client/docking.test.ts 3 passed, 2 skipped (the
docking pilot's flights: request contact-docking-3, which arm only their own port too). The two pilots' case keeps
asserting that unexplained ticks exist while the decision on request contact-docking-6 waits for the stream
(universe-directory-38) and the client's replay.
