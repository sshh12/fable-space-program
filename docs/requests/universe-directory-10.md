Status: BUILT (universe-directory fix builder F8, 2026-12-03; the commit is named "(F8) request universe-directory-10"). THE IMPORT PATH FOR NETCODE-CLIENT'S BUILDER: `import { controlsOfWire, inputsOfControlState, inputOfCommandEvent, wireControlsOf } from '@/sim/island';` (the module is src/sim/island/wire.ts, exported by the index; its test is tests/unit/sim-island/wire.test.ts). The four functions are moved UNCHANGED, statement for statement; src/universe/messages.ts re-exports the same four names, so nothing else changes. Yours to do: delete the copies in src/client/net/wire.ts (keep `wireOfControls` and `wireHold`, the client's own inverse) and the test that held the two sets equal (tests/unit/client/wire.test.ts).
From: netcode-client (builder 1, 2026-12-02)
Owner path: src/universe/messages.ts (the lead, until contact-docking starts), and a home both sides may import (src/sim/island or src/net)
Blocking: NO (the client states the three functions again and a test holds the two sets equal).

## Problem
Three functions of `src/universe/messages.ts` are the CLIENT's half of a rule both sides must make alike, and
the client may not import them (`tools/dev/boundaries.test.ts`: src/client imports src/core, src/sim and
src/net; never src/universe):

- `controlsOfWire(c: WireControls): ControlInputs` ("the one conversion a gateway and a replica both make");
- `inputsOfControlState(island, vesselId, state, tick): IslandInput[]` ("FOR A REPLICA");
- `inputOfCommandEvent(island, event): IslandInput | null` ("FOR A REPLICA").

They read `Island`, `IslandInput`, `WireControls`, `WireControlState`, `SimEvent` and `legsDeployed` only:
nothing of the directory.

## What the client does meanwhile
`src/client/net/wire.ts` states them again, word for word, beside the inverse the client needs
(`wireOfControls`, `wireHold`). `tests/unit/client/wire.test.ts` holds each pair equal on 2,000 random lever
samples, 200 random control states and five events, on a real island of two pilots.

## Request
Move the three (and `wireControlsOf`, their inverse on the server) to a module src/client may import, for
instance `src/sim/island/wire.ts` exported from `src/sim/island/index.ts`, and re-export them from
`src/universe/messages.ts` so that nothing else changes. `src/client/net/wire.ts` then imports them and the
equality test goes.
