Status: open
From: app-integration-1 (builder 8, 2026-12-15; the lead's item 5(iii): "five red unit cases under fleet/reach and reachability that no lane owns")
Owner path: tests/unit/fleet/reachTable.ts and what it calls (the pilot's planner of a moon's arrival), the table of fleet-data's hand-off; the lead's decision of 2026-12-01 on Miranda (LEAD_DECISIONS)
Blocking: no for a flight; the unit suite is red

## What is red (run on the export of 70246f61, class cpu: out/scratch/app-integration-1/logs/b8-reach.log; 5 failed, 11 passed)

1. tests/unit/fleet/reach.test.ts "every body closes with a stated number of depot flights": the MARGINAL rows read
   charon, miranda, pluto, tethys - the case names charon, pluto, tethys (Miranda has become marginal).
2. reach.test.ts "a moon is reached as the pilot plans it": "oberon: expected 'model' to be 'planned'" - Oberon's
   arrival is now the model's, not the pilot's planner's.
3. reach.test.ts "Miranda as the lead decided (2026-12-01)": 4 depot flights where the decision states 5 (one kept
   docked as a drop tank, 1,039 m/s, flight pending a docked start).
4. tests/unit/reachability/reachability.test.ts "a body proven only by calculation is marked so: exactly the four
   that need a docked start": enceladus, io, mimas - Miranda no longer needs one.
5. reachability.test.ts "is fleet-data's table as it stands": Miranda's row 4 depots where the table states 5.

## Reading

One change seen five times: the planner's arrival at Uranus's moons came down (Oberon's planned arrival is no longer
the higher of the two, so the model's is used; Miranda's cost fell from a five-depot row with a drop tank to a
four-depot marginal row). The cases state a decision of the lead and a table as recorded; the CODE moved, not the
cases. Which commit lowered the planner's arrival was not traced here (not the app's: no file of src/app, src/camera
or src/ui is on these paths). Asked: trace the commit; if the planner's new arrival is right, the lead decides
Miranda's row again and the table and the cases follow; if not, the planner is mended.
