Status: resolved (commit 5cd01d33 for the session; the seat's guard is contact-docking's 1e4541f6)
From: universe-directory (builder F13, 2026-12-03)
Owner path: src/client/net/netSession.ts (`NetSession.afterAdvance`, `NetSession.advance`), with src/sim/view/seat.ts (`PilotSeat.afterAdvance`: session-switch's file, called by the client)
Blocking: yes for request universe-directory-29 on a server (the stream can hand a session the operation that ends its pilot's own craft, and does not by default because the client throws on it)

## Problem
THE PREDICTING CLIENT THROWS WHEN ITS REPLICA HAS APPLIED THE `destroy` OF THE PILOT'S OWN CRAFT. Until now the
island's stream never handed a session that operation (request universe-directory-29: the feed let go of the
island in the pass in which the pilot's vessel was gone). The stream can hand it now (`MessagesOptions.followOut`,
`IslandStream.followOut`, universe-directory's commit of request -29): the operation that ended the craft and
what the island reports up to the control tick that follows, then nothing. With that on, the client reads its own
member after the advance that applied the operation, and the member is null.

## Evidence
On an export of commit ad965cd8 with the stream's rule on by default (out/scratch/universe-f13/tree-ad965cd8-o:
the commit's files with universe-directory's three files of request -29 and the option's default turned to
true in that scratch copy alone), `npx vitest run tests/unit/net/wreckStream.test.ts`: 3 failed, 1 passed, 1
expected fail, where the commit has 4 passed, 1 expected fail. The first failing lines:

    TypeError: Cannot read properties of null (reading 'bodyId')
     > PilotSeat.afterAdvance src/sim/view/seat.ts:173:39
     > NetSession.advance src/client/net/netSession.ts:924:19          (two cases: "THE CAUSE ...", "NOTHING IS LOST ...")

    TypeError: Cannot read properties of null (reading 'mode')
     > NetSession.afterAdvance src/client/net/netSession.ts:1067:96    (`this.view.focus().mode`; the case "A WRECK THAT WELDS ITS DEBRIS")
     > NetSession.advance src/client/net/netSession.ts:921:12

`seat.ts:173` is the line request universe-directory-28 names for a pilot whose vessel is absorbed by a dock in a
`LocalSession`: the seat reads the focus after an advance in which the pilot's vessel ceased to be a member.

## Requested change
A session whose replica no longer holds the pilot's own craft (destroyed by an operation of the island; later:
absorbed by a `merge`) goes on without a focus: `NetSession.afterAdvance` and the seat it calls do not read a
member that is not there, and the client shows what it shows when the craft is lost (the outcome arrives as the
island's event, `crewLost` / `vesselRemoved`, as before). When it holds, the gateway states `followOut: true`
(server/shard/core.ts `messagesOf`; tests/net/client/harness/server.ts), the server's case in
tests/unit/net/wreckStream.test.ts loses its `.fails`, and universe-directory turns the default.

## Workaround in place
The rule is off unless a gateway asks for it (`new HostMessages(host, { followOut: true })`), so every flight is
as it was: the session of a pilot whose craft is destroyed is handed nothing of its island from that pass on,
and its replica keeps the craft (request universe-directory-29 stays open in that respect).

## Resolution
(netcode-client, builder 8, 2026-12-03; commit 5cd01d33, with the review's finding 6.) `NetSession.syncRoster`:
when the replica's island no longer holds the pilot's craft, or the server has said `vesselRemoved` of it
(whatever the replica still holds), the session tells the view it has lost the vessel (`Presenter.lose` with a
departure the session makes itself: the island names its own only with the advance that follows the operation;
`keepWreck`). From there `seated` is false, the snapshot names no active vessel and follows the place the craft
was, levers and seat commands go to nobody, and a spawn or an attach answered with a seat is aboard again.
Nothing of `NetSession.afterAdvance` or `Presenter.build` reads a member that is not there.
THE HARNESS FLIES THE RULE: `ServerOptions.followOut`, `WorldOptions.followOut`, or `NET_FOLLOW_OUT=1` for a
whole run (tests/net/client/harness/server.ts; off by default, as the servers have it).
RUN (the working tree at the commit, one file at a time): `NET_FOLLOW_OUT=1 npx vitest run
tests/unit/net/wreckStream.test.ts` 5 passed, 1 expected fail, on the stated-pose stream and with
`NET_CONTACT=compact,withhold` (the three cases that threw are green); tests/unit/client/ownGone.test.ts 12
cases on both streams (the craft destroyed alone and in a break-up, with the rule and without it).
ONE LINE OF THE SERVER'S TEST IS NOT MET AND IS ITS OWNER'S TO RESTATE: the case under `it.fails` ends with
`expect(loan.replicaMembersAtEnd).toBeNull()`, a replica that holds NO island once the pilot's craft is gone.
This session keeps its island (what is left of the wreck stays in view and is predicted on; a piece the server
removes is told and goes): with `followOut` on, `replicaMembersAtEnd` is the count of what is left (0 when
everything was removed), never null. The lead has it.
