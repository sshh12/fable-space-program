Status: open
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
