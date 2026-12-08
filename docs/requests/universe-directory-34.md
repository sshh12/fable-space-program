Status: resolved (universe-directory F16, 2026-12-08), commit d944acd5. `sessions.seatCraftOf` / `seatInput`: the `seat` input of an attach (`takeSeat`) and of a pilot who rejoins an island that came back (`hostGone`) names `craftId`, her own craft with a command part (the first in the row's order), WHEN THE VESSEL HOLDS A CRAFT WITH A COMMAND PART THAT IS NOT HERS; else no craft, as before (a vessel of hers alone: the input is byte for byte what it was, the helm's craft is hers). The host's carried seats (`CarriedSeat.craftId`, `host.reseat`) and the debug mutators' remake (`sessionSupport`) keep and give again the craft of a seat that was not the helm's. Switch `seat.ownCraft`; case tests/universe/seat-craft.test.ts (on the commit before it Bob sits in Ann's ferry; with it in his station, aboard, the helm Ann's, and after Ann's undock each in her own craft at its helm). YOUR CASE (tests/unit/client/docking.test.ts, two pilots) RUNS BY ITSELF FROM d944acd5: every seat line passes (start, apart, docked, end) and the vessels each session followed; it is RED at :406, `enters` 3 for Ann (2 for Bob) against 1. THE ENTERS ARE THE WIRE'S UNCARRIED CALLS, NOT A DOCK OR AN UNDOCK (`HostMessages.entersOf` by reason, a probe of the case: no 'moved' and no 'epoch' enter anywhere): Ann {entered, 'input seat' at Bob's attach, 'command lights' at Bob's undock as the station's helm}, Bob {entered, 'command lights' at Ann's first undock}; on the commit before it with the skip taken out the total is the same (Ann 2, Bob 3: then Ann flew both undocks). `enters === 1` for two pilots needs carriers on the wire for a `seat` input and for an undock command (messages.ts `UNCARRIED`; request universe-directory-6); the expectation is the client's to restate.
From: netcode-client (builder 9, 2026-12-07)
Owner path: src/universe/sessions.ts (`takeSeat`: the island's `seat` input of an attach, about line 477)
Blocking: yes for "two piloted vessels through a dock and an undock over the wire" (netcode-client's fix round, the lead's item 3 on contact-docking's 3a66d9f1); no for a pilot alone in her craft

## Problem
AN ATTACH SEATS ITS PILOT IN THE CRAFT OF THE VESSEL'S HELM, NOT IN A CRAFT OF HIS OWN. `seatPilot` lets an account
attach to a vessel that holds a craft of its own with a command part (the docked assembly of his station and
another pilot's ferry), and `takeSeat` then gives the island `{ kind: 'seat', vesselId, aboard: true }` WITHOUT
`craftId`. The island (`IslandInput` 'seat', src/sim/island/island.ts about line 3503) seats a pilot whose input
names no craft "in the craft of the vessel's helm". So the owner of the station sits in the ferry's craft, and at
the undock - "every pilot leaves an undock in her own craft" (the lead's rule; contact-docking's 3a66d9f1) - he
leaves in the OTHER pilot's ferry, aboard it, and his own station goes on with nobody at its helm.

## Evidence
tests/unit/client/docking.test.ts (netcode-client, builder 9), the case "two pilots through a hard dock and an
undock over the wire": the mated pair of tests/unit/docking/dockSession.ts ('station'), its first craft (the
ferry, `t-dock-tandem`) Ann's and its second (the station, `t-dock-tandem-2`) Bob's
(`InProcessServer.addScenarioCraft(..., { owners: ['ann', 'bob'] })`); Ann attaches, then Bob. The seats the
server's island holds (`Island.seatOf`), on the working tree of netcode-client's commit that adds the case:

    at the start  ann a~t-dock-tandem~112588898261/t-dock-tandem at the helm, bob a~t-dock-tandem~112588898261/t-dock-tandem aboard
    apart         ann t-dock-tandem/t-dock-tandem at the helm,               bob t-dock-tandem/t-dock-tandem aboard
    docked        ann a~t-dock-tandem~112588905176/t-dock-tandem at the helm, bob a~t-dock-tandem~112588905176/t-dock-tandem aboard
    at the end    ann t-dock-tandem/t-dock-tandem at the helm,               bob t-dock-tandem/t-dock-tandem aboard

Bob never sits in his station: after the first undock his station `t-dock-tandem-2` flies with nobody at its helm,
and he is a passenger in Ann's ferry through the dock and the second undock. The case skips itself while this
holds (it asks Bob's seat after his attach) and runs by itself from the commit that cures it.

## Requested change
The seat an attach gives the island names the craft of the attaching account: `takeSeat` (and every other place
that seats an account in a vessel by `{ kind: 'seat', aboard: true }`: src/universe/hostGone.ts about line 372,
src/universe/sessionSupport.ts about line 179, the host's `reseat` of src/universe/host.ts about line 2346 when
the carried seat has a craft) passes `craftId`: the account's own craft in that vessel with a command part (the
first in the vessel's order when it owns more than one), or the helm's craft when it owns none there (a pilot
attaching to a vessel she owns no craft of is refused by `seatPilot` already). WHAT MUST NOT CHANGE: a pilot
attaching to a vessel of a single craft of hers sits where she sits now; the helm stays with its pilot (a vacant
helm is taken, an occupied one is granted by a `helm` input, as now).

## Workaround in place
None in the client's harness (the seat is the universe's). The client holds what the server's island holds of
the seat (`island.seatOf`): with the universe as it is, Bob's session shows him in Ann's ferry, without a resync
or a reversal.
