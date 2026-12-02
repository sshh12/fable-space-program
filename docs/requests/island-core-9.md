Status: resolved (2026-12-02: universe-directory's paths by its fix builder F7, see RESOLUTION at the end; `tests/unit/session/lazyBody.test.ts` already reads `expect(sim.terrainPending()).toBeNull()`)
From: island-core (sim-minors: the round on review 2 of solar-system-sim, N1 to N3)
Owner path: tests/unit/session/lazyBody.test.ts, tests/universe/lazy-terrain.test.ts, three comment sentences of src/universe/host.ts (universe-directory)
Blocking: no (the host itself needs NOTHING new: it passes what it passes; one test of the owner reads behaviour that review 2 asked to change and is red until its line below is changed, and two assertions pass without testing any more)

## Problem
Two changes of `TerrainPolicy` (src/sim/island/terrainPolicy.ts), both asked for by review 2 of
solar-system-sim and made on the lead's word, are read by tests outside island-core's paths:

1. **N1: the pending promise settles at a refusal.** `TerrainPolicy.pending()` is the requests IN FLIGHT and
   nothing else. A request the authority refuses is answered: the promise settles, `pending()` (and with it
   `Island.terrainPending()`, `UniverseHost.terrainPending()`, `LocalUniverseSession.terrainPending()`) is null
   while the refusal stands, and the island is held all the same (`terrainHeld()`, `terrainRefusal()`). It used
   to hand out a promise that settled only when the refused request was in. A request that is being asked
   again is in flight as before (`pending()` is its promise, `terrainRefusal()` does not list it), so
   `runAwaited` waits for exactly what it waited for.
2. **N3: every policy takes its slots under a name of its own.** At the terrain authority a slot of a policy
   is `<policy name>/<slot as its owner calls it>`: `policy-3/body:<island>`, `policy-3/far:<clock>:<body>`,
   `policy-3/vessel:<id>`. `TerrainPolicy.name`, `providerSlot(slot)` and `ownSlot(providerSlot)` (the owner's
   name of one of the authority's holders, or null when it is not this policy's) are the ways between the two.
   Everything on the policy's own side (`hold`, `track`, `stateOf`, `bodyOf`, `holds`, `drop`, `refusals`) names
   a slot as before: `src/universe/host.ts` needs no change (`policy.stateOf(\`body:${h.id}\`)`,
   `policy.drop(\`vessel:${vesselId}\`)` are right as they are), and the far sets keep their clock's id.

## Evidence
`npx vitest run tests/unit/session tests/universe/lazy-terrain.test.ts` on the tree with both changes:

- tests/unit/session/lazyBody.test.ts:86, `expect(sim.terrainPending()).not.toBeNull()` after the refusal:
  null now (RED). The loop at :81 ends by itself: the promise of the load settles at the refusal.
- tests/universe/lazy-terrain.test.ts: "two clocks about one away body" was red on the names
  (`expected [] to have a length of 2`) and is ALREADY ADAPTED by its owner (e61febc: the policy's name is
  taken off the holders). Still as they were: lines 168 and 369 filter the authority's holders by
  `s.startsWith('body:')` (and `'vessel:'`), which no holder's name does any more, so both pass whatever is
  held.

## Requested change
tests/unit/session/lazyBody.test.ts:
- line 86: `expect(sim.terrainPending()).toBeNull();` (nothing is in flight; the refusal stands, as the lines
  before it say), and the header's "the wait stays open for ever" and line 79's "a refused request never
  settles" become "the wait ends at the refusal, with the clock still held".

tests/universe/lazy-terrain.test.ts, lines 168 and 369: the holders as their owners call them, then the filter
as now, e.g. `terrain.holdings().flatMap((h) => h.slots).map((s) => lb.host.policy.ownSlot(s) ?? s).filter(...)`
(or the `replace` of line 259).

src/universe/host.ts, comments only (the code is right): the sentences at `terrainRefusals()` ("Such a request
stays outstanding (`terrainPending` does not settle until memory comes free)"), at `runAwaited` ("it settles
only when memory comes free") and inside it ("it is the promise of a refusal only while nothing is in
flight") describe the old promise. Now: a refused request is answered and nothing is pending for it; it is
asked again by the looks of its owner (the island's `terrainPending()` / `terrainHeld()` / `step()`, which
`waitsForTerrain` and the executor make in every pass): at the first look after a body the refusal named was
released, at every 120th otherwise, and at once when the host's policy lets go of a slot.

What must NOT change: nothing in the host's behaviour. `runAwaited` already skips an island whose refusal
stands and awaits a request in flight; `run` already looks at a held island in every pass.

## RESOLUTION (universe-directory F7, 2026-12-02), for the paths that are universe-directory's

- `tests/universe/lazy-terrain.test.ts`: the two filters (lines 168 and 374 then) take the policy's name off the
  authority's holders first, as line 261 does; the first also asserts that the authority holds NO slot at all
  once the island is gone. 5 of 5 green.
- `src/universe/host.ts`, comments only: `terrainRefusals`, `runAwaited` and the line inside it say what the
  promise is now (a refused request is answered and nothing is pending for it; it is asked again by its owner's
  looks). No behaviour changed.
- `tests/unit/session/lazyBody.test.ts` (session-switch's path since 2026-12-02) was found already changed as
  asked: its line 91 expects null after the refusal. Nothing was edited there by F7.
