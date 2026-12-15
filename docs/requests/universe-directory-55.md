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

## 2026-12-15, universe F26: THE LAWS AS BUILT, AND WHERE THE CODE SAID SOMETHING THE RULING DID NOT KNOW

Cases (each the review's probe made a case, red on 2c2cef30 before the cure, its twin switch red after; first red line in the
hand-off, section F26): tests/universe/review3-time.test.ts (F1, F2), review3-seat.test.ts (F4, F7), review3-terrain.test.ts
(F3), review3-clock.test.ts (F5, F9), review3-behind.test.ts (F6, F10), review3-records.test.ts (F11); mutation.test.ts (F13 (a)).
The commit and its proofs: this request's status line when they are in.

- F1 AS WRITTEN, with one addition the code needed. The situation is read before any fork (`timeRules.unchangedBy`: a raise
  that her own situation answers with the rate she is on - launch range, the ladder, physics - is answered with its limit and
  forks nothing; on the live clock, a cohort, and as a guest). THE WAY BACK: from the pad a join of the clock her pad's interval
  is of, when her own clock is not ahead of it, is no leaving of the pad (`padRejoin`; it also skips the join distance - she
  stands where her booking puts her, beside the next pad as before); a join at the tick she stands at is no jump and needs no
  coasting (`U8.sameTick`: the reverse of a fork, which leaves under thrust). AND THE KEY: `rejoinOffer` offers REJOIN to the
  live clock to a pilot alone on a private clock of her own that asks no warp and stands at or behind the live tick
  (`U8.ownRejoin`) - without it a pilot had no key to press.
- F2: THE LADDER CANNOT PASS A LIMIT OF 6 IN 10 s THAT COUNTS EVERY RAISE, and no rules value may change this round. AS BUILT:
  never counted - a lower or equal rate, a stop, a hold, an answer, an unlink, a follow; counted - a link, a meeting, an
  ask-to-advance, a jump, a warp-to, a rate raise that is a proposal on a shared clock; A RAISE OF HER OWN RATE IS A CLIMB: not
  counted while it goes above every rate she asked since the window's first raise, counted otherwise (`AccountRec.timeClimb`,
  stored as the window's times are). The ladder walked key by key passes; a flood is bounded by the ladder's length and the
  limit (12 + 6 plans a window). THE REPLAN CPU BUDGET (26) IS NOT IN FORCE IN THE PRODUCT: the server hands no `cpuMs` (no
  file of server/ names it) - the server's to say; it is in request server-persistence-27, which carries the session layers'
  half (both windows still refuse a STOP until it is done).
- F3 AS WRITTEN, against 5.6 rule 6 as built ("a clock does not advance while an object it paces waits for its body"): the hold
  sat in four places (`waitsForTerrain`, `step`, `advanceTo`, `land`), all four now read the island's own members only; a far
  object that lacks its body waits by itself (`FarSet.lagging`: its events and Reduced steps are made at their own instants when
  the body is in). `tickFar` (a clock with no island: nobody's) still holds its far set.
- F4: path 2 of -51 FLOWN AND CURED (the case is the review's B2): the seat the island holds in its queue travels with the vessel
  (`host.seatsOf` carries a seat the directory gave that the island has not applied, in the craft the directory chose), and a
  seat the directory gives while the vessel is between islands names its craft (`PilotRec.seatCraft`); Bob's `armPort` on Ann's
  ferry is refused ("Not a port of your craft"). PATH 1 (her own assembly, its id retired by a dock in the gap) NOT FLOWN, NOT
  BUILT: it needs the host's word of a seat refused at its stamp (-51 way (b)). THE FUZZER: its pilot invariant is restated in
  both lanes (a seat in a tombstone, a seated pilot on no clock, a seat in another's craft - the island lane); THE ISLAND LANE
  DOES NOT GAIN DOCK, UNDOCK AND PADS this round (not built).
- F5 (a) AS WRITTEN for every proposal and ask-to-advance (`passesUnasked`): idle passes only between linked pilots, connected;
  a lost member passes only where she is forked off (U16, the clock's own proposal, her vessel hers alone), never an
  ask-to-advance (every vessel of the group goes); unanswered at the ready-check it is refused and the asker told "Not answered
  by X: a pilot's clock moves only by her own word. Your way on: part from them - undock, leave their reach - and warp alone".
  (b) WHERE A PLAYER READS THE PARKED RULE TODAY: only the rules screen, src/shell/rulesView.ts:211 - "Alone you may run up to
  30 days ahead of everyone else (6 years for a station part)" - which says what SHE may do, not that others may carry her parked
  ship that far; the census carries `limitTick` per row (the client uses it for the solid window, src/client/net/census.ts:69)
  and no screen shows it. SHE CANNOT SET IT: the wire's `advanceLimit` command is answered "has no mechanics on this server yet"
  (server/shard/core.ts, `ISLAND_COMMANDS`). (c) AS WRITTEN, narrowed by the code: the reservation is released when the
  stranger's island stands LATER than her ship's own time (the live tick, or her head where that is ahead); an island at that
  time keeps U4's order (she is seated IN it: rules-u1-u5 ORDER and near-one-island, two pilots 60 m apart, need it). THE
  DISTANCE FIRST: the wire has no form; a notice goes with every seat ahead of the live clock ("You are seated 24.0 hours ahead
  of the live clock: ...") - for ANY seat ahead, not "more than a minute": that number would be a rules field. (d) not built.
- F6 (a), (b), (d) AS WRITTEN (`U18.forkKeeps` in `forkVessel`; `U18.splitOwn` in `splitIsland`: the part that leaves an island
  behind goes onto a private clock of its own at 1x keeping the key; `merge.oneClock` states U3's line in `decideMerge`). (c) THE
  WORK's OWN COUNTS ARE PER ISLAND, NOT PER VESSEL (`host.workCounts`: seven counters of the island), so the account cannot be
  named "by the work's own counts": AS BUILT the second notice names the account whose craft make most of the island's vessels
  (each vessel counted for each owner; the work's terms are per vessel or pair) - "Why: this island carries more than a server
  steps in real time, most of it BOB's craft (3 of its 4 vessels). Part from them - undock, leave their reach - and REJOIN
  returns you to real time." (a notice of its own, kind info: the first, "Behind: this island cannot hold real time", is the
  server's tests' and the client's word). (e) THE FIGURES, from the weights of 2026-12-15 at 833 units a tick: FREE PIECES of one
  account - an island steps 8.977 + 1.836 a piece on the free path, so some 448 free pieces before it is behind; long before
  that the rules take them: 24 pieces of debris an account (`expiry.debrisPerAccount`), fragments under 50 kg gone after 60 s,
  12 at most a collision, debris 2 h after it drifts clear of every craft, and an island over 64 vessels welds its debris
  (`docking.islandVesselBudget`). CRAFT IN CONTACT: 9 hold, 10 fall behind (step-cost.test.ts, `THE NUMBER`: the pair pass's piece
  measures dominate, 344 units a step at 9, 1,093 at 10) - and no expiry rule removes a craft: ten docked or touching craft of one
  account beside another pilot are the case the allowance does not carry.
- F7 AS WRITTEN: the reservation of a ship whose pilot is aboard at hold is refused ("Its pilot is aboard, at hold"), so nothing
  claims or docks it (`hold.aboard`); dock and undock take every pilot aboard, the held included (one statement of who is aboard;
  no switch: nothing reaches it while the reservation is refused); leaving hold refuses first what the seat would refuse, while
  she still holds. rules-u6-u11's U8 hold case restated (it said "passive for every purpose: another island may reserve it").
- F9 AS WRITTEN, and the code said one thing more: A HOST IN THE DIRECTORY's OWN ISOLATE STATED THE DIRECTORY's EPOCH AS IT
  STANDS (`UniverseHost.epochOf` reads the record), so a new epoch alone fenced nothing in process: a restorer now states the
  epoch it was given the islands at (`restoredEpoch`), and its `restored` after a second `hostGone` is refused. The restore's
  notice ends "What you did in those 0.1 s is lost with that server: the flight was flown again without it." NOT BUILT: the
  watch of an island no host reports (a stated number of passes is a rules field: protocol 12's list).
- F10 AS WRITTEN: a departure is told to the pilots of her island and those linked with her; an arrival to the members within the
  join distance of where she arrives and those linked with her (`arrivalConcerns`).
- F11 IN PART: `unlink` of a name that is no account is refused and makes nothing; cooldowns are dropped when read past their
  time; `heard` loses an island when it dissolves. NOT BUILT: tombstones and removed-vessel ids (deleting a tombstone moves its
  id into `goneIds`, a set that grows the same: the cure is the identity scheme - a count per launched craft - which is a change
  of every id's source, not of this round), `meets`.
- F8, F12's probe, F13 (b): see the hand-off's STATE.

PROTOCOL 12's LIST (not built): `time.awayTime` (F5 (d)); an answer form for an attach that would seat a pilot ahead (F5 (c),
with its threshold as a rules field); a rules field for the passes after which an island no host reports is declared gone (F9).

## 2026-12-15, universe F27: 58e5730c's RESTORE LANE (TWO SEEDS) TRACED AND CURED; F7's COST; F8; F12's ENGINES

THE TWO SEEDS (the lead's item 1). WHICH RULE: seed 977 differs with F26's switch `hold.aboard` (F7) alone on and passes with it
alone off; every other of the 22 switches, alone on or alone off, changes nothing (out/scratch/universe-directory/f27/sw977.out).
THE FIRST WRONG ROW's CAUSE, read from every call each run made of each island with its hash after it (f27/ops977.txt,
ops547.txt): A RAILS LANDING THAT AN ARMED MEMBER BOUNDED WAS JUDGED IMPLIED BY THE RULE AND NOT WRITTEN (`host.rails` read the
Armed tier after the advance, when the member had left it), SO A REPLAY ASKED THE ISLAND FOR EXACTLY THAT TICK, SHORT OF ITS
GRID, AND AN AUTHORITATIVE ISLAND UNDER THE CUT STANDS THERE: THE RESTORED ISLAND WAS STEPPED FOUR TICKS ONE BY ONE WHERE THE
ISLAND THAT WROTE THE JOURNAL HAD MADE ONE RAILS ADVANCE. A latent fault of F19's `implied` rule, which F7's cure made frequent:
an island beside a pilot who holds admits a copy of her ship at every look, is refused its reservation, removes it, admits it
again - and a checkpoint written right after such an add (977: ..976; 547: ..160) is where the replay began; that an Armed
member at the advance's start is what bounded the landing is shown by the cure (with it counted, both seeds 0; without, both
differ), not by a probe of the tier itself.
Not a cure that keeps something in memory, not an order of a map: the journal said less than the call that was made. THE CURE:
an Armed member at the advance's start also makes the landing a row (`journal.armedBefore`); case tests/universe/
fuzz-islands.test.ts "seeds 547 and 977 on hosts of a shared universe", red on the head without it, its twin red. Its commit and
proofs: this request's status line and the hand-off, section F27.
F7's COST, FOUND WITH IT, NOT CURED YET: the admit-refuse-remove cycle above runs at every look (every 4 ticks in 977: a `denied`
reservation write and two journal rows each time) for as long as she holds beside another pilot's island. Its cure is mine
(no copy of a held ship is admitted while she holds; or a refusal stands until she leaves hold) and is next after F8.

F11's REST - WHAT THE IDENTITY SCHEME NEEDS, SAID BEFORE IT IS BUILT (the lead's item 3). READ FROM THE CODE: NO ID's SOURCE NEEDS
TO CHANGE. Since contact-docking-14 (src/sim/vessel/ident.ts, S1-S8) ids are unique BY CONSTRUCTION: a launched craft's id is the
directory's counter per vehicle, kept in the store (`meta/ids`); a piece's solo id is one (part origin, count) and a part takes
each count once; an assembly's is `a~<lowest vessel id>~<tick>`. The directory's `issuedIds` (live rows, tombstones and `goneIds`)
is a GUARD against a failure of that construction, not the source of uniqueness - with ONE legitimate reuse it must allow: a
tombstone REOPENED when its id is derived again (a craft alone again after an undock bears its solo id, which was its vessel's
before it docked; the same two docked, parted and docked within one tick). So:
- A TOMBSTONE CAN GO when no craft that could bear its id again lives (the craft whose solo id it is is in no live row: destroyed,
  expired) AND its arc retention has passed (lineage readers follow `mergedInto`/`splitInto`); an assembly's tombstone once its
  clock is past its tick by the arc retention. What that needs: a tombstone keeps the craft whose solo id it bears (today it keeps
  `crafts = []`) - one field more in its stored row, absent in an older store (such a tombstone goes by age alone) - and the sweep
  asks the directory's craft index whether that craft lives.
- A REMOVED ID (`goneIds`, the store's `removed` rows) CAN GO after a stated age: its crafts are gone and no construction makes
  it again. The guard is then weaker for ids older than the age - a construction fault after that age would enter a vessel where
  it refuses one today. THE AGE: `expiry.arcRetention` (24 h by default: "sampled arcs of worldlines are reduced to their end
  points after this long") - a field that exists, so no field is added; a number of its own would be a rules field (a wire
  change, protocol 12's list), and one written into the code is refused by rule 7.
- WHAT IT COSTS A RESTORE: nothing in time; fewer rows read. A restore reads tombstones with or without the new field (without:
  the age rule), and the `removed` rows the store still holds; a store written before the rule holds every removed row and the
  first sweep after it deletes those past the age (one batch of deletes, size the number of removed ids).
- `meets` bounded the same way: a meeting's record goes when the meeting is answered or its proposal's timeout passes.
NOT BUILT YET (item 3, after -51 path 1 and the fuzzer's dock lane).
