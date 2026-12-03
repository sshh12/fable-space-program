Status: open
From: server-persistence (builder 8, 2026-12-03)
Owner path: src/client/planning/{request,compute,providers}.ts (netcode-client's), a new home both sides may import; tools/dev/boundaries.test.ts stays as it is
Blocking: the brief's API line "the planning endpoint (the same pure functions as the client's providers, cached per vessel and target revision)": the ROUTE is built and answers 404 on every process until a handler can be made in server/

## Problem
`POST <api>/api/plan` is in the API (server/api/api.ts, builder 8): a live session's token as a bearer, the body a
plan request's JSON (up to 64 kB), the answer the handler's status and JSON text to the byte, the scope the
caller's ACCOUNT (an answer computed from one account's request is never handed to another's), the token's own
rate (2 a second after 10) in front of it. What it calls is given by its shape:
`(body: string, scope: string) => { status: number; body: string }`, which is exactly
`PlanningHandler.handle` of src/client/planning/providers.ts.

server/ cannot make one: `PlanningHandler`, `computePlan`, `requestProblem`, `planKey`, `revivePlan` and the
request's types live in src/client/planning, and the boundary rule (tools/dev/boundaries.test.ts: "server/ never
imports the client, the presentation, bots/ or deploy/") is right to forbid that import. The code itself would be
at home on either side: `request.ts` and `compute.ts` import src/core and src/sim only, and the handler adds
nothing but a map and a clock. netcode-client's builder 5 said the same from its side (its hand-off: "a home
that server/ may import for `PlanRequest` and `computePlan`").

## Evidence
`grep -n "^import" src/client/planning/compute.ts src/client/planning/request.ts`: `@/core/contracts/*`,
`@/core/math/*`, `@/sim/bodies/bodySystem`, `@/sim/nav/launchWindow`, `@/sim/orbit/*`. `PlanningHandler`
(providers.ts lines 181 to 260) uses `createBodySystem`, `computePlan`, `requestProblem`, `planKey`,
`revivePlan`, `encodePlan`. tests/unit/server/api.test.ts holds the route against a stand-in of that shape.

## Requested change
1. A HOME under src/sim (it may import src/core and src/sim, and both src/client and server/ may import it), for
   example `src/sim/plan/{request,compute,handler}.ts`: `request.ts` and `compute.ts` moved as they are,
   `PlanningHandler` and `stillAnswers` moved out of providers.ts; src/client/planning re-exports them, so no
   caller of the client changes. (src/net is not that home: it imports src/core only.)
2. Then, in server/ (this package's next builder): one `PlanningHandler` over the isolate's `BodySystem`'s
   library, made where the game role makes its `Api` (`ApiDeps.plan`), ON A THREAD OF ITS OWN: `computePlan`
   is the client's worker's work, and the game process's main thread holds the gateway and the writer. A
   worker like server/shard/host.ts's, one request at a time, is the size of it.
3. Until then the client keeps its own providers (the in-process one and the worker), which is what it flies
   today; `httpPlanningEndpoint` gets 404 from every `api` candidate and says so.

## Workaround in place
The route takes its handler from the program entry's services by shape (`RoleContextLike.services.planning`,
server/roles/game.ts): an entry that may import the client's code could hand one over today. Nothing does:
deploy/main.ts is platform-delivery's, and a handler on the main thread is the thing item 2 avoids.
