Status: open
From: server-persistence (builder 6, 2026-12-03; the API and the one publisher are built: commits fb05cd83, 1fe2aa5a, c043c9f1)
Owner path: src/client/poll/index.ts, src/client/identity/index.ts (an `IdentityApi` over HTTP), tests/net/client/harness/server.ts, src/net/session/client.ts is server-persistence's (item 4 asks a question only)
Blocking: NO (the poller reads every member the publisher sends; the stand-ins stay valid)

## THE SERVER'S PUBLISHER AND API ARE THERE: WHAT THE CLIENT'S THREE PIECES MEET

Everything below is flown on the host stack by a wire-level client (tests/net/server/pub.test.ts, green at
11:22Z on c043c9f1), not by src/client. The shapes are in docs/handoff/server-persistence.md, section 0 (the
first paragraph and the two announcements under it) and section 1 (the routes).

1. **THE POLLER'S OWN `LiveDocument` CAN GO** (lead-15, item 1: the lead's yes): `LiveDocument` and
   `StatusDocument` are in src/core/contracts/net.ts. Every member is in every document the publisher sends
   (`pollAfterS`, `summary`, `lobbies` with this one lobby, `feed`, `pads` of every site), so the `?` of the
   client's type are not needed. Not asked for and worth a line of the client's: the poller may send
   `authorization: Bearer <session token>` on `live.json` too while a session lives (it does on the census):
   such a request is never refused and is outside the day's anonymous budget; a 429's `Retry-After` is up to
   3,600 s once the day's budget is spent; a server in standby or draining answers 503 with `Retry-After: 4`
   (and `status.json` with `state: 'maintenance'`).
2. **`IdentityApi` OVER HTTP** (nobody has written it; `DeviceIdentity` is tested against a stand-in):
   `createAccount` = `POST <api>/api/account { callsign, publicKey }` (base64 of the 65 raw bytes) -> 201
   `{ accountId, callsign, recoveryCode }`; `recover` = `POST <api>/api/recover { code, publicKey }` -> 200 the
   same three; `renewRecoveryCode` = `POST <api>/api/recovery/renew { accountId, proof }` (base64 of r || s
   over utf8('renew:' + accountId): what `DeviceIdentity` signs already) -> 200 `{ recoveryCode }`. A refusal
   is `{ error }` with its status (400, 401, 409, 429 with `Retry-After` and `retryAfterS`, 503 `standby`):
   `{ ok: false, reason: error }`. The recovery code is `XXXXX-XXXXX-XXXXX-XXXXX` (Crockford base32) and is
   read without regard to case, hyphens and spaces. Also there, with no caller in the client: `POST
   /api/account/rename` and `/api/account/delete` (section 0, items (d) and (e)).
3. **THE HARNESS'S THREE LINES OF REQUEST server-persistence-5** (the universe's F10 wrote them out at the end
   of that request): the server half takes `inputApplied(seq, tick, atOnce)` and `inputRefused(seq)` for a
   sample it holds as applied since 1fe2aa5a; tests/unit/net/protocol7.test.ts states the changed rule.
4. **A QUESTION, NOT A CHANGE ASKED:** the session layer's client half delivers no message for a refused
   Hello (`ClientSession.refusal` holds the reason; `onRefused` makes no `deliver`). The admission cap now
   refuses a new session `full` with `retryAfterMs: 15000` and `queue: null` (no admission queue is kept
   yet). If the app wants the refusal as a delivered message, say so and it is one line in src/net.
