Status: open
From: cold-start (builder 2)
Owner path: deploy/pack-sets.json and deploy/boot-manifest.json (they state what is in the bucket: THE USER'S; cold-start wrote neither and uploaded nothing), src/terrain/packSource.ts (`loadSet`), deploy/roles (the shell's endpoint document)
Blocking: YES for T1 on a deployment (the title's set is 13.6 MB with the candidate boot pack and 25.4 MB with the deployed one, which also lacks the reduced cloud cover); no for the local stack (`STACK_BOOT_PACK`)

## Problem

1. WAITING FOR THE USER. What cold-start's tools would write, were the two files theirs to write (nothing below
   is in the bucket; all of it is local, in data/packs):
   - deploy/boot-manifest.json: the manifest of the boot pack `d5568d26a82417ffeb20846be8e907ec` (8,171,669
     bytes; data/packs/boot/d5568d26a82417ffeb20846be8e907ec.manifest.json is the file `upload --boot` would
     copy), in the place of `5b7c3d4fe9256522a06c637853572595` (19,969,602 bytes, built from the Earth's set of
     before the coast re-bake, contentHash ab20fdfc579d4015);
   - deploy/pack-sets.json: the Earth's index `f9c6391aebc4af461369b3a76b6e6383` (4,971,755 bytes; one pack of 71
     is new, `3fe60bbe9297f467bec057d570da75e7`, 41.7 MB: the set's plain files with the reduced cloud cover and
     the manifest that names it; contentHash 2344143b520fd3c4, the bake's, unchanged), and the set `assets`
     dropped for the file set of the deployed build, `assets-<build>` (tools/pack/buildSet.ts).
   The candidate boot pack assumes that index: its manifest names `globals/cloudCoverage-2048.png`, which the
   pack itself holds; the full cloud map and everything else is read from the sets as before.
2. THE PACK SOURCE READS A SET'S INDEX HEAD BEFORE IT ANSWERS ANYTHING OF THE SET, the boot pack's own files
   included: `manifest(set)` awaits `loadSet(set)` (the pack list, then the first 64 kB of the index and the
   rest of its header), although the manifest's bytes lie in the boot pack. For the title that is one request
   per set (earth, moon, sky) on the path to the first frame which the boot pack was made to save. Found with
   tools/pack/derived.test.ts ("the one object asked for is the set's index").
3. THE SHELL ROLE'S ENDPOINT DOCUMENT cannot say that a stack serves a candidate boot pack (the launcher's own
   endpoint document, state and log do: deploy/local/bootPackChoice.ts); nothing to change unless a suite
   compares the two documents.

## Evidence

docs/handoff/cold-start.md sections 10 to 12; `npx tsx tools/pack/cli.ts status`; data/packs/earth/verified.json
(750,486 tiles and 4 files, 0 mismatches, index f9c6391a...).

## Requested change

1. The user's word on the two files (the lead has the two lines on the user's list).
2. `manifest(set)` and `file(set, path)` answer from the boot pack without `loadSet` when the boot pack holds the
   file (a manifest read that way still has to be validated as today); the index head is read when the first
   tile or file outside the boot pack is asked for.
