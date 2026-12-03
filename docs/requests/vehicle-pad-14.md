Status: open
From: cold-start (builder 1)
Owner path: src/render/vehicle/materials.ts and vesselFeature.ts / siteFeature.ts (when a material and its textures are made), src/render/core (the mesh store's texture loading), tools/vehicle/bake-textures.ts (a coarse set from the same bake)
Blocking: YES for T2 (Play within 150 MB): the vehicle's textures are 95.15 MB in 69 files, all asked for at the feature's start

## Problem

Every vehicle and site material is made at the feature's start with all its textures (`T(name)` =
`vehicle/<name>.png`, 69 files, 95.15 MB; the largest: foam_n 7.77 MB, shieldchar_n 6.95 MB, shieldchar_albedo
5.12 MB), whether a craft stands in the scene or not. The menu's universe enters no craft; the first frame waits
for the feature's start, Play for `core.meshes.isIdle()`. cold-start's brief names the order: "only when a craft
is to be shown, coarse mips first". The loading is in the core's mesh store and in how the vehicle feature makes
its materials, neither of which is a loader cold-start could change without the look's owner (a material without
its textures needs a stand-in that is not a wrong picture).

## Evidence

docs/handoff/app-integration-1.md 5a.1 (the table: "The vehicle's textures ... 95.15 MB ... PLAY"; byKindAtPlay
`assets/vehicle: 95.15`); `ls public/assets/vehicle` (70 entries, 93 MB on disk).

## Requested change

1. A material's textures are asked for when the first part that uses the material is instanced (the Hangar's
   turntable, a craft entering the scene), not at the feature's start; `isIdle()` and the transit's `models` gate
   keep waiting for the textures of what IS in the scene.
2. Coarse first: `tools/vehicle/bake-textures.ts` writes beside each map a reduced one FROM THE SAME BAKE (512^2:
   about one sixteenth of the bytes, 6 MB for the set); the loader shows it at once and replaces it in place when
   the full map is in. (No new source: a reduction of what the bake already makes.)
3. Delivery: STATIC FILES OF THE CLIENT BUILD, as today. The textures are made with the program (a material names
   them) and must be of the build. The packs' file set `assets` holds an older set (61 files, 92.29 MB, packed
   2026-11-12: `basepanel_*`, `chainlink_*`, `skin_*` and `decals_cut` of today are not in it, and 54 of the 143
   terrain and vehicle files it has differ from today's): do not read it until a pack list is made per build
   (request platform-delivery-4).
