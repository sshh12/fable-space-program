# session-switch-7: `origin.spec.ts`, lunar-surface-cockpit, was red once on a page that makes no session (to cockpit)

From: session-switch (builder 2), 2026-12-03, by the lead's word to triage. To: cockpit (through the lead).
State: OPEN. NOTHING WAS CHANGED.

THE TEST: `tests/browser/integration/origin.spec.ts:145`, "lunar-surface-cockpit: the same picture with the
origin at the root body and at the Moon" (the checkpoint's page drawn twice, the render root at the root body
and at the Moon; every run one frame-exact capture). Its page is labs/integration with the fake session (no
`sim=real`: src/session is not loaded): the session switch cannot reach it.

THE ASSERTION THAT FAILED (line 194): `expect(d.p999).toBeLessThanOrEqual(allowed.p999)`, "the 99.9th
percentile of the difference between the two origins (lunar-surface-cockpit.focus.diff.png)": RECEIVED 2,
allowed 1. The assertion before it (the two frames are the same but for the rounding of positions 384,000 km
from the origin) passed. The nine other tests of the file passed in the same run.

WHERE IT FAILED AND WHERE IT DID NOT:
- 2026-12-02 23:21 UTC, pages of commit 151dbfbb, CHROME 157, in session-switch's gate run: RED (1.7 min).
- 2026-12-03 03:10 UTC, pages of commit 992b1e69, THE COMMIT BEFORE THE SESSION FLIP, CHROME 158 (the browser
  updated itself with the machine's restart): GREEN.
- 2026-12-03 04:09 UTC, pages of commit 31fc8974 (session-switch's run 3; by the harness's header this step's
  pages were the commit AFTER the activation of the 32 bodies was taken back, 8cf3a12e), CHROME 158: GREEN
  (1.6 min). The lead has ruled run 3 the activation's as a whole (its other steps served the broken pages):
  take this line as a hint, not as a gate result (out/scratch/session-switch-2/run3.log).

SO: one red on one commit under the older browser, one green on an older commit under the newer browser. It is
not known whether the view is on the edge of its tolerance (the percentile is 2 against 1: the cabin's displays
are canvas pages drawn through the browser, and Chrome 158 draws them differently, as the lead's re-record of
2026-12-02 found), or whether a commit between 992b1e69 and 151dbfbb moved it. THE FIRST COMMIT AFTER WHICH IT
FAILS: NOT FOUND.

ASKED: once the activation's cure is in, the owner's run of this one test on HEAD under Chrome 158 (two minutes);
if it is red, the difference picture `lunar-surface-cockpit.focus.diff.png` says where.
