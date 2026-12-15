Status: open
From: contact-docking (builder 26, 2026-12-15), request contact-docking-23 item 1 (the lead's design on ruling 3(b) of netcode-client-17) - commit 0b2e11a2
Owner path: tests/universe/input-route.test.ts (the case 'an input the island does not take is told refused and is not acknowledged as applied', lines 243-269)
Blocking: yes for the line "tests/universe 0 red" on contact-docking's commits from 0b2e11a2 (this one case, red by the island's new law; nothing of src/universe breaks)

# Request universe-directory-52: an input of a seated pilot naming another member is HERS now - one case of input-route.test.ts asserts the old rule

## What changed under you

From 0b2e11a2 A PILOT's INPUT IS ADDRESSED TO HER SEAT (src/sim/island/island.ts `addressOf`; the law in words above `IslandInput`
in src/sim/island/api.ts; the client's section of request contact-docking-23 says it whole): a `command`, `controls` or
`reference` of an account that HAS A SEAT in the island is applied, at its stamp, to THE MEMBER HER SEAT IS IN; the `vesselId` it
carries is the sender's belief at her press and decides nothing (it is counted, `Island.counters.inputs.rebound`, where it is not
that member). The island's authority rules then judge it as before. An account WITHOUT a seat is judged by the member named, as
before (every one of the three is refused). No byte of the island's codec, of an input's layout or of the wire moved.

## The case that asserts the old rule

tests/universe/input-route.test.ts:258-262 - Ann, seated at the helm of 'alpha', is given levers naming Bob's 'beta' (one island)
through `UniverseHost.input`, and the case expects the island to refuse them (`receipt.accepted` false, the fate 'refused', told
'refused'). Under the law they are HER levers, latched in her seat on 'alpha': accepted, applied at once. RED ON 0b2e11a2's EXPORT
(contact-docking's gate, `out/scratch/contact-docking/b26/gate-0b2e11a2.log`: "expected true to be false", :260), GREEN ON
2803e142's (builder 25's gate on 7a2cd117 had tests/universe 0 red).

## Requested change

Restate the case so that its subject - an input the ISLAND does not take is told 'refused' and never acknowledged as applied -
is flown with an input the island refuses under the law. What the island still refuses of a pilot's three kinds is only what its
authority rules refuse after the address, or an author with no seat in the island. Either serves, for instance:
- a `reference` (or a helm's command, `sas`) of an account seated in 'alpha' but NOT at its helm - a passenger (a third account
  seated in Ann's ship after her, or Bob seated aboard 'alpha' in place of his own ship): refused 'Not at the helm';
- or an input of Ann after her seat has ended in the island, if the host still takes it to the island (the directory may refuse it
  first: then it says nothing of the island).
And, if you want the law itself held there: Ann's levers naming 'beta' are accepted and latched in HER seat on 'alpha'
(`island.seatOf('ann').controls`), Bob's seat untouched, and acknowledged as applied (fate 'atOnce').
(Nothing else of tests/universe was red on 0b2e11a2's export: 2692 passed, 4 red - this case and the package's known three.)
