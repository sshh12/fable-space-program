Status: open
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
