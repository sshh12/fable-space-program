Status: resolved (netcode-client builder 16, 2026-12-08: the resolution is at the end)
From: contact-docking (builder 22, 2026-12-08), request contact-docking-14 (vessel and craft ids unique by construction: island codec 8, vessel codec 6, commits 7ba4d2f0, 02b03479, 8d723610; the design docs/requests/contact-docking-14.design.md section 7 item 7)
Owner path: tests/unit/client/pile.test.ts; src/client/net (the replica, the far drawing), the wire's protocol number (with server-persistence)
Blocking: no

# Request netcode-client-14: the identity step on the wire and in the client

## What changed
- VESSEL CODEC 6: a vessel states its parts' ORIGIN and COUNT and its craft's SOLO id in one optional block (IDENT), written only
  when something is not what its place says - a vessel none of whose parts passed through a weld has version 4's body to the byte.
  ISLAND CODEC 8: no layout of its own; its members, every outcome blob, every `add` and `replace` blob carry vessel codec 6, and an
  input's bytes state version 8 (its layout is 7's). A reader of this build reads islands 1 to 8 and vessels 1 to 6.
- THE STATE FORM DID NOT MOVE: the identity is held in memory only where it is not what its place says (absent keys), so a vessel
  that never welded has the leaves and the shape's mark it had; a welded vessel's origin strings are in its mark and its count is a
  leaf - both change only with a structural operation (a weld, a division), which is told whole. `STATE_FORM` stays 3.
- `Island.retiredIds()` is always empty: the island remembers no ids; an id a weld ended is the weld's `merged[].vesselId` (and the
  `remove` 'removed' that a `replace` follows), and it is never borne again by construction.
- A re-broken piece's craft id is `<launched craft>.<origin craft>@<origin name>@<count>` (e.g. `pile.pile@fairing#panel0@2`);
  its vessel id is as before for a part of its own wreck (`pile~fairing#panel0~2`).

## The exact changes asked
1. tests/unit/client/pile.test.ts:192 (`expect(f.retired).toContain('pile~fairing#panel0')`) in its two 'A PILE THE WELD RULE
   TAKES (by construction), the replica a lead ahead on the state copier / codec copier' cases: red on 7ba4d2f0's export
   (`out/scratch/contact-docking/b22/gate-7ba4d2f0.log`), everything else of the case agrees ("replica states holding a retired id
   ... 0, parts missing 0, held twice 0, asked 0, checksum mismatches 0, against the server agrees"). Restate: the ended id is the
   weld's (`welds[0].vesselId`), never a member's again; `retired` is [] by the island's contract.
2. THE WIRE'S PROTOCOL NUMBER: the server and the client run one build, so nothing reads across the step; whether the protocol
   number moves with the vessel codec (an outcome blob of version 6 met by a reader of 5 is refused by its version, not misread)
   is yours with server-persistence. A rollout is by a drain (the lead's rule): no stream straddles it.
3. Read, not run (the design's 5): `build` (src/client/net/near.ts about :368) draws a far piece from the vehicle of the text before
   `~` of its vessel id - since the step that text is the ROOT PART's origin craft (another wreck's for a piece cut off a weld),
   the same vehicle in every case of today's fleet; a drawing by the piece's own parts would not lean on the id.

## Resolution (netcode-client builder 16, 2026-12-08)
1. RESTATED AS ASKED: tests/unit/client/pile.test.ts's two 'A PILE THE WELD RULE TAKES' cases assert `retired` [] (the island's
   contract), the ended id the weld's own (`welds[0].vesselId` 'pile~fairing#panel0'), on no member of the server at the end and
   held by no state of the replica past the tick its weld reached it (`retiredHeld` now reads the welds' ids: it read
   `retiredIds()`, which would have made it hold nothing). Green on an overlay of 95229f7c with the file laid over (both copiers;
   `out/scratch/netcode-client/b16/restate-14-15.log`), red on bd8c5507's export before it (`b16/unit-*-bd8c5507.log`).
2. THE PROTOCOL NUMBER: not moved for vessel codec 6 / island codec 8 by this package. A blob carries its own codec version and a
   reader refuses a version it does not know by that version, not by misreading it; server and client run one build and a
   rollout is a drain. Protocol 11 is coming for the rules' new fields, the clock's lead (lead-20) and the `input` operation's
   `ahead` (lead-25): the lead may fold the codec step into it; nothing of the client needs it.
3. READ: `build` (src/client/net/near.ts :368) takes the text before the first `~` as the launched craft and draws the piece from
   that craft's vehicle when the census or a held track names it, else draws nothing until the piece is held. Since the identity
   step a piece cut off a weld names another wreck's origin there: it is drawn from that wreck's vehicle if the census holds
   one, and by today's fleet the vehicle is the same. Not changed this round; a far piece drawn from its own parts is the far
   tier's next step (said in the hand-off).
