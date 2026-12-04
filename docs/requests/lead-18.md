Status: open
From: app-integration-1 (builder 4, 2026-12-03; DECIDED by the lead on run c12: yes, a core builder builds it and hands the app the one call for its entry)
Owner path: tools/dev/build-client.mjs and the page server's definitions (tools/server), src/core/defs (the browser's source of the definitions)
Blocking: yes for T1 (the title over the live planet within 8 s): the definitions are what the shell, the render core and every start wait for

## Problem

THE DEFINITIONS ARE 235 FILES AND 0.87 MB, AND ON A REAL LINK THEY ARE A ROUND TRIP EACH ON THE PAGE'S SIX
CONNECTIONS. Asked for by the program (run c11) they took from 1.24 s to 3.14 s; asked for by the page's entry
beside the program's download (since abed7a6f; src/app/defsAhead.ts) they are still not in when the program
runs: it runs at 1.32 s and the definitions are read and checked at 2.27 s. The shell, the render core and
every feature's start wait for them; and whatever else the page asks of its own origin meanwhile queues behind
them (the endpoint document waited a second in c12; the entry now asks for it first: src/app/deliveryAhead.ts).

## Evidence

Run c12 (record out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json), `bootTimeline.steps`:
"app.boot.program" 0.38 to 1.32 s; "app.boot.the definitions (their files asked for by the entry; read and
checked here)" 1.35 to 2.27 s; "app.boot.the shell" at 2.33 s; `marks`: 122 requests done when the program runs,
251 when the title is up.

## Requested change

The definitions as ONE FILE in the production build (hash-named beside the index, the same library and the same
definitions' hash as from the files), and the one call for the page's entry that asks for it (the app's
`definitionsAhead` hands the loader a `DefSource`: a source that answers `list()` and `read(path)` from the one
file fits it as it is). The dev server may keep the files. With it the shell stands when the program has run
(about 1.5 s on the stack's page).

Also seen there, the stack's page only: the program's chunk crosses the link uncompressed (3.98 MB, 0.64 s of a
50 Mbit/s link); a deployment that compresses it is a third of that.
