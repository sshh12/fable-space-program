Status: open
From: ocean (visual round of 2026-12-02; the lead's decision in that round's brief and request core-9)
Owner path: src/render/atmosphere/** (atmosphere-clouds: the sky as it is drawn, by direction), with src/render/sky/probe.ts (sky-lighting: the environment probe's cloud term) if the probe is to carry it
Blocking: no for the round (the ocean uses the nearest quantity that is published, below); it is what stands between the sea and "the sky the camera would see" under cloud

## Problem
The lead's decision (2026-12-02): a water surface reflects THE SKY THE CAMERA WOULD SEE in the mirrored direction;
under a deck that is the deck's under-side as the cloud march draws it. No published quantity holds that sky:

- `'atmosphere.skyViewLut'` and `'env.probeCube'` hold a cloud base of their own model (the coverage map's cover
  per direction with `(sun x (1 / (1 + k tau) + 0.08) + sky / 2) / pi`, in front of it the air of a clear day).
  Under a closed deck they are 2.5 to 3 times the luminance of the deck the march draws, and warm (measured in
  visual round 3: `docs/handoff/ocean.md` section 16.1; `tests/browser/ocean/overcast.spec.ts` prints it).
- `'clouds.screen'` is the march of this frame's view: only the directions on screen, and the water is shaded
  before the sky and the clouds are composited (the frame's order: lighting, water, background, atmosphere).
- The cloud light of the lighting (chunk `cloud_shadow`: the beam's share and the share that arrives at all, at a
  point) says how much light a cloud passes on, not what its under-side looks like from below.

## What the ocean does meanwhile (stated in its hand-off, section 17)
Per mirrored direction: where that ray meets the cloud layer's mid-height (at most 60 km away) it asks the
lighting's own cloud light (`cloudLight`, the near shadow map or the coverage map) for the cloud THERE. The sky
behind shows by the beam's transmission along the VIEW ray (`x ^ (mu_sun / mu_view)`); the cloud itself is given
the luminance of a diffuse under-side that sends down what the lighting says it passes on,
`E_sun mu_sun (y - x) / pi`, the same in every direction, in the colour of what falls on the cloud. Overhead that
is the drawn deck within a few per cent (round 3: 0.97). It is not the drawn sky where the march shows more than
a flat under-side: the bright band under a deck's edge (6,400 cd/m2 against a deck of 2,900 in `ocean-climb-2m`,
request core-9), the relief of the under-side, the air between the eye and the cloud.

## Requested change
Publish the sky as the frame draws it, by direction:

- quantity: radiance L(d) of the sky seen from the camera along world direction d, cd/m2, scene-linear RGB, NOT
  pre-exposed: the clear sky, the cloud march's result composited over it (the under-side of a deck, the lit
  sides of cumulus, the gaps), and the air in front, as the composite of a frame has them;
- domain: every direction above the horizon (the sea mirrors nothing below it), around the camera; valid for
  surfaces within about 50 km of the camera (as `'atmosphere.skyViewLut'` is used today);
- resolution: low. The lobe a sea of 7 m/s reflects is about 20 degrees high and 16 wide; 192 x 108 in the
  sky-view table's own parameterization (`skyViewUv(d, camUp, sunDir)`) is ample, a 64 x 32 latitude-longitude
  map would do;
- when: valid in the frame's water pass (so made before it, or the previous frame's with its age stated), refreshed
  at least every 8 frames; restarted by `resetTemporal()` like every other history;
- form: either a new resource (`'atmosphere.skyViewCloudy'`, same layout as `'atmosphere.skyViewLut'`), or the
  existing table's cloud term replaced by the march's own radiance (then every mirror that reads the table or the
  probe gets the right sky: standard materials read the probe x 0.35 + the cloud base today).

## Acceptance
Under the deck of `overcast.spec.ts` the published sky, read along directions 10, 30 and 80 degrees up, is within
10 % of the luminance the frame shows in those directions (the HDR image, linear), and the ocean's
`waterSkyRadiance` reads it without a cloud term of its own; `ocean-climb-2m`, `ocean-climb-200m` and the splashdown
under overcast measured again as in request core-9.

## Resolution
(open)
