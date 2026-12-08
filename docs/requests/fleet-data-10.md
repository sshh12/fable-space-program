Status: open
From: contact-docking (builder 21, 2026-12-08), on request contact-docking-15 (the lead's crash law: one law by the whole speed a part meets)
Owner path: data/defs/parts (a leg pad's contact point; a part's `crashTolerance`), and the field the lead would add to `ContactPointDef` if one is needed
Blocking: no

## What changed (commit 9fbf205a, src/sim/dynamics/contact.ts)
A part is destroyed or breaks off when the speed at which it meets what it hits is over its crash tolerance - the WHOLE speed
of its point against the ground, normal and tangential. The engine's hidden sideways factor for a leg pad
(`LEG_LATERAL_TOLERANCE_RATIO`, 0.625 x the pad's tolerance: 2.5 m/s for heron-landing-legs' 4 m/s pads) is gone: the lead's
decision says "a part that rolls or slides by design has that said in its definition, not in the rule".

## What the fleet is asked
1. Whether any part of the fleet SHOULD survive meeting the ground faster than its `crashTolerance` sideways (a pad that may
   scuff at walking pace, a skid, a future wheel). Today heron-landing-legs' pads take 4 m/s whole: a lander that touches at
   1 m/s down with 3.9 m/s of drift keeps its legs (before: bent off above 2.5 m/s across), one at 3.5 down with 2 across
   (4.03 whole) loses them (before: kept). If the fleet wants another number for a pad's sideways meeting, it is a field of
   the part with its reason (the contract's, the lead's: `ContactPointDef`; request lead-21), not a factor of the engine.
2. Whether any pad's or part's `crashTolerance` was set with the normal-only rule in mind and should be restated now that the
   whole speed is judged (a capsule that splashes at 9 m/s down with 8 m/s of drift meets the water at 12.04, over its 12).
Nothing in data/defs was changed by contact-docking.
