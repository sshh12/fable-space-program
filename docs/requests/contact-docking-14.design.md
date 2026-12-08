Status: design, for the lead (nothing is built; no file of the product or of its tests is touched)
From: the designer of this one problem (2026-12-08), on review 3 of contact-docking, finding 1 (docs/qa/v2/contact-docking.review-3.md)
Owner path: src/sim/vessel (ids.ts, split.ts, weld.ts, staging.ts, codec.ts, types.ts), src/sim/island (island.ts `issue`, codec.ts, ops.ts); src/core/defs (the alphabet of ids: a request); src/universe (the directory's refusal: its own, in motion)
Blocking: the review's verdict (its line A)

# contact-docking-14: VESSEL IDS UNIQUE BY CONSTRUCTION - the design

READ ON: src/sim as the export of 76a466c32653 has it (HEAD's src/sim while I wrote; no builder's uncommitted file).
PROBES OF MINE, READ-ONLY, on that export through the gate, one job at a time, every loop bounded - files and outputs
in out/scratch/contact-docking-design-14/ (git-ignored; each file's head has its command):

    node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=76a466c32653 -- npx vitest run --config C:/dev/fable-space-game/out/scratch/contact-docking-design-14/vitest.config.ts <d-names | d-fixtures | d-fuzz>

`d-names` (four smallest sequences of today's naming), `d-fixtures` (every id in the nine stored island fixtures),
`d-fuzz` (the fuzz of section 6 flown on today's code). A sentence that rests on reading and not on a run says "read".

## 0. In short

THE SCHEME. Every part has an ORIGIN - the craft it was launched in and its name there, which no other part of the
universe shares - and a COUNT of the pieces it has rooted. Both are the part's own state, in the vessel's bytes, and go
wherever the part goes. A piece is named by its root part: `<origin craft>~<origin name>` the first time that part roots
a piece, `<origin craft>~<origin name>~<count>` after. Nobody remembers an id and nothing is looked up when one is made:
the id is final when the vessel package returns it, and the island issues nothing. For a craft that never welds the
origin is its own lineage and name and the count is 1: `<launched craft>~<root>`, as today, with no byte to state it.

THE CODEC STEP. Vessel codec 6 (one optional block, written only by a vessel that has something to state; the ENDED block
of version 5 goes) and island codec 8 (its members' vessels are of version 6; no layout of its own changes).

THE LEAD DECIDES (section 7): whether craft ids are cured in the same step (the same state cures them; today one craft
id names two live craft, `d-names` N2); what is done about bytes of before that already hold the fault; three small
rules outside src/sim (the alphabet; the directory's standing-row arm; the journals that straddle the step).

## 1. The fault, from the code

### 1.1 What an id is made of today

| case | where | the piece's craft id | the vessel id derived |
|---|---|---|---|
| a separation: a decoupler, a joint that breaks, a cut or destroyed parts of a collision or a blast | `separateVessel` (split.ts:194): the component with part 0 keeps the vessel object, its id (:304) and every craft whose root part it holds, BY NAME (:248), or whose root no component holds (:250-254); every other component makes a new craft of what it takes (:297, `pieceCraft`, ids.ts:164) | `<parent craft id>.<instance id of the component's first part of that craft>` | one craft: `singleCraftVesselId` (ids.ts:180) = `<launched craft at the top of the craft id>~<craft.root>`: A LINEAGE AND A NAME, the path between dropped. Two or more craft: `a~<lowest craft id>~<tick>` (:303) |
| a fairing's petals | `jettisonPanels` (split.ts:394) | `<the fairing's craft>.<fairing>#panel<k>` | `<lineage top>~<fairing>#panel<k>` |
| a break by a collision plan, a blast, parts destroyed | `applyPlan` (island.ts:2818), `breakJoints` (:2884), `destroyMember` (:2852), the `split` and `destroy` operations (ops.ts:150, :171) | all through `separateVessel` / `destroyParts`: as the first row | as the first row |
| an undock | `undock` (dock.ts:203) -> `separateVessel` with no cut (:217) | the craft are who they were (a craft goes with its root) | each craft alone: `singleCraftVesselId` of its record again (split.ts:304, the `wasAssembly` arm) - the same craft, the same id; the piece with the most craft keeps the assembly's id |
| a break of a welded body | the weld (`weldDebris`, weld.ts:44) made the absorbed piece's parts PARTS OF THE BASE'S CRAFT under their own instance ids, or `<id>+<k>` where the base's craft has that name NOW (weld.ts:59-72: the names present, the first free k); the break is the first row | `<base's craft id>.<the part's name in the base's craft>` | `<the BASE's lineage top>~<that name>` |
| a piece moved to another island by value and broken there | its bytes hold its parts, its craft and the lineage's ended records; the break is the first row | as above | as above, then issued by THAT island (below) |

THE ISLAND THEN ISSUES (`issue`, island.ts:754; `issuedId` :723; `endedThrough` :733): the derived id as it is, unless
(i) a member keeps a record `{ lineage, root, through }` of it - made ONLY where a weld ended such an id (weld.ts:79,
ops.ts:230 and :287, island.ts:4393-4400), kept ONLY by vessels that hold a craft of that lineage (ended.ts), shared
when a vessel enters (island.ts:696) - or (ii) it is another member's NOW (`byVesselId`, :725); then `<id>~<n>`, n the
first from max(2, through + 1) that no member bears NOW.

So an id is a function of: the lineage of the craft the part was IN when it broke off, the NAME it had there, the records
of welds the members happen to hold, and who is a member of this island at this moment. It is not a function of which
part it is, and nothing in it says whether the id was ever borne by a vessel that is destroyed, elsewhere or stored.

### 1.2 The ways one id comes out twice (the smallest sequence of each)

`alpha`, `beta`, `gamma`: three launches of one vehicle (the same instance names). "The tower": `alpha~les` (craft
`alpha.les`, parts `les`, `les-jettison-motor`). "A cover": `<wreck>~apex-cover`.

1. THE NAME OF ANOTHER WRECK, THE FIRST BEARER ELSEWHERE (the reviewer's I1). [alpha's cover lives in another island]
   beta's cover welded into the tower; its joint cut -> `alpha~apex-cover`. Three operations. FLOWN TWICE IN A ROW
   (`d-names` N2): beta's cover through the tower, the piece leaves; gamma's cover through the same tower:

       N2 [beta] THE PIECE: vessel id "alpha~apex-cover", alpha~apex-cover[crafts alpha.les.apex-cover (parent alpha.les, root apex-cover); parts apex-cover; ended []]
       N2 [gamma] THE PIECE: vessel id "alpha~apex-cover", alpha~apex-cover[crafts alpha.les.apex-cover (parent alpha.les, root apex-cover); parts apex-cover; ended []]

   ONE VESSEL ID AND ONE CRAFT ID for two pieces of two wrecks, both alive, neither of them alpha's cover.
2. THE FIRST BEARER DESTROYED (the reviewer's I2; in flight her seeds 229651, 15838, 7919): the same with alpha's cover
   destroyed in this island. Nobody keeps an id an impact ended.
3. A COUNTED GENERATION (`d-names` N3; in flight her seeds 55433, 87109): alpha's own cover welded into the tower (the
   record: through 1); cut -> `alpha~apex-cover~2`; that piece destructed; beta's cover welded; cut:

       N3 the part that was beta's cover broken off: "alpha~apex-cover~2" (alpha~apex-cover~2[crafts alpha.les.apex-cover (parent alpha.les, root apex-cover); parts apex-cover; ended [...]]) - THE SAME ID AS THE DESTROYED PIECE: true

   Five operations. `through` is the highest generation A WELD ENDED, not the highest issued.
4. ENDED IN ONE ISLAND, DERIVED IN ANOTHER (hand-off 21.2, "what is not covered"; read): the cover welded in island 1;
   in island 2 a piece of alpha that never met a keeper of the record takes beta's cover by a weld and loses it by a cut.
5. A `+k` NAME (read: weld.ts:66-70 takes the first suffix free among the names PRESENT): beta's cover welded into a
   tower that holds a cover -> `apex-cover+2`; cut -> `alpha~apex-cover+2`; it leaves; gamma's cover the same way ->
   `alpha~apex-cover+2` again. (The fuzz's flights show such names stacked: `lyra-a+2+2`.)
6. THE ROOT'S NAME TAKEN BY ANOTHER PART (`d-names` N4; mine): the tower loses its root part `les` (the vessel and its
   craft `alpha.les` stay with what is left, as designed); beta's tower is welded into it and ITS root keeps the name
   `les` (free now); the joint cut:

       N4 the joint of that part cut: THE VESSEL OBJECT alpha~les[crafts alpha.les.les-jettison-motor (parent alpha.les, root les-jettison-motor); parts les-jettison-motor; ended []] || THE PIECE alpha~les[crafts alpha.les (parent alpha, root les); parts les,les-jettison-motor+2; ended []]

   `separateVessel` finds "the piece that holds the craft's root" by name (:248): the craft `alpha.les`, with its stage
   stack and whatever seat names it, goes to beta's tower; the vessel that was `alpha.les` is another craft under its
   old vessel id; and one call derives ONE id for both (N4 is flown at the vessel package alone; read: the island's
   membership arm then names the piece `alpha~les~2`).
7. CRAFT IDS, by the same road (`d-names` N1, N2; `d-fuzz`): `<parent>.<name>` recurs whenever a part of that name
   leaves that parent again - another wreck's part, or the same part welded back and cut again (islandBytes.test.ts:375
   asserts `alpha.les.apex-cover` for the second cover piece; the third is the same string). "Its id is not used again"
   (weld.ts:10, types.ts:92) does not hold. The reviewer's probes tell craft apart BY CRAFT ID: where the craft id is
   reissued with the vessel id (N2) they see nothing.
8. THE MEMBERSHIP ARM ON A REPLICA (read, not flown): `issuedId` reads who is a member NOW; a replica may hold a member
   its server has destroyed (ops.ts:66-70 says so of slots), and then the two issue different ids from one `split`.

HOW OFTEN, BY THE FUZZ OF SECTION 6 ON TODAY'S CODE (`d-fuzz`: 3 wrecks of one vehicle, 3 pieces each, two islands and
a store; seeded welds, breaks, destructions, moves by value, restores; 40 flights of 200 operations, 78 s):

    IN ALL: 40 flights x 200 operations: {"births":899,"welds":932,"breaks":899,"moves":399,"destroyed":293,"restores":420}; FLIGHTS IN WHICH A VESSEL ID WAS ISSUED AGAIN: 32 of 40 (the first at operation: least 2, median 30, most 97); in which a craft id was: 33; in which a move by value met a member of its own id: 3; THE LONGEST CRAFT ID BORN: 13 segments, w1.capsule-adapter.lyra-a.les-jettison-motor+2.les.les-jettison-motor.apex-cover.ascent-stage.capsule-adapter.les-jettison-motor.capsule-adapter.ascent-stage.capsule-adapter (operation 176), seed 71271

(The last figure is a second thing found: A CRAFT ID GROWS BY A SEGMENT WITH EVERY WELD-AND-BREAK ONTO A NEW BASE - with
history, not with the parts alive. The fuzz welds any two pieces; the island's own rules take the lighter into the
heavier, which is slower: not measured.)

WHY THE PACKAGE'S CASES DID NOT SEE IT (read): in every case that holds the law the pieces are OF ONE WRECK and the
first bearer is ended by a weld and by nothing else - islandBytes.test.ts:325-326 and retiredGrowth.test.ts make the
tower and the cover both of 'alpha' (`debrisOf(.., 'alpha', ..)`); wreckScenes' pile is all of 'pile' (wreckScenes.ts
:207-210); the flight of islandBytes.test.ts:507 looks only for an id A WELD ENDED borne again. No case welds across
two wrecks and breaks the weld, none destroys or moves a bearer before its name is derived again, and none holds a
craft id.

### 1.3 Why remembering more cannot close it

The id says a lineage and a NAME, and a name is not a part: after one weld across wrecks two parts of one name are in
one lineage, and the bearer of an id may be destroyed, in another island, or stored. Whoever issues must then know every
id of that form ever borne anywhere - knowledge that is not in the island, and that cannot be in a vessel's bytes without
growing with history. Each mending widened who remembers (the island's set, 3a66d9f1; the directory's tombstone; the
lineage's vessels, d4ae7194); each left the ids nobody present had seen end. The cure is an id that needs no memory.

## 2. The scheme

### 2.1 What cannot recur: the candidates

| candidate | what it needs, where | why not, or why |
|---|---|---|
| A. THE ROOT PART'S ORIGIN (the craft it was launched in, its name there) AND A COUNT ON THE PART of the pieces it has rooted | two strings and a number on the part, stated in the vessel's bytes only where they are not the default; one string on a craft whose own id is not the old rule's | CHOSEN. An origin belongs to one part for ever and a part takes each count once: the id is consumed, not remembered. The state is the part's: it survives everything the part survives and ends with it. Bounded by the parts alive. A never-welded craft states nothing and is named as today |
| B. A count of everything issued, per name, kept by the issuer and merged at a weld | (lineage, name) -> highest issued, in every vessel of the lineage (way 2 widened from "ended" to "issued"): merged at a weld, copied to every piece at a break, carried in the vessel's bytes through a move, a checkpoint and to a replica, as way 2's records are | NOT BY CONSTRUCTION: the issuers of one name are not together. alpha sheds a piece that holds part r; in island 2 that piece sheds `alpha~r`; in island 1 alpha's own remnant takes beta's r by a weld and sheds `alpha~r`: neither ever held the other's count. And it grows with history: every foreign name that ever passed (`r+2`, `r+3`, ...), in every vessel of the lineage (builder 17 measured way 2 at 441 records, 6 kB, for 21 pieces) |
| B'. the same count kept by the PARENT CRAFT, the id by the whole path (`alpha.les.apex-cover`) | a table in the craft record | the vessel id of a piece drops the path today (`alpha~apex-cover`): to be unique it would have to carry it - every existing piece id changes. Out |
| C. the tick of birth in every id (way 1 of 17.3c, ruled out by the lead) | nothing | every piece id changes, the golden flight moves. As a suffix only for a part's second piece it still needs a flag on the part, makes ids 12 digits longer, and a weld and a break of one tick collide |
| D. a serial from the directory or from the island | a counter | a replica must name a piece from its bytes and the log alone, a `destroy` operation states no ids, and an island must not ask |
| E. the origin written INTO the part's name at a weld (`apex-cover@beta`) | no origin field | the same information, but it changes part keys in every event and the names in stored bytes, and it still needs the count |

### 2.2 The rules

S0. THE ALPHABET. An issued craft id holds none of `/ ~ . @` and is never the one string `a`. A launch name (a part's
    instance id in a vehicle file) is lower-kebab (`INSTANCE_ID`, vehicleStructure.ts:30; the loader holds every library
    vehicle to it, loader.ts:413): none of `/ ~ . @ # +`. Derived names stay as they are: `<name>#panel<k>` (a petal),
    `<name>+<k>` (a weld's rename).
S1. ORIGIN. Every part has an origin (craft, name), set when the part comes into being and never written again. There are
    two such places (read: `createPart` is called nowhere else outside the decoder): `buildVehicle` (assemble.ts:302,
    behind `assembleVessel`) - (the craft id of its tree, its instance id); `jettisonPanels` - (the fairing part's
    origin craft, `<the fairing part's origin name>#panel<k>`).
S2. THE COUNT. Every part has a count, `rooted`: how many piece craft it has been the root of. 0 when the part is
    assembled. Raised by one in `separateVessel` each time a NEW craft is made with the part as its root (split.ts:297:
    `first`). A petal is made with 1 (it is the root of its own piece, split.ts:406). Changed nowhere else (but S7).
S3. THE ID OF A PIECE. The craft made in S2, its root of origin (c, n) and of count g after the raise, has the SOLO ID
    `c~n` when g = 1 and `c~n~g` when g >= 2. THE CRAFT KEEPS IT (`CraftRuntime.solo`; a launched craft's is its craft
    id). A vessel of one craft bears its craft's solo id: everywhere split.ts:304 and :409 call `singleCraftVesselId`
    today (a new piece; a craft alone again after an undock - the same craft, the same id, also when its root part is
    gone).
S4. THE CRAFT ID OF A PIECE. P the craft it leaves, m the root's name in P. `P.m` when its solo id is
    `<launchedCraftId(P)>~m` - the root is a part launched with this lineage under this name, rooting a piece for the
    first time: every piece craft of a world without welds. OTHERWISE `<launchedCraftId(P)>.<its solo id with @ for ~>`
    (`alpha.beta@apex-cover@2`): it hangs on the lineage's top, not on P's path. `parent` is P and `root` is m in both.
S5. WHO LOOKS FOR "THE CRAFT OR A PIECE OF IT" BY THE CRAFT ID'S PREFIX looks by the craft itself or a craft WHOSE
    `parent` IS IT - S4's second form does not begin with P. Two functions, each used one division deep (read):
    `findPartOfLineage` (ids.ts:114; called at island.ts:1316 and :2822) and `seatPart` (island.ts:216).
S6. THE WELD (`weldDebris`) changes no origin and no count: the absorbed parts become parts of the base's craft as they
    are. Their names as today (`+k`), with one addition: THE NAME OF THE BASE CRAFT'S ROOT IS TAKEN, also when that part
    is gone (`used` starts with `base.crafts[0].root`). So within a craft only its root part ever bears the root's name,
    and "the piece that holds the craft's root" (split.ts:248) is sound again (1.2, way 6).
S7. THE CLAMPS' WELD. The stage action that releases the launch clamps cuts them into sibling pieces and welds them into
    one inside the same call (staging.ts:186-196); the siblings never leave it. The count each sibling's root took in
    that cut is TAKEN BACK when it is welded into the first. (Without this the launch clamps of every flight would state
    a count, and the golden flight's bytes would move.)
S8. THE ISLAND ISSUES NOTHING. The ids are final when the vessel package returns. `IslandImpl.issue` stays as a GUARD
    that never throws: an assembly's piece whose `a~<craft>~<tick>` is another member's gets `~<n>` as today (unchanged;
    section 7); a solo id that is another member's - which the proof excludes for every part born under vessel codec 6 -
    raises the root part's count to the first generation whose id no member bears, the craft's solo id following, and is
    COUNTED (`Island.idGuard`, not state). Section 3.3 says when bytes of before can reach it.

WHAT EACH CASE OF 1.1 YIELDS:

| case | the vessel id | the craft id |
|---|---|---|
| a separation, a break, a petal, of a craft that never welded | `<launched craft>~<root>` (today's) | `<parent>.<root>` (today's) |
| an undock | the craft's solo id (today's, for every craft that exists) | unchanged |
| beta's cover cut off alpha's tower (the reviewer's I1, I2, I3 alike; wherever alpha's cover is) | `beta~apex-cover~2` | `alpha.beta@apex-cover@2` (parent `alpha.les`, root `apex-cover`) |
| gamma's cover through the same tower after it (N2) | `gamma~apex-cover~2` | `alpha.gamma@apex-cover@2` |
| alpha's own cover welded and cut (N3, islandBytes) | `alpha~apex-cover~2`, then `~3` (today's) | `alpha.alpha@apex-cover@2`, then `@3` (today: `alpha.les.apex-cover` both times) |
| N3's last step: beta's cover after alpha's `~2` was destroyed | `beta~apex-cover~2` | `alpha.beta@apex-cover@2` |
| N4: beta's tower welded into alpha's rootless tower and cut | the weld names its root `les+2`; the piece is `beta~les~2`; the vessel object stays `alpha~les` | the piece `alpha.beta@les@2`; the vessel object keeps `alpha.les` |
| a `+2` name twice (way 5) | `beta~apex-cover~2`, `gamma~apex-cover~2` | by the same |
| a part that never rooted, of another wreck (beta's motor cut off alpha's tower) | `beta~les-jettison-motor` | `alpha.beta@les-jettison-motor` |
| moved by value and broken anywhere | the same as where it was: the bytes hold all of it | the same |

### 2.3 Where the state lives, and how it survives

| | |
|---|---|
| a weld | the part objects move into the base's vessel with their fields (weld.ts:73); the `replace` operation carries the welded vessel's bytes to every holder |
| a break | the parts go into the pieces with their fields (`separateVessel` moves or clones the part objects); the raise of S2 is made by the same code on every holder |
| a move between islands by value | the vessel's bytes: nothing of the island it left is needed, nothing is shared where it enters (`shareEnded` goes) |
| a checkpoint and a restore | the island's bytes hold its vessels' bytes; an island decoded from them issues what the island issues (a function of the vessel alone) |
| a replica | names a piece by `separateVessel` on the vessel it holds: no island state is read, so the membership arm of 1.2 (way 8) is gone. A `split` still states its ids and is held against them; a `destroy` states none and needs none |
| the bound | at most one origin and one count a PART ALIVE, one solo id a CRAFT ALIVE; nothing a weld, a break or a destroyed vessel leaves behind. A part welded and cut N times costs the digits of N. S4 bounds a craft id by its lineage's launch (one hop to the top, then at most one segment for each part launched with it), where today it grows with history (1.2) |
| the cost | none per step. `shareEnded` (every member at every `add`) and `endedTo` (every member at every weld) go |

### 2.4 The proof

ASSUMED, and whose it is: (A1) launched craft ids are unique in the universe (the directory's counter, kept in its
state: core.ts:393-404). (A2) a part is in one vessel of the universe at a time (the universe's own law of hand-over;
of the admitted copies of a vessel only a granted one is ever touched, U4: read in host.ts `firstTouch`, not examined
further). (A3) the bytes were written under vessel codec 6 or hold no two parts of one lineage and one name (3.3).

P1. NO TWO PARTS EVER SHARE AN ORIGIN. A launched part's origin is (its craft id, its launch name): the craft id is
    unique (A1) and a vehicle file has no name twice (loader.ts:405). A petal's is (c, `n#panel<k>`)
    of its fairing's (c, n): that fairing is one part (induction), it makes its petals once (it is removed in the same
    call), k differs among them, and no launch name holds `#` (S0). Nothing else makes a part, and nothing writes an
    origin again.
P2. A PART TAKES EACH VALUE OF ITS COUNT ONCE. The count only rises, by one, at the making of a piece craft rooted at the
    part; it is part of the part's state wherever the part is (2.3), and the part is in one place (A2). (S7's taking
    back happens inside the call that raised it: the value it gives up was borne by no vessel that left the call. A
    restore puts a count back to a value of an earlier state of the same universe: what it then issues, that state
    issues - and the directory follows a restored island back, hostGone.ts about :241.)
P3. THE SOLO ID IS AN INJECTIVE IMAGE OF (ORIGIN, COUNT). c and n hold no `~` (S0), g is a decimal number of 2 or more:
    `c~n` reads back as (c, n, 1) and `c~n~g` as (c, n, g).
SO: a solo id is made of one (part, value of its count), and that pair occurs once in the universe's life. No sequence
of separations, breaks, welds, moves, destructions and restores makes a second piece craft with a solo id any piece
craft ever had - and the argument never asks what became of the first bearer: destroyed (its root part is destroyed
with it, or lives on elsewhere with its count), in another island or stored and not loaded (its parts are there and
nowhere else, A2), welded away (the root part carries its count into the weld: its next piece is the next value).
AGAINST THE OTHER KINDS OF ID: a launched craft's vessel id is its craft id (no `~`); an assembly's begins `a~`, a solo
id begins `<craft id>~`: equal only for a craft called `a` (S0 refuses it). A VESSEL OF ONE CRAFT BEARS ITS CRAFT'S
SOLO ID AND NO OTHER: at its birth (S3); as the vessel object of a separation it keeps both its id and its craft (S6
makes "the root's piece" the root's); out of an assembly it takes the craft's again (S3). So one solo id names one
craft for ever, and the same craft may bear it again after a dock - the law as the lead states it.
P4. CRAFT IDS. `P.m` (S4, first form) is made only for the part of origin (lineage of P, m) at its first piece: once in
    the universe (P1, P2). The second form is an injective image of a solo id and holds `@`, which no first-form segment
    holds (S0). By induction on the parent every piece craft id is made once.

### 2.5 What goes

src/sim/vessel/ended.ts whole; `Vessel.endedIds` and its merges in weld.ts, dock.ts, split.ts; `shareEnded`, `endedTo`,
`endedThrough`, `issuedId`'s record arm in island.ts; the `ended` / `welded` / `forget` hooks of ops.ts (a weld's two
operations are a `remove` and a `replace` and nothing more); the retired list held in the state copy's shape
(state.ts:106). `Island.retiredIds()` returns the empty list (kept one step: src/universe calls it and then carries
nothing). `Island.retire` stays as the reader of rows of before (section 5).

## 3. Nothing that exists changes its name

### 3.1 A craft that never welds

Its parts are where they were launched (dock and undock move no part between craft), under their launch names: every
origin is (the launched craft of its craft id, its instance id) - the default, not stated. A part roots a piece at most
once (its craft goes with it until it ends, and only a weld ends a craft): g = 1, the solo id is `<launched craft>~<its
name>` = `singleCraftVesselId` of today, and S4's first form applies: `<parent>.<name>` = `pieceCraftId` of today. The
launch clamps: S7. A petal: the fairing's origin is its own, so (c, `n#panel<k>`) is the petal's default, g = 1:
`<launched craft>~<fairing>#panel<k>`. The vessel object, the undock, the assembly ids: code unchanged. Nothing is
stated, so the vessel's body is version 5's without an ENDED block - version 4's - byte for byte (4.1).

### 3.2 The stored fixtures (`d-fixtures`: the nine blobs decoded by today's build)

| fixture (island / vessel codec) | members | what the probe found of every member |
|---|---|---|
| island-v1 (1 / 4) | `station`, `visitor`; flown on it docks: `a~station~112588900689` | launched craft: the id is the craft id |
| island-v2 (2 / 4) | `alpha`, `alpha~fairing#panel0..3`, `alpha~les`, `station`, `visitor` | every piece: "the old rule's id of its craft (= its id)", "root part aboard true" |
| island-v3, -v4, -v5 (3, 4, 5 / 4) | those and `old-a~apex-cover`, `old-b~fairing#panel0`, `old-c~apex-cover` | the same |
| island-v5b (5 / 4) | `alpha`, `beta`, `wreck-0..7~apex-cover`, `wreck-8~les`, `wreck-9~fairing#panel0`; flown on: `delta` added, `wreck-8~les` destructed | the same; a retired list of 8 ids (3.3) |
| island-v6 (6 / 5) | `alpha`, `beta`, `wreck-w~les` | the same; two ended records (3.3) |
| island-v6b, -v7 (6, 7 / 5) | `alpha`, `beta` | launched craft |

In all 62 members: no part renamed by a weld (no `+`), no two parts of one lineage and name ("twins: []"). So for every
piece the reading of 3.3 gives its root the origin (launched craft, root) and the count 1, and S3 yields the id it has;
its craft's solo id is the old rule's and is not stated. No continuation of a fixture makes a division (v1 docks; v5b
adds and destructs; the others none): the ids "after" are the ids "at".

### 3.3 The reading of bytes of before (vessel codec 1 to 5, island codec 1 to 7)

Ids are strings in the bytes: THE READING CHANGES NONE (the identity: injective). What it must supply is what older
bytes do not state:

R1. every part: origin := (the launched craft of its craft's id, its instance id).
R2. every part: count := 1 if its craft left another and the part bears the craft's root name; else 0.
R3. every craft: solo id := the vessel's own id where the vessel is of one craft (so a piece issued `<id>~3` by the old
    island keeps it); the old rule's (`singleCraftVesselId`) for a craft inside an assembly.
R4. THE ENDED RECORDS (a version-5 vessel's ENDED block; a version-2-to-5 island's retired list through
    `Island.retire`; a stored row's `retired` list the same way): a record (L, r, through t) RAISES TO t THE COUNT OF
    EVERY PART OF ORIGIN (L, r) the reader holds - in that vessel, or for an island's list in every member. A record
    that names no such part is DROPPED AND NAMED (`DecodeReport.endedDropped`, `Island.retiredDroppedOnRead`, the
    return of `retire`), as way 2's reader drops what no member can derive. THE RECORDS ARE THEN GONE.
R5. a piece whose own id is `<L>~<r>~<n>`: the count of its root part is at least n.

WHAT IT YIELDS. For a vessel read from such bytes, in an island all read so, THE ID THIS BUILD ISSUES AT A DIVISION IS
THE ID THE WRITING BUILD WOULD HAVE ISSUED, until this build makes its first weld there. By cases: no record for the
name - old: the derived id, or the next free `~n` from 2 when a member bears it; new: count 0 to 1, the same id, and
S8's guard gives the same `~n` when a member bears it. A record through t - old: `~<n>` from t + 1; new: the count
raised to t (R4), the piece is t + 1, the guard as before. (Way 2 kept a lineage's records equal on all its vessels in
one island, so a vessel that can derive `<L>~<r>` holds the record that bears on it.) In the fixtures: v6's `alpha`
(record `alpha~les` through 1, its tower `les` aboard) would shed its tower as `alpha~les~2` under both; v6's welded
cover `wreck-w~apex-cover~2` under both; v5b's `alpha~les`, `alpha~les~2` -> `alpha~les~3` under both.

WHAT IT DROPS. v5b: of the list's 8 ids today's reader drops 2 (`gone-2`, `gone~apex-cover`); this reading drops 3
more that name no part any member holds (`alpha~fairing#panel0`, `alpha~les+2`, `wreck-3~fairing#panel0`: the probe's
"parts of that lineage and name aboard: 0"). v6: none (both records name a part aboard). A dropped record guards
nothing under the scheme: its vessel can no longer derive that id unless the part itself arrives, and the part brings
its own count. ONE DIFFERENCE FROM THE OLD NEXT ID, and only for a record no flight can make: a record of a petal
(`alpha~fairing#panel0`) on a craft whose fairing is still aboard (v5b's `alpha` by its 26 parts - I did not list
them; the id was handed in by the host of that scene) - the old island would name the first petal `~2`; this one
names it `alpha~fairing#panel0` (the petal does not exist yet and has no count to raise). No fixture's continuation
jettisons it.

WHERE THE READING IS NOT INJECTIVE ON PARTS - THE ONE BOUNDARY OF "BY CONSTRUCTION". Bytes of before do not say where
a part came from. A part that a weld of BEFORE THE STEP brought across wrecks is read as a part of the lineage it is
in, under the name it has there (R1) - as the old scheme named it. If the lineage's own part of that name still
exists, the two have one origin (A3 fails for them): each can still derive the other's ids, as today, and where both
are members S8's guard separates them, as today's membership arm did; a weld this build makes later states the read
origin, not the true one. No stored fixture holds such a pair. Every part launched, and every weld made, under vessel
codec 6 is outside this. Section 7 asks what stores exist.

### 3.4 Which flights move

THE ORDER OF EVERYTHING IS BY VESSEL ID (the members' slots, the order they step in, the pair pass's order, the anchor,
the ties of the weld rules). So: a flight in which NO piece welded across wrecks breaks off again is named as today and
does not move (the golden flight; every own-wreck scene: `~2`, `~3` as before). A flight in which one does is another
flight from that break on: the piece has another id and stands elsewhere in the order. Those are the faulty flights
(which pinned ones are among them: section 7, item 11). EVERY FLIGHT WITH A WELD HAS OTHER BYTES (the block of 4.1 where
ENDED was; under S4 another craft id for a piece cut off a weld) and so other island hashes; its physics does not move
unless it is of the first kind (read: no order is by craft id outside assemblies).

## 4. The bytes

### 4.1 Vessel codec 6

THE BODY is version 4's blocks (STRINGS, DEFS, CRAFTS, VESSEL, PARTS, CARRIED), then ONE OPTIONAL BLOCK `IDENT` (tag
9), then LABELS. The ENDED block (tag 8) is not written by version 6 and a version-6 blob that holds one is refused.
`IDENT`, WRITTEN ONLY WHEN IT STATES SOMETHING:

- a count, then for each CRAFT that states (ascending craft index): the index; its solo id (a string reference).
  A craft states only when its solo id is not the old rule's (`singleCraftVesselId` as ids.ts:180 has it today).
- a count, then for each PART that states (ascending part index): the index; one byte of what follows (1 the origin,
  2 the count, 3 both); the origin as two string references (craft, name); the count as an unsigned integer.
  A part states its origin only when it is not (the launched craft of its craft's id, its instance id), and its count
  only when it is not R2's default.

The block's strings are interned after every other block's (as ENDED's were, src/sim/vessel/codec.ts:919): no other
block's bytes depend on it. A reader refuses a block that states a default, an index out of order or out of range, or
nothing: one vessel, one body. The block is in the state hash (it is in the body); a version below 6 cannot state it.

A VESSEL WITH NOTHING TO STATE HAS NO BLOCK: its body is version 5's without ENDED, which is version 4's, BYTE FOR
BYTE, and `stateHash` (the body's hash, no header in it) is what it was. That is every vessel none of whose parts ever
passed through `weldDebris` (3.1): THE GOLDEN FLIGHT'S HASH STANDS - it is made of the vessels' state hashes and of ids
(src/session/stateHash.ts), it stood when vessel codec 5 came the same way (d4ae7194), and it holds no weld (read: an
own-wreck weld would have moved it then). To be flown on the export of the change, as always.

WHAT A WELDED VESSEL COSTS: a former root welded in states a count (about 3 B); a part of another wreck its origin and,
if it rooted, its count (about 6 B, and its wreck's craft id once in the string table); a piece of generation 2 or more,
or rooted at another wreck's part, a solo id on its craft.

READING 1 TO 5: R1 to R5; what R4 dropped is in the report. WRITTEN IN VERSION 5 (the fixtures' "written again" rows and
the corpus; nothing in src or server writes an older version - `encodeIsland` and `encodeVessel` are called with one
only in src/sim/island/codec.ts itself): a vessel that states no origin, and no solo id but its own id where it is of
one craft, with its counts as ENDED records ((origin, count) for a part that is not its craft's root now, (origin,
count - 1) for one that is, of count 2 or more); any other vessel is refused, as version 4 refuses one that keeps
ended ids. (So a version-5 vessel read and written again in 5 is the blob wherever each of its records names a part
aboard and none stood above its root's own generation - the twins' case.) Versions 1 to 4 state none of it, as today.

### 4.2 Island codec 8

NO LAYOUT OF ITS OWN CHANGES. Version 8: every member's vessel is of vessel codec 6 (`wMember`,
src/sim/island/codec.ts:523; a member's outcome blob and the `add` / `replace` blobs follow `CODEC_VERSION` by
themselves). The reader takes 1 to 8: members of an island of 6 or 7 are vessels of 5, read by 4.1; the retired list
of an island of 2 to 5 goes through `Island.retire` (R4). Written in 6 or 7: vessels of 5 by 4.1's rule; in 1 to 5:
vessels of 4 and the retired list from the members' counts. WHY A VERSION AT ALL: the member's blob states its own codec version in its header, inside the
island's body - every island's bytes and `hash()` change with the vessel codec (as they did at 6), and a reader of 7
must refuse an island it cannot read rather than meet a vessel of 6 inside one it thinks it can.

### 4.3 The step, in the package's order (hand-off 21 and 24 show the form)

0. BEFORE ANY BYTE CHANGES (tests and fixtures only): `fixtures/island-v7b.bin`, written by the export of the last
   commit that writes island 7 / vessel 5, holding WHAT VERSION 7 CAN HOLD THAT THIS STEP READS ANEW AND NO FIXTURE
   HOLDS: a piece alive under a counted generation (`<id>~2`) with its lineage's record; a tower that welded and lost
   its own cover twice (a record through 2, the part aboard); a sibling of that lineage that keeps the record without
   the part; a tower holding the cover of ANOTHER wreck under its own name and one renamed `+2`; the piece the fault
   names (another wreck's cover alive as `<this wreck>~apex-cover`) with that wreck's own cover QUEUED AS AN `add` (the
   island refuses it at its tick: "Already a member") - the twins of 3.3. Its record states, besides the usual, WHAT
   THE WRITING COMMIT ISSUES for a list of divisions made on copies (each cover cut off, the tower's motor cut off):
   the ids this build must issue from the same bytes (3.3's claim, held on a fixture), and for the twins the one line
   where the guard answers.
1. THE CHANGE, one commit ("THE VESSEL'S BYTES CHANGE: VESSEL CODEC VERSION 6. THE ISLAND'S BYTES AND THE STREAM
   CHANGE: ISLAND CODEC VERSION 8"): the rules of 2.2, the codecs, the cases of section 6. On its export: the golden
   flight (596,915 steps, d534fd6218d2189d), the package's gate. Known red until 2: the corpus row.
2. THE CORPUS: the vessel codec's scenes written in version 6 from that export by record.ts's rule, with one scene
   that states an IDENT block (as 'coasting-ended' was added for 5); no old blob re-recorded; guard-pins added, none
   replaced.
3. `fixtures/island-v8.bin` from the export of 1: a tower that holds another wreck's cover (its origin stated) and its
   own cover welded back (a count stated), moved in by value; a piece rooted at another wreck's part in its second
   generation (`beta~apex-cover~2`: the solo id on its craft, the craft id of S4's second form); queued, a `destruct`
   of one of them. Rows as the others: the record; decoded and written again byte for byte; flown on to the writer's.
RESTATED, not re-recorded: fixtureV5's v5b rows (five dropped, named; "written again in 5 it is the blob but for
those"), fixtureV6 (its two records are counts of parts aboard: written again in 6 it is the blob, byte for byte, as
now; the members' hashes in the record's vessel codec, 5), islandBytes and retiredGrowth where they read `endedIds` /
`retiredIds()` (the counts instead), islandBytes.test.ts:375 (the craft id of S4).

## 5. The directory and the host

WHAT `Universe.born` HOLDS: what it holds - every id ever entered (`vessels` and `goneIds`, core.ts:263-265) - AS A
CHECK. The island no longer leans on it and nothing of the scheme is the directory's to remember (how long `goneIds`
grows is the directory's own question, not this design's).

WHAT A HOST DOES WITH A DUPLICATE: universe-directory's F20 is in the working tree as I write (uncommitted:
lineage.ts `bornInIsland`, host.ts `refusedBirth`, switch `host.refusedBirth`; read, not run): `bornInIsland` REFUSES
WITHOUT A THROW (null, a `log` effect) a birth under an id that is gone or whose row stands, and for an id that is
gone the host takes the piece out of the island at that tick by a `remove` row, counted (`refusedBirths`) and said.
That is the right behaviour and stays as the backstop: a pass never throws, and the island and the directory hold one
truth. Under this design it is reached only from 3.3's boundary. What it leaves, for universe-directory:

- THE STANDING-ROW ARM IS NOT ASKED. `absorb` still passes a birth over when a row stands under the id (host.ts, "a
  vessel whose row stands is said again in the same words", `if (row && row.status !== 'tombstone') continue`), before
  `born` is asked: a member born under the id of a vessel that lives elsewhere still shares its row (the reviewer's
  "read, not run"). The host should pass over only a row that IS this member (this island's, the same craft ids) and
  hand every other to the same refusal.
- THE OTHER DOORS. The pieces of an undock and a new assembly's row still reach `addVessel`'s throw (lineage.ts, in
  `undock` and `dock`), and `docked` / `undocked` throw when the directory's id is not the island's ("the directory
  names ..."): the same refusal there. `addVessel` keeps its throw for the one caller whose ids are the directory's
  own (a launch).
- THE RETIRED TOMBSTONE'S REFUSAL still leaves its piece in the island without a row (`refusedBirth` acts only where
  no row stands under the id): the same removal there. Under this design no flight reaches it.
- `refusedBirth`'s comment says a fresh id is no cure because "the island's next division of that piece would derive
  the same id again": true of today's rule, not of this one - the removal is still the simpler truth.
- WITH S4 "the same craft" can be judged by craft id: `bornInIsland` reopens a tombstone only for the craft it was.

`Island.retire` AND THE STORED `retired` ROWS. Nothing writes one again: `retiredIds()` is empty, so the host's
`keepRetired`, `retiredOf` and the `retired` of an `add` row find nothing to carry - no line of src/universe has to
change for that (request universe-directory-41's second part can then delete them). `Island.retire` STAYS FOR ROWS OF
BEFORE - a journal's `add` row with a `retired` list, a `host|retired/<vessel>` document, an island body of 2 to 5: it
raises the counts of the parts they name (R4) and returns what named none. It can go when universe-directory says no
store holds a row of before the step. The directory's `isRetired` tombstone stays as it is: the scheme never derives a
welded piece's id again, so its refusal is never reached.

OTHERS WHO READ AN ID'S FORM (read; for their owners, nothing breaks): `launchersOf` (pads.ts:985) takes the text
before `~` as a launcher beside the craft's lineage - a piece rooted at another wreck's part then has two;
`build` (src/client/net/near.ts:368) draws a far piece from the vehicle of the text before `~` - it will draw the root
part's wreck. An id says where its root part was launched and how often it rooted; it never described the piece.

## 6. The acceptance

THE REVIEWER'S FIVE PROBES AS CASES (a new tests/unit/docking file for the island's, tests/universe for the last two):

| probe | the case | held |
|---|---|---|
| `p-ids` I1 | alpha's cover lives in island 2; beta's cover welded into alpha's tower in island 1 and cut off | the piece is `beta~apex-cover~2` (craft `alpha.beta@apex-cover@2`); alpha's cover then enters island 1 by the host's `add`: accepted; the piece moved by value into island 2: accepted; four vessels, four ids, four craft ids |
| I2 | the same with alpha's cover destructed first | `beta~apex-cover~2` |
| I3 | the same with alpha's cover a member | `beta~apex-cover~2` (today `alpha~apex-cover~2`) |
| mine: N2, N3, N4, way 5 | two wrecks' covers through one tower; a counted generation after a destruct; the root's name; a `+2` name twice | 2.2's table, id for id; in N4 the vessel object keeps its craft |
| `p-ids2` | `pileTheWeldRuleTakes` with the panel of another wreck ('other') | the re-broken panel is `other~fairing#panel0~2`; with the panel of 'pile' `pile~fairing#panel0~2` as now |
| `p-ids3` | her seeded crashes at the bare island, both craft types (60 + 60 flights of 40 s; hers took 15 s and 25 s) | no vessel id names a second craft; no craft id comes back once its craft has ended (the craft ids alive, tick by tick: her check by craft id alone is blind to 1.2's way 7); `idGuard` 0; a replica stepped beside the server in a tenth of them bears its ids at every control tick |
| `p-dir` | the directory's side | a birth under a destroyed vessel's id and under a standing row of another craft: refused, said, counted, no throw (F20's case, with the standing-row arm) |
| `p-ids4` | the same crashes entered through a host, her 200 flights (2 to 24 craft; budgets 12, 24, 64; `DEFAULT`, `BIG`; hers took 18, 42 and 60 s) | no call of the executor throws; `refusedBirths` 0; every member has a row of its own |

THE CODEC'S AND THE LAW'S OWN CASES: a vessel that states nothing is version 4's body to the byte (the scenes of the
corpus, the golden flight's vessels by their hashes); the block round-trips, is in the hash, is refused by a version
below 6 and when it states a default; retiredGrowth restated to the bound (32 welds and breaks of one cover: the blob
grows by the digits of the count only; the pieces gone, the island's bytes are an empty island's); a piece of
generation 2 docks and undocks under its own id; the guard on bytes of before (v7b's twins: no throw, counted, the id
the old island gave).

A FUZZ THAT WOULD HAVE FOUND THIS (`d-fuzz` is its probe on today's code: red in 32 of 40 flights, the first reissue at
operation 30 at the median):

- THE WORLD: W craft of ONE vehicle, each a real launch under its own craft id, staged to pieces; the pieces in two
  islands and a store (vessel bytes held, not loaded), 200 m apart at one tick (no contact: the fuzz makes the
  operations; the islands' own weld rules are off by a budget above the count).
- THE OPERATIONS, seeded, at the island's own surface, each given to a replica of that island as the operation its
  server reports: A WELD of any two members, of one wreck or of two (`remove` 'removed', then `replace` with the bytes
  of `weldDebris` on copies - the two operations `IslandImpl.weld` executes); A BREAK (`split` of one or two joints,
  its ids read off `separateVessel` on a copy of the vessel); A PART DESTROYED (`destroy`, which states no ids: the
  replica names the pieces alone); A DESTRUCTION (`destruct`); A MOVE BY VALUE between the islands (`remove` 'left',
  the bytes, `add`), into the store and out of it; A RESTORE (the island from its own bytes; the replica made anew
  from the server's); steps to the next control tick now and then.
- HELD AFTER EVERY OPERATION: (1) every vessel that came into being bears an id NO VESSEL OF THE FLIGHT EVER BORE -
  alive, destroyed, welded away, in the other island, in the store - and each of its craft an id no craft ever bore;
  (2) no two vessels of the islands and the store share a vessel id or a craft id; (3) the replica's members are the
  server's, id for id and craft for craft, and its replicated hash is the server's; (4) the island decoded from its
  bytes makes the next operation to the same bytes; (5) `idGuard` is 0; (6) the IDENT bytes of every vessel are within
  a counted constant a part it holds (its strings once), and when the last piece is destroyed both islands' bytes are
  an empty island's at that tick.
- THE BOUND, COUNTED: 40 seeds x 400 operations, W = 4 (about 12 vessels at the start; a weld takes one away, a break
  adds one); every loop over a list; no island decoded for a break (the probe decodes one each time and does 8,000
  operations in 78 s).
- RED BEFORE: (1) on the export of the commit before the change, as `d-fuzz` counts it.

## 7. Not settled; what a builder finds out first

1. CRAFT IDS IN THE SAME STEP (S4, S5)? The lead's. They cost no state and no version of their own (strings in fields
   that exist), and the law's "another craft" has an exact meaning only with them (1.2, way 7: today's check by craft
   id is blind where both ids recur). They restate islandBytes.test.ts:375 and change a string every stream and report
   carries. Struck, S1 to S3, S6 to S8 stand as they are, the acceptance cannot hold craft ids, and craft ids go on
   growing with history (1.2).
2. BYTES OF BEFORE THAT HOLD THE FAULT (3.3). Is there a store, outside the tests, that holds debris welded before this
   step? Under way 2 nothing in a vessel's bytes says so (a `+` in a part name and an ENDED block are signs, not
   proofs). If there is none, A3 holds everywhere and the guard is dead code with one case. If there is: the lead's
   word - the directory's refusal as the backstop (what F20 does), or welded debris taken out of the stores at the
   switch.
3. JOURNALS THAT STRADDLE THE STEP (universe-directory, server-persistence): a checkpoint of before replayed by this
   build names a weld ACROSS WRECKS made in the replayed tail, and broken in it, by origin, where the build that
   journaled it named it by the old rule - the directory's rows of that tail then name another vessel. Every island
   checkpointed at the switch, or the divergence accepted for such tails: theirs to say. (Everything else replays to
   the old names: 3.3.)
4. THE ALPHABET (a request to src/core/defs: its owner's): `@` joins the separators (`ID_SEPARATORS`, loader.ts:174;
   `RUNTIME_ID_SEPARATORS`, vehicleStructure.ts:27) if S4 is taken, so that no vehicle id, craft id or launch name can
   hold it. THE ASSEMBLER'S OWN DOOR (assemble.ts:313, `assertIssuedId` on every instance id) refuses only the
   separators: a vehicle that did not come through the loader (a test's library, a design handed in) could name a part
   `fairing#panel0` or `x+2`; it should hold `INSTANCE_ID` as the loader does. `assertIssuedId` refuses the craft id `a`
   (an assembly's prefix: `a~alpha~2` is today both the second generation of part `alpha` of a craft `a` and an
   assembly of the vessel `alpha` at tick 2). No vehicle or part id under data/defs holds `@`, `#` or `+` (looked).
5. WHAT SECTION 5 LEAVES THE DIRECTORY (a request to universe-directory once the lead has read this).
6. ASSEMBLY IDS ARE NOT PROVEN. `a~<lowest id>~<tick>` rests on the tick. Within one tick I did not prove that two
   docks and an undock of one vessel, or two separations of one assembly, cannot make one id twice (lineage.ts,
   in `dock`, treats the same id in one tick as "the same assembly's row, reopened"); the guard's `~n` among members
   stays for them. A construction would need a count on the craft; not proposed, not asked.
7. THE STREAM. Outcome, `add` and `replace` blobs carry vessel codec 6: whether the wire's protocol number moves with
   it, and whether the state form (`STATE_FORM`, src/sim/island/codec.ts:662: a vessel's numeric leaves and the mark
   of its shape) takes a number - the count is a new leaf and the origin's strings are in the mark of every part if
   the fields are always held in memory - is the builder's to find with netcode-client. A replica and its server run
   one build.
8. THE REPRESENTATION IN MEMORY is the builder's, under three constraints: an origin is never written in place (two
   strings on the part are safe; an object shared by `cloneVessel`'s spread and walked by capture.ts's `writeInto` is
   not - `endedIds` is in its `SHARED` list for that reason); a decoded vessel and the vessel that was encoded are
   leaf for leaf and mark for mark the same (leaves.ts); `partFromSaved` and the migrations pass the fields through.
9. S7 MUST BE SHOWN, not believed: that the siblings' ids of the clamps' cut surface nowhere but the `split` record of
   that call (its `newVesselIds` list them today: read), and that the launch clamps' vessel states nothing - by the
   golden flight and the round-trip sweep on the export of the change. `mergeVessels` called on pieces that were ever
   handed out (nothing in src does) takes nothing back.
10. THE SCENES' HELPER MAKES TWINS. `debrisOf` (tests/unit/docking/wreckScenes.ts:75) makes "a piece of another wreck"
    by renaming the craft of a copy of alpha's piece: under the scheme it must give the parts that wreck's origin, or
    every scene built with it is a field of parts of one origin and the fuzz reports them. (Bytes of such scenes
    written BEFORE the step read rightly: R1 takes the origin from the craft's lineage.)
11. WHICH PINS MOVE (3.4): the builder lists, on the export of the change, (a) every pinned flight in which a piece
    welded across wrecks breaks off - another flight from there (I expect pile.test.ts's seeds, the server's wreck
    streams and the host rigs' crashes among them; not looked); (b) every pinned hash of a flight with a weld - other
    bytes, the same physics; (c) every island hash pinned as a literal - all move with the vessel codec's number, as at
    6. Nothing else may move, and no vessel's state hash in a flight without a weld; the golden flight must not.
12. THE GUARD'S EXACT FORM for a solo id (S8) is the builder's: required is no throw, a function of the island's
    bytes, a count a test and a host can read, and the old island's answer on v7b's twins. The server's shadows of a
    followed contact name their pieces by the same function (`followOps`, island.ts:2082 and :2091); `takeIssuedIds`
    (:264) then holds them for equality - its `~<n>` allowance is the guard's alone.
13. NOT RUN BY ME: anything of the scheme (nothing is built); a flight through a host; the claim that the golden
    flight holds no weld (inferred from d4ae7194 not moving it); ways 4, 5 and 8 of 1.2 (read); A2 for admitted copies
    (read). `d-names` N1 and N4 are flown at the vessel package alone; `d-fuzz` welds any two pieces, not the pair the
    island's rules would take, and its wrecks are `debrisOf`'s copies (item 10: right for today's code, which reads no
    origin).
