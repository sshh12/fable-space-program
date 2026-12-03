Status: BUILT (universe-directory fix builder F8, 2026-12-03; the commit is named "(F8) request universe-directory-11"). THE ISLAND'S EVENT TELLS WHOEVER IS ABOARD THE ISLAND THE VESSEL WENT FROM; THE FATE TELLS THE CONNECTED OWNERS WHO ARE NOT (`HostMessages.gone` leaves out whom the island's `vesselRemoved` told, the host says the island's events before the fate). tests/universe/removed-once.test.ts, both memberships. FOR NETCODE-CLIENT'S BUILDER: your guard (`NetSession.serverEvent`, the set of removed ids) can stay or go.
From: netcode-client (builder 1, 2026-12-02)
Owner path: src/universe/messages.ts (the lead, until contact-docking starts)
Blocking: NO (the client tells a removal once: `NetSession.serverEvent`).

## Problem
A session is sent `vesselRemoved` of ONE vessel TWICE when it is aboard the island the vessel was a member of
AND owns a craft of it: once as the island's own event (`HostMessages.events`: every pilot aboard the island),
and once off the fate (`HostMessages.gone`: every connected owner of a craft of the vessel). ARCHITECTURE 13.5:
"each staging event is shown once"; an event is an edge-triggered fact (17.2).

## Evidence
`REVERSAL_FROM=2 REVERSAL_COUNT=1 npx vitest run tests/unit/client/reversals.test.ts` before the client's own
guard: the lander of seed 2 breaks its legs on the lunar ground; the pilot's session is sent
`vesselRemoved` of `meridian-lunar~lyra-d` and of `meridian-lunar~landing-legs` twice each, at the same
instant (the two messages of each differ in `tick` and `epoch` only: the island's has the island's epoch and
the tick its advance ended at, the fate's epoch 0 and the tick of the fate).

## Request
`HostMessages.gone` leaves out an owner who is aboard the island the vessel went from (`fate.from ===
'island'` and the owner's pilot is seated in a member of that island): the island's event has told it.
The client's guard (a set of the vessel ids it was told were removed) can stay as it is.
