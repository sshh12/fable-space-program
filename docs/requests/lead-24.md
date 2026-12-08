Status: resolved (the lead, 2026-12-08: '@' a separator; the vehicle id 'a' refused by the loader)
From: contact-docking (builder 22, 2026-12-08), request contact-docking-14 (vessel and craft ids unique by construction; the design docs/requests/contact-docking-14.design.md S0 and section 7 item 4)
Owner path: src/core/defs/loader.ts, src/core/defs/vehicleStructure.ts (the lead's), and the issuer of launched craft ids (src/universe/core.ts, universe-directory's - named here so the lead can hand it on)
Blocking: no (the vessel package refuses what it can of S0 itself since 7ba4d2f0; this is the rest of the proof's assumption)

# Request lead-24: THE ALPHABET OF IDS - '@' a separator; no craft id 'a'; a launch name is lower-kebab at the assembler too

## Why
Since island codec 8 / vessel codec 6 a piece is named by its root part's ORIGIN and COUNT (src/sim/vessel/ident.ts): its vessel
id `<origin craft>~<origin name>[~<count>]`, and, where that is not its part's first piece of its own lineage, its craft id
`<launched craft>.<origin craft>@<origin name>[@<count>]` (src/sim/vessel/ids.ts `craftIdOfPiece`). The proof that no id is made
twice (the design's 2.4, P1 to P4) reads them back, and needs of every ISSUED id and every LAUNCH NAME (a part's instance id in a
vehicle):
1. none of '/', '~', '.', '@' (P3: `c~n~g` reads back as (c, n, g); P4: a second-form craft id holds '@', no first-form segment does);
2. a launch name holds no '#' (P1: a petal's origin name is `<fairing>#panel<k>`, so it cannot be a launch name of the same craft);
3. an issued craft id is never the one string 'a' (an assembly's vessel id is `a~<id>~<tick>`; a piece of a craft 'a' would be
   `a~<name>~<count>`).

## What the vessel package does already (7ba4d2f0, 02b03479)
`assertIssuedId` refuses '@' besides `ID_SEPARATORS`; `buildVehicle` holds every instance id to `assertLaunchName` (no '#'). The
'a' rule is NOT held there: tests of other packages build craft named 'a' (tests/universe/attach-copy.test.ts; they went red on
7ba4d2f0 and were green again on 02b03479), so the rule belongs where craft ids are issued.

## The exact change asked
- src/core/defs/loader.ts:174 `ID_SEPARATORS` and src/core/defs/vehicleStructure.ts:27 `RUNTIME_ID_SEPARATORS`: add `'@'`
  (`['/', '~', '.', '@']`), so no vehicle id, craft id or instance id the loader accepts can hold it. No id under data/defs holds
  '@', '#' or '+' (the designer looked; `grep -rl '[@#+]' data/defs/vehicles` before the change).
- The universe's craft id source (src/universe/core.ts, the counter `next(vehicleId)`: `n === 1 ? vehicleId : vehicleId-n`): never
  issue 'a' - e.g. the loader refuses a vehicle id 'a' (one line beside the separator check), or the source skips it. Whichever the
  lead prefers; universe-directory's if the source.
- Optional, the designer's: the assembler's door (src/sim/vessel/assemble.ts) holding `INSTANCE_ID` as the loader does - the
  vessel package can do it once src/core/defs exports a test of it that tests of other packages pass (they build vehicles by hand).

## Resolution (the lead, 2026-12-08, 19:25Z)
Done by the lead in src/core/defs: `ID_SEPARATORS` (loader.ts) and `RUNTIME_ID_SEPARATORS` (vehicleStructure.ts) are
`['/', '~', '.', '@']`; the loader refuses the vehicle id 'a' (`RESERVED_VEHICLE_ID`: craft ids are made from vehicle ids,
so no craft id 'a' is issued from a loaded library). No id under data/defs/vehicles holds '@'. Proof: typecheck of both
files; src/core/defs, tests/universe/attach-copy.test.ts and tests/unit/sim-vessel through the gate: 25 files, 276 passed.
The optional third point (the assembler's door) is not done: tests of other packages build craft named 'a' by hand, and
that door is the vessel package's when it wants it.
