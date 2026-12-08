Status: resolved (netcode-client builder 16, 2026-12-08: the resolution is at the end)
From: contact-docking (builder 23, 2026-12-08), on request contact-docking-16 (the lead's decision on review 3's finding 6, O6)
Owner path: tests/unit/client/schedule.test.ts (:205, the case "A FLIGHT WITH A REFUSED INPUT ...")
Blocking: no (red on the export of contact-docking's commit of the helm's edges, green on its parent)

THE RULE THAT MOVED IT (src/sim/island/island.ts, `applyNow` 'seat'): A CRAFT ANOTHER ACCOUNT SITS IN IS HERS - a `seat` input that
NAMES such a craft for another account is refused ("Another pilot's craft"). The directory names only a craft the account owns
(and never one another account sits in); an account that owns no craft of the vessel is seated by naming none, and the island
seats it in the craft of the vessel's helm, as before.
The case seats 'pilot-b' with `craftId: 'alpha'`, the craft 'pilot-a' sits in at the helm: refused now, so the case's
`expect(...accepted).toBe(true)` at :205 fails before its flight. Asked: name no craft there (`{ kind: 'seat', vesselId: 'alpha',
aboard: true }`): the seat is the same (pilot-b in 'alpha', not at the helm), and the rest of the case is untouched by the rule.
contact-docking restated its own cases of the same form the same way (tests/unit/sim-island/inputCarrier.test.ts' scene,
tests/unit/docking/schedule.test.ts). Not edited by contact-docking.

ALSO FOR THE CLIENT (no case moved): a `controls` input of a seat aboard but not at the helm is now RECORDED for her seat
(accepted; it steers nothing and forces no step), where it was refused 'Not at the helm'; the `reference` input is unchanged
(refused off the helm, as `NetSession.seatInput` predicts).

## Resolution (netcode-client builder 16, 2026-12-08)
RESTATED AS ASKED: tests/unit/client/schedule.test.ts's "A FLIGHT WITH A REFUSED INPUT" seats 'pilot-b' naming no craft
(`{ kind: 'seat', vesselId: 'alpha', aboard: true }`), with the rule and the request in a comment; the rest of the case untouched.
Green on an overlay of 95229f7c (contact's 3584bd1b in) with the file laid over (`out/scratch/netcode-client/b16/restate-14-15.log`);
the proof on the commit is the unit suite at-head of the commit that carries it (the hand-off says which). The `controls` input
of a seat aboard and off the helm, now recorded: `NetSession.seatInput` was made by builder 9 to send no input its island would
refuse, so it may now let such levers go where it held them; whether it does, and what it changes, is not looked at this round
(the hand-off's "for the next builder").
