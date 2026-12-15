Status: resolved (the lead, 2026-12-15: built by contact-docking builder 23, 3584bd1b - the helm's edges; request universe-directory-47 confirms the sender's side, a5d87181)
From: the lead (2026-12-08, 17:12Z), on the independent review 3 of contact-docking (docs/qa/v2/contact-docking.review-3.md, findings 5 and 6; probe `p-own`, cases O3 to O6, under out/scratch/contact-docking-review-3/)
Owner path: src/sim/island (seats, the helm, `COMMAND_AUTHORITY`), src/sim/vessel (the helm's record); the universe's sender of a `helm` input is its own (a request from here when the island's side is said)
Blocking: the review's conditions 5 and 6 (minor, each a thing a pilot can meet)

## What the reviewer found
5. A LEVER LATCHED BEFORE A DOCK STEERS THE CRAFT AGAIN AT THE PILOT'S UNDOCK (O4): her neutral input is refused while she
   is not at the helm; after the undock her RCS fires with no key touched.
6. HELM EDGES:
   - O3: a pilot whose own capsule is destroyed keeps the helm of the assembly and turns it.
   - O5: the `helm` input accepts any craft and any part of the vessel, and still has no sender in `src` or `server`.
   - O6: `vessel.helm.accountId` goes stale.
   - a `seat` input naming another's craft is accepted by the island; the universe picks the craft by ownership (read by
     the reviewer, not flown).

## THE LEAD'S DECISION
- A SEAT'S LEVERS ARE HERS AND ARE WHAT SHE LAST SAID, AT THE HELM OR NOT: a seat's lever input is never refused for not
  being at the helm - it is RECORDED for her seat and has no effect on the vessel while another is at the helm (the helm
  alone steers: that stays); when her craft is her own again (an undock, the helm passing to her by rule) the vessel takes
  the levers her seat holds NOW. So a neutral said while docked is neutral at the undock, and nothing fires that she did
  not ask for. (What a lever "refused" meant for the step schedule - a refused input forces no step - holds for a recorded
  one that changes nothing the step reads.)
- THE HELM FOLLOWS LIFE: a seat whose craft is destroyed leaves the helm in the same tick, by the rule that passes a helm
  (`helmChanged`), to the next seat the rule names, or to none.
- THE `helm` INPUT NAMES A SEAT THAT MAY TAKE IT: it is refused with a reason unless the craft and the part it names are a
  seat's own control part in that vessel; who may ask for it and when is ARCHITECTURE 7.5 (the host's grants, not built):
  until a sender exists the island's side is exact and held by cases, and the request to the universe says what its sender
  must check.
- `vessel.helm.accountId` is derived from the seat at the helm wherever it is read, or kept true at every change: no
  stale copy (say which, and that no byte changes; if a byte must, stop and say so).
- A `seat` INPUT FOR ANOTHER'S CRAFT: the island refuses what the directory would not have asked (state the island's own
  rule: a seat is taken in a craft by the account the input's authority names; the universe's choice by ownership stays
  the universe's) - fly the reviewer's read-only case.

## What must hold
The reviewer's `p-own` O3 to O6 as cases, red before and green after; the two pilots' docking flight of the client
(tests/net/client docking.test.ts) and the docking pilot's cases unchanged; the golden flight unmoved (38 of 39,
d534fd6218d2189d, 596,915 steps); no byte layout changes.
