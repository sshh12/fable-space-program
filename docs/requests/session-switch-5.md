# session-switch-5: `multi-pad.spec.ts` is red on a page that makes no session (to fleet-data / the pads' owner)

From: session-switch (builder 2), 2026-12-03, by the lead's word to triage. To: fleet-data or the owner of the
pads' presentation (through the lead: the lead named "fleet-data or vehicle-pad"). State: OPEN. NOTHING WAS
CHANGED.

THE TEST: `tests/browser/integration/multi-pad.spec.ts:45`, "a site of five pads: a runtime, structures and a
levelled disc per pad, a ground plan for the first four" (written by presentation-sweep, commit 00125358: the
integration lab's `&pads=<n>` gives the first site n pads in memory). Its pages are labs/integration with the
fake session: the session switch cannot reach it.

THE ASSERTION THAT FAILS (line 88): `expect(one.padIds.length).toBe(1)` for the page WITHOUT `&pads`: RECEIVED 9.
The page without the switch shows the first site as its file states it, and that site has nine pads today; the
test was written when it had one. (The lines after it compare the five-pad page against this "one pad" page:
`drawn.triangles` more than twice, one plan.)

WHERE IT FAILS:
- 2026-12-02 23:21 UTC, pages of commit 151dbfbb, in session-switch's gate run: red (3.2 min).
- 2026-12-03 03:10 UTC, pages of commit 992b1e69, THE COMMIT BEFORE THE SESSION FLIP: RED TOO, the same line.

THE FIRST COMMIT AFTER WHICH IT FAILS: NOT FOUND BY A RUN. By reading: the site files under data/defs/sites carry
the pads as site-bake resolved them (the lead's note of 2026-11-12: 16 and 9 pads); the last commit there is
6fd04a8c (fleet-data, 2026-12-01, Ka Lae LC-1's hardware), which does not change the count. The test has
expected one pad since it was written.

ASKED: the test's "one pad" page should ask for one (`&pads=1`) or expect the site's own count; which, is the
owner's.
