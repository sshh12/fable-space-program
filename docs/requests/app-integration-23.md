Status: open
From: app-integration-1 (builder 2); the lead's routing of 2026-12-03: to the cockpit's owner (with the render core's meter named), for its visual round
Owner path: src/render/cockpit, src/camera/cockpitRig.ts (the interior view's exposure asks), src/render/core (the exposure meter the interior view runs on)
Blocking: no for the mission; the cockpit's pictures at three kinds of moment are not what a pilot would see

## Problem

Seen in the cockpit pictures of the two browser missions of app-integration-1 (2026-12-03; the URL flight m1,
pages of 882ed74a, and the flight through the menu m2, pages of c85a3067; 2560 x 1440; each picture taken with
the simulation held at the milestone and after the exposure had reached the meter's target within 0.1 EV):

1. AT FAIRING_JETTISON THE WHOLE PICTURE IS WHITE. `04-fairing-jettison-cockpit.png` (flight m2): mean luma 232
   of 255 (+/- 65), 100 % non-black; EV100 6.95 on a target of 6.95, at 96.1 km with the sun in the frame's
   direction. The picture before it (`03-stage-sep-1-cockpit`, under the fairing) is right at EV100 4.58, luma
   72.6. So in the frame the fairing leaves, the meter still holds the dark cabin's exposure and says it is on
   target, while the windows have the sun: nothing of the panel is to be seen.
2. THE WINDOWS ARE BURNT OUT WHITE IN EARTH ORBIT AND AT THE MOON. `06-earth-orbit-cockpit.png`,
   `05-stage-sep-2-cockpit.png` (EV100 5.25, luma 130), `09-lunar-orbit-cockpit.png`,
   `10-lunar-touchdown-cockpit.png` (both flights): the panel and its three displays are lit and readable, and
   every window is a white area: no Earth, no limb, no lunar ground through them. On the pad and under the chutes
   the windows show the blue sky; at the entry's peak heating the cabin is dark and the windows glow, which reads
   as it should.

## Evidence

out/screens/mission-menu/04-fairing-jettison-cockpit.png, 05-stage-sep-2-cockpit.png, 06-earth-orbit-cockpit.png,
08-moon-soi-enter-cockpit.png, 09-lunar-orbit-cockpit.png, 10-lunar-touchdown-cockpit.png;
out/screens/mission/06-earth-orbit-cockpit.png, 10-lunar-touchdown-cockpit.png; the contact sheets
out/scratch/app-integration-1/sheets/menu-01.png, menu-02.png, url-02.png, url-03.png. The numbers:
out/scratch/app-integration-1/logs/m2-mission-menu.log (the lines `shot <name>-cockpit`: luma, EV100, target) and
out/mission/browser-mission-menu.json (`shots[]`: `stats`, `exposure`, `hdr`).

## Requested change

The interior view's exposure such that what is outside the windows is seen through them when it is lit (the
Earth, the limb, the lunar surface): the meter's weighting of the cabin against the windows, or a local
adaptation at the glazing, is the owner's to choose; and at a jettison that uncovers the windows the exposure
goes to the new scene within the frames a player would accept (the meter must not report "on target" for a
picture that is white).
