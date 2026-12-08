# Request contact-docking-6: the lead's decision (2026-12-07)

The request (netcode-client, builder 9) shows two cases in which a replica is not its server's island to the bit:
members that no contact follows differ in their step counts and their parts' temperatures. The first cause is
traced (the two pilots: a seat that is aboard and not at the helm resends a `reference` input every 150 ms; the
island queues it, refuses it when it comes due, AND STEPS because an input is due; a replica is never told and
rails through that tick). The second (the pile: the server integrates every member while any contact is followed,
the replica solves no contact and rails) is the same matter seen from the other side.

## The law

WHERE AN AUTHORITATIVE ISLAND INTEGRATES IS PART OF WHAT ITS REPLICAS ARE TOLD. An island advances a tick either
by a step (every member integrated: forces, thermal state, the step count) or on rails; the two do not give the
same bits, so the SCHEDULE of steps is state a replica needs. A replica that has been sent everything up to a
tick advances to that tick by the server's schedule and holds every member no contact follows TO THE BIT. No
tolerance is introduced outside a contact (`contactTolerance` stays what it is, inside one).

## What that means, by owner

1. THE ISLAND (contact-docking, src/sim/island):
   - A REFUSED INPUT FORCES NO STEP. Whether an input that comes due is refused is decided before the island
     decides to integrate, from state that an advance on rails does not change (a seat, a helm, a membership).
     What can be refused when it is queued is refused then. The refusal is told to its author as today.
   - THE SCHEDULE IS IN THE OPERATIONS' LOG. Where the island integrated a tick for a reason a replica cannot see
     in the records it is sent anyway (a contact it follows, a due input that is not on the stream, anything else
     `mustIntegrate()` reads), the log says so: a record `stepped` for a run of ticks (first tick, count). A
     tick with an operation, an outcome due or a carried input needs no mark if the replica steps there by the
     same rule; state the rule in one place (`Island.steppedBy` or as it is named) so that both sides read it.
   - A REPLICA FOLLOWS THE SCHEDULE: `followOps` (or the replica's advance) integrates exactly at the ticks the
     log says and rails elsewhere; integrating without solving a contact is what it already does for its own
     members. The property, as a case of the package: for the two shared scenes and for a flight with a refused
     input, an island and a replica fed its log are one hash at every control tick for every member that has no
     outcome pending; and `decodeIsland(encode(island))` advanced by the log is `island` advanced, for an island
     in flight as for a fresh one.
   - `PilotSeat.sendReference` (src/sim/view/seat.ts) does not resend what its seat cannot change (not at the
     helm: nothing is sent). The golden flight is flown at the helm and must not move.
   - THE BYTES: the island's state does not change by this (the schedule is in the log, not in the island); the
     operations' encoding gains a record kind. Say in the commit's first line that THE STREAM CHANGES.
2. THE HOST'S STREAM (universe-directory, `HostMessages`): carries the new record as it carries every operation
   (no new wire message if operations travel as the island's own bytes; say if the wire's protocol number must
   move, and why). An input the wire has no carrier for still costs the island said again (request
   universe-directory-6 stands).
3. THE CLIENT (netcode-client): `NetSession` sends no input its island will refuse (built by its builder 9); its
   replica's replay advances by the schedule; the two cases that today assert THAT THE DIFFERENCE EXISTS are
   restated to assert that it does not (the pile's `agreesAtEnd`; the two pilots' unexplained ticks: 0), and
   the solo flights' 401,202 settled control ticks stay to the bit.

## Order

Contact-docking first (the record, the rule, the refused input, the seat), then the universe's stream, then the
client's replay; each names its commit to the lead. Until all three are in, the client's two cases keep their
assertion that the difference exists, named with this request.
