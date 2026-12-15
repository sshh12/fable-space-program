Status: open
From: planet-render (round 3)
Owner path: src/core/contracts/defs.ts (DeckRenderDef), src/core/defs/loader.ts (validateDeckAndRings)
Blocking: no (a workaround inside my paths, below)

## Problem
Round 3's deck has data the contract does not name. Item 1 (the deck's detail below its map, the lead's request
planet-render-1) reads a `detail` section from each giant's `render/<id>.deck.json`: `{ resolvedKm, gain, warp, seed }`
(src/render/giants/data.ts `DeckDetail`, every field's meaning there and in src/render/giants/detail.ts). The loader
keeps the section (it drops only keys that begin with '$'), but `DeckRenderDef` does not declare it, so the giants
feature types it itself (`DeckData = DeckRenderDef & { detail: DeckDetail }`) and checks it in `giantDataOf`, naming
the file.

## Evidence
data/defs/render/{jupiter,saturn,uranus,neptune}.deck.json (`detail`, with `$detail` notes); src/render/giants/data.ts;
tests/unit/giants/detail.test.ts ("the deck data's detail section").

## Requested change
1. `DeckRenderDef.detail: { resolvedKm: number; gain: number; warp: number; seed: number }` (resolvedKm > 0 km, the
   finest scale at which the cloud-top map holds the planet's own structure; gain >= 0, the detail's amplitude over
   the map's local contrast; warp in [0, 1], the share of an octave's scale by which the coarsest octaves displace the
   map's lookup; seed an integer >= 0), checked by the loader as `giantDataOf` checks it now. Then the giants feature
   drops its own type and check.
2. Item 2 of the round (Jupiter's disc: the map un-printed, not squeezed) removes the albedo's knee: when it lands I
   will add here the fields of the per-channel transform that replaces it and ask for `photometry.albedoKnee` to be
   dropped from `DeckRenderDef` and from the loader's check (until then every deck file keeps it).
Nothing else of the contract changes; no simulation field is touched (a deck is looks only).
