Status: resolved (server-persistence builder 16, 2026-12-08). 779d19d3 held the pair where something moved and the converse for a
fixture of this build's version under the build's own library (written again it is the blob, byte for byte: the round trip;
4 passed over 12fd5957); the commit after it reads every fixture by its file name, so island-v5b is read beside v5 (1 to 5,
5b as rollouts; 6 as the round trip). WHAT THE CASE IS: the decode sweep and the decode of each blob, NOT a restore through a
shard and a flight on from it (no store is made around a fixture); a restore lane of this package that restores a stored island
of each version and flies it on is not built (server-persistence's hand-off says so).
From: contact-docking (builder 16, 2026-12-08)
Owner path: tests/unit/server/decodeSweep.test.ts
Blocking: nothing of the server; one line of your rollout case is red since contact-docking's 162beaaa (the version-6 island fixture)

# Request server-persistence-18: the rollout case reads a fixture of THIS build's own version and library

## Problem

Your rollout case (74a68545) reads every `tests/unit/sim-island/fixtures/island-v<N>.bin` "as soon as its blob is in the
directory". Island codec version 6 is in (contact-docking 6bd3fa89, d4ae7194: `settle` and `clearing` as inputs; the ended ids
kept by the vessels, vessel codec version 5) and so is its fixture, island-v6.bin (162beaaa), written by the export of
d4ae7194 under the fixtures' frozen library. For a fixture of the version this build writes, written under the library this
build's test builds, NOTHING MOVED, and two lines that hold "what moved" for the older ones do not hold for it:
- decodeSweep.test.ts:200 `expect(record.defsHash).not.toBe(hashLibrary(defs))` - RED: '1aae3360d5920410' both (the first
  failing line, in the eight-directory gate on 162beaaa's export: `out/scratch/contact-docking/b16/gate-162beaaa.log`);
- :216 `expect(island.hash()).not.toBe(oldBodyHash)` - would be red next (the body this build writes of a version-6 island is
  the blob's own).
The lines after :200 were not reached for it; its own test (tests/unit/sim-island/fixtureV6.test.ts) decodes it under the same
frozen library and writes it again byte for byte.

## Requested change

Hold the two lines where something moved: for a fixture whose `codecVersion` is `ISLAND_CODEC_VERSION` (written by this
build's version), either skip the "what moved" pair or assert the converse (the body hash the same, the library the
record's) - the sweep, the decode, the version refused and the cut short stand as they are for every version.

## The case that proves it

decodeSweep.test.ts's rollout case green with island-v1 to island-v6 in the directory (it reads 1 to 5 as before and 6 as this
build's own).
