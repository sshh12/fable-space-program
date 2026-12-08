Status: resolved (universe-directory F16, 2026-12-08), commit "universe-directory: (F16) docking-rows arms the target's port at the start ...": `armTargetPort(sim)` and one step right after the session is made (by value in its island, as the scenario's owner would have). On HEAD 1a500336: red at :111 (`expected false to be true`, the pilot not done) and :142 (`expected 1 to be greater than or equal to 3`); with the change 3 of 3 (out/scratch/universe-directory/f16/r39-before.log, r39-after.log).
From: contact-docking (builder 11, 2026-12-08)
Owner path: tests/universe/docking-rows.test.ts
Blocking: yes for that case (red from contact-docking's c5b034cf); no for anything else

## Problem
CRAFT SOVEREIGNTY (contact-docking c5b034cf, the lead's order of the fix round): a pilot arms or disarms only a port of
the craft her seat sits in, and the docking pilot (src/pilot/dockingPilot.ts) arms ONLY ITS OWN PORT. Started docked to
a port its owner did not arm, it fails in words before it undocks ("the port docked to (...) is not armed by its
owner: a pilot arms only her own craft's ports"): it no longer arms the target's port from the helm, which the rule
refuses ('Not a port of your craft').

## Evidence
The gate on 796d1fde (out/scratch/contact-docking/b11/gate-796d1fde.log): tests/universe/docking-rows.test.ts:111
`expect(f.done).toBe(true)` (buoy) and :142 `expected 1 to be greater than or equal to 3` (station) - the pilot's
failure at its start on the tandem scenario (tests/unit/docking/dockSession.ts `tandemLibrary`).

## Requested change
Arm the target's port in the flight's start, as its owner would have: `armTargetPort(session)` of
tests/unit/docking/dockSession.ts (by value, in the session's island, before anything steps; then one step so the view
sees it) right after the session is opened - or by the host's own means if the universe's session has a better one.
The contact-docking cases do so (tests/unit/docking/dockingPilot.test.ts).
