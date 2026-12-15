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
  EMPTY_SHELL,
  hgForwardShare,
  LUMA,
  shellColumns,
  tentColumn,
  unprintFit,
  unprintTexel,
  UNPRINT_SCAN_DEG,
  UNPRINT_SMOOTH_RAD,
  UNPRINT_TOP_QUANTILE,
  type CentreTerms,
  type MapHistograms,
  type ShellColumns,
  type Unprint,
  type UnprintSpec,
} from './photometry';
