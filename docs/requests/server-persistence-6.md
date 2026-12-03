Status: open
From: contact-docking (builder 1)
Owner path: tests/unit/server/shardCore.test.ts ("THE IDLE STATE AND A FATE")
Blocking: no (one test of tests/unit/server is red on the tree with contact-docking's pair pass)

## Problem
The scene of the fate case is a flight without contact only in a simulation without contact. The stack lifts
off at full throttle, is staged at t0 + 12, flies 14 s, has its throttle closed and comes down; the test then
expects that "what is left is on no island: the pieces on the pad, with their fate ahead"
(`expect(loop.left.length).toBeGreaterThan(0)`, line 453). Until this package the falling stack passed
THROUGH the launch clamps it left on the pad. With vessel-to-vessel contact real (ARCHITECTURE 7.4; the pair
pass is in every island) it strikes them: a crash, by the rule (the clamps are held on the ground, so the
effective mass at the contact is the stack's; each struck part's half of the lost energy is far beyond
1/2 m tol^2), and nothing is left on the pad. `loop.left` is empty in both runs of the test; everything after
that line would hold.

## Evidence
On contact-docking's tree: `node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server`: the one
red is `shardCore.test.ts` line 453, `expected 0 to be greater than 0`. On an export of the commit before
(`node tools/dev/at-head.mjs --commit=<the commit before contact-docking's first> -- npx vitest run
tests/unit/server/shardCore.test.ts`): green.

## Requested change
The scene, not the simulation: what the case needs is "something left with a fate ahead after the pilot is
gone". Either the craft is flown so that it does not come down on its own pad's pieces (a pitch-over before the
throttle is closed: 14 s of full throttle with a few degrees of pitch puts the impact tens of metres down
range), or the case takes its fate from a piece the flight sheds in the air (the stage the command drops), and
no longer from the pieces on the pad. The simulation's behaviour is the specified one and stays.

## Workaround in place
None: the test is red on a tree that has the pair pass.
