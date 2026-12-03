# session-switch-4: `clouds.spec.ts` (b) is red on a page that makes no session (to atmosphere-clouds)

From: session-switch (builder 2), 2026-12-03, by the lead's word to triage. To: atmosphere-clouds (through the
lead). State: OPEN. NOTHING WAS CHANGED: the test and the code are as they were.

THE TEST: `tests/browser/integration/clouds.spec.ts:154`, "(b) a plume and trail 50 km away take aerial
perspective: their light falls by the transmittance of the air in between". Its page is labs/integration with the
fake session (no `sim=real`: src/session is not loaded), so the session switch cannot reach it.

THE ASSERTION THAT FAILS (line 214): `|ratio[c] - mean| < 0.06` for each channel, where `ratio` is what the effect
adds with the atmosphere over what it adds without, and `mean` the air's mean transmittance. MEASURED: channel r
0.854 against 0.726 (off by 0.128, allowed 0.06). The assertion before it ("the plume is far brighter than the
sky behind it") passes.

WHERE IT FAILS:
- 2026-12-02 23:21 UTC, pages of commit 151dbfbb (Chrome 157), in session-switch's gate run: red.
- 2026-12-03 03:10 UTC, pages of commit 992b1e69, THE COMMIT BEFORE THE SESSION FLIP (74525ac1), served by the
  harness's snapshot of that commit (Chrome 158): RED TOO. It is older than the switch.

THE FIRST COMMIT AFTER WHICH IT FAILS: NOT FOUND. `git log --since=2026-11-24` shows no commit to the spec. A
candidate, NOT VERIFIED: the ratio is taken on a plume far brighter than sunlit white, and the default look
changed on 2026-12-01 to look 3 (commit 92a7368d: a long shoulder above sunlit white) and the meter's
incident-light bound came on 2026-12-02 (d620f1fc); the page's switches `corelook=2` and `coreincident=0` would
tell in one run each.

ASKED: the owner's look at whether the measurement (which must compare light, not displayed values) or the
aerial perspective of far effects moved.
