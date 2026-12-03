# home-by-role-1: what the Sun-rooted library asks of owners other than the cure by role

From: home-by-role, 2026-12-02. To: the lead, and through the lead the owners named per item.
State: OPEN. Items 1 and 5 were cured in the smallest form by this package and are here for the owner's eye;
items 2, 3 and 4 are design questions and NOTHING of them was changed. Evidence: docs/handoff/home-by-role.md.

## DECIDED BY THE LEAD (2026-12-02 20:40 local), and what was done by home-by-role's first builder

| Item | The lead's decision | Done |
|---|---|---|
| 1 the map's ghosts | KEEP "an exit upward into the parent body is no encounter": the right meaning in any tree (an encounter is an entry into a sphere, not the fall back into the one you were in). Owed: a unit test on both libraries (qa-translunar: no anchor for the home body after the Moon's pass; an entry into a child's sphere and into a sibling's still anchored), a paragraph for map-view and map-multiplayer | the rule is in (66a31a0d); the paragraph is in the hand-off (section 4); the unit test is in (ad530882: tests/unit/map-view/encounterAnchors.test.ts, 4 on both libraries) |
| 2 the render core's bodies | it must not ride on luck into the activation. A small PURE function in src/render/core with its unit test, called at renderer.ts:961 and 1102: the focus system by role (the body of `snapshot.frame.origin`, its ancestors up to the root with the star, the origin body's attractor children); beyond MAX_BODIES the origin's body and the star are kept and the rest taken by apparent angular radius at the camera (provisional: planet-render owns the general design in wave 5); the order library-independent and today's on three bodies in every scene; every shader or pass that reads "body 0" as special listed. Proof: its test on both libraries (origin at the home body, at its moon, in the star's sphere) and the image gate at 0 pixels on the live tree | BUILT by builder 2 (0ea4e4e2; hand-off section 8.1): `focusSystem`, `frameBodyIds` in src/render/core/frame/bodies.ts; the frame holds the chosen bodies only, in id order; the shine's sources and the eclipses' occluders are the focus system; the sky's far images walk the snapshot; three bodies to the bit (114 frames, 0 differ). What it leaves: request home-by-role-2 |
| 3 the map's body-orbit lines | no line through the Earth in a home-system view. A pure function with its unit test in src/map (provisional until map-multiplayer): a body's orbit line is drawn when its parent is the body of the view's frame, or, for a body B that is the frame's body or one of its ancestors, B's own and its siblings' orbits once the view's extent exceeds B's sphere of influence. If it is more than a filter where the lines are gathered, its size to the lead first | BUILT by builder 2 (05af17c0; hand-off section 8.2) AS THE LEAD RE-WORDED IT after builder 1's finding (a moon's line exactly when its system head is the frame body's; a planet's only when the frame is the star's or the view's extent exceeds the sphere of the frame body's system head): src/map/bodyOrbits.ts, a filter in scene.ts |
| 5 the HUD's launch targets | ACCEPTED as made; a line for flight-hud-multiplayer (targets beyond the home system belong to the transfer planner) | done (66a31a0d; hand-off section 4) |
| 4 the sky probe's albedo maps | nothing of the 29 new bodies may join the cold start (321.6 MB, the lead's open risk). Measure on the activated layout what is fetched before the first frame; if the cure is a filter by the selection of item 2 with the rest on first need, make it (src/render/sky, one place, unit-tested); else a request to planet-render with the numbers, and the bytes to the lead, who then decides whether the activation waits | MEASURED AND BUILT by builder 2 (16eaf735; hand-off section 8.3): 55 files and 15,052,486 bytes on the activated library for 5 files and 782,566 on three bodies, and the probe's four slots went to ariel, callisto, ceres, charon; now a body's map is fetched when the body is first a frame body: the same 5 files on both libraries at a start in the home system |

## 1. THE MAP DREW A SECOND EARTH AFTER EVERY PASS OF THE MOON (to map-view; CURED in src/map/scene.ts, for review)

`SceneBuilder.encounterAnchors` anchors the first patch of every run of patches about a body at the place where
that body is met, "not the root body". The root stood for "the body the trajectory comes back up into": in a
tree of two levels that is always the root. With the Sun as root the Earth is an attractor with a parent, and
the leg about the Earth AFTER a pass of the Moon became an encounter of its own. Measured on the overlay
library with a real session (`out/scratch/home-by-role/mapGhosts.ts`): qa-translunar with a node ahead draws
`earth@intercept`, `earth@intercept#2` and `earth@intercept#3` at 1.08e8, 1.65e8 and 1.09e8 m from the Earth,
and its second Moon ghost stands 6.0e7 m from the Moon instead of 7.0e7 m; the three-body library draws the
three Moon ghosts and no Earth ghost. The mission's map is this picture from TLI to LOI.

What was changed (the smallest rule that gives the three-body library's picture on both, and is no change at
all in a tree of two levels: every such exit is to the root there, which the line above it already skips): AN
EXIT UPWARD IS NO ENCOUNTER. The first patch of a run about a body that is above the previous patch's body in
the tree continues that body's earlier run in the same list (its anchor, else the body where it is now). After
it both libraries draw the same ghosts in the three scenarios measured. `root` at line 884 stays: it is right
as the root of the tree (nothing is above it to meet it from).

For the owner: whether a patch about the Sun after an escape from the Earth should be drawn about the Sun where
it is (as now: an exit upward) is the same rule and was not looked at in a picture; planned lists that start
about a body with no patch of the current list to continue still take `Patch.bodyPosAtEnd`.

## 2. THE RENDER CORE TAKES THE FIRST FOUR BODIES OF THE SNAPSHOT (to render-core; NOT changed)

`MAX_BODIES = 4` (src/render/core/shaders/chunksFrame.ts:8), and the frame's bodies are "the first MAX_BODIES
bodies of the snapshot, same order" (renderer.ts:961 `snapshotBodyIds`, handed once to `lighting.setBodies`;
renderer.ts:1102 the shine receivers; frame/uniforms.ts:191; labPlanet.ts:237; ocean, atmosphere and cockpit
index by it). The contract states no order of `SimSnapshot.bodies`. A session lists the tree from its root,
children in id order: on the library of 32 bodies that is `sun ceres earth moon jupiter ...`, so THE EARTH AND
THE MOON ARE IN THE FRAME BY THE LUCK OF THE ALPHABET (one more body under the Sun whose id sorts before
"earth", or a moon of Ceres, and the Moon is not drawn or lit; a vessel at Mars has no body in its frame at
all). The frame index of the Earth is 2 where it was 0, and Ceres holds a slot.
Wanted: the frame's bodies chosen by what is near the camera (the focus's system first), not by place in the
list. Until then the guard `tests/unit/fakes/homeByRole.test.ts` fails headless when the home body or its moon
falls out of the first `MAX_BODIES` entries of a snapshot.

## 3. THE MAP DRAWS THE ORBIT OF EVERY ATTRACTOR WITH A PARENT (to map-view; NOT changed)

src/map/scene.ts:684: with 32 bodies the scene holds 10 body-orbit lines where it held 1 (measured in a view of
the Earth and the Moon: the lines the view does not cull), the Earth's own orbit about the Sun among them,
which passes through the Earth in every view of the home system. It is right by the rule as written and it is a
new line in the picture. Wanted: the owner's word on which orbits a view of one planet's system draws.

## 4. THE SKY PROBE LOADS AN ALBEDO MAP FOR EVERY BODY WITH A BAKED TILE SET (to sky-lighting, platform-delivery; NOT changed)

src/render/sky/probe.ts:197 (`loadAlbedoMaps`): every body with `terrain` whose tile set the server lists. With
the 25 new tile sets on disk that is 27 maps at start where it was 2. The lead's rule for the activation is
that nothing of the new bodies joins the boot set: to be looked at in the boot listing.

## 5. THE HUD'S LAUNCH PANEL OFFERED EVERY ATTRACTOR WITH A PARENT AS A TARGET (to flight-ui; CURED in one line, for review)

src/ui/hud/hud.ts:601 builds a target button for every attractor that is not the root ("the root body has no
orbit to compare planes with"); on 32 bodies that is 31 buttons, the Earth among them. The line that decides
what is offered (hud.ts:1140) now also asks that the body goes round the body the vessel stands on: a launch
target is a body whose plane a launch is timed for. On the three-body library the offer is what it was in
every state (the Moon from the Earth, nothing from the Moon). Choosing a planet as the target is not offered at
the pad: wanted, in the owner's time, where a planet is chosen.
