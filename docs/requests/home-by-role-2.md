Status: open
From: home-by-role (builder 2, 2026-12-02)
Owner path: docs/RENDER_API.md (the lead); src/render/sky (sky-lighting); the design of a frame's bodies (planet-render, wave 5)
Blocking: no        (nothing here stands between the activation and its return; items 2 to 5 show only outside the home system, where no scene of today goes)

# home-by-role-2: what the frame's bodies by role leave for their owners

The lead's decisions 2, 3 and 5 of request home-by-role-1 are built (docs/handoff/home-by-role.md, section 8).
What follows was found on the way, was NOT changed, and is each owner's.

ANSWERED BY THE LEAD (2026-12-02): item 1 is DONE (acc90eb7: docs/RENDER_API.md and the comments on
`FrameContext.bodies` and `bodyPose` in src/core/contracts/render.ts); items 2 to 5 go into planet-render's and
sky-lighting's briefs as lead notes; none blocks the activation.

## 1. docs/RENDER_API.md states the old rule in two places (to the lead) - DONE, acc90eb7

### Problem
Line 126: `frame.bodies[i] <-> FrameContext.bodies[i] (first 4 bodies of the snapshot)`. Line 183:
"`FrameContext.bodies` lists every snapshot body." Since 0ea4e4e2 `FrameContext.bodies` is THE FRAME'S BODIES:
the focus system of the snapshot (the body of `snapshot.frame.origin`, its ancestors, the star, the origin
body's attractor children), at most MAX_BODIES, in the order of their ids. `FrameContext.bodyPose(id)` serves
every body of the snapshot.

### Requested change
The two sentences, and one more for feature authors: a feature that wants every body of the snapshot (the sky's
far images do) walks `frame.snapshot.bodies` and asks `frame.bodyPose(id)`; an index into `frame.bodies` is found
by id every frame and may be absent. The comment on `FrameContext.bodies` in src/core/contracts/render.ts has no
text today; one line there would say the same.

## 2. A frame about the star holds no moon (to planet-render, wave 5)

### Problem
The rule takes the origin body's attractor CHILDREN. With the origin at the star (a vessel in heliocentric space;
`createSession(..., { renderRoot: 'rootBody' })` on 32 bodies) the frame is the star and three of the ten bodies
round it by apparent size at the camera: a camera beside the Earth has `earth, sun` and two more planets, never
the Moon. The Moon is then a far image only, and a far image fades out above its hand-over size
(`impostorWeight`, in display pixels, reaches 0): a body outside the frame that is larger than that on screen is
drawn by nothing. Not measured in a picture (how large the Moon is on screen just outside the Earth's sphere of
influence against the hand-over's pixel sizes).

### Evidence
`npx tsx out/scratch/home-by-role/frameChoice.ts` (git-ignored scratch): `origin sun: focus system 11 [...] ->
frame [earth jupiter sun venus]`. tests/unit/render-core/frameBodies.test.ts, "the focus system ...": the
home body's moon is no body of the star's own system (asserted as the rule, not as the wish).

### Requested change
The general design: which bodies a frame holds when the viewer is between systems (the nearest system's bodies
by apparent size, whatever the origin), how many, and how the choice changes without a step in the picture.
Until then no scene of the app leaves the home system.

## 3. Where more than four bodies qualify the choice follows the camera with no memory (to planet-render)

Jupiter's system has 6 (the star and the giant with four moons), Saturn's 9, Uranus's 7. The provisional rule
takes the origin's body, the star and the two largest-looking others; two moons of nearly the same apparent size
swap from frame to frame, the frame indices of the bodies move when the set changes (a terrain body's
`bodyIndex`, an atmosphere layer, the cloud shadow's body), and the Hapke table is rewritten at each change.
Not reachable today; the design is item 2's.

## 4. The sky takes at most 16 far images, in the snapshot's order (to sky-lighting) - DONE, 5e899a31

(2026-12-03, the fix round after review 1 of bodies-activation, finding 3, on the lead's word: the sixteen are
the sixteen brightest at the camera, `brightestFarImages` of src/render/sky/photometry.ts;
tests/unit/sky/farImages.test.ts and tests/browser/sky/farImages.spec.ts hold it. What is left for sky-lighting
is the count itself, should sixteen ever be too few, and item 5.)

### Problem
src/render/sky/feature.ts: `MAX_IMPOSTORS = 16`, filled in the order of the bodies it walks (the snapshot's:
the tree from its root, children in id order). On 32 bodies there are 31 candidates; those in front of the
camera with a weight above zero take the slots in that order, so when more than 16 qualify it is the last of
the tree's order that are dropped (Venus is the very last; the moons of Uranus and Saturn before it), not the
faintest. On three bodies there are two candidates.

### Requested change
The 16 by brightness at the camera (or a larger list), so that a bright planet is never the one left out. Not
measured in a picture: how many qualify in a view of today's field of view was not counted in a browser.

## 5. A far image outside the frame has no albedo grid (to sky-lighting)

Since 16eaf735 the probe fetches a body's albedoLowRes map when the body is first a frame body (the lead's rule:
nothing of the new bodies joins the cold start; 55 files and 15,052,486 bytes became 5 files and 782,566). The far
image of a body takes "the mean albedo of the face it shows" from that map's coarse grid (`probe.albedoGrid`);
for a body outside the frame there is none and `farBodyOf` falls back to the body's `meanColor`, as it always
did for a body without a map. A planet seen from the home system is a few pixels at most; whether its face's
albedo is wanted there, and at what cost (a grid of a few hundred bytes baked beside the map would do), is the
owner's.
