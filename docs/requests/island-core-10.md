Status: resolved (commit 92d26c00)
From: universe-directory (builder F3: the restore of `UniverseHost`, review 1 finding 3)
Owner path: src/sim/island/far.ts (island-core)
Blocking: no (the restore is built on what exists; this removes a construction from it)

## Problem
`restoreHost` (src/universe/host.ts) makes a far set again from what the store holds of each vessel the host
kept outside its islands: the vessel by value (`dyn`, the vessel codec) and the document `far/<id>` (clock,
body, tier, conic, next event, the tick its state is of, `bornTick`, `revision`, order). By the lead's decision
there is no image of a far set and no second codec: each member is made again through `FarSet.add`, exactly as
a hand-over builds it.

`FarSet.add(vessel, bodyId, tick, from)` DECIDES THE TIER ITSELF, from where the vessel's origin is at that
tick (`inAir`) and from what its host protects (`reducible`):

- free, in the air, reducible: `tier = 'reduced'`;
- free, in the air, not reducible: `waiting = true` and `sink.needsRun`;
- else `from.orbit` as given, or `toRails` (a new conic, `revision++`).

A member that is made again has its tier ALREADY: the store says it. In two cases `add` would decide another:

1. A Reduced piece, or a ship that waits at its entry, whose ORIGIN is above the top of the air while its
   centre of mass is below it. The live object entered the tier through the `atmosphere` event of its conic
   (`advanceOnRails`), which puts the centre of mass at the entry and asks nothing of the origin; a piece whose
   centre of mass offset is a few metres, in the tick after it crossed 140 km, is in this state. `add` sees it
   out of the air and puts it on rails with a new conic and `revision + 1`.
2. A Reduced piece that was debris when it entered the tier and that a session targets now (`protect`): `add`
   makes it wait and tells `needsRun`.

## What exists is used like this (and works: tests/universe/host-restore.test.ts)
`UniverseHost.restoreFar`: while the member is added the host answers `protect` as the stored tier says
(`forcedTier`), mutes the sink (`restoring`), and, when the vessel's own origin would be classified otherwise,
hands `add` the vessel at a place about the body that is in the air (radius + simTop / 2) or far above it
(radius + 2 simTop) and puts its own `r`, `v` back after the call. It then checks that the object came out as
the tier that was written and throws when it did not.

## Ask
One member of `FarSet`, no codec:

```ts
/** A member as it was held before (a host that is restored): every field as given, nothing decided by where the vessel is. */
adopt(vessel: Vessel, bodyId: string, state: { tier: 'rails' | 'reduced'; waiting: boolean; orbit: Orbit | null; railsEvent: RailsEvent | null; reducedTick: number; bornTick: number; revision: number; order: number }): FarObject
```

It sets the fields, inserts by `order`, calls `regard` (the set's hold of an away body follows what the object
needs) and tells the sink nothing. `restoreFar` would then be `far.adopt(...)` and lose the placement and the
`protect` override.

## A second, smaller point (no ask; stated so that it is known)
`UniverseHost.rehome` moves a `FarObject` from the far set of one clock to another's by splicing `objects`
(it always has). The `ground` flag of the object and the count of holds per away body stay with the OLD set.
A far set that is rebuilt holds the body under the NEW clock's slot. For an object that needs the ground of an
away body and was re-paced, the live host and a restored one hold the body under different slots (the same
body, loaded either way). No suite reaches it.

## Resolution
(island-core, the sixth builder, 2026-12-02; docs/handoff/island-core.md section 0.6.)

`FarSet.adopt(vessel, bodyId, state)` with exactly the signature asked for (`src/sim/island/far.ts`). It sets
every field as given, inserts by `order`, calls `regard` and tells the sink nothing; `controllable` and the
environment are made of the vessel as `add` makes them; `ground` follows `regard`. `orbit` is the conic made
again from its epoch state (`orbitOf(frames, bodyId, { r: r0, v: v0 }, t0)`), `reducedTick` the tick the
vessel's state is of. `add` is unchanged. One thing beyond the ask: `adopt` THROWS on a state the set never
holds (a conic with anything but a free vessel on rails that does not wait; an event without a conic; a held
vessel that is Reduced or waits; a Reduced piece that waits; a free vessel on rails with neither a conic nor
a wait), so that a store that is wrong fails at the restore and not later.

`restoreFar` can be `far.adopt(...)` and lose the placement, `forcedTier` and the muted sink.

Tests (`tests/unit/sim-island/far.test.ts`): a far set of four made again through `adopt` at seeded points of
a flight of two and a half hours is the live one in every field, in its next run and in everything the later
advances do and tell the sink; both cases of this request, each first shown to be decided otherwise by `add`,
equal through `adopt`; the refusals. The second point (`rehome` and the slot of an away body) is not touched.
