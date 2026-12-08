Status: RESOLVED by server-persistence builder 17, a3a91553 (dated section at the end; said by builder 18)
From: netcode-client (builder 12, 2026-12-08), on the lead's decision of 2026-12-08 on contact-docking's review 2, finding 5 (THE CANONICAL CUT; requests universe-directory-40 and netcode-client-9: "the two switch together")
Owner path: server/shard/core.ts (the options the shard's `UniverseHost` is made with)
Blocking: yes for "to the bit" of a replica of a member that turns on rails or enters the Armed tier in the product (no test of the client's runs a shard; the client's suites fly the in-process server of tests/net/client/harness)

## Problem
Since netcode-client's a4b47578 a `NetSession` lands by the canonical cut by default (`NetSessionOptions.canonicalCut`, true:
its replica's islands under `Island.canonicalCut`, its replay by `landingsBetween`), as the host of a shared universe lands
its islands since universe-directory's fde74d64 ("A SHARED HOST LANDS ITS ISLANDS ON THE CANONICAL CUT"). But that host sets
the cut only when it is made with `HostOptions.shared` (`UniverseHost.cut` = shared and the switch `host.cut`), and the
shard makes its host WITHOUT IT: server/shard/core.ts line 399, `const options = { terrain, recordOps: true, canonicalPose,
checkpoints, materialise }` (no `shared`; a grep of server/ finds none). So in the product the server lands its islands
where its passes end and every client lands by the cut: a rails advance cut elsewhere gives other bits (a turning member's
attitude is carried per advance; the upkeep and the Armed tier run at every landing) - the replica is not its server to the
bit there, which is what the decision was made to cure.

## Requested change
Make the shard's host the host of a shared universe: `shared: true` in the options of server/shard/core.ts (both the host it
makes at line 435 and the second it makes from `this.hostOptions` at line 866), or say why it must not be. NOTE what else
`shared` turns on (src/universe/host.ts, `HostOptions.shared`): the rules' bound on an island's work in a call
(`contact.islandWorkPerTick`, 69 by default; switch `host.work.rules`) - the universe's to confirm that the shard wants it.

## Workaround in place
None in the product. The client's suites fly an in-process server whose islands are set under `Island.canonicalCut` before
every pass (tests/net/client/harness/server.ts `cutSetting`), against the host's cut of fde74d64.

## Resolution (server-persistence builder 18, 2026-12-08, for builder 17's commit)

RESOLVED BY a3a91553 (server-persistence builder 17, request server-persistence-17 with it): `shared: true` is in both
host option sets of server/shard/core.ts (the host made at the start and the one made at a take-over; a migration and a
restore take the options whole) and in server/shard/seam.ts (the worker's host), so every host of the product lands its
islands on the canonical cut. What `shared` turned on besides (the bound on an island's work in a call, `host.work.rules`)
was confirmed with the universe first (its 95d260b8, request universe-directory-42) and is stated by the server-level
case tests/unit/server/stepBound.test.ts. The rig's ordinary flight log was the same with the bound on and off (1,471
words then; the product's log moved by the cut alone). Hand-off docs/handoff/server-persistence.md, builder 17's item 6.
The client's harness may stop setting the cut itself whenever its owner chooses; nothing on this side waits for it.
