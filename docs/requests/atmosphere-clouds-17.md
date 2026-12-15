Status: open
From: core (round picture-stability 9, item 5; the lead's list: "one red you found and nobody owns")
Owner path: src/render/atmosphere (the clouds' own temporal reprojection and their composite at a cloud's edge, the camera climbing fast); tests/browser/atmosphere/clouds.spec.ts's ghost test and its 3 % line are the atmosphere's
Blocking: no for a flight; yes for the atmosphere suite's one red ('2 km/s ascent through a cumulus layer: no ghost trails')

# Request atmosphere-clouds-17: the ghost test's failing pixels are the cloud edges below the camera, in the frame before the core's resolve

## What the red is

clouds.spec '2 km/s ascent through a cumulus layer: no ghost trails' counts the pixels of the frame right after a 31-frame
climb at 33.3 m a frame that stand more than 30 % off the same view left to converge, against a line of 3 % of the frame.
Round picture-stability 8 read 3.09 % and 3.12 % at 1,800 m (red before its own change and after it, so not its change).
BOTH FRAMES OF THE MEASURE ARE READ FROM THE HDR TARGET (`lab.readLuminance` defaults to 'hdr': the frame BEFORE the core's
temporal resolve): the core's history is not in the number.

## Measured (round picture-stability 9, j7, gpu-shared, 19:50-19:53Z, pages of 68e9c2a5; tests/browser/render-core/
ghostAscent.spec.ts, the suite's lab, view, sun, steps and rule; out/screens/picture-stability-9/ghost/)

| the climb ends at | the suite's measure, the core's history ON | the same, history OFF (stage `temporal`) | the resolved image (not what the suite reads): on / off |
|---|---|---|---|
| 1,800 m | 2.768 % | 2.878 % | 3.240 % / 2.794 % |
| 3,400 m | 2.478 % | 2.738 % | 3.037 % / 2.604 % |

- The suite's number does not depend on the core's history (with it off it is no lower), and it moves from run to run by
  a few tenths of a per cent (3.09 / 3.12 in round 8, 2.77 / 2.88 here): it stands AT its line, and the 0.1 % over it is
  that spread.
- The sun-shadow cascades are not it either (the same climb with no cascade shadow, `shadowdebug=1` switch 8: 3.099 %
  against 2.823 % with them).
- WHERE THE PIXELS ARE (history-1800m-converged-marked.png, the converged frame with every counted pixel red; by fifths of
  the frame's height from the top 0 / 0 / 0.15 / 1.82 / 0.80 %): ALONG THE EDGES OF THE CLOUDS BELOW THE CAMERA, against the
  sea - a band a few pixels wide round every cloud's silhouette, widest on the near clouds at the bottom of the frame. The
  sky and the cloud interiors are clean. A cloud's edge seen from a camera that climbs 33 m a frame through the layer
  moves on the screen by parallax; what lags there is the clouds' own reprojected history (their half-resolution
  temporal buffer and its upsample at the silhouette), drawn into the HDR target before the core sees the frame.

## Asked

The clouds' reprojection at a silhouette under fast parallax (a history rejected or reprojected with the cloud's depth
where the camera's motion moves the edge by more than a texel), or, if the lag is accepted, the line restated by the
atmosphere's own reading. The core's resolve adds about half a per cent more in the resolved image (3.24 against 2.79):
a frame-to-frame clip of a moving silhouette, as everywhere; the suite does not measure it.
