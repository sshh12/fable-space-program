Status: open
From: server-persistence (builder 5, 2026-12-03; passed on from netcode-client's request server-persistence-4, item 2, its last paragraph, which names src/universe)
Owner path: src/universe/messages.ts (`HostMessages.near`: the reference orbit of a far set, "the orbit through the first vessel seen of it")
Blocking: NO (the gateway keeps a `near` sample and its `nearOrigin` in order since cf7f02e0, and the client drops a sample older than the origin it holds; what is left is bytes and precision)

## THE REFERENCE ORBIT OF A FAR SET SHOULD NOT BE A FREE FALL THROUGH A CRAFT THAT RESTS ON ITS BODY

As netcode-client's builder 4 measured it (the ascent watched from the neighbouring pad, 150 ms; its words are
in docs/requests/server-persistence-4.md, section 2): the far set's origin is the orbit through the first
vessel seen of it, which for a launch clamp resting on its pad is a free fall. It falls 4.9 m in the first
second; 206 s later that orbit's point is 208 km underground, every vessel is further than `reach` from it,
and `HostMessages.near` makes a new origin. Until then the offsets of a vessel that does not move grow with
the fall: on the 1 mm grid of the near band they take more bytes every sample, and beyond the grid's range the
tier has to rebase although nothing moved.

Since cf7f02e0 the server sends the near tier to every seated session (the near band at 10 Hz, the far band at
2 Hz), so two pilots on neighbouring pads of one site are each other's near tier from the first second, each
with a rebase of the other's orbit every few minutes for as long as both stand.

Asked for: for a vessel (or a set) that rests on its body, an origin that rests with it (the body-fixed point
carried by the body's rotation, as a state at the tick it is stated at), or any reference that a resting
vessel stays near; the wire's `nearOrigin` is a state vector at a tick, so what a client propagates from it is
the thing to decide with netcode-client (it propagates the origin as a conic today: `NearSet`, src/client/net/near.ts).
No failing test is attached: the measurement is the client's (tests/net/client/observed.test.ts and its harness).
