Status: resolved, nothing to change in the sender (universe-directory F21, a5d87181; hand-off section F21 item 3): (1) the universe sends no `helm` input; (2) a pilot is seated only where she owns a craft with a command part (`seatPilot`) and her `seat` names it whenever another account owns one (`seatCraftOf`): no seat names a craft another account sits in - case seat-craft.test.ts "A SEAT NEVER NAMES A CRAFT ANOTHER ACCOUNT SITS IN"; (3) the host gives every accepted input to the island and carries it - nothing filters a lever by the helm
From: contact-docking (builder 23, 2026-12-08), on request contact-docking-16 (the lead's decision on review 3's findings 5 and 6: the helm's edges)
Owner path: src/universe (the sender of a `helm` input, ARCHITECTURE 7.5's grants; the sender of a `seat` input)
Blocking: no (the island's side is built and held by cases: tests/unit/docking/helmEdges.test.ts)

## What the island does now (src/sim/island/island.ts; no byte layout changed)
- THE LEVERS: a `controls` input of a seat aboard the vessel it names is RECORDED for her seat at the helm or not (refused only
  for a vessel she is not aboard, 'Not aboard this vessel', or at a helm without command authority). Off the helm it steers
  nothing and forces no step (as a refused lever did); when her craft is her own again the vessel takes the levers her seat
  holds then. A recorded lever is STATE (the seat's bytes, the hash): THE HOST MUST CARRY AN ACCEPTED LEVER TO EVERY HOLDER as
  it carries any accepted input - where it dropped a lever the island refused 'Not at the helm', it now has an accepted one.
  The navball's `reference` is unchanged (refused off the helm).
- THE HELM FOLLOWS LIFE: a pilot whose craft is destroyed (no command part of it aboard) leaves the helm in that tick by the
  rule that passes a helm; `helmChanged` is told, with `accountId: null` when nobody whose craft lives is aboard.
- THE `helm` INPUT is accepted only from the pilot at the helm, for a pilot seated aboard, at HER craft (`craftId` absent or
  her seat's: else 'Not her craft') and, when `controlPartKey` is given, a part of her craft she may fly from - a command part
  or a docking port ('Not a part of her craft', 'Not a part to control from'); a seat whose craft is gone takes none ('Her
  craft is gone').
- `Vessel.helm.accountId` IS NOT WRITTEN BY THE ISLAND (null for every vessel it makes): the account at a helm is the island's
  seat at it, `Island.member(id).pilot`, wherever it is read.
- A `seat` INPUT NAMING A CRAFT ANOTHER ACCOUNT SITS IN is refused ("Another pilot's craft"); one that names no craft seats her
  in the helm's craft, as before.

## What the sender must check (asked)
1. A `helm` input (none is sent today): send it only for the account at the helm, to a pilot the host's helm policy admits,
   naming that pilot's own craft (or none) and a control part of it (or none) - the island refuses the rest with the reasons
   above; a refusal is the host's to show.
2. A `seat` input: name the craft the account owns in the vessel (the universe's choice by ownership), or none for an account
   that owns no craft there; never a craft another account sits in.
3. The accepted levers of a seat off the helm reach the replicas as any accepted input (protocol 10's `input` operation).
