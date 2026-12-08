/**
 * Bodies without a surface: the cloud deck in the G-buffer and the rings (planet-render; ARCHITECTURE 18.6 as
 * amended on 2026-12-08). Register with `renderer.addFeature(createGiantsFeature())`; the shell over the deck is the
 * atmosphere feature's.
 */
export { createGiantsFeature, type GiantsFeature, type GiantsFeatureOptions, type GiantStatus } from './feature';
export { giantDataOf, mapOf, ringOf, type DeckData, type GiantData, type MapDescriptor, type RingData, type RingPhase, type ZonalWindTable } from './data';
export { halfTexels, ringMipCount, ringMips, toHalf } from './rings';
export { boundingRadius, cameraInSphereSpace, limbOutline, spheroidOf, toSphereSpace, type Spheroid } from './ellipsoid';
export { flowBounds, flowPhases, FLOW_LAT_ROWS, FLOW_LAT_STEP_DEG, planetographicDeg, windAt, zonalRates, type FlowPhases } from './flow';
export {
  CENTRE_BAND_DEG,
  centreTerms,
  ceilingOf,
  colourBalance,
  deckNormalisation,
  EMPTY_SHELL,
  hgForwardShare,
  LUMA,
  shellColumns,
  softCeiling,
  tentColumn,
  type BrightestHistograms,
  type CentreTerms,
  type DeckNormalisation,
  type DeckPhotometry,
  type ShellColumns,
} from './photometry';
