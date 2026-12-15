Status: open
From: the lead (2026-12-15), on independent review 3 of the package (docs/qa/v2/universe-directory.review-3.md, commit
b8fd821c, on 49d96896: NOT READY - thirteen findings, eleven of them confirmed by a probe)
Owner path: src/universe, tests/universe
Blocking: yes for players who do not know each other (the review's verdict); no for a single player's flight

# Request universe-directory-55: the lead's rulings on review 3

The review's probes and outputs are under out/scratch/universe-directory-review-3/ (`*.test.ts`, `*.out.txt`): each
finding's probe is the cure's first case. Findings are named by the review's numbers. Order of work at the end.

## Laws (each is the cure's sentence; the review's "smallest fix" is the starting point, not the limit)

F1. A TIME REQUEST THAT IS REFUSED OR CHANGES NOTHING MOVES NOBODY. The situation is read before anything is forked: a
    warp key on the pad or inside the launch range answers its limit and leaves the pilot on the clock she was on. AND A
    PILOT ON A CLOCK OF HER OWN THAT IS NOT AHEAD OF THE LIVE CLOCK CAN ALWAYS REJOIN IT, from the pad included.

F2. WHAT SLOWS OR STOPS TIME IS NEVER REFUSED FOR RATE: a stop, a hold, a lower rate, a cancel are taken whatever was
    asked before. The request limit counts only what raises a rate, jumps, or asks another pilot something - and stepping
    the warp ladder key by key from 1x to its top is ordinary play and passes: say what the limit protects (other pilots
    from a flood of proposals; the directory from a flood of plans) and set it there, in both session layers.

F3. AN ISLAND's FAULT IS ITS OWN. An island that cannot have its ground (a terrain store that refuses) or cannot afford
    its work leaves the live clock ALONE, with its own pilots told; no pilot outside that island is moved or told. A
    pilotless object that cannot be stepped is held as the expiry rules and rails allow; it takes nobody with it.

F4, and request -51's two paths. A SEAT NAMES ITS CRAFT AND IS GIVEN IN THAT CRAFT, OR REFUSED AND TOLD - wherever the
    craft has gone between the take and the stamp (a seat queued in an island its vessel leaves by value travels with the
    vessel or is refused); NEVER IN ANOTHER PILOT's CRAFT. The probe's `armPort` on Ann's ferry by Bob is the case: it is
    refused. The fuzzer's island lane gains dock, undock and pads, and its pilot invariant is restated so that it sees
    this finding and F7 (the review says why it cannot today).

F5. A PILOT's CLOCK MOVES ONLY BY HER OWN WORD. Decided, against the letter of 5.2 / U6 / U8b as built:
    (a) IDLENESS IS NOT CONSENT AMONG STRANGERS. An ask-to-advance to a pilot who is bound to the asker only by nearness
        or a dock WAITS FOR HER ANSWER, idle or not, and unanswered at the proposal's timeout it is REFUSED; the
        refusal tells the asker his way on (part from her: undock, leave the island's reach, warp alone). Idleness passes
        an advance only among pilots who LINKED their clocks by their own word (a standing permission), and never inside
        a reconnect grace.
    (b) A pilot is AWAY only by her own leave, her session's end, or a socket lost past the reconnect grace. Then her
        craft is parked and the parked rule holds as built: others carry it forward only within ITS OWNER's advance
        limit (the defaults stand: 30 days, a station 6 years; she can set it, 0 included). That rule is hers to see
        before it bites: say where a player reads it today.
    (c) AN OWNER's ATTACH TO HER OWN SHIP THAT A STRANGER's ISLAND HOLDS RESERVED AND UNTOUCHED RELEASES THE RESERVATION
        and seats her at her ship's own time (U8b iii / iv), as the review proposes. An attach that WOULD seat a pilot
        more than a minute ahead of the clock she is on is answered with the distance first; if the wire has no form for
        that answer today, the seat's answer carries a notice now and the form joins the next protocol step's list.
    (d) NOT BUILT NOW, for the next protocol step's list: a seated pilot with no input for a stated `awayTime` (tens of
        minutes) and not under thrust is unseated to parked - the cure for a pilot asleep in a shared station; it needs
        a rules field.

F6. THE ALLOWANCE STAYS ONE PER ISLAND: an island is one simulation and the allowance is what a host can step of it in a
    tick; the shard's capacity is counted on it. What changes is the truth told and the way out:
    (a) THE REJOIN KEY FOLLOWS EVERY PILOT: a fork off a clock that is behind keeps `behind` and `behindOf`.
    (b) AFTER A SPLIT EACH ISLAND IS ON ITS OWN: an island that parts from the weight holds real time by its own bucket
        and its pilots are offered the rejoin at once (not one clock's `behindRate` for both).
    (c) THE NOTICE SAYS WHY AND WHAT TO DO: whose craft weigh most in the island (the account, by the work's own
        counts) and that parting from them returns her to real time.
    (d) "An island that is behind does not merge with a live one" is observed by the review: make it a stated rule with
        its case.
    (e) Say, from the weights, how many free pieces and how many craft in contact of ONE account put a shared island
        behind, and what of the expiry rules already removes such pieces: a figure for the lead, no cap built now.

F7. A PILOT AT HOLD HAS NOT LEFT HER SHIP: no reservation, claim or dock of it by another is granted while she holds
    (granting it would move her ship in time without her word: F5); `dock` and `undock` move every pilot aboard, the
    held included; `leaveHold` changes nothing until the seat is given. Nobody is ever on no clock.

F8. THE QUEUE's COST IS LINEAR IN WHAT CHANGED: a spawn with 1,600 queued, and a pad freed, each under 5 ms on the
    development core; a pilot waiting is told her place when it changes by a visible step or every few seconds, not by
    one message per pad event for every pilot behind (1,595 messages for one pad today).

F9. EVERY "GONE" FENCES: a host declared gone again before it said `restored` gets a new epoch, and a `restored` of an
    older epoch is refused. With it the review's "smaller": something watches an island no host reports (after a stated
    number of passes it is declared gone); the restore's notice says the inputs of the lost interval are gone.

F10. A NOTICE GOES TO THOSE IT CONCERNS: a pilot's leaving or joining a clock is told to the pilots in her island and to
    those linked with her (U11), never to every member of the live clock.

F11. NOTHING A CLIENT CAN ASK MAKES A RECORD THAT NEVER GOES: tombstones and removed-vessel ids leave by a stated rule
    (when the last reference of their lineage is gone, or after a stated age); `unlink` of a name that is not an account
    is refused and makes nothing; the `heard` table, the cooldown keys and the meets are bounded the same way. Cases
    that run a year of sweeps.

F12. THE RULES PROMISE ONLY WHAT THE CODE READS. SAY FIRST, with a probe of two pilots in one docked assembly: who can
    fire which craft's engines, move whose propellant, arm and undock which port, hold the helm - against what
    `UniverseRules.docking` promises (engines and propellant not lent, the helm's policy, `helmRequestTimeout`). The law
    I expect to decide for: a pilot commands the craft her seat is in and what its owner lent, nothing else. Do not
    build it before I have read the probe's table.

F13. THE SWITCHES: (a) now - the guard that no switch can be off in the product scans server/ too. (b) LAST, after the
    cures above are proven: ONE MECHANICAL COMMIT REMOVES EVERY RULE SWITCH WHOSE CURE IS OLDER THAN THIS REVIEW, with
    its twin case (the live case stays and is what guards the rule; the commit before a cure is where its fault can be
    seen). 302 switches in 21 files are scaffolding left standing in the product. From then on a switch lives until its
    lane's next independent review. Proven by the suite, the golden flight and the island gate, each unmoved.
    The rules stated several times that the review names (where a pilot sits: four places; who is aboard: with and
    without holders; behind: per island and per clock) are each made ONE function as their findings are cured.

## Order

F1, F2 (what a player meets first, by the review), F4 with -51 and F7 (one craft's seat in another's hands), F3, F5,
F6 (a) to (d), F9, F10, F11, F8, F12's probe, F13 (a) with the first commit and (b) last. Each cure: the review's probe
made a case of the suite, red before; the lines of the lane on every code commit (tests/universe 0 red; the golden
flight 38 of 39 at d534fd6218d2189d, 596,915 steps; the island gate with shared hosts 1-1,000, 0 failed).
