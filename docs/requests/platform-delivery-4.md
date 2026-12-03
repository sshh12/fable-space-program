Status: open
From: cold-start (builder 1)
Owner path: tools/pack (the pack tool: the boot pack's list, the release check), deploy/pack-sets.json and deploy/boot-manifest.json (they state what is in the bucket: NOT edited by cold-start; nothing uploaded; both wait for the user), deploy/roles (the game role's pack list in the combined shape)
Blocking: YES for T1 (the title over the live planet in 25 MB): the boot pack does not hold what the title's picture reads; no for the rest

## Problem

1. THE FILE SET `assets` IS STALE AND NOTHING SAYS SO. data/packs/assets (135.6 MB: vehicle 92.29, terrain 27.09,
   audio 10.99, cockpit 5.23; packed 2026-11-12, the set deploy/pack-sets.json names) against the client build's
   files of today: of its 143 terrain and vehicle files 54 DIFFER and ten of today's are not in it
   (out/scratch/cold-start/stale.ts prints them). A page that read its material sets from it would draw another
   day's ground or fail on `set.json`. `tools/pack/verify.ts` refuses a tile set whose bake is newer than its packs;
   a file set has no such check.
2. THE BOOT PACK IS SHAPED FOR A PAGE THAT NEVER CAME. It holds 19.97 MB of the 25: the Earth's albedo, masks and
   night lights of levels 0 to 2, its masks and night lights of level 3 (3.55 MB), the heights of levels 0 and 1 of
   both bodies, the Moon's albedo of levels 0 to 2, the sky's manifest, catalogue and coarse faces, two
   low-resolution albedo maps. The title's picture is the Earth from 800 km under its cloud deck: what it reads
   and the pack lacks is THE CLOUD MAP (`earth/globals/cloudCoverage.png`, 38.35 MB, 8192 x 4096 grey and alpha:
   more than the whole budget) and the heights and albedo of the tiles under the camera at levels 2 to 6
   (docs/handoff/cold-start.md section 3 has the list and its bytes); what it holds and the title never reads is
   the Moon's 4.6 MB and the level-3 masks without their albedo.
3. (Known, restated for the record.) The combined shape's game role serves no pack list, so the acceptance run of
   the cold start cannot be flown on it.

## Evidence

docs/handoff/cold-start.md sections 3 and 5; deploy/boot-manifest.json; out/scratch/cold-start/sets.ts and stale.ts.

## Requested change

1. `assets`: the delivery of the terrain's material sets, the vehicle's textures, the cockpit's and the sound is
   THE CLIENT BUILD'S STATIC FILES (they are made with the program; the shell role serves them hashed with the
   build). Either drop the set from the pack list, or make it PER BUILD: packed from the build's own `assets/`
   directory, named by the endpoint document's `build`, and refused by `verify.ts` when a file of the build differs
   (the same rule as a tile set against its bake). The loaders can read it then (src/render/terrain/materials.ts
   `packMaterialFiles` is built and unused).
2. A REDUCED CLOUD MAP IN THE BOOT PACK, made from the same baked map (no new source): `earth/globals/
   cloudCoverage-2048.png`, 2048 x 1024, the same two channels, box-filtered from the 8192 x 4096 map (a first
   picture: the cloud layer's own wide map is an 8 x 8 block mean of the full map, a 4 x 4 mean is finer than
   that; about one sixteenth of 38.35 MB: 2.4 MB, to be measured by the tool), listed in the manifest's `globals` as
   `cloudCoverageCoarse` and included in the boot pack. The cloud layer loads it first and the full map in place
   (request atmosphere-clouds-14). It goes when the clouds' owner has replaced the map by a procedural cover.
3. THE BOOT PACK'S LIST for the title's picture, in this order until 25 MB minus the program's 5 MB are used: the
   manifests; the sky's manifest, catalogue and coarse faces (2.4 MB, as now); the reduced cloud map (2.4 MB);
   the Earth's albedo, water mask, land cover and night lights of levels 0 to 2 (5.4 MB, as now) and its heights
   of levels 0 and 1 (3.07 MB, as now); the Earth's low-resolution albedo (0.37 MB). That is 13.7 MB and draws the
   whole planet at LEVEL 1 under its clouds (a render tile is baked from the heights of its own level: level 2's
   heights are 9.38 MB and do not fit beside the rest; THE FLOOR OF 25 MB IS A LEVEL-1 GROUND, 20 km a texel,
   under a cloud deck of the same grain, refined in place as levels 2 to 6 arrive). NOT in it: anything of the
   Moon (4.98 MB today: the menu's view does not show it at a size where level 0 from the network is seen to
   arrive), the level-3 masks (3.55 MB: useless without level 3's albedo and heights, 46 MB).
4. The game role serves the pack list in the combined shape.
