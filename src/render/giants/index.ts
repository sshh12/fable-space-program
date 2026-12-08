/**
 * Bodies without a surface: the cloud deck in the G-buffer and the rings (planet-render; ARCHITECTURE 18.6 as
 * amended on 2026-12-08). Register with `renderer.addFeature(createGiantsFeature())`; the shell over the deck is the
 * atmosphere feature's.
 */
export { createGiantsFeature, type GiantsFeature, type GiantsFeatureOptions, type GiantStatus } from './feature';
export { mapOf, parseGiantData, ringOf, type DeckData, type GiantData, type MapDescriptor, type RingData, type RingPhase, type ZonalWindTable } from './data';
export { boundingRadius, cameraInSphereSpace, limbOutline, spheroidOf, toSphereSpace, type Spheroid } from './ellipsoid';
export { flowBounds, flowPhases, FLOW_LAT_ROWS, FLOW_LAT_STEP_DEG, planetographicDeg, windAt, zonalRates, type FlowPhases } from './flow';
export { CEILING_SHARE, ceilingFactorOf, colourBalance, deckNormalisation, fullPhaseTerms, LUMA, shellColumns, tentColumn, type DeckNormalisation, type ShellColumns } from './photometry';
