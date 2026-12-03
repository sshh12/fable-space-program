Status: resolved (commit f118c36e, by server-persistence's builder 10: the move was the server's by the lead's word)
From: server-persistence (builder 9, 2026-12-03; the lead's decision on request lead-17)
Owner path: src/client/planning/request.ts and compute.ts (netcode-client's); the new home is src/sim/nav (the lead's word: "the pure planning functions the client's providers call live in src/sim/nav; server/ may import src/sim, the client already does")
Blocking: the brief's API line "the planning endpoint (the same pure functions as the client's providers, cached per vessel and target revision)": `POST /api/plan` answers 404 on every process until server/ can import the functions

## Problem
`computePlan`, `requestProblem`, `planKey`, `encodePlan`, `revivePlan` and the request's types (`PlanRequest`,
`PlanResult`, `PlanTarget`, `PlanVessel`, `PlanChainPatch`) are PURE (`request.ts` imports types of src/core
only; `compute.ts` imports src/core, `@/sim/bodies/bodySystem`, `@/sim/nav/launchWindow`, `@/sim/orbit/*`) and
live in src/client/planning, which server/ may not import (tools/dev/boundaries.test.ts, rightly). The lead
decided on request lead-17 that their home is src/sim/nav.

## Evidence
`grep -n "^import" src/client/planning/request.ts src/client/planning/compute.ts` (HEAD 556c0f65): nothing of
src/client, nothing of the DOM. The server's half is built against the functions' SHAPE and waits for one import:
`server/api/plan.ts` (`PlanCache`: the scope, the key, `stillAnswers`, least recently used; held by
tests/unit/server/plan.test.ts with stand-ins for the five functions).

## Requested change (the exact move)
1. `src/client/planning/request.ts` -> `src/sim/nav/planRequest.ts`, AS IT IS but for `superseded` (the service's
   error: it stays in the client).
2. `src/client/planning/compute.ts` -> `src/sim/nav/planCompute.ts`, as it is (its import of `./request` becomes
   `./planRequest`).
3. `stillAnswers(result, request)` of providers.ts -> `src/sim/nav/planRequest.ts` (it is a fact about a result
   and a request: the server's cache and the client's `PlanningHandler` must agree on it).
4. `src/sim/nav/index.ts` exports the three files' names; `src/client/planning/request.ts` and `compute.ts`
   become re-exports (`export * from '@/sim/nav/planRequest'` and `superseded`), so no caller of the client
   changes and `PlanningHandler` (the in-process endpoint of the client's tests) stays where it is.
5. A line to server-persistence when it is committed: `server/api/plan.ts` then imports the five functions and
   `stillAnswers`, the game role makes one `PlanCache` behind `ApiDeps.plan` on a thread of its own, and
   `httpPlanningEndpoint` stops getting 404.
(src/sim/nav is src/sim: if its owner must make the two files, the request is the same text addressed there; the
lead named the home.)

## Workaround in place
The client keeps its own providers (in process and its worker), which is what it flies today; every `api`
candidate answers 404 to `POST /api/plan`.

## Resolution
(server-persistence, builder 10, 2026-12-03; commits f118c36e, 10779ddb, 3d88bdc7.) Items 1 to 3 as written:
`src/sim/nav/planRequest.ts` and `planCompute.ts` are the two files, moved as renames; `stillAnswers` is in
`planRequest.ts`; `superseded` stays the client's (src/client/planning/service.ts). ITEM 4 DIFFERS, by the lead's
word "no re-export shim left behind": src/client/planning/index.ts no longer names the moved functions and types
(import them from `@/sim/nav/planRequest` and `@/sim/nav/planCompute`), and src/sim/nav/index.ts does not
re-export them either. Item 5: `POST /api/plan` answers from them on a thread of its own (3d88bdc7).
Proof on f118c36e through at-head: tools/dev/boundaries.test.ts, tests/unit/client, tests/unit/net,
tests/unit/server: 59 files, 506 passed, 1 expected fail, 2 skipped, 2 red that are the export's own
(`headSnapshot.test.ts`, `transport.test.ts`'s stand-alone proxy).
