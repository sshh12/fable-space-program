# session-switch-6: `terrain.spec.ts` (d) and (e) are red on pages that make no session (to terrain-render)

From: session-switch (builder 2), 2026-12-03, by the lead's word to triage. To: terrain-render (through the
lead). State: OPEN. NOTHING WAS CHANGED.

Both tests open labs/integration with the fake session: the session switch cannot reach them.

(d) `tests/browser/integration/terrain.spec.ts:126`, "no line along the regional coverage boundary of earth at
5 km and 50 km (geometry, shading, imagery)". THE ASSERTION THAT FAILS (line 180): `expect(lines, 'views with a
line along the coverage boundary').toEqual([])`: RECEIVED 30 VIEWS. The same test for the Moon PASSES.

(e) `tests/browser/integration/terrain.spec.ts:185`, "image decode: the land of a coastal albedo tile is in the
G-buffer undarkened". THE ASSERTION THAT FAILS (line 334): `expect(correlation).toBeGreaterThan(0.7)`: RECEIVED
0.653. The two before it (`median < 1.25`, `low > 0.5`) pass.

WHERE THEY FAIL:
- 2026-12-02 23:21 UTC, pages of commit 151dbfbb, in session-switch's gate run: both red.
- 2026-12-03 03:10 UTC, pages of commit 992b1e69, THE COMMIT BEFORE THE SESSION FLIP: BOTH RED TOO ((d) for the
  Earth; (d) for the Moon green).

THE FIRST COMMIT AFTER WHICH THEY FAIL: NOT FOUND, and it may be no commit: both tests read the baked tiles at
run time (the harness links data/tiles into every snapshot; it is not part of a commit), and the Earth's and the
Moon's tile sets were re-baked on 2026-12-01 / 02 (the mission's golden names the Earth's set as
`f5e6ef420bda7cea`, the tree has `2344143b520fd3c4`). NOT VERIFIED which of the two it is: the code under
src/render/terrain has two commits since 2026-11-24, both capability-settings' (5b630bbf, dfd95c65).

ASKED: the owner's look at the Earth's regional coverage boundary on the re-baked tiles and at the coastal
albedo tile's decode.
