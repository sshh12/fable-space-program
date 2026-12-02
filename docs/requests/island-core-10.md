Status: open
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
