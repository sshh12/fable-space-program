Status: item 1 resolved (lead, 2026-12-01: the contract, commit 2aa6625, and the runners, the commit after it); item 2 is with fleet-data (the lead passed it on); item 3 is builder 3B's
From: universe-directory (wave 4.2, builder 3A: LocalSession)
Owner path: src/pilot/runner.ts, tools/sim/flyFrames.ts (session-switch), src/core/contracts/session.ts (the lead), data/defs/sites/ka-lae.json (the lead, with the pad limits)
Blocking: no. Each is a gap the first pass of session-switch's gate on LocalSession met; none stops the mission.

## 1. A headless loop hangs on a refused terrain load

`Island.terrainPending()` (and so `LocalSession.terrainPending()`) STAYS OPEN while the terrain authority
refuses a body for its byte budget (island-core hand-off 0.4). The session says so with `terrainRefusal()`
and in `time.limitedBy` (kind 'held'). Two loops await the promise without asking:

- `src/pilot/runner.ts:235`: `for (let p = sim.terrainPending(); p !== null; p = sim.terrainPending()) await p;`
- `tools/sim/flyFrames.ts:77`: the same loop.

Asked: before each `await`, ask the session for a refusal and end the run with `refusalText` of it (what
tests/unit/solar-system/transferFlight.test.ts does through a proxy, and tests/unit/session/lazyBody.test.ts
by hand).

For that the contract needs the member: `terrainRefusal` is `SimWorld`'s (src/sim/world/api.ts) and
`LocalUniverseSession`'s, not `LocalSession`'s. Asked of the lead: `LocalSession.terrainRefusal(): { reason:
'overBudget'; bodyId: string; ... } | null` (the type is `TerrainRefusal` of src/sim/island/terrainPolicy.ts;
the contract may not import src/sim, so the shape moves to src/core/contracts/terrain.ts), and `held` beside
it.

## 2. LC-1 of Ka Lae is narrower than the vehicle the mission launches from it

`data/defs/sites/ka-lae.json`, pad `lc-1`: `maxDiameter` 9.5 (the file says the two limits are provisional).
`analyzeVehicle` measures `meridian-lunar` a hair wider than 9.5 m (9.50x; the heavy class takes 9.56 m). So
`universe.spawn` of the lunar stack on LC-1 is refused as too large and offers LC-2 (the directory's rule,
`usablePads`: the pad's own limit where it states one), while the scenario `lunar-direct` stands the same
vehicle on LC-1. Asked: the pad's `maxDiameter` at the class limit (or removed, so the class limit applies).
Test that shows it: tests/unit/session/universe.test.ts, "a pad one of the session's craft stands on ..."
(it takes the pads that fit from the same rule, so it passes either way).

## 3. For builder 3B (src/universe/host.ts was in motion; hand-off 1.G states both with the fix)

- A piece a split makes inherits `Craft.joinedTick` of the craft it came off (`UniverseHost.craftsOf`), and
  `fragmentExpired` counts a fragment's lifetime from it: a fragment shed later than `contact.fragmentLifetime`
  after its craft's launch is removed the moment it goes passive (5 s after it came off in
  tests/unit/sim-world/debris.test.ts flown on LocalSession; 60 s on World). Fix: `joinedTick: island.tick`
  in `UniverseHost.bornOf`.
- A member the directory removes by its own rule leaves its island through the `remove` input before the
  `removed` effect reads it: `HostFate.vessel` is null and `bodyId` the root body. Fix: keep what left in the
  `islandInput` / `remove` case when the row is gone, and hand it to the `removed` case.

## Resolution of item 1 (lead's records agent, 2026-12-01)

**The contract** (`src/core/contracts/session.ts`, `terrain.ts`):
- `LocalSession.held: boolean` and `LocalSession.terrainRefusal(): TerrainRefusal | null`, as
  `LocalUniverseSession` and `World` have them. `TerrainRefusal` is the over-budget member of
  `TerrainLoadResult`, named in the terrain contract; `terrainRefusalText(r)` there is the sentence.
- THE RULE, in the terrain protocol of `LocalSession`: what `terrainPending()` does at a refusal is NOT part
  of the contract (its promise may stay open, or settle at the refusal with the clock still held), so a
  caller that awaits asks `terrainRefusal()` AFTER EVERY CALL of `terrainPending()`, before it awaits and
  before it takes a null to mean that the session can move.
- Every implementer states the two members: the fake session and the two lab simulations (never held,
  never refused: their terrain is all in memory), the four lab wrappers (the inner session's answer).

**The runners:**
- `awaitSessionTerrain(sim)` in `src/pilot/runner.ts` (exported by `@/pilot`) is that loop: null when
  everything is in, or the refusal that stands.
- `runLoop` (so `runHeadless`, `replayHeadless`, the mission harness and the transfer flights) STOPS WITH
  THE REASON `'terrainRefused'` and the refusal's sentence as `failure`; the result carries the last
  snapshot and the input log up to there.
- `tools/sim/flyFrames.ts` throws with the sentence and the frame count; `settleTerrain` of
  tests/unit/sim-world/helpers.ts fails its test with the sentence.
- `tests/unit/pilot/terrainRefusal.test.ts` flies both behaviours of the pending promise in front of the
  fake session: the refusal is returned, the run stops with the reason, not one step is asked of the held
  clock, a load that comes in is only waited for.
- The browser loop is as it was: it does not wait, shows the sentence in the time strip
  (`time.limitedBy`, kind 'held') and resumes by itself.

**Left with the owners of src/sim** (not edited: `src/sim/island/terrainPolicy.ts` is being changed today):
- `refusalText` of the terrain policy and `terrainRefusalText` of the contract are two statements of one
  sentence (src/pilot may not import src/sim, so the contract has it); the test above holds them equal.
  One line makes it one: `export const refusalText = terrainRefusalText`, with `TerrainRefusal` imported
  from the contract.
- `SimWorld` (src/sim/world/api.ts) still declares `held` and `terrainRefusal` beside the contract's:
  redundant now, harmless; it goes with World.
- Awaiting loops in tests that were left as they are: tests/unit/sim-world/protocol.test.ts (the protocol
  itself, on terrain that fits), tests/unit/sim-island/* (the island's own API, which those tests ask for a
  refusal where one can come), tests/unit/net/fixtures/record.ts (wire-protocol's recorder).

The mission on a clean worktree of HEAD (bba27c2) with exactly these changes: 39 of 39 at
`d534fd6218d2189d`, 596,915 steps (read from that tree's golden.json in the run's command).
