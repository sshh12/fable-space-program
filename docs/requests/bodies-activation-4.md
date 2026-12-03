Status: open
From: server-persistence (builder 4, 2026-12-03; builder 3's finding, filed on the lead's word; the lead named `bodies-activation-3.md`, which was taken by bodies-activation's own request of the same night)
Owner path: src/core/contracts/terrain.ts (`TerrainProvider`), src/terrain (the height authority: its tile store and its collision memo) (the terrain's owner)
Blocking: NO. NOT URGENT (the lead's word). It costs a resting server half a second of one isolate and a busy one the room of the tiles its departed vessels touched.

## Problem

The authority has no call that drops the tiles NO SLOT PINS. `release(slot)` makes a slot's tiles evictable, and
a lazily served body drops everything with its last slot; tiles that are only evictable stay until the cap
pushes them out. Two consequences on a server (docs/handoff/server-persistence.md 3.12, 3.13, 5.3):

1. THE REST OF THE IDLE STATE (ARCHITECTURE 6.2, the warm level: "releases every other residency and every
   tile-store entry beyond those pyramids"): to be left with the launch bodies' resident pyramids alone the
   shard RELEASES AND LOADS THE LAUNCH BODIES AGAIN (`server/shard/ground.ts`, `rest()`): 392 to 592 ms in which
   the isolate does nothing else, 0.5 s of CPU per rest, and a socket that arrives in that half second waits.
2. A BUSY SHARD NEVER GIVES BACK THE DISCS OF VESSELS THAT LEFT: at the end of the mission's flight the store
   holds 235 of its 256 MiB (the pyramids are 162.8). The cap then decides which away body still fits (a typed
   refusal that holds an island) although most of what is charged is pinned by nobody.

## Evidence

`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server/serverTerrain.test.ts` (the rest and
the wake on the baked tiles; `SERVER_GOLDEN=1` for the mission: 235 MiB at its end) and
`tests/net/server/idle.test.ts` on the stack (`shard.ground.lastRestMs`).

## Requested change

One call on `TerrainProvider` (and on the authority behind it):

```ts
  /**
   * Drop every decoded tile and every collision-memo entry that no slot pins and no resident pyramid of a
   * held body needs (what `evictableBytes` of a refusal counts), at once. Returns the bytes freed. Heights are
   * unchanged: a tile dropped here is decoded again when it is asked for. Synchronous; no load is started.
   */
  trim(): number;
```

What must NOT change: any height, normal or stable surface (the golden flight d534fd6218d2189d on the server's
authority is the judge); what a held slot pins; the refusal's sentence and its numbers.

What server-persistence does with it: `rest()` releases the pads' slots and the site-less home bodies, calls
`trim()` and no longer reloads the launch bodies; and a busy shard calls it when an island's last vessel on a
body has left (the brief: "entries outside the resident pyramids that no island has touched for ten minutes
are released").
