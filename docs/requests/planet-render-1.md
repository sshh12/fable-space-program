Status: open
From: the lead (2026-12-15), on the independent review of the four giants (docs/qa/v2/planet-render.review-1.md, Fable,
commit a0d3944c; its captures, side-by-sides, measures and reference photographs under
out/scratch/planet-render-review-1/, git-ignored)
Owner path: src/render/giants/**, data/defs/render/{jupiter,saturn,uranus,neptune}.*, tools/bodies (the giants' maps
and render references), tests/browser/giants/**, tests/unit/giants/** (planet-render)
Blocking: yes for "photorealistic" at every giant (the review's verdict: none passes at a glance through a whole flight)

# Request planet-render-1: the lead's rulings on review 1 - round 3's order, and the decision the review asks for

The review is the text: under each finding, what is seen beside the photograph, the measure, the trace, and AN
ACCEPTANCE LINE. Those lines are round 3's, except where a ruling below restates one. I looked at its side-by-sides
myself (montage/sbs-jupiter-close.png, sbs-jupiter-disc.png) and at round 2's sheets before it reported: its ranking is
mine too.

## The decision the review asks for (its finding 3: the light, or the print?)

A GIANT LOOKS LIKE THE LIGHT - AND THE LIGHT IS JUDGED AGAINST THE TRUE-COLOUR PHOTOGRAPHS, NOT AGAINST THE ENHANCED
PRINTS. The deck's albedo stays physical (decision D1 holds): everything else this renderer draws is lit by its
reflectance, and a planet printed steeper than its light would be wrong at every other phase. So the review's glance line
"luminance ratio of the darkest to the brightest row <= 0.50" IS STRUCK.

BUT THE PASTEL IS NOT THE LIGHT EITHER. Beside Cassini's true-colour pictures (PIA02873, PIA04866: in the review's refs)
the game's Jupiter is high-key salmon and pale cyan where the photograph is tan, brown and grey-white, and it barely
darkens to its limb where the photograph does. What replaces the struck line, each MEASURED THE SAME WAY ON THE
PHOTOGRAPH AND ON THE GAME's FRAME at the same phase and framing (the reviewer's scripts: its measures.json says how):
- belt to zone, per channel (red, green, blue), on the central meridian: within 12 % of PIA04866's;
- the zones' red is not under their green, and no row has blue 5 % over red (the review's own lines: kept);
- the centre-to-limb profile at mu = 0.8, 0.6, 0.4 along the equator at phase 0: within 12 % of PIA02873's;
- the crescent keeps its belts (finding 12's line: kept).
THE MAP IS A PRINT AND IS UN-PRINTED, NOT SQUEEZED: the review traced the pastel to D1 as built - the gain k = 2.63 puts
77 % of the map over the knee and the knee squeezes by the brightest channel. The knee goes. The map becomes
reflectance by a transform per channel, fitted to two things at once: the disc-centre reflectance of the table (as now),
and the belt-to-zone ratios of the true-colour photograph. A ceiling under 1 is met by the fit, never by compressing the
top. Say what the transform is and what it leaves of the map's own contrast, per channel, in the data file's comment.
The same un-printing for Saturn (finding 9: G/R and the bands), Uranus (finding 4: the false-colour map's cream hood)
and Neptune (finding 7: a narrow-band red channel boosted 2.09 times is not red light: the stains and the ruled line).

## Order

1. Finding 1 - CLOSE TO A GIANT THE FRAME IS EMPTY. The round's first and largest item. THE LAW: no new real map or tile
   dataset (the project owner's word); DETAIL BELOW THE TEXEL IS PROCEDURAL - made from the map's own local colour and
   contrast, sheared by the zonal flow the bands already state, deterministic from a seed, the same from every
   distance (it does not appear at a threshold: it is always there and the far view is its mean), and it NEITHER
   SWIMS NOR POPS on the way in. The review's lines (Jupiter's fine contrast >= 3 % at 17,900 / 7,150 / 3,000 / 1,000 /
   300 km and the side-by-side with Juno's PIA21973 for the KIND of structure - eddies, festoons, filaments - not for
   its enhanced colour; Saturn >= 1.2 %; the ice giants without streaks). PLUS WHAT THE REVIEW DID NOT CHECK AND I
   REQUIRE: an approach of 60 frames from 30,000 km to 300 km and a pass at 1,000 km over ten seconds at x1 - no pop, no
   boil, the flow moving as weather does (slowly); and the cost: the frame's p99 with Jupiter's deck filling it was 8.97
   ms at round 2's end - not over 9.3 ms after, as a before | after pair in ONE job of class gpu-quiet.
2. Finding 3 with 12 - Jupiter's disc and crescent, by the decision above.
3. Finding 2 - THE RINGS' SUNLIT FACE (the review's lines against Salo & French 2010: B 0.52 / 0.45 / 0.35, A 0.35 / 0.31
   / 0.25, C 0.060 / 0.055 / 0.050 within 12 %, A to B 0.65 to 0.75, the B ring's structure std/mean >= 0.12). The radial
   profile is numbers from papers (ring boundaries, optical depths, albedos by ring: constants with their citation,
   fetched with a checksum as the body generator does) plus procedural fine structure; no image of the rings is
   added. What must not be lost: the geometry, both shadows, the translucent C ring, the unlit face (the review's
   "what is good").
4. Finding 4 - Uranus (its lines), then 7 - Neptune (its lines), then 9 - Saturn's globe.
5. Findings 11 and 10 (the rings near their plane; the rings over the limb's haze): traced; cured where the cure is
   yours, a request where it is not.
NOT YOURS, each a request you write with the review's evidence, and you go on: finding 5 (the meter does not see a lit
transparent pass: the rings owe it a hint - docs/requests/core-<n>.md, what the hint is and what the giants' package
would send); finding 8 (the rings do not light the night side: core's lighting); the shared form of the rings' shadow
(core-15's second half, already open). Finding 6 (the picture flips at the hand-over from the far image) needs the
sky's two files that are held for the project's owner: it is recorded in docs/STATUS.md and waits.

## How a line is held

THE REVIEWER's MEASURES BECOME THE ROUND's SPEC: its capture cases and measure scripts (out/scratch/
planet-render-review-1/) are taken into tests/browser/giants/ as an acceptance spec - one case per acceptance line,
flown FIRST on the pages of round 2's end to show each red with the review's own figure (a line that is not red there
was measured otherwise than the review did: find out why before building), then green on yours. The photographs are
not committed: what a line needs of a photograph is a number, committed as a constant with the picture's id, its URL and
how it was measured. FOR MY EYES at the round's end: the review's side-by-sides made again on your pages (the same
montage, the same photographs), their paths in the first lines of your STATE - and what you see in each, faults
included.
