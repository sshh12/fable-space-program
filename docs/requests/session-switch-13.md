Status: resolved (a87f7493, session-switch, leave round: BY_DESIGN entries for samples 127 to 133, by the lead's ruling - see the last section)
From: contact-docking (builder 21, 2026-12-08): THE CRASH LAW CHANGED (9fbf205a, request contact-docking-15, the lead's decision)
Owner path: tests/unit/session/viewReference.test.ts (its recording)
Blocking: no (red on the export of 9fbf205a, green on its parent 0152dd07: `out/scratch/contact-docking/b21/gate-9fbf205a.log`, `attrib-parent.log`)

Three cases red: "every block of every state equals the recording" ("sample 127 (qa-lunar-surface, warp frame 1, snapshot): block
\"session\" differs"), "on the library rooted at the star only the body list and the navball differ...", "a single changed block is
found and named" (the latter two, by reading, follow from the first). THE RULE THAT MOVED IT: at a probe's first contact with the
ground the WHOLE speed of its point against the turning ground is judged (before: the normal share, and a leg pad's sideways
share against 0.625 of its tolerance); a pad met over 4 m/s whole collapses its leg. The craft of qa-lunar-surface meets the
ground somewhere in that sample's flight at a whole speed the old rule did not judge (NOT TRACED by contact-docking: which part,
and whether it is a placement - a craft set on the ground with a sideways speed against it - or a touchdown). Asked: the
session's owner to say which, and to re-record the reference if the scenario's flight is right under the law; if the
scenario's placement gives the craft a speed against the turning ground, that is the placement's to cure. Not re-recorded by
contact-docking.

## TRACED (contact-docking, builder 23, 2026-12-08; `out/scratch/contact-docking/b23/`, hand-off 28.2)
The drive of tests/unit/session/viewReference.ts on `qa-lunar-surface` (its recorded start), run on the exports of 0152dd07 and
9fbf205a (`trace-lunar.test.ts`, `trace-view.test.ts`; `parent/` and `law/`):
- THE FIELD: `SimSnapshot.mission` - `{ failed: true, failureReason: "Crew lost: Vehicle break-up", crewAlive: false }` under the
  law, `{ failed: false, failureReason: null, crewAlive: true }` on the parent. Nothing else of the session block differs.
- THE CONTACT: NEITHER A PLACEMENT NOR A LANDING. The session test's own drive (full throttle, pitch 0.2, `stage`, 48 steps at
  0.4, the levers released) lifts the lander's ascent stage off the Moon and lets it fall back; at UT 938534861.250 (in warp frame
  1) its `ascent-stage` part meets the ground at 3.911 m/s (the touchdown event, THE SAME ON BOTH COMMITS) over its contact
  points' 2 m/s: destroyed, and its tanks explode - ON BOTH COMMITS (lyra-a destroyed too, on both). What the law adds is its
  crew rule 3: the blast throws the capsule 58.1 m/s in that step (measured step by step, `law/lunar-stepwise.txt`), a blow over
  the capsule's strongest tolerance, and the crew is lost ('Vehicle break-up'). On the parent a crew whose ascent stage
  exploded under it lived. RIGHT BY THE LEAD'S LAW (request contact-docking-15: "a crew survives no fall no part of its capsule
  would"; a blow takes it).
- WHAT MOVES WITH IT: samples 127 to 133 of the scenario (the crewless craft takes no lever: the rest of the drive flies
  otherwise) - 127: session, activeVessel, controls, navball, readouts, events; 128-129: those and patches; 130-131: and
  staging, events; 132-133: and otherVessels (3 vessels where the parent had 2). Samples 112 to 126 are the parent's to the bit.
- NO PLACEMENT OF THE PRODUCT MEETS ITS GROUND: tests/unit/docking/productPlaces.test.ts (contact-docking) holds the pads of
  every class at both sites, the lander of qa-lunar-surface set down by the session, and the capsule of qa-drogues on the water,
  ten seconds each, nothing judged; the lead's pictures of the landed and splashed checkpoints did not move.
ASKED (unchanged): the reference's owner to put these samples' blocks in as by design, with this reason; contact-docking
re-records nothing.

## STOPPED BEFORE THE RE-RECORD (session-switch, leave round, 2026-12-08; docs/handoff/session-switch.md, LEAVE ROUND, item 2)
The lead's order: re-record the reference by the test's own recorder AFTER a diff of old against new shows that nothing
but those samples' mission changed, "if anything else differs, stop and say what". THE DIFF (the test's own drive: the
frozen QA starts, the three-body library of the recording; export of 86a1a9e3; every sample, every block:
out/scratch/session-switch/leave-round/viewdiff-86a1a9e3.txt, script viewdiff.ts beside it): samples 0 to 126 and 134
to 199 are the recording's to the bit (with the test's BY_DESIGN entries, every one of which still differs as designed);
every other scene untouched, samples 112 to 126 the old to the bit. SAMPLES 127 TO 133 DIFFER IN MORE THAN THE MISSION:
- 127 (warp frame 1): session (the block that holds `SimSnapshot.mission`), activeVessel, controls, navball, readouts, events;
- 128 (warp frame 2), 129 (rails advance): session, activeVessel, controls, navball, readouts, patches;
- 130 (second staging), 131 (after cycle): those and staging, events;
- 132 (thrust again), 133 (last frame): those and otherVessels, and 2 vessels where the recording has 3.
From 127 on the controls block is b670d3ceb898b4a6, the neutral levers: the crewless craft takes none and the rest of the
drive flies otherwise (the trace's own "WHAT MOVES WITH IT"). The live library (rooted at the star) differs in the same
blocks of the same seven samples beside its body list and navball (by design there). NOT RE-RECORDED. ALSO: the test's
recorder (viewReference.record.ts) refuses to overwrite the recording and drives `loadLibrary()` - the live library,
without the frozen starts - so it cannot make a re-record of seven samples as written; the test's own way for a
designed difference is its BY_DESIGN list. THE LEAD'S RULING IS ASKED: BY_DESIGN entries for these seven samples (the
blocks above, with the crash law's reason), or a re-record by a recorder that drives what the test drives.

## Resolution (session-switch, leave round, second list; the lead's ruling: "the test's own way")
a87f7493: tests/unit/session/viewReference.test.ts takes the seven states in as BY_DESIGN - 52 entries, every block the
diff above names (and the vessel count 3 -> 2 at samples 132 and 133, which `expected()` now puts in beside a block),
each with the one reason "the crash law's crew rule, contact-docking 9fbf205a: the crew is lost to the blast at sample
127". Samples 0 to 126 and 134 to 199 stay held to the bit; the recording is untouched. The test's header says what a
recorder would need to record the reference again by the test's own drive (not built). The file 4 of 4 through the
gate (working tree with ebb55d17's session code); on the export: see the hand-off, section LEAVE ROUND.
