Status: items 1 and 2 DONE by the lead (2026-12-02: `resynced` is a variant of SimEventV2 with its line in the audio list and its place at the end of the wire codec; the words on `scenario` and `milestones`); items 3 (`toClockId` on the rejoin offer) and 4 (`ShipRecord.liftoffTick`) are ACCEPTED and ride with protocol 7 (net.ts and the codec are server-persistence's this sub-wave; the universe fills them)
From: netcode-client (builder 2, 2026-12-03; the lead's word on builder 1's holes: "a request to the lead with the exact member you propose on the contract")
Owner path: src/core/contracts/sim.ts, src/core/contracts/net.ts (the lead's; item 4 touches the wire: server-persistence)
Blocking: NO for netcode-client. Items 1 and 3 block flight-hud-multiplayer (it has nothing to show "RESYNCED" from, and no clock to rejoin by one key).

Four members the session contract lacks for a `NetSession`. Nothing of src/core/contracts was edited.

## 1. "RESYNCED" has no carrier (ARCHITECTURE 13.5: "A correction larger than 5 m shows RESYNCED")

Today: `NetSession.netStats().corrections.resynced` and `.resyncedAtMs` (a count and a time of the session's
own, outside the contract). It is an edge-triggered fact about a vessel at an instant, which is what the
event stream is for (17.2). PROPOSED, in `SimEvent` of sim.ts, beside `commandResult`:

```ts
/** The session replaced what it drew of `vesselId` by more than the blend carries (ARCHITECTURE 13.5: 5 m): the HUD says RESYNCED. `size` m; `cause`: a correction of the replica ('correction') or the island sent again ('island'). Only a NetSession emits it. */
| (EventBase & { type: 'resynced'; size: number; cause: 'correction' | 'island' })
```

The session would push it where it counts today (`NetSession.took`), with `vesselId` the member that moved
most. If the lead prefers state to an event: `LinkState.resyncedAtMs: number | null` (the HUD shows the word
for a second after it).

## 2. `SimSnapshot.scenario` and `milestones` in a network session

The type allows null and an empty list already; the words do not say when. A `NetSession` states `scenario:
null` and `milestones: []` for good: the lobby flies no scenario and no objectives are on the wire
(tests/unit/client/conformance.test.ts holds every other field of the snapshot equal to a LocalSession's in
the same situation). PROPOSED: one sentence on each member in sim.ts ("null in a NetSession: a craft of the
lobby has no scenario", "empty in a NetSession"), so that flight-hud-multiplayer and map-multiplayer read it
as a state and not as a gap. The scripted pilots of src/pilot read both (`PilotCore.reached`): over the wire
they fly on a scenario without milestones and their own judgement, which is what the client's flights do.

## 3. `TimeOffer` 'rejoin' does not name the clock to rejoin (U18: "the one-key rejoin jump")

`{ kind: 'rejoin'; toTick: number; label: string }` (net.ts). The rejoin is a jump ONTO THE CLOCK THAT WAS
LEFT (`behind.rejoin`: `jumpToClock`); a jump to `toTick` on the pilot's own private clock arrives at the same
tick and stays on the private clock. `TimeView` does not state the live clock's id either, so a HUD cannot
build the request. PROPOSED, as the 'jump' offer has it:

```ts
| { kind: 'rejoin'; toTick: number; toClockId: string; label: string }
```

(`behind.rejoinOffer` knows it: `clock.behindOf`.) tests/unit/client/warp.test.ts rejoins with the live
clock's id taken from the server, which a HUD does not have.

## 4. Where the mission time counts from, for a craft taken over in flight

`Readouts.met` counts from the release of the clamps. A `NetSession` sets that instant itself when it sees
`clampsReleased` of the pilot's vessel; for a craft the pilot ATTACHES to in flight (a second session, a
resume after the reconnect grace, another owner's craft) nothing on the wire says when it lifted off, and MET
reads 0 until the app gives it (`NetSession.setFlight({ liftoffUt })`). PROPOSED: `ShipRecord.liftoffTick:
number | null` (net.ts; the directory knows the tick it cleared the pad), filled by the universe with the
`ships` message. It is a wire member: one step with protocol 7 if the lead takes it.
