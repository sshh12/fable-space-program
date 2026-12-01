Status: open
From: capability-settings
Owner path: src/ui (flight-ui)
Blocking: no (the alternative to request capability-settings-4; one of the two is enough)

## Problem
In the cockpit view the essential read-outs (speed, altitude, vertical speed, the mission clock, the throttle
and the staging state) exist only on the instrument displays of the cabin, which are drawn at the internal
resolution of the scene. At a low graphics profile they are not legible (review finding 8). An interior
resolution minimum stands in today (request capability-settings-4 says what it costs).

## Evidence
`sweep-app-cockpit` of the reference images (no DOM or HUD duplicate of the MFD's numbers in the cockpit
view); `out/screens/capability-settings/levels-cockpit-low.png` of the first round.

## Requested change
The alternative to compositing the glass at display resolution: in the cockpit view, show the essential
read-outs as HUD at display resolution (the same model the chase view's HUD reads; a slim strip, or the
existing HUD elements kept in the cockpit view), at least while the internal resolution is under the
interior minimum (`CoreRenderer.governorState()` gives the render scale in force; the profile gives the
cap). Then the interior minimum can go to 0 in data/defs/render/quality.json.
What must not change: the cockpit view without HUD at full quality for players who want the bare cabin (a
setting), and the reference image `sweep-app-cockpit` at the default.
