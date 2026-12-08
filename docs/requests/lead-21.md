Status: resolved (the lead, 2026-12-08: the three comments restated)
From: contact-docking (builder 21, 2026-12-08), on request contact-docking-15 (commit 9fbf205a)
Owner path: src/core/contracts/defs.ts (the lead's), comments only
Blocking: no

The contract's comments state the crash rule this round replaced:
- defs.ts:447 (`ContactPointDef`'s header): "The lateral touchdown limit of a foot pad is 0.625 x `crashTolerance`." - the engine
  no longer has that factor (the lead's decision: no hidden factor; request fleet-data-10 asks the fleet whether a pad needs a
  field of its own).
- defs.ts:457 (`ContactPointDef.crashTolerance`): "m/s normal closing speed above which the part is destroyed." - it is now the
  WHOLE speed at which the part meets the surface (normal and tangential), at its first contact.
- defs.ts:706 (`PartDef.crashTolerance`): "normal closing speed (m/s) above which a vessel-to-vessel contact destroys the part" -
  it is now the speed at which the part meets the other vessel: its vessel's change of velocity in an inelastic meeting,
  |v_rel| x m_other / (m_own + m_other), |v_rel| the whole relative speed of the two contact points.
Asked: the three comments restated in the contract's words (src/sim/contact/damage.ts's header has the law in full).

## Resolution (the lead, 2026-12-08, 18:30Z)
Done by the lead in src/core/contracts/defs.ts, comments only: a foot pad has no sideways limit of its own; a contact
point's `crashTolerance` is the whole speed at which it meets the ground or the sea at its first contact; a part's is
the speed at which it meets another vessel (its vessel's change of velocity in an inelastic meeting). Status: resolved.
