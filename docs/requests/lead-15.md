Status: DECIDED BY THE LEAD (2026-12-03). 1: yes - `LiveDocument` and `StatusDocument` go into net.ts with the publisher (server-persistence builds both; the client's own type goes when they land). 2: NO new dependency - `indexedDbStorage` is proven in Chrome only, on the browser line. 3: yes - the near tier's numbers become `UniverseRules` fields (the server's builder adds them to the type and the defaults; `HostMessages.near` and the client read them). 4: the bound is stated per band - 1 m coasting within 20 km, 2 m beyond (ARCHITECTURE 13.5 amended). 5: the architecture's road - a fate's sampled worldline to its owner and to nearby viewers: the universe states it, the gateway sends it, the client draws it; until all three exist the line "to impact" is flown with the harness's reach raised and says so
From: netcode-client (builder 4, 2026-12-03)
Owner path: src/core/contracts/net.ts (the lead's), package.json (the lead's), docs/ARCHITECTURE.md 13.5
Blocking: NO (each has a stated stand-in in the client)

## 1. `live.json` HAS NO TYPE IN THE CONTRACTS

ARCHITECTURE 13.1 names its content ("presence, feed, pads summary with the wait per class, up to 200 markers
of the menu region"); net.ts states `CensusSnapshotDocument` and `CensusDeltaDocument` and nothing for
`live.json` or `status.json`. The client's poller reads `LiveDocument` of src/client/poll/index.ts:
`{ pollAfterS: number; summary?: PresenceSummary; lobbies?: LobbySummary[]; feed?: FeedEvent[]; pads?: PadState[] }`.
Asked for: the type in net.ts (with the markers of the menu region and the wait per pad class, which the
client does not read yet because nothing states their shape), so that the publisher (server-persistence) and
the poller are held to one document. The client's own type goes the day it lands.

## 2. A FAKE IndexedDB FOR THE UNIT TESTS (package.json has none; I did not install one)

`indexedDbStorage` of src/client/identity (the browser's storage of the device key: one record in an object
store, `navigator.storage.persist()`) is written and typechecked and has NO test: Node has no IndexedDB. The
identity itself (`DeviceIdentity`: the non-extractable key, signing, the recovery code, the ephemeral-profile
warning, the duplicate tab) is tested with a storage that holds `CryptoKey` objects as IndexedDB does
(tests/unit/client/identity.test.ts, 7 tests). Asked for: `fake-indexeddb` as a dev dependency (it implements
structured clone of `CryptoKey`? if it does not, the storage's test belongs to the browser line), or the
lead's word that the storage is proven in Chrome only.

## 3. THE THREE NUMBERS OF THE NEAR TIER ARE IN NO RULE FIELD

ARCHITECTURE 14: "within 300 km", "10 Hz within 20 km, 2 Hz beyond", "warm from tau <= 60 s". `HostMessages.near`
takes them as arguments (`NearOptions`); `UniverseRules` has no field for them, so every gateway would write
them down itself (the client's harness does: `NEAR_TIER_DEFAULTS`). PACKAGE_RULES 3: "every number of the time
model, pads, docking, expiry and rate limits is a UniverseRules field".

## 4. THE COASTING BOUND OF 13.5 BEYOND 20 km AGAINST THE WIRE'S COARSE GRID

Request server-persistence-4, item 3: on the 1 m / 1 m/s grid of the far band a coasting craft was drawn up
to 1.18 m from the server's state (median 0.49 m, p99 0.97 m) where 13.5 says 1 m. Yours to decide: a finer
grid beyond 20 km, or the bound stated per band (1 m within 20 km, 2 m beyond).

## 5. "EACH SPENT STAGE VISIBLE AND CONTINUOUS IN A CHASE VIEW TO IMPACT OR EXPIRY" NEEDS WHAT NO SERVER SENDS

A stage is drawn in every frame, without a step, for as long as the near tier names it: that is 300 km from
the viewer (14). The first stage of the ascent is 300 km from a viewer on the next pad 108 s after its
separation (measured), and from its own pilot sooner; it impacts 403 s after separation. Past the tier ARCHITECTURE 14
carries it by "its fate's sampled worldline to its owner and to nearby viewers" (`worldline`: not sent by any
server; the client has no reader for a fate's worldline either). The client's line "to impact" is flown with
the harness's reach raised to 5,000 km and says so. Asked for: who builds the fate's worldline to its owner
(the universe states it, the gateway sends it, the client draws it), or a reach for an owner's own debris.
