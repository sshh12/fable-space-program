Status: resolved (the lead, 2026-12-15: built by contact-docking builder 21, 9fbf205a - one crash law by the whole speed a part meets; the golden flight unmoved on it; the lead's own image-gate comparison after it is in docs/STATUS.md of 2026-12-08)
From: the lead (2026-12-08, 17:10Z), on the independent review 3 of contact-docking (docs/qa/v2/contact-docking.review-3.md, finding 3: "the hard-landing law is judged along the surface normal only"; probes `p-land`, `p-blast` under out/scratch/contact-docking-review-3/)
Owner path: src/sim/dynamics/contact.ts (about :358-374, the ground), src/sim/contact/damage.ts (about :134-152, vessel against vessel)
Blocking: the review's verdict (its condition 3); the user's requirement is KSP-style physics with collisions

## What the reviewer found
- THE GROUND: the crash rule compares the speed ALONG THE SURFACE NORMAL with a part's tolerance. By that measure the law
  holds in all 271 of its flights (flat, slopes to 45 degrees, lying down, water; the lander and the capsule; the band
  between 4 and 6 m/s of today is gone). BY WHOLE SPEED IT FAILS IN 28: a capsule that meets flat ground at 1,600 m/s with a
  sink rate of 1 m/s skids on, nothing destroyed, the crew alive.
- VESSEL AGAINST VESSEL: above a floor an energy rule decides: a 60 kg cover of tolerance 6 m/s is whole after 9 m/s
  against the station and after 12 m/s against another cover.
- THE BLAST: capped at 60 m/s a piece for every exploding tank; the crew lost at 8 to 40 m/s and ALIVE AT 60 m/s (the blasts
  brake the capsule).

## THE LEAD'S DECISION: ONE LAW FOR THE GROUND AND FOR VESSELS, BY THE WHOLE SPEED A PART MEETS
A PART IS DESTROYED OR BREAKS OFF WHEN THE SPEED AT WHICH IT MEETS WHAT IT HITS IS OVER ITS CRASH TOLERANCE. "The speed at
which it meets" is the WHOLE relative velocity at the contact point at the first contact - normal and tangential - seen from
the frame the two bodies share after the blow (their centre of mass):
- against the ground or the sea (a body of no finite mass) that is the whole relative speed at the contact point (the
  ground's own motion taken off: the surface turns with its body). A capsule that skids in at 1,600 m/s is destroyed at
  its first touch, whatever its sink rate; a lander that touches at 1 m/s down with 5 m/s across meets the ground at 5.1.
- against another vessel it is the part's vessel's change of velocity in an inelastic meeting, |v_rel| x m_other /
  (m_own + m_other): against a much heavier vessel nearly the whole closing speed, against an equal one half of it, against
  a much lighter one nearly nothing. The 60 kg cover is destroyed against the station at 9 m/s; the station's module is not;
  two equal covers at 12 m/s meet at 6 each.
- the water's tolerance (`crashWater`) is judged the same way with its own number.
- A PART THAT ROLLS OR SLIDES BY DESIGN has that said in its definition, not in the rule (the fleet has no wheels today:
  if a part needs a tangential allowance - a landing pad that may scuff at walking pace - it is a field of the part with its
  reason, a request to the fleet's package; the rule has no hidden factor).
- THE CREW: the crew's limit is judged by the same speed and by the g they take; "alive at 60 m/s because blasts braked
  the capsule" is looked at: say what the crew's rule is and whether a crew can survive a fall no part of the capsule
  survives.
The energy rule above the floor goes, or is shown to be this law in another form (then say so with the algebra and why the
cover lives).

## What must hold
- The reviewer's `p-land` grid again by WHOLE speed: 271 of 271; its `p-blast` B2 rows by the law above; contact's own
  tests/unit/docking/hardFall.ts table with a column of whole speed, plus falls WITH A SIDEWAYS SPEED (0, 1, 3, 6, 20,
  1,600 m/s across at 1 and 3 m/s down), on slopes, on water, and vessel against vessel at mass ratios 1:1, 1:10, 1:250
  each way - red before, green after.
- A soft landing with drift stays soft: every landing of the image gate's scenes, the fleet's flights
  (tests/unit/session/fleetFlights.test.ts: a pin that moves is said with its cause, not re-recorded) and the docking
  envelope (the reviewer's `p-envelope`: capture is exact at every limit - it must stay so).
- THE GOLDEN FLIGHT DOES NOT MOVE (38 of 39, state hash d534fd6218d2189d at 596,915 steps): its touchdown, its
  separations and its splashdown are far under every tolerance. If the hash moves the commit is reverted by a new commit
  at once and the cause written here: moving it is the user's word.
- No byte of a vessel or of the island changes (if the cure needs state in the bytes, stop and say so).
- What the wreck scenes and the fuzz lanes do with it (seeded crashes break more now: tests/universe's island gate and
  restore lane are the universe's - a seed that moves is theirs to restate, named in a request with the rule that moved it).
