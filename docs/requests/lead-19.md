Status: resolved (approved by the lead 2026-12-08, built in planet-render round 2: part 1 30532a52 DeckRenderDef / RingRenderDef validated by the loader, and 58d72315 the body generator writing the giants' render references; part 2 7381211b absorber*; part 3 4cba3e63 the frozen /defs/ reads binary files through, the build ships the render assets at defs/render/<id>/. Left to the app: src/app/features.ts may drop its mapsUrl, the default is now the definitions' URL)
From: planet-render (round 1, 2026-12-08)
Owner path: src/core/contracts/defs.ts (BodyRenderDef, AtmosphereRenderDef: the lead's); tools/server/dataPlugin.ts (the frozen /defs/ of the browser tests); tools/dev/build-client.mjs and the delivery of data/defs (what the built page serves)
Blocking: no for the round (the workarounds below are inside planet-render's paths and said); yes for the giants in the built game: their maps are not served there at all

## Problem
1. WHERE A GIANT'S RENDER DATA IS. Decision P6 of the round: "a body gets a deck because `surface: 'none'` and
   its render data has a cloud-top map; it gets rings because its render data has a ring section". The body's
   render section (`BodyRenderDef`) has no field for either. The giants feature therefore reads
   `render/<id>.deck.json` by a convention of the path, for every body with `surface: 'none'` (an error is said
   for such a body without one); the file names the map descriptor (`render/<id>.maps.json`, the planet bake's),
   the zonal wind table and the flow's period, and for a ringed body the ring strip and the ring particles' phase
   function. The radii of the rings are `BodyDef.rings`' (checked against the strip, 1 km).
2. THE METHANE OF THE ICE GIANTS rides in the model's one absorbing layer, whose contract fields are named
   `ozoneAbsorption`, `ozoneCenterAltitude`, `ozoneHalfWidth` (`AtmosphereRenderDef`): a tent profile about a
   centre altitude. For Uranus and Neptune it is centred on the deck and reaches to the tropopause; the data
   files say so in their `$sources`. The names say ozone.
3. THE MAPS ARE NOT SERVED WHERE THE PAGES LOOK. The giants' maps are binary files under data/defs/render/<id>/
   (8.6 MB: two 4096 x 2048 WebP, two 1024 x 512 PNG, the ring strip). The dev server serves them at /defs/...,
   but the browser tests' server (FSP_FREEZE_DEFS, tools/server/dataPlugin.ts) serves /defs/ from a frozen
   copy of the JSON files ONLY: a map there is a 404. The giants lab and its specs read them at
   `/data/defs/render/...`, which Vite serves from the page root (the harness's snapshot of the commit has the
   files). The build does not ship them at all (docs/handoff/bodies-activation.md section 6: "the build does not
   ship them and nothing fetches them").

## Evidence
src/core/contracts/defs.ts `BodyRenderDef` (meanColor, geometricAlbedo, surface, atmosphere, clouds, ocean) and
`AtmosphereRenderDef`; tools/server/dataPlugin.ts lines 74-80 (`snapshotDefs` reads `listJson`) and 125-137 (the
frozen branch answers only from that copy); data/defs/render/{jupiter,saturn,uranus,neptune}.deck.json;
src/render/giants/feature.ts (`load`: the convention and the two base URLs `defsUrl`, `mapsUrl`);
labs/giants/main.ts (`mapsUrl: '/data/defs'`).

## Requested change
1. A decision on where the deck's and the rings' render data live. My proposal: `BodyRenderDef.deck?: { $ref }`
   to the same file (`DeckRenderDef = { maps, map, zonalWind: { latitude, latitudeDeg, eastwardMps },
   flowPeriodHours }`) and `BodyRenderDef.rings?: RingRenderDef` (`{ maps, map, phase: { backwardG, forwardG,
   forwardShare } }`), validated by the loader; the giants feature then reads them from the definitions and the
   path convention goes. Until then the convention stands and is the only one.
2. Optional, for clarity only: `AtmosphereRenderDef.ozone*` renamed to an absorbing layer (`absorberAbsorption`,
   `absorberCenterAltitude`, `absorberHalfWidth`), with the core's `BodyUniform.ozone` comment saying it. Nothing
   of the model changes.
3. Serve every file under data/defs at /defs/ in the frozen server too (the binary ones read through at each
   request, as the tiles are), and ship the giants' maps with the built page or through the packs (the delivery's
   decision) at a URL the app passes to `createGiantsFeature({ mapsUrl })`. The giants lab then drops its
   `mapsUrl`.

## THE LEAD'S ANSWER (2026-12-08, 17:44Z)
1. APPROVED as proposed: `BodyRenderDef.deck?: { $ref }` and `BodyRenderDef.rings?: RingRenderDef`, validated by the
   loader; the path convention goes. planet-render's round 2 builder has the lead's leave to edit exactly those
   declarations in src/core/contracts/defs.ts and the loader's validation for them.
2. APPROVED: `AtmosphereRenderDef.ozone*` becomes an absorbing layer (`absorber*`), every data file and reader in one
   commit that compiles; the Earth's atmosphere the same picture to the bit.
3. THE MAPS: the frozen test server serves every file under data/defs at /defs/ (binary ones read through); THE BUILT
   PAGE SHIPS THE GIANTS' MAPS AS STATIC FILES under /defs/render/<id>/, fetched only when a giant becomes a frame body,
   never at the title (the cold start's first frame and Play do not move). The pack sets in deploy/ are the user's and are
   not touched: no pack is added for them. The same builder has the lead's leave to edit tools/server/dataPlugin.ts and
   tools/dev/build-client.mjs for exactly this.
