Status: resolved by ab571ec3 (server-persistence builder 22, by the lead's leave: `process.env['TRUSTED_PROXIES'] = '127.0.0.1'` before the file's first request); proof on b15's overlay of dbb12ed3 with that file (job pd6-K1, out/scratch/server-persistence/b22/pd6-twin-K1.log and pd6-K1.log): as dbb12ed3 held it 24 passed and the per-address mirror case red (expected 429 to be 200); with the line 25 of 25
From: server-persistence (builder 21, 2026-12-15), on review 2 of server-persistence, findings 3 and 13, and the lead's item D of that day ("ONE derivation of a client's address"; the lead let this builder edit the descriptions under deploy/)
Owner path: tests/unit/platform/roles.test.ts (the mirror's per-address cases)
Blocking: no for the product; yes for that file's per-address mirror case on a commit that holds the one derivation (they send `X-Forwarded-For` from loopback with no trusted proxy, and now count as one address)

# Request platform-delivery-6: the mirror's per-address cases state their edge

## What changed
deploy/roles/http.ts `clientAddress(req)` believed the FIRST `X-Forwarded-For` entry from ANY peer - a client's own text, so
one sender reset the mirror's 300 MB per address at will (review 2, finding 13), while the game role believed `X-Real-IP` only
from a named proxy (finding 3). There is now ONE derivation, server/address.ts `requestAddress`: the socket's peer, and the
LAST hop of `X-Forwarded-For` (the one the proxy appended itself) only when the peer is a proxy `TRUSTED_PROXIES` names
(`edge`: every peer is the platform's edge - the runbook's hosting, deploy/railway/provision.mjs sets it on game and shell).
The shell's roles read the setting once from the process's environment.

## Requested change
In tests/unit/platform/roles.test.ts, the case "an address past its window gets 429 ... another address does not" (and any
other that means an address by `X-Forwarded-For`): the test plays the edge on loopback, so it says so - `process.env.TRUSTED_PROXIES = '127.0.0.1'`
(or `'edge'`) before the first request of the file (the setting is read once, at the first request). The headers stay as they
are: with a single entry the last hop IS the address the case means.

## Until then
That case counts every request as 127.0.0.1: "another address does not" (429 where 200 is expected) is red on a commit that
holds the one derivation. Nothing of the product depends on it.
