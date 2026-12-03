Status: open
From: server-persistence (builder 1, 2026-12-03)
Owner path: deploy/main.ts, deploy/roles/types.ts (platform-delivery; the lead)
Blocking: NO (the gateway listens on a port of its own meanwhile, by an explicit setting).

## Problem
The program entry owns the process's one HTTP server and hands a role `RoleContext.http`, which has `add`
(a request handler) and `port`. A WebSocket arrives as an `upgrade` event of that server, which a request
handler never sees, so a role cannot accept sockets on the process's port: the gateway of `ROLES=game`
(ARCHITECTURE 16.1: "in `game`, on its main thread") has no way onto `PORT`.

## What the server does meanwhile
`server/roles/game.ts` opens a second listener for the gateway on `GATE_PORT` (a setting it refuses to start
without; the local stack sets 47211 and names it in the endpoint document's `gate` list). On Railway that is a
second public domain with its own target port on the `game` service: workable, but the health check, the drain
and the standby refusal then sit on two ports of one process, and 16.1's "one port" picture is not what runs.

## Request
One member on the router and a few lines in the entry:

```ts
// deploy/roles/types.ts
export type UpgradeHandler = (req: http.IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => boolean;
export interface HttpRouter {
  add(handler: RouteHandler, options?: RouteOptions): void;
  /** Handlers of `upgrade` requests (a WebSocket), in the order roles add them; the first that returns true owns the socket. */
  upgrade(handler: UpgradeHandler): void;
  port: number | null;
}
// deploy/main.ts
server.on('upgrade', (req, socket, head) => {
  for (const h of upgrades) if (h(req, socket, head)) return;
  socket.destroy();
});
```

The game role then calls `wss.handleUpgrade` (a `ws` server made with `noServer`) from its handler, `GATE_PORT`
and the launcher's `gate` port go, and the endpoint document's `gate` is the process's own address again.
