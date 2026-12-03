Status: open
From: netcode-client (builder 4, 2026-12-03; found while building the observed flight, the poller, the endpoint reader and the identity of the client)
Owner path: server/gate, server/shard (what a session is sent), the publisher role of server/, src/net/codec (the near tier's frames), src/core/contracts/net.ts (the wire section)
Blocking: NO for the client's own suites (they run against the in-process universe behind the real session layer, with the glue below in the harness). YES for net-joint-gate's observed flight, for the map's census and for a recovery on a real server: none of the five things below is sent or served by any server today.

## 1. THE NEAR TIER AND THE RELEVANT SET ARE NOT SENT (your hand-off, section 0, says so): what the client was proven against

`tests/net/client/harness/server.ts` (`NEAR_TIER_DEFAULTS`, `send`): per session, per pump,
- `HostMessages.near(accountId, { reach: 300 km, nearBand: 20 km, warmTau: 60 s, attitude: nearAttitude })`;
  EVERY `nearOrigin` of the answer pushed first, then the `near` band when 100 ms have passed since the last
  one, the `far` band when 500 ms have passed (each its own message);
- `HostMessages.relevant(accountId, 2,000 km, full on the first send of a socket)` once a second.
The three numbers of the tier (reach, the end of the 10 Hz band, the warm reach time) are ARCHITECTURE 14's and
are in no rule field today (a request to the lead, lead-15, item 3).

## 2. A `near` SAMPLE DOES NOT SAY WHICH ORIGIN IT WAS MADE AGAINST, AND IT CAN CROSS ITS ORIGIN IN THE BUDGET

Measured (the ascent watched from the neighbouring pad, 150 ms): the far set's origin is "the orbit through
the first vessel seen of it", which for a clamp resting on its pad is a free fall; 206 s later that orbit's
point is 208 km underground, every vessel is further than `reach` from it, and `HostMessages.near` makes a
new origin. A `near` message made against the OLD origin was still waiting in the downstream budget; the
reliable `nearOrigin` passed it; the client read the old sample against the new orbit and drew the clamp
166 km underground for one frame (a step of 33 km in the chase view).

What the client does meanwhile (`NearSet.band`, src/client/net/near.ts): a sample whose `tick` is before the
`tick` of the origin it holds for that island is dropped. That cures the case above (an origin is made at
the tick it is first used at). It does NOT cure the reverse (a sample made against a NEW origin that arrives
before that origin: it is read against the old one), which needs one of:
(a) the gateway never lets a `near` frame and a `nearOrigin` of one island cross (as it guarantees for a key
    and an operation since protocol 7); or
(b) `NearVessel` (or the `near` message per island) carries the tick of its origin.
And for the universe (F9, src/universe/messages.ts `near`): the origin of the far set should not be an orbit
through a craft that RESTS on its body (it falls 4.9 m in the first second and 200 km in 200 s; the offsets on
the 1 mm grid grow with it).

## 3. THE FAR BAND'S GRID AGAINST THE BOUND OF ARCHITECTURE 13.5 ("a near-tier craft within 1 m while coasting")

Beyond 20 km a pose travels on a 1 m and 1 m/s grid (`NEAR_COARSE`). A sample alone is then up to 0.87 m from
the craft, and its velocity is up to 0.87 m/s wrong, which the conic carries on until the next sample (0.5 s
and the way). Measured on a coasting piece 105 km up, 2 Hz, 150 ms: median 0.49 m, 99th percentile 0.97 m,
LARGEST 1.18 m. The bound of 1 m cannot hold on that grid whatever the client does with one sample; with a
0.25 m and 0.1 m/s grid (two more bytes a vessel) it holds with a margin. The lead's to decide whether the
bound or the grid moves; the client's test holds what was measured and says so.

## 4. THE ACCOUNT API THE CLIENT'S IDENTITY EXPECTS (src/client/identity, `IdentityApi`)

`POST /api/account { callsign, publicKey }` answers `{ accountId, callsign }` today. ARCHITECTURE 25 has a
recovery code "shown once" and "rotated on use". The client is written against (and tested with an account
service in process, tests/unit/client/identity.test.ts):
- `createAccount(callsign, publicKey)` -> `{ ok: true, accountId, callsign, recoveryCode }` or `{ ok: false, reason }`:
  the 201 gains `recoveryCode`;
- `recover(code, publicKey)` -> `{ ok: true, accountId, callsign, recoveryCode }` (the NEW code) or `{ ok: false,
  reason }`: e.g. `POST /api/recover { code, publicKey }`; the key is added to the account's credentials and
  the code that was typed is dead;
- `renewRecoveryCode(accountId, proof)` -> `{ ok: true, recoveryCode }`: `proof` is the device key's signature
  (ECDSA P-256, SHA-256, r || s) over utf8('renew:' + accountId): e.g. `POST /api/recovery/renew`.
Whatever routes you choose, an `IdentityApi` over `Endpoints.request('api', ...)` is ten lines in the client
(app-integration-2 or my successor writes it against your routes).

## 5. THE PUBLISHER'S DOCUMENTS AS THE CLIENT'S POLLER ASKS FOR THEM (src/client/poll)

- `GET <pub>/live.json` -> JSON `{ pollAfterS, summary: PresenceSummary, lobbies: LobbySummary[], feed: FeedEvent[],
  pads: PadState[] }` (a member that is absent keeps the client's store; the type is asked of the lead in
  lead-15, item 1);
- `GET <pub>/census/<soi>` -> the bytes of `encodeDocument(CensusSnapshotDocument)`; `GET <pub>/census/<soi>?since=<seq>`
  -> the bytes of the delta from that sequence number, or of the snapshot when the base is no longer kept;
- a request of a player in flight carries `authorization: Bearer <session token>` (13.1: "a request that carries
  a live session token is not anonymous");
- 429 with `Retry-After` in seconds; every document its `pollAfterS`.
The poller obeys both and keeps the last document (tests/unit/client/stores.test.ts, against `CensusBook` of
the universe behind a fetch in process).

## 6. "STANDBY MEANS THE NEXT CANDIDATE, NOW" COSTS A BACKOFF AND A SECOND REFUSAL: `ClientDriver.enter` lets time pass before a transport event (src/net/session/driver.ts)

A gateway in standby sends `refused { standby }` and closes. `ClientSession.onRefused` answers with a backoff
of ZERO (`wakeAt = now`). The close of that socket arrives in the next task. The driver's close handler checks
`this.transport === t` (true: the next socket is not open yet) and calls `enter`, which calls
`session.tick(now)` FIRST: the tick wakes the backoff, the session is in 'connecting' for the NEXT socket,
and only then is `transportClosed` of the OLD one handed to it: taken for the loss of the new attempt
(`afterLoss`: a backoff of 0.5 to 1 s). The transport the driver then opens is ignored (`transportOpen` outside
'connecting'), the next attempt starts at the first candidate again, is refused `standby` a second time, and
that one waits the ordinary backoff (`standbyStreak`). Measured in process (two gateways behind the real
session layer, 50 ms round trip): the fall-back from B (standby) to A took 4.33 s and two refusals; with the
close told one task later it takes 0.6 s and one. The same holds for a resume that is refused `resume`
("start a new one at once"), and on a real WebSocket the close event after a refusal comes before a zero
timeout as a rule.

What the client does meanwhile: the endpoint reader's transport (`DeferredTransport`, src/client/endpoints)
tells the session layer of a close one timer task after it happened, so the driver finds the socket replaced
and drops it. A session that is given a plain transport (no endpoint reader) has the race.

Asked for: in `ClientDriver`, a transport event of a socket is judged after the tick (the handler's
`this.transport === t` inside the entered function, after `session.tick`), or `transportClosed` carries which
attempt it is of. Either makes the client's task of delay unnecessary (it then costs nothing and can stay).
